"""J4 : 2 a 3 raisons lisibles par recommandation, qui ne contredisent jamais les donnees ni le score."""
import re

from app.reco.engine import recommend


def check_reason_is_true(reason, client, product):
    """Chaque gabarit de raison correspond a un fait verifiable dans le profil et la fiche produit."""
    if m := re.fullmatch(r"adapte aux cheveux (\w+)", reason):
        assert m[1] == client.hair_type and ("*" in product.hair_types or client.hair_type in product.hair_types)
    elif m := re.fullmatch(r"convient a la porosite (\w+)", reason):
        assert m[1] == client.porosity and ("*" in product.porosities or client.porosity in product.porosities)
    elif m := re.fullmatch(r"repond a vos objectifs : (.+)", reason):
        for goal in m[1].split(", "):
            assert goal in client.goals and goal in product.tags
    elif reason == "sans parfum (peau sensible)":
        assert client.sensitive_skin and "sans-parfum" in product.tags
    elif m := re.fullmatch(r"niveau de preuve (\d)/3", reason):
        assert product.evidence == int(m[1]) and product.evidence > 0
    elif reason == "dans votre budget":
        assert client.budget_max is not None and product.price <= client.budget_max
    elif reason == "fabricant africain":
        assert client.prefers_african_makers and product.african_maker
    elif reason == "peu de criteres en commun avec votre profil":
        pass
    else:
        raise AssertionError(f"raison inconnue : {reason!r}")


def test_every_recommendation_has_2_or_3_readable_reasons(clients, catalog):
    checked = 0
    for c in clients:
        for r in recommend(c, catalog, k=3):
            assert 2 <= len(r.reasons) <= 3, (c.id, r.product_id, r.reasons)
            assert len(set(r.reasons)) == len(r.reasons)
            checked += 1
    assert checked == 45


def test_reasons_never_contradict_the_data(clients, catalog):
    by_id = {p.id: p for p in catalog}
    for c in clients:
        for r in recommend(c, catalog, k=len(catalog)):
            assert r.reasons and all(r.reasons)
            for reason in r.reasons:
                check_reason_is_true(reason, c, by_id[r.product_id])


def test_reasons_are_the_heaviest_contributions(clients, sample):
    """Pour Aicha, p01 : les cheveux (0.175), puis le budget (0.153, selon le prix), puis l'objectif (0.15)."""
    aicha = next(c for c in clients if c.id == "aicha")
    p01 = next(r for r in recommend(aicha, sample, k=5) if r.product_id == "p01")
    assert p01.reasons == ["adapte aux cheveux 4B", "dans votre budget", "repond a vos objectifs : hydratation"]
