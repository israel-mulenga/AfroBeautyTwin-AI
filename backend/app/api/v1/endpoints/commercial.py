from datetime import datetime, timedelta, timezone

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import desc, func, select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.core.database import get_db
from app.models.jumeau_produit import ProductTwinRow
from app.models.jumeau_commercial import (
    OrderItemRow, Order,
    OrderStatus, Inventory
)
from app.models.twin_event import TwinScope, TwinEvent
from app.event import apply
from app.shemas.event.stock import Restock
from app.shemas.stock import (
    CommercialOrderSummary,
    RestockRequest,
    RestockResponse,
    CommercialTwinResponse,
    ProductInventoryStatus,
)


router = APIRouter()


@router.post("/stock/restock", response_model=RestockResponse, status_code=200)
async def restock_product(payload: RestockRequest, db: AsyncSession = Depends(get_db)):
    try:
        event = await apply(
            db,
            Restock(
                product_id=payload.product_id,
                qty=payload.qty,
                supplier_id=payload.supplier_id,
            ),
        )
        await db.commit()
        inv = await db.get(Inventory, payload.product_id)
        return {
            "product_id": payload.product_id,
            "quantity": inv.quantity if inv else None,
        }
    except ValueError as exc:
        await db.rollback()
        raise HTTPException(status_code=404, detail=str(exc)) from exc


@router.get("/twins/commercial", response_model=CommercialTwinResponse)
async def get_commercial_twin(db: AsyncSession = Depends(get_db)):
    seven_days_ago = datetime.now(timezone.utc) - timedelta(days=7)

    # Ventes des 7 derniers jours par produit (commandes non annulées)
    sales_rows = (await db.execute(
        select(OrderItemRow.product_id, func.coalesce(func.sum(OrderItemRow.qty), 0))
        .join(Order, Order.id == OrderItemRow.order_id)
        .where(
            Order.status != OrderStatus.cancelled,
            Order.created_at >= seven_days_ago,
        )
        .group_by(OrderItemRow.product_id)
    )).all()
    sales_7d_map = {pid: int(total_qty) for pid, total_qty in sales_rows}

    # Stock courant joint aux fiches produits
    prod_rows = (await db.execute(
        select(ProductTwinRow, Inventory)
        .join(Inventory, Inventory.product_id == ProductTwinRow.id)
        .order_by(ProductTwinRow.id.asc())
    )).all()

    inventory_statuses: list[ProductInventoryStatus] = []
    for prod, inv in prod_rows:
        sales_7d = sales_7d_map.get(prod.id, 0)
        days_left = round(inv.quantity / (sales_7d / 7.0), 1) if sales_7d > 0 else None
        inventory_statuses.append(
            ProductInventoryStatus(
                product_id=prod.id,
                name=prod.name,
                price=float(prod.price),
                quantity=inv.quantity,
                low_stock_threshold=inv.low_stock_threshold,
                low_stock=inv.quantity <= inv.low_stock_threshold,
                sales_7d=sales_7d,
                days_of_stock=days_left,
            )
        )

    recent_orders = (await db.scalars(
        select(Order).options(selectinload(Order.items)).order_by(desc(Order.created_at)).limit(15)
    )).all()

    recent_events = (await db.scalars(
        select(TwinEvent)
        .where(TwinEvent.twin == TwinScope.commercial)
        .order_by(desc(TwinEvent.id))
        .limit(20)
    )).all()

    order_summaries = [
        CommercialOrderSummary(
            order_id=str(order.id),
            client_id=str(order.client_id),
            status=order.status.value,
            total=float(order.total),
            created_at=order.created_at,
        )
        for order in recent_orders
    ]

    return CommercialTwinResponse(
        inventory=inventory_statuses,
        recent_orders=order_summaries,
        recent_events=recent_events,
        low_stock_count=sum(item.low_stock for item in inventory_statuses),
    )