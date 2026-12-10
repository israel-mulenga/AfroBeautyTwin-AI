"""Types du moteur de recommandation (jumeaux client et produit).

Module pur Python : aucune dependance a la base ou a FastAPI, pour etre testable seul.
"""
from dataclasses import dataclass, field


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
    w1: float = 0.5   # compatibilite M
    w2: float = 0.2   # preuves E
    w3: float = 0.3   # preferences U


@dataclass
class Recommendation:
    product_id: str
    name: str
    score: float
    m: float
    e: float
    u: float
    reasons: list[str]
    warnings: list[str]
