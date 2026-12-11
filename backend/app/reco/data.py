"""Chargement du catalogue et des profils synthetiques (backend/data/*.json)."""
import json
from pathlib import Path

from .models import ClientTwin, ProductTwin

DATA_DIR = Path(__file__).resolve().parents[2] / "data"


def load_catalog(name: str = "catalog.json") -> list[ProductTwin]:
    return [ProductTwin(**p) for p in json.loads((DATA_DIR / name).read_text(encoding="utf-8"))]


def load_clients(name: str = "clients.json") -> list[ClientTwin]:
    return [ClientTwin(**c) for c in json.loads((DATA_DIR / name).read_text(encoding="utf-8"))]
