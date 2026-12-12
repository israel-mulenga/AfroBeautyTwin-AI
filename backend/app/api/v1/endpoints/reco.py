from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.deps import AuthUser, current_user, ensure_owner_or_salon
from app.core.database import get_db
from app.models.client_exclusion_row import ClientExclusionRow
from app.models.client_twin_row import ClientTwinRow
from app.reco.models import Weights
from app.services.seed import DEMO_CLIENTS
from app.api.v1.endpoints.clients import client_twin_response
from app.shemas.recommendation import (
    DemoExampleResponse,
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
    w1: float | None = Query(default=None, ge=0.0, le=1.0),
    w2: float | None = Query(default=None, ge=0.0, le=1.0),
    w3: float | None = Query(default=None, ge=0.0, le=1.0),
    k: int = Query(default=3, ge=1, le=20),
    user: AuthUser = Depends(current_user),
    db: AsyncSession = Depends(get_db),
):
    ensure_owner_or_salon(user, client_id)
    return await build_recommendations(db, client_id, w1, w2, w3, k)


async def build_recommendations(
    db: AsyncSession, client_id: UUID, w1: float | None, w2: float | None, w3: float | None, k: int
) -> RecommendationsResponse:
    twin_row = await db.get(ClientTwinRow, client_id)
    if not twin_row:
        raise HTTPException(status_code=404, detail=f"Jumeau client introuvable : {client_id}")

    # Sans poids dans l'adresse : ceux que la cliente a choisis dans son profil
    given = (w1, w2, w3)
    if all(w is None for w in given):
        w1, w2, w3 = twin_row.w1, twin_row.w2, twin_row.w3
    elif any(w is None for w in given) or abs(w1 + w2 + w3 - 1.0) > 1e-6:
        raise HTTPException(
            status_code=422,
            detail={"code": "validation_error", "message": "Les trois poids sont requis et leur somme doit être égale à 1."},
        )

    exclusions = (await db.scalars(
        select(ClientExclusionRow).where(ClientExclusionRow.client_id == client_id)
    )).all()

    client_twin = to_client_twin(twin_row, exclusions)
    products = await load_catalog_for_engine(db)
    weights = Weights(w1=w1, w2=w2, w3=w3)

    recos, excluded = rank_catalog(client_twin, products, weights, k)
    return RecommendationsResponse(
        client_id=client_id,
        weights=RecommendationWeights(w1=w1, w2=w2, w3=w3),
        compared=len(products),
        recommendations=recos,
        excluded=excluded,
    )




@router.get("/demo/example", response_model=DemoExampleResponse)
async def demo_example(db: AsyncSession = Depends(get_db)):
    """Public : l'exemple d'Aïcha, cliente fictive, pour la page « Comment ça marche ».

    Seulement son profil et ses soins : ni compte, ni commandes, ni avis. Aucune autre cliente n'est lisible.
    """
    client_id = next(iter(DEMO_CLIENTS))
    if await db.get(ClientTwinRow, client_id) is None:
        raise HTTPException(status_code=404, detail={"code": "not_found", "message": "Exemple indisponible."})
    twin = await client_twin_response(db, client_id)
    ranking = await build_recommendations(db, client_id, None, None, None, 20)
    return DemoExampleResponse(profile=twin.profile, ranking=ranking)


@router.post("/simulate", response_model=SimulationResponse)
async def simulate_endpoint(
    payload: SimulationRequest,
    user: AuthUser = Depends(current_user),
    db: AsyncSession = Depends(get_db),
):
    ensure_owner_or_salon(user, payload.client_id)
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