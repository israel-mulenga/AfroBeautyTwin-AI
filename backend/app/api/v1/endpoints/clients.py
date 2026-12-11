import uuid
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import desc, select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.core.database import get_db

from app.models.jumeau_client import Client
from app.models.client_twin_row import ClientTwinRow
from app.models.client_exclusion_row import ClientExclusionRow
from app.models.client_twin_version import ClientTwinVersion
from app.models.twin_event import TwinEvent, TwinScope

from app.shemas.event.profile import ProfileUpdated, ProfileCreated
from app.event import apply

from app.shemas.profile import (
    ProfileUpdateRequest
)
from app.shemas.client import (
    ClientCreateRequest,
    ClientFullTwinResponse,
    ClientProfileResponse,
    ClientTwinResponse,
)
from app.shemas.feedback import FeedbackResponse, FeedbackCreateRequest

from app.services.feedback import FeedbackNotAllowedError, submit_feedback
from app.services.ingredients import expand_ingredient_ids, ingredient_ids_from_terms
from app.services.orders import EntityNotFoundError


router = APIRouter()


async def _client_twin_response(db: AsyncSession, client_id: UUID) -> ClientTwinResponse:
    client = await db.scalar(
        select(Client).options(selectinload(Client.twin)).where(Client.id == client_id)
    )
    if client is None or client.twin is None:
        raise HTTPException(status_code=404, detail=f"Cliente introuvable : {client_id}")

    exclusions = (await db.scalars(
        select(ClientExclusionRow)
        .where(ClientExclusionRow.client_id == client_id)
        .order_by(ClientExclusionRow.id.asc())
    )).all()
    profile = ClientProfileResponse(
        display_name=client.display_name,
        hair_type=client.twin.hair_type,
        porosity=client.twin.porosity,
        sensitive_skin=client.twin.sensitive_skin,
        allergies=ingredient_ids_from_terms(
            [e.value for e in exclusions if e.kind.value == "allergy"]
        ),
        goals=client.twin.goals,
        budget_max=client.twin.budget_max,
        prefers_african_makers=client.twin.prefers_african_makers,
    )
    return ClientTwinResponse(
        client_id=client.id,
        version=client.twin.version,
        updated_at=client.twin.updated_at,
        profile=profile,
        exclusions=exclusions,
    )


@router.post("/clients", response_model=ClientTwinResponse, status_code=status.HTTP_201_CREATED)
async def create_client(payload: ClientCreateRequest, db: AsyncSession = Depends(get_db)):
    try:
        allergies = expand_ingredient_ids(payload.allergies)
    except ValueError as exc:
        raise HTTPException(status_code=422, detail={"code": "validation_error", "message": str(exc)}) from exc

    client_id = uuid.uuid4()
    await apply(
        db,
        ProfileCreated(
            client_id=client_id,
            display_name=payload.display_name or "Cliente",
            hair_type=payload.hair_type,
            porosity=payload.porosity,
            sensitive_skin=payload.sensitive_skin,
            goals=payload.goals,
            budget_max=payload.budget_max,
            prefers_african_makers=payload.prefers_african_makers,
            photo_consent=payload.photo_consent,
            allergies=allergies,
        ),
    )
    await db.commit()
    return await _client_twin_response(db, client_id)


@router.put("/clients/{client_id}/profile", response_model=ClientTwinResponse)
async def update_client_profile(
    client_id: UUID,
    payload: ProfileUpdateRequest,
    db: AsyncSession = Depends(get_db),
):
    if await db.get(ClientTwinRow, client_id) is None:
        raise HTTPException(status_code=404, detail={"code": "not_found", "message": "Cliente introuvable."})

    updates = payload.model_dump(exclude_unset=True)
    if "allergies" in updates:
        try:
            updates["allergies"] = expand_ingredient_ids(updates["allergies"] or [])
        except ValueError as exc:
            raise HTTPException(status_code=422, detail={"code": "validation_error", "message": str(exc)}) from exc

    await apply(db, ProfileUpdated(client_id=client_id, **updates))
    await db.commit()
    return await _client_twin_response(db, client_id)


@router.get("/twins/client/{client_id}", response_model=ClientFullTwinResponse)
async def get_client_twin(client_id: UUID, db: AsyncSession = Depends(get_db)):
    client = await db.scalar(
        select(Client).options(selectinload(Client.twin)).where(Client.id == client_id)
    )
    if not client or not client.twin:
        raise HTTPException(status_code=404, detail=f"Cliente introuvable : {client_id}")

    exclusions = (await db.scalars(
        select(ClientExclusionRow)
        .where(ClientExclusionRow.client_id == client_id)
        .order_by(ClientExclusionRow.id.asc())
    )).all()

    versions = (await db.scalars(
        select(ClientTwinVersion)
        .where(ClientTwinVersion.client_id == client_id)
        .order_by(ClientTwinVersion.version.asc())
    )).all()

    recent_events = (await db.scalars(
        select(TwinEvent)
        .where(TwinEvent.twin == TwinScope.client, TwinEvent.entity_id == str(client_id))
        .order_by(desc(TwinEvent.id))
        .limit(20)
    )).all()

    return ClientFullTwinResponse(
        twin=await _client_twin_response(db, client_id),
        versions=versions,
        recent_events=recent_events,
    )


@router.post("/feedback", response_model=FeedbackResponse, status_code=status.HTTP_201_CREATED)
async def create_feedback(payload: FeedbackCreateRequest, db: AsyncSession = Depends(get_db)):
    try:
        result = await submit_feedback(
            session=db,
            client_id=payload.client_id,
            product_id=payload.product_id,
            rating=payload.rating,
            irritation=payload.irritation,
            order_id=payload.order_id,
            comment=payload.comment,
        )
    except EntityNotFoundError as exc:
        raise HTTPException(status_code=404, detail={"code": "not_found", "message": str(exc)}) from exc
    except FeedbackNotAllowedError as exc:
        raise HTTPException(status_code=422, detail={"code": exc.code, "message": str(exc)}) from exc

    fb = result["feedback"]
    return FeedbackResponse(
        feedback_id=fb.id,
        twin_version=result["twin_version"],
        new_exclusions=[
            {"kind": item["kind"], "value": item["value"]}
            for item in result["new_exclusions"]
        ],
        message=(
            "Ce produit ne vous sera plus proposé."
            if payload.irritation
            else "Merci pour votre retour."
        ),
    )