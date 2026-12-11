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


@pytest.fixture(scope="session")
def api():
    """Un seul client pour toute la session : l'application et son pool de connexions partagent une boucle."""
    from fastapi.testclient import TestClient

    from app.main import app

    with TestClient(app) as client:
        yield client
