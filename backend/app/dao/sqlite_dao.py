import json
import sqlite3
from datetime import datetime, timedelta, timezone
from pathlib import Path
from typing import Any, Optional

from app.dao.base import TrafficDAO


def _utc_iso(offset_minutes: int = 0) -> str:
    return (datetime.now(timezone.utc) + timedelta(minutes=offset_minutes)).isoformat()


class SQLiteTrafficDAO(TrafficDAO):
    """Local SQLite DAO mirroring Supabase schema for zero-config instant startup."""

    mode_name = "sqlite_local"

    def __init__(self, db_path: str):
        self.db_path = db_path
        Path(db_path).parent.mkdir(parents=True, exist_ok=True)
        self._init_schema()
        self._seed_if_empty()

    def _connect(self) -> sqlite3.Connection:
        conn = sqlite3.connect(self.db_path, check_same_thread=False)
        conn.row_factory = sqlite3.Row
        conn.execute("PRAGMA foreign_keys = ON;")
        return conn

    def _init_schema(self) -> None:
        with self._connect() as conn:
            conn.executescript(
                """
                CREATE TABLE IF NOT EXISTS zones (
                    zone_id INTEGER PRIMARY KEY AUTOINCREMENT,
                    zone_name TEXT NOT NULL UNIQUE,
                    area_details TEXT NOT NULL,
                    signal_cycle_sec INTEGER NOT NULL DEFAULT 90,
                    capacity_vehicles INTEGER NOT NULL DEFAULT 150,
                    lat REAL NOT NULL DEFAULT 17.3850,
                    lng REAL NOT NULL DEFAULT 78.4867,
                    created_at TEXT NOT NULL DEFAULT (datetime('now'))
                );

                CREATE TABLE IF NOT EXISTS traffic_authority (
                    authority_id INTEGER PRIMARY KEY AUTOINCREMENT,
                    name TEXT NOT NULL,
                    contact_info TEXT NOT NULL,
                    role TEXT NOT NULL DEFAULT 'Traffic Inspector',
                    assigned_zone_id INTEGER REFERENCES zones(zone_id) ON DELETE SET NULL,
                    created_at TEXT NOT NULL DEFAULT (datetime('now'))
                );

                CREATE TABLE IF NOT EXISTS vehicles (
                    vehicle_id INTEGER PRIMARY KEY AUTOINCREMENT,
                    vehicle_type TEXT NOT NULL,
                    license_plate TEXT NOT NULL,
                    vehicle_count INTEGER NOT NULL DEFAULT 1,
                    entry_time TEXT NOT NULL,
                    exit_time TEXT,
                    zone_id INTEGER NOT NULL REFERENCES zones(zone_id) ON DELETE CASCADE,
                    speed_kmh REAL NOT NULL DEFAULT 42.0,
                    status TEXT NOT NULL DEFAULT 'active'
                );

                CREATE TABLE IF NOT EXISTS accidents (
                    accident_id INTEGER PRIMARY KEY AUTOINCREMENT,
                    location TEXT NOT NULL,
                    severity TEXT NOT NULL,
                    time TEXT NOT NULL,
                    reported_by TEXT NOT NULL,
                    zone_id INTEGER REFERENCES zones(zone_id) ON DELETE SET NULL,
                    status TEXT NOT NULL DEFAULT 'Active',
                    description TEXT NOT NULL DEFAULT '',
                    photo_url TEXT
                );

                CREATE TABLE IF NOT EXISTS congestion (
                    congestion_id INTEGER PRIMARY KEY AUTOINCREMENT,
                    zone_id INTEGER NOT NULL REFERENCES zones(zone_id) ON DELETE CASCADE,
                    level TEXT NOT NULL,
                    congestion_score INTEGER NOT NULL,
                    avg_speed_kmh REAL NOT NULL DEFAULT 45.0,
                    vehicle_volume INTEGER NOT NULL DEFAULT 0,
                    timestamp TEXT NOT NULL
                );

                CREATE TABLE IF NOT EXISTS reports (
                    report_id INTEGER PRIMARY KEY AUTOINCREMENT,
                    type TEXT NOT NULL,
                    generated_on TEXT NOT NULL,
                    generated_by TEXT NOT NULL DEFAULT 'Traffic Authority',
                    content TEXT NOT NULL,
                    summary_metrics TEXT NOT NULL DEFAULT '{}'
                );

                CREATE TABLE IF NOT EXISTS users (
                    user_id INTEGER PRIMARY KEY AUTOINCREMENT,
                    name TEXT NOT NULL,
                    email TEXT NOT NULL UNIQUE,
                    password_hash TEXT NOT NULL,
                    role TEXT NOT NULL DEFAULT 'User',
                    created_at TEXT NOT NULL DEFAULT (datetime('now'))
                );
                """
            )
            acc_cols = {r[1] for r in conn.execute("PRAGMA table_info(accidents)").fetchall()}
            if "photo_url" not in acc_cols:
                try:
                    conn.execute("ALTER TABLE accidents ADD COLUMN photo_url TEXT")
                except sqlite3.OperationalError:
                    pass  # Concurrent request already added column

    def _seed_if_empty(self) -> None:
        from app.services.auth_service import hash_password

        with self._connect() as conn:
            authority_accounts = [
                ("Karunakar", "karunakar@vjdtraffic.gov"),
                ("Bulli Raju", "bulliraju@vjdtraffic.gov"),
                ("Yasaswi", "yasaswi@vjdtraffic.gov"),
                ("Vignesh", "vignesh@vjdtraffic.gov"),
                ("Mayank", "mayank@vjdtraffic.gov"),
            ]
            default_pw_hash = hash_password("traffic123")
            now_iso = _utc_iso()
            conn.executemany(
                "INSERT OR IGNORE INTO users (name, email, password_hash, role, created_at) VALUES (?, ?, ?, ?, ?)",
                [(name, email, default_pw_hash, "Admin", now_iso) for name, email in authority_accounts],
            )

            count = conn.execute("SELECT COUNT(*) FROM zones").fetchone()[0]
            if count > 0:
                return

            zones = [
                ("Benz Circle", "NH-16 & MG Road main junction, heavy city bus & commuter hub", 110, 180, 16.4971, 80.6540),
                ("PNBS Bus Stand", "Pandit Nehru Central Bus Station & Krishna River approach", 95, 220, 16.5062, 80.6203),
                ("Kanaka Durga Varadhi", "Guntur-Vijayawada Krishna River bridge & freight entry highway", 120, 140, 16.4945, 80.6128),
                ("Patamata & Autonagar", "Industrial estate & commercial avenue with peak commuter traffic", 80, 130, 16.4949, 80.6695),
                ("Gannavaram Airport Road", "NH-16 expressway corridor connecting Ramavarappadu Ring", 75, 240, 16.5245, 80.7209),
                ("Besant Road & Eluru Road", "Central shopping lanes & busy market transit stretch", 105, 110, 16.5123, 80.6317),
            ]
            conn.executemany(
                "INSERT INTO zones (zone_name, area_details, signal_cycle_sec, capacity_vehicles, lat, lng) VALUES (?, ?, ?, ?, ?, ?)",
                zones,
            )

            authorities = [
                ("Karunakar", "+91-98480-11220 | karunakar@vjdtraffic.gov", "Chief Traffic Coordinator", 1),
                ("Bulli Raju", "+91-98480-22331 | bulliraju@vjdtraffic.gov", "Zone Operations Lead", 2),
                ("Yasaswi", "+91-98480-33442 | yasaswi@vjdtraffic.gov", "Bridge & Freight Officer", 3),
                ("Vignesh", "+91-98480-44553 | vignesh@vjdtraffic.gov", "Signal Timing Engineer", 4),
                ("Mayank", "+91-98480-55664 | mayank@vjdtraffic.gov", "Highway Patrol Officer", 5),
            ]
            conn.executemany(
                "INSERT INTO traffic_authority (name, contact_info, role, assigned_zone_id) VALUES (?, ?, ?, ?)",
                authorities,
            )

            vehicles = [
                ("Car", "AP16-AB-1042", 48, _utc_iso(-45), None, 1, 22.5, "active"),
                ("Bus", "AP16-Z-4410", 14, _utc_iso(-40), None, 1, 18.0, "active"),
                ("EV", "AP39-EV-8821", 52, _utc_iso(-35), None, 2, 34.0, "active"),
                ("Motorcycle", "AP16-MC-3391", 64, _utc_iso(-30), None, 2, 31.5, "active"),
                ("Truck", "AP39-TR-9910", 42, _utc_iso(-55), None, 3, 14.2, "active"),
                ("Car", "AP16-CD-5520", 26, _utc_iso(-25), None, 4, 43.0, "active"),
                ("Emergency", "AP16-EM-0108", 3, _utc_iso(-10), None, 1, 54.0, "active"),
                ("Bus", "AP16-RT-7742", 18, _utc_iso(-20), None, 6, 16.8, "active"),
                ("Car", "AP39-XY-6612", 44, _utc_iso(-18), None, 5, 52.0, "active"),
                ("Car", "AP16-LM-2201", 32, _utc_iso(-12), None, 6, 19.5, "active"),
                ("Truck", "AP39-FR-2104", 12, _utc_iso(-90), _utc_iso(-20), 3, 38.0, "exited"),
            ]
            conn.executemany(
                "INSERT INTO vehicles (vehicle_type, license_plate, vehicle_count, entry_time, exit_time, zone_id, speed_kmh, status) VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
                vehicles,
            )

            accidents = [
                ("Benz Circle - MG Road Signal", "High", _utc_iso(-28), "Karunakar", 1, "Responding", "Two-vehicle rear-end collision blocking leftmost lane near Benz Circle flyover ramp."),
                ("Kanaka Durga Varadhi - South Ramp", "Critical", _utc_iso(-14), "Yasaswi", 3, "Active", "Freight trailer breakdown causing heavy queue on Vijayawada-bound bridge lane."),
                ("Besant Road & Eluru Road - Cross Junction", "Medium", _utc_iso(-120), "Vignesh", 6, "Resolved", "Minor bus-auto fender bender; vehicles moved to side lane."),
                ("PNBS Bus Stand - Outgate Signal", "Low", _utc_iso(-240), "Bulli Raju", 2, "Resolved", "Stalled car cleared within 12 minutes."),
            ]
            conn.executemany(
                "INSERT INTO accidents (location, severity, time, reported_by, zone_id, status, description) VALUES (?, ?, ?, ?, ?, ?, ?)",
                accidents,
            )

            congestion = [
                (1, "Moderate", 52, 31.0, 94, _utc_iso(-180)),
                (1, "High", 68, 24.0, 118, _utc_iso(-120)),
                (1, "High", 74, 21.0, 129, _utc_iso(-60)),
                (1, "High", 78, 19.5, 136, _utc_iso(-5)),
                (2, "Low", 28, 46.0, 62, _utc_iso(-180)),
                (2, "Moderate", 48, 36.5, 104, _utc_iso(-120)),
                (2, "High", 64, 27.2, 132, _utc_iso(-60)),
                (2, "Moderate", 54, 32.8, 116, _utc_iso(-5)),
                (3, "Moderate", 55, 29.0, 78, _utc_iso(-180)),
                (3, "High", 72, 21.5, 102, _utc_iso(-120)),
                (3, "Severe", 84, 16.0, 117, _utc_iso(-60)),
                (3, "Severe", 89, 13.4, 124, _utc_iso(-5)),
                (4, "Low", 22, 47.0, 34, _utc_iso(-120)),
                (4, "Low", 26, 44.2, 42, _utc_iso(-5)),
                (5, "Low", 29, 53.0, 58, _utc_iso(-120)),
                (5, "Low", 31, 51.6, 68, _utc_iso(-5)),
                (6, "Moderate", 59, 23.0, 72, _utc_iso(-120)),
                (6, "High", 74, 17.2, 86, _utc_iso(-5)),
            ]
            conn.executemany(
                "INSERT INTO congestion (zone_id, level, congestion_score, avg_speed_kmh, vehicle_volume, timestamp) VALUES (?, ?, ?, ?, ?, ?)",
                congestion,
            )

            report_metrics = json.dumps({
                "total_active_vehicles": 343,
                "active_accidents": 2,
                "highest_congestion_zone": "Kanaka Durga Varadhi",
                "avg_city_speed_kmh": 29.8,
            })
            conn.execute(
                "INSERT INTO reports (type, generated_on, generated_by, content, summary_metrics) VALUES (?, ?, ?, ?, ?)",
                (
                    "Daily Traffic & Incident Brief",
                    _utc_iso(-15),
                    "Karunakar",
                    "Vijayawada traffic volume peaked across Benz Circle and Kanaka Durga Varadhi. Freight breakdown on Varadhi South Ramp triggered an emergency signal cycle extension (+25s green phase on alternate corridor). AI Forecast advises routing highway commuters via Gannavaram Airport Road for the next 90 minutes.",
                    report_metrics,
                ),
            )

    # ---- Zones ----
    def list_zones(self) -> list[dict[str, Any]]:
        with self._connect() as conn:
            rows = conn.execute("SELECT * FROM zones ORDER BY zone_id ASC").fetchall()
            return [dict(r) for r in rows]

    def get_zone(self, zone_id: int) -> Optional[dict[str, Any]]:
        with self._connect() as conn:
            row = conn.execute("SELECT * FROM zones WHERE zone_id = ?", (zone_id,)).fetchone()
            return dict(row) if row else None

    def create_zone(self, payload: dict[str, Any]) -> dict[str, Any]:
        with self._connect() as conn:
            cur = conn.execute(
                "INSERT INTO zones (zone_name, area_details, signal_cycle_sec, capacity_vehicles, lat, lng) VALUES (?, ?, ?, ?, ?, ?)",
                (
                    payload["zone_name"],
                    payload["area_details"],
                    payload.get("signal_cycle_sec", 90),
                    payload.get("capacity_vehicles", 150),
                    payload.get("lat", 17.3850),
                    payload.get("lng", 78.4867),
                ),
            )
            row = conn.execute("SELECT * FROM zones WHERE zone_id = ?", (cur.lastrowid,)).fetchone()
            return dict(row)

    def update_zone(self, zone_id: int, payload: dict[str, Any]) -> Optional[dict[str, Any]]:
        fields = {k: v for k, v in payload.items() if v is not None}
        if not fields:
            return self.get_zone(zone_id)
        sets = ", ".join(f"{k} = ?" for k in fields)
        vals = list(fields.values()) + [zone_id]
        with self._connect() as conn:
            conn.execute(f"UPDATE zones SET {sets} WHERE zone_id = ?", vals)
            row = conn.execute("SELECT * FROM zones WHERE zone_id = ?", (zone_id,)).fetchone()
            return dict(row) if row else None

    # ---- Traffic Authority ----
    def list_authorities(self) -> list[dict[str, Any]]:
        with self._connect() as conn:
            rows = conn.execute(
                """
                SELECT ta.*, z.zone_name
                FROM traffic_authority ta
                LEFT JOIN zones z ON ta.assigned_zone_id = z.zone_id
                ORDER BY ta.authority_id ASC
                """
            ).fetchall()
            return [dict(r) for r in rows]

    def create_authority(self, payload: dict[str, Any]) -> dict[str, Any]:
        with self._connect() as conn:
            cur = conn.execute(
                "INSERT INTO traffic_authority (name, contact_info, role, assigned_zone_id) VALUES (?, ?, ?, ?)",
                (
                    payload["name"],
                    payload["contact_info"],
                    payload.get("role", "Traffic Inspector"),
                    payload.get("assigned_zone_id"),
                ),
            )
            row = conn.execute(
                """
                SELECT ta.*, z.zone_name
                FROM traffic_authority ta
                LEFT JOIN zones z ON ta.assigned_zone_id = z.zone_id
                WHERE ta.authority_id = ?
                """,
                (cur.lastrowid,),
            ).fetchone()
            return dict(row)

    # ---- Vehicles ----
    def list_vehicles(self, zone_id: Optional[int] = None, status: Optional[str] = None) -> list[dict[str, Any]]:
        clauses: list[str] = []
        params: list[Any] = []
        if zone_id is not None:
            clauses.append("v.zone_id = ?")
            params.append(zone_id)
        if status is not None:
            clauses.append("v.status = ?")
            params.append(status)
        where = f"WHERE {' AND '.join(clauses)}" if clauses else ""
        with self._connect() as conn:
            rows = conn.execute(
                f"""
                SELECT v.*, z.zone_name
                FROM vehicles v
                LEFT JOIN zones z ON v.zone_id = z.zone_id
                {where}
                ORDER BY v.vehicle_id DESC
                """,
                params,
            ).fetchall()
            return [dict(r) for r in rows]

    def get_vehicle(self, vehicle_id: int) -> Optional[dict[str, Any]]:
        with self._connect() as conn:
            row = conn.execute(
                """
                SELECT v.*, z.zone_name
                FROM vehicles v
                LEFT JOIN zones z ON v.zone_id = z.zone_id
                WHERE v.vehicle_id = ?
                """,
                (vehicle_id,),
            ).fetchone()
            return dict(row) if row else None

    def create_vehicle(self, payload: dict[str, Any]) -> dict[str, Any]:
        entry_time = payload.get("entry_time") or _utc_iso()
        with self._connect() as conn:
            cur = conn.execute(
                """
                INSERT INTO vehicles (vehicle_type, license_plate, vehicle_count, entry_time, exit_time, zone_id, speed_kmh, status)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?)
                """,
                (
                    payload["vehicle_type"],
                    payload["license_plate"].upper(),
                    payload.get("vehicle_count", 1),
                    entry_time,
                    payload.get("exit_time"),
                    payload["zone_id"],
                    payload.get("speed_kmh", 38.0),
                    payload.get("status", "active"),
                ),
            )
            new_id = cur.lastrowid
        return self.get_vehicle(new_id)  # type: ignore[return-value]

    def update_vehicle(self, vehicle_id: int, payload: dict[str, Any]) -> Optional[dict[str, Any]]:
        fields = {k: v for k, v in payload.items() if v is not None}
        if "license_plate" in fields:
            fields["license_plate"] = fields["license_plate"].upper()
        if fields.get("status") == "exited" and "exit_time" not in fields:
            fields["exit_time"] = _utc_iso()
        if not fields:
            return self.get_vehicle(vehicle_id)
        sets = ", ".join(f"{k} = ?" for k in fields)
        vals = list(fields.values()) + [vehicle_id]
        with self._connect() as conn:
            conn.execute(f"UPDATE vehicles SET {sets} WHERE vehicle_id = ?", vals)
        return self.get_vehicle(vehicle_id)

    def delete_vehicle(self, vehicle_id: int) -> bool:
        with self._connect() as conn:
            cur = conn.execute("DELETE FROM vehicles WHERE vehicle_id = ?", (vehicle_id,))
            return cur.rowcount > 0

    # ---- Accidents ----
    def list_accidents(self, zone_id: Optional[int] = None, status: Optional[str] = None) -> list[dict[str, Any]]:
        clauses: list[str] = []
        params: list[Any] = []
        if zone_id is not None:
            clauses.append("a.zone_id = ?")
            params.append(zone_id)
        if status is not None:
            clauses.append("a.status = ?")
            params.append(status)
        where = f"WHERE {' AND '.join(clauses)}" if clauses else ""
        with self._connect() as conn:
            rows = conn.execute(
                f"""
                SELECT a.*, z.zone_name
                FROM accidents a
                LEFT JOIN zones z ON a.zone_id = z.zone_id
                {where}
                ORDER BY a.accident_id DESC
                """,
                params,
            ).fetchall()
            return [dict(r) for r in rows]

    def get_accident(self, accident_id: int) -> Optional[dict[str, Any]]:
        with self._connect() as conn:
            row = conn.execute(
                """
                SELECT a.*, z.zone_name
                FROM accidents a
                LEFT JOIN zones z ON a.zone_id = z.zone_id
                WHERE a.accident_id = ?
                """,
                (accident_id,),
            ).fetchone()
            return dict(row) if row else None

    def create_accident(self, payload: dict[str, Any]) -> dict[str, Any]:
        with self._connect() as conn:
            cur = conn.execute(
                """
                INSERT INTO accidents (location, severity, time, reported_by, zone_id, status, description, photo_url)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?)
                """,
                (
                    payload["location"],
                    payload["severity"],
                    payload.get("time") or _utc_iso(),
                    payload["reported_by"],
                    payload.get("zone_id"),
                    payload.get("status", "Active"),
                    payload.get("description", ""),
                    payload.get("photo_url") or None,
                ),
            )
            new_id = cur.lastrowid
        return self.get_accident(new_id)  # type: ignore[return-value]

    def update_accident(self, accident_id: int, payload: dict[str, Any]) -> Optional[dict[str, Any]]:
        fields = {k: v for k, v in payload.items() if v is not None}
        if not fields:
            return self.get_accident(accident_id)
        sets = ", ".join(f"{k} = ?" for k in fields)
        vals = list(fields.values()) + [accident_id]
        with self._connect() as conn:
            conn.execute(f"UPDATE accidents SET {sets} WHERE accident_id = ?", vals)
        return self.get_accident(accident_id)

    def delete_accident(self, accident_id: int) -> bool:
        with self._connect() as conn:
            cur = conn.execute("DELETE FROM accidents WHERE accident_id = ?", (accident_id,))
            return cur.rowcount > 0

    # ---- Congestion ----
    def list_congestion(self, zone_id: Optional[int] = None, limit: int = 100) -> list[dict[str, Any]]:
        where = "WHERE c.zone_id = ?" if zone_id is not None else ""
        params: list[Any] = [zone_id, limit] if zone_id is not None else [limit]
        with self._connect() as conn:
            rows = conn.execute(
                f"""
                SELECT c.*, z.zone_name
                FROM congestion c
                LEFT JOIN zones z ON c.zone_id = z.zone_id
                {where}
                ORDER BY c.timestamp DESC, c.congestion_id DESC
                LIMIT ?
                """,
                params,
            ).fetchall()
            return [dict(r) for r in rows]

    def create_congestion(self, payload: dict[str, Any]) -> dict[str, Any]:
        ts = payload.get("timestamp") or _utc_iso()
        with self._connect() as conn:
            cur = conn.execute(
                """
                INSERT INTO congestion (zone_id, level, congestion_score, avg_speed_kmh, vehicle_volume, timestamp)
                VALUES (?, ?, ?, ?, ?, ?)
                """,
                (
                    payload["zone_id"],
                    payload["level"],
                    payload["congestion_score"],
                    payload["avg_speed_kmh"],
                    payload.get("vehicle_volume", 0),
                    ts,
                ),
            )
            row = conn.execute(
                """
                SELECT c.*, z.zone_name
                FROM congestion c
                LEFT JOIN zones z ON c.zone_id = z.zone_id
                WHERE c.congestion_id = ?
                """,
                (cur.lastrowid,),
            ).fetchone()
            return dict(row)

    # ---- Reports ----
    def list_reports(self, limit: int = 50) -> list[dict[str, Any]]:
        with self._connect() as conn:
            rows = conn.execute(
                "SELECT * FROM reports ORDER BY generated_on DESC, report_id DESC LIMIT ?",
                (limit,),
            ).fetchall()
            results: list[dict[str, Any]] = []
            for r in rows:
                d = dict(r)
                try:
                    d["summary_metrics"] = json.loads(d.get("summary_metrics") or "{}")
                except json.JSONDecodeError:
                    d["summary_metrics"] = {}
                results.append(d)
            return results

    def create_report(self, payload: dict[str, Any]) -> dict[str, Any]:
        generated_on = payload.get("generated_on") or _utc_iso()
        metrics_json = json.dumps(payload.get("summary_metrics", {}))
        with self._connect() as conn:
            cur = conn.execute(
                """
                INSERT INTO reports (type, generated_on, generated_by, content, summary_metrics)
                VALUES (?, ?, ?, ?, ?)
                """,
                (
                    payload["type"],
                    generated_on,
                    payload.get("generated_by", "Traffic Authority"),
                    payload["content"],
                    metrics_json,
                ),
            )
            row = conn.execute("SELECT * FROM reports WHERE report_id = ?", (cur.lastrowid,)).fetchone()
            d = dict(row)
            d["summary_metrics"] = payload.get("summary_metrics", {})
            return d

    # ---- Users (Auth) ----
    def get_user_by_email(self, email: str) -> Optional[dict[str, Any]]:
        with self._connect() as conn:
            row = conn.execute(
                "SELECT * FROM users WHERE LOWER(email) = LOWER(?)",
                (email.strip(),),
            ).fetchone()
            return dict(row) if row else None

    def create_user(self, payload: dict[str, Any]) -> dict[str, Any]:
        created_at = _utc_iso()
        with self._connect() as conn:
            cur = conn.execute(
                "INSERT INTO users (name, email, password_hash, role, created_at) VALUES (?, ?, ?, ?, ?)",
                (
                    payload["name"].strip(),
                    payload["email"].strip().lower(),
                    payload["password_hash"],
                    payload.get("role", "User"),
                    created_at,
                ),
            )
            new_id = cur.lastrowid
            row = conn.execute("SELECT * FROM users WHERE user_id = ?", (new_id,)).fetchone()
            return dict(row)
