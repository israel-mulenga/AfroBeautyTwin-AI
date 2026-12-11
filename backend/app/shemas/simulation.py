from uuid import UUID

from pydantic import BaseModel, Field, field_validator, model_validator

from app.shemas.recommendation import ExcludedProductResponse, RecommendationItemResponse
from app.shemas.profile import Goal, HairType, Porosity


class WeightRequest(BaseModel):
    w1: float = Field(ge=0, le=1)
    w2: float = Field(ge=0, le=1)
    w3: float = Field(ge=0, le=1)

    @model_validator(mode="after")
    def validate_sum(self):
        if abs(self.w1 + self.w2 + self.w3 - 1.0) > 1e-6:
            raise ValueError("La somme des poids doit être égale à 1.")
        return self


class SimulationProfileRequest(BaseModel):
    hair_type: HairType | None = None
    porosity: Porosity | None = None
    sensitive_skin: bool | None = None
    goals: list[Goal] | None = None
    budget_max: float | None = Field(default=None, ge=0)
    prefers_african_makers: bool | None = None


class SimulationRequest(BaseModel):
    client_id: UUID
    set_stock: dict[str, int] | None = None
    weights: WeightRequest | None = None
    set_profile: SimulationProfileRequest | None = None
    k: int = Field(default=3, ge=1, le=20)

    @field_validator("set_stock")
    @classmethod
    def validate_stock(cls, stock):
        if stock is not None and any(quantity < 0 for quantity in stock.values()):
            raise ValueError("Les stocks simulés doivent être positifs ou nuls.")
        return stock


class RecommendationSnapshot(BaseModel):
    recommendations: list[RecommendationItemResponse]
    excluded: list[ExcludedProductResponse]


class SimulationResponse(BaseModel):
    before: RecommendationSnapshot
    after: RecommendationSnapshot
    changes: list[str]

