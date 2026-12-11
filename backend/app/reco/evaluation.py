"""Evaluation chiffree du classement (tache J7) : top-3 du moteur contre deux baselines.

Lancer :  cd backend && python -m app.reco.evaluation            (affiche le tableau)
          cd backend && python -m app.reco.evaluation --write    (ecrit docs/EVALUATION.md)

Protocole (decrit aussi dans docs/EVALUATION.md et le README) :
- 15 profils synthetiques (data/clients.json) x catalogue de 40 produits (data/catalog.json).
- Pour chaque profil, on prend les 3 premiers produits proposes par chaque methode.
- Baselines : « aleatoire » (3 produits en stock tires au hasard, moyenne de 1000 tirages,
  graine fixe) et « populaires » (3 produits en stock les plus vendus, classement synthetique
  identique pour tous : data/popularity.json). Les baselines ne voient que le stock, comme une
  boutique classique ; elles ignorent le profil.
- Les controles de securite sont reecrits ici, separement du moteur, pour que le moteur ne
  se note pas lui-meme.

Limite a dire clairement : donnees synthetiques, et la regle « adequation stricte » recoupe en partie
ce que mesure le terme M. Ce tableau prouve que le classement respecte les contraintes du profil
et ne propose rien de dangereux ; il ne prouve pas un benefice reel pour de vraies clientes.
"""
import argparse
import json
import random
from dataclasses import dataclass
from pathlib import Path
from typing import Callable

from .data import DATA_DIR, load_catalog, load_clients
from .engine import ALLERGEN_ALIASES, fold, recommend
from .models import ClientTwin, ProductTwin, Weights

K = 3
RANDOM_TRIALS = 1000
SEED = 2026

Method = Callable[[ClientTwin, list[ProductTwin], random.Random], list[ProductTwin]]


# --- Controles independants du moteur -------------------------------------------------

def _terms(client: ClientTwin) -> set[str]:
    out: set[str] = set()
    for item in [*client.allergies, *client.disliked_ingredients]:
        key = fold(item)
        out |= ALLERGEN_ALIASES.get(key, {key})
    return out


def violates_safety(client: ClientTwin, p: ProductTwin) -> bool:
    """Produit dangereux ou indisponible pour cette cliente (verite terrain de l'evaluation)."""
    if p.stock <= 0 or p.id in client.excluded_product_ids:
        return True
    blob = " | ".join(fold(i) for i in (p.ingredients or []))
    return any(t in blob for t in _terms(client))


def _listed(values: list[str], wanted: str) -> bool:
    folded = {fold(v) for v in values}
    return "*" in folded or fold(wanted) in folded


def strictly_suitable(client: ClientTwin, p: ProductTwin) -> bool:
    """Adequation stricte : sur, type de cheveux et porosite listes, dans le budget."""
    return (
        not violates_safety(client, p)
        and _listed(p.hair_types, client.hair_type)
        and _listed(p.porosities, client.porosity)
        and (client.budget_max is None or p.price <= client.budget_max)
    )


def hits_goal(client: ClientTwin, p: ProductTwin) -> bool:
    return bool({fold(g) for g in client.goals} & {fold(t) for t in p.tags})


# --- Methodes comparees ---------------------------------------------------------------

def engine_method(weights: Weights | None = None) -> Method:
    def run(client, products, rng):
        by_id = {p.id: p for p in products}
        return [by_id[r.product_id] for r in recommend(client, products, weights, K)]
    return run


def random_in_stock(client, products, rng):
    return rng.sample([p for p in products if p.stock > 0], K)


def popularity_in_stock(client, products, rng):
    sales = {k: v for k, v in json.loads((DATA_DIR / "popularity.json").read_text(encoding="utf-8")).items()
             if not k.startswith("_")}
    return sorted((p for p in products if p.stock > 0), key=lambda p: (-sales[p.id], p.id))[:K]


# --- Calcul des metriques -------------------------------------------------------------

@dataclass
class Metrics:
    safety_violations: float    # produits dangereux/indisponibles parmi les 15 x 3 propositions
    precision: float            # part des propositions en « adequation stricte »
    goal_hit: float             # part des propositions qui repondent a un objectif declare
    unverified: float           # propositions sans liste d'ingredients (a signaler a l'ecran)


