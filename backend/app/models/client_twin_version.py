import uuid
from datetime import datetime

from sqlalchemy import (
    BigInteger,
    DateTime,
    ForeignKey,
    Integer,
    func,
)
from sqlalchemy.dialects.postgresql import ARRAY, JSONB, UUID
from sqlalchemy.orm import Mapped, mapped_column, relationship
from typing import TYPE_CHECKING

from backend.app.core.database import Base

if TYPE_CHECKING:
    from backend.app.models.jumeau_client import Client
    from backend.app.models.twin_event import TwinEvent


class ClientTwinVersion(Base):
    __tablename__ = "client_twin_versions"

    client_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), 
        ForeignKey("clients.id", ondelete="CASCADE"), 
        primary_key=True
    )
    version: Mapped[int] = mapped_column(
        Integer, primary_key=True
    )
    snapshot: Mapped[dict] = mapped_column(
        JSONB, nullable=False
    )
    event_id: Mapped[int] = mapped_column(
        BigInteger, ForeignKey("twin_events.id"), 
        nullable=False
    )
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), 
        server_default=func.now(), 
        nullable=False
    )

    client: Mapped["Client"] = relationship(back_populates="versions")
    event: Mapped["TwinEvent"] = relationship()