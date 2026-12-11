from datetime import datetime

from pydantic import BaseModel, Field
from app.shemas.client import TwinEventResponse
from app.shemas.commande import OrderResponse


# Schémas Stock et Inventaire

class RestockRequest(BaseModel):
    product_id: str
    qty: int = Field(gt=0)
    supplier_id: int | None = None


class RestockResponse(BaseModel):
    product_id: str
    quantity: int


class ProductInventoryStatus(BaseModel):
    product_id: str
    name: str
    price: float
    quantity: int
    low_stock_threshold: int
    low_stock: bool
    sales_7d: int
    days_of_stock: float | None


class CommercialOrderSummary(BaseModel):
    order_id: str
    client_id: str
    status: str
    total: float
    created_at: datetime


class CommercialTwinResponse(BaseModel):
    inventory: list[ProductInventoryStatus]
    recent_orders: list[CommercialOrderSummary]
    recent_events: list[TwinEventResponse]
    low_stock_count: int