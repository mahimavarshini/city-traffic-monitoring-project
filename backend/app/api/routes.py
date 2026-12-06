from typing import Optional
from fastapi import APIRouter, Depends, HTTPException, Query

from app.ai.traffic_ai import TrafficAIEngine
from app.config import Settings, get_settings
from app.dao.base import TrafficDAO
from app.dao.factory import get_dao
from app.schemas.models import (
    AIChatRequest,
    AIChatResponse,
    AIPredictionZone,
    AIRouteRequest,
    AIRouteResponse,
    AccidentCreate,
    AccidentOut,
    AccidentUpdate,
    AuthorityCreate,
    AuthorityOut,
    CongestionCreate,
    CongestionOut,
    DashboardOverview,
    ReportGenerateRequest,
    ReportOut,
    SystemStatus,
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
def dashboard_overview(service: TrafficService = Depends(get_service)):
    return service.get_dashboard_overview()


@router.post("/telemetry/simulate", response_model=list[CongestionOut], tags=["Dashboard"])
def simulate_sensor_tick(service: TrafficService = Depends(get_service)):
    return service.simulate_iot_sensor_tick()


# ---- Zones ----
@router.get("/zones", response_model=list[ZoneLiveStatus], tags=["Zones"])
def list_zones(service: TrafficService = Depends(get_service)):
    return service.get_zone_live_statuses()


@router.post("/zones", response_model=ZoneOut, status_code=201, tags=["Zones"])
def create_zone(payload: ZoneCreate, dao: TrafficDAO = Depends(get_dao)):
    return dao.create_zone(payload.model_dump())


@router.patch("/zones/{zone_id}", response_model=ZoneOut, tags=["Zones"])
def update_zone(zone_id: int, payload: ZoneUpdate, dao: TrafficDAO = Depends(get_dao)):
    updated = dao.update_zone(zone_id, payload.model_dump(exclude_none=True))
    if not updated:
        raise HTTPException(status_code=404, detail="Zone not found")
    return updated


# ---- Traffic Authorities ----
@router.get("/authorities", response_model=list[AuthorityOut], tags=["Authorities"])
def list_authorities(dao: TrafficDAO = Depends(get_dao)):
    return dao.list_authorities()


@router.post("/authorities", response_model=AuthorityOut, status_code=201, tags=["Authorities"])
def create_authority(payload: AuthorityCreate, dao: TrafficDAO = Depends(get_dao)):
    return dao.create_authority(payload.model_dump())


# ---- Vehicles CRUD ----
@router.get("/vehicles", response_model=list[VehicleOut], tags=["Vehicles"])
def list_vehicles(
    zone_id: Optional[int] = Query(None),
    status: Optional[str] = Query(None),
    dao: TrafficDAO = Depends(get_dao),
):
    return dao.list_vehicles(zone_id=zone_id, status=status)


@router.post("/vehicles", response_model=VehicleOut, status_code=201, tags=["Vehicles"])
def create_vehicle(payload: VehicleCreate, service: TrafficService = Depends(get_service)):
    if not service.dao.get_zone(payload.zone_id):
        raise HTTPException(status_code=404, detail="Assigned zone not found")
    return service.add_vehicle(payload.model_dump())


@router.patch("/vehicles/{vehicle_id}", response_model=VehicleOut, tags=["Vehicles"])
def update_vehicle(vehicle_id: int, payload: VehicleUpdate, service: TrafficService = Depends(get_service)):
    updated = service.edit_vehicle(vehicle_id, payload.model_dump(exclude_none=True))
    if not updated:
        raise HTTPException(status_code=404, detail="Vehicle record not found")
    return updated


@router.delete("/vehicles/{vehicle_id}", tags=["Vehicles"])
def delete_vehicle(vehicle_id: int, service: TrafficService = Depends(get_service)):
    if not service.remove_vehicle(vehicle_id):
        raise HTTPException(status_code=404, detail="Vehicle record not found")
    return {"deleted": True, "vehicle_id": vehicle_id}


# ---- Accidents CRUD ----
@router.get("/accidents", response_model=list[AccidentOut], tags=["Accidents"])
def list_accidents(
    zone_id: Optional[int] = Query(None),
    status: Optional[str] = Query(None),
    dao: TrafficDAO = Depends(get_dao),
):
    return dao.list_accidents(zone_id=zone_id, status=status)


@router.post("/accidents", response_model=AccidentOut, status_code=201, tags=["Accidents"])
def create_accident(payload: AccidentCreate, service: TrafficService = Depends(get_service)):
    return service.report_accident(payload.model_dump())


@router.patch("/accidents/{accident_id}", response_model=AccidentOut, tags=["Accidents"])
def update_accident(accident_id: int, payload: AccidentUpdate, service: TrafficService = Depends(get_service)):
    updated = service.edit_accident(accident_id, payload.model_dump(exclude_none=True))
    if not updated:
        raise HTTPException(status_code=404, detail="Accident record not found")
    return updated


@router.delete("/accidents/{accident_id}", tags=["Accidents"])
def delete_accident(accident_id: int, service: TrafficService = Depends(get_service)):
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
def create_congestion(payload: CongestionCreate, dao: TrafficDAO = Depends(get_dao)):
    if not dao.get_zone(payload.zone_id):
        raise HTTPException(status_code=404, detail="Zone not found")
    return dao.create_congestion(payload.model_dump())


# ---- Reports ----
@router.get("/reports", response_model=list[ReportOut], tags=["Reports"])
def list_reports(limit: int = Query(30, ge=1, le=100), dao: TrafficDAO = Depends(get_dao)):
    return dao.list_reports(limit=limit)


@router.post("/reports/generate", response_model=ReportOut, status_code=201, tags=["Reports"])
def generate_report(payload: ReportGenerateRequest, service: TrafficService = Depends(get_service)):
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
def ai_optimize_signal(zone_id: int, ai: TrafficAIEngine = Depends(get_ai)):
    try:
        return ai.apply_ai_signal_optimization(zone_id)
    except ValueError as exc:
        raise HTTPException(status_code=404, detail=str(exc))


@router.post("/ai/route-advisor", response_model=AIRouteResponse, tags=["AI Intelligence"])
def ai_route_advisor(payload: AIRouteRequest, ai: TrafficAIEngine = Depends(get_ai)):
    try:
        return ai.recommend_route(payload.origin_zone_id, payload.destination_zone_id, payload.priority)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc))


@router.post("/ai/copilot", response_model=AIChatResponse, tags=["AI Intelligence"])
async def ai_copilot(payload: AIChatRequest, ai: TrafficAIEngine = Depends(get_ai)):
    return await ai.ask_copilot(payload.question)
