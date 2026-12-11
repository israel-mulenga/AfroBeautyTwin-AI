from pydantic import BaseModel


class IngredientResponse(BaseModel):
    id: str
    label: str
    terms: list[str]


class SupplierResponse(BaseModel):
    name: str
    country: str
    is_african: bool
    lead_time_days: int


class ProductResponse(BaseModel):
    id: str
    name: str
    category: str
    price: float
    stock: int
    hair_types: list[str]
    porosities: list[str]
    tags: list[str]
    ingredients: list[str] | None
    evidence: int | None
    african_maker: bool
    warnings: list[str]
    supplier: SupplierResponse | None