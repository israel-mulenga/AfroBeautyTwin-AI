"""Scénarios de bout en bout de l'API, sur une vraie base PostgreSQL (voir conftest.py)."""
import pytest

AICHA = dict(
    display_name="Aicha (test)", hair_type="4B", porosity="haute", sensitive_skin=True,
    goals=["hydratation"], budget_max=20, prefers_african_makers=True, allergies=["parfum"],
)
CODES = {"out_of_stock", "allergen", "avoid_ingredient", "avoid_product"}


@pytest.fixture
def cid(api):
    """Une cliente neuve, avec le profil d'Aïcha : chaque test part d'un état propre."""
    r = api.post("/clients", json=AICHA)
    assert r.status_code == 201, r.text
    return r.json()["client_id"]


def recs(api, cid, k=20):
    r = api.get(f"/clients/{cid}/recommendations", params={"k": k})
    assert r.status_code == 200, r.text
    return r.json()


def stock(api, product_id):
    return next(p["stock"] for p in api.get("/products").json() if p["id"] == product_id)


# --- catalogue et recommandations -----------------------------------------------------------

def test_catalog_is_the_40_product_catalog(api):
    assert api.get("/health").json() == {"status": "ok"}
    assert len(api.get("/products").json()) >= 40


def test_recommendations_are_explained_and_exclusions_typed(api, cid):
    body = recs(api, cid, k=3)
    assert len(body["recommendations"]) == 3
    for r in body["recommendations"]:
        assert 1 <= len(r["reasons"]) <= 3
        assert isinstance(r["tied"], bool)
    # Les scores identiques sont signalés, et départagés par preuve puis prix le plus bas
    first, second = body["recommendations"][:2]
    if first["score"] == second["score"]:
        assert first["tied"] and second["tied"]
    kept = {r["product_id"] for r in body["recommendations"]}
    excluded = {e["product_id"]: e for e in body["excluded"]}
    assert kept.isdisjoint(excluded)
    assert all(e["code"] in CODES for e in excluded.values())
    assert excluded["p02"]["code"] == "allergen" and "parfum" in excluded["p02"]["reason"]
    assert excluded["p03"]["code"] == "out_of_stock"


def test_fragrance_aliases_are_reported_as_allergens(api, cid):
    """p17 contient du linalool : couvert par l'allergie au « parfum »."""
    excluded = {e["product_id"]: e for e in recs(api, cid)["excluded"]}
    assert excluded["p17"]["code"] == "allergen"
    assert "linalool" in excluded["p17"]["reason"]


# --- commandes ----------------------------------------------------------------------------------

def test_order_decrements_stock_and_cancel_restores_it(api, cid):
    before = stock(api, "p01")
    r = api.post("/orders", json={"client_id": cid, "items": [{"product_id": "p01", "qty": 1}]})
    assert r.status_code == 201 and r.json()["status"] == "paid"
    assert stock(api, "p01") == before - 1

    order_id = r.json()["order_id"]
    assert api.post(f"/orders/{order_id}/cancel").status_code == 200
    assert stock(api, "p01") == before

    again = api.post(f"/orders/{order_id}/cancel")
    assert again.status_code == 409 and again.json()["error"]["code"] == "order_not_cancellable"


def test_order_above_stock_is_refused_and_changes_nothing(api, cid):
    assert stock(api, "p03") == 0
    r = api.post("/orders", json={"client_id": cid, "items": [{"product_id": "p03", "qty": 1}]})
    assert r.status_code == 409 and r.json()["error"]["code"] == "stock_insufficient"
    assert stock(api, "p03") == 0


# --- boucle de rétroaction : le scénario de la démo ---------------------------------------------

def buy(api, cid, product_id):
    """Un avis suppose un achat. On réapprovisionne d'une unité d'abord : les tests ne vident pas le stock."""
    assert api.post("/stock/restock", json={"product_id": product_id, "qty": 1}).status_code == 200
    r = api.post("/orders", json={"client_id": cid, "items": [{"product_id": product_id, "qty": 1}]})
    assert r.status_code == 201, r.text
    return r.json()["order_id"]


def irritate(api, cid, product_id, rating=1):
    buy(api, cid, product_id)
    r = api.post("/feedback", json={"client_id": cid, "product_id": product_id, "rating": rating, "irritation": True})
    assert r.status_code == 201, r.text
    return r.json()


