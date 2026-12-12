from datetime import datetime
from uuid import UUID

from typing import Literal

from pydantic import BaseModel, ConfigDict, Field


# Schémas Commandes

class OrderItemCreate(BaseModel):
    product_id: str
    qty: int = Field(default=1, gt=0)


class OrderCreateRequest(BaseModel):
    client_id: UUID
    items: list[OrderItemCreate] = Field(..., min_length=1)


class OrderItemResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    product_id: str
    qty: int
    unit_price: float


class OrderResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    order_id: UUID = Field(validation_alias="id")
    client_id: UUID
    status: str
    total: float
    created_at: datetime
    items: list[OrderItemResponse]


class OrderStatusRequest(BaseModel):
    status: Literal["prepared", "delivered"]
