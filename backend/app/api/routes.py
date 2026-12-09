from typing import Optional
from fastapi import APIRouter, Depends, Header, HTTPException, Query

from app.ai.traffic_ai import TrafficAIEngine
from app.config import Settings, get_settings
from app.dao.base import TrafficDAO
from app.dao.factory import get_dao
from app.services.auth_service import (
    create_access_token,
    decode_access_token,
    hash_password,
    verify_password,
)
from app.schemas.models import (
    AIChatRequest,
    AIChatResponse,
    AIPredictionZone,
    AIRouteRequest,
    AIRouteResponse,
    AccidentCreate,
    AccidentOut,
    AccidentUpdate,
    AuthResponse,
    AuthorityCreate,
    AuthorityOut,
    CongestionCreate,
    CongestionOut,
    DashboardOverview,
    ReportGenerateRequest,
    ReportOut,
    SystemStatus,
    UserLoginRequest,
    UserOut,
    UserRegisterRequest,
    VehicleCreate,
    VehicleOut,
    VehicleUpdate,
    ZoneCreate,
    ZoneLiveStatus,
    ZoneOut,
    ZoneUpdate,
)
from app.services.traffic_service import TrafficService

router = APIRouter(prefix="/api")


def get_service(dao: TrafficDAO = Depends(get_dao)) -> TrafficService:
    return TrafficService(dao)


def get_ai(
    service: TrafficService = Depends(get_service),
    settings: Settings = Depends(get_settings),
) -> TrafficAIEngine:
    return TrafficAIEngine(service, settings)


def require_current_user(
    authorization: Optional[str] = Header(None),
    dao: TrafficDAO = Depends(get_dao),
    settings: Settings = Depends(get_settings),
) -> dict:
    if not authorization or not authorization.lower().startswith("bearer "):
        raise HTTPException(status_code=401, detail="Login required")
    token = authorization.split(" ", 1)[1].strip()
    decoded = decode_access_token(token, settings.app_secret)
    if not decoded:
        raise HTTPException(status_code=401, detail="Invalid or expired session")
    user_row = dao.get_user_by_email(decoded["email"])
    if not user_row:
        raise HTTPException(status_code=401, detail="User not found")
    return _public_user(user_row)


def require_admin(current_user: dict = Depends(require_current_user)) -> dict:
    if current_user.get("role") != "Admin":
        raise HTTPException(
            status_code=403,
            detail="Admin access required. Commuter accounts have view-only access.",
        )
    return current_user


def _is_admin_caller(
    authorization: Optional[str],
    dao: TrafficDAO,
    settings: Settings,
) -> bool:
    if not authorization or not authorization.lower().startswith("bearer "):
        return False
    token = authorization.split(" ", 1)[1].strip()
    decoded = decode_access_token(token, settings.app_secret)
    if not decoded:
        return False
    user_row = dao.get_user_by_email(decoded["email"])
    return bool(user_row and user_row.get("role") == "Admin")


def _sanitize_accident(row: dict, is_admin: bool) -> dict:
    clean = dict(row)
    has_photo = bool(clean.get("photo_url"))
    clean["has_photo"] = has_photo
    if not is_admin:
        clean["photo_url"] = None
    return clean


def _mask_plate(plate: str) -> str:
    parts = (plate or "").split("-")
    if len(parts) >= 3:
        return f"{parts[0]}-{'*' * len(parts[1])}-{'-'.join(parts[2:])}"
    if len(plate or "") > 4:
        return f"{plate[:2]}{'*' * (len(plate) - 4)}{plate[-2:]}"
    return plate


# ---- System & Dashboard ----
@router.get("/system/status", response_model=SystemStatus, tags=["System"])
def system_status(dao: TrafficDAO = Depends(get_dao), settings: Settings = Depends(get_settings)):
    return {
        "status": "operational",
        "database_mode": dao.mode_name,
        "supabase_configured": settings.supabase_configured,
        "ai_engine_mode": "gemini_hybrid" if settings.gemini_api_key.strip() else "smart_traffic_ml",
    }


