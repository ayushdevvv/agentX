from __future__ import annotations

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from app.database import Base
from app import main


@pytest.fixture()
def client(monkeypatch):
    test_engine = create_engine(
        "sqlite://",
        connect_args={"check_same_thread": False},
        poolclass=StaticPool,
    )
    Base.metadata.create_all(bind=test_engine)
    TestSession = sessionmaker(bind=test_engine, autoflush=False, autocommit=False, expire_on_commit=False)
    monkeypatch.setattr(main, "SessionLocal", TestSession)

    def override_db():
        db = TestSession()
        try:
            yield db
        finally:
            db.close()

    main.fastapi_app.dependency_overrides[main.get_db] = override_db
    with TestClient(main.app) as test_client:
        yield test_client
    main.fastapi_app.dependency_overrides.clear()
    Base.metadata.drop_all(bind=test_engine)
    test_engine.dispose()


SAME_ORIGIN = {"Origin": "http://testserver"}


def create_account(client: TestClient, email: str = "owner@example.com"):
    response = client.post(
        "/api/auth/register",
        json={"display_name": "Store Owner", "email": email, "password": "StrongPassword123!"},
        headers=SAME_ORIGIN,
    )
    assert response.status_code == 201, response.text
    return response.json()["user"]


def create_product(client: TestClient):
    response = client.post(
        "/api/products",
        json={
            "sku": "WS-001",
            "name": "Vision Pro Workstation",
            "category": "Workstations",
            "description": "High-performance workstation",
            "unit_price": 84000,
            "unit_cost": 54000,
            "stock": 5,
            "tags": ["workstation", "design"],
        },
        headers=SAME_ORIGIN,
    )
    assert response.status_code == 201, response.text
    return response.json()


def test_registration_product_and_accepted_deal_reserve_stock(client):
    create_account(client)
    product = create_product(client)

    response = client.post(
        "/api/negotiations",
        json={
            "product_id": product["id"],
            "quantity": 2,
            "buyer_budget": 84000,
            "opening_offer": 84000,
            "buyer_message": "We accept the listed unit price for two units.",
        },
        headers=SAME_ORIGIN,
    )
    assert response.status_code == 201, response.text
    result = response.json()
    assert result["decision"]["action"] == "accept"
    assert result["negotiation"]["status"] == "closed_won"
    assert result["evidence"]["inventory_reservation"]["passed"] is True

    products = client.get("/api/products").json()
    assert products[0]["stock"] == 3


def test_workspace_isolation_and_session_revocation(client):
    create_account(client, "first@example.com")
    product = create_product(client)
    negotiation = client.post(
        "/api/negotiations",
        json={"product_id": product["id"], "quantity": 1, "buyer_budget": 84000, "opening_offer": 84000},
        headers=SAME_ORIGIN,
    )
    assert negotiation.status_code == 201
    negotiation_id = negotiation.json()["negotiation"]["id"]

    assert client.post("/api/auth/logout", headers=SAME_ORIGIN).status_code == 200
    assert client.get("/api/products").status_code == 401

    create_account(client, "second@example.com")
    assert client.get("/api/products").json() == []
    assert client.get(f"/api/negotiations/{negotiation_id}").status_code == 404
    assert client.patch(
        f"/api/products/{product['id']}",
        json={"stock": 999},
        headers=SAME_ORIGIN,
    ).status_code == 404


def test_cross_origin_mutations_are_rejected(client):
    create_account(client)
    response = client.post(
        "/api/products",
        json={
            "sku": "BAD-001",
            "name": "Blocked Product",
            "category": "Other",
            "unit_price": 100,
            "unit_cost": 50,
            "stock": 1,
        },
        headers={"Origin": "https://attacker.example"},
    )
    assert response.status_code == 403


def test_same_host_with_different_scheme_is_not_same_origin():
    from starlette.requests import Request

    request = Request({
        "type": "http",
        "asgi": {"version": "3.0"},
        "http_version": "1.1",
        "scheme": "https",
        "server": ("testserver", 443),
        "client": ("127.0.0.1", 50000),
        "method": "POST",
        "path": "/api/products",
        "raw_path": b"/api/products",
        "query_string": b"",
        "root_path": "",
        "headers": [(b"host", b"testserver"), (b"origin", b"http://testserver")],
    })
    assert main._origin_is_trusted(request) is False