def test_one_irritation_excludes_only_the_product(api, cid):
    """Scénario de la démo : la crème karité irrite Aïcha, le lait de mangue reste proposé."""
    assert {"p01", "p05"} <= {r["product_id"] for r in recs(api, cid)["recommendations"]}

    body = irritate(api, cid, "p01")
    # Règle de Jiresse : un seul retour ne désigne jamais un ingrédient
    assert [(e["kind"], e["value"]) for e in body["new_exclusions"]] == [("avoid_product", "p01")]
    assert body["twin_version"] == 2

    after = recs(api, cid)
    kept = {r["product_id"] for r in after["recommendations"]}
    excluded = {e["product_id"]: e for e in after["excluded"]}
    assert "p01" not in kept and excluded["p01"]["code"] == "avoid_product"
    assert "p05" in kept, "le lait de mangue doit rester proposé"
    assert not [e for e in excluded.values() if e["code"] == "avoid_ingredient"]


def test_an_ingredient_is_excluded_after_two_irritating_products_share_it(api, cid):
    products = api.get("/products").json()
    with_shea = [p for p in products if "butyrospermum parkii" in (p["ingredients"] or []) and p["stock"] > 0]
    other = next(p for p in with_shea if p["id"] != "p01")
    known = [p for p in products if p["ingredients"] is not None]
    assert sum("butyrospermum parkii" in p["ingredients"] for p in known) / len(known) <= 0.35, "prémisse : pas trop répandu"

    assert irritate(api, cid, "p01")["new_exclusions"] == [{"kind": "avoid_product", "value": "p01"}]
    second = irritate(api, cid, other["id"])
    new = {(e["kind"], e["value"]) for e in second["new_exclusions"]}
    assert new == {("avoid_product", other["id"]), ("avoid_ingredient", "butyrospermum parkii")}

    excluded = {e["product_id"]: e for e in recs(api, cid)["excluded"]}
    for p in with_shea:
        assert p["id"] in excluded, f"{p['id']} contient du karité et doit être écarté"
        # un produit qui contient aussi du parfum est écarté comme allergène : l'allergie passe avant
        expected = {"allergen"} if "parfum" in p["ingredients"] else {"avoid_product", "avoid_ingredient"}
        assert excluded[p["id"]]["code"] in expected


def test_universal_ingredients_are_never_blamed(api, cid):
    """p01 et p05 partagent l'eau : deux irritations ne doivent pas exclure `aqua` ni la moitié du catalogue."""
    by_id = {p["id"]: p for p in api.get("/products").json()}
    assert set(by_id["p01"]["ingredients"]) & set(by_id["p05"]["ingredients"]) <= {"aqua", "glycerin"}

    irritate(api, cid, "p01")
    second = irritate(api, cid, "p05")
    assert [e["kind"] for e in second["new_exclusions"]] == ["avoid_product"]
    kinds = {x["kind"] for x in api.get(f"/twins/client/{cid}").json()["twin"]["exclusions"]}
    assert "avoid_ingredient" not in kinds
    assert len(recs(api, cid, k=20)["recommendations"]) == 20, "le catalogue reste largement proposé"


def test_repeating_an_irritation_changes_nothing(api, cid):
    assert irritate(api, cid, "p01")["twin_version"] == 2
    again = irritate(api, cid, "p01")
    assert again["new_exclusions"] == [] and again["twin_version"] == 2


def test_irritation_is_recorded_in_the_twin_history(api, cid):
    irritate(api, cid, "p01")
    twin = api.get(f"/twins/client/{cid}").json()
    assert [v["version"] for v in twin["versions"]] == [1, 2]
    assert "feedback_submitted" in {e["type"] for e in twin["recent_events"]}
    assert {x["kind"] for x in twin["twin"]["exclusions"]} >= {"allergy", "avoid_product"}


def test_feedback_without_irritation_creates_no_exclusion(api, cid):
    buy(api, cid, "p01")
    r = api.post("/feedback", json={"client_id": cid, "product_id": "p01", "rating": 2, "irritation": False})
    assert r.status_code == 201 and r.json()["new_exclusions"] == []
    assert "p01" in {x["product_id"] for x in recs(api, cid)["recommendations"]}


# --- un avis suppose un achat ---------------------------------------------------------------------

def test_feedback_needs_a_purchase(api, cid):
    r = api.post("/feedback", json={"client_id": cid, "product_id": "p01", "rating": 1, "irritation": True})
    assert r.status_code == 422 and r.json()["error"]["code"] == "purchase_required"
    assert "avoid_product" not in {x["kind"] for x in api.get(f"/twins/client/{cid}").json()["twin"]["exclusions"]}


def test_feedback_is_accepted_after_the_purchase_and_ties_to_the_order(api, cid):
    order_id = buy(api, cid, "p01")
    r = api.post("/feedback", json={"client_id": cid, "product_id": "p01", "order_id": order_id, "rating": 4})
    assert r.status_code == 201, r.text


