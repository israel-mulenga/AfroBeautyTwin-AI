import json
from dataclasses import asdict
from pathlib import Path
from contextlib import asynccontextmanager
from fastapi import Depends, FastAPI
from sqlalchemy import text
from sqlalchemy.orm import Session

from app.core.database import Base, engine, get_db

from .reco.engine import recommend
from .reco.models import ClientTwin, ProductTwin, Weights


@asynccontextmanager
async def lifespan(app: FastAPI):
    # Création automatique des tables au démarrage (§10.1)
    Base.metadata.create_all(bind=engine)
    yield


app = FastAPI(
    title="AfroBeautyTwin-AI API",
    version="0.1.0",
    lifespan=lifespan,
)

CATALOG = Path(__file__).resolve().parent.parent / "data" / "catalog_sample.json"


def load_products() -> list[ProductTwin]:
    return [ProductTwin(**p) for p in json.loads(CATALOG.read_text())]


@app.get("/health")
def health_check(db: Session = Depends(get_db)):
    db.execute(text("SELECT 1"))
    return {"status": "ok", "database": "connected"}


@app.get("/products")
def products():
    return [asdict(p) for p in load_products()]


@app.post("/recommendations")
def recommendations(client: dict, w1: float = 0.5, w2: float = 0.2, w3: float = 0.3, k: int = 3):
    """Squelette : sera remplace par GET /clients/{id}/recommendations (tache G6) une fois la base branchee."""
    recs = recommend(ClientTwin(**client), load_products(), Weights(w1, w2, w3), k)
    return [asdict(r) for r in recs]
