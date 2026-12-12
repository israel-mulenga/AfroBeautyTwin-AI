"""Qui peut quoi : chaque route est fermée aux visiteuses, et une cliente n'accède qu'à ses données."""
import uuid

import pytest

PRODUCT = "p05"
SHEET = dict(
    name="Article de test", category="soin cheveux", price=9.5, stock=3, hair_types=["*"], porosities=["*"],
    tags=[], ingredients=["aqua"], evidence=1, african_maker=False, warnings=[],
)
FAKE = str(uuid.uuid4())


def calls(client_id: str, other_id: str):
    """(méthode, adresse, corps) des routes qui touchent aux données de `client_id`."""
    return [
        ("GET", f"/clients/{client_id}/recommendations", None),
        ("GET", f"/twins/client/{client_id}", None),
        ("PUT", f"/clients/{client_id}/profile", {"budget_max": 12}),
        ("GET", f"/orders?client_id={client_id}", None),
        ("POST", "/orders", {"client_id": client_id, "items": [{"product_id": PRODUCT, "qty": 1}]}),
        ("POST", "/feedback", {"client_id": client_id, "product_id": PRODUCT, "rating": 3, "irritation": False}),
        ("POST", "/simulate", {"client_id": client_id, "set_stock": {}}),
        ("GET", f"/events?twin=client&entity_id={client_id}", None),
    ]


SALON_ONLY = [
    ("GET", "/twins/commercial", None),
    ("GET", "/orders", None),
    ("GET", "/events", None),
    ("GET", "/salon/feedback", None),
    ("GET", "/salon/demand", None),
    ("POST", "/stock/restock", {"product_id": PRODUCT, "qty": 1}),
    ("POST", "/products", SHEET),
    ("PUT", f"/products/{PRODUCT}", SHEET),
    ("POST", "/clients", {"hair_type": "4B", "porosity": "haute"}),
]


@pytest.mark.parametrize("public", [("GET", "/health"), ("GET", "/products"), ("GET", f"/products/{PRODUCT}"), ("GET", "/ingredients")])
def test_the_catalogue_stays_public(anon, public):
    assert anon.request(*public).status_code == 200


def test_every_private_route_refuses_a_visitor(anon):
    for method, url, body in calls(FAKE, FAKE) + SALON_ONLY:
        r = anon.request(method, url, json=body)
        assert r.status_code == 401, f"{method} {url} -> {r.status_code}"
        assert r.json()["error"]["code"] == "unauthenticated"


def test_the_old_demo_list_is_gone(anon):
    assert anon.get("/demo/clients").status_code == 404


def test_the_public_example_shows_aicha_and_nothing_else(anon):
    r = anon.get("/demo/example")
    assert r.status_code == 200, r.text
    body = r.json()
    assert body["profile"]["display_name"] == "Aïcha" and body["profile"]["hair_type"] == "4B"
    assert len(body["ranking"]["recommendations"]) == 20 and body["ranking"]["excluded"]
    assert set(body) == {"profile", "ranking"}
    assert "@" not in r.text and "password" not in r.text      # ni e-mail, ni compte


def test_a_client_cannot_touch_another_clients_data(new_client):
    mine, my_id = new_client()
    _, other_id = new_client()
    for method, url, body in calls(other_id, my_id):
        r = mine.request(method, url, json=body)
        assert r.status_code == 403, f"{method} {url} -> {r.status_code} {r.text}"
        assert r.json()["error"]["code"] == "forbidden"


def test_a_client_reaches_her_own_data(new_client, api):
    mine, my_id = new_client()
    assert mine.get(f"/twins/client/{my_id}").status_code == 200
    assert mine.get(f"/clients/{my_id}/recommendations").status_code == 200
    assert mine.put(f"/clients/{my_id}/profile", json={"budget_max": 12}).status_code == 200
    assert mine.post("/simulate", json={"client_id": my_id, "set_stock": {}}).status_code == 200
    assert mine.get(f"/events?twin=client&entity_id={my_id}").status_code == 200
    api.post("/stock/restock", json={"product_id": PRODUCT, "qty": 5})
    order = mine.post("/orders", json={"client_id": my_id, "items": [{"product_id": PRODUCT, "qty": 1}]})
    assert order.status_code == 201, order.text
    assert [o["order_id"] for o in mine.get(f"/orders?client_id={my_id}").json()] == [order.json()["order_id"]]
    assert mine.post(f"/orders/{order.json()['order_id']}/cancel").status_code == 200


def test_a_client_cannot_cancel_someone_elses_order(new_client, api):
    owner, owner_id = new_client()
    intruder, _ = new_client()
    api.post("/stock/restock", json={"product_id": PRODUCT, "qty": 5})
    order_id = owner.post("/orders", json={"client_id": owner_id, "items": [{"product_id": PRODUCT, "qty": 1}]}).json()["order_id"]
    assert intruder.post(f"/orders/{order_id}/cancel").status_code == 403
    assert owner.post(f"/orders/{order_id}/cancel").status_code == 200


def test_a_client_cannot_use_the_salon_routes(new_client):
    mine, _ = new_client()
    for method, url, body in SALON_ONLY:
        r = mine.request(method, url, json=body)
        assert r.status_code == 403, f"{method} {url} -> {r.status_code}"


def test_the_salon_reads_everything(new_client, api):
    _, cid = new_client()
    for method, url, body in [("GET", f"/twins/client/{cid}", None), ("GET", "/twins/commercial", None),
                              ("GET", "/orders", None), ("GET", f"/clients/{cid}/recommendations", None)]:
        assert api.request(method, url, json=body).status_code == 200, url


def test_a_client_asking_for_an_unknown_id_gets_403_not_404(new_client, anon):
    # Une cliente ne peut pas sonder les identifiants : un identifiant inconnu donne 403 comme un identifiant étranger
    ghost, ghost_id = new_client()
    assert ghost.get(f"/twins/client/{uuid.uuid4()}").status_code == 403
    assert anon.get(f"/twins/client/{ghost_id}").status_code == 401