def test_feedback_on_another_clients_order_is_refused(api, cid):
    other = api.post("/clients", json={**AICHA, "display_name": "Autre (test)"}).json()["client_id"]
    order_id = buy(api, other, "p01")
    r = api.post("/feedback", json={"client_id": cid, "product_id": "p01", "order_id": order_id, "rating": 1})
    assert r.status_code == 422 and r.json()["error"]["code"] == "order_mismatch"


def test_feedback_on_a_product_missing_from_the_order_is_refused(api, cid):
    order_id = buy(api, cid, "p01")
    r = api.post("/feedback", json={"client_id": cid, "product_id": "p05", "order_id": order_id, "rating": 1})
    assert r.status_code == 422 and r.json()["error"]["code"] == "order_mismatch"


def test_a_cancelled_order_is_not_a_purchase(api, cid):
    order_id = buy(api, cid, "p01")
    assert api.post(f"/orders/{order_id}/cancel").status_code == 200
    r = api.post("/feedback", json={"client_id": cid, "product_id": "p01", "rating": 1})
    assert r.status_code == 422 and r.json()["error"]["code"] == "purchase_required"


# --- erreurs claires, jamais de message interne -------------------------------------------------------

def test_an_unknown_ingredient_is_a_422_not_a_400(api):
    r = api.post("/clients", json={**AICHA, "allergies": ["ingredient-inconnu"]})
    assert r.status_code == 422 and r.json()["error"]["code"] == "validation_error"
    assert "ingredient-inconnu" in r.json()["error"]["message"]


def test_updating_an_unknown_client_is_a_404(api):
    r = api.put("/clients/00000000-0000-4000-8000-0000000000fe/profile", json={"budget_max": 15})
    assert r.status_code == 404 and r.json()["error"]["code"] == "not_found"


def test_updating_with_an_unknown_ingredient_is_a_422(api, cid):
    r = api.put(f"/clients/{cid}/profile", json={"allergies": ["ingredient-inconnu"]})
    assert r.status_code == 422 and r.json()["error"]["code"] == "validation_error"


def test_an_unexpected_failure_reveals_nothing(api, monkeypatch):
    """Une panne imprévue (ici, la base qui refuse) ne doit montrer ni requête SQL ni détail technique."""
    from fastapi.testclient import TestClient

    from app.main import app
    from app.services import clients

    async def broken(*_args, **_kwargs):
        raise RuntimeError("INSERT INTO clients ... mot de passe secret")

    monkeypatch.setattr(clients, "apply", broken)
    r = TestClient(app, raise_server_exceptions=False).post(
        "/clients", json=AICHA, headers={"Authorization": f"Bearer {api.token}"}
    )
    assert r.status_code == 500 and r.json()["error"]["code"] == "internal_error"
    assert "INSERT" not in r.text and "secret" not in r.text


# --- simulation ----------------------------------------------------------------------------------

def test_simulation_changes_the_ranking_without_writing_anything(api, cid):
    def last_event_id():
        events = api.get("/events", params={"limit": 1}).json()
        return events[0]["id"] if events else 0

    events_before, stock_before = last_event_id(), stock(api, "p01")
    r = api.post("/simulate", json={"client_id": cid, "set_stock": {"p01": 0}, "k": 20})
    assert r.status_code == 200, r.text
    body = r.json()
    assert "p01" in {x["product_id"] for x in body["before"]["recommendations"]}
    assert "p01" not in {x["product_id"] for x in body["after"]["recommendations"]}
    assert {e["product_id"]: e["code"] for e in body["after"]["excluded"]}["p01"] == "out_of_stock"
    assert any("p01" in c for c in body["changes"])

    assert last_event_id() == events_before, "une simulation ne doit écrire aucun événement"
    assert stock(api, "p01") == stock_before, "une simulation ne doit pas modifier le stock réel"


# --- articles du salon ----------------------------------------------------------------------------

SHEET = dict(
    name="Beurre test", category="beurre", price=9.5, stock=12, hair_types=["4A", "4B"], porosities=["haute"],
    tags=["hydratation"], ingredients=["aqua", "cera alba"], evidence=2, african_maker=True, warnings=[],
)


def test_a_new_article_is_put_on_the_shelf(api):
    before = len(api.get("/products").json())
    r = api.post("/products", json=SHEET)
    assert r.status_code == 201, r.text
    product = r.json()
    assert product["id"].startswith("p") and product["stock"] == 12
    assert {k: product[k] for k in SHEET if k != "stock"} == {k: v for k, v in SHEET.items() if k != "stock"}
    assert len(api.get("/products").json()) == before + 1
    assert api.get(f"/products/{product['id']}").json() == product

    events = api.get("/events", params={"twin": "product", "entity_id": product["id"]}).json()
    assert [e["type"] for e in events] == ["product_upserted"]
    stock_row = next(i for i in api.get("/twins/commercial").json()["inventory"] if i["product_id"] == product["id"])
    assert stock_row["quantity"] == 12


