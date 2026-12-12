"""Tests de l'API (dossier tests/api/) : ils écrivent dans la base (commandes, stocks, retours).

Ils ne tournent donc que si API_TESTS=1 est défini explicitement, sur une base migrée et alimentée :
  - CI : activé automatiquement (base jetable) ;
  - en local : make test-api (remet la démo à zéro ensuite).
"""
import os

import pytest

API_TESTS = os.environ.get("API_TESTS") == "1"


def pytest_collection_modifyitems(config, items):
    if API_TESTS:
        return
    skip = pytest.mark.skip(reason="Tests d'API : lancer avec API_TESTS=1 (base migrée et alimentée requise)")
    for item in items:
        if "tests/api/" in item.nodeid:
            item.add_marker(skip)


class As:
    """Le client HTTP de la session, avec le jeton d'un rôle (ou sans jeton) ajouté à chaque requête."""

    def __init__(self, client, token: str | None):
        self.client, self.token = client, token

    def request(self, method: str, url: str, **kwargs):
        headers = dict(kwargs.pop("headers", None) or {})
        if self.token and "Authorization" not in headers:
            headers["Authorization"] = f"Bearer {self.token}"
        return self.client.request(method, url, headers=headers, **kwargs)

    def get(self, url, **kw):
        return self.request("GET", url, **kw)

    def post(self, url, **kw):
        return self.request("POST", url, **kw)

    def put(self, url, **kw):
        return self.request("PUT", url, **kw)


@pytest.fixture(scope="session")
def raw():
    """Un seul client pour toute la session : l'application et son pool de connexions partagent une boucle."""
    from fastapi.testclient import TestClient

    from app.main import app

    with TestClient(app) as client:
        yield client


@pytest.fixture(scope="session")
def api(raw):
    """Le salon : il peut tout lire et tout faire, c'est le rôle des scénarios de bout en bout."""
    from app.core.config import settings

    r = raw.post("/auth/login", json={"email": settings.SALON_EMAIL, "password": settings.SALON_PASSWORD})
    assert r.status_code == 200, "Définissez SALON_EMAIL et SALON_PASSWORD pour les tests d'API"
    return As(raw, r.json()["access_token"])


@pytest.fixture(scope="session")
def anon(raw):
    """Une visiteuse non connectée."""
    return As(raw, None)


@pytest.fixture
def new_client(raw):
    """Fabrique une cliente connectée : (As avec son jeton, client_id). Chaque appel crée un compte neuf."""
    import uuid

    def make(**profile):
        body = dict(
            display_name="Cliente (test)", hair_type="4B", porosity="haute", goals=["hydratation"],
            email=f"cliente-{uuid.uuid4().hex[:10]}@example.com", password="motdepasse-test",
        )
        body.update(profile)
        r = raw.post("/auth/register", json=body)
        assert r.status_code == 201, r.text
        return As(raw, r.json()["access_token"]), r.json()["client_id"]

    return make
