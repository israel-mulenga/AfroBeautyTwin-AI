import uuid
from uuid import UUID

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.models.jumeau_client import Client
from app.models.jumeau_produit import ProductTwinRow
from app.models.jumeau_commercial import Order, OrderItemRow, OrderStatus

from app.shemas.event.order import OrderPlaced, OrderCancelled, OrderItemPayload, OrderStatusChanged
from app.shemas.event.purchase import PurchaseRecorded
from app.event import apply


# Ce que la reponse d'une commande montre : ses lignes avec le nom du produit, et le nom de la cliente
ORDER_LOAD = (selectinload(Order.items).selectinload(OrderItemRow.product), selectinload(Order.client))


class InsufficientStockError(Exception):
    pass


class EntityNotFoundError(Exception):
    pass


class OrderNotCancellableError(Exception):
    pass


class InvalidTransitionError(Exception):
    pass


# Le salon fait avancer une commande d'une étape à la fois : payée, préparée, livrée
NEXT_STATUS = {OrderStatus.paid: "prepared", OrderStatus.prepared: "delivered"}


async def place_order(
    session: AsyncSession,
    client_id: UUID,
    items: list[dict],  # [{"product_id": "p01", "qty": 1}, ...]
) -> Order:
    """
    Crée une commande dans une transaction atomique :
    1. Vérifie le client et verrouille/récupère les prix actuels des produits.
    2. Applique order_placed (décrémente inventory + insère orders & order_items).
    3. Applique purchase_recorded (trace l'achat sur le jumeau client).
    """
    try:
        client = await session.get(Client, client_id)
        if not client:
            raise EntityNotFoundError(f"Cliente introuvable : {client_id}")

        if not items:
            raise ValueError("Une commande doit contenir au moins un produit.")

        # Regrouper les quantités si le même product_id apparaît deux fois
        qty_by_product: dict[str, int] = {}
        for item in items:
            pid = item["product_id"]
            qty_by_product[pid] = qty_by_product.get(pid, 0) + int(item["qty"])

        products = (await session.scalars(
            select(ProductTwinRow).where(ProductTwinRow.id.in_(qty_by_product.keys()))
        )).all()
        products_map = {p.id: p for p in products}

        order_items_payload: list[OrderItemPayload] = []
        total = 0.0

        for pid, qty in qty_by_product.items():
            product = products_map.get(pid)
            if not product:
                raise EntityNotFoundError(f"Produit introuvable : {pid}")
            unit_price = float(product.price)
            total += unit_price * qty
            order_items_payload.append(
                OrderItemPayload(product_id=pid, qty=qty, unit_price=unit_price)
            )

        order_id = uuid.uuid4()

        # 1. Événement commercial : stock décrémenté + orders + order_items
        try:
            await apply(
                session,
                OrderPlaced(
                    order_id=order_id,
                    client_id=client_id,
                    items=order_items_payload,
                    total=round(total, 2),
                ),
            )
        except ValueError as exc:
            raise InsufficientStockError(str(exc)) from exc

        # 2. Événement client : historique d'achat
        await apply(
            session,
            PurchaseRecorded(
                client_id=client_id,
                order_id=order_id,
                product_ids=list(qty_by_product.keys()),
            ),
        )

        await session.commit()
        order = await session.scalar(
            select(Order).options(*ORDER_LOAD).where(Order.id == order_id)
        )
        return order

    except Exception:
        await session.rollback()
        raise


async def cancel_order(session: AsyncSession, order_id: UUID) -> Order:
    """Annule une commande et restitue le stock dans une seule transaction."""
    try:
        order = await session.scalar(
            select(Order).options(*ORDER_LOAD).where(Order.id == order_id)
        )
        if order is None:
            raise EntityNotFoundError(f"Commande introuvable : {order_id}")
        if order.status in (OrderStatus.cancelled, OrderStatus.delivered):
            raise OrderNotCancellableError(f"Commande non annulable : {order_id}")

        await apply(session, OrderCancelled(order_id=order_id))
        await session.commit()
        order = await session.scalar(
            select(Order).options(*ORDER_LOAD).where(Order.id == order_id)
        )
        return order
    except OrderNotCancellableError:
        await session.rollback()
        raise
    except ValueError as exc:
        await session.rollback()
        raise EntityNotFoundError(str(exc)) from exc
    except Exception:
        await session.rollback()
        raise


async def advance_order(session: AsyncSession, order_id: UUID, status: str) -> Order:
    """Fait passer une commande à « préparée » puis « livrée », sans sauter d'étape."""
    try:
        order = await session.scalar(
            select(Order).options(*ORDER_LOAD).where(Order.id == order_id)
        )
        if order is None:
            raise EntityNotFoundError(f"Commande introuvable : {order_id}")
        if NEXT_STATUS.get(order.status) != status:
            raise InvalidTransitionError(
                f"Une commande « {order.status.value} » ne peut pas passer à « {status} »."
            )
        await apply(session, OrderStatusChanged(order_id=order_id, status=status))
        await session.commit()
        return await session.scalar(
            select(Order).options(*ORDER_LOAD).where(Order.id == order_id)
        )
    except Exception:
        await session.rollback()
        raise
