from app.models.client_exclusion_row import ClientExclusionRow, ExclusionKind
from app.reco.engine import is_eligible, recommend
from app.reco.models import ClientTwin, ProductTwin, Weights
from app.shemas.recommendation import ExcludedProductResponse


def rank_catalog(
    client: ClientTwin,
    products: list[ProductTwin],
    exclusions: list[ClientExclusionRow],
    weights: Weights,
    k: int,
) -> tuple[list, list[ExcludedProductResponse]]:
    avoid_product_ids = {
        exclusion.value
        for exclusion in exclusions
        if exclusion.kind == ExclusionKind.avoid_product
    }
    eligible: list[ProductTwin] = []
    excluded: list[ExcludedProductResponse] = []

    for product in products:
        if product.stock <= 0:
            excluded.append(ExcludedProductResponse(
                product_id=product.id,
                name=product.name,
                reason="Rupture de stock",
                code="out_of_stock",
            ))
            continue
        if product.id in avoid_product_ids:
            excluded.append(ExcludedProductResponse(
                product_id=product.id,
                name=product.name,
                reason="Écarté suite à un retour client",
                code="avoid_product",
            ))
            continue

        is_allowed, reason = is_eligible(client, product)
        if is_allowed:
            eligible.append(product)
            continue

        blocked_term = (reason or "").removeprefix("contient ")
        is_allergy = any(
            blocked_term in allergy.lower()
            for allergy in client.allergies
        )
        excluded.append(ExcludedProductResponse(
            product_id=product.id,
            name=product.name,
            reason=reason or "Ingrédient exclu",
            code="allergen" if is_allergy else "avoid_ingredient",
        ))

    return recommend(client, eligible, weights=weights, k=k), excluded