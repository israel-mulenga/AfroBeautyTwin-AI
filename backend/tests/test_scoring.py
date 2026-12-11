"""J3 (poids configurables, score R = w1*M + w2*E + w3*U) et J5 (inconnu != sans risque)."""
import math

import pytest

from app.reco.engine import recommend, recommend_full
from app.reco.models import Weights

from .conftest import make_client, make_product


# --- J3 --------------------------------------------------------------------------------

@pytest.mark.parametrize("bad", [(-1, 0.5, 0.5), (0, 0, 0), (float("nan"), 1, 1), (math.inf, 1, 1)])
def test_invalid_weights_are_rejected(bad):
    with pytest.raises(ValueError):
        Weights(*bad)


def test_weights_are_normalized_and_scores_stay_in_0_1(clients, catalog):
    for c in clients:
        res = recommend_full(c, catalog, Weights(5, 3, 2), k=40)
        assert math.isclose(res.weights.w1 + res.weights.w2 + res.weights.w3, 1.0)
        assert all(0 <= r.score <= 1 for r in res.recommendations)


def test_proportional_weights_give_the_same_ranking(clients, catalog):
    for c in clients:
        a = recommend(c, catalog, Weights(0.5, 0.2, 0.3), k=40)
        b = recommend(c, catalog, Weights(5, 2, 3), k=40)
        assert [(r.product_id, r.score) for r in a] == [(r.product_id, r.score) for r in b]


def test_score_is_the_weighted_sum_of_m_e_u(clients, catalog):
    w = Weights(0.5, 0.2, 0.3)
    for c in clients:
        for r in recommend(c, catalog, w, k=40):
            assert math.isclose(r.score, w.w1 * r.m + w.w2 * r.e + w.w3 * r.u, abs_tol=2e-3)


def test_ranking_is_sorted_and_deterministic(clients, catalog):
    for c in clients:
        first = recommend(c, catalog, k=40)
        assert [r.score for r in first] == sorted((r.score for r in first), reverse=True)
        assert first == recommend(c, list(reversed(catalog)), k=40)   # l'ordre du catalogue ne compte pas


def test_changing_weights_changes_the_order_for_mireille(clients, sample):
    """Exemple C de docs/DESIGN_TWINS.md : plus de poids aux preuves, p05 passe devant p02."""
    mireille = next(c for c in clients if c.id == "mireille")
    default = [r.product_id for r in recommend(mireille, sample, k=3)]
    proof = [r.product_id for r in recommend(mireille, sample, Weights(0.2, 0.6, 0.2), k=3)]
    assert default[0] == "p02"
    assert proof[:2] == ["p05", "p02"]


def test_documented_scores_for_aicha_on_the_sample(clients, sample):
    aicha = next(c for c in clients if c.id == "aicha")
    scores = {r.product_id: r.score for r in recommend(aicha, sample, k=5)}
    assert scores == {"p01": 0.9333, "p05": 0.9333, "p04": 0.33}   # p04 : ingredients inconnus + allergie


# --- J5 --------------------------------------------------------------------------------

def test_unknown_ingredients_are_flagged_and_never_favoured():
    allergic = make_client(allergies=["parfum"])
    known = make_product(id="k", ingredients=["aqua", "glycerin"])
    unknown = make_product(id="u", ingredients=None)
    res = {r.product_id: r for r in recommend(allergic, [known, unknown], k=2)}
    assert res["u"].score < res["k"].score
    assert "liste d'ingredients non verifiee" in res["u"].warnings
    assert any("parfum" in w and "non verifiee" in w for w in res["u"].warnings)


def test_unknown_ingredients_get_no_bonus_even_without_exclusions():
    neutral = make_client()
    known = make_product(id="k", ingredients=["aqua"])
    unknown = make_product(id="u", ingredients=None)
    res = {r.product_id: r for r in recommend(neutral, [known, unknown], k=2)}
    assert res["u"].score <= res["k"].score
    assert "liste d'ingredients non verifiee" in res["u"].warnings


def test_unknown_evidence_is_flagged_and_scores_like_no_evidence():
    client = make_client()
    unknown = make_product(id="u", evidence=None)
    none = make_product(id="z", evidence=0)
    proven = make_product(id="p", evidence=3)
    res = {r.product_id: r for r in recommend(client, [unknown, none, proven], k=3)}
    assert "niveau de preuve inconnu" in res["u"].warnings
    assert res["u"].e == res["z"].e == 0
    assert res["u"].score <= res["p"].score


def test_every_unknown_in_the_catalogue_is_flagged(clients, catalog):
    for c in clients:
        for r in recommend(c, catalog, k=40):
            p = next(x for x in catalog if x.id == r.product_id)
            assert (p.ingredients is None) == ("liste d'ingredients non verifiee" in r.warnings)
            assert (p.evidence is None) == ("niveau de preuve inconnu" in r.warnings)
