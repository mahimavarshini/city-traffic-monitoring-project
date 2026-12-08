from datetime import datetime, timezone
from typing import Any, Optional
from supabase import Client, create_client

from app.dao.base import TrafficDAO


def _utc_iso() -> str:
    return datetime.now(timezone.utc).isoformat()


class SupabaseTrafficDAO(TrafficDAO):
    """Tier 3 Supabase PostgreSQL Data Access Object."""

    mode_name = "supabase"

    def __init__(self, url: str, key: str):
        self.client: Client = create_client(url, key)

    def _zone_map(self) -> dict[int, str]:
        zones = self.list_zones()
        return {z["zone_id"]: z["zone_name"] for z in zones}

    # ---- Zones ----
    def list_zones(self) -> list[dict[str, Any]]:
        res = self.client.table("zones").select("*").order("zone_id").execute()
        return res.data or []

    def get_zone(self, zone_id: int) -> Optional[dict[str, Any]]:
        res = self.client.table("zones").select("*").eq("zone_id", zone_id).limit(1).execute()
        return res.data[0] if res.data else None

    def create_zone(self, payload: dict[str, Any]) -> dict[str, Any]:
        res = self.client.table("zones").insert(payload).execute()
        return res.data[0]

    def update_zone(self, zone_id: int, payload: dict[str, Any]) -> Optional[dict[str, Any]]:
        fields = {k: v for k, v in payload.items() if v is not None}
        if not fields:
            return self.get_zone(zone_id)
        res = self.client.table("zones").update(fields).eq("zone_id", zone_id).execute()
        return res.data[0] if res.data else None

    # ---- Traffic Authority ----
    def list_authorities(self) -> list[dict[str, Any]]:
        zmap = self._zone_map()
        res = self.client.table("traffic_authority").select("*").order("authority_id").execute()
        rows = res.data or []
        for r in rows:
            r["zone_name"] = zmap.get(r.get("assigned_zone_id"))
        return rows

    def create_authority(self, payload: dict[str, Any]) -> dict[str, Any]:
        res = self.client.table("traffic_authority").insert(payload).execute()
        row = res.data[0]
        row["zone_name"] = self._zone_map().get(row.get("assigned_zone_id"))
        return row

    # ---- Vehicles ----
    def list_vehicles(self, zone_id: Optional[int] = None, status: Optional[str] = None) -> list[dict[str, Any]]:
        zmap = self._zone_map()
        q = self.client.table("vehicles").select("*").order("vehicle_id", desc=True)
        if zone_id is not None:
            q = q.eq("zone_id", zone_id)
        if status is not None:
            q = q.eq("status", status)
        rows = q.execute().data or []
        for r in rows:
            r["zone_name"] = zmap.get(r.get("zone_id"))
        return rows

    def get_vehicle(self, vehicle_id: int) -> Optional[dict[str, Any]]:
        res = self.client.table("vehicles").select("*").eq("vehicle_id", vehicle_id).limit(1).execute()
        if not res.data:
            return None
        row = res.data[0]
        row["zone_name"] = self._zone_map().get(row.get("zone_id"))
        return row

    def create_vehicle(self, payload: dict[str, Any]) -> dict[str, Any]:
        data = dict(payload)
        data["license_plate"] = data["license_plate"].upper()
        data.setdefault("entry_time", _utc_iso())
        res = self.client.table("vehicles").insert(data).execute()
        row = res.data[0]
        row["zone_name"] = self._zone_map().get(row.get("zone_id"))
        return row

    def update_vehicle(self, vehicle_id: int, payload: dict[str, Any]) -> Optional[dict[str, Any]]:
        fields = {k: v for k, v in payload.items() if v is not None}
        if "license_plate" in fields:
            fields["license_plate"] = fields["license_plate"].upper()
        if fields.get("status") == "exited" and "exit_time" not in fields:
            fields["exit_time"] = _utc_iso()
        if not fields:
            return self.get_vehicle(vehicle_id)
        res = self.client.table("vehicles").update(fields).eq("vehicle_id", vehicle_id).execute()
        if not res.data:
            return None
        row = res.data[0]
        row["zone_name"] = self._zone_map().get(row.get("zone_id"))
        return row

    def delete_vehicle(self, vehicle_id: int) -> bool:
        res = self.client.table("vehicles").delete().eq("vehicle_id", vehicle_id).execute()
        return bool(res.data)

    # ---- Accidents ----
    def list_accidents(self, zone_id: Optional[int] = None, status: Optional[str] = None) -> list[dict[str, Any]]:
        zmap = self._zone_map()
        q = self.client.table("accidents").select("*").order("accident_id", desc=True)
        if zone_id is not None:
            q = q.eq("zone_id", zone_id)
        if status is not None:
            q = q.eq("status", status)
        rows = q.execute().data or []
        for r in rows:
            r["zone_name"] = zmap.get(r.get("zone_id"))
        return rows

    def get_accident(self, accident_id: int) -> Optional[dict[str, Any]]:
        res = self.client.table("accidents").select("*").eq("accident_id", accident_id).limit(1).execute()
        if not res.data:
            return None
        row = res.data[0]
        row["zone_name"] = self._zone_map().get(row.get("zone_id"))
        return row

    def create_accident(self, payload: dict[str, Any]) -> dict[str, Any]:
        data = {k: v for k, v in payload.items() if v is not None}
        data.setdefault("time", _utc_iso())
        res = self.client.table("accidents").insert(data).execute()
        row = res.data[0]
        row["zone_name"] = self._zone_map().get(row.get("zone_id"))
        return row

    def update_accident(self, accident_id: int, payload: dict[str, Any]) -> Optional[dict[str, Any]]:
        fields = {k: v for k, v in payload.items() if v is not None}
        if not fields:
            return self.get_accident(accident_id)
        res = self.client.table("accidents").update(fields).eq("accident_id", accident_id).execute()
        if not res.data:
            return None
        row = res.data[0]
        row["zone_name"] = self._zone_map().get(row.get("zone_id"))
        return row

    def delete_accident(self, accident_id: int) -> bool:
        res = self.client.table("accidents").delete().eq("accident_id", accident_id).execute()
        return bool(res.data)

    # ---- Congestion ----
    def list_congestion(self, zone_id: Optional[int] = None, limit: int = 100) -> list[dict[str, Any]]:
        zmap = self._zone_map()
        q = self.client.table("congestion").select("*").order("timestamp", desc=True).limit(limit)
        if zone_id is not None:
            q = q.eq("zone_id", zone_id)
        rows = q.execute().data or []
        for r in rows:
            r["zone_name"] = zmap.get(r.get("zone_id"))
        return rows

    def create_congestion(self, payload: dict[str, Any]) -> dict[str, Any]:
        data = dict(payload)
        data.setdefault("timestamp", _utc_iso())
        res = self.client.table("congestion").insert(data).execute()
        row = res.data[0]
        row["zone_name"] = self._zone_map().get(row.get("zone_id"))
        return row

    # ---- Reports ----
    def list_reports(self, limit: int = 50) -> list[dict[str, Any]]:
        res = self.client.table("reports").select("*").order("generated_on", desc=True).limit(limit).execute()
        return res.data or []

    def create_report(self, payload: dict[str, Any]) -> dict[str, Any]:
        data = dict(payload)
        data.setdefault("generated_on", _utc_iso())
        res = self.client.table("reports").insert(data).execute()
        return res.data[0]

    # ---- Users (Auth) ----
    def get_user_by_email(self, email: str) -> Optional[dict[str, Any]]:
        res = (
            self.client.table("users")
            .select("*")
            .eq("email", email.strip().lower())
            .limit(1)
            .execute()
        )
        return res.data[0] if res.data else None

    def create_user(self, payload: dict[str, Any]) -> dict[str, Any]:
        data = {
            "name": payload["name"].strip(),
            "email": payload["email"].strip().lower(),
            "password_hash": payload["password_hash"],
            "role": payload.get("role", "User"),
            "created_at": _utc_iso(),
        }
        res = self.client.table("users").insert(data).execute()
        return res.data[0]