@router.get("/dashboard/overview", response_model=DashboardOverview, tags=["Dashboard"])
def dashboard_overview(
    authorization: Optional[str] = Header(None),
    service: TrafficService = Depends(get_service),
    settings: Settings = Depends(get_settings),
):
    is_admin = _is_admin_caller(authorization, service.dao, settings)
    data = service.get_dashboard_overview()
    data["recent_accidents"] = [_sanitize_accident(a, is_admin) for a in data.get("recent_accidents", [])]
    return data


@router.post("/telemetry/simulate", response_model=list[CongestionOut], tags=["Dashboard"])
def simulate_sensor_tick(
    service: TrafficService = Depends(get_service),
    _: dict = Depends(require_admin),
):
    return service.simulate_iot_sensor_tick()


@router.post("/telemetry/peak-surge", response_model=list[CongestionOut], tags=["Dashboard"])
def trigger_peak_surge(
    service: TrafficService = Depends(get_service),
    _: dict = Depends(require_admin),
):
    return service.simulate_peak_surge()


@router.get("/corridor/status", tags=["Dashboard"])
def corridor_status(service: TrafficService = Depends(get_service)):
    return service.get_green_corridor_status()


@router.post("/corridor/toggle", tags=["Dashboard"])
def toggle_corridor(
    service: TrafficService = Depends(get_service),
    current_admin: dict = Depends(require_admin),
):
    return service.toggle_green_corridor(current_admin["name"])


# ---- Zones ----
@router.get("/zones", response_model=list[ZoneLiveStatus], tags=["Zones"])
def list_zones(service: TrafficService = Depends(get_service)):
    return service.get_zone_live_statuses()


@router.post("/zones", response_model=ZoneOut, status_code=201, tags=["Zones"])
def create_zone(
    payload: ZoneCreate,
    dao: TrafficDAO = Depends(get_dao),
    _: dict = Depends(require_admin),
):
    return dao.create_zone(payload.model_dump())


@router.patch("/zones/{zone_id}", response_model=ZoneOut, tags=["Zones"])
def update_zone(
    zone_id: int,
    payload: ZoneUpdate,
    dao: TrafficDAO = Depends(get_dao),
    _: dict = Depends(require_admin),
):
    updated = dao.update_zone(zone_id, payload.model_dump(exclude_none=True))
    if not updated:
        raise HTTPException(status_code=404, detail="Zone not found")
    return updated


# ---- Traffic Authorities ----
@router.get("/authorities", response_model=list[AuthorityOut], tags=["Authorities"])
def list_authorities(dao: TrafficDAO = Depends(get_dao)):
    return dao.list_authorities()


@router.post("/authorities", response_model=AuthorityOut, status_code=201, tags=["Authorities"])
def create_authority(
    payload: AuthorityCreate,
    dao: TrafficDAO = Depends(get_dao),
    _: dict = Depends(require_admin),
):
    return dao.create_authority(payload.model_dump())


# ---- Vehicles CRUD ----
@router.get("/vehicles", response_model=list[VehicleOut], tags=["Vehicles"])
def list_vehicles(
    zone_id: Optional[int] = Query(None),
    status: Optional[str] = Query(None),
    authorization: Optional[str] = Header(None),
    dao: TrafficDAO = Depends(get_dao),
    settings: Settings = Depends(get_settings),
):
    is_admin = _is_admin_caller(authorization, dao, settings)
    rows = dao.list_vehicles(zone_id=zone_id, status=status)
    if is_admin:
        return rows
    return [{**r, "license_plate": _mask_plate(r.get("license_plate", ""))} for r in rows]


@router.post("/vehicles", response_model=VehicleOut, status_code=201, tags=["Vehicles"])
def create_vehicle(
    payload: VehicleCreate,
    service: TrafficService = Depends(get_service),
    _: dict = Depends(require_admin),
):
    if not service.dao.get_zone(payload.zone_id):
        raise HTTPException(status_code=404, detail="Assigned zone not found")
    return service.add_vehicle(payload.model_dump())


