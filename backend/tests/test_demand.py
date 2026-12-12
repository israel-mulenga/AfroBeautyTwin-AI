"""La demande des clientes face au stock, calculée avec le vrai moteur."""
from dataclasses import replace

from app.reco.engine import recommend
from app.reco.models import Weights
from app.services.demand import compute_demand


def with_weights(clients):
    return [(c, Weights()) for c in clients]


def test_demand_counts_the_top_three_of_every_client(clients, catalog):
    lines = compute_demand(with_weights(clients), catalog)
    expected: dict[str, int] = {}
    for c in clients:
        for r in recommend(c, catalog, k=3):
            expected[r.product_id] = expected.get(r.product_id, 0) + 1
    assert {l["product_id"]: l["wanted_by"] for l in lines if l["wanted_by"]} == expected
    assert sum(l["wanted_by"] for l in lines) == 3 * len(clients)


def test_a_stock_out_loses_demand_instead_of_hiding_it(clients, catalog):
    base = compute_demand(with_weights(clients), catalog)
    best = next(l for l in base if l["wanted_by"] > 0)
    out = [replace(p, stock=0) if p.id == best["product_id"] else p for p in catalog]
    after = compute_demand(with_weights(clients), out)
    line = next(l for l in after if l["product_id"] == best["product_id"])
    assert line["wanted_by"] == 0
    assert line["lost_to_stock_out"] >= 1            # le salon voit les ventes qu'il perd
    assert line["stock"] == 0 and line["low_stock"]


def test_nothing_is_lost_when_everything_is_in_stock(clients, catalog):
    healthy = [replace(p, stock=50) for p in catalog]
    assert all(l["lost_to_stock_out"] == 0 for l in compute_demand(with_weights(clients), healthy))


def test_lines_are_sorted_and_reproducible(clients, catalog):
    lines = compute_demand(with_weights(clients), catalog)
    totals = [l["wanted_by"] + l["lost_to_stock_out"] for l in lines]
    assert totals == sorted(totals, reverse=True)
    assert lines == compute_demand(with_weights(clients), list(reversed(catalog)))


def test_each_client_is_counted_with_her_own_weights(clients, catalog):
    c = clients[0]
    proof_only = compute_demand([(c, Weights(0, 1, 0))], catalog)
    default = compute_demand([(c, Weights())], catalog)
    assert {l["product_id"] for l in proof_only if l["wanted_by"]} != {l["product_id"] for l in default if l["wanted_by"]}
