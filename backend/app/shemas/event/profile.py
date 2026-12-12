from uuid import UUID
from typing import Literal
from pydantic import BaseModel, Field

from app.shemas.profile import Goal, HairType, Porosity



class ProfileCreated(BaseModel):
    type: Literal["profile_created"] = "profile_created"
    client_id: UUID
    display_name: str
    hair_type: HairType
    porosity: Porosity
    sensitive_skin: bool = False
    goals: list[Goal] = Field(default_factory=list)
    budget_max: float | None = None
    prefers_african_makers: bool = False
    photo_consent: bool = False
    allergies: list[str] = Field(default_factory=list)
    w1: float = 0.5
    w2: float = 0.2
    w3: float = 0.3


class ProfileUpdated(BaseModel):
    type: Literal["profile_updated"] = "profile_updated"
    client_id: UUID
    display_name: str | None = None
    hair_type: HairType | None = None
    porosity: Porosity | None = None
    sensitive_skin: bool | None = None
    allergies: list[str] | None = None
    goals: list[Goal] | None = None
    budget_max: float | None = None
    prefers_african_makers: bool | None = None
    photo_consent: bool | None = None
    w1: float | None = None
    w2: float | None = None
    w3: float | None = None