"""Inscription, connexion et poids du score choisis dans le profil."""
import time
import uuid

import pytest

from app.core.config import settings
from app.core.security import create_token

PROFILE = dict(
    display_name="Nadia (test)", hair_type="3B", porosity="moyenne", sensitive_skin=False,
    goals=["definition"], budget_max=15, prefers_african_makers=False, allergies=[],
)
PASSWORD = "motdepasse-test"


def new_email() -> str:
    return f"nadia-{uuid.uuid4().hex[:10]}@example.com"


def register(api, **overrides):
    body = {**PROFILE, "email": new_email(), "password": PASSWORD, **overrides}
    return api.post("/auth/register", json=body), body


def bearer(token: str) -> dict:
    return {"Authorization": f"Bearer {token}"}


# --- inscription ------------------------------------------------------------------------------------

def test_register_creates_the_twin_and_logs_in(api):
    r, body = register(api)
    assert r.status_code == 201, r.text
    data = r.json()
    assert data["role"] == "client" and data["token_type"] == "bearer" and data["expires_in"] > 0
    me = api.get("/auth/me", headers=bearer(data["access_token"])).json()
    assert me == {"role": "client", "client_id": data["client_id"]}
    twin = api.get(f"/twins/client/{data['client_id']}").json()["twin"]
    assert twin["profile"]["display_name"] == "Nadia (test)" and twin["profile"]["hair_type"] == "3B"
    assert "password" not in r.text and "password_hash" not in api.get(f"/twins/client/{data['client_id']}").text


def test_the_email_is_not_case_sensitive_and_unique(api):
    r, body = register(api, email=f"Maj-{uuid.uuid4().hex[:8]}@Example.com")
    assert r.status_code == 201
    again, _ = register(api, email=body["email"].lower())
    assert again.status_code == 409 and again.json()["error"]["code"] == "email_taken"


def test_the_salon_email_cannot_be_registered(api):
    r, _ = register(api, email=settings.SALON_EMAIL)
    assert r.status_code == 409


@pytest.mark.parametrize("changes", [
    {"password": "court"},                       # moins de 8 caracteres
    {"email": "pas-un-email"},
    {"email": ""},
    {"weights": {"w1": 0.5, "w2": 0.5, "w3": 0.5}},
    {"allergies": ["ingredient-inconnu"]},
])
def test_an_invalid_registration_is_refused_and_creates_nothing(api, changes):
    r, body = register(api, **changes)
    assert r.status_code == 422, r.text
    login = api.post("/auth/login", json={"email": body["email"], "password": body["password"]})
    assert login.status_code == 401


# --- connexion --------------------------------------------------------------------------------------

def test_login_returns_a_token_for_the_right_password(api):
    r, body = register(api)
    login = api.post("/auth/login", json={"email": body["email"].upper(), "password": PASSWORD})
    assert login.status_code == 200
    assert login.json()["client_id"] == r.json()["client_id"]


def test_wrong_password_and_unknown_email_get_the_same_answer(api):
    _, body = register(api)
    wrong = api.post("/auth/login", json={"email": body["email"], "password": "mauvais-mot-de-passe"})
    unknown = api.post("/auth/login", json={"email": new_email(), "password": PASSWORD})
    assert wrong.status_code == unknown.status_code == 401
    assert wrong.json() == unknown.json()
    assert wrong.json()["error"]["code"] == "invalid_credentials"


def test_the_salon_logs_in_with_its_own_account(api):
    ok = api.post("/auth/login", json={"email": settings.SALON_EMAIL, "password": settings.SALON_PASSWORD})
    assert ok.status_code == 200 and ok.json()["role"] == "salon" and ok.json()["client_id"] is None
    assert api.get("/auth/me", headers=bearer(ok.json()["access_token"])).json()["role"] == "salon"
    bad = api.post("/auth/login", json={"email": settings.SALON_EMAIL, "password": "autre-mot-de-passe"})
    assert bad.status_code == 401


def test_the_demo_accounts_exist(api):
    for email in ("aicha@example.com", "mireille@example.com"):
        r = api.post("/auth/login", json={"email": email, "password": settings.DEMO_PASSWORD})
        assert r.status_code == 200 and r.json()["role"] == "client", email


