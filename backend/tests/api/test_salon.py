"""Espace salon : logistique des commandes, fournisseurs, demande des clientes et retours."""
PRODUCT = "p33"


def buy(api, who, client_id, product_id=PRODUCT):
    api.post("/stock/restock", json={"product_id": product_id, "qty": 2})
    r = who.post("/orders", json={"client_id": client_id, "items": [{"product_id": product_id, "qty": 1}]})
    assert r.status_code == 201, r.text
    return r.json()["order_id"]


def status_of(api, client_id, order_id):
    orders = api.get(f"/orders?client_id={client_id}").json()
    return next(o["status"] for o in orders if o["order_id"] == order_id)


# --- logistique -----------------------------------------------------------------------------------

def test_the_salon_prepares_then_delivers_and_the_client_sees_it(api, new_client):
    mine, cid = new_client()
    order_id = buy(api, mine, cid)
    assert status_of(mine, cid, order_id) == "paid"

    r = api.post(f"/orders/{order_id}/status", json={"status": "prepared"})
    assert r.status_code == 200 and r.json()["status"] == "prepared"
    assert status_of(mine, cid, order_id) == "prepared"
    assert api.post(f"/orders/{order_id}/status", json={"status": "delivered"}).json()["status"] == "delivered"
    assert status_of(mine, cid, order_id) == "delivered"

    kinds = [e["type"] for e in api.get("/events", params={"twin": "commercial", "limit": 20}).json()]
    assert kinds.count("order_status_changed") >= 2


def test_steps_cannot_be_skipped_or_repeated(api, new_client):
    mine, cid = new_client()
    order_id = buy(api, mine, cid)
    skip = api.post(f"/orders/{order_id}/status", json={"status": "delivered"})
    assert skip.status_code == 409 and skip.json()["error"]["code"] == "invalid_transition"
    api.post(f"/orders/{order_id}/status", json={"status": "prepared"})
    again = api.post(f"/orders/{order_id}/status", json={"status": "prepared"})
    assert again.status_code == 409
    assert status_of(mine, cid, order_id) == "prepared"


def test_a_delivered_or_cancelled_order_cannot_move_again(api, new_client):
    mine, cid = new_client()
    delivered = buy(api, mine, cid)
    for step in ("prepared", "delivered"):
        api.post(f"/orders/{delivered}/status", json={"status": step})
    assert mine.post(f"/orders/{delivered}/cancel").status_code == 409
    cancelled = buy(api, mine, cid)
    mine.post(f"/orders/{cancelled}/cancel")
    assert api.post(f"/orders/{cancelled}/status", json={"status": "prepared"}).status_code == 409


def test_only_the_salon_moves_an_order_and_bad_requests_are_refused(api, new_client):
    mine, cid = new_client()
    order_id = buy(api, mine, cid)
    assert mine.post(f"/orders/{order_id}/status", json={"status": "prepared"}).status_code == 403
    assert api.post(f"/orders/{order_id}/status", json={"status": "cancelled"}).status_code == 422
    assert api.post(f"/orders/{order_id}/status", json={}).status_code == 422
    assert api.post("/orders/00000000-0000-4000-8000-0000000000aa/status", json={"status": "prepared"}).status_code == 404


# --- fournisseurs -----------------------------------------------------------------------------------

def test_every_product_has_a_supplier_and_african_makers_have_african_ones(anon):
    products = anon.get("/products").json()
    seeded = [p for p in products if p["id"] <= "p46"]
    assert all(p["supplier"] for p in seeded)
    assert all(p["supplier"]["is_african"] == p["african_maker"] for p in seeded)


def test_the_salon_lists_its_suppliers(api, new_client):
    suppliers = api.get("/suppliers").json()
    assert len(suppliers) >= 5 and {"id", "name", "country", "is_african", "lead_time_days"} <= set(suppliers[0])
    assert any(s["is_african"] for s in suppliers) and any(not s["is_african"] for s in suppliers)
    mine, _ = new_client()
    assert mine.get("/suppliers").status_code == 403


def test_restock_records_the_supplier_and_refuses_an_unknown_one(api):
    unknown = api.post("/stock/restock", json={"product_id": PRODUCT, "qty": 1, "supplier_id": 999})
    assert unknown.status_code == 404 and unknown.json()["error"]["code"] == "not_found"
    assert api.post("/stock/restock", json={"product_id": "p999", "qty": 1}).status_code == 404

    api.post("/stock/restock", json={"product_id": PRODUCT, "qty": 1, "supplier_id": 4})
    last = next(e for e in api.get("/events", params={"twin": "commercial"}).json() if e["type"] == "restock")
    assert last["payload"]["supplier_id"] == 4
    api.post("/stock/restock", json={"product_id": PRODUCT, "qty": 1})        # sans fournisseur : celui du produit
    last = next(e for e in api.get("/events", params={"twin": "commercial"}).json() if e["type"] == "restock")
    assert last["payload"]["supplier_id"] is not None


