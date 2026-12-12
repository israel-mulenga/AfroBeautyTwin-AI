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
    product_name: str
    qty: int
    unit_price: float


class OrderResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    order_id: UUID
    client_id: UUID
    client_name: str
    status: str
    total: float
    created_at: datetime
    items: list[OrderItemResponse]

    @classmethod
    def from_order(cls, order) -> "OrderResponse":
        """La commande avec les noms lus dans ses relations (chargées avec ORDER_LOAD)."""
        return cls(
            order_id=order.id,
            client_id=order.client_id,
            client_name=order.client.display_name,
            status=order.status.value if hasattr(order.status, "value") else order.status,
            total=order.total,
            created_at=order.created_at,
            items=[
                OrderItemResponse(
                    product_id=item.product_id, product_name=item.product.name,
                    qty=item.qty, unit_price=item.unit_price,
                )
                for item in order.items
            ],
        )


class OrderStatusRequest(BaseModel):
    status: Literal["prepared", "delivered"]
