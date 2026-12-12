from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.deps import AuthUser, current_user, ensure_owner_or_salon
from app.core.database import get_db
from app.models.twin_event import TwinEvent, TwinScope
from app.shemas.client import TwinEventResponse


router = APIRouter()


@router.get("/events", response_model=list[TwinEventResponse])
async def list_events(
    twin: TwinScope | None = None,
    entity_id: str | None = None,
    limit: int = Query(default=50, ge=1, le=100),
    user: AuthUser = Depends(current_user),
    db: AsyncSession = Depends(get_db),
):
    # Une cliente ne lit que le journal de son propre jumeau ; tout le reste est réservé au salon
    if not user.is_salon:
        try:
            owner_id = UUID(entity_id) if twin == TwinScope.client and entity_id else None
        except ValueError:
            owner_id = None
        if owner_id is None:
            raise HTTPException(status_code=403, detail={"code": "forbidden", "message": "Vous n'avez pas accès à cette ressource."})
        ensure_owner_or_salon(user, owner_id)
    statement = select(TwinEvent)
    if twin is not None:
        statement = statement.where(TwinEvent.twin == twin)
    if entity_id is not None:
        statement = statement.where(TwinEvent.entity_id == entity_id)
    statement = statement.order_by(TwinEvent.id.desc()).limit(limit)
    return (await db.scalars(statement)).all()