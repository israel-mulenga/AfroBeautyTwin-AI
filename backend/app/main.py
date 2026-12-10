import json
from dataclasses import asdict
from pathlib import Path

from fastapi import FastAPI

from .reco.engine import recommend
from .reco.models import ClientTwin, ProductTwin, Weights

app = FastAPI(title="AfroBeautyTwin-AI", version="0.1.0")

CATALOG = Path(__file__).resolve().parent.parent / "data" / "catalog_sample.json"


def load_products() -> list[ProductTwin]:
    return [ProductTwin(**p) for p in json.loads(CATALOG.read_text())]


@app.get("/health")
def health():
    return {"status": "ok"}


@app.get("/products")
def products():
    return [asdict(p) for p in load_products()]


@app.post("/recommendations")
def recommendations(client: dict, w1: float = 0.5, w2: float = 0.2, w3: float = 0.3, k: int = 3):
    """Squelette : sera remplace par GET /clients/{id}/recommendations (tache G6) une fois la base branchee."""
    recs = recommend(ClientTwin(**client), load_products(), Weights(w1, w2, w3), k)
    return [asdict(r) for r in recs]
