from datetime import datetime
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field

from app.shemas.profile import Goal, HairType, Porosity, WeightRequest


# Schémas Client

class ClientCreateRequest(BaseModel):
    display_name: str | None = Field(default=None, min_length=1, examples=["Aïcha"])
    hair_type: HairType = Field(..., examples=["4B"])
    porosity: Porosity = Field(..., examples=["haute"])
    sensitive_skin: bool = False
    goals: list[Goal] = Field(default_factory=list, examples=[["hydratation"]])
    budget_max: float | None = Field(default=None, ge=0, examples=[20.0])
    prefers_african_makers: bool = False
    photo_consent: bool = False
    allergies: list[str] = Field(default_factory=list, examples=[["parfum"]])
    weights: WeightRequest | None = None   # absent = poids par défaut 0.5 / 0.2 / 0.3


class ClientProfileResponse(BaseModel):
    display_name: str
    hair_type: HairType
    porosity: Porosity
    sensitive_skin: bool
    allergies: list[str]
    goals: list[Goal]
    budget_max: float | None
    prefers_african_makers: bool
    weights: WeightRequest


class ClientTwinResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    client_id: UUID
    version: int
    updated_at: datetime
    profile: ClientProfileResponse
    exclusions: list["ClientExclusionResponse"]


class ClientExclusionResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    kind: str
    value: str
    source_event_id: int
    created_at: datetime


class ClientTwinVersionResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    version: int
    snapshot: dict
    event_id: int
    created_at: datetime


class TwinEventResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    twin: str
    entity_id: str
    type: str
    payload: dict
    created_at: datetime


class ClientFullTwinResponse(BaseModel):
    twin: ClientTwinResponse
    versions: list[ClientTwinVersionResponse]
    recent_events: list[TwinEventResponse]


class DemoClientResponse(BaseModel):
    client_id: UUID
    display_name: str
    summary: str
