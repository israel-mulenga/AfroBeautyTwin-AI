"""J6 : un retour change le jumeau client, donc la recommandation suivante."""
import pytest

from app.reco.engine import recommend, recommend_full
from app.reco.feedback import FeedbackItem, apply_exclusions, exclusions_from_feedback

from .conftest import make_client, make_product


def by_id(products):
    return {p.id: p for p in products}


def kinds(exclusions):
    return {(e.kind, e.value) for e in exclusions}


def test_irritation_excludes_the_product_immediately(sample):
    out = exclusions_from_feedback(FeedbackItem("p01", 1, True), [], by_id(sample))
    assert kinds(out) == {("avoid_product", "p01")}      # un seul retour ne designe aucun ingredient


def test_design_example_e_with_threshold_1(sample):
    """Exemple E de docs/DESIGN_TWINS.md : p05 note 5, puis irritation sur p01."""
    history = [FeedbackItem("p05", 5, False)]
    out = exclusions_from_feedback(FeedbackItem("p01", 1, True), history, by_id(sample), min_reports=1)
    assert kinds(out) == {("avoid_product", "p01"), ("avoid_ingredient", "butyrospermum parkii"),
                          ("avoid_ingredient", "glycerin")}   # « aqua » est dans p05, bien note : epargne


def test_ingredient_is_flagged_only_after_two_distinct_products_irritated():
    a = make_product(id="a", ingredients=["aqua", "huile x", "huile y"])
    b = make_product(id="b", ingredients=["aqua", "huile x", "huile z"])
    filler = [make_product(id=f"f{i}", ingredients=[f"autre {i}"]) for i in range(8)]
    products = by_id([a, b, *filler])
    first = exclusions_from_feedback(FeedbackItem("a", 1, True), [], products)
    assert kinds(first) == {("avoid_product", "a")}
    second = exclusions_from_feedback(FeedbackItem("b", 1, True), [FeedbackItem("a", 1, True)], products)
    assert ("avoid_ingredient", "huile x") in kinds(second)
    assert ("avoid_ingredient", "aqua") not in kinds(second)       # l'eau n'est jamais designee
    assert ("avoid_ingredient", "huile y") not in kinds(second)    # present dans un seul produit


def test_same_product_reported_twice_counts_once():
    a = make_product(id="a", ingredients=["huile x"])
    products = by_id([a] + [make_product(id=f"f{i}", ingredients=[f"autre {i}"]) for i in range(8)])
    out = exclusions_from_feedback(FeedbackItem("a", 1, True), [FeedbackItem("a", 2, True)], products)
    assert ("avoid_ingredient", "huile x") not in kinds(out)


def test_very_common_ingredients_are_not_attributed(catalog):
    """Deux irritations qui partagent « glycerin » (present dans >35 % du catalogue) n'excluent pas la glycerine."""
    products = by_id(catalog)
    out = exclusions_from_feedback(FeedbackItem("p09", 1, True), [FeedbackItem("p01", 1, True)], products)
    assert ("avoid_ingredient", "glycerin") not in kinds(out)
    assert ("avoid_ingredient", "aqua") not in kinds(out)


def test_well_rated_ingredients_are_spared():
    a = make_product(id="a", ingredients=["huile x", "huile y"])
    b = make_product(id="b", ingredients=["huile x", "huile z"])
    good = make_product(id="g", ingredients=["huile x"])
    products = by_id([a, b, good] + [make_product(id=f"f{i}", ingredients=[f"autre {i}"]) for i in range(8)])
    history = [FeedbackItem("a", 1, True), FeedbackItem("g", 5, False)]
    out = exclusions_from_feedback(FeedbackItem("b", 1, True), history, products)
    assert ("avoid_ingredient", "huile x") not in kinds(out)


def test_bad_rating_without_irritation_creates_no_exclusion(sample):
    """Exemple F : Mireille note le gel p02 2/5 sans irritation."""
    assert exclusions_from_feedback(FeedbackItem("p02", 2, False), [], by_id(sample)) == []


def test_unknown_ingredients_stay_unattributed(sample):
    out = exclusions_from_feedback(FeedbackItem("p04", 1, True), [], by_id(sample), min_reports=1)
    assert kinds(out) == {("avoid_product", "p04")}


def test_rating_must_be_between_1_and_5():
    with pytest.raises(ValueError):
        FeedbackItem("p01", 6, False)


def test_already_excluded_items_are_not_proposed_again(sample):
    client = make_client(excluded_product_ids=["p01"])
    assert exclusions_from_feedback(FeedbackItem("p01", 1, True), [], by_id(sample), client=client) == []


def test_apply_exclusions_does_not_mutate_and_has_no_duplicates(sample):
    client = make_client(id="c")
    out = exclusions_from_feedback(FeedbackItem("p01", 1, True), [], by_id(sample))
    updated = apply_exclusions(apply_exclusions(client, out), out)
    assert client.excluded_product_ids == []
    assert updated.excluded_product_ids == ["p01"]


def test_next_recommendation_changes_after_a_negative_return(clients, catalog):
    """Etape 5 de la demo : Aicha est irritee par p01, sa reco suivante change et explique pourquoi."""
    aicha = next(c for c in clients if c.id == "aicha")
    before = recommend(aicha, catalog, k=3)
    irritating = before[0].product_id        # le soin que la cliente a achete en tete de liste

    new = FeedbackItem(irritating, 1, True)
    updated = apply_exclusions(aicha, exclusions_from_feedback(new, [], by_id(catalog), client=aicha))
    after = recommend_full(updated, catalog, k=3)

    assert [r.product_id for r in after.recommendations] != [r.product_id for r in before]
    assert irritating not in [r.product_id for r in after.recommendations]
    assert len(after.recommendations) == 3
    reason = next(e.reason for e in after.exclusions if e.product_id == irritating)
    assert "retour" in reason
    assert aicha.excluded_product_ids == []     # le jumeau d'origine n'a pas ete modifie
