-- =============================================================================
-- City Traffic Monitoring System - Supabase / PostgreSQL Schema
-- Guide / Mentor: Karunakar Eede
-- 3-Tier Architecture: Tier 3 (Database Layer)
-- =============================================================================

CREATE TABLE IF NOT EXISTS zones (
    zone_id BIGSERIAL PRIMARY KEY,
    zone_name TEXT NOT NULL UNIQUE,
    area_details TEXT NOT NULL,
    signal_cycle_sec INTEGER NOT NULL DEFAULT 90,
    capacity_vehicles INTEGER NOT NULL DEFAULT 150,
    lat DOUBLE PRECISION NOT NULL DEFAULT 17.3850,
    lng DOUBLE PRECISION NOT NULL DEFAULT 78.4867,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS traffic_authority (
    authority_id BIGSERIAL PRIMARY KEY,
    name TEXT NOT NULL,
    contact_info TEXT NOT NULL,
    role TEXT NOT NULL DEFAULT 'Traffic Inspector',
    assigned_zone_id BIGINT REFERENCES zones(zone_id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS vehicles (
    vehicle_id BIGSERIAL PRIMARY KEY,
    vehicle_type TEXT NOT NULL CHECK (vehicle_type IN ('Car', 'Bus', 'Truck', 'Motorcycle', 'EV', 'Emergency')),
    license_plate TEXT NOT NULL,
    vehicle_count INTEGER NOT NULL DEFAULT 1 CHECK (vehicle_count >= 1),
    entry_time TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    exit_time TIMESTAMPTZ,
    zone_id BIGINT NOT NULL REFERENCES zones(zone_id) ON DELETE CASCADE,
    speed_kmh DOUBLE PRECISION NOT NULL DEFAULT 42.0,
    status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'exited'))
);

CREATE TABLE IF NOT EXISTS accidents (
    accident_id BIGSERIAL PRIMARY KEY,
    location TEXT NOT NULL,
    severity TEXT NOT NULL CHECK (severity IN ('Low', 'Medium', 'High', 'Critical')),
    time TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    reported_by TEXT NOT NULL,
    zone_id BIGINT REFERENCES zones(zone_id) ON DELETE SET NULL,
    status TEXT NOT NULL DEFAULT 'Active' CHECK (status IN ('Active', 'Responding', 'Resolved')),
    description TEXT NOT NULL DEFAULT ''
);

CREATE TABLE IF NOT EXISTS congestion (
    congestion_id BIGSERIAL PRIMARY KEY,
    zone_id BIGINT NOT NULL REFERENCES zones(zone_id) ON DELETE CASCADE,
    level TEXT NOT NULL CHECK (level IN ('Low', 'Moderate', 'High', 'Severe')),
    congestion_score INTEGER NOT NULL CHECK (congestion_score BETWEEN 0 AND 100),
    avg_speed_kmh DOUBLE PRECISION NOT NULL DEFAULT 45.0,
    vehicle_volume INTEGER NOT NULL DEFAULT 0,
    timestamp TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS reports (
    report_id BIGSERIAL PRIMARY KEY,
    type TEXT NOT NULL,
    generated_on TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    generated_by TEXT NOT NULL DEFAULT 'Traffic Authority',
    content TEXT NOT NULL,
    summary_metrics JSONB NOT NULL DEFAULT '{}'::jsonb
);

CREATE TABLE IF NOT EXISTS users (
    user_id BIGSERIAL PRIMARY KEY,
    name TEXT NOT NULL,
    email TEXT NOT NULL UNIQUE,
    password_hash TEXT NOT NULL,
    role TEXT NOT NULL DEFAULT 'User',
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Indexes for real-time analytics & historical queries
CREATE INDEX IF NOT EXISTS idx_vehicles_zone ON vehicles(zone_id);
CREATE INDEX IF NOT EXISTS idx_vehicles_entry_time ON vehicles(entry_time DESC);
CREATE INDEX IF NOT EXISTS idx_accidents_zone ON accidents(zone_id);
CREATE INDEX IF NOT EXISTS idx_accidents_time ON accidents(time DESC);
CREATE INDEX IF NOT EXISTS idx_congestion_zone_time ON congestion(zone_id, timestamp DESC);
CREATE INDEX IF NOT EXISTS idx_reports_generated_on ON reports(generated_on DESC);
