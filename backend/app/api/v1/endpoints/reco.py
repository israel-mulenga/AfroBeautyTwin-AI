from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import get_db
from app.models.client_exclusion_row import ClientExclusionRow
from app.models.client_twin_row import ClientTwinRow
from app.reco.models import Weights
from app.shemas.recommendation import (
    RecommendationsResponse,
    RecommendationWeights,
)
from app.shemas.simulation import SimulationRequest, SimulationResponse
from app.services.mappers import load_catalog_for_engine, to_client_twin
from app.services.orders import EntityNotFoundError
from app.services.recommendations import rank_catalog
from app.services.simulate import run_simulation


router = APIRouter()


@router.get("/clients/{client_id}/recommendations", response_model=RecommendationsResponse)
async def get_recommendations(
    client_id: UUID,
    w1: float = Query(default=0.5, ge=0.0, le=1.0),
    w2: float = Query(default=0.2, ge=0.0, le=1.0),
    w3: float = Query(default=0.3, ge=0.0, le=1.0),
    k: int = Query(default=3, ge=1, le=20),
    db: AsyncSession = Depends(get_db),
):
    if abs(w1 + w2 + w3 - 1.0) > 1e-6:
        raise HTTPException(
            status_code=422,
            detail={"code": "validation_error", "message": "La somme des poids doit être égale à 1."},
        )

    twin_row = await db.get(ClientTwinRow, client_id)
    if not twin_row:
        raise HTTPException(status_code=404, detail=f"Jumeau client introuvable : {client_id}")

    exclusions = (await db.scalars(
        select(ClientExclusionRow).where(ClientExclusionRow.client_id == client_id)
    )).all()

    client_twin = to_client_twin(twin_row, exclusions)
    products = await load_catalog_for_engine(db)
    weights = Weights(w1=w1, w2=w2, w3=w3)

    recos, excluded = rank_catalog(client_twin, products, exclusions, weights, k)
    return RecommendationsResponse(
        client_id=client_id,
        weights=RecommendationWeights(w1=w1, w2=w2, w3=w3),
        compared=len(products),
        recommendations=recos,
        excluded=excluded,
    )


@router.post("/simulate", response_model=SimulationResponse)
async def simulate_endpoint(payload: SimulationRequest, db: AsyncSession = Depends(get_db)):
    try:
        result = await run_simulation(
            session=db,
            client_id=payload.client_id,
            set_stock=payload.set_stock,
            weights=(Weights(**payload.weights.model_dump()) if payload.weights else None),
            set_profile=(
                payload.set_profile.model_dump(exclude_unset=True)
                if payload.set_profile
                else None
            ),
            k=payload.k,
        )
        return result
    except EntityNotFoundError as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc