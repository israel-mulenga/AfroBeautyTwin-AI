from typing import Literal
from uuid import UUID

from pydantic import BaseModel, Field

class OrderItemPayload(BaseModel):
    product_id: str
    qty: int = Field(gt=0)
    unit_price: float


class OrderPlaced(BaseModel):
    type: Literal["order_placed"] = "order_placed"
    order_id: UUID
    client_id: UUID
    items: list[OrderItemPayload]
    total: float


class OrderCancelled(BaseModel):
    type: Literal["order_cancelled"] = "order_cancelled"
    order_id: UUID


class OrderStatusChanged(BaseModel):
    type: Literal["order_status_changed"] = "order_status_changed"
    order_id: UUID
    status: Literal["prepared", "delivered"]
