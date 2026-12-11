"""Fiche d'article et identifiants (sans base de données)."""
import pytest
from pydantic import ValidationError

from app.services.product_ids import next_product_id
from app.shemas.product import ProductSheetRequest

VALID = dict(name="Beurre de karité", category="beurre", price=12.5, hair_types=["4A", "4B"], porosities=["haute"])


def sheet(**changes) -> ProductSheetRequest:
    return ProductSheetRequest(**{**VALID, **changes})


# --- identifiants -----------------------------------------------------------------------------

def test_next_id_follows_the_highest_number():
    assert next_product_id([f"p{n:02d}" for n in range(1, 41)]) == "p41"


def test_next_id_leaves_gaps_alone():
    assert next_product_id(["p01", "p07", "p03"]) == "p08"


def test_first_id():
    assert next_product_id([]) == "p01"


def test_other_shapes_are_ignored():
    assert next_product_id(["p02", "x9", "p", "p3b", "demo"]) == "p03"


def test_ids_keep_growing_past_99():
    assert next_product_id(["p99"]) == "p100"


# --- fiche valide -------------------------------------------------------------------------------

def test_minimal_sheet_has_safe_defaults():
    s = sheet()
    assert s.ingredients is None and s.evidence is None, "inconnu par défaut, jamais « sans risque »"
    assert s.stock is None and s.tags == [] and s.warnings == [] and s.african_maker is False


def test_texts_are_cleaned():
    s = sheet(name="  Crème  ", category=" soin ", tags=[" hydratation ", "hydratation", ""], warnings=["a", "a"])
    assert (s.name, s.category, s.tags, s.warnings) == ("Crème", "soin", ["hydratation"], ["a"])


def test_ingredients_are_normalised():
    assert sheet(ingredients=[" Aqua ", "GLYCERIN", "aqua", ""]).ingredients == ["aqua", "glycerin"]


def test_star_means_every_value():
    s = sheet(hair_types=["*", "4A"], porosities=["basse", "*"])
    assert s.hair_types == ["*"] and s.porosities == ["*"]


def test_duplicates_are_removed_from_hair_types():
    assert sheet(hair_types=["4A", "4A", "4B"]).hair_types == ["4A", "4B"]


# --- fiche refusée ------------------------------------------------------------------------------

def test_an_empty_ingredient_list_is_refused():
    """Une liste vide serait lue comme « aucun ingrédient », donc sûre : seule `null` dit « inconnue »."""
    with pytest.raises(ValidationError, match="null"):
        sheet(ingredients=[])
    with pytest.raises(ValidationError):
        sheet(ingredients=["  ", ""])


@pytest.mark.parametrize(
    "changes",
    [
        {"name": "   "},
        {"category": ""},
        {"price": 0},
        {"price": -3},
        {"stock": -1},
        {"evidence": 4},
        {"evidence": -1},
        {"hair_types": []},
        {"hair_types": ["5A"]},
        {"porosities": []},
        {"porosities": ["extrême"]},
    ],
)
def test_invalid_sheets_are_refused(changes):
    with pytest.raises(ValidationError):
        sheet(**changes)
