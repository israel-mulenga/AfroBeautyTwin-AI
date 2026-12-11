"""Types d'exclusion du moteur (sans base de données)."""
from app.reco.engine import check_eligibility, is_eligible, recommend_full
from app.reco.models import ClientTwin, ProductTwin


def product(pid="x", ingredients=("aqua",), stock=5, **kw) -> ProductTwin:
    return ProductTwin(
        id=pid, name=f"Produit {pid}", category="soin", price=10, stock=stock,
        hair_types=["*"], porosities=["*"], tags=[], ingredients=list(ingredients) if ingredients is not None else None,
        evidence=1, **kw,
    )


def client(**kw) -> ClientTwin:
    return ClientTwin(id="c", hair_type="4B", porosity="haute", **kw)


# --- type d'exclusion -------------------------------------------------------

def test_out_of_stock_code():
    e = check_eligibility(client(), product(stock=0))
    assert e.code == "out_of_stock" and e.reason == "rupture de stock"


def test_avoid_product_code():
    e = check_eligibility(client(excluded_product_ids=["x"]), product("x"))
    assert e.code == "avoid_product"


def test_eligible_product_has_no_exclusion():
    assert check_eligibility(client(), product()) is None
    assert is_eligible(client(), product()) == (True, None)


def test_allergen_code_and_alias():
    e = check_eligibility(client(allergies=["parfum"]), product(ingredients=["aqua", "linalool"]))
    assert e.code == "allergen"
    assert e.reason == "contient parfum (linalool)"


def test_learned_ingredient_code():
    e = check_eligibility(client(disliked_ingredients=["butyrospermum parkii"]),
                          product(ingredients=["butyrospermum parkii"]))
    assert e.code == "avoid_ingredient"


def test_allergy_is_reported_before_learned_ingredient():
    """Régression : « aqua » (appris) passait avant « parfum » (allergie) par ordre alphabétique."""
    c = client(allergies=["parfum"], disliked_ingredients=["aqua"])
    e = check_eligibility(c, product(ingredients=["aqua", "parfum"]))
    assert e.code == "allergen"
    assert "parfum" in e.reason and "aqua" not in e.reason


def test_same_term_in_allergies_and_learned_is_an_allergen():
    c = client(allergies=["parfum"], disliked_ingredients=["parfum"])
    assert check_eligibility(c, product(ingredients=["parfum"])).code == "allergen"


def test_recommend_full_carries_codes():
    c = client(allergies=["parfum"])
    result = recommend_full(c, [product("a", ["parfum"]), product("b", stock=0), product("c")], k=3)
    assert {e.product_id: e.code for e in result.exclusions} == {"a": "allergen", "b": "out_of_stock"}
    assert [r.product_id for r in result.recommendations] == ["c"]
