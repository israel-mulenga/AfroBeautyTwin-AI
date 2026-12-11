import json
from pathlib import Path

import pytest

from app.reco.data import DATA_DIR, load_catalog, load_clients
from app.reco.models import ClientTwin, ProductTwin


@pytest.fixture(scope="session")
def catalog() -> list[ProductTwin]:
    return load_catalog()


@pytest.fixture(scope="session")
def clients() -> list[ClientTwin]:
    return load_clients()


@pytest.fixture(scope="session")
def sample() -> list[ProductTwin]:
    """Catalogue d'exemple a 5 produits, celui des exemples de docs/DESIGN_TWINS.md."""
    return load_catalog("catalog_sample.json")


@pytest.fixture(scope="session")
def raw_catalog() -> list[dict]:
    return json.loads((Path(DATA_DIR) / "catalog.json").read_text(encoding="utf-8"))


def make_client(**kw) -> ClientTwin:
    base = dict(id="t", hair_type="4B", porosity="haute")
    base.update(kw)
    return ClientTwin(**base)


def make_product(**kw) -> ProductTwin:
    base = dict(id="px", name="Test", category="soin", price=10.0, stock=5, hair_types=["4B"],
                porosities=["haute"], tags=[], ingredients=["aqua"], evidence=2)
    base.update(kw)
    return ProductTwin(**base)
