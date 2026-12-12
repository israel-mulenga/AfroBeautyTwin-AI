"""Mots de passe et jetons : ce que l'API de connexion garantit."""
import base64
import json

from app.core.security import create_token, decode_token, hash_password, verify_password

SECRET = "a-test-secret-with-more-than-32-characters"


def test_a_password_is_hashed_with_a_random_salt():
    first, second = hash_password("motdepasse1"), hash_password("motdepasse1")
    assert "motdepasse1" not in first
    assert first != second                        # sel different a chaque fois
    assert verify_password("motdepasse1", first) and verify_password("motdepasse1", second)


def test_a_wrong_or_malformed_password_is_refused():
    stored = hash_password("motdepasse1")
    assert not verify_password("motdepasse2", stored)
    assert not verify_password("", stored)
    for bad in ("", "n'importe quoi", "md5$a$b", "scrypt$%%%$%%%"):
        assert not verify_password("motdepasse1", bad)


def test_a_token_carries_its_role_and_client():
    token = create_token("client", "abc", secret=SECRET)
    data = decode_token(token, secret=SECRET)
    assert data["role"] == "client" and data["client_id"] == "abc"
    assert decode_token(create_token("salon", secret=SECRET), secret=SECRET)["role"] == "salon"


def test_an_expired_token_is_refused():
    token = create_token("client", "abc", now=1_000_000, ttl_hours=1, secret=SECRET)
    assert decode_token(token, now=1_000_000 + 3599, secret=SECRET) is not None
    assert decode_token(token, now=1_000_000 + 3601, secret=SECRET) is None


def test_a_forged_token_is_refused():
    token = create_token("client", "abc", secret=SECRET)
    assert decode_token(token, secret="another-secret-with-more-than-32-chars") is None
    payload, signature = token.split(".")
    # Un jeton « cliente » transforme en jeton « salon » garde l'ancienne signature : refuse
    claims = json.loads(base64.urlsafe_b64decode(payload + "=" * (-len(payload) % 4)))
    claims["role"] = "salon"
    forged = base64.urlsafe_b64encode(json.dumps(claims).encode()).rstrip(b"=").decode()
    assert decode_token(f"{forged}.{signature}", secret=SECRET) is None
    for junk in ("", "abc", "a.b", "a.b.c", "....", None):
        assert decode_token(junk, secret=SECRET) is None
