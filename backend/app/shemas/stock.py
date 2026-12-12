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
    supplier_id: int | None = None
    supplier_name: str | None = None
    supplier_is_african: bool | None = None
    lead_time_days: int | None = None
    feedback_count: int = 0
    irritation_count: int = 0
    avg_rating: float | None = None
    irritation_alert: bool = False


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
    # Part du chiffre d'affaires des 7 derniers jours venant de fabricants africains (None sans vente)
    african_share_7d: float | None = None
    irritation_alert_threshold: int = 2


class SupplierItem(BaseModel):
    id: int
    name: str
    country: str
    is_african: bool
    lead_time_days: int


class DemandLine(BaseModel):
    product_id: str
    name: str
    wanted_by: int              # clientes dont ce produit est dans les 3 premiers soins
    lost_to_stock_out: int      # clientes qui l'auraient eu dans leurs 3 premiers soins sans la rupture
    stock: int
    low_stock: bool
    lead_time_days: int | None = None


class DemandResponse(BaseModel):
    clients: int
    lines: list[DemandLine]


class SalonFeedbackItem(BaseModel):
    """Un avis d'une cliente sur un produit acheté, tel que le salon le lit."""

    feedback_id: int
    client_name: str
    product_id: str
    product_name: str
    rating: int
    irritation: bool
    comment: str | None = None
    created_at: datetime
