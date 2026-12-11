"""Types du moteur de recommandation (jumeaux client et produit).

Module pur Python : aucune dependance a la base ou a FastAPI, pour etre testable seul.
"""
import math
from dataclasses import dataclass, field
from typing import NamedTuple


@dataclass
class ClientTwin:
    id: str
    hair_type: str                 # ex. "4B"
    porosity: str                  # "basse" | "moyenne" | "haute"
    sensitive_skin: bool = False
    allergies: list[str] = field(default_factory=list)       # ingredients a eviter (declares)
    goals: list[str] = field(default_factory=list)           # ex. ["hydratation", "definition"]
    budget_max: float | None = None
    prefers_african_makers: bool = False
    disliked_ingredients: list[str] = field(default_factory=list)  # appris via les retours
    excluded_product_ids: list[str] = field(default_factory=list)  # produits a eviter (retours, kind=avoid_product)


@dataclass
class ProductTwin:
    id: str
    name: str
    category: str
    price: float
    stock: int
    hair_types: list[str]          # types compatibles, ["*"] = tous
    porosities: list[str]          # ["*"] = toutes
    tags: list[str]                # benefices, ex. ["hydratation", "sans-parfum"]
    ingredients: list[str] | None  # None = inconnu (ne jamais lire comme "sans risque")
    evidence: int | None           # niveau de preuve 0..3, None = inconnu
    african_maker: bool = False
    warnings: list[str] = field(default_factory=list)


@dataclass
class Weights:
    """Poids du score R = w1*M + w2*E + w3*U.

    Les poids doivent etre >= 0 et ne pas etre tous nuls. Le moteur les normalise
    (somme = 1) pour que R reste dans [0, 1] quels que soient les curseurs du front.
    """
    w1: float = 0.5   # compatibilite M
    w2: float = 0.2   # preuves E
    w3: float = 0.3   # preferences U

    def __post_init__(self) -> None:
        values = (self.w1, self.w2, self.w3)
        if not all(math.isfinite(v) and v >= 0 for v in values):
            raise ValueError("les poids doivent etre des nombres >= 0")
        if sum(values) == 0:
            raise ValueError("au moins un poids doit etre > 0")

    def normalized(self) -> "Weights":
        total = self.w1 + self.w2 + self.w3
        return Weights(self.w1 / total, self.w2 / total, self.w3 / total)


class Reason(NamedTuple):
    """Une raison lisible et sa part du score (avant ponderation par le poids du terme)."""
    text: str
    points: float


@dataclass
class Recommendation:
    product_id: str
    name: str
    score: float
    m: float
    e: float
    u: float
    reasons: list[str]      # 2 a 3 raisons, classees par contribution decroissante au score
    warnings: list[str]
    tied: bool = False      # un autre produit eligible a exactement le meme score


@dataclass
class Exclusion:
    """Un produit ecarte par les regles dures, avec le motif a afficher et son type."""
    product_id: str
    name: str
    reason: str
    # "out_of_stock" | "allergen" | "avoid_ingredient" | "avoid_product"
    code: str = ""


@dataclass
class RecoResult:
    """Sortie complete attendue par GET /clients/{id}/recommendations."""
    weights: Weights                    # poids effectivement appliques (normalises)
    recommendations: list[Recommendation]
    exclusions: list[Exclusion]
