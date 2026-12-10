"""Classement R(c,p) = w1*M(c,p) + w2*E(p) + w3*U(c,p) sur les produits eligibles.

Ce produit aide a choisir des cosmetiques : aucun diagnostic, aucun traitement.
Une information inconnue est signalee, jamais interpretee comme une preuve d'innocuite.
"""
from .models import ClientTwin, ProductTwin, Recommendation, Weights


def _norm(items: list[str]) -> set[str]:
    return {i.strip().lower() for i in items}


def blocked_ingredients(client: ClientTwin) -> set[str]:
    return _norm(client.allergies) | _norm(client.disliked_ingredients)


def is_eligible(client: ClientTwin, product: ProductTwin) -> tuple[bool, str | None]:
    """Regles dures : rupture de stock, ingredient exclu. Retourne (eligible, motif d'exclusion)."""
    if product.stock <= 0:
        return False, "rupture de stock"
    if product.ingredients is not None:
        present = _norm(product.ingredients)
        for bad in blocked_ingredients(client):
            if any(bad in ing for ing in present):
                return False, f"contient {bad}"
    return True, None


def _match(values: list[str], wanted: str) -> bool:
    vals = _norm(values)
    return "*" in vals or wanted.strip().lower() in vals


def compat_m(client: ClientTwin, product: ProductTwin) -> tuple[float, list[str]]:
    """Compatibilite avec le profil, dans [0, 1]."""
    reasons: list[str] = []
    score = 0.0
    if _match(product.hair_types, client.hair_type):
        score += 0.35
        reasons.append(f"adapte aux cheveux {client.hair_type}")
    if _match(product.porosities, client.porosity):
        score += 0.25
        reasons.append(f"convient a la porosite {client.porosity}")
    goals = _norm(client.goals)
    hit = goals & _norm(product.tags)
    if goals:
        score += 0.3 * len(hit) / len(goals)
        if hit:
            reasons.append("repond a vos objectifs : " + ", ".join(sorted(hit)))
    if client.sensitive_skin:
        if "sans-parfum" in _norm(product.tags):
            score += 0.1
            reasons.append("sans parfum (peau sensible)")
    else:
        score += 0.1
    # Ingredients inconnus alors que le client a des exclusions : prudence, pas de bonus.
    if product.ingredients is None and blocked_ingredients(client):
        score *= 0.5
    return min(score, 1.0), reasons


def evidence_e(product: ProductTwin) -> tuple[float, list[str]]:
    if product.evidence is None:
        return 0.0, []
    return product.evidence / 3, [f"niveau de preuve {product.evidence}/3"]


def pref_u(client: ClientTwin, product: ProductTwin) -> tuple[float, list[str]]:
    """Adequation aux preferences (budget, fabricant africain)."""
    reasons: list[str] = []
    score = 0.0
    if client.budget_max is None or product.price <= client.budget_max:
        score += 0.6
        if client.budget_max is not None:
            reasons.append("dans votre budget")
    if client.prefers_african_makers:
        if product.african_maker:
            score += 0.4
            reasons.append("fabricant africain")
    else:
        score += 0.4
    return min(score, 1.0), reasons


def recommend(
    client: ClientTwin,
    products: list[ProductTwin],
    weights: Weights | None = None,
    k: int = 3,
) -> list[Recommendation]:
    w = weights or Weights()
    out: list[Recommendation] = []
    for p in products:
        ok, _ = is_eligible(client, p)
        if not ok:
            continue
        m, rm = compat_m(client, p)
        e, re_ = evidence_e(p)
        u, ru = pref_u(client, p)
        warnings = list(p.warnings)
        if p.ingredients is None:
            warnings.append("liste d'ingredients non verifiee")
        if p.evidence is None:
            warnings.append("niveau de preuve inconnu")
        out.append(
            Recommendation(
                product_id=p.id, name=p.name,
                score=round(w.w1 * m + w.w2 * e + w.w3 * u, 4),
                m=round(m, 3), e=round(e, 3), u=round(u, 3),
                reasons=rm + re_ + ru, warnings=warnings,
            )
        )
    out.sort(key=lambda r: r.score, reverse=True)
    return out[:k]
