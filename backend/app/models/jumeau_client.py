import uuid
from datetime import datetime

from sqlalchemy import (
    DateTime,
    Text,
    func,
)
from sqlalchemy.dialects.postgresql import ARRAY, JSONB, UUID
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.database import Base
from typing import TYPE_CHECKING

if TYPE_CHECKING:
    from app.models.client_twin_row import ClientTwinRow
    from app.models.client_twin_version import ClientTwinVersion
    from app.models.client_exclusion_row import ClientExclusionRow
    from app.models.client_twin_row import ClientTwinRow
    from app.models.jumeau_commercial import Order
    from app.models.feedback import Feedback

# Jumeau Client

class Client(Base):
    __tablename__ = "clients"

    id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), 
        primary_key=True, 
        default=uuid.uuid4
    )
    display_name: Mapped[str] = mapped_column(
        Text, 
        nullable=False
    )
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), 
        server_default=func.now(), 
        nullable=False
    )

    twin: Mapped["ClientTwinRow"] = relationship(
        back_populates="client", 
        uselist=False, 
        cascade="all, delete-orphan"
    )
    versions: Mapped[list["ClientTwinVersion"]] = relationship(
        back_populates="client", 
        cascade="all, delete-orphan"
    )
    exclusions: Mapped[list["ClientExclusionRow"]] = relationship(
        back_populates="client", 
        cascade="all, delete-orphan"
    )
    orders: Mapped[list["Order"]] = relationship(
        back_populates="client"
    )
    feedbacks: Mapped[list["Feedback"]] = relationship(
        back_populates="client"
    )