from app.services.suppliers import SUPPLIERS, supplier_for


def test_african_makers_get_african_suppliers_and_others_do_not(catalog):
    african = {s[0] for s in SUPPLIERS if s[3]}
    assert african and len(african) < len(SUPPLIERS)
    for p in catalog:
        assert (supplier_for(p.id, p.african_maker) in african) == p.african_maker, p.id


def test_the_assignment_is_stable_and_spread(catalog):
    first = {p.id: supplier_for(p.id, p.african_maker) for p in catalog}
    assert first == {p.id: supplier_for(p.id, p.african_maker) for p in catalog}
    assert len(set(first.values())) == len(SUPPLIERS)      # chaque fournisseur livre au moins un produit


def test_suppliers_are_fictional_and_complete():
    assert len({s[0] for s in SUPPLIERS}) == len(SUPPLIERS)
    for _, name, country, _, lead in SUPPLIERS:
        assert name and country and 1 <= lead <= 30
