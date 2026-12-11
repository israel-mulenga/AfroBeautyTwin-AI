from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.core.database import get_db
from app.models.jumeau_commercial import Order
from app.shemas.commande import OrderResponse, OrderCreateRequest
from app.services.orders import (
    EntityNotFoundError,
    InsufficientStockError,
    OrderNotCancellableError,
    place_order,
    cancel_order
)

router = APIRouter()


@router.get("", response_model=list[OrderResponse])
async def list_orders(
    client_id: UUID | None = None,
    db: AsyncSession = Depends(get_db),
):
    statement = select(Order).options(selectinload(Order.items)).order_by(Order.created_at.desc())
    if client_id is not None:
        statement = statement.where(Order.client_id == client_id)
    return (await db.scalars(statement)).all()


@router.post("", response_model=OrderResponse, status_code=status.HTTP_201_CREATED)
async def create_order_endpoint(payload: OrderCreateRequest, db: AsyncSession = Depends(get_db)):
    try:
        items_data = [item.model_dump() for item in payload.items]
        order = await place_order(session=db, client_id=payload.client_id, items=items_data)
        return order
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
async def cancel_order_endpoint(order_id: UUID, db: AsyncSession = Depends(get_db)):
    try:
        order = await cancel_order(session=db, order_id=order_id)
        return order
    except EntityNotFoundError as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc
    except OrderNotCancellableError as exc:
        raise HTTPException(
            status_code=409,
            detail={"code": "order_not_cancellable", "message": str(exc)},
        ) from exc