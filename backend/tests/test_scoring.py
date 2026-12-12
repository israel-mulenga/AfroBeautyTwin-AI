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
    # p04 : ingredients inconnus + allergie. p05 (11 $) devance p01 (12 $) : meme profil, mais moins cher
    assert scores == {"p05": 0.9086, "p01": 0.9063, "p04": 0.2895}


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


# --- Departage des ex aequo ------------------------------------------------------------

def test_tie_is_broken_by_evidence_then_lowest_price_then_id():
    c = make_client(hair_type="3A", porosity="moyenne")
    # Meme score : E ne differe pas ici car on neutralise le poids des preuves
    w = Weights(1, 0, 0)
    same = dict(hair_types=["3A"], porosities=["moyenne"])
    products = [
        make_product(id="a", price=9.0, evidence=1, **same),
        make_product(id="b", price=12.0, evidence=3, **same),
        make_product(id="c", price=8.0, evidence=3, **same),
        make_product(id="d", price=8.0, evidence=3, **same),
        make_product(id="e", price=5.0, evidence=None, **same),
    ]
    res = recommend_full(c, products, w, k=5)
    assert len({r.score for r in res.recommendations}) == 1          # vraiment ex aequo
    assert [r.product_id for r in res.recommendations] == ["c", "d", "b", "a", "e"]
    assert all(r.tied for r in res.recommendations)


def test_tie_breaking_never_changes_a_score(clients, catalog):
    for c in clients:
        scores = [r.score for r in recommend(c, catalog, k=46)]
        assert scores == sorted(scores, reverse=True)


def test_tied_flag_is_only_set_on_equal_scores(clients, catalog):
    for c in clients:
        recs = recommend(c, catalog, k=46)
        for r in recs:
            assert r.tied == (sum(o.score == r.score for o in recs) > 1)


def test_a_clear_winner_is_not_marked_as_tied():
    c = make_client()
    res = recommend_full(c, [make_product(id="a", evidence=3), make_product(id="b", hair_types=["3A"], evidence=0)], k=2)
    assert [r.tied for r in res.recommendations] == [False, False]


@pytest.mark.parametrize("hair", ["3A", "3B"])
def test_wavy_profiles_get_products_made_for_them(catalog, hair):
    c = make_client(hair_type=hair, porosity="moyenne", goals=["definition"], sensitive_skin=True, allergies=["parfum"])
    top = recommend(c, catalog, k=3)
    made_for = {p.id for p in catalog if hair in p.hair_types}
    assert sum(r.product_id in made_for for r in top) >= 2


# --- Scores qui se distinguent ---------------------------------------------------------

def test_the_cheaper_product_within_the_budget_scores_higher():
    c = make_client(budget_max=20)
    cheap, dear = make_product(id="a", price=8.0), make_product(id="b", price=18.0)
    res = recommend(c, [dear, cheap], k=2)
    assert [r.product_id for r in res] == ["a", "b"] and res[0].score > res[1].score
    assert all(r.score > 0 for r in res) and recommend(c, [make_product(id="c", price=25.0)], k=1)[0].u < res[1].u


def test_no_budget_means_no_price_effect():
    c = make_client()
    a, b = recommend(c, [make_product(id="a", price=5.0), make_product(id="b", price=50.0)], k=2)
    assert a.score == b.score          # sans budget exprime, le prix ne classe pas


def test_the_three_best_scores_are_never_all_identical_for_the_demo_profiles(clients, catalog):
    for c in clients:
        scores = [r.score for r in recommend(c, catalog, k=3)]
        assert len(set(scores)) > 1, f"{c.id} : {scores}"
