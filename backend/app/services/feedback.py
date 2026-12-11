from uuid import UUID

from sqlalchemy import select
from sqlalchemy.dialects.postgresql import insert as pg_insert
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.jumeau_client import Client
from app.models.jumeau_produit import ProductTwinRow
from app.models.feedback import Feedback
from app.models.client_twin_row import ClientTwinRow
from app.models.client_twin_version import ClientTwinVersion
from app.models.client_exclusion_row import ClientExclusionRow, ExclusionKind

from app.shemas.event.feedback import FeedbackSubmitted
from app.event import _snapshot_client_twin, apply
from app.services.orders import EntityNotFoundError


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
    Enregistre un retour client et met à jour les exclusions si irritation=True.
    Retourne le feedback créé et la liste des nouvelles exclusions ajoutées.
    """
    try:
        client = await session.get(Client, client_id)
        if not client:
            raise EntityNotFoundError(f"Cliente introuvable : {client_id}")

        product = await session.get(ProductTwinRow, product_id)
        if not product:
            raise EntityNotFoundError(f"Produit introuvable : {product_id}")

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

        # 3. Règles de mise à jour (§5) uniquement si irritation == True
        if irritation:
            # 3a. Exclure le produit lui-même (avoid_product)
            await _insert_exclusion_if_new(
                session=session,
                client_id=client_id,
                kind=ExclusionKind.avoid_product,
                value=product.id,
                source_event_id=db_event.id,
                created_exclusions=created_exclusions,
            )

            # 3b. Identifier les ingrédients suspects si la liste d'ingrédients du produit est connue
            if product.ingredients:
                # Récupérer tous les produits bien notés (>= 4 sans irritation) par cette cliente
                liked_product_ids = (await session.scalars(
                    select(Feedback.product_id).where(
                        Feedback.client_id == client_id,
                        Feedback.rating >= 4,
                        Feedback.irritation.is_(False),
                    )
                )).all()

                safe_ingredients: set[str] = set()
                if liked_product_ids:
                    liked_products = (await session.scalars(
                        select(ProductTwinRow).where(ProductTwinRow.id.in_(liked_product_ids))
                    )).all()
                    for lp in liked_products:
                        if lp.ingredients:
                            safe_ingredients.update(
                                ing.strip().lower() for ing in lp.ingredients if ing.strip()
                            )

                suspect_ingredients = [
                    ing.strip().lower()
                    for ing in product.ingredients
                    if ing.strip() and ing.strip().lower() not in safe_ingredients
                ]

                for ing in suspect_ingredients:
                    await _insert_exclusion_if_new(
                        session=session,
                        client_id=client_id,
                        kind=ExclusionKind.avoid_ingredient,
                        value=ing,
                        source_event_id=db_event.id,
                        created_exclusions=created_exclusions,
                    )

            # 3c. Incrémenter la version du jumeau client et archiver un snapshot (§1 bis & §4)
            twin = await session.get(ClientTwinRow, client_id)
            if twin:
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