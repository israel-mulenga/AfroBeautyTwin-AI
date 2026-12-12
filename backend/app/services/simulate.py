import copy
from uuid import UUID

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.client_exclusion_row import ClientExclusionRow
from app.models.client_twin_row import ClientTwinRow
from app.reco.models import Recommendation, Weights
from app.services.mappers import load_catalog_for_engine, to_client_twin
from app.services.orders import EntityNotFoundError
from app.services.recommendations import rank_catalog


async def run_simulation(
    session: AsyncSession,
    client_id: UUID,
    set_stock: dict[str, int] | None = None,
    weights: Weights | None = None,
    set_profile: dict | None = None,
    k: int = 3,
) -> dict:
    """
    Exécute une simulation 'et si ?' strictement en mémoire.
    Ne réalise aucune écriture en base ni dans twin_events.
    """
    twin_row = await session.get(ClientTwinRow, client_id)
    if not twin_row:
        raise EntityNotFoundError(f"Jumeau client introuvable : {client_id}")

    exclusions = (await session.scalars(
        select(ClientExclusionRow).where(ClientExclusionRow.client_id == client_id)
    )).all()

    # 1. État d'origine (avant simulation)
    base_client = to_client_twin(twin_row, exclusions)
    base_products = await load_catalog_for_engine(session)
    base_weights = Weights(twin_row.w1, twin_row.w2, twin_row.w3)   # ceux de la cliente

    before_recos, before_excluded = rank_catalog(
        base_client, base_products, base_weights, k
    )

    # 2. Copie profonde en mémoire + application des paramètres simulés
    sim_client = copy.deepcopy(base_client)
    sim_products = copy.deepcopy(base_products)
    sim_weights = copy.deepcopy(base_weights)

    if set_stock:
        for prod in sim_products:
            if prod.id in set_stock:
                prod.stock = max(0, int(set_stock[prod.id]))

    if weights is not None:
        sim_weights = weights

    if set_profile:
        for field_name, value in set_profile.items():
            if value is not None:
                setattr(sim_client, field_name, value)

    # 3. Calcul après simulation
    after_recos, after_excluded = rank_catalog(
        sim_client, sim_products, sim_weights, k
    )

    # 4. Synthèse des changements observés
    changes = _compute_changes(
        before=before_recos,
        after=after_recos,
        set_stock=set_stock,
    )

    return {
        "before": {"recommendations": before_recos, "excluded": before_excluded},
        "after": {"recommendations": after_recos, "excluded": after_excluded},
        "changes": changes,
    }


def _compute_changes(
    before: list[Recommendation],
    after: list[Recommendation],
    set_stock: dict[str, int] | None,
) -> list[str]:
    changes: list[str] = []
    before_ranks = {r.product_id: (idx + 1, r) for idx, r in enumerate(before)}
    after_ranks = {r.product_id: (idx + 1, r) for idx, r in enumerate(after)}

    # Produits sortis du top k
    for pid, (old_rank, old_rec) in before_ranks.items():
        if pid not in after_ranks:
            if set_stock and set_stock.get(pid) == 0:
                changes.append(f"{pid} exclu : rupture de stock")
            else:
                changes.append(f"{pid} ({old_rec.name}) sorti du top (etait {old_rank}e)")

    # Produits entrés ou ayant changé de rang
    for pid, (new_rank, new_rec) in after_ranks.items():
        if pid not in before_ranks:
            changes.append(f"{pid} ({new_rec.name}) entre en {new_rank}e position (score {new_rec.score})")
        else:
            old_rank, old_rec = before_ranks[pid]
            if new_rank != old_rank:
                changes.append(f"{pid} passe {new_rank}e (etait {old_rank}e)")
            elif new_rec.score != old_rec.score:
                changes.append(f"{pid} score modifie : {old_rec.score} -> {new_rec.score}")

    if not changes:
        changes.append("Aucun changement dans le classement")

    return changes