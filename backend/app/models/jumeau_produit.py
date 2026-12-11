from sqlalchemy import (
    Boolean,
    CheckConstraint,
    ForeignKey,
    Integer,
    Numeric,
    SmallInteger,
    Text,
)
from sqlalchemy.dialects.postgresql import ARRAY
from sqlalchemy.orm import Mapped, mapped_column, relationship
from typing import TYPE_CHECKING

from app.core.database import Base

if TYPE_CHECKING:
    from app.models.jumeau_commercial import Inventory


# Jumeau Produit

class Supplier(Base):
    __tablename__ = "suppliers"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    name: Mapped[str] = mapped_column(Text, nullable=False)
    country: Mapped[str] = mapped_column(Text, nullable=False)
    is_african: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    lead_time_days: Mapped[int] = mapped_column(Integer, nullable=False, default=7)

    products: Mapped[list["ProductTwinRow"]] = relationship(back_populates="supplier")


class ProductTwinRow(Base):
    __tablename__ = "product_twin"
    __table_args__ = (
        CheckConstraint("evidence IS NULL OR (evidence >= 0 AND evidence <= 3)", name="ck_product_evidence_range"),
    )

    id: Mapped[str] = mapped_column(Text, primary_key=True)  # ex: "p01"
    name: Mapped[str] = mapped_column(Text, nullable=False)
    category: Mapped[str] = mapped_column(Text, nullable=False)
    price: Mapped[float] = mapped_column(Numeric(10, 2), nullable=False)
    hair_types: Mapped[list[str]] = mapped_column(ARRAY(Text), nullable=False, default=list)
    porosities: Mapped[list[str]] = mapped_column(ARRAY(Text), nullable=False, default=list)
    tags: Mapped[list[str]] = mapped_column(ARRAY(Text), nullable=False, default=list)
    # Règle d'or : NULL = inconnu (jamais remplacé par [])
    ingredients: Mapped[list[str] | None] = mapped_column(ARRAY(Text), nullable=True)
    evidence: Mapped[int | None] = mapped_column(SmallInteger, nullable=True)
    african_maker: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    warnings: Mapped[list[str]] = mapped_column(ARRAY(Text), nullable=False, default=list)
    supplier_id: Mapped[int | None] = mapped_column(
        Integer, ForeignKey("suppliers.id", ondelete="SET NULL"), nullable=True
    )

    supplier: Mapped["Supplier | None"] = relationship(back_populates="products")
    inventory: Mapped["Inventory | None"] = relationship(back_populates="product", uselist=False, cascade="all, delete-orphan")