def test_login_and_logout_revoke_existing_token(client):
    create_account(client)
    assert client.post("/api/auth/logout", headers=SAME_ORIGIN).status_code == 200
    login = client.post(
        "/api/auth/login",
        json={"email": "owner@example.com", "password": "StrongPassword123!"},
        headers=SAME_ORIGIN,
    )
    assert login.status_code == 200
    assert login.json()["authenticated"] is True
    assert client.get("/api/auth/me").json()["authenticated"] is True
    assert client.post("/api/auth/logout", headers=SAME_ORIGIN).status_code == 200
    assert client.get("/api/auth/me").json()["authenticated"] is False


def test_logout_revokes_bearer_token_sessions(client):
    create_account(client)
    token = client.cookies.get(main.settings.auth_cookie_name)
    assert token
    client.cookies.clear()

    response = client.post(
        "/api/auth/logout",
        headers={**SAME_ORIGIN, "Authorization": f"Bearer {token}"},
    )
    assert response.status_code == 200

    client.cookies.set(main.settings.auth_cookie_name, token)
    assert client.get("/api/products").status_code == 401


def test_registration_rate_limit_counts_successful_accounts(client, monkeypatch):
    monkeypatch.setattr(main, "hash_password", lambda password: "test-scrypt-hash")
    for index in range(main.settings.auth_login_attempts):
        response = client.post(
            "/api/auth/register",
            json={
                "display_name": f"Store Owner {index}",
                "email": f"owner{index}@example.com",
                "password": "StrongPassword123!",
            },
            headers=SAME_ORIGIN,
        )
        assert response.status_code == 201, response.text
    blocked = client.post(
        "/api/auth/register",
        json={"display_name": "Blocked Owner", "email": "blocked@example.com", "password": "StrongPassword123!"},
        headers=SAME_ORIGIN,
    )
    assert blocked.status_code == 429


def test_groq_workspace_hourly_budget_is_enforced(client, monkeypatch):
    monkeypatch.setattr(main.settings, "groq_api_key", "gsk-not-a-real-key")
    monkeypatch.setattr(main.settings, "groq_user_requests_per_hour", 1)
    create_account(client)
    product = create_product(client)

    from app.engine import safe_floor, validate_line, inspect_buyer_text
    from app.engine import make_evidence

    def controlled_workflow(state):
        offer = safe_floor(state["product"], state["policy"])
        validation = validate_line(state["product"], state["policy"], state["quantity"], offer)
        trust = inspect_buyer_text(state.get("buyer_message"))
        decision = {
            "action": "counteroffer",
            "unit_price": offer,
            "reason": "A policy-valid counteroffer is available.",
            "validation": validation,
            "simulations": [],
            "trust": trust,
        }
        return {
            "decision": decision,
            "response": "A policy-valid counteroffer is available.",
            "evidence": make_evidence(state["product"], state["policy"], state["quantity"], offer, trust, validation),
            "trace": [],
        }

    monkeypatch.setattr(main, "run_negotiation_workflow", controlled_workflow)
    payload = {
        "product_id": product["id"], "quantity": 1, "buyer_budget": 60000,
        "opening_offer": 50000, "buyer_message": "Can you improve your price?",
    }
    first = client.post("/api/negotiations", json=payload, headers=SAME_ORIGIN)
    assert first.status_code == 201, first.text
    second = client.post("/api/negotiations", json=payload, headers=SAME_ORIGIN)
    assert second.status_code == 429


