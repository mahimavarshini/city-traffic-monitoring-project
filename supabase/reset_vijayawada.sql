-- =============================================================================
-- Run this in Supabase SQL Editor if you already ran the old seed.sql
-- It clears old sample rows, resets IDs to 1..6, and inserts Vijayawada data
-- + Traffic Contacts: Karunakar, Bulli Raju, Yasaswi, Vignesh, Mayank
-- =============================================================================

TRUNCATE TABLE reports, congestion, accidents, vehicles, traffic_authority, zones
RESTART IDENTITY CASCADE;

INSERT INTO zones (zone_name, area_details, signal_cycle_sec, capacity_vehicles, lat, lng)
VALUES
    ('Benz Circle', 'NH-16 & MG Road main junction, heavy city bus & commuter hub', 110, 180, 16.4971, 80.6540),
    ('PNBS Bus Stand', 'Pandit Nehru Central Bus Station & Krishna River approach', 95, 220, 16.5062, 80.6203),
    ('Kanaka Durga Varadhi', 'Guntur-Vijayawada Krishna River bridge & freight entry highway', 120, 140, 16.4945, 80.6128),
    ('Patamata & Autonagar', 'Industrial estate & commercial avenue with peak commuter traffic', 80, 130, 16.4949, 80.6695),
    ('Gannavaram Airport Road', 'NH-16 expressway corridor connecting Ramavarappadu Ring', 75, 240, 16.5245, 80.7209),
    ('Besant Road & Eluru Road', 'Central shopping lanes & busy market transit stretch', 105, 110, 16.5123, 80.6317);

INSERT INTO traffic_authority (name, contact_info, role, assigned_zone_id)
VALUES
    ('Karunakar', '+91-98480-11220 | karunakar@vjdtraffic.gov', 'Chief Traffic Coordinator', 1),
    ('Bulli Raju', '+91-98480-22331 | bulliraju@vjdtraffic.gov', 'Zone Operations Lead', 2),
    ('Yasaswi', '+91-98480-33442 | yasaswi@vjdtraffic.gov', 'Bridge & Freight Officer', 3),
    ('Vignesh', '+91-98480-44553 | vignesh@vjdtraffic.gov', 'Signal Timing Engineer', 4),
    ('Mayank', '+91-98480-55664 | mayank@vjdtraffic.gov', 'Highway Patrol Officer', 5);

INSERT INTO vehicles (vehicle_type, license_plate, vehicle_count, entry_time, exit_time, zone_id, speed_kmh, status)
VALUES
    ('Car', 'AP16-AB-1042', 48, NOW() - INTERVAL '45 minutes', NULL, 1, 22.5, 'active'),
    ('Bus', 'AP16-Z-4410', 14, NOW() - INTERVAL '40 minutes', NULL, 1, 18.0, 'active'),
    ('EV', 'AP39-EV-8821', 52, NOW() - INTERVAL '35 minutes', NULL, 2, 34.0, 'active'),
    ('Motorcycle', 'AP16-MC-3391', 64, NOW() - INTERVAL '30 minutes', NULL, 2, 31.5, 'active'),
    ('Truck', 'AP39-TR-9910', 42, NOW() - INTERVAL '55 minutes', NULL, 3, 14.2, 'active'),
    ('Car', 'AP16-CD-5520', 26, NOW() - INTERVAL '25 minutes', NULL, 4, 43.0, 'active'),
    ('Emergency', 'AP16-EM-0108', 3, NOW() - INTERVAL '10 minutes', NULL, 1, 54.0, 'active'),
    ('Bus', 'AP16-RT-7742', 18, NOW() - INTERVAL '20 minutes', NULL, 6, 16.8, 'active'),
    ('Car', 'AP39-XY-6612', 44, NOW() - INTERVAL '18 minutes', NULL, 5, 52.0, 'active'),
    ('Car', 'AP16-LM-2201', 32, NOW() - INTERVAL '12 minutes', NULL, 6, 19.5, 'active'),
    ('Truck', 'AP39-FR-2104', 12, NOW() - INTERVAL '90 minutes', NOW() - INTERVAL '20 minutes', 3, 38.0, 'exited');

INSERT INTO accidents (location, severity, time, reported_by, zone_id, status, description)
VALUES
    ('Benz Circle - MG Road Signal', 'High', NOW() - INTERVAL '28 minutes', 'Karunakar', 1, 'Responding', 'Two-vehicle rear-end collision blocking leftmost lane near Benz Circle flyover ramp.'),
    ('Kanaka Durga Varadhi - South Ramp', 'Critical', NOW() - INTERVAL '14 minutes', 'Yasaswi', 3, 'Active', 'Freight trailer breakdown causing heavy queue on Vijayawada-bound bridge lane.'),
    ('Besant Road & Eluru Road - Cross Junction', 'Medium', NOW() - INTERVAL '2 hours', 'Vignesh', 6, 'Resolved', 'Minor bus-auto fender bender; vehicles moved to side lane.'),
    ('PNBS Bus Stand - Outgate Signal', 'Low', NOW() - INTERVAL '4 hours', 'Bulli Raju', 2, 'Resolved', 'Stalled car cleared within 12 minutes.');

INSERT INTO congestion (zone_id, level, congestion_score, avg_speed_kmh, vehicle_volume, timestamp)
VALUES
    (1, 'High', 78, 19.5, 136, NOW() - INTERVAL '5 minutes'),
    (2, 'Moderate', 54, 32.8, 128, NOW() - INTERVAL '5 minutes'),
    (3, 'Severe', 89, 13.4, 124, NOW() - INTERVAL '5 minutes'),
    (4, 'Low', 26, 44.2, 42, NOW() - INTERVAL '5 minutes'),
    (5, 'Low', 31, 51.6, 68, NOW() - INTERVAL '5 minutes'),
    (6, 'High', 74, 17.2, 86, NOW() - INTERVAL '5 minutes'),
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
        'Karunakar',
        'Vijayawada traffic volume peaked across Benz Circle and Kanaka Durga Varadhi. Freight breakdown on Varadhi South Ramp triggered an emergency signal cycle extension (+25s green phase on alternate corridor). AI Forecast advises routing highway commuters via Gannavaram Airport Road for the next 90 minutes.',
        '{"total_active_vehicles": 343, "active_accidents": 2, "highest_congestion_zone": "Kanaka Durga Varadhi", "avg_city_speed_kmh": 29.8}'::jsonb
    );
