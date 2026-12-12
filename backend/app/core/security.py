"""Mots de passe et jetons, avec la seule bibliotheque standard (aucune dependance a ajouter).

- mot de passe : scrypt avec un sel aleatoire, jamais stocke en clair ;
- jeton : JSON signe en HMAC-SHA256 avec SECRET_KEY, valable TOKEN_TTL_HOURS heures.
"""
import base64
import hashlib
import hmac
import json
import os
import time

from app.core.config import settings

_SCRYPT = {"n": 2**14, "r": 8, "p": 1}
MIN_PASSWORD_LENGTH = 8


def _b64(data: bytes) -> str:
    return base64.urlsafe_b64encode(data).rstrip(b"=").decode()


def _unb64(text: str) -> bytes:
    return base64.urlsafe_b64decode(text + "=" * (-len(text) % 4))


def hash_password(password: str) -> str:
    salt = os.urandom(16)
    digest = hashlib.scrypt(password.encode(), salt=salt, **_SCRYPT)
    return f"scrypt${_b64(salt)}${_b64(digest)}"


def verify_password(password: str, stored: str) -> bool:
    try:
        scheme, salt, expected = stored.split("$")
        if scheme != "scrypt":
            return False
        digest = hashlib.scrypt(password.encode(), salt=_unb64(salt), **_SCRYPT)
        return hmac.compare_digest(digest, _unb64(expected))
    except (ValueError, TypeError):
        return False


# Calcule une fois : sert a verifier un mot de passe quand l'email est inconnu, pour que la
# reponse prenne le meme temps et ne revele pas si un compte existe.
DUMMY_HASH = hash_password("aucun-compte")


def create_token(role: str, client_id: str | None = None, *, now: float | None = None,
                 ttl_hours: int | None = None, secret: str | None = None) -> str:
    issued = time.time() if now is None else now
    ttl = settings.TOKEN_TTL_HOURS if ttl_hours is None else ttl_hours
    payload = _b64(json.dumps({"role": role, "client_id": client_id, "exp": int(issued + ttl * 3600)}).encode())
    return f"{payload}.{_sign(payload, secret)}"


def decode_token(token: str, *, now: float | None = None, secret: str | None = None) -> dict | None:
    """Le contenu du jeton, ou None s'il est falsifie, mal forme ou expire."""
    try:
        payload, signature = token.split(".")
        if not hmac.compare_digest(signature, _sign(payload, secret)):
            return None
        data = json.loads(_unb64(payload))
        if data["exp"] < (time.time() if now is None else now):
            return None
        if data["role"] not in ("client", "salon"):
            return None
        return data
    except (ValueError, KeyError, TypeError, AttributeError):
        return None


def _sign(payload: str, secret: str | None) -> str:
    key = (secret or settings.SECRET_KEY).encode()
    return _b64(hmac.new(key, payload.encode(), hashlib.sha256).digest())
