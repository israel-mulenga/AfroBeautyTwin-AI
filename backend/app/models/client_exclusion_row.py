import enum
import uuid
from datetime import datetime

from sqlalchemy import (
    BigInteger,
    DateTime,
    Enum,
    ForeignKey,
    Text,
    UniqueConstraint,
    func,
)
from sqlalchemy.dialects.postgresql import ARRAY, JSONB, UUID
from sqlalchemy.orm import Mapped, mapped_column, relationship
from typing import TYPE_CHECKING

from backend.app.core.database import Base

if TYPE_CHECKING:
    from backend.app.models.jumeau_client import Client
    from backend.app.models.twin_event import TwinEvent

class ExclusionKind(str, enum.Enum):
    allergy = "allergy"
    avoid_ingredient = "avoid_ingredient"
    avoid_product = "avoid_product"


class ClientExclusionRow(Base):
    __tablename__ = "client_exclusions"
    __table_args__ = (
        UniqueConstraint("client_id", "kind", "value", name="uq_client_exclusion"),
    )

    id: Mapped[int] = mapped_column(BigInteger, primary_key=True, autoincrement=True)
    client_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("clients.id", ondelete="CASCADE"), nullable=False, index=True
    )
    kind: Mapped[ExclusionKind] = mapped_column(Enum(ExclusionKind, name="exclusion_kind_enum"), nullable=False)
    # Ingrédient en minuscules ou product_id
    value: Mapped[str] = mapped_column(Text, nullable=False)
    source_event_id: Mapped[int] = mapped_column(BigInteger, ForeignKey("twin_events.id"), nullable=False)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), nullable=False
    )

    client: Mapped["Client"] = relationship(back_populates="exclusions")
    source_event: Mapped["TwinEvent"] = relationship()