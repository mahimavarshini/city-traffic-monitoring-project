import random
from datetime import datetime, timezone
from typing import Any, Optional

from app.dao.base import TrafficDAO


SEVERITY_PENALTY = {
    "Low": 8,
    "Medium": 16,
    "High": 26,
    "Critical": 38,
}

# Shared runtime Emergency Green Corridor state (Varadhi -> PNBS -> Benz Circle -> Airport Rd)
_GREEN_CORRIDOR_STATE: dict[str, Any] = {
    "active": False,
    "corridor_name": "Kanaka Durga Varadhi -> PNBS -> Benz Circle -> Airport Rd",
    "zone_ids": [3, 2, 1, 5],
    "activated_by": None,
    "activated_at": None,
}


def classify_congestion_level(score: int) -> str:
    if score >= 80:
        return "Severe"
    if score >= 60:
        return "High"
    if score >= 35:
        return "Moderate"
    return "Low"


class TrafficService:
    """Tier 2 Business Logic Layer orchestrating vehicles, accidents, congestion, and reports."""

    def __init__(self, dao: TrafficDAO):
        self.dao = dao

    def recalculate_zone_congestion(self, zone_id: int) -> Optional[dict[str, Any]]:
        """Compute fresh congestion score & speed for a zone from live vehicles and active accidents."""
        zone = self.dao.get_zone(zone_id)
        if not zone:
            return None

        active_vehicles = self.dao.list_vehicles(zone_id=zone_id, status="active")
        total_units = sum(v.get("vehicle_count", 1) for v in active_vehicles)
        capacity = max(zone.get("capacity_vehicles", 150), 1)

        # Utilization contributes up to 72 points; heavy vehicles (Truck/Bus) add extra road-occupancy weight
        weighted_units = sum(
            v.get("vehicle_count", 1) * (1.35 if v.get("vehicle_type") in ("Truck", "Bus") else 1.0)
            for v in active_vehicles
        )
        load_score = min(75.0, (weighted_units / capacity) * 72.0)

        active_accidents = [
            a for a in self.dao.list_accidents(zone_id=zone_id)
            if a.get("status") in ("Active", "Responding")
        ]
        accident_penalty = sum(SEVERITY_PENALTY.get(a.get("severity", "Low"), 10) for a in active_accidents)

        if active_vehicles:
            avg_vehicle_speed = sum(v.get("speed_kmh", 35.0) * v.get("vehicle_count", 1) for v in active_vehicles) / max(total_units, 1)
        else:
            avg_vehicle_speed = 52.0

        # Slow speeds further increase congestion score
        speed_factor = max(0.0, (48.0 - avg_vehicle_speed) * 0.45)
        score = int(max(5, min(99, round(load_score + accident_penalty + speed_factor))))
        level = classify_congestion_level(score)

        # Estimate zone average speed from score
        est_speed = round(max(8.0, min(62.0, (avg_vehicle_speed * 0.55) + (60.0 - score * 0.48) * 0.45)), 1)

        return self.dao.create_congestion(
            {
                "zone_id": zone_id,
                "level": level,
                "congestion_score": score,
                "avg_speed_kmh": est_speed,
                "vehicle_volume": total_units,
                "timestamp": datetime.now(timezone.utc).isoformat(),
            }
        )

    def get_zone_live_statuses(self) -> list[dict[str, Any]]:
        zones = self.dao.list_zones()
        vehicles = self.dao.list_vehicles(status="active")
        accidents = self.dao.list_accidents()
        congestion_rows = self.dao.list_congestion(limit=300)

        latest_congestion: dict[int, dict[str, Any]] = {}
        for c in congestion_rows:
            zid = c["zone_id"]
            if zid not in latest_congestion:
                latest_congestion[zid] = c

        results: list[dict[str, Any]] = []
        for z in zones:
            zid = z["zone_id"]
            z_vehicles = [v for v in vehicles if v["zone_id"] == zid]
            active_units = sum(v.get("vehicle_count", 1) for v in z_vehicles)
            z_accidents = [
                a for a in accidents
                if a.get("zone_id") == zid and a.get("status") in ("Active", "Responding")
            ]
            latest = latest_congestion.get(zid, {})
            capacity = max(z.get("capacity_vehicles", 150), 1)
            score = latest.get("congestion_score", min(95, int((active_units / capacity) * 80)))
            level = latest.get("level", classify_congestion_level(score))
            avg_speed = latest.get("avg_speed_kmh", 42.0)

            results.append(
                {
                    **z,
                    "active_vehicles": active_units,
                    "active_accidents": len(z_accidents),
                    "congestion_level": level,
                    "congestion_score": score,
                    "avg_speed_kmh": avg_speed,
                    "utilization_pct": round((active_units / capacity) * 100.0, 1),
                }
            )
        return results

    def get_dashboard_overview(self) -> dict[str, Any]:
        zone_statuses = self.get_zone_live_statuses()
        all_vehicles = self.dao.list_vehicles()
        active_vehicles = [v for v in all_vehicles if v.get("status") == "active"]
        all_accidents = self.dao.list_accidents()
        active_accidents = [a for a in all_accidents if a.get("status") in ("Active", "Responding")]
        congestion_history = self.dao.list_congestion(limit=60)

        type_breakdown: dict[str, int] = {}
        for v in active_vehicles:
            vt = v.get("vehicle_type", "Car")
            type_breakdown[vt] = type_breakdown.get(vt, 0) + v.get("vehicle_count", 1)

        avg_score = round(sum(z["congestion_score"] for z in zone_statuses) / max(len(zone_statuses), 1), 1)
        avg_speed = round(sum(z["avg_speed_kmh"] for z in zone_statuses) / max(len(zone_statuses), 1), 1)
        critical_count = sum(1 for z in zone_statuses if z["congestion_level"] in ("High", "Severe"))

        return {
            "total_active_vehicles": sum(v.get("vehicle_count", 1) for v in active_vehicles),
            "total_vehicle_records": len(all_vehicles),
            "active_accidents": len(active_accidents),
            "total_accidents": len(all_accidents),
            "avg_congestion_score": avg_score,
            "avg_city_speed_kmh": avg_speed,
            "critical_zones_count": critical_count,
            "zones": zone_statuses,
            "recent_accidents": all_accidents[:8],
            "congestion_history": congestion_history[:36],
            "vehicle_type_breakdown": type_breakdown,
            "database_mode": self.dao.mode_name,
        }

    # ---- CRUD with Side-Effect Recalculations ----
    def add_vehicle(self, payload: dict[str, Any]) -> dict[str, Any]:
        record = self.dao.create_vehicle(payload)
        self.recalculate_zone_congestion(record["zone_id"])
        return record

    def edit_vehicle(self, vehicle_id: int, payload: dict[str, Any]) -> Optional[dict[str, Any]]:
        existing = self.dao.get_vehicle(vehicle_id)
        if not existing:
            return None
        old_zone = existing["zone_id"]
        updated = self.dao.update_vehicle(vehicle_id, payload)
        if updated:
            self.recalculate_zone_congestion(updated["zone_id"])
            if old_zone != updated["zone_id"]:
                self.recalculate_zone_congestion(old_zone)
        return updated

    def remove_vehicle(self, vehicle_id: int) -> bool:
        existing = self.dao.get_vehicle(vehicle_id)
        if not existing:
            return False
        deleted = self.dao.delete_vehicle(vehicle_id)
        if deleted:
            self.recalculate_zone_congestion(existing["zone_id"])
        return deleted

    def report_accident(self, payload: dict[str, Any]) -> dict[str, Any]:
        record = self.dao.create_accident(payload)
        if record.get("zone_id"):
            self.recalculate_zone_congestion(record["zone_id"])
        return record

    def edit_accident(self, accident_id: int, payload: dict[str, Any]) -> Optional[dict[str, Any]]:
        existing = self.dao.get_accident(accident_id)
        if not existing:
            return None
        old_zone = existing.get("zone_id")
        updated = self.dao.update_accident(accident_id, payload)
        if updated and updated.get("zone_id"):
            self.recalculate_zone_congestion(updated["zone_id"])
        if old_zone and updated and old_zone != updated.get("zone_id"):
            self.recalculate_zone_congestion(old_zone)
        return updated

    def remove_accident(self, accident_id: int) -> bool:
        existing = self.dao.get_accident(accident_id)
        if not existing:
            return False
        deleted = self.dao.delete_accident(accident_id)
        if deleted and existing.get("zone_id"):
            self.recalculate_zone_congestion(existing["zone_id"])
        return deleted

    def simulate_iot_sensor_tick(self) -> list[dict[str, Any]]:
        """Simulate a live IoT/GPS sensor telemetry pulse across city zones."""
        zone_statuses = self.get_zone_live_statuses()
        updated_snapshots: list[dict[str, Any]] = []
        for z in zone_statuses:
            delta = random.randint(-7, 9)
            new_score = max(8, min(98, z["congestion_score"] + delta))
            speed_delta = round(random.uniform(-3.5, 3.5), 1)
            new_speed = round(max(10.0, min(65.0, z["avg_speed_kmh"] - (delta * 0.35) + speed_delta)), 1)
            vol_delta = random.randint(-6, 10)
            new_vol = max(5, z["active_vehicles"] + vol_delta)
            snap = self.dao.create_congestion(
                {
                    "zone_id": z["zone_id"],
                    "level": classify_congestion_level(new_score),
                    "congestion_score": new_score,
                    "avg_speed_kmh": new_speed,
                    "vehicle_volume": new_vol,
                    "timestamp": datetime.now(timezone.utc).isoformat(),
                }
            )
            updated_snapshots.append(snap)
        return updated_snapshots

    def simulate_peak_surge(self) -> list[dict[str, Any]]:
        """Simulate a rush-hour traffic surge across Vijayawada core junctions."""
        zone_statuses = self.get_zone_live_statuses()
        updated_snapshots: list[dict[str, Any]] = []
        for z in zone_statuses:
            surge = 16 if z["zone_id"] in (1, 2, 3, 6) else 9
            new_score = max(15, min(97, z["congestion_score"] + surge))
            new_speed = round(max(9.0, z["avg_speed_kmh"] - (surge * 0.45)), 1)
            new_vol = z["active_vehicles"] + (18 if z["zone_id"] in (1, 2, 3) else 8)
            snap = self.dao.create_congestion(
                {
                    "zone_id": z["zone_id"],
                    "level": classify_congestion_level(new_score),
                    "congestion_score": new_score,
                    "avg_speed_kmh": new_speed,
                    "vehicle_volume": new_vol,
                    "timestamp": datetime.now(timezone.utc).isoformat(),
                }
            )
            updated_snapshots.append(snap)
        return updated_snapshots

    def get_green_corridor_status(self) -> dict[str, Any]:
        return dict(_GREEN_CORRIDOR_STATE)

    def toggle_green_corridor(self, actor_name: str, active: Optional[bool] = None) -> dict[str, Any]:
        next_active = (not _GREEN_CORRIDOR_STATE["active"]) if active is None else bool(active)
        _GREEN_CORRIDOR_STATE["active"] = next_active
        _GREEN_CORRIDOR_STATE["activated_by"] = actor_name if next_active else None
        _GREEN_CORRIDOR_STATE["activated_at"] = (
            datetime.now(timezone.utc).isoformat() if next_active else None
        )
        # Prioritize green signal cycles on corridor junctions (Varadhi, PNBS, Benz Circle, Airport Rd)
        for zid in _GREEN_CORRIDOR_STATE["zone_ids"]:
            zone = self.dao.get_zone(zid)
            if zone:
                target_cycle = 35 if next_active else 60
                self.dao.update_zone(zid, {"signal_cycle_sec": target_cycle})
        return dict(_GREEN_CORRIDOR_STATE)

    def generate_report(self, report_type: str, generated_by: str, zone_id: Optional[int] = None) -> dict[str, Any]:
        overview = self.get_dashboard_overview()
        zones = overview["zones"]
        if zone_id is not None:
            zones = [z for z in zones if z["zone_id"] == zone_id]

        accidents = self.dao.list_accidents(zone_id=zone_id)
        active_acc = [a for a in accidents if a.get("status") in ("Active", "Responding")]
        highest_zone = max(zones, key=lambda x: x["congestion_score"], default=None)
        lowest_zone = min(zones, key=lambda x: x["congestion_score"], default=None)

        lines = [
            f"Report Type: {report_type}",
            f"Scope: {highest_zone['zone_name'] if zone_id and highest_zone else 'All City Monitoring Zones'}",
            f"Active Vehicle Volume: {sum(z['active_vehicles'] for z in zones)} vehicles across {len(zones)} zone(s).",
            f"Average Congestion Score: {round(sum(z['congestion_score'] for z in zones)/max(len(zones),1), 1)}/100 | Mean Speed: {round(sum(z['avg_speed_kmh'] for z in zones)/max(len(zones),1), 1)} km/h.",
            f"Incidents Tracked: {len(accidents)} total ({len(active_acc)} active/responding).",
        ]
        if highest_zone:
            lines.append(
                f"Peak Bottleneck: {highest_zone['zone_name']} at {highest_zone['congestion_score']}/100 ({highest_zone['congestion_level']}) with {highest_zone['active_accidents']} active incident(s)."
            )
        if lowest_zone and lowest_zone != highest_zone:
            lines.append(
                f"Optimal Corridor: {lowest_zone['zone_name']} flowing at {lowest_zone['avg_speed_kmh']} km/h ({lowest_zone['congestion_level']})."
            )

        summary_metrics = {
            "total_active_vehicles": sum(z["active_vehicles"] for z in zones),
            "active_accidents": len(active_acc),
            "total_accidents": len(accidents),
            "avg_congestion_score": round(sum(z["congestion_score"] for z in zones) / max(len(zones), 1), 1),
            "avg_city_speed_kmh": round(sum(z["avg_speed_kmh"] for z in zones) / max(len(zones), 1), 1),
            "highest_congestion_zone": highest_zone["zone_name"] if highest_zone else "N/A",
        }

        return self.dao.create_report(
            {
                "type": report_type,
                "generated_by": generated_by,
                "content": " ".join(lines),
                "summary_metrics": summary_metrics,
                "generated_on": datetime.now(timezone.utc).isoformat(),
            }
        )
