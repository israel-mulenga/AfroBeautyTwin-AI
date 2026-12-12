"""Dépendances d'authentification : qui appelle, et a-t-il le droit ?"""
from dataclasses import dataclass
from uuid import UUID

from fastapi import Depends, Header, HTTPException

from app.core.security import decode_token


@dataclass(frozen=True)
class AuthUser:
    role: str                   # "client" | "salon"
    client_id: UUID | None      # None pour le salon

    @property
    def is_salon(self) -> bool:
        return self.role == "salon"


def _unauthenticated() -> HTTPException:
    return HTTPException(
        status_code=401,
        detail={"code": "unauthenticated", "message": "Connexion requise."},
        headers={"WWW-Authenticate": "Bearer"},
    )


async def current_user(authorization: str | None = Header(default=None)) -> AuthUser:
    scheme, _, token = (authorization or "").partition(" ")
    data = decode_token(token.strip()) if scheme.lower() == "bearer" else None
    if data is None:
        raise _unauthenticated()
    try:
        client_id = UUID(data["client_id"]) if data.get("client_id") else None
    except ValueError:
        raise _unauthenticated() from None
    if data["role"] == "client" and client_id is None:
        raise _unauthenticated()
    return AuthUser(role=data["role"], client_id=client_id)


def _forbidden() -> HTTPException:
    return HTTPException(
        status_code=403,
        detail={"code": "forbidden", "message": "Vous n'avez pas accès à cette ressource."},
    )


async def require_salon(user: AuthUser = Depends(current_user)) -> AuthUser:
    if not user.is_salon:
        raise _forbidden()
    return user


def ensure_owner_or_salon(user: AuthUser, client_id: UUID) -> None:
    """Une cliente n'accède qu'à ses propres données ; le salon accède à toutes."""
    if not user.is_salon and user.client_id != client_id:
        raise _forbidden()

