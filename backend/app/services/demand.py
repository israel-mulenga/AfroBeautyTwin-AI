"""Demande des clientes : quels produits leurs jumeaux placent en tête, face au stock du salon."""
from dataclasses import replace

from app.reco.engine import recommend_full
from app.reco.models import ClientTwin, ProductTwin, Weights

TOP = 3
UNLIMITED = 10**6


def compute_demand(
    clients: list[tuple[ClientTwin, Weights]],
    products: list[ProductTwin],
    lead_times: dict[str, int | None] | None = None,
    low_stock: dict[str, bool] | None = None,
) -> list[dict]:
    """Pour chaque produit : combien de clientes l'ont dans leurs trois premiers soins (`wanted_by`),
    et combien l'auraient eu sans la rupture de stock (`lost_to_stock_out`).

    Lecture seule : le moteur tourne deux fois, avec le stock réel puis avec un stock illimité.
    Les clientes sont comptées avec leurs propres poids. Trié par demande décroissante.
    """
    lead_times, low_stock = lead_times or {}, low_stock or {}
    unlimited = [replace(p, stock=UNLIMITED) if p.stock <= 0 else p for p in products]
    wanted: dict[str, int] = {}
    lost: dict[str, int] = {}
    for client, weights in clients:
        real = {r.product_id for r in recommend_full(client, products, weights, k=TOP).recommendations}
        ideal = {r.product_id for r in recommend_full(client, unlimited, weights, k=TOP).recommendations}
        for product_id in real:
            wanted[product_id] = wanted.get(product_id, 0) + 1
        for product_id in ideal - real:
            lost[product_id] = lost.get(product_id, 0) + 1

    by_id = {p.id: p for p in products}
    lines = [
        {
            "product_id": product_id,
            "name": by_id[product_id].name,
            "wanted_by": wanted.get(product_id, 0),
            "lost_to_stock_out": lost.get(product_id, 0),
            "stock": by_id[product_id].stock,
            "low_stock": low_stock.get(product_id, by_id[product_id].stock <= 0),
            "lead_time_days": lead_times.get(product_id),
        }
        for product_id in set(wanted) | set(lost)
    ]
    # Le plus attendu d'abord, puis le plus perdu ; l'identifiant rend l'ordre reproductible
    lines.sort(key=lambda l: (-(l["wanted_by"] + l["lost_to_stock_out"]), -l["wanted_by"], l["product_id"]))
    return lines
