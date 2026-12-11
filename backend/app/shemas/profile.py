from typing import Literal

from pydantic import BaseModel, Field


HairType = Literal["3A", "3B", "3C", "4A", "4B", "4C"]
Porosity = Literal["basse", "moyenne", "haute"]
Goal = Literal["hydratation", "definition", "croissance", "reparation"]


# Schémas Profil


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