import uuid
from datetime import datetime

from sqlalchemy import (
    Boolean,
    DateTime,
    Float,
    ForeignKey,
    Integer,
    Numeric,
    Text,
    func,
)
from sqlalchemy.dialects.postgresql import ARRAY, JSONB, UUID
from sqlalchemy.orm import Mapped, mapped_column, relationship
from typing import TYPE_CHECKING

from app.core.database import Base

if TYPE_CHECKING:
    from app.models.jumeau_client import Client


class ClientTwinRow(Base):
    __tablename__ = "client_twin"

    client_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), 
        ForeignKey("clients.id", ondelete="CASCADE"), 
        primary_key=True
    )
    version: Mapped[int] = mapped_column(
        Integer, 
        nullable=False, 
        default=1
    )
    hair_type: Mapped[str] = mapped_column(
        Text, nullable=False
    )
    porosity: Mapped[str] = mapped_column(
        Text, nullable=False
    )
    sensitive_skin: Mapped[bool] = mapped_column(
        Boolean, 
        nullable=False, 
        default=False
    )
    goals: Mapped[list[str]] = mapped_column(
        ARRAY(Text), 
        nullable=False, 
        default=list
    )
    budget_max: Mapped[float | None] = mapped_column(
        Numeric(10, 2), 
        nullable=True
    )
    prefers_african_makers: Mapped[bool] = mapped_column(
        Boolean, 
        nullable=False, 
        default=False
    )
    # Poids du score R = w1*M + w2*E + w3*U choisis par la cliente (somme = 1)
    w1: Mapped[float] = mapped_column(Float, nullable=False, default=0.5, server_default="0.5")
    w2: Mapped[float] = mapped_column(Float, nullable=False, default=0.2, server_default="0.2")
    w3: Mapped[float] = mapped_column(Float, nullable=False, default=0.3, server_default="0.3")
    photo_consent: Mapped[bool] = mapped_column(
        Boolean, 
        nullable=False, 
        default=False
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), 
        server_default=func.now(), 
        onupdate=func.now(), 
        nullable=False
    )

    client: Mapped["Client"] = relationship(back_populates="twin")