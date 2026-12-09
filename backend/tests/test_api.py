from pathlib import Path
from fastapi.testclient import TestClient

from app.dao.factory import get_dao
from app.dao.sqlite_dao import SQLiteTrafficDAO
from app.main import create_app


def _make_test_client(tmp_path: Path) -> TestClient:
    db_file = str(tmp_path / "test_traffic.db")
    dao = SQLiteTrafficDAO(db_file)
    app = create_app()
    app.dependency_overrides[get_dao] = lambda: dao
    return TestClient(app)


def _admin_headers(client: TestClient) -> dict[str, str]:
    res = client.post(
        "/api/auth/login",
        json={"email": "karunakar@vjdtraffic.gov", "password": "traffic123"},
    )
    assert res.status_code == 200
    return {"Authorization": f"Bearer {res.json()['token']}"}


def test_system_and_dashboard_overview(tmp_path: Path):
    client = _make_test_client(tmp_path)
    sys_res = client.get("/api/system/status")
    assert sys_res.status_code == 200
    assert sys_res.json()["database_mode"] == "sqlite_local"

    dash = client.get("/api/dashboard/overview")
    assert dash.status_code == 200
    data = dash.json()
    assert len(data["zones"]) == 6
    assert data["total_active_vehicles"] > 0
    assert data["active_accidents"] >= 1


def test_vehicle_crud_recalculates_congestion(tmp_path: Path):
    client = _make_test_client(tmp_path)
    headers = _admin_headers(client)

    create_res = client.post(
        "/api/vehicles",
        headers=headers,
        json={
            "vehicle_type": "Truck",
            "license_plate": "AP16-TR-9988",
            "vehicle_count": 30,
            "zone_id": 4,
            "speed_kmh": 16.0,
            "status": "active",
        },
    )
    assert create_res.status_code == 201
    vid = create_res.json()["vehicle_id"]

    patch_res = client.patch(
        f"/api/vehicles/{vid}",
        headers=headers,
        json={"status": "exited", "speed_kmh": 42.0},
    )
    assert patch_res.status_code == 200
    assert patch_res.json()["status"] == "exited"
    assert patch_res.json()["exit_time"] is not None

    del_res = client.delete(f"/api/vehicles/{vid}", headers=headers)
    assert del_res.status_code == 200
    assert del_res.json()["deleted"] is True


def test_accident_crud_and_report_generation(tmp_path: Path):
    client = _make_test_client(tmp_path)
    headers = _admin_headers(client)

    acc_res = client.post(
        "/api/accidents",
        headers=headers,
        json={
            "location": "Patamata & Autonagar - Main Gate",
            "severity": "High",
            "reported_by": "Vignesh",
            "zone_id": 4,
            "status": "Active",
            "description": "Multi-bike skid blocking lane 1",
            "photo_url": "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==",
        },
    )
    assert acc_res.status_code == 201
    assert acc_res.json()["photo_url"].startswith("data:image/png;base64,")
    aid = acc_res.json()["accident_id"]

    upd = client.patch(f"/api/accidents/{aid}", headers=headers, json={"status": "Resolved"})
    assert upd.status_code == 200
    assert upd.json()["status"] == "Resolved"

    # Non-admin commuters cannot see raw accident scene photos or full vehicle license plates
    commuter = client.post(
        "/api/auth/register",
        json={"name": "Privacy Check", "email": "privacy@vjd.in", "password": "password123"},
    )
    commuter_headers = {"Authorization": f"Bearer {commuter.json()['token']}"}
    comm_acc = client.get("/api/accidents", headers=commuter_headers).json()
    target_comm = next(a for a in comm_acc if a["accident_id"] == aid)
    assert target_comm["has_photo"] is True
    assert target_comm["photo_url"] is None

    admin_acc = client.get("/api/accidents", headers=headers).json()
    target_admin = next(a for a in admin_acc if a["accident_id"] == aid)
    assert target_admin["has_photo"] is True
    assert target_admin["photo_url"].startswith("data:image/png;base64,")

    comm_veh = client.get("/api/vehicles", headers=commuter_headers).json()
    assert any("**" in v["license_plate"] for v in comm_veh)
    admin_veh = client.get("/api/vehicles", headers=headers).json()
    assert all("*" not in v["license_plate"] for v in admin_veh)

    rep = client.post(
        "/api/reports/generate",
        headers=headers,
        json={"report_type": "Safety & Congestion Audit", "generated_by": "Karunakar"},
    )
    assert rep.status_code == 201
    assert "Report Type: Safety & Congestion Audit" in rep.json()["content"]


def test_ai_features(tmp_path: Path):
    client = _make_test_client(tmp_path)
    headers = _admin_headers(client)

    preds = client.get("/api/ai/predictions")
    assert preds.status_code == 200
    items = preds.json()
    assert len(items) == 6
    assert "predicted_1h_score" in items[0]

    opt = client.post(f"/api/ai/optimize-signal/{items[0]['zone_id']}", headers=headers)
    assert opt.status_code == 200
    assert "applied_signal_cycle_sec" in opt.json()

    route = client.post(
        "/api/ai/route-advisor",
        json={"origin_zone_id": 1, "destination_zone_id": 5, "priority": "fastest"},
    )
    assert route.status_code == 200
    assert len(route.json()["recommended_path"]) >= 2

    chat = client.post("/api/ai/copilot", json={"question": "Which zones have active accidents?"})
    assert chat.status_code == 200
    assert len(chat.json()["answer"]) > 20

    chat_te = client.post("/api/ai/copilot", json={"question": "ట్రాఫిక్ వివరాలు చెప్పండి", "language": "te"})
    assert chat_te.status_code == 200
    assert "విజయవాడ" in chat_te.json()["answer"]

    chat_hi = client.post("/api/ai/copilot", json={"question": "ट्रैफ़िक जानकारी बताएं", "language": "hi"})
    assert chat_hi.status_code == 200
    assert "विजयवाड़ा" in chat_hi.json()["answer"]

    off_topic = client.post("/api/ai/copilot", json={"question": "Where is the nearest shopping mall?", "language": "en"})
    assert off_topic.status_code == 200
    assert "Shopping" in off_topic.json()["answer"]

    rude_te = client.post("/api/ai/copilot", json={"question": "stupid idiot traffic", "language": "te"})
    assert rude_te.status_code == 200
    assert "గురూ" in rude_te.json()["answer"]

    rude_en = client.post("/api/ai/copilot", json={"question": "rascal", "language": "en"})
    assert rude_en.status_code == 200
    assert "sakkaga" in rude_en.json()["answer"].lower()


def test_user_register_login_and_rbac_security(tmp_path: Path):
    client = _make_test_client(tmp_path)

    # Regular sign-up user receives "User" (commuter) role
    reg = client.post(
        "/api/auth/register",
        json={
            "name": "Test Commuter",
            "email": "commuter@vjd.in",
            "password": "password123",
        },
    )
    assert reg.status_code == 201
    token = reg.json()["token"]
    assert reg.json()["user"]["email"] == "commuter@vjd.in"
    assert reg.json()["user"]["role"] == "User"

    user_headers = {"Authorization": f"Bearer {token}"}

    # Regular user CANNOT add, edit, or delete records (403 Forbidden)
    assert client.post(
        "/api/vehicles",
        headers=user_headers,
        json={"vehicle_type": "Car", "license_plate": "AP16-0001", "vehicle_count": 1, "zone_id": 1},
    ).status_code == 403
    assert client.delete("/api/vehicles/1", headers=user_headers).status_code == 403
    assert client.delete("/api/accidents/1", headers=user_headers).status_code == 403
    assert client.post("/api/ai/optimize-signal/1", headers=user_headers).status_code == 403
    assert client.post("/api/telemetry/simulate", headers=user_headers).status_code == 403
    assert client.post("/api/telemetry/peak-surge", headers=user_headers).status_code == 403
    assert client.post("/api/corridor/toggle", headers=user_headers).status_code == 403

    # Regular user CAN still view data, corridor status, and use Route Finder + AI Assistant
    assert client.get("/api/dashboard/overview", headers=user_headers).status_code == 200
    assert client.get("/api/corridor/status", headers=user_headers).status_code == 200
    assert client.post(
        "/api/ai/route-advisor",
        headers=user_headers,
        json={"origin_zone_id": 1, "destination_zone_id": 5, "priority": "fastest"},
    ).status_code == 200
    assert client.get("/api/auth/me", headers=user_headers).status_code == 200

    # Admin CAN trigger sensor stream, peak surge, and emergency green corridor
    admin_headers = _admin_headers(client)
    assert client.post("/api/telemetry/simulate", headers=admin_headers).status_code == 200
    assert client.post("/api/telemetry/peak-surge", headers=admin_headers).status_code == 200
    toggle_on = client.post("/api/corridor/toggle", headers=admin_headers)
    assert toggle_on.status_code == 200
    assert toggle_on.json()["active"] is True
    toggle_off = client.post("/api/corridor/toggle", headers=admin_headers)
    assert toggle_off.status_code == 200
    assert toggle_off.json()["active"] is False

    # All 5 seeded Traffic Authority officers can log in as Admin
    for email in (
        "karunakar@vjdtraffic.gov",
        "bulliraju@vjdtraffic.gov",
        "yasaswi@vjdtraffic.gov",
        "vignesh@vjdtraffic.gov",
        "mayank@vjdtraffic.gov",
    ):
        officer_login = client.post(
            "/api/auth/login",
            json={"email": email, "password": "traffic123", "account_type": "authority"},
        )
        assert officer_login.status_code == 200
        assert officer_login.json()["user"]["role"] == "Admin"

    # Role selector enforcement on /api/auth/login
    assert (
        client.post(
            "/api/auth/login",
            json={"email": "commuter@vjd.in", "password": "password123", "account_type": "authority"},
        ).status_code
        == 403
    )
    assert (
        client.post(
            "/api/auth/login",
            json={"email": "karunakar@vjdtraffic.gov", "password": "traffic123", "account_type": "commuter"},
        ).status_code
        == 403
    )
    assert (
        client.post(
            "/api/auth/login",
            json={"email": "commuter@vjd.in", "password": "password123", "account_type": "commuter"},
        ).status_code
        == 200
    )

    # Traffic Authority Sign Up rejects wrong code (403) and grants Admin with valid code
    bad_auth = client.post(
        "/api/auth/register",
        json={
            "name": "Officer BadCode",
            "email": "badcode@vjd.in",
            "password": "password123",
            "account_type": "authority",
            "authority_code": "WRONG",
        },
    )
    assert bad_auth.status_code == 403

    good_auth = client.post(
        "/api/auth/register",
        json={
            "name": "Inspector Yasaswi",
            "email": "yasaswi.new@gmail.com",
            "password": "password123",
            "account_type": "authority",
            "authority_code": "VJD-AUTH-2026",
        },
    )
    assert good_auth.status_code == 201
    assert good_auth.json()["user"]["role"] == "Admin"
