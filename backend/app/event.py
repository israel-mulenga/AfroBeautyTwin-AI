from typing import Annotated, Union
from sqlalchemy import delete, update
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload
from pydantic import Field

from app.models.jumeau_client import Client
from app.models.jumeau_produit import ProductTwinRow
from app.models.client_twin_row import ClientTwinRow
from app.models.client_twin_version import ClientTwinVersion
from app.models.client_exclusion_row import ClientExclusionRow, ExclusionKind
from app.models.twin_event import TwinEvent, TwinScope
from app.models.jumeau_commercial import Order, OrderItemRow, OrderStatus, Inventory

from app.shemas.event.purchase import PurchaseRecorded
from app.shemas.event.feedback import FeedbackSubmitted
from app.shemas.event.profile import ProfileCreated, ProfileUpdated
from app.shemas.event.order import OrderPlaced, OrderCancelled, OrderStatusChanged
from app.shemas.event.stock import Restock, StockAdjusted
from app.shemas.event.product import ProductUpserted



Event = Annotated[
    Union[
        ProfileCreated,
        ProfileUpdated,
        PurchaseRecorded,
        FeedbackSubmitted,
        OrderPlaced,
        OrderCancelled,
        OrderStatusChanged,
        Restock,
        StockAdjusted,
        ProductUpserted,
    ],
    Field(discriminator="type"),
]

# 2. Helpers internes de snapshot & métadonnées

def _resolve_scope_and_entity(event: Event) -> tuple[TwinScope, str]:
    if isinstance(event, (ProfileCreated, ProfileUpdated, PurchaseRecorded, FeedbackSubmitted)):
        return TwinScope.client, str(event.client_id)
    if isinstance(event, ProductUpserted):
        return TwinScope.product, event.product_id
    return TwinScope.commercial, "salon"


def _snapshot_client_twin(twin: ClientTwinRow) -> dict:
    return {
        "client_id": str(twin.client_id),
        "version": twin.version,
        "hair_type": twin.hair_type,
        "porosity": twin.porosity,
        "sensitive_skin": twin.sensitive_skin,
        "goals": list(twin.goals),
        "budget_max": float(twin.budget_max) if twin.budget_max is not None else None,
        "prefers_african_makers": twin.prefers_african_makers,
        "photo_consent": twin.photo_consent,
        "weights": {"w1": twin.w1, "w2": twin.w2, "w3": twin.w3},
    }


def _record_version(session: AsyncSession, twin: ClientTwinRow, event_id: int) -> None:
    session.add(
        ClientTwinVersion(
            client_id=twin.client_id,
            version=twin.version,
            snapshot=_snapshot_client_twin(twin),
            event_id=event_id,
        )
    )

# 3. Fonction centrale apply()