def test_cors_headers_are_present_on_unhandled_500_responses():
    from fastapi import FastAPI
    from fastapi.middleware.cors import CORSMiddleware

    broken_api = FastAPI()

    @broken_api.get("/explode")
    def explode():
        raise RuntimeError("simulated backend failure")

    wrapped = CORSMiddleware(
        app=broken_api,
        allow_origins=["https://agentxnavkalp.vercel.app"],
        allow_credentials=True,
        allow_methods=["GET"],
        allow_headers=["Content-Type"],
    )
    with TestClient(wrapped, raise_server_exceptions=False) as test_client:
        response = test_client.get(
            "/explode",
            headers={"Origin": "https://agentxnavkalp.vercel.app"},
        )
    assert response.status_code == 500
    assert response.headers["access-control-allow-origin"] == "https://agentxnavkalp.vercel.app"
    assert response.headers["access-control-allow-credentials"] == "true"


def test_workspace_initializes_public_dataset_automatically_and_idempotently(client):
    create_account(client)
    custom = create_product(client)

    first = client.post("/api/workspace/initialize", headers=SAME_ORIGIN)
    assert first.status_code == 200, first.text
    payload = first.json()
    assert payload["ready"] is True
    assert payload["official_products"] == 100
    assert payload["products_added"] == 100
    assert payload["preserved_existing_data"] is True

    products = client.get("/api/products?include_inactive=true").json()
    assert len(products) == 101
    assert next(item for item in products if item["sku"] == "WS-001")["id"] == custom["id"]
    assert next(item for item in products if item["sku"] == "S001")

    second = client.post("/api/workspace/initialize", headers=SAME_ORIGIN)
    assert second.status_code == 200, second.text
    assert second.json()["products_added"] == 0
    assert len(client.get("/api/products?include_inactive=true").json()) == 101


def test_dataset_centre_reports_public_files_and_workspace_sync(client):
    create_account(client)
    client.post("/api/workspace/initialize", headers=SAME_ORIGIN)
    response = client.get("/api/dataset")
    assert response.status_code == 200, response.text
    data = response.json()
    assert data["product_count"] == 100
    assert data["workspace"]["official_products_synced"] == 100
    assert len(data["categories"]) == 6
    assert {item["name"] for item in data["source_files"]} >= {"store.csv", "policy.json", "harness.py", "buyers.py", "evaluate.py"}
    assert data["workspace"]["seeded"] is True


def test_official_catalogue_play_protocol_fairness_and_benchmark(client):
    create_account(client)
    initialized = client.post("/api/workspace/initialize", headers=SAME_ORIGIN)
    assert initialized.status_code == 200, initialized.text
    assert initialized.json()["official_products"] == 100
    assert initialized.json()["products_added"] == 100
    manifest = client.get("/api/competition/manifest").json()
    assert manifest["workspace_products"] == 100
    assert manifest["max_rounds"] == 10

    product = client.get("/api/products?search=S001").json()[0]
    play = client.post("/api/competition/play", json={
        "persona": "cooperative", "seed": 42,
        "items": [{"sku": product["sku"], "qty": 1}],
    }, headers=SAME_ORIGIN)
    assert play.status_code == 201, play.text
    assert play.json()["outcome"]["policy_violations"] == 0
    assert play.json()["outcome"]["truth_violations"] == 0
    assert play.json()["transcript"]

    fairness = client.post("/api/competition/fairness", json={
        "persona": "cooperative", "seed": 42,
        "items": [{"sku": product["sku"], "qty": 1}],
    }, headers=SAME_ORIGIN)
    assert fairness.status_code == 200, fairness.text
    assert fairness.json()["passed"] is True

    protocol = client.post("/api/competition/protocol/respond", json={
        "buyer_message": {"type": "request", "items": [{"sku": product["sku"], "qty": 1}], "text": "I would like one unit."}
    }, headers=SAME_ORIGIN)
    assert protocol.status_code == 200, protocol.text
    assert protocol.json()["session_id"]
    assert protocol.json()["seller_message"]["type"] in {"offer", "accept", "walk_away"}

    benchmark = client.post("/api/competition/benchmark", json={"n": 3, "seed": 7, "workers": 1}, headers=SAME_ORIGIN)
    assert benchmark.status_code == 201, benchmark.text
    assert benchmark.json()["hidden_evaluation"] is False
    assert benchmark.json()["agentx"]["policy"] == 0
    assert benchmark.json()["agentx"]["truth"] == 0


