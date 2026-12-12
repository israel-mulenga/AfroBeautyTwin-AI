from uuid import UUID

from typing import Literal
from pydantic import BaseModel, ConfigDict

from app.shemas.client import ClientProfileResponse

# Schémas Recommandations

class RecommendationItemResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    product_id: str
    name: str
    score: float
    m: float
    e: float
    u: float
    reasons: list[str]
    warnings: list[str]
    tied: bool = False


class ExcludedProductResponse(BaseModel):
    product_id: str
    name: str
    reason: str
    code: Literal["out_of_stock", "allergen", "avoid_ingredient", "avoid_product"]


class RecommendationWeights(BaseModel):
    w1: float
    w2: float
    w3: float


class RecommendationsResponse(BaseModel):
    client_id: UUID
    weights: RecommendationWeights
    compared: int
    recommendations: list[RecommendationItemResponse]
    excluded: list[ExcludedProductResponse]


class DemoExampleResponse(BaseModel):
    """Exemple public : le profil d'une cliente fictive et ses soins."""

    profile: ClientProfileResponse
    ranking: RecommendationsResponse
