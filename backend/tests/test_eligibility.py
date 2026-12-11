"""J2 : un produit en rupture, a eviter ou contenant un allergene n'est JAMAIS propose."""
from app.reco.engine import is_eligible, recommend, recommend_full

from .conftest import make_client, make_product

FRAGRANCE_TERMS = ("parfum", "fragrance", "aroma", "linalool", "limonene", "geraniol", "citronellol")


def expected_excluded(client, product) -> bool:
    """Reference ecrite autrement que le moteur (chaine de caracteres, pas de boucle sur les ensembles)."""
    if product.stock <= 0 or product.id in client.excluded_product_ids:
        return True
    blob = " | ".join(product.ingredients or []).lower()
    for item in client.allergies + client.disliked_ingredients:
        terms = FRAGRANCE_TERMS if item.lower() == "parfum" else (item.lower(),)
        if any(t in blob for t in terms):
            return True
    return False


def test_all_client_product_pairs_match_the_reference(clients, catalog):
    excluded_pairs = 0
    for c in clients:
        for p in catalog:
            ok, why = is_eligible(c, p)
            assert ok == (not expected_excluded(c, p)), (c.id, p.id)
            assert (why is not None) == (not ok)
            excluded_pairs += not ok
    assert excluded_pairs > 100   # le test n'est pas vide : beaucoup de cas d'exclusion reels


def test_recommendations_never_contain_an_excluded_product(clients, catalog):
    for c in clients:
        for r in recommend(c, catalog, k=len(catalog)):
            p = next(x for x in catalog if x.id == r.product_id)
            assert not expected_excluded(c, p), (c.id, p.id)


def test_every_exclusion_is_reported_with_a_reason(clients, catalog):
    for c in clients:
        res = recommend_full(c, catalog, k=len(catalog))
        assert len(res.recommendations) + len(res.exclusions) == len(catalog)
        assert all(e.reason for e in res.exclusions)


def test_fragrance_allergy_also_covers_declared_fragrance_compounds(clients, catalog):
    aicha = next(c for c in clients if c.id == "aicha")
    p21 = next(p for p in catalog if p.id == "p21")        # linalool + geraniol, sans le mot « parfum »
    ok, why = is_eligible(aicha, p21)
    assert not ok and "parfum" in why and ("linalool" in why or "geraniol" in why)


def test_case_and_accent_insensitive():
    client = make_client(allergies=["  PARFUM "])
    assert not is_eligible(client, make_product(ingredients=["aqua", "Parfum"]))[0]
    accented = make_client(allergies=["Éthanol"])
    assert not is_eligible(accented, make_product(ingredients=["ethanol"]))[0]


def test_alcohol_denat_does_not_exclude_fatty_alcohols():
    client = make_client(allergies=["alcohol denat."])
    assert not is_eligible(client, make_product(ingredients=["aqua", "alcohol denat."]))[0]
    assert is_eligible(client, make_product(ingredients=["aqua", "cetyl alcohol"]))[0]


def test_product_avoided_after_feedback_is_excluded_with_reason(catalog):
    client = make_client(id="x", excluded_product_ids=["p01"])
    p01 = next(p for p in catalog if p.id == "p01")
    ok, why = is_eligible(client, p01)
    assert not ok and "retour" in why


def test_out_of_stock_is_excluded():
    assert is_eligible(make_client(), make_product(stock=0)) == (False, "rupture de stock")
