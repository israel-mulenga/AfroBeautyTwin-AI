"""Identifiants des articles : p01, p02, … Fonction pure, sans base de données."""
import re
from collections.abc import Iterable

_NUMBERED = re.compile(r"p(\d+)")


def next_product_id(existing: Iterable[str]) -> str:
    """Le numéro qui suit le plus grand : p01…p40 donne p41. Les identifiants d'une autre forme sont ignorés."""
    numbers = [int(match.group(1)) for identifier in existing if (match := _NUMBERED.fullmatch(identifier))]
    return f"p{max(numbers, default=0) + 1:02d}"
