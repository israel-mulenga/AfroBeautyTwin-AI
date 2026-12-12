from datetime import datetime, timedelta, timezone

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy import desc, func, select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.api.deps import require_salon
from app.core.database import get_db
from app.models.feedback import Feedback
from app.models.client_exclusion_row import ClientExclusionRow
from app.models.client_twin_row import ClientTwinRow
from app.models.jumeau_produit import ProductTwinRow, Supplier
from app.models.jumeau_commercial import (
    OrderItemRow, Order,
    OrderStatus, Inventory
)
from app.models.twin_event import TwinScope, TwinEvent
from app.event import apply
from app.shemas.event.stock import Restock
from app.reco.models import Weights
from app.services.demand import compute_demand
from app.services.mappers import load_catalog_for_engine, to_client_twin
from app.shemas.stock import (
    DemandLine,
    DemandResponse,
    SalonFeedbackItem,
    SupplierItem,
    CommercialOrderSummary,
    RestockRequest,
    RestockResponse,
    CommercialTwinResponse,
    ProductInventoryStatus,
)


# Irritations signalées sur un même produit à partir desquelles le salon est alerté
IRRITATION_ALERT = 2

router = APIRouter()


@router.post(
    "/stock/restock", response_model=RestockResponse, status_code=200,
    dependencies=[Depends(require_salon)],
)
async def restock_product(payload: RestockRequest, db: AsyncSession = Depends(get_db)):
    product = await db.get(ProductTwinRow, payload.product_id)
    if product is None:
        raise HTTPException(status_code=404, detail={"code": "not_found", "message": "Produit introuvable."})
    if payload.supplier_id is not None and await db.get(Supplier, payload.supplier_id) is None:
        raise HTTPException(status_code=404, detail={"code": "not_found", "message": "Fournisseur introuvable."})
    try:
        await apply(
            db,
            Restock(
                product_id=payload.product_id,
                qty=payload.qty,
                # Sans fournisseur précisé, c'est celui du produit
                supplier_id=payload.supplier_id if payload.supplier_id is not None else product.supplier_id,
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


@router.get("/suppliers", response_model=list[SupplierItem], dependencies=[Depends(require_salon)])
async def list_suppliers(db: AsyncSession = Depends(get_db)):
    return (await db.scalars(select(Supplier).order_by(Supplier.id))).all()


@router.get("/salon/feedback", response_model=list[SalonFeedbackItem], dependencies=[Depends(require_salon)])
async def list_feedback(limit: int = Query(default=200, ge=1, le=500), db: AsyncSession = Depends(get_db)):
    """Tous les avis des clientes, le plus récent d'abord : note, irritation et commentaire."""
    rows = (await db.scalars(
        select(Feedback)
        .options(selectinload(Feedback.client), selectinload(Feedback.product))
        .order_by(Feedback.created_at.desc(), Feedback.id.desc())
        .limit(limit)
    )).all()
    return [
        SalonFeedbackItem(
            feedback_id=row.id, client_name=row.client.display_name, product_id=row.product_id,
            product_name=row.product.name, rating=row.rating, irritation=row.irritation,
            comment=row.comment, created_at=row.created_at,
        )
        for row in rows
    ]


@router.get("/salon/demand", response_model=DemandResponse, dependencies=[Depends(require_salon)])
async def get_demand(db: AsyncSession = Depends(get_db)):
    """Ce que les jumeaux clients attendent, face au stock : où le salon risque de perdre des ventes."""
    twins = (await db.scalars(select(ClientTwinRow))).all()
    exclusions = (await db.scalars(select(ClientExclusionRow))).all()
    by_client: dict = {}
    for row in exclusions:
        by_client.setdefault(row.client_id, []).append(row)
    clients = [
        (to_client_twin(twin, by_client.get(twin.client_id, [])), Weights(twin.w1, twin.w2, twin.w3))
        for twin in twins
    ]
    products = await load_catalog_for_engine(db)
    inventory = {inv.product_id: inv for inv in (await db.scalars(select(Inventory))).all()}
    suppliers = {
        p.id: p.supplier.lead_time_days if p.supplier else None
        for p in (await db.scalars(select(ProductTwinRow).options(selectinload(ProductTwinRow.supplier)))).all()
    }
    low = {pid: inv.quantity <= inv.low_stock_threshold for pid, inv in inventory.items()}
    return DemandResponse(
        clients=len(clients),
        lines=[DemandLine(**line) for line in compute_demand(clients, products, suppliers, low)],
    )


@router.get("/twins/commercial", response_model=CommercialTwinResponse, dependencies=[Depends(require_salon)])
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

    # Chiffre d'affaires des 7 derniers jours : part issue de fabricants africains
    revenue = (await db.execute(
        select(ProductTwinRow.african_maker, func.coalesce(func.sum(OrderItemRow.qty * OrderItemRow.unit_price), 0))
        .select_from(OrderItemRow)
        .join(Order, Order.id == OrderItemRow.order_id)
        .join(ProductTwinRow, ProductTwinRow.id == OrderItemRow.product_id)
        .where(Order.status != OrderStatus.cancelled, Order.created_at >= seven_days_ago)
        .group_by(ProductTwinRow.african_maker)
    )).all()
    total_revenue = sum(float(amount) for _, amount in revenue)
    african_share = (
        round(sum(float(amount) for african, amount in revenue if african) / total_revenue, 3)
        if total_revenue > 0 else None
    )

    # Retours des clientes par produit : nombre d'avis, irritations, note moyenne
    feedback_rows = (await db.execute(
        select(
            Feedback.product_id,
            func.count(Feedback.id),
            func.count(Feedback.id).filter(Feedback.irritation.is_(True)),
            func.avg(Feedback.rating),
        ).group_by(Feedback.product_id)
    )).all()
    feedback_by_product = {pid: (int(n), int(bad), float(avg)) for pid, n, bad, avg in feedback_rows}

    # Stock courant joint aux fiches produits et à leur fournisseur
    prod_rows = (await db.execute(
        select(ProductTwinRow, Inventory)
        .join(Inventory, Inventory.product_id == ProductTwinRow.id)
        .options(selectinload(ProductTwinRow.supplier))
        .order_by(ProductTwinRow.id.asc())
    )).all()

    inventory_statuses: list[ProductInventoryStatus] = []
    for prod, inv in prod_rows:
        sales_7d = sales_7d_map.get(prod.id, 0)
        count, irritations, average = feedback_by_product.get(prod.id, (0, 0, None))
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
                supplier_id=prod.supplier_id,
                supplier_name=prod.supplier.name if prod.supplier else None,
                supplier_is_african=prod.supplier.is_african if prod.supplier else None,
                lead_time_days=prod.supplier.lead_time_days if prod.supplier else None,
                feedback_count=count,
                irritation_count=irritations,
                avg_rating=round(average, 2) if average is not None else None,
                irritation_alert=irritations >= IRRITATION_ALERT,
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
        african_share_7d=african_share,
        irritation_alert_threshold=IRRITATION_ALERT,
    )