# --- jetons -----------------------------------------------------------------------------------------

def test_me_needs_a_valid_token(api, anon):
    assert anon.get("/auth/me").status_code == 401
    assert anon.get("/auth/me", headers={"Authorization": "Bearer n-importe-quoi"}).status_code == 401
    assert anon.get("/auth/me", headers={"Authorization": "Basic abc"}).status_code == 401
    expired = create_token("client", str(uuid.uuid4()), now=time.time() - 13 * 3600)
    r = anon.get("/auth/me", headers=bearer(expired))
    assert r.status_code == 401 and r.json()["error"]["code"] == "unauthenticated"
    assert r.headers["www-authenticate"] == "Bearer"


# --- poids du score dans le profil ------------------------------------------------------------------

def test_default_weights_are_kept_when_the_client_chooses_none(api):
    r, _ = register(api)
    twin = api.get(f"/twins/client/{r.json()['client_id']}").json()["twin"]
    assert twin["profile"]["weights"] == {"w1": 0.5, "w2": 0.2, "w3": 0.3}


def test_chosen_weights_are_saved_and_used_for_the_recommendations(api):
    r, _ = register(api, weights={"w1": 0.2, "w2": 0.6, "w3": 0.2})
    cid = r.json()["client_id"]
    assert api.get(f"/twins/client/{cid}").json()["twin"]["profile"]["weights"] == {"w1": 0.2, "w2": 0.6, "w3": 0.2}
    reco = api.get(f"/clients/{cid}/recommendations").json()
    assert reco["weights"] == {"w1": 0.2, "w2": 0.6, "w3": 0.2}
    # Des poids donnes dans l'adresse l'emportent, pour un essai sans rien enregistrer
    other = api.get(f"/clients/{cid}/recommendations", params={"w1": 1, "w2": 0, "w3": 0}).json()
    assert other["weights"] == {"w1": 1, "w2": 0, "w3": 0}
    assert api.get(f"/twins/client/{cid}").json()["twin"]["profile"]["weights"]["w2"] == 0.6


def test_changing_the_weights_makes_a_new_twin_version(api):
    r, _ = register(api)
    cid = r.json()["client_id"]
    put = api.put(f"/clients/{cid}/profile", json={"weights": {"w1": 0.1, "w2": 0.1, "w3": 0.8}})
    assert put.status_code == 200, put.text
    twin = put.json()
    assert twin["version"] == 2 and twin["profile"]["weights"] == {"w1": 0.1, "w2": 0.1, "w3": 0.8}
    versions = api.get(f"/twins/client/{cid}").json()["versions"]
    assert versions[-1]["snapshot"]["weights"] == {"w1": 0.1, "w2": 0.1, "w3": 0.8}
    assert versions[0]["snapshot"]["weights"] == {"w1": 0.5, "w2": 0.2, "w3": 0.3}


@pytest.mark.parametrize("weights", [
    {"w1": 0.5, "w2": 0.5, "w3": 0.5}, {"w1": -0.1, "w2": 0.6, "w3": 0.5}, {"w1": 1.2, "w2": 0, "w3": -0.2}, {"w1": 0.5},
])
def test_invalid_weights_are_refused_in_the_profile(api, weights):
    r, _ = register(api)
    cid = r.json()["client_id"]
    put = api.put(f"/clients/{cid}/profile", json={"weights": weights})
    assert put.status_code == 422 and put.json()["error"]["code"] == "validation_error"
    assert api.get(f"/twins/client/{cid}").json()["twin"]["version"] == 1


def test_partial_weights_in_the_address_are_refused(api):
    r, _ = register(api)
    reply = api.get(f"/clients/{r.json()['client_id']}/recommendations", params={"w1": 0.5})
    assert reply.status_code == 422


def test_the_simulation_starts_from_the_chosen_weights(api):
    r, _ = register(api, weights={"w1": 0.0, "w2": 1.0, "w3": 0.0})
    cid = r.json()["client_id"]
    sim = api.post("/simulate", json={"client_id": cid, "set_stock": {}}).json()
    reco = api.get(f"/clients/{cid}/recommendations").json()
    assert [x["product_id"] for x in sim["before"]["recommendations"]] == [x["product_id"] for x in reco["recommendations"]]