@router.patch("/vehicles/{vehicle_id}", response_model=VehicleOut, tags=["Vehicles"])
def update_vehicle(
    vehicle_id: int,
    payload: VehicleUpdate,
    service: TrafficService = Depends(get_service),
    _: dict = Depends(require_admin),
):
    updated = service.edit_vehicle(vehicle_id, payload.model_dump(exclude_none=True))
    if not updated:
        raise HTTPException(status_code=404, detail="Vehicle record not found")
    return updated


@router.delete("/vehicles/{vehicle_id}", tags=["Vehicles"])
def delete_vehicle(
    vehicle_id: int,
    service: TrafficService = Depends(get_service),
    _: dict = Depends(require_admin),
):
    if not service.remove_vehicle(vehicle_id):
        raise HTTPException(status_code=404, detail="Vehicle record not found")
    return {"deleted": True, "vehicle_id": vehicle_id}


# ---- Accidents CRUD ----
@router.get("/accidents", response_model=list[AccidentOut], tags=["Accidents"])
def list_accidents(
    zone_id: Optional[int] = Query(None),
    status: Optional[str] = Query(None),
    authorization: Optional[str] = Header(None),
    dao: TrafficDAO = Depends(get_dao),
    settings: Settings = Depends(get_settings),
):
    is_admin = _is_admin_caller(authorization, dao, settings)
    rows = dao.list_accidents(zone_id=zone_id, status=status)
    return [_sanitize_accident(r, is_admin) for r in rows]


@router.post("/accidents", response_model=AccidentOut, status_code=201, tags=["Accidents"])
def create_accident(
    payload: AccidentCreate,
    service: TrafficService = Depends(get_service),
    _: dict = Depends(require_admin),
):
    return _sanitize_accident(service.report_accident(payload.model_dump()), is_admin=True)


@router.patch("/accidents/{accident_id}", response_model=AccidentOut, tags=["Accidents"])
def update_accident(
    accident_id: int,
    payload: AccidentUpdate,
    service: TrafficService = Depends(get_service),
    _: dict = Depends(require_admin),
):
    updated = service.edit_accident(accident_id, payload.model_dump(exclude_none=True))
    if not updated:
        raise HTTPException(status_code=404, detail="Accident record not found")
    return _sanitize_accident(updated, is_admin=True)


@router.delete("/accidents/{accident_id}", tags=["Accidents"])
def delete_accident(
    accident_id: int,
    service: TrafficService = Depends(get_service),
    _: dict = Depends(require_admin),
):
    if not service.remove_accident(accident_id):
        raise HTTPException(status_code=404, detail="Accident record not found")
    return {"deleted": True, "accident_id": accident_id}


# ---- Congestion ----
@router.get("/congestion", response_model=list[CongestionOut], tags=["Congestion"])
def list_congestion(
    zone_id: Optional[int] = Query(None),
    limit: int = Query(100, ge=1, le=500),
    dao: TrafficDAO = Depends(get_dao),
):
    return dao.list_congestion(zone_id=zone_id, limit=limit)


@router.post("/congestion", response_model=CongestionOut, status_code=201, tags=["Congestion"])
def create_congestion(
    payload: CongestionCreate,
    dao: TrafficDAO = Depends(get_dao),
    _: dict = Depends(require_admin),
):
    if not dao.get_zone(payload.zone_id):
        raise HTTPException(status_code=404, detail="Zone not found")
    return dao.create_congestion(payload.model_dump())


# ---- Reports ----
@router.get("/reports", response_model=list[ReportOut], tags=["Reports"])
def list_reports(limit: int = Query(30, ge=1, le=100), dao: TrafficDAO = Depends(get_dao)):
    return dao.list_reports(limit=limit)


@router.post("/reports/generate", response_model=ReportOut, status_code=201, tags=["Reports"])
def generate_report(
    payload: ReportGenerateRequest,
    service: TrafficService = Depends(get_service),
    _: dict = Depends(require_admin),
):
    return service.generate_report(
        report_type=payload.report_type,
        generated_by=payload.generated_by,
        zone_id=payload.zone_id,
    )


# ---- AI Traffic Intelligence ----
@router.get("/ai/predictions", response_model=list[AIPredictionZone], tags=["AI Intelligence"])
def ai_predictions(ai: TrafficAIEngine = Depends(get_ai)):
    return ai.predict_zones()