def test_two_new_articles_get_two_different_numbers(api):
    first = api.post("/products", json=SHEET).json()["id"]
    second = api.post("/products", json=SHEET).json()["id"]
    assert first != second and int(second[1:]) == int(first[1:]) + 1


def test_a_new_article_without_a_list_stays_unknown(api):
    """Pas de liste d'ingrédients : « inconnue », jamais « vide »."""
    product = api.post("/products", json={**SHEET, "ingredients": None, "evidence": None}).json()
    assert product["ingredients"] is None and product["evidence"] is None


def test_the_engine_sees_a_new_article(api, cid):
    api.post("/products", json={**SHEET, "hair_types": ["*"], "porosities": ["*"], "ingredients": ["cera alba"]})
    catalog = len(api.get("/products").json())
    assert catalog > 40
    assert recs(api, cid)["compared"] == catalog, "le moteur compare aussi l'article ajouté"


def test_an_article_can_be_edited_and_its_stock_is_kept(api):
    product = api.post("/products", json=SHEET).json()
    sheet = {k: v for k, v in SHEET.items() if k != "stock"}
    r = api.put(f"/products/{product['id']}", json={**sheet, "name": "Beurre renommé", "price": 11})
    assert r.status_code == 200, r.text
    assert r.json()["name"] == "Beurre renommé" and r.json()["price"] == 11
    assert r.json()["stock"] == 12, "sans `stock`, le stock ne change pas"
    assert stock(api, product["id"]) == 12


def test_editing_the_stock_is_recorded_as_a_stock_adjustment(api):
    product = api.post("/products", json=SHEET).json()
    r = api.put(f"/products/{product['id']}", json={**SHEET, "stock": 30})
    assert r.json()["stock"] == 30 and stock(api, product["id"]) == 30
    events = api.get("/events", params={"twin": "commercial", "limit": 5}).json()
    assert any(e["type"] == "stock_adjusted" and e["payload"]["product_id"] == product["id"] for e in events)

    same = api.put(f"/products/{product['id']}", json={**SHEET, "stock": 30})
    assert same.status_code == 200
    adjustments = [e for e in api.get("/events", params={"twin": "commercial", "limit": 5}).json()
                   if e["type"] == "stock_adjusted" and e["payload"]["product_id"] == product["id"]]
    assert len(adjustments) == 1, "un stock inchangé ne crée pas d'événement"


def test_editing_keeps_the_supplier_and_the_unknown_list(api):
    product = api.post("/products", json={**SHEET, "ingredients": None}).json()
    r = api.put(f"/products/{product['id']}", json={**SHEET, "ingredients": None, "price": 10})
    assert r.json()["ingredients"] is None


def test_an_unknown_article_cannot_be_edited(api):
    r = api.put("/products/p9999", json=SHEET)
    assert r.status_code == 404 and r.json()["error"]["code"] == "not_found"


@pytest.mark.parametrize(
    "changes",
    [{"ingredients": []}, {"evidence": 4}, {"price": 0}, {"name": " "}, {"hair_types": ["5A"]}, {"stock": -2}],
)
def test_an_invalid_sheet_is_refused_and_creates_nothing(api, changes):
    before = len(api.get("/products").json())
    r = api.post("/products", json={**SHEET, **changes})
    assert r.status_code == 422 and r.json()["error"]["code"] == "validation_error"
    assert len(api.get("/products").json()) == before


def test_the_routes_are_announced_for_the_frontend(api):
    """Le front lit /openapi.json pour savoir si la fiche d'article peut être enregistrée."""
    paths = api.get("/openapi.json").json()["paths"]
    assert "post" in paths["/products"] and "put" in paths["/products/{product_id}"]


# --- erreurs ---------------------------------------------------------------------------------------

def test_weights_must_sum_to_one(api, cid):
    r = api.get(f"/clients/{cid}/recommendations", params={"w1": 0.5, "w2": 0.5, "w3": 0.5})
    assert r.status_code == 422 and r.json()["error"]["code"] == "validation_error"


def test_unknown_client_is_a_404_with_the_error_format(api):
    r = api.get("/clients/00000000-0000-4000-8000-0000000000ff/recommendations")
    assert r.status_code == 404 and r.json()["error"]["code"] == "not_found"
