from typing import Literal

from pydantic import BaseModel, Field


class Restock(BaseModel):
    type: Literal["restock"] = "restock"
    product_id: str
    qty: int = Field(gt=0)
    supplier_id: int | None = None


class StockAdjusted(BaseModel):
    type: Literal["stock_adjusted"] = "stock_adjusted"
    product_id: str
    new_quantity: int = Field(ge=0)
    reason: str