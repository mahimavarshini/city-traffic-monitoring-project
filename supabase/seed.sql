-- =============================================================================
-- City Traffic Monitoring System - Initial Seed Data for Supabase
-- Run this after schema.sql in the Supabase SQL Editor
-- =============================================================================

INSERT INTO zones (zone_name, area_details, signal_cycle_sec, capacity_vehicles, lat, lng)
VALUES
    ('Downtown Central Hub', 'Main commercial intersection, 6-lane arterial junction with metro interchange', 110, 180, 17.3850, 78.4867),
    ('Tech Corridor East', 'IT park expressway, high peak-hour commuter density & smart signals', 95, 220, 17.4435, 78.3772),
    ('Harbor Logistics Ring', 'Heavy freight & port transit route with weighbridge checkpoints', 120, 140, 17.3616, 78.4747),
    ('North University Avenue', 'Campus & hospital corridor with pedestrian scramble crossings', 80, 130, 17.4239, 78.5260),
    ('Westside Bypass Flyover', 'Elevated ring-road interchange connecting suburban arterials', 75, 240, 17.4065, 78.4310),
    ('Old Market Square', 'Dense mixed-use heritage lanes with bus rapid transit bays', 105, 110, 17.3713, 78.4804)
ON CONFLICT (zone_name) DO NOTHING;

INSERT INTO traffic_authority (name, contact_info, role, assigned_zone_id)
VALUES
    ('Inspector Karunakar Eede', '+91-98480-11220 | k.eede@citytraffic.gov', 'Chief Traffic Coordinator', 1),
    ('Officer Priya Sharma', '+91-98480-22331 | p.sharma@citytraffic.gov', 'Zone Operations Lead', 2),
    ('Officer Arjun Rao', '+91-98480-33442 | a.rao@citytraffic.gov', 'Freight & Incident Officer', 3),
    ('Officer Meera Nair', '+91-98480-44553 | m.nair@citytraffic.gov', 'Signal Timing Engineer', 4);

INSERT INTO vehicles (vehicle_type, license_plate, vehicle_count, entry_time, exit_time, zone_id, speed_kmh, status)
VALUES
    ('Car', 'TS09-AB-1042', 18, NOW() - INTERVAL '45 minutes', NULL, 1, 22.5, 'active'),
    ('Bus', 'TS09-Z-4410', 6, NOW() - INTERVAL '40 minutes', NULL, 1, 18.0, 'active'),
    ('EV', 'TS07-EV-8821', 24, NOW() - INTERVAL '35 minutes', NULL, 2, 34.0, 'active'),
    ('Motorcycle', 'TS08-MC-3391', 35, NOW() - INTERVAL '30 minutes', NULL, 2, 31.5, 'active'),
    ('Truck', 'AP28-TR-9910', 19, NOW() - INTERVAL '55 minutes', NULL, 3, 19.2, 'active'),
    ('Car', 'TS09-CD-5520', 14, NOW() - INTERVAL '25 minutes', NULL, 4, 41.0, 'active'),
    ('Emergency', 'TS09-EM-0108', 2, NOW() - INTERVAL '10 minutes', NULL, 1, 56.0, 'active'),
    ('Bus', 'TS10-RT-7742', 8, NOW() - INTERVAL '20 minutes', NULL, 6, 15.8, 'active'),
    ('Car', 'TS09-XY-6612', 22, NOW() - INTERVAL '18 minutes', NULL, 5, 52.0, 'active'),
    ('Truck', 'TS11-FR-2104', 12, NOW() - INTERVAL '90 minutes', NOW() - INTERVAL '20 minutes', 3, 38.0, 'exited');

INSERT INTO accidents (location, severity, time, reported_by, zone_id, status, description)
VALUES
    ('Downtown Central Hub - Gate 3 Signal', 'High', NOW() - INTERVAL '28 minutes', 'Inspector Karunakar Eede', 1, 'Responding', 'Two-vehicle rear-end collision blocking leftmost lane near metro pillar 14.'),
    ('Harbor Logistics Ring - Pier Turn', 'Critical', NOW() - INTERVAL '14 minutes', 'CCTV Sensor #H-09', 3, 'Active', 'Freight trailer jackknife causing severe bottleneck on southbound ramp.'),
    ('Old Market Square - North Arch', 'Medium', NOW() - INTERVAL '2 hours', 'Officer Meera Nair', 6, 'Resolved', 'Minor bus-auto fender bender; vehicles moved to shoulder.'),
    ('Tech Corridor East - Cyber Tower Junction', 'Low', NOW() - INTERVAL '4 hours', 'Patrol Unit 12', 2, 'Resolved', 'Stalled hatchback cleared within 12 minutes.');

INSERT INTO congestion (zone_id, level, congestion_score, avg_speed_kmh, vehicle_volume, timestamp)
VALUES
    (1, 'High', 78, 19.5, 136, NOW() - INTERVAL '5 minutes'),
    (2, 'Moderate', 54, 32.8, 128, NOW() - INTERVAL '5 minutes'),
    (3, 'Severe', 89, 13.4, 124, NOW() - INTERVAL '5 minutes'),
    (4, 'Low', 26, 44.2, 42, NOW() - INTERVAL '5 minutes'),
    (5, 'Low', 31, 51.6, 68, NOW() - INTERVAL '5 minutes'),
    (6, 'High', 74, 17.2, 86, NOW() - INTERVAL '5 minutes'),
    -- Historical snapshots for trend analysis
    (1, 'Moderate', 52, 31.0, 94, NOW() - INTERVAL '3 hours'),
    (1, 'High', 68, 24.0, 118, NOW() - INTERVAL '2 hours'),
    (1, 'High', 74, 21.0, 129, NOW() - INTERVAL '1 hour'),
    (2, 'Low', 28, 46.0, 62, NOW() - INTERVAL '3 hours'),
    (2, 'Moderate', 48, 36.5, 104, NOW() - INTERVAL '2 hours'),
    (2, 'High', 66, 26.2, 145, NOW() - INTERVAL '1 hour'),
    (3, 'Moderate', 55, 29.0, 78, NOW() - INTERVAL '3 hours'),
    (3, 'High', 72, 21.5, 102, NOW() - INTERVAL '2 hours'),
    (3, 'Severe', 84, 16.0, 117, NOW() - INTERVAL '1 hour');

INSERT INTO reports (type, generated_by, content, summary_metrics)
VALUES
    (
        'Daily Traffic & Incident Brief',
        'Inspector Karunakar Eede',
        'Citywide traffic volume peaked across Downtown Central Hub and Harbor Logistics Ring. Freight incident at Pier Turn triggered an emergency signal cycle extension (+25s green phase on alternate corridor). AI Forecast advises diverting heavy vehicles via Westside Bypass Flyover for the next 90 minutes.',
        '{"total_active_vehicles": 148, "active_accidents": 2, "highest_congestion_zone": "Harbor Logistics Ring", "avg_city_speed_kmh": 29.8}'::jsonb
    );
