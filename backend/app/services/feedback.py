from uuid import UUID

from sqlalchemy import select
from sqlalchemy.dialects.postgresql import insert as pg_insert
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.jumeau_client import Client
from app.models.jumeau_commercial import Order, OrderItemRow, OrderStatus
from app.models.jumeau_produit import ProductTwinRow
from app.models.feedback import Feedback
from app.models.client_twin_row import ClientTwinRow
from app.models.client_twin_version import ClientTwinVersion
from app.models.client_exclusion_row import ClientExclusionRow, ExclusionKind

from app.shemas.event.feedback import FeedbackSubmitted
from app.event import _snapshot_client_twin, apply
from app.reco.feedback import FeedbackItem, NewExclusion, exclusions_from_feedback
from app.services.mappers import load_catalog_for_engine, to_client_twin
from app.services.orders import EntityNotFoundError


class FeedbackNotAllowedError(Exception):
    """Un avis refusé pour une raison métier : le code est renvoyé tel quel à l'application."""

    def __init__(self, code: str, message: str):
        super().__init__(message)
        self.code = code


async def check_purchase(
    session: AsyncSession, client_id: UUID, product_id: str, order_id: UUID | None
) -> None:
    """On ne note qu'un produit acheté : dans une commande de cette cliente, non annulée."""
    bought = (
        select(Order.id)
        .join(OrderItemRow, OrderItemRow.order_id == Order.id)
        .where(
            Order.client_id == client_id,
            OrderItemRow.product_id == product_id,
            Order.status != OrderStatus.cancelled,
        )
    )
    if order_id is not None:
        order = await session.get(Order, order_id)
        if order is None or order.client_id != client_id:
            raise FeedbackNotAllowedError("order_mismatch", "Cette commande n'est pas celle de cette cliente.")
        bought = bought.where(Order.id == order_id)
        missing = FeedbackNotAllowedError("order_mismatch", "Ce produit ne figure pas dans cette commande.")
    else:
        missing = FeedbackNotAllowedError(
            "purchase_required", "Un avis ne peut porter que sur un produit que vous avez acheté."
        )
    if await session.scalar(bought.limit(1)) is None:
        raise missing


async def submit_feedback(
    session: AsyncSession,
    client_id: UUID,
    product_id: str,
    rating: int,
    irritation: bool = False,
    order_id: UUID | None = None,
    comment: str | None = None,
) -> dict:
    """
    Enregistre un retour client et met à jour les exclusions si irritation=True
    (règle du moteur : reco/feedback.py).
    Retourne le feedback créé et la liste des nouvelles exclusions ajoutées.
    """
    try:
        client = await session.get(Client, client_id)
        if not client:
            raise EntityNotFoundError(f"Cliente introuvable : {client_id}")

        product = await session.get(ProductTwinRow, product_id)
        if not product:
            raise EntityNotFoundError(f"Produit introuvable : {product_id}")

        await check_purchase(session, client_id, product_id, order_id)

        # 1. Enregistrer l'événement feedback_submitted pour récupérer source_event_id
        event = FeedbackSubmitted(
            client_id=client_id,
            product_id=product_id,
            order_id=order_id,
            rating=rating,
            irritation=irritation,
            comment=comment,
        )
        db_event = await apply(session, event)

        # 2. Insérer la donnée métier dans la table feedback
        fb = Feedback(
            client_id=client_id,
            product_id=product_id,
            order_id=order_id,
            rating=rating,
            irritation=irritation,
            comment=comment,
        )
        session.add(fb)
        await session.flush()

        created_exclusions: list[dict] = []

        # 3. Règles de mise à jour (§5) : décidées par le moteur (reco/feedback.py, fonction pure).
        #    Ici on lui fournit l'historique de la cliente et on écrit ses décisions.
        if irritation:
            # 3a. Quelles exclusions créer ? Le produit tout de suite, un ingrédient seulement
            #     après deux produits irritants qui le partagent (et jamais un ingrédient trop répandu).
            for exclusion in await _decide_exclusions(session, client_id, fb):
                await _insert_exclusion_if_new(
                    session=session,
                    client_id=client_id,
                    kind=ExclusionKind(exclusion.kind),
                    value=exclusion.value,
                    source_event_id=db_event.id,
                    created_exclusions=created_exclusions,
                )

            # 3b. Incrémenter la version du jumeau client et archiver un snapshot (§1 bis & §4),
            #     seulement si l'état a changé (retour répété sur un produit déjà exclu : rien à versionner)
            twin = await session.get(ClientTwinRow, client_id)
            if twin and created_exclusions:
                twin.version += 1
                await session.flush()
                session.add(
                    ClientTwinVersion(
                        client_id=twin.client_id,
                        version=twin.version,
                        snapshot=_snapshot_client_twin(twin),
                        event_id=db_event.id,
                    )
                )

        await session.commit()
        await session.refresh(fb)
        twin_version = await session.scalar(
            select(ClientTwinRow.version).where(ClientTwinRow.client_id == client_id)
        )
        return {
            "feedback": fb,
            "event_id": db_event.id,
            "twin_version": twin_version,
            "new_exclusions": created_exclusions,
        }

    except Exception:
        await session.rollback()
        raise


async def _decide_exclusions(
    session: AsyncSession, client_id: UUID, current: Feedback
) -> list[NewExclusion]:
    """Demande au moteur quelles exclusions créer, à partir de l'historique des retours de la cliente."""
    twin_row = await session.get(ClientTwinRow, client_id)
    exclusion_rows = (await session.scalars(
        select(ClientExclusionRow).where(ClientExclusionRow.client_id == client_id)
    )).all()
    previous = (await session.scalars(
        select(Feedback)
        .where(Feedback.client_id == client_id, Feedback.id != current.id)
        .order_by(Feedback.id)
    )).all()
    catalog = {p.id: p for p in await load_catalog_for_engine(session)}
    return exclusions_from_feedback(
        FeedbackItem(current.product_id, current.rating, current.irritation),
        [FeedbackItem(f.product_id, f.rating, f.irritation) for f in previous],
        catalog,
        client=to_client_twin(twin_row, exclusion_rows) if twin_row else None,
    )


async def _insert_exclusion_if_new(
    session: AsyncSession,
    client_id: UUID,
    kind: ExclusionKind,
    value: str,
    source_event_id: int,
    created_exclusions: list[dict],
) -> None:
    """Insère une exclusion en respectant la contrainte d'unicité (client_id, kind, value)."""
    stmt = (
        pg_insert(ClientExclusionRow)
        .values(
            client_id=client_id,
            kind=kind,
            value=value,
            source_event_id=source_event_id,
        )
        .on_conflict_do_nothing(constraint="uq_client_exclusion")
        .returning(ClientExclusionRow.id)
    )
    result = await session.execute(stmt)
    inserted_id = result.scalar_one_or_none()
    if inserted_id is not None:
        created_exclusions.append({"kind": kind.value, "value": value, "source_event_id": source_event_id})