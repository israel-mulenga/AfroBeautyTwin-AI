from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.api.deps import AuthUser, current_user, ensure_owner_or_salon, require_salon
from app.core.database import get_db
from app.models.jumeau_commercial import Order
from app.shemas.commande import OrderResponse, OrderCreateRequest, OrderStatusRequest
from app.services.orders import (
    ORDER_LOAD,
    EntityNotFoundError,
    InsufficientStockError,
    InvalidTransitionError,
    OrderNotCancellableError,
    place_order,
    cancel_order,
    advance_order,
)

router = APIRouter()


@router.get("", response_model=list[OrderResponse])
async def list_orders(
    client_id: UUID | None = None,
    user: AuthUser = Depends(current_user),
    db: AsyncSession = Depends(get_db),
):
    if client_id is None:
        if not user.is_salon:       # la liste de toutes les commandes est réservée au salon
            raise HTTPException(status_code=403, detail={"code": "forbidden", "message": "Vous n'avez pas accès à cette ressource."})
    else:
        ensure_owner_or_salon(user, client_id)
    statement = select(Order).options(*ORDER_LOAD).order_by(Order.created_at.desc())
    if client_id is not None:
        statement = statement.where(Order.client_id == client_id)
    return [OrderResponse.from_order(order) for order in (await db.scalars(statement)).all()]


@router.post("", response_model=OrderResponse, status_code=status.HTTP_201_CREATED)
async def create_order_endpoint(
    payload: OrderCreateRequest,
    user: AuthUser = Depends(current_user),
    db: AsyncSession = Depends(get_db),
):
    ensure_owner_or_salon(user, payload.client_id)
    try:
        items_data = [item.model_dump() for item in payload.items]
        order = await place_order(session=db, client_id=payload.client_id, items=items_data)
        return OrderResponse.from_order(order)
    except EntityNotFoundError as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc
    except InsufficientStockError as exc:
        raise HTTPException(
            status_code=409,
            detail={"code": "stock_insufficient", "message": str(exc)},
        ) from exc
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc


@router.post("/{order_id}/cancel", response_model=OrderResponse)
async def cancel_order_endpoint(
    order_id: UUID,
    user: AuthUser = Depends(current_user),
    db: AsyncSession = Depends(get_db),
):
    order = await db.get(Order, order_id)
    if order is None:
        raise HTTPException(status_code=404, detail=f"Commande introuvable : {order_id}")
    ensure_owner_or_salon(user, order.client_id)
    try:
        order = await cancel_order(session=db, order_id=order_id)
        return OrderResponse.from_order(order)
    except EntityNotFoundError as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc
    except OrderNotCancellableError as exc:
        raise HTTPException(
            status_code=409,
            detail={"code": "order_not_cancellable", "message": str(exc)},
        ) from exc


@router.post("/{order_id}/status", response_model=OrderResponse, dependencies=[Depends(require_salon)])
async def advance_order_endpoint(order_id: UUID, payload: OrderStatusRequest, db: AsyncSession = Depends(get_db)):
    """Le salon prépare puis livre une commande : payée → préparée → livrée."""
    try:
        return OrderResponse.from_order(await advance_order(session=db, order_id=order_id, status=payload.status))
    except EntityNotFoundError as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc
    except InvalidTransitionError as exc:
        raise HTTPException(
            status_code=409,
            detail={"code": "invalid_transition", "message": str(exc)},
        ) from exc
