from datetime import datetime, timezone
from typing import Any, Literal, Optional
from pydantic import BaseModel, Field


VehicleType = Literal["Car", "Bus", "Truck", "Motorcycle", "EV", "Emergency"]
VehicleStatus = Literal["active", "exited"]
SeverityLevel = Literal["Low", "Medium", "High", "Critical"]
AccidentStatus = Literal["Active", "Responding", "Resolved"]
CongestionLevel = Literal["Low", "Moderate", "High", "Severe"]


class ZoneBase(BaseModel):
    zone_name: str = Field(..., min_length=2, max_length=120)
    area_details: str = Field(..., min_length=2, max_length=400)
    signal_cycle_sec: int = Field(90, ge=30, le=240)
    capacity_vehicles: int = Field(150, ge=20, le=2000)
    lat: float = 17.3850
    lng: float = 78.4867


class ZoneCreate(ZoneBase):
    pass


class ZoneUpdate(BaseModel):
    zone_name: Optional[str] = Field(None, min_length=2, max_length=120)
    area_details: Optional[str] = Field(None, min_length=2, max_length=400)
    signal_cycle_sec: Optional[int] = Field(None, ge=30, le=240)
    capacity_vehicles: Optional[int] = Field(None, ge=20, le=2000)


class ZoneOut(ZoneBase):
    zone_id: int
    created_at: Optional[str] = None


class ZoneLiveStatus(ZoneOut):
    active_vehicles: int = 0
    active_accidents: int = 0
    congestion_level: CongestionLevel = "Low"
    congestion_score: int = 0
    avg_speed_kmh: float = 45.0
    utilization_pct: float = 0.0


class AuthorityCreate(BaseModel):
    name: str = Field(..., min_length=2, max_length=120)
    contact_info: str = Field(..., min_length=3, max_length=200)
    role: str = Field("Traffic Inspector", min_length=2, max_length=100)
    assigned_zone_id: Optional[int] = None


class AuthorityOut(AuthorityCreate):
    authority_id: int
    zone_name: Optional[str] = None
    created_at: Optional[str] = None


class VehicleCreate(BaseModel):
    vehicle_type: VehicleType
    license_plate: str = Field(..., min_length=2, max_length=32)
    vehicle_count: int = Field(1, ge=1, le=500)
    zone_id: int
    speed_kmh: float = Field(38.0, ge=0.0, le=180.0)
    status: VehicleStatus = "active"
    entry_time: Optional[str] = None
    exit_time: Optional[str] = None


class VehicleUpdate(BaseModel):
    vehicle_type: Optional[VehicleType] = None
    license_plate: Optional[str] = Field(None, min_length=2, max_length=32)
    vehicle_count: Optional[int] = Field(None, ge=1, le=500)
    zone_id: Optional[int] = None
    speed_kmh: Optional[float] = Field(None, ge=0.0, le=180.0)
    status: Optional[VehicleStatus] = None
    exit_time: Optional[str] = None


class VehicleOut(BaseModel):
    vehicle_id: int
    vehicle_type: str
    license_plate: str
    vehicle_count: int
    entry_time: str
    exit_time: Optional[str] = None
    zone_id: int
    zone_name: Optional[str] = None
    speed_kmh: float
    status: str


class AccidentCreate(BaseModel):
    location: str = Field(..., min_length=3, max_length=200)
    severity: SeverityLevel
    reported_by: str = Field(..., min_length=2, max_length=120)
    zone_id: Optional[int] = None
    status: AccidentStatus = "Active"
    description: str = ""
    photo_url: Optional[str] = Field(None, max_length=350000)
    time: Optional[str] = None


class AccidentUpdate(BaseModel):
    location: Optional[str] = Field(None, min_length=3, max_length=200)
    severity: Optional[SeverityLevel] = None
    reported_by: Optional[str] = Field(None, min_length=2, max_length=120)
    zone_id: Optional[int] = None
    status: Optional[AccidentStatus] = None
    description: Optional[str] = None
    photo_url: Optional[str] = Field(None, max_length=350000)


class AccidentOut(BaseModel):
    accident_id: int
    location: str
    severity: str
    time: str
    reported_by: str
    zone_id: Optional[int] = None
    zone_name: Optional[str] = None
    status: str
    description: str = ""
    photo_url: Optional[str] = None
    has_photo: bool = False


