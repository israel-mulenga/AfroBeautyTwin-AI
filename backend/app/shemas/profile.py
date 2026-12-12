from typing import Literal

from pydantic import BaseModel, Field, model_validator


HairType = Literal["3A", "3B", "3C", "4A", "4B", "4C"]
Porosity = Literal["basse", "moyenne", "haute"]
Goal = Literal["hydratation", "definition", "croissance", "reparation"]


# Schémas Profil


class WeightRequest(BaseModel):
    """Poids du score R = w1*M + w2*E + w3*U : compatibilité, preuves, préférences."""

    w1: float = Field(ge=0, le=1)
    w2: float = Field(ge=0, le=1)
    w3: float = Field(ge=0, le=1)

    @model_validator(mode="after")
    def validate_sum(self):
        if abs(self.w1 + self.w2 + self.w3 - 1.0) > 1e-6:
            raise ValueError("La somme des poids doit être égale à 1.")
        return self


class ProfileUpdateRequest(BaseModel):
    display_name: str | None = Field(default=None, min_length=1)
    hair_type: HairType | None = None
    porosity: Porosity | None = None
    sensitive_skin: bool | None = None
    allergies: list[str] | None = None
    goals: list[Goal] | None = None
    budget_max: float | None = Field(default=None, ge=0)
    prefers_african_makers: bool | None = None
    photo_consent: bool | None = None
    weights: WeightRequest | None = None