@router.post("/ai/optimize-signal/{zone_id}", tags=["AI Intelligence"])
def ai_optimize_signal(
    zone_id: int,
    ai: TrafficAIEngine = Depends(get_ai),
    _: dict = Depends(require_admin),
):
    try:
        return ai.apply_ai_signal_optimization(zone_id)
    except ValueError as exc:
        raise HTTPException(status_code=404, detail=str(exc))


@router.post("/ai/route-advisor", response_model=AIRouteResponse, tags=["AI Intelligence"])
def ai_route_advisor(payload: AIRouteRequest, ai: TrafficAIEngine = Depends(get_ai)):
    try:
        return ai.recommend_route(
            payload.origin_zone_id,
            payload.destination_zone_id,
            payload.priority,
            payload.language,
        )
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc))


@router.post("/ai/copilot", response_model=AIChatResponse, tags=["AI Intelligence"])
async def ai_copilot(payload: AIChatRequest, ai: TrafficAIEngine = Depends(get_ai)):
    return await ai.ask_copilot(payload.question, payload.language)


# ---- Authentication (Email & Password) ----
def _public_user(row: dict) -> dict:
    return {
        "user_id": row["user_id"],
        "name": row["name"],
        "email": row["email"],
        "role": row.get("role", "User"),
        "created_at": row.get("created_at"),
    }


@router.post("/auth/register", response_model=AuthResponse, status_code=201, tags=["Auth"])
def register_user(
    payload: UserRegisterRequest,
    dao: TrafficDAO = Depends(get_dao),
    settings: Settings = Depends(get_settings),
):
    email = payload.email.strip().lower()
    if "@" not in email or "." not in email.split("@")[-1]:
        raise HTTPException(status_code=400, detail="Please enter a valid email address")
    if dao.get_user_by_email(email):
        raise HTTPException(status_code=409, detail="An account with this email already exists")

    role = "User"
    if payload.account_type == "authority":
        if payload.authority_code.strip() != settings.authority_passcode:
            raise HTTPException(
                status_code=403,
                detail="Invalid Traffic Authority code. Sign up as Commuter or enter a valid department code.",
            )
        role = "Admin"

    user_row = dao.create_user(
        {
            "name": payload.name.strip(),
            "email": email,
            "password_hash": hash_password(payload.password),
            "role": role,
        }
    )
    public = _public_user(user_row)
    token = create_access_token(public, settings.app_secret)
    return {"token": token, "user": public}


@router.post("/auth/login", response_model=AuthResponse, tags=["Auth"])
def login_user(
    payload: UserLoginRequest,
    dao: TrafficDAO = Depends(get_dao),
    settings: Settings = Depends(get_settings),
):
    user_row = dao.get_user_by_email(payload.email)
    if not user_row or not verify_password(payload.password, user_row["password_hash"]):
        raise HTTPException(status_code=401, detail="Invalid email or password")

    role = user_row.get("role", "User")
    if payload.account_type == "authority" and role != "Admin":
        raise HTTPException(
            status_code=403,
            detail="This account is registered as a Commuter. Select Commuter login or use a Traffic Authority account.",
        )
    if payload.account_type == "commuter" and role == "Admin":
        raise HTTPException(
            status_code=403,
            detail="This is a Traffic Authority account. Please select Traffic Authority to log in.",
        )

    public = _public_user(user_row)
    token = create_access_token(public, settings.app_secret)
    return {"token": token, "user": public}


@router.get("/auth/me", response_model=UserOut, tags=["Auth"])
def get_me(
    authorization: Optional[str] = Header(None),
    dao: TrafficDAO = Depends(get_dao),
    settings: Settings = Depends(get_settings),
):
    if not authorization or not authorization.lower().startswith("bearer "):
        raise HTTPException(status_code=401, detail="Not authenticated")
    token = authorization.split(" ", 1)[1].strip()
    decoded = decode_access_token(token, settings.app_secret)
    if not decoded:
        raise HTTPException(status_code=401, detail="Invalid or expired session")
    user_row = dao.get_user_by_email(decoded["email"])
    if not user_row:
        raise HTTPException(status_code=401, detail="User not found")
    return _public_user(user_row)
