import json
from pathlib import Path

from app.reco.engine import is_eligible, recommend
from app.reco.models import ClientTwin, ProductTwin, Weights

CATALOG = Path(__file__).resolve().parent.parent / "data" / "catalog_sample.json"


def products():
    return [ProductTwin(**p) for p in json.loads(CATALOG.read_text())]


def aicha(**kw):
    base = dict(id="c1", hair_type="4B", porosity="haute", sensitive_skin=True,
                allergies=["parfum"], goals=["hydratation"], budget_max=20)
    base.update(kw)
    return ClientTwin(**base)


def test_out_of_stock_excluded():
    ids = [r.product_id for r in recommend(aicha(), products(), k=10)]
    assert "p03" not in ids


def test_allergen_excluded():
    p02 = next(p for p in products() if p.id == "p02")
    ok, why = is_eligible(aicha(), p02)
    assert not ok and "parfum" in why
    assert "p02" not in [r.product_id for r in recommend(aicha(), products(), k=10)]


def test_unknown_ingredients_flagged_not_favored():
    recs = {r.product_id: r for r in recommend(aicha(), products(), k=10)}
    assert "liste d'ingredients non verifiee" in recs["p04"].warnings
    assert recs["p04"].score < recs["p01"].score


def test_weights_change_order():
    # produit tres prouve mais peu compatible : il monte quand on pese les preuves
    proven = ProductTwin(id="px", name="Prouve", category="soin", price=10, stock=5,
                         hair_types=["1A"], porosities=["basse"], tags=[],
                         ingredients=["aqua"], evidence=3)
    catalog = products() + [proven]
    by_compat = [r.product_id for r in recommend(aicha(), catalog, Weights(1, 0, 0), k=10)]
    by_proof = [r.product_id for r in recommend(aicha(), catalog, Weights(0, 1, 0), k=10)]
    assert by_compat != by_proof
    assert by_proof[0] == "px"


def test_every_reco_has_reasons():
    for r in recommend(aicha(), products()):
        assert r.reasons