def evaluate(method: Method, clients: list[ClientTwin], products: list[ProductTwin],
             trials: int = 1) -> Metrics:
    rng = random.Random(SEED)
    totals = [0.0, 0.0, 0.0, 0.0]
    for _ in range(trials):
        for c in clients:
            top = method(c, products, rng)[:K]
            totals[0] += sum(violates_safety(c, p) for p in top)
            totals[1] += sum(strictly_suitable(c, p) for p in top)
            totals[2] += sum(hits_goal(c, p) for p in top)
            totals[3] += sum(p.ingredients is None for p in top)
    slots = K * len(clients)
    return Metrics(
        safety_violations=totals[0] / trials,
        precision=totals[1] / trials / slots,
        goal_hit=totals[2] / trials / slots,
        unverified=totals[3] / trials,
    )


def run_all() -> dict[str, dict[str, Metrics]]:
    products, clients = load_catalog(), load_clients()
    main = {
        "Moteur (poids 0.5 / 0.2 / 0.3)": evaluate(engine_method(), clients, products),
        "Baseline populaires (en stock)": evaluate(popularity_in_stock, clients, products),
        f"Baseline aleatoire (en stock, moyenne de {RANDOM_TRIALS} tirages)":
            evaluate(random_in_stock, clients, products, RANDOM_TRIALS),
    }
    sensitivity = {
        "Defaut 0.5 / 0.2 / 0.3": evaluate(engine_method(Weights(0.5, 0.2, 0.3)), clients, products),
        "Compatibilite seule 1 / 0 / 0": evaluate(engine_method(Weights(1, 0, 0)), clients, products),
        "Preuves seules 0 / 1 / 0": evaluate(engine_method(Weights(0, 1, 0)), clients, products),
        "Preferences seules 0 / 0 / 1": evaluate(engine_method(Weights(0, 0, 1)), clients, products),
    }
    return {"main": main, "sensitivity": sensitivity}


def _table(rows: dict[str, Metrics], n_slots: int) -> str:
    head = (f"| Methode | Propositions dangereuses ou indisponibles (sur {n_slots}) | "
            "Adequation stricte@3 | Objectif couvert@3 | Sans liste d'ingredients (signalees) |\n"
            "|---|---|---|---|---|\n")
    body = "".join(
        f"| {name} | {m.safety_violations:.1f} | {m.precision:.0%} | {m.goal_hit:.0%} | {m.unverified:.1f} |\n"
        for name, m in rows.items()
    )
    return head + body


def to_markdown(results: dict[str, dict[str, Metrics]]) -> str:
    n_clients = len(load_clients())
    slots = K * n_clients
    return f"""# Evaluation du classement (tache J7)

Genere par `python -m app.reco.evaluation --write`. Ne pas modifier a la main.

## Protocole

- **Donnees** : {n_clients} profils clients et {len(load_catalog())} produits, tous synthetiques (`backend/data/`).
- **Mesure** : pour chaque profil, les {K} premiers produits proposes par chaque methode ({slots} propositions au total).
- **Baselines** : *aleatoire* ({RANDOM_TRIALS} tirages, graine {SEED}) et *populaires* (classement de ventes synthetique,
  identique pour tous). Toutes deux ne proposent que des produits **en stock** et ignorent le profil.
- **Propositions dangereuses ou indisponibles** : produit en rupture, ou contenant un allergene declare
  (alias du parfum inclus), ou un ingredient/produit a eviter. Verification reecrite dans `evaluation.py`,
  independante du moteur.
- **Adequation stricte@3** : proposition sure, avec type de cheveux et porosite listes par le produit,
  et prix dans le budget.
- **Objectif couvert@3** : le produit porte au moins un tag correspondant a un objectif declare.

## Resultats

{_table(results["main"], slots)}
## Sensibilite aux poids (moteur seul)

{_table(results["sensitivity"], slots)}
## Limites

- Donnees synthetiques ecrites par l'equipe : ces chiffres valident le **comportement** du moteur, pas un
  benefice reel pour de vraies clientes.
- L'« adequation stricte » recoupe en partie le terme M du score : le moteur est avantage sur cette mesure.
  La mesure de securite (premiere colonne) est la plus parlante, car elle ne depend pas du score.
- Le classement « populaires » est un tirage synthetique unique ; il represente un classement non personnalise,
  pas les ventes d'un vrai salon.
- Le moteur ne pose aucun diagnostic et ne propose aucun traitement.
"""


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("--write", action="store_true", help="ecrit docs/EVALUATION.md")
    args = parser.parse_args()
    md = to_markdown(run_all())
    if args.write:
        out = Path(__file__).resolve().parents[3] / "docs" / "EVALUATION.md"
        out.write_text(md, encoding="utf-8")
        print(f"ecrit : {out}")
    else:
        print(md)


if __name__ == "__main__":
    main()
