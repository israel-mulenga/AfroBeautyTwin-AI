from typing import Literal

from pydantic import BaseModel, Field, field_validator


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


# --- Fiche d'article envoyée par le salon (POST /products et PUT /products/{id}) ---

HairTypeOrAll = Literal["*", "3A", "3B", "3C", "4A", "4B", "4C"]
PorosityOrAll = Literal["*", "basse", "moyenne", "haute"]


def _unique(values: list[str]) -> list[str]:
    """Sans doublon, dans l'ordre d'arrivée."""
    return list(dict.fromkeys(values))


class ProductSheetRequest(BaseModel):
    """La fiche d'un article. `stock` absent : pour un article existant, le stock ne change pas."""

    name: str = Field(min_length=1, max_length=120)
    category: str = Field(min_length=1, max_length=60)
    price: float = Field(gt=0)
    stock: int | None = Field(default=None, ge=0)
    hair_types: list[HairTypeOrAll] = Field(min_length=1)
    porosities: list[PorosityOrAll] = Field(min_length=1)
    tags: list[str] = Field(default_factory=list)
    # None = liste inconnue. Une liste VIDE serait lue comme « aucun ingrédient », donc sûre : refusée.
    ingredients: list[str] | None = None
    evidence: int | None = Field(default=None, ge=0, le=3)
    african_maker: bool = False
    warnings: list[str] = Field(default_factory=list)

    @field_validator("name", "category")
    @classmethod
    def not_blank(cls, value: str) -> str:
        value = value.strip()
        if not value:
            raise ValueError("Ne peut pas être vide.")
        return value

    @field_validator("hair_types", "porosities")
    @classmethod
    def collapse_all(cls, values: list[str]) -> list[str]:
        """« * » vaut pour toutes les valeurs : inutile d'en lister d'autres."""
        return ["*"] if "*" in values else _unique(values)

    @field_validator("tags", "warnings")
    @classmethod
    def clean_texts(cls, values: list[str]) -> list[str]:
        return _unique([value.strip() for value in values if value.strip()])

    @field_validator("ingredients")
    @classmethod
    def clean_ingredients(cls, values: list[str] | None) -> list[str] | None:
        if values is None:
            return None
        cleaned = _unique([value.strip().lower() for value in values if value.strip()])
        if not cleaned:
            raise ValueError(
                "Une liste d'ingrédients vide n'est pas une liste connue : envoyez null si elle est inconnue."
            )
        return cleaned