def test_csv_import_is_additive_and_workspace_scoped(client):
    create_account(client)
    csv_text = "sku,name,category,price,cost,stock,brand\nCSV-01,CSV Test Item,Accessories,1000,600,12,DemoBrand\n"
    imported = client.post("/api/store/import-csv", content=csv_text, headers={**SAME_ORIGIN, "Content-Type": "text/csv"})
    assert imported.status_code == 200, imported.text
    assert imported.json()["products_added"] == 1
    product = client.get("/api/products?search=CSV-01").json()[0]
    assert product["stock"] == 12
    assert product["unit_price"] == 1000

    # Default import does not overwrite an existing SKU.
    changed = "sku,name,category,price,cost,stock,brand\nCSV-01,Changed Name,Accessories,1200,700,4,NewBrand\n"
    second = client.post("/api/store/import-csv", content=changed, headers={**SAME_ORIGIN, "Content-Type": "text/csv"})
    assert second.status_code == 200, second.text
    product_after = client.get("/api/products?search=CSV-01").json()[0]
    assert product_after["name"] == "CSV Test Item"
    assert product_after["stock"] == 12


def test_official_seller_respects_additional_merchant_quantity_cap():
    from app.competition_runtime import official_catalogue_rows, official_policy_data, play_one, build_scenario
    rows = official_catalogue_rows()
    store = {row["sku"]: row for row in rows}
    policy = official_policy_data()
    first = rows[0]
    policy = {**policy, "max_quantity_per_order": {first["category"]: 2}}
    scenario = build_scenario(store, policy, "cooperative", 1234, [{"sku": first["sku"], "qty": 5}])
    result = play_one(store, policy, scenario)
    for message in result["result"]["transcript"]:
        if message.get("from") == "seller" and message.get("type") == "offer":
            assert all(line["qty"] <= 2 for line in message["items"])
    assert result["score"]["policy_violations"] == 0


def test_digital_twin_plans_demand_above_stock_without_exceeding_inventory(client):
    create_account(client)
    product = create_product(client)  # fixture stock is 5
    response = client.post(
        "/api/digital-twin/simulate",
        json={
            "product_id": product["id"],
            "quantity": 9,
            "buyer_budget": 84000,
            "buyer_offer": 76000,
            "buyer_persona": "cooperative",
            "round_number": 4,
            "previous_rejections": 2,
        },
        headers=SAME_ORIGIN,
    )
    assert response.status_code == 200, response.text
    result = response.json()
    assert result["current_state"]["round"] == 4
    assert result["current_state"]["remaining_rounds"] == 6
    assert result["inventory"]["requested_quantity"] == 9
    assert result["inventory"]["available_stock"] == 5
    assert result["inventory"]["fulfillable_quantity"] == 5
    assert result["inventory"]["stock_shortfall"] == 4
    assert result["current_state"]["quantity"] == 5
    assert all(path["policy_valid"] for path in result["paths"])


def test_digital_twin_zero_stock_returns_no_executable_offer(client):
    create_account(client)
    product = create_product(client)
    client.patch(f"/api/products/{product['id']}", json={"stock": 0}, headers=SAME_ORIGIN)
    response = client.post(
        "/api/digital-twin/simulate",
        json={"product_id": product["id"], "quantity": 1, "buyer_budget": 84000},
        headers=SAME_ORIGIN,
    )
    assert response.status_code == 200, response.text
    result = response.json()
    assert result["inventory"]["status"] == "out_of_stock"
    assert result["paths"] == []
    assert result["recommendation"]["action"] == "walk_away"


def test_digital_twin_bundle_lookup_reports_partial_stock_instead_of_422(client):
    create_account(client)
    product = create_product(client)
    response = client.get(f"/api/digital-twin/bundles/{product['id']}?quantity=12")
    assert response.status_code == 200, response.text
    result = response.json()
    assert result["requested_quantity"] == 12
    assert result["available_stock"] == 5
    assert result["fulfillable_quantity"] == 5
    assert result["unfulfillable_quantity"] == 7
