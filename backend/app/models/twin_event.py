import enum
from datetime import datetime

from sqlalchemy import (
    BigInteger,
    DateTime,
    Enum,
    Text,
    func,
)
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.orm import Mapped, mapped_column

from backend.app.core.database import Base


class TwinScope(str, enum.Enum):
    client = "client"
    product = "product"
    commercial = "commercial"


# Journal commun des événements (ajout seul)

class TwinEvent(Base):
    __tablename__ = "twin_events"

    id: Mapped[int] = mapped_column(
        BigInteger, 
        primary_key=True, 
        autoincrement=True
    )
    twin: Mapped[TwinScope] = mapped_column(
        Enum(TwinScope, name="twin_scope_enum"), 
        nullable=False, 
        index=True
    )
    # Polymorphe : UUID client, product_id texte ou "salon" (pas de FK)
    entity_id: Mapped[str] = mapped_column(
        Text, 
        nullable=False, 
        index=True
    )
    type: Mapped[str] = mapped_column(
        Text, 
        nullable=False, 
        index=True
    )
    payload: Mapped[dict] = mapped_column(
        JSONB, 
        nullable=False, 
        default=dict
    )
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), 
        server_default=func.now(), 
        nullable=False
    )