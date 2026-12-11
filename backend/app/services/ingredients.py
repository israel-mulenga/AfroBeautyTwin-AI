from app.shemas.product import IngredientResponse


INGREDIENTS = (
    IngredientResponse(id="karite", label="Karité", terms=["butyrospermum parkii"]),
    IngredientResponse(id="eau", label="Eau", terms=["aqua", "water"]),
    IngredientResponse(id="glycerine", label="Glycérine", terms=["glycerin", "glycerol"]),
    IngredientResponse(id="parfum", label="Parfum", terms=["parfum", "fragrance", "aroma"]),
    IngredientResponse(id="ricin", label="Ricin", terms=["ricinus communis"]),
    IngredientResponse(id="mangue", label="Mangue", terms=["mangifera indica"]),
    IngredientResponse(id="carbomer", label="Carbomer", terms=["carbomer"]),
)
_BY_ID = {ingredient.id: ingredient for ingredient in INGREDIENTS}
_KNOWN_TERMS = {
    term.lower(): ingredient.terms[0]
    for ingredient in INGREDIENTS
    for term in ingredient.terms
}


def expand_ingredient_ids(values: list[str]) -> list[str]:
    """Convertit les identifiants UI en termes INCI, tout en acceptant les termes connus."""
    expanded: set[str] = set()
    for value in values:
        normalized = value.strip().lower()
        ingredient = _BY_ID.get(normalized)
        if ingredient is not None:
            expanded.update(ingredient.terms)
        elif normalized in _KNOWN_TERMS:
            expanded.add(_KNOWN_TERMS[normalized])
        else:
            raise ValueError(f"Ingrédient inconnu : {value}")
    return sorted(expanded)


def ingredient_ids_from_terms(values: list[str]) -> list[str]:
    normalized_terms = {value.strip().lower() for value in values}
    return sorted(
        ingredient.id
        for ingredient in INGREDIENTS
        if normalized_terms.intersection(term.lower() for term in ingredient.terms)
    )