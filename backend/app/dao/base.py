from abc import ABC, abstractmethod
from typing import Any, Optional


class TrafficDAO(ABC):
    """Tier 3 Data Access Object contract for City Traffic Monitoring."""

    mode_name: str = "base"

    # ---- Zones ----
    @abstractmethod
    def list_zones(self) -> list[dict[str, Any]]: ...

    @abstractmethod
    def get_zone(self, zone_id: int) -> Optional[dict[str, Any]]: ...

    @abstractmethod
    def create_zone(self, payload: dict[str, Any]) -> dict[str, Any]: ...

    @abstractmethod
    def update_zone(self, zone_id: int, payload: dict[str, Any]) -> Optional[dict[str, Any]]: ...

    # ---- Traffic Authority ----
    @abstractmethod
    def list_authorities(self) -> list[dict[str, Any]]: ...

    @abstractmethod
    def create_authority(self, payload: dict[str, Any]) -> dict[str, Any]: ...

    # ---- Vehicles ----
    @abstractmethod
    def list_vehicles(self, zone_id: Optional[int] = None, status: Optional[str] = None) -> list[dict[str, Any]]: ...

    @abstractmethod
    def get_vehicle(self, vehicle_id: int) -> Optional[dict[str, Any]]: ...

    @abstractmethod
    def create_vehicle(self, payload: dict[str, Any]) -> dict[str, Any]: ...

    @abstractmethod
    def update_vehicle(self, vehicle_id: int, payload: dict[str, Any]) -> Optional[dict[str, Any]]: ...

    @abstractmethod
    def delete_vehicle(self, vehicle_id: int) -> bool: ...

    # ---- Accidents ----
    @abstractmethod
    def list_accidents(self, zone_id: Optional[int] = None, status: Optional[str] = None) -> list[dict[str, Any]]: ...

    @abstractmethod
    def get_accident(self, accident_id: int) -> Optional[dict[str, Any]]: ...

    @abstractmethod
    def create_accident(self, payload: dict[str, Any]) -> dict[str, Any]: ...

    @abstractmethod
    def update_accident(self, accident_id: int, payload: dict[str, Any]) -> Optional[dict[str, Any]]: ...

    @abstractmethod
    def delete_accident(self, accident_id: int) -> bool: ...

    # ---- Congestion ----
    @abstractmethod
    def list_congestion(self, zone_id: Optional[int] = None, limit: int = 100) -> list[dict[str, Any]]: ...

    @abstractmethod
    def create_congestion(self, payload: dict[str, Any]) -> dict[str, Any]: ...

    # ---- Reports ----
    @abstractmethod
    def list_reports(self, limit: int = 50) -> list[dict[str, Any]]: ...

    @abstractmethod
    def create_report(self, payload: dict[str, Any]) -> dict[str, Any]: ...

    # ---- Users (Auth) ----
    @abstractmethod
    def get_user_by_email(self, email: str) -> Optional[dict[str, Any]]: ...

    @abstractmethod
    def create_user(self, payload: dict[str, Any]) -> dict[str, Any]: ...
