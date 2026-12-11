"""Mise a jour du jumeau client a partir d'un retour (tache J6).

Module pur : il decide QUELLES exclusions creer. Ecrire en base (client_exclusions avec
source_event_id, nouvelle version du profil, twin_events) reste le travail du service de Glan,
dans la transaction de `feedback_submitted`.

Regles (docs/DESIGN_TWINS.md, section 5) :
1. Irritation signalee -> le PRODUIT est exclu tout de suite pour cette cliente.
2. Un ingredient du produit devient « a eviter » seulement s'il est present dans au moins
   `min_reports` produits distincts ayant provoque une irritation, et absent de tous les produits
   que la cliente a bien notes (>= 4, sans irritation). Un seul retour ne designe donc jamais
   un ingredient (prudence : une irritation n'est pas la preuve qu'un ingredient en est la cause).
3. Mauvaise note sans irritation : enregistree, aucune exclusion.
4. Produit sans liste d'ingredients : le signal reste « non attribue », aucun ingredient exclu.
5. Garde-fou : l'eau (aqua) et tout ingredient present dans plus de `max_prevalence` du catalogue
   sont trop repandus pour etre designes (sinon deux retours suffiraient a exclure la moitie
   des produits).
"""
from dataclasses import dataclass, replace
from typing import Iterable, Literal

from .engine import fold
from .models import ClientTwin, ProductTwin

GOOD_RATING = 4
DEFAULT_MIN_REPORTS = 2
DEFAULT_MAX_PREVALENCE = 0.35
NEVER_ATTRIBUTED = {"aqua", "water"}


@dataclass(frozen=True)
class FeedbackItem:
    product_id: str
    rating: int                 # 1 a 5
    irritation: bool = False

    def __post_init__(self) -> None:
        if not 1 <= self.rating <= 5:
            raise ValueError("rating doit etre compris entre 1 et 5")


@dataclass(frozen=True)
class NewExclusion:
    kind: Literal["avoid_product", "avoid_ingredient"]
    value: str                  # product_id ou ingredient (minuscules, sans accents)
    reason: str                 # texte a afficher a la cliente


def _ingredients(product: ProductTwin | None) -> set[str]:
    if product is None or product.ingredients is None:
        return set()
    return {fold(i) for i in product.ingredients}


def exclusions_from_feedback(
    new: FeedbackItem,
    history: Iterable[FeedbackItem],
    products: dict[str, ProductTwin],
    *,
    client: ClientTwin | None = None,
    min_reports: int = DEFAULT_MIN_REPORTS,
    max_prevalence: float = DEFAULT_MAX_PREVALENCE,
) -> list[NewExclusion]:
    """Exclusions a creer pour `new`. `history` = retours precedents (sans `new`).

    `client` (optionnel) evite de re-proposer ce qui est deja exclu.
    """
    if not new.irritation:
        return []  # regle 3 : une note moyenne ne rend pas un produit dangereux

    already_products = set(client.excluded_product_ids) if client else set()
    already_ingredients = {fold(i) for i in client.disliked_ingredients} if client else set()
    out: list[NewExclusion] = []

    if new.product_id not in already_products:
        out.append(NewExclusion(
            "avoid_product", new.product_id,
            "Ce produit n'est plus propose suite a votre retour.",
        ))

    all_feedback = [*history, new]
    safe = set()
    for f in all_feedback:
        if f.rating >= GOOD_RATING and not f.irritation:
            safe |= _ingredients(products.get(f.product_id))
    irritated_ids = {f.product_id for f in all_feedback if f.irritation}

    catalog = list(products.values())

    def prevalence(ing: str) -> float:
        return sum(1 for p in catalog if ing in _ingredients(p)) / max(len(catalog), 1)

    for ing in sorted(_ingredients(products.get(new.product_id))):
        if ing in safe or ing in already_ingredients or ing in NEVER_ATTRIBUTED:
            continue
        if prevalence(ing) > max_prevalence:
            continue
        reports = sum(1 for pid in irritated_ids if ing in _ingredients(products.get(pid)))
        if reports >= min_reports:
            out.append(NewExclusion(
                "avoid_ingredient", ing,
                f"{ing} : present dans {reports} produits qui vous ont irritee "
                "(signal a verifier, pas une preuve de cause).",
            ))
    return out


def apply_exclusions(client: ClientTwin, exclusions: Iterable[NewExclusion]) -> ClientTwin:
    """Nouveau jumeau client avec les exclusions ajoutees (sans doublon). L'original est intact."""
    products = list(client.excluded_product_ids)
    ingredients = list(client.disliked_ingredients)
    for ex in exclusions:
        target = products if ex.kind == "avoid_product" else ingredients
        if ex.value not in target:
            target.append(ex.value)
    return replace(client, excluded_product_ids=products, disliked_ingredients=ingredients)