def test_the_commercial_twin_shows_suppliers_and_the_african_share(api, new_client):
    mine, cid = new_client()
    buy(api, mine, cid, "p01")                 # fabricant africain
    twin = api.get("/twins/commercial").json()
    line = next(l for l in twin["inventory"] if l["product_id"] == "p01")
    assert line["supplier_name"] and line["supplier_is_african"] is True and line["lead_time_days"] > 0
    assert 0 < twin["african_share_7d"] <= 1


# --- demande ----------------------------------------------------------------------------------------

def test_the_demand_links_the_clients_twins_to_the_stock(api, new_client):
    new_client()
    demand = api.get("/salon/demand").json()
    assert demand["clients"] >= 3
    lines = demand["lines"]
    assert lines and sum(l["wanted_by"] for l in lines) <= 3 * demand["clients"]
    stock = {p["id"]: p["stock"] for p in api.get("/products").json()}
    for line in lines:
        assert line["stock"] == stock[line["product_id"]]
        assert line["wanted_by"] == 0 or line["stock"] > 0       # un produit épuisé n'est proposé à personne
    totals = [l["wanted_by"] + l["lost_to_stock_out"] for l in lines]
    assert totals == sorted(totals, reverse=True)


def test_the_demand_is_for_the_salon_only(anon, new_client):
    assert anon.get("/salon/demand").status_code == 401
    mine, _ = new_client()
    assert mine.get("/salon/demand").status_code == 403


# --- retours ----------------------------------------------------------------------------------------

def test_the_salon_sees_irritations_and_is_alerted_from_two(api, new_client):
    def line():
        return next(l for l in api.get("/twins/commercial").json()["inventory"] if l["product_id"] == PRODUCT)

    before = line()
    for _ in range(2):
        mine, cid = new_client()
        buy(api, mine, cid)
        r = mine.post("/feedback", json={"client_id": cid, "product_id": PRODUCT, "rating": 1, "irritation": True})
        assert r.status_code == 201, r.text
    after = line()
    assert after["feedback_count"] == before["feedback_count"] + 2
    assert after["irritation_count"] == before["irritation_count"] + 2
    assert after["irritation_alert"] is True
    assert 1 <= after["avg_rating"] <= 5
    assert api.get("/twins/commercial").json()["irritation_alert_threshold"] == 2


# --- liste des commandes ----------------------------------------------------------------------------

def test_orders_carry_the_client_and_product_names(api, new_client):
    mine, cid = new_client(display_name="Nadège (test)")
    order_id = buy(api, mine, cid)
    mine_orders = mine.get(f"/orders?client_id={cid}").json()
    order = next(o for o in mine_orders if o["order_id"] == order_id)
    assert order["client_name"] == "Nadège (test)"
    assert order["items"][0]["product_name"] and order["items"][0]["product_id"] == PRODUCT
    # Le salon voit toutes les commandes, chacune avec le nom de sa cliente
    everything = api.get("/orders").json()
    assert any(o["order_id"] == order_id and o["client_name"] == "Nadège (test)" for o in everything)
    assert len(everything) >= len(mine_orders)
    # Les réponses d'écriture portent les mêmes noms
    cancelled = mine.post(f"/orders/{order_id}/cancel").json()
    assert cancelled["client_name"] == "Nadège (test)" and cancelled["status"] == "cancelled"


# --- avis lus par le salon -------------------------------------------------------------------------

def test_the_salon_reads_every_feedback_with_its_comment(api, new_client):
    mine, cid = new_client(display_name="Léa (test)")
    buy(api, mine, cid, "p34")
    r = mine.post("/feedback", json={
        "client_id": cid, "product_id": "p34", "rating": 2, "irritation": True, "comment": "Ça pique un peu",
    })
    assert r.status_code == 201, r.text

    items = api.get("/salon/feedback").json()
    mine_item = next(i for i in items if i["client_name"] == "Léa (test)")
    assert mine_item["product_id"] == "p34" and mine_item["product_name"]
    assert mine_item["rating"] == 2 and mine_item["irritation"] is True and mine_item["comment"] == "Ça pique un peu"
    dates = [i["created_at"] for i in items]
    assert dates == sorted(dates, reverse=True)           # le plus récent d'abord


def test_feedback_is_closed_to_clients_and_visitors(anon, new_client):
    assert anon.get("/salon/feedback").status_code == 401
    mine, _ = new_client()
    assert mine.get("/salon/feedback").status_code == 403
