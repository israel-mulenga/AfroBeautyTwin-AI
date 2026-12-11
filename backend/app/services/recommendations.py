from app.reco.engine import recommend_full
from app.reco.models import ClientTwin, Exclusion, ProductTwin, Weights
from app.shemas.recommendation import ExcludedProductResponse

# Le moteur écrit ses motifs sans accents (texte technique) : on soigne ceux de l'interface.
_DISPLAY_REASONS = {
    "out_of_stock": "Rupture de stock",
    "avoid_product": "Écarté suite à un retour client",
}


def _excluded_response(exclusion: Exclusion) -> ExcludedProductResponse:
    reason = _DISPLAY_REASONS.get(exclusion.code) or exclusion.reason[:1].upper() + exclusion.reason[1:]
    return ExcludedProductResponse(
        product_id=exclusion.product_id,
        name=exclusion.name,
        reason=reason,
        code=exclusion.code,
    )


def rank_catalog(
    client: ClientTwin,
    products: list[ProductTwin],
    weights: Weights,
    k: int,
) -> tuple[list, list[ExcludedProductResponse]]:
    """Classe le catalogue pour une cliente. Toute la logique (éligibilité, score, raisons,
    type d'exclusion) est dans le moteur : ici on ne fait que présenter son résultat."""
    result = recommend_full(client, products, weights, k)
    return result.recommendations, [_excluded_response(e) for e in result.exclusions]
