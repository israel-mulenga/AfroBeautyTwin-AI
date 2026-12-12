"""Fournisseurs fictifs de la démonstration, et leur affectation aux produits du catalogue."""

# (id, nom, pays, africain, délai de livraison en jours) : noms et pays inventés pour la démonstration
SUPPLIERS = [
    (1, "Coopérative du Karité de Katanga", "RDC", True, 5),
    (2, "Atelier du Baobab d'Abidjan", "Côte d'Ivoire", True, 8),
    (3, "Maison du Beurre d'Accra", "Ghana", True, 12),
    (4, "Laboratoire des Boucles de Paris", "France", False, 14),
    (5, "Distribution Capillaire de Bruxelles", "Belgique", False, 7),
]
_AFRICAN = [s[0] for s in SUPPLIERS if s[3]]
_OTHER = [s[0] for s in SUPPLIERS if not s[3]]


def supplier_for(product_id: str, african_maker: bool) -> int:
    """Fournisseur d'un produit : un fabricant africain est livré par un fournisseur africain.

    Répartition stable (même résultat à chaque lancement) à partir du numéro du produit.
    """
    number = int("".join(ch for ch in product_id if ch.isdigit()) or 0)
    pool = _AFRICAN if african_maker else _OTHER
    return pool[number % len(pool)]
