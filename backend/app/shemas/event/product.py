from typing import Literal

from pydantic import BaseModel, Field


class ProductUpserted(BaseModel):
    type: Literal["product_upserted"] = "product_upserted"
    product_id: str
    name: str
    category: str
    price: float
    hair_types: list[str] = Field(default_factory=lambda: ["*"])
    porosities: list[str] = Field(default_factory=lambda: ["*"])
    tags: list[str] = Field(default_factory=list)
    ingredients: list[str] | None = None
    evidence: int | None = Field(default=None, ge=0, le=3)
    african_maker: bool = False
    warnings: list[str] = Field(default_factory=list)
    supplier_id: int | None = None
    initial_stock: int = Field(default=0, ge=0)
    low_stock_threshold: int = Field(default=5, ge=0)