# ce fichier est temporaire avant que jiresse finisse avec le code de recommandation
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.client_twin_row import ClientTwinRow
from app.models.client_exclusion_row import ClientExclusionRow, ExclusionKind
from app.models.jumeau_produit import ProductTwinRow
from app.models.jumeau_commercial import Inventory

from app.reco import models as reco


def to_client_twin(
    row: ClientTwinRow,
    exclusions: list[ClientExclusionRow],
) -> reco.ClientTwin:
    allergies: set[str] = set()
    disliked_ingredients: set[str] = set()
    excluded_product_ids: set[str] = set()

    for exc in exclusions:
        if exc.kind == ExclusionKind.allergy:
            allergies.add(exc.value.strip().lower())
        elif exc.kind == ExclusionKind.avoid_ingredient:
            disliked_ingredients.add(exc.value.strip().lower())
        elif exc.kind == ExclusionKind.avoid_product:
            excluded_product_ids.add(exc.value)

    return reco.ClientTwin(
        id=str(row.client_id),
        hair_type=row.hair_type,
        porosity=row.porosity,
        sensitive_skin=row.sensitive_skin,
        allergies=sorted(allergies),
        goals=list(row.goals),
        budget_max=float(row.budget_max) if row.budget_max is not None else None,
        prefers_african_makers=row.prefers_african_makers,
        disliked_ingredients=sorted(disliked_ingredients),
        excluded_product_ids=sorted(excluded_product_ids),
    )


def to_product_twin(row: ProductTwinRow, quantity: int) -> reco.ProductTwin:
    return reco.ProductTwin(
        id=row.id,
        name=row.name,
        category=row.category,
        price=float(row.price),
        hair_types=list(row.hair_types),
        porosities=list(row.porosities),
        tags=list(row.tags),
        ingredients=list(row.ingredients) if row.ingredients is not None else None,
        evidence=row.evidence,
        african_maker=row.african_maker,
        warnings=list(row.warnings),
        stock=quantity,
    )


async def load_catalog_for_engine(session: AsyncSession) -> list[reco.ProductTwin]:
    """Charge tous les produits avec leur stock courant pour le moteur."""
    stmt = (
        select(ProductTwinRow, Inventory.quantity)
        .outerjoin(Inventory, Inventory.product_id == ProductTwinRow.id)
    )
    rows = (await session.execute(stmt)).all()
    return [to_product_twin(prod, qty if qty is not None else 0) for prod, qty in rows]