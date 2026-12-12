"""Classement R(c,p) = w1*M(c,p) + w2*E(p) + w3*U(c,p) sur les produits eligibles.

Ce produit aide a choisir des cosmetiques : aucun diagnostic, aucun traitement.
Une information inconnue est signalee, jamais interpretee comme une preuve d'innocuite.
"""
import unicodedata
from collections import Counter

from .models import (
    ClientTwin, Exclusion, ProductTwin, Reason, Recommendation, RecoResult, Weights,
)

MAX_REASONS = 3

# Part « budget » de U : 0.6 sans budget, entre 0.6 et 0.45 dans le budget (selon le prix par rapport au budget)
BUDGET_POINTS = 0.6
BUDGET_SPREAD = 0.15

# Une allergie declaree au « parfum » couvre aussi les composes parfumants declares
# separement sur l'etiquette. Regle prudente : en cas de doute, on exclut.
ALLERGEN_ALIASES: dict[str, set[str]] = {
    "parfum": {"parfum", "fragrance", "aroma", "linalool", "limonene", "geraniol", "citronellol"},
}


def fold(text: str) -> str:
    """Minuscules, sans accents ni espaces de bord : « Parfum » == « parfum » == « PARFUM »."""
    decomposed = unicodedata.normalize("NFKD", text.strip().lower())
    return "".join(c for c in decomposed if not unicodedata.combining(c))


def _norm(items: list[str]) -> set[str]:
    return {fold(i) for i in items}


def blocked_ingredients(client: ClientTwin) -> set[str]:
    return _norm(client.allergies) | _norm(client.disliked_ingredients)


def _first_hit(bad: str, present: set[str]) -> str | None:
    """Premier ingredient du produit qui correspond a `bad` (ou a l'un de ses alias)."""
    for term in sorted(ALLERGEN_ALIASES.get(bad, {bad})):
        for ing in sorted(present):
            if term in ing:
                return ing
    return None


def check_eligibility(client: ClientTwin, product: ProductTwin) -> Exclusion | None:
    """Regles dures. Retourne l'exclusion (avec son type) ou None si le produit est eligible.

    Ordre : produit a eviter, rupture de stock, allergie declaree, ingredient appris.
    Les allergies passent avant les ingredients appris : le motif affiche est le plus grave,
    et ne depend pas de l'ordre alphabetique des ingredients.
    """
    def excluded(code: str, reason: str) -> Exclusion:
        return Exclusion(product_id=product.id, name=product.name, reason=reason, code=code)

    if product.id in client.excluded_product_ids:
        return excluded("avoid_product", "produit a eviter suite a un retour precedent")
    if product.stock <= 0:
        return excluded("out_of_stock", "rupture de stock")
    if product.ingredients is not None:
        present = _norm(product.ingredients)
        allergies = _norm(client.allergies)
        learned = _norm(client.disliked_ingredients) - allergies
        for code, terms in (("allergen", allergies), ("avoid_ingredient", learned)):
            for bad in sorted(terms):
                hit = _first_hit(bad, present)
                if hit is not None:
                    return excluded(code, f"contient {bad}" + (f" ({hit})" if hit != bad else ""))
    return None


def is_eligible(client: ClientTwin, product: ProductTwin) -> tuple[bool, str | None]:
    """Version simple de check_eligibility : (eligible, motif d'exclusion)."""
    exclusion = check_eligibility(client, product)
    return (True, None) if exclusion is None else (False, exclusion.reason)


def _match(values: list[str], wanted: str) -> bool:
    vals = _norm(values)
    return "*" in vals or fold(wanted) in vals


def compat_m(client: ClientTwin, product: ProductTwin) -> tuple[float, list[Reason]]:
    """Compatibilite avec le profil, dans [0, 1]. Chaque raison porte sa part du score."""
    reasons: list[Reason] = []
    if _match(product.hair_types, client.hair_type):
        reasons.append(Reason(f"adapte aux cheveux {client.hair_type}", 0.35))
    if _match(product.porosities, client.porosity):
        reasons.append(Reason(f"convient a la porosite {client.porosity}", 0.25))
    goals = _norm(client.goals)
    hit = goals & _norm(product.tags)
    if goals and hit:
        reasons.append(Reason("repond a vos objectifs : " + ", ".join(sorted(hit)),
                              0.3 * len(hit) / len(goals)))
    if client.sensitive_skin:
        if "sans-parfum" in _norm(product.tags):
            reasons.append(Reason("sans parfum (peau sensible)", 0.1))
    else:
        reasons.append(Reason("", 0.1))  # bonus de base : sans texte, jamais affiche
    # Ingredients inconnus alors que le client a des exclusions : prudence, pas de bonus.
    factor = 0.5 if product.ingredients is None and blocked_ingredients(client) else 1.0
    reasons = [Reason(r.text, r.points * factor) for r in reasons]
    return min(sum(r.points for r in reasons), 1.0), reasons


def evidence_e(product: ProductTwin) -> tuple[float, list[Reason]]:
    """Niveau de preuve ramene a [0, 1]. Inconnu = 0 : jamais de bonus pour une absence."""
    if not product.evidence:
        return 0.0, []
    e = product.evidence / 3
    return e, [Reason(f"niveau de preuve {product.evidence}/3", e)]


def pref_u(client: ClientTwin, product: ProductTwin) -> tuple[float, list[Reason]]:
    """Adequation aux preferences (budget, fabricant africain)."""
    reasons: list[Reason] = []
    if client.budget_max is None:
        reasons.append(Reason("", BUDGET_POINTS))       # pas de budget exprime : bonus neutre, non affiche
    elif product.price <= client.budget_max:
        # Dans le budget, le moins cher par rapport au budget passe devant : sans cela, tous les produits
        # abordables auraient exactement le meme score et le classement ne dirait rien.
        share = product.price / client.budget_max
        reasons.append(Reason("dans votre budget", BUDGET_POINTS - BUDGET_SPREAD * share))
    if client.prefers_african_makers:
        if product.african_maker:
            reasons.append(Reason("fabricant africain", 0.4))
    else:
        reasons.append(Reason("", 0.4))  # pas de preference exprimee : bonus neutre, non affiche
    return min(sum(r.points for r in reasons), 1.0), reasons


def _warnings(client: ClientTwin, product: ProductTwin) -> list[str]:
    warnings = list(product.warnings)
    if product.ingredients is None:
        warnings.append("liste d'ingredients non verifiee")
        blocked = sorted(blocked_ingredients(client))
        if blocked:
            warnings.append("composition non verifiee alors que vous evitez : " + ", ".join(blocked))
    if product.evidence is None:
        warnings.append("niveau de preuve inconnu")
    return warnings


def _top_reasons(weighted: list[tuple[str, float]]) -> list[str]:
    """Garde les 3 raisons qui pesent le plus dans le score (texte non vide, contribution > 0)."""
    ranked = sorted((r for r in weighted if r[0] and r[1] > 0), key=lambda r: -r[1])
    reasons = [text for text, _ in ranked[:MAX_REASONS]]
    return reasons or ["peu de criteres en commun avec votre profil"]


def score_product(client: ClientTwin, product: ProductTwin, w: Weights) -> Recommendation:
    """Note un produit deja juge eligible. `w` doit etre normalise."""
    m, rm = compat_m(client, product)
    e, re_ = evidence_e(product)
    u, ru = pref_u(client, product)
    weighted = (
        [(r.text, w.w1 * r.points) for r in rm]
        + [(r.text, w.w2 * r.points) for r in re_]
        + [(r.text, w.w3 * r.points) for r in ru]
    )
    return Recommendation(
        product_id=product.id, name=product.name,
        score=round(w.w1 * m + w.w2 * e + w.w3 * u, 4),
        m=round(m, 3), e=round(e, 3), u=round(u, 3),
        reasons=_top_reasons(weighted), warnings=_warnings(client, product),
    )


def _rank_key(rec: Recommendation, product: ProductTwin) -> tuple:
    """Ordre du classement : score, puis a score egal niveau de preuve (le plus haut), prix (le plus bas), id.

    Le departage ne change aucun score. Un niveau de preuve inconnu compte comme 0 : pas de bonus
    pour une absence d'information. L'identifiant ne sert qu'a rendre l'ordre reproductible.
    """
    return (-rec.score, -(product.evidence or 0), product.price, product.id)


def recommend_full(
    client: ClientTwin,
    products: list[ProductTwin],
    weights: Weights | None = None,
    k: int = 3,
) -> RecoResult:
    """Classement des k meilleurs produits eligibles + liste des produits exclus avec motif."""
    w = (weights or Weights()).normalized()
    scored: list[Recommendation] = []
    excluded: list[Exclusion] = []
    for p in products:
        exclusion = check_eligibility(client, p)
        if exclusion is not None:
            excluded.append(exclusion)
            continue
        scored.append(score_product(client, p, w))
    by_id = {p.id: p for p in products}
    scored.sort(key=lambda r: _rank_key(r, by_id[r.product_id]))
    counts = Counter(r.score for r in scored)
    for r in scored:
        r.tied = counts[r.score] > 1
    return RecoResult(weights=w, recommendations=scored[:k], exclusions=excluded)


def recommend(
    client: ClientTwin,
    products: list[ProductTwin],
    weights: Weights | None = None,
    k: int = 3,
) -> list[Recommendation]:
    return recommend_full(client, products, weights, k).recommendations
