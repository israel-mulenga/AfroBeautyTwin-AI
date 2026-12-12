import re
from uuid import UUID

from pydantic import BaseModel, Field, field_validator

from app.core.security import MIN_PASSWORD_LENGTH
from app.shemas.client import ClientCreateRequest

_EMAIL = re.compile(r"^[^@\s]+@[^@\s]+\.[^@\s]+$")


def normalize_email(value: str) -> str:
    value = value.strip().lower()
    if not _EMAIL.match(value) or len(value) > 254:
        raise ValueError("Adresse email invalide.")
    return value


class RegisterRequest(ClientCreateRequest):
    """Le profil de ClientCreateRequest, plus les identifiants de la nouvelle cliente."""

    email: str = Field(examples=["aicha@example.com"])
    password: str = Field(min_length=MIN_PASSWORD_LENGTH, max_length=128)

    _check_email = field_validator("email")(lambda cls, v: normalize_email(v))


class LoginRequest(BaseModel):
    email: str = Field(max_length=254)
    password: str = Field(max_length=128)


class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    role: str
    client_id: UUID | None = None
    expires_in: int


class MeResponse(BaseModel):
    role: str
    client_id: UUID | None = None