class CongestionCreate(BaseModel):
    zone_id: int
    level: CongestionLevel
    congestion_score: int = Field(..., ge=0, le=100)
    avg_speed_kmh: float = Field(..., ge=0.0, le=150.0)
    vehicle_volume: int = Field(0, ge=0)


class CongestionOut(BaseModel):
    congestion_id: int
    zone_id: int
    zone_name: Optional[str] = None
    level: str
    congestion_score: int
    avg_speed_kmh: float
    vehicle_volume: int
    timestamp: str


class ReportGenerateRequest(BaseModel):
    report_type: str = Field("Full Traffic & Safety Audit", min_length=3, max_length=120)
    generated_by: str = Field("Inspector Karunakar Eede", min_length=2, max_length=120)
    zone_id: Optional[int] = None


class ReportOut(BaseModel):
    report_id: int
    type: str
    generated_on: str
    generated_by: str
    content: str
    summary_metrics: dict[str, Any] = Field(default_factory=dict)


class AIPredictionZone(BaseModel):
    zone_id: int
    zone_name: str
    current_score: int
    current_level: str
    predicted_1h_score: int
    predicted_2h_score: int
    predicted_4h_score: int
    predicted_level: str
    accident_risk_pct: int
    trend: Literal["Rising", "Stable", "Easing"]
    recommended_signal_cycle_sec: int
    current_signal_cycle_sec: int
    estimated_delay_reduction_pct: float
    confidence: float
    rationale: str


class AIRouteRequest(BaseModel):
    origin_zone_id: int
    destination_zone_id: int
    priority: Literal["fastest", "safest", "freight"] = "fastest"
    language: Literal["en", "te", "hi"] = "en"


class AIRouteStep(BaseModel):
    zone_id: int
    zone_name: str
    congestion_score: int
    congestion_level: str
    avg_speed_kmh: float
    active_accidents: int


class AIRouteResponse(BaseModel):
    origin: str
    destination: str
    recommended_path: list[AIRouteStep]
    alternate_path: list[AIRouteStep]
    estimated_minutes: float
    alternate_minutes: float
    time_saved_minutes: float
    advisory: str


class AIChatRequest(BaseModel):
    question: str = Field(..., min_length=2, max_length=600)
    language: Literal["en", "te", "hi"] = "en"


class AIChatResponse(BaseModel):
    answer: str
    engine: Literal["gemini", "smart-traffic-ml"]
    key_metrics: list[dict[str, str]] = Field(default_factory=list)
    recommended_actions: list[str] = Field(default_factory=list)
    timestamp: str = Field(default_factory=lambda: datetime.now(timezone.utc).isoformat())


class DashboardOverview(BaseModel):
    total_active_vehicles: int
    total_vehicle_records: int
    active_accidents: int
    total_accidents: int
    avg_congestion_score: float
    avg_city_speed_kmh: float
    critical_zones_count: int
    zones: list[ZoneLiveStatus]
    recent_accidents: list[AccidentOut]
    congestion_history: list[CongestionOut]
    vehicle_type_breakdown: dict[str, int]
    database_mode: str


class SystemStatus(BaseModel):
    status: str
    database_mode: Literal["supabase", "sqlite_local"]
    supabase_configured: bool
    ai_engine_mode: Literal["gemini_hybrid", "smart_traffic_ml"]
    architecture: str = "3-Tier (React -> FastAPI -> Supabase/DAO)"


class UserRegisterRequest(BaseModel):
    name: str = Field(..., min_length=2, max_length=100)
    email: str = Field(..., min_length=5, max_length=160)
    password: str = Field(..., min_length=6, max_length=120)
    account_type: Literal["commuter", "authority"] = "commuter"
    authority_code: str = ""


class UserLoginRequest(BaseModel):
    email: str = Field(..., min_length=5, max_length=160)
    password: str = Field(..., min_length=1, max_length=120)
    account_type: Optional[Literal["commuter", "authority"]] = None


class UserOut(BaseModel):
    user_id: int
    name: str
    email: str
    role: str = "User"
    created_at: Optional[str] = None


class AuthResponse(BaseModel):
    token: str
    user: UserOut