async def apply(session: AsyncSession, event: Event) -> TwinEvent:
    """
    Écrit l'événement dans twin_events puis projette la mise à jour sur les tables d'état.
    Ne fait PAS de commit : l'appelant contrôle la transaction globale.
    """
    scope, entity_id = _resolve_scope_and_entity(event)

    # 1. Écriture dans le journal en ajout seul (mode='json' sérialise proprement les UUID)
    raw_payload = event.model_dump(mode="json", exclude={"type"})
    db_event = TwinEvent(
        twin=scope,
        entity_id=entity_id,
        type=event.type,
        payload=raw_payload,
    )
    session.add(db_event)
    await session.flush()  # Récupère db_event.id immédiatement

    # 2. Projection de l'état selon le type d'événement
    if isinstance(event, ProfileCreated):
        client = Client(id=event.client_id, display_name=event.display_name)
        twin = ClientTwinRow(
            client_id=event.client_id,
            version=1,
            hair_type=event.hair_type,
            porosity=event.porosity,
            sensitive_skin=event.sensitive_skin,
            goals=event.goals,
            budget_max=event.budget_max,
            prefers_african_makers=event.prefers_african_makers,
            photo_consent=event.photo_consent,
            w1=event.w1, w2=event.w2, w3=event.w3,
        )
        session.add_all([client, twin])
        await session.flush()
        _record_version(session, twin, db_event.id)

        # Ajout des allergies déclarées en minuscules (sans doublon)
        for allergy in {a.strip().lower() for a in event.allergies if a.strip()}:
            session.add(
                ClientExclusionRow(
                    client_id=event.client_id,
                    kind=ExclusionKind.allergy,
                    value=allergy,
                    source_event_id=db_event.id,
                )
            )

    elif isinstance(event, ProfileUpdated):
        twin = await session.get(ClientTwinRow, event.client_id)
        if not twin:
            raise ValueError(f"Jumeau client introuvable : {event.client_id}")

        updates = event.model_dump(exclude={"type", "client_id"}, exclude_unset=True)
        client = await session.get(Client, event.client_id)
        if "display_name" in updates and client is not None:
            client.display_name = updates.pop("display_name")
        if "allergies" in updates:
            allergies = updates.pop("allergies") or []
            await session.execute(
                delete(ClientExclusionRow).where(
                    ClientExclusionRow.client_id == event.client_id,
                    ClientExclusionRow.kind == ExclusionKind.allergy,
                )
            )
            session.add_all([
                ClientExclusionRow(
                    client_id=event.client_id,
                    kind=ExclusionKind.allergy,
                    value=allergy.strip().lower(),
                    source_event_id=db_event.id,
                )
                for allergy in sorted({value.strip() for value in allergies if value.strip()})
            ])
        for field_name, val in updates.items():
            setattr(twin, field_name, val)

        twin.version += 1
        await session.flush()
        _record_version(session, twin, db_event.id)

    elif isinstance(event, PurchaseRecorded):
        # L'historique d'achats est déduit de orders/order_items ; l'événement trace le lien côté client
        pass

    elif isinstance(event, FeedbackSubmitted):
        # La table feedback et les règles d'exclusion (§5) sont orchestrées dans services/feedback.py
        # qui appelle apply() en premier pour récupérer db_event.id comme source_event_id.
        pass

    elif isinstance(event, OrderPlaced):
        for item in event.items:
            stmt = (
                update(Inventory)
                .where(Inventory.product_id == item.product_id, Inventory.quantity >= item.qty)
                .values(quantity=Inventory.quantity - item.qty)
            )
            res = await session.execute(stmt)
            if res.rowcount == 0:
                raise ValueError(f"Stock insuffisant ou produit inconnu : {item.product_id}")

        order = Order(
            id=event.order_id,
            client_id=event.client_id,
            status=OrderStatus.paid,
            total=event.total,
        )
        session.add(order)
        for item in event.items:
            session.add(
                OrderItemRow(
                    order_id=event.order_id,
                    product_id=item.product_id,
                    qty=item.qty,
                    unit_price=item.unit_price,
                )
            )

    elif isinstance(event, OrderCancelled):
        order = await session.scalar(
            select(Order)
            .options(selectinload(Order.items))
            .where(Order.id == event.order_id)
        )
        if not order:
            raise ValueError(f"Commande introuvable : {event.order_id}")
        if order.status == OrderStatus.cancelled:
            raise ValueError(f"Commande déjà annulée : {event.order_id}")

        order.status = OrderStatus.cancelled
        for item in order.items:
            await session.execute(
                update(Inventory)
                .where(Inventory.product_id == item.product_id)
                .values(quantity=Inventory.quantity + item.qty)
            )

    elif isinstance(event, OrderStatusChanged):
        order = await session.get(Order, event.order_id)
        if order is None:
            raise ValueError(f"Commande introuvable : {event.order_id}")
        expected = {"prepared": OrderStatus.paid, "delivered": OrderStatus.prepared}[event.status]
        if order.status != expected:
            raise ValueError(f"Transition impossible : {order.status.value} -> {event.status}")
        order.status = OrderStatus(event.status)

    elif isinstance(event, Restock):
        res = await session.execute(
            update(Inventory)
            .where(Inventory.product_id == event.product_id)
            .values(quantity=Inventory.quantity + event.qty)
        )
        if res.rowcount == 0:
            raise ValueError(f"Inventaire introuvable pour le produit : {event.product_id}")

    elif isinstance(event, StockAdjusted):
        res = await session.execute(
            update(Inventory)
            .where(Inventory.product_id == event.product_id)
            .values(quantity=event.new_quantity)
        )
        if res.rowcount == 0:
            raise ValueError(f"Inventaire introuvable pour le produit : {event.product_id}")

    elif isinstance(event, ProductUpserted):
        product = await session.get(ProductTwinRow, event.product_id)
        if product is None:
            product = ProductTwinRow(
                id=event.product_id,
                name=event.name,
                category=event.category,
                price=event.price,
                hair_types=event.hair_types,
                porosities=event.porosities,
                tags=event.tags,
                ingredients=event.ingredients,
                evidence=event.evidence,
                african_maker=event.african_maker,
                warnings=event.warnings,
                supplier_id=event.supplier_id,
            )
            session.add(product)
            session.add(
                Inventory(
                    product_id=event.product_id,
                    quantity=event.initial_stock,
                    low_stock_threshold=event.low_stock_threshold,
                )
            )
        else:
            product.name = event.name
            product.category = event.category
            product.price = event.price
            product.hair_types = event.hair_types
            product.porosities = event.porosities
            product.tags = event.tags
            product.ingredients = event.ingredients
            product.evidence = event.evidence
            product.african_maker = event.african_maker
            product.warnings = event.warnings
            product.supplier_id = event.supplier_id

    return db_event