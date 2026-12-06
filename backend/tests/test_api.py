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
    create_res = client.post(
        "/api/vehicles",
        json={
            "vehicle_type": "Truck",
            "license_plate": "TS09-TR-9988",
            "vehicle_count": 30,
            "zone_id": 4,
            "speed_kmh": 16.0,
            "status": "active",
        },
    )
    assert create_res.status_code == 201
    vid = create_res.json()["vehicle_id"]

    patch_res = client.patch(f"/api/vehicles/{vid}", json={"status": "exited", "speed_kmh": 42.0})
    assert patch_res.status_code == 200
    assert patch_res.json()["status"] == "exited"
    assert patch_res.json()["exit_time"] is not None

    del_res = client.delete(f"/api/vehicles/{vid}")
    assert del_res.status_code == 200
    assert del_res.json()["deleted"] is True


def test_accident_crud_and_report_generation(tmp_path: Path):
    client = _make_test_client(tmp_path)
    acc_res = client.post(
        "/api/accidents",
        json={
            "location": "North University Avenue - East Gate",
            "severity": "High",
            "reported_by": "Officer Meera Nair",
            "zone_id": 4,
            "status": "Active",
            "description": "Multi-bike skid blocking lane 1",
        },
    )
    assert acc_res.status_code == 201
    aid = acc_res.json()["accident_id"]

    upd = client.patch(f"/api/accidents/{aid}", json={"status": "Resolved"})
    assert upd.status_code == 200
    assert upd.json()["status"] == "Resolved"

    rep = client.post(
        "/api/reports/generate",
        json={"report_type": "Safety & Congestion Audit", "generated_by": "Inspector Karunakar Eede"},
    )
    assert rep.status_code == 201
    assert "Report Type: Safety & Congestion Audit" in rep.json()["content"]


def test_ai_features(tmp_path: Path):
    client = _make_test_client(tmp_path)
    preds = client.get("/api/ai/predictions")
    assert preds.status_code == 200
    items = preds.json()
    assert len(items) == 6
    assert "predicted_1h_score" in items[0]

    opt = client.post(f"/api/ai/optimize-signal/{items[0]['zone_id']}")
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
