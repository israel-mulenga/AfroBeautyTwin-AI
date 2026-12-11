"""J1 : le catalogue et les profils sont complets, coherents et sans contenu medical."""
import json

from app.reco.data import DATA_DIR

HAIR = {"3A", "3B", "3C", "4A", "4B", "4C"}
POROSITY = {"basse", "moyenne", "haute"}
MEDICAL_WORDS = ("traitement", "soigne", "guerit", "guerison", "diagnostic", "dermatite", "eczema",
                 "psoriasis", "alopecie", "pellicule", "therapeut", "medical", "maladie", "infection",
                 "mycose", "chute")


def test_catalog_has_46_unique_products(catalog):
    ids = [p.id for p in catalog]
    assert len(ids) == 46
    assert len(set(ids)) == 46
    assert ids == [f"p{i:02d}" for i in range(1, 47)]


def test_every_hair_type_of_the_questionnaire_has_products(catalog):
    for hair in sorted(HAIR):
        targeted = [p for p in catalog if hair in p.hair_types]
        assert len(targeted) >= 5, hair   # un produit « * » ne compte pas : il convient a tout le monde


def test_first_five_products_match_the_documented_sample(catalog, sample):
    assert catalog[:5] == sample   # les exemples de DESIGN_TWINS.md restent valables


def test_product_fields_are_valid(catalog):
    for p in catalog:
        assert p.name and p.category
        assert p.price > 0 and p.stock >= 0
        assert p.evidence is None or p.evidence in (0, 1, 2, 3), p.id
        assert p.ingredients is None or (p.ingredients and all(i == i.lower() for i in p.ingredients)), p.id
        assert set(p.hair_types) <= HAIR | {"*"} and p.hair_types, p.id
        assert set(p.porosities) <= POROSITY | {"*"} and p.porosities, p.id


def test_catalog_covers_the_cases_the_engine_must_handle(catalog):
    assert sum(p.stock == 0 for p in catalog) >= 4
    assert sum(p.ingredients is None for p in catalog) >= 3          # inconnu a signaler
    assert sum(p.evidence is None for p in catalog) >= 3
    assert sum("parfum" in (p.ingredients or []) for p in catalog) >= 8
    assert sum(p.african_maker for p in catalog) >= 15
    assert {p.evidence for p in catalog} >= {0, 1, 2}


def test_no_medical_vocabulary(raw_catalog):
    for p in raw_catalog:
        text = " ".join([p["name"], p["category"], *p["tags"], *p["warnings"]]).lower()
        assert not any(w in text for w in MEDICAL_WORDS), p["id"]


def test_15_synthetic_clients_are_valid(clients):
    assert len(clients) == 15
    assert len({c.id for c in clients}) == 15
    for c in clients:
        assert c.hair_type in HAIR and c.porosity in POROSITY, c.id
        assert c.goals, c.id
        assert c.budget_max is None or c.budget_max > 0


def test_demo_clients_match_the_scenario(clients):
    aicha = next(c for c in clients if c.id == "aicha")
    assert (aicha.hair_type, aicha.porosity, aicha.sensitive_skin) == ("4B", "haute", True)
    assert aicha.allergies == ["parfum"] and aicha.prefers_african_makers


def test_popularity_file_is_synthetic_and_complete(catalog):
    data = json.loads((DATA_DIR / "popularity.json").read_text(encoding="utf-8"))
    assert "SYNTHETIQUES" in data["_note"]
    assert {k for k in data if not k.startswith("_")} == {p.id for p in catalog}
