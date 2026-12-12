import hmac
import uuid

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.deps import AuthUser, current_user
from app.core.config import settings
from app.core.database import get_db
from app.core.security import DUMMY_HASH, create_token, hash_password, verify_password
from app.models.account import Account
from app.services.clients import create_client_twin
from app.shemas.auth import LoginRequest, MeResponse, RegisterRequest, TokenResponse, normalize_email

router = APIRouter(prefix="/auth")


def _token_response(role: str, client_id: uuid.UUID | None) -> TokenResponse:
    token = create_token(role, str(client_id) if client_id else None)
    return TokenResponse(
        access_token=token, role=role, client_id=client_id, expires_in=settings.TOKEN_TTL_HOURS * 3600
    )


def _email_taken() -> HTTPException:
    return HTTPException(
        status_code=409,
        detail={"code": "email_taken", "message": "Un compte existe déjà avec cet email."},
    )


def _is_salon_email(email: str) -> bool:
    return bool(settings.SALON_EMAIL) and email == settings.SALON_EMAIL.strip().lower()


@router.post("/register", response_model=TokenResponse, status_code=status.HTTP_201_CREATED)
async def register(payload: RegisterRequest, db: AsyncSession = Depends(get_db)):
    """Crée la cliente, son jumeau et son compte, puis la connecte."""
    if _is_salon_email(payload.email) or await db.scalar(select(Account.id).where(Account.email == payload.email)):
        raise _email_taken()

    client_id = uuid.uuid4()
    try:
        await create_client_twin(db, client_id, payload)
    except ValueError as exc:
        await db.rollback()
        raise HTTPException(status_code=422, detail={"code": "validation_error", "message": str(exc)}) from exc
    db.add(Account(email=payload.email, password_hash=hash_password(payload.password), client_id=client_id))
    try:
        await db.commit()
    except IntegrityError as exc:       # deux inscriptions simultanées avec le même email
        await db.rollback()
        raise _email_taken() from exc
    return _token_response("client", client_id)


@router.post("/login", response_model=TokenResponse)
async def login(payload: LoginRequest, db: AsyncSession = Depends(get_db)):
    """Même réponse pour un email inconnu et un mauvais mot de passe : rien n'indique si le compte existe."""
    invalid = HTTPException(
        status_code=401,
        detail={"code": "invalid_credentials", "message": "Email ou mot de passe incorrect."},
    )
    try:
        email = normalize_email(payload.email)
    except ValueError:
        verify_password(payload.password, DUMMY_HASH)
        raise invalid from None

    if _is_salon_email(email):
        expected = settings.SALON_PASSWORD or ""
        if expected and hmac.compare_digest(payload.password.encode(), expected.encode()):
            return _token_response("salon", None)
        raise invalid

    account = await db.scalar(select(Account).where(Account.email == email))
    if not verify_password(payload.password, account.password_hash if account else DUMMY_HASH) or account is None:
        raise invalid
    return _token_response("client", account.client_id)


@router.get("/me", response_model=MeResponse)
async def me(user: AuthUser = Depends(current_user)):
    return MeResponse(role=user.role, client_id=user.client_id)
