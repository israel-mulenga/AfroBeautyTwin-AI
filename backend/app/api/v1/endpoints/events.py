from fastapi import APIRouter, Depends, Query
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import get_db
from app.models.twin_event import TwinEvent, TwinScope
from app.shemas.client import TwinEventResponse


router = APIRouter()


@router.get("/events", response_model=list[TwinEventResponse])
async def list_events(
    twin: TwinScope | None = None,
    entity_id: str | None = None,
    limit: int = Query(default=50, ge=1, le=100),
    db: AsyncSession = Depends(get_db),
):
    statement = select(TwinEvent)
    if twin is not None:
        statement = statement.where(TwinEvent.twin == twin)
    if entity_id is not None:
        statement = statement.where(TwinEvent.entity_id == entity_id)
    statement = statement.order_by(TwinEvent.id.desc()).limit(limit)
    return (await db.scalars(statement)).all()