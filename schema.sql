-- schema.sql - Complete PostgreSQL Database Schema

-- ==================== DROP TABLES IF EXISTS ====================
DROP TABLE IF EXISTS ride_ratings CASCADE;
DROP TABLE IF EXISTS rides CASCADE;
DROP TABLE IF EXISTS drivers CASCADE;
DROP TABLE IF EXISTS whatsapp_logs CASCADE;
DROP TABLE IF EXISTS payments CASCADE;
DROP TABLE IF EXISTS routes CASCADE;
DROP TABLE IF EXISTS graph_edges CASCADE;
DROP TABLE IF EXISTS graph_nodes CASCADE;

-- ==================== DRIVERS TABLE ====================
CREATE TABLE drivers (
    id SERIAL PRIMARY KEY,
    driver_id UUID UNIQUE DEFAULT gen_random_uuid(),
    name VARCHAR(255) NOT NULL,
    phone VARCHAR(20) UNIQUE NOT NULL,
    email VARCHAR(255),
    vehicle_type VARCHAR(50) DEFAULT 'car', -- car, bike, auto
    vehicle_number VARCHAR(20),
    vehicle_model VARCHAR(100),
    license_number VARCHAR(50),
    rating DECIMAL(2, 1) DEFAULT 5.0,
    total_rides INTEGER DEFAULT 0,
    is_online BOOLEAN DEFAULT false,
    is_verified BOOLEAN DEFAULT false,
    current_lat DECIMAL(10, 8),
    current_lng DECIMAL(11, 8),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_drivers_online ON drivers(is_online);
CREATE INDEX idx_drivers_location ON drivers(current_lat, current_lng);

-- ==================== RIDES TABLE ====================
CREATE TABLE rides (
    id SERIAL PRIMARY KEY,
    ride_id UUID UNIQUE DEFAULT gen_random_uuid(),
    driver_id UUID REFERENCES drivers(driver_id),
    rider_phone VARCHAR(20),
    rider_name VARCHAR(255),
    
    -- Pickup details
    pickup_lat DECIMAL(10, 8) NOT NULL,
    pickup_lng DECIMAL(11, 8) NOT NULL,
    pickup_address TEXT,
    
    -- Drop details
    drop_lat DECIMAL(10, 8) NOT NULL,
    drop_lng DECIMAL(11, 8) NOT NULL,
    drop_address TEXT,
    
    -- Route info
    route_id UUID,
    distance_km DECIMAL(10, 2),
    duration_mins INTEGER,
    
    -- Fare details
    base_fare DECIMAL(10, 2),
    distance_fare DECIMAL(10, 2),
    time_fare DECIMAL(10, 2),
    surge_factor DECIMAL(3, 2) DEFAULT 1.0,
    total_fare DECIMAL(10, 2) NOT NULL,
    
    -- Status tracking
    status VARCHAR(50) DEFAULT 'requested', -- requested, accepted, arriving, arrived, started, completed, cancelled
    
    -- Timestamps
    requested_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    accepted_at TIMESTAMP,
    started_at TIMESTAMP,
    completed_at TIMESTAMP,
    cancelled_at TIMESTAMP,
    
    -- Payment
    payment_status VARCHAR(50) DEFAULT 'pending', -- pending, completed, failed
    payment_method VARCHAR(50) -- cash, card, upi
);

CREATE INDEX idx_rides_status ON rides(status);
CREATE INDEX idx_rides_driver ON rides(driver_id);
CREATE INDEX idx_rides_requested_at ON rides(requested_at DESC);

-- ==================== RIDE RATINGS TABLE ====================
CREATE TABLE ride_ratings (
    id SERIAL PRIMARY KEY,
    ride_id UUID REFERENCES rides(ride_id),
    driver_rating INTEGER CHECK (driver_rating >= 1 AND driver_rating <= 5),
    rider_rating INTEGER CHECK (rider_rating >= 1 AND rider_rating <= 5),
    driver_comment TEXT,
    rider_comment TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- ==================== GRAPH NODES TABLE ====================
-- Stores all nodes (locations) in the graph for Dijkstra algorithm
CREATE TABLE graph_nodes (
    id SERIAL PRIMARY KEY,
    node_id VARCHAR(50) UNIQUE NOT NULL,
    name VARCHAR(255) NOT NULL,
    latitude DECIMAL(10, 8) NOT NULL,
    longitude DECIMAL(11, 8) NOT NULL,
    node_type VARCHAR(50) DEFAULT 'intersection', -- intersection, landmark, etc.
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Index for faster coordinate lookups
CREATE INDEX idx_nodes_coordinates ON graph_nodes(latitude, longitude);

-- ==================== GRAPH EDGES TABLE ====================
-- Stores connections between nodes with weights (distances)
CREATE TABLE graph_edges (
    id SERIAL PRIMARY KEY,
    from_node_id VARCHAR(50) NOT NULL,
    to_node_id VARCHAR(50) NOT NULL,
    distance DECIMAL(10, 2) NOT NULL, -- in kilometers
    duration INTEGER NOT NULL, -- in seconds
    road_type VARCHAR(50) DEFAULT 'normal', -- highway, normal, local
    is_bidirectional BOOLEAN DEFAULT true,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (from_node_id) REFERENCES graph_nodes(node_id) ON DELETE CASCADE,
    FOREIGN KEY (to_node_id) REFERENCES graph_nodes(node_id) ON DELETE CASCADE
);

-- Index for faster edge lookups
CREATE INDEX idx_edges_from_node ON graph_edges(from_node_id);
CREATE INDEX idx_edges_to_node ON graph_edges(to_node_id);

-- ==================== ROUTES TABLE ====================
-- Stores calculated route history
CREATE TABLE routes (
    id SERIAL PRIMARY KEY,
    route_id UUID UNIQUE DEFAULT gen_random_uuid(),
    source_lat DECIMAL(10, 8) NOT NULL,
    source_lng DECIMAL(11, 8) NOT NULL,
    dest_lat DECIMAL(10, 8) NOT NULL,
    dest_lng DECIMAL(11, 8) NOT NULL,
    source_node_id VARCHAR(50),
    dest_node_id VARCHAR(50),
    path_nodes TEXT[], -- Array of node IDs in the path
    total_distance DECIMAL(10, 2), -- in kilometers
    total_duration INTEGER, -- in seconds
    route_coordinates JSONB, -- GeoJSON coordinates for the route
    algorithm_used VARCHAR(50) DEFAULT 'dijkstra',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (source_node_id) REFERENCES graph_nodes(node_id),
    FOREIGN KEY (dest_node_id) REFERENCES graph_nodes(node_id)
);

-- Index for faster route queries
CREATE INDEX idx_routes_created_at ON routes(created_at DESC);
CREATE INDEX idx_routes_route_id ON routes(route_id);

-- ==================== PAYMENTS TABLE ====================
-- Stores payment transaction records
CREATE TABLE payments (
    id SERIAL PRIMARY KEY,
    payment_id UUID UNIQUE DEFAULT gen_random_uuid(),
    stripe_payment_intent_id VARCHAR(255) UNIQUE,
    route_id UUID,
    amount DECIMAL(10, 2) NOT NULL,
    currency VARCHAR(3) DEFAULT 'INR',
    status VARCHAR(50) DEFAULT 'pending', -- pending, succeeded, failed, canceled
    payment_method VARCHAR(50), -- card, upi, wallet
    customer_email VARCHAR(255),
    customer_phone VARCHAR(20),
    metadata JSONB, -- Additional payment metadata
    stripe_response JSONB, -- Full Stripe response
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (route_id) REFERENCES routes(route_id) ON DELETE SET NULL
);

-- Index for faster payment lookups
CREATE INDEX idx_payments_status ON payments(status);
CREATE INDEX idx_payments_stripe_id ON payments(stripe_payment_intent_id);
CREATE INDEX idx_payments_created_at ON payments(created_at DESC);

-- ==================== WHATSAPP LOGS TABLE ====================
-- Stores WhatsApp notification logs
CREATE TABLE whatsapp_logs (
    id SERIAL PRIMARY KEY,
    log_id UUID UNIQUE DEFAULT gen_random_uuid(),
    phone_number VARCHAR(20) NOT NULL,
    template_name VARCHAR(100) NOT NULL,
    parameters TEXT[],
    message_id VARCHAR(255), -- WhatsApp message ID
    status VARCHAR(50) DEFAULT 'pending', -- pending, sent, delivered, failed
    error_message TEXT,
    route_id UUID,
    payment_id UUID,
    whatsapp_response JSONB, -- Full WhatsApp API response
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (route_id) REFERENCES routes(route_id) ON DELETE SET NULL,
    FOREIGN KEY (payment_id) REFERENCES payments(payment_id) ON DELETE SET NULL
);

-- Index for faster WhatsApp log queries
CREATE INDEX idx_whatsapp_status ON whatsapp_logs(status);
CREATE INDEX idx_whatsapp_created_at ON whatsapp_logs(created_at DESC);

-- ==================== SAMPLE DATA FOR TESTING ====================
-- Insert sample nodes (Indian cities for demonstration)
INSERT INTO graph_nodes (node_id, name, latitude, longitude, node_type) VALUES
('node_mumbai_central', 'Mumbai Central', 19.0760, 72.8777, 'landmark'),
('node_andheri', 'Andheri', 19.1136, 72.8697, 'landmark'),
('node_bandra', 'Bandra', 19.0596, 72.8295, 'landmark'),
('node_dadar', 'Dadar', 19.0178, 72.8478, 'landmark'),
('node_kurla', 'Kurla', 19.0688, 72.8789, 'intersection'),
('node_powai', 'Powai', 19.1176, 72.9060, 'landmark'),
('node_thane', 'Thane', 19.2183, 72.9781, 'landmark');

-- Insert sample edges (connections between nodes)
-- Mumbai Central to Dadar
INSERT INTO graph_edges (from_node_id, to_node_id, distance, duration, road_type) VALUES
('node_mumbai_central', 'node_dadar', 8.5, 1200, 'highway'),
('node_dadar', 'node_mumbai_central', 8.5, 1200, 'highway');

-- Dadar to Bandra
INSERT INTO graph_edges (from_node_id, to_node_id, distance, duration, road_type) VALUES
('node_dadar', 'node_bandra', 7.2, 900, 'normal'),
('node_bandra', 'node_dadar', 7.2, 900, 'normal');

-- Bandra to Andheri
INSERT INTO graph_edges (from_node_id, to_node_id, distance, duration, road_type) VALUES
('node_bandra', 'node_andheri', 10.3, 1500, 'highway'),
('node_andheri', 'node_bandra', 10.3, 1500, 'highway');

-- Dadar to Kurla
INSERT INTO graph_edges (from_node_id, to_node_id, distance, duration, road_type) VALUES
('node_dadar', 'node_kurla', 6.5, 800, 'normal'),
('node_kurla', 'node_dadar', 6.5, 800, 'normal');

-- Kurla to Andheri
INSERT INTO graph_edges (from_node_id, to_node_id, distance, duration, road_type) VALUES
('node_kurla', 'node_andheri', 8.7, 1100, 'normal'),
('node_andheri', 'node_kurla', 8.7, 1100, 'normal');

-- Andheri to Powai
INSERT INTO graph_edges (from_node_id, to_node_id, distance, duration, road_type) VALUES
('node_andheri', 'node_powai', 6.8, 850, 'normal'),
('node_powai', 'node_andheri', 6.8, 850, 'normal');

-- Powai to Thane
INSERT INTO graph_edges (from_node_id, to_node_id, distance, duration, road_type) VALUES
('node_powai', 'node_thane', 12.5, 1800, 'highway'),
('node_thane', 'node_powai', 12.5, 1800, 'highway');

-- Mumbai Central to Bandra (direct route)
INSERT INTO graph_edges (from_node_id, to_node_id, distance, duration, road_type) VALUES
('node_mumbai_central', 'node_bandra', 14.2, 1700, 'highway'),
('node_bandra', 'node_mumbai_central', 14.2, 1700, 'highway');

-- ==================== FUNCTIONS ====================

-- Function to update updated_at timestamp
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = CURRENT_TIMESTAMP;
    RETURN NEW;
END;
$$ language 'plpgsql';

-- Triggers for updated_at
CREATE TRIGGER update_payments_updated_at BEFORE UPDATE ON payments
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_whatsapp_logs_updated_at BEFORE UPDATE ON whatsapp_logs
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_graph_nodes_updated_at BEFORE UPDATE ON graph_nodes
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- ==================== VIEWS FOR ANALYTICS ====================

-- View for payment statistics
CREATE VIEW payment_statistics AS
SELECT 
    DATE(created_at) as payment_date,
    COUNT(*) as total_payments,
    SUM(CASE WHEN status = 'succeeded' THEN 1 ELSE 0 END) as successful_payments,
    SUM(CASE WHEN status = 'failed' THEN 1 ELSE 0 END) as failed_payments,
    SUM(CASE WHEN status = 'succeeded' THEN amount ELSE 0 END) as total_amount
FROM payments
GROUP BY DATE(created_at)
ORDER BY payment_date DESC;

-- View for route statistics
CREATE VIEW route_statistics AS
SELECT 
    DATE(created_at) as route_date,
    COUNT(*) as total_routes,
    AVG(total_distance) as avg_distance,
    AVG(total_duration) as avg_duration
FROM routes
GROUP BY DATE(created_at)
ORDER BY route_date DESC;

-- ==================== GRANT PERMISSIONS ====================
-- Grant permissions to your database user (replace 'your_user' with actual username)
-- GRANT ALL PRIVILEGES ON ALL TABLES IN SCHEMA public TO your_user;
-- GRANT ALL PRIVILEGES ON ALL SEQUENCES IN SCHEMA public TO your_user;

-- ==================== COMMENTS ====================
COMMENT ON TABLE graph_nodes IS 'Stores all locations/nodes for route calculation';
COMMENT ON TABLE graph_edges IS 'Stores connections between nodes with distance and duration';
COMMENT ON TABLE routes IS 'Stores calculated route history with Dijkstra algorithm results';
COMMENT ON TABLE payments IS 'Stores Stripe payment transaction records';
COMMENT ON TABLE whatsapp_logs IS 'Stores WhatsApp notification logs';

-- ==================== VERIFY INSTALLATION ====================
SELECT 'Database schema created successfully!' AS status;
SELECT COUNT(*) as total_nodes FROM graph_nodes;
SELECT COUNT(*) as total_edges FROM graph_edges;

-- schema-extended.sql - Extended Schema with Major Indian Cities
-- Run this AFTER the original schema.sql

-- ==================== ADD MAJOR INDIAN CITIES ====================

-- Clear existing data (optional - comment out if you want to keep Mumbai data)
-- TRUNCATE TABLE graph_edges CASCADE;
-- TRUNCATE TABLE graph_nodes CASCADE;

-- Add major cities across India
INSERT INTO graph_nodes (node_id, name, latitude, longitude, node_type) VALUES
-- Maharashtra
('node_nagpur', 'Nagpur', 21.1458, 79.0882, 'city'),
('node_pune', 'Pune', 18.5204, 73.8567, 'city'),
('node_nashik', 'Nashik', 19.9975, 73.7898, 'city'),
('node_aurangabad', 'Aurangabad', 19.8762, 75.3433, 'city'),

-- Gujarat
('node_ahmedabad', 'Ahmedabad', 23.0225, 72.5714, 'city'),
('node_surat', 'Surat', 21.1702, 72.8311, 'city'),
('node_vadodara', 'Vadodara', 22.3072, 73.1812, 'city'),

-- Madhya Pradesh
('node_indore', 'Indore', 22.7196, 75.8577, 'city'),
('node_bhopal', 'Bhopal', 23.2599, 77.4126, 'city'),

-- Rajasthan
('node_jaipur', 'Jaipur', 26.9124, 75.7873, 'city'),
('node_jodhpur', 'Jodhpur', 26.2389, 73.0243, 'city'),

-- Delhi NCR
('node_delhi', 'Delhi', 28.7041, 77.1025, 'city'),
('node_gurgaon', 'Gurgaon', 28.4595, 77.0266, 'city'),

-- Uttar Pradesh
('node_lucknow', 'Lucknow', 26.8467, 80.9462, 'city'),
('node_kanpur', 'Kanpur', 26.4499, 80.3319, 'city'),
('node_agra', 'Agra', 27.1767, 78.0081, 'city'),

-- Karnataka
('node_bangalore', 'Bangalore', 12.9716, 77.5946, 'city'),
('node_mysore', 'Mysore', 12.2958, 76.6394, 'city'),

-- Tamil Nadu
('node_chennai', 'Chennai', 13.0827, 80.2707, 'city'),
('node_coimbatore', 'Coimbatore', 11.0168, 76.9558, 'city'),

-- Telangana
('node_hyderabad', 'Hyderabad', 17.3850, 78.4867, 'city'),

-- West Bengal
('node_kolkata', 'Kolkata', 22.5726, 88.3639, 'city')

ON CONFLICT (node_id) DO NOTHING;

-- ==================== ADD HIGHWAY CONNECTIONS ====================
-- Major highways connecting cities with realistic distances and durations

-- Mumbai - Pune - Bangalore route (NH48)
INSERT INTO graph_edges (from_node_id, to_node_id, distance, duration, road_type) VALUES
('node_mumbai_central', 'node_pune', 148.5, 10800, 'highway'),
('node_pune', 'node_mumbai_central', 148.5, 10800, 'highway'),
('node_pune', 'node_bangalore', 837.2, 43200, 'highway'),
('node_bangalore', 'node_pune', 837.2, 43200, 'highway');

-- Mumbai - Nashik - Indore route
INSERT INTO graph_edges (from_node_id, to_node_id, distance, duration, road_type) VALUES
('node_mumbai_central', 'node_nashik', 165.3, 12600, 'highway'),
('node_nashik', 'node_mumbai_central', 165.3, 12600, 'highway'),
('node_nashik', 'node_indore', 394.5, 21600, 'highway'),
('node_indore', 'node_nashik', 394.5, 21600, 'highway');

-- Mumbai - Surat - Ahmedabad route (NH48)
INSERT INTO graph_edges (from_node_id, to_node_id, distance, duration, road_type) VALUES
('node_mumbai_central', 'node_surat', 263.4, 16200, 'highway'),
('node_surat', 'node_mumbai_central', 263.4, 16200, 'highway'),
('node_surat', 'node_vadodara', 135.2, 9000, 'highway'),
('node_vadodara', 'node_surat', 135.2, 9000, 'highway'),
('node_vadodara', 'node_ahmedabad', 98.7, 7200, 'highway'),
('node_ahmedabad', 'node_vadodara', 98.7, 7200, 'highway');

-- Nagpur connections (NH44, NH47)
INSERT INTO graph_edges (from_node_id, to_node_id, distance, duration, road_type) VALUES
('node_nagpur', 'node_hyderabad', 502.3, 28800, 'highway'),
('node_hyderabad', 'node_nagpur', 502.3, 28800, 'highway'),
('node_nagpur', 'node_bhopal', 348.6, 19800, 'highway'),
('node_bhopal', 'node_nagpur', 348.6, 19800, 'highway'),
('node_nagpur', 'node_aurangabad', 382.5, 21600, 'highway'),
('node_aurangabad', 'node_nagpur', 382.5, 21600, 'highway');

-- Aurangabad - Mumbai route
INSERT INTO graph_edges (from_node_id, to_node_id, distance, duration, road_type) VALUES
('node_aurangabad', 'node_mumbai_central', 334.8, 19800, 'highway'),
('node_mumbai_central', 'node_aurangabad', 334.8, 19800, 'highway');

-- Pune - Hyderabad - Bangalore route
INSERT INTO graph_edges (from_node_id, to_node_id, distance, duration, road_type) VALUES
('node_pune', 'node_hyderabad', 559.4, 32400, 'highway'),
('node_hyderabad', 'node_pune', 559.4, 32400, 'highway'),
('node_hyderabad', 'node_bangalore', 574.3, 34200, 'highway'),
('node_bangalore', 'node_hyderabad', 574.3, 34200, 'highway');

-- Delhi - Jaipur - Ahmedabad route (NH48)
INSERT INTO graph_edges (from_node_id, to_node_id, distance, duration, road_type) VALUES
('node_delhi', 'node_jaipur', 268.5, 16200, 'highway'),
('node_jaipur', 'node_delhi', 268.5, 16200, 'highway'),
('node_jaipur', 'node_ahmedabad', 658.2, 36000, 'highway'),
('node_ahmedabad', 'node_jaipur', 658.2, 36000, 'highway');

-- Delhi - Agra - Lucknow route (NH19)
INSERT INTO graph_edges (from_node_id, to_node_id, distance, duration, road_type) VALUES
('node_delhi', 'node_agra', 233.4, 14400, 'highway'),
('node_agra', 'node_delhi', 233.4, 14400, 'highway'),
('node_agra', 'node_lucknow', 335.7, 19800, 'highway'),
('node_lucknow', 'node_agra', 335.7, 19800, 'highway'),
('node_lucknow', 'node_kanpur', 78.3, 5400, 'highway'),
('node_kanpur', 'node_lucknow', 78.3, 5400, 'highway');

-- Bhopal - Indore route
INSERT INTO graph_edges (from_node_id, to_node_id, distance, duration, road_type) VALUES
('node_bhopal', 'node_indore', 195.4, 12600, 'highway'),
('node_indore', 'node_bhopal', 195.4, 12600, 'highway');

-- Bangalore - Chennai - Coimbatore route
INSERT INTO graph_edges (from_node_id, to_node_id, distance, duration, road_type) VALUES
('node_bangalore', 'node_chennai', 346.8, 21600, 'highway'),
('node_chennai', 'node_bangalore', 346.8, 21600, 'highway'),
('node_chennai', 'node_coimbatore', 507.2, 28800, 'highway'),
('node_coimbatore', 'node_chennai', 507.2, 28800, 'highway'),
('node_bangalore', 'node_mysore', 143.5, 10800, 'highway'),
('node_mysore', 'node_bangalore', 143.5, 10800, 'highway');

-- Kolkata connections
INSERT INTO graph_edges (from_node_id, to_node_id, distance, duration, road_type) VALUES
('node_kolkata', 'node_delhi', 1453.2, 72000, 'highway'),
('node_delhi', 'node_kolkata', 1453.2, 72000, 'highway');

-- Jodhpur connections
INSERT INTO graph_edges (from_node_id, to_node_id, distance, duration, road_type) VALUES
('node_jaipur', 'node_jodhpur', 336.4, 19800, 'highway'),
('node_jodhpur', 'node_jaipur', 336.4, 19800, 'highway'),
('node_jodhpur', 'node_ahmedabad', 492.7, 27000, 'highway'),
('node_ahmedabad', 'node_jodhpur', 492.7, 27000, 'highway');

-- ==================== NAGPUR TO MUMBAI ROUTES ====================
-- Multiple routes from Nagpur to Mumbai

-- Route 1: Nagpur → Aurangabad → Mumbai (Direct)
-- Already added above

-- Route 2: Nagpur → Bhopal → Indore → Nashik → Mumbai (Longer)
INSERT INTO graph_edges (from_node_id, to_node_id, distance, duration, road_type) VALUES
('node_indore', 'node_nashik', 394.5, 21600, 'highway'),
('node_nashik', 'node_indore', 394.5, 21600, 'highway');

-- Route 3: Nagpur → Hyderabad → Pune → Mumbai (Very long)
-- Already covered by existing edges

-- ==================== VERIFICATION QUERIES ====================
-- Run these to verify the data

-- Count total nodes
SELECT 'Total Nodes:' as info, COUNT(*) as count FROM graph_nodes;

-- Count total edges (bidirectional counted separately)
SELECT 'Total Edges:' as info, COUNT(*) as count FROM graph_edges;

-- Check Nagpur to Mumbai possible routes
SELECT 'Nagpur connections:' as info, COUNT(*) as count 
FROM graph_edges 
WHERE from_node_id = 'node_nagpur';

-- Sample route calculation
SELECT 
    e.from_node_id,
    n1.name as from_city,
    e.to_node_id,
    n2.name as to_city,
    e.distance as distance_km,
    ROUND(e.duration / 3600.0, 1) as duration_hours
FROM graph_edges e
JOIN graph_nodes n1 ON e.from_node_id = n1.node_id
JOIN graph_nodes n2 ON e.to_node_id = n2.node_id
WHERE e.from_node_id = 'node_nagpur' OR e.to_node_id = 'node_nagpur'
ORDER BY e.distance;

-- ==================== EXPECTED ROUTES ====================
-- Nagpur to Mumbai - Expected shortest route:
-- Route 1: Nagpur → Aurangabad → Mumbai = 382.5 + 334.8 = 717.3 km ✓
-- Route 2: Nagpur → Bhopal → Indore → Nashik → Mumbai = ~1,102 km
-- Route 3: Nagpur → Hyderabad → Pune → Mumbai = ~1,396 km

COMMENT ON TABLE graph_nodes IS 'Extended with 28 major Indian cities';
COMMENT ON TABLE graph_edges IS 'Extended with national highway connections';

-- nagpur-city-network.sql
-- Complete Nagpur City Street Network for Uber-style Routing
-- Covers all major areas, landmarks, hospitals, malls, railway stations, and neighborhoods

-- ==================== NAGPUR CITY - MAJOR LANDMARKS & AREAS ====================

INSERT INTO graph_nodes (node_id, name, latitude, longitude, node_type) VALUES

-- Central Nagpur
('nagpur_zero_mile', 'Zero Mile Stone', 21.1458, 79.0882, 'landmark'),
('nagpur_sitabuldi', 'Sitabuldi', 21.1466, 79.0881, 'area'),
('nagpur_gandhi_bag', 'Gandhi Bag', 21.1487, 79.0865, 'landmark'),
('nagpur_empress_city_mall', 'Empress City Mall', 21.1465, 79.0850, 'mall'),
('nagpur_medical_square', 'Medical Square', 21.1455, 79.0905, 'area'),

-- Railway Stations
('nagpur_railway_station', 'Nagpur Railway Station', 21.1520, 79.0840, 'railway_station'),
('nagpur_ajni_railway', 'Ajni Railway Station', 21.1420, 79.1075, 'railway_station'),
('nagpur_itwari_railway', 'Itwari Railway Station', 21.1335, 79.0680, 'railway_station'),

-- Airport
('nagpur_airport', 'Dr. Babasaheb Ambedkar International Airport', 21.0922, 79.0472, 'airport'),
('nagpur_airport_road', 'Airport Road Junction', 21.1100, 79.0650, 'junction'),

-- Major Areas - North Nagpur
('nagpur_dharampeth', 'Dharampeth', 21.1410, 79.0750, 'area'),
('nagpur_civil_lines', 'Civil Lines', 21.1550, 79.0820, 'area'),
('nagpur_ramdaspeth', 'Ramdaspeth', 21.1380, 79.0720, 'area'),
('nagpur_mahal', 'Mahal', 21.1520, 79.0730, 'area'),
('nagpur_dhantoli', 'Dhantoli', 21.1350, 79.0630, 'area'),

-- Major Areas - South Nagpur
('nagpur_shankar_nagar', 'Shankar Nagar', 21.1300, 79.0850, 'area'),
('nagpur_pratap_nagar', 'Pratap Nagar', 21.1680, 79.0900, 'area'),
('nagpur_trimurti_nagar', 'Trimurti Nagar', 21.1210, 79.0520, 'area'),
('nagpur_rahate_colony', 'Rahate Colony', 21.1150, 79.0580, 'area'),

-- Major Areas - East Nagpur
('nagpur_hingna', 'Hingna', 21.1580, 79.1520, 'area'),
('nagpur_koradi', 'Koradi', 21.2485, 79.0966, 'area'),
('nagpur_mihan', 'MIHAN', 21.0850, 79.0620, 'area'),
('nagpur_wadi', 'Wadi', 21.1730, 79.1150, 'area'),

-- Major Areas - West Nagpur
('nagpur_sadar', 'Sadar', 21.1495, 79.0790, 'area'),
('nagpur_gokulpeth', 'Gokulpeth', 21.1265, 79.0420, 'area'),
('nagpur_lakadganj', 'Lakadganj', 21.1430, 79.0690, 'area'),
('nagpur_cotton_market', 'Cotton Market', 21.1480, 79.0650, 'area'),

-- Hospitals
('nagpur_mayo_hospital', 'Mayo Hospital', 21.1460, 79.0890, 'hospital'),
('nagpur_gmch', 'Government Medical College & Hospital', 21.1510, 79.0870, 'hospital'),
('nagpur_aiims', 'AIIMS Nagpur', 21.0970, 79.0450, 'hospital'),
('nagpur_wockhardt_hospital', 'Wockhardt Hospital', 21.1320, 79.0520, 'hospital'),
('nagpur_orange_city_hospital', 'Orange City Hospital', 21.1580, 79.0950, 'hospital'),
('nagpur_alexis_hospital', 'Alexis Hospital', 21.1230, 79.0760, 'hospital'),

-- Shopping & Malls
('nagpur_eternity_mall', 'Eternity Mall', 21.1240, 79.0510, 'mall'),
('nagpur_pride_mall', 'Pride Mall', 21.1380, 79.0640, 'mall'),
('nagpur_vnit_square', 'VNIT Square', 21.1400, 79.0500, 'landmark'),
('nagpur_variety_square', 'Variety Square', 21.1490, 79.0820, 'landmark'),

-- Educational Institutions
('nagpur_vnit', 'VNIT (Visvesvaraya National Institute of Technology)', 21.1410, 79.0510, 'university'),
('nagpur_rtmnu', 'RTM Nagpur University', 21.1300, 79.0480, 'university'),
('nagpur_litmit', 'LIT (Shri Ramdeobaba College)', 21.2300, 79.0650, 'college'),

-- IT Parks & Business Districts
('nagpur_mihan_sez', 'MIHAN SEZ', 21.0800, 79.0550, 'business'),
('nagpur_hingna_midc', 'Hingna MIDC', 21.1650, 79.1580, 'business'),
('nagpur_butibori_midc', 'Butibori MIDC', 21.2150, 79.1680, 'business'),

-- Major Junctions & Squares
('nagpur_variety_square_junction', 'Variety Square Junction', 21.1492, 79.0818, 'junction'),
('nagpur_kasturchand_park', 'Kasturchand Park', 21.1480, 79.0770, 'park'),
('nagpur_seminary_hills', 'Seminary Hills', 21.1150, 79.0350, 'area'),
('nagpur_ambazari_lake', 'Ambazari Lake', 21.1100, 79.0300, 'landmark'),

-- Residential Areas
('nagpur_manish_nagar', 'Manish Nagar', 21.1685, 79.1050, 'area'),
('nagpur_jaripatka', 'Jaripatka', 21.1820, 79.1140, 'area'),
('nagpur_nandanvan', 'Nandanvan', 21.1730, 79.1220, 'area'),
('nagpur_khamla', 'Khamla', 21.1630, 79.0850, 'area'),
('nagpur_gandhi_nagar', 'Gandhi Nagar', 21.1420, 79.1020, 'area'),
('nagpur_yashodhara_nagar', 'Yashodhara Nagar', 21.1210, 79.0950, 'area'),
('nagpur_layout', 'Layout', 21.1250, 79.0380, 'area'),
('nagpur_narendra_nagar', 'Narendra Nagar', 21.1310, 79.0380, 'area'),

-- Markets
('nagpur_gandhibagh_market', 'Gandhibagh Market', 21.1500, 79.0865, 'market'),
('nagpur_itwari_market', 'Itwari Market', 21.1340, 79.0680, 'market'),
('nagpur_sadar_market', 'Sadar Market', 21.1500, 79.0785, 'market'),

-- Bus Stands
('nagpur_ganeshpeth_bus_stand', 'Ganeshpeth Bus Stand', 21.1475, 79.0720, 'bus_stand'),
('nagpur_nagpur_central_bus_stand', 'Nagpur Central Bus Stand', 21.1470, 79.0698, 'bus_stand'),

-- Important Roads & Highways
('nagpur_wardha_road', 'Wardha Road', 21.1520, 79.1100, 'highway'),
('nagpur_kamptee_road', 'Kamptee Road', 21.1850, 79.1050, 'highway'),
('nagpur_amravati_road', 'Amravati Road', 21.1680, 79.0450, 'highway'),
('nagpur_katol_road', 'Katol Road', 21.1300, 79.0300, 'highway'),

-- Tech & Startup Hubs
('nagpur_infotech_park', 'Infotech Park', 21.1650, 79.1520, 'tech_park'),

-- Ring Road Junctions
('nagpur_ring_road_east', 'Ring Road East Junction', 21.1450, 79.1250, 'junction'),
('nagpur_ring_road_west', 'Ring Road West Junction', 21.1450, 79.0450, 'junction'),
('nagpur_ring_road_north', 'Ring Road North Junction', 21.1750, 79.0850, 'junction'),
('nagpur_ring_road_south', 'Ring Road South Junction', 21.1150, 79.0850, 'junction')

ON CONFLICT (node_id) DO NOTHING;

-- ==================== NAGPUR CITY - STREET CONNECTIONS ====================
-- Detailed road network connecting all areas

-- Central Core Connections (Zero Mile Area)
INSERT INTO graph_edges (from_node_id, to_node_id, distance, duration, road_type) VALUES

-- Zero Mile to nearby areas
('nagpur_zero_mile', 'nagpur_sitabuldi', 0.8, 180, 'city_road'),
('nagpur_sitabuldi', 'nagpur_zero_mile', 0.8, 180, 'city_road'),

('nagpur_zero_mile', 'nagpur_gandhi_bag', 1.2, 240, 'city_road'),
('nagpur_gandhi_bag', 'nagpur_zero_mile', 1.2, 240, 'city_road'),

('nagpur_zero_mile', 'nagpur_medical_square', 0.5, 120, 'city_road'),
('nagpur_medical_square', 'nagpur_zero_mile', 0.5, 120, 'city_road'),

('nagpur_zero_mile', 'nagpur_variety_square', 1.0, 200, 'city_road'),
('nagpur_variety_square', 'nagpur_zero_mile', 1.0, 200, 'city_road'),

-- Sitabuldi Connections
('nagpur_sitabuldi', 'nagpur_empress_city_mall', 0.3, 120, 'city_road'),
('nagpur_empress_city_mall', 'nagpur_sitabuldi', 0.3, 120, 'city_road'),

('nagpur_sitabuldi', 'nagpur_railway_station', 0.7, 180, 'city_road'),
('nagpur_railway_station', 'nagpur_sitabuldi', 0.7, 180, 'city_road'),

('nagpur_sitabuldi', 'nagpur_civil_lines', 1.5, 300, 'city_road'),
('nagpur_civil_lines', 'nagpur_sitabuldi', 1.5, 300, 'city_road'),

-- Railway Station to Areas
('nagpur_railway_station', 'nagpur_gandhibagh_market', 0.5, 150, 'city_road'),
('nagpur_gandhibagh_market', 'nagpur_railway_station', 0.5, 150, 'city_road'),

('nagpur_railway_station', 'nagpur_ganeshpeth_bus_stand', 0.8, 180, 'city_road'),
('nagpur_ganeshpeth_bus_stand', 'nagpur_railway_station', 0.8, 180, 'city_road'),

('nagpur_railway_station', 'nagpur_pratap_nagar', 2.5, 420, 'city_road'),
('nagpur_pratap_nagar', 'nagpur_railway_station', 2.5, 420, 'city_road'),

-- Dharampeth Area Connections
('nagpur_dharampeth', 'nagpur_ramdaspeth', 1.2, 240, 'city_road'),
('nagpur_ramdaspeth', 'nagpur_dharampeth', 1.2, 240, 'city_road'),

('nagpur_dharampeth', 'nagpur_pride_mall', 1.0, 210, 'city_road'),
('nagpur_pride_mall', 'nagpur_dharampeth', 1.0, 210, 'city_road'),

('nagpur_dharampeth', 'nagpur_dhantoli', 1.5, 300, 'city_road'),
('nagpur_dhantoli', 'nagpur_dharampeth', 1.5, 300, 'city_road'),

-- Dhantoli to West Areas
('nagpur_dhantoli', 'nagpur_trimurti_nagar', 2.3, 420, 'city_road'),
('nagpur_trimurti_nagar', 'nagpur_dhantoli', 2.3, 420, 'city_road'),

('nagpur_dhantoli', 'nagpur_eternity_mall', 1.8, 360, 'city_road'),
('nagpur_eternity_mall', 'nagpur_dhantoli', 1.8, 360, 'city_road'),

('nagpur_dhantoli', 'nagpur_itwari_railway', 1.5, 300, 'city_road'),
('nagpur_itwari_railway', 'nagpur_dhantoli', 1.5, 300, 'city_road'),

-- West Nagpur - VNIT Area
('nagpur_trimurti_nagar', 'nagpur_vnit', 1.5, 300, 'city_road'),
('nagpur_vnit', 'nagpur_trimurti_nagar', 1.5, 300, 'city_road'),

('nagpur_vnit', 'nagpur_vnit_square', 0.5, 120, 'city_road'),
('nagpur_vnit_square', 'nagpur_vnit', 0.5, 120, 'city_road'),

('nagpur_vnit', 'nagpur_rtmnu', 1.2, 240, 'city_road'),
('nagpur_rtmnu', 'nagpur_vnit', 1.2, 240, 'city_road'),

('nagpur_vnit', 'nagpur_seminary_hills', 2.0, 360, 'city_road'),
('nagpur_seminary_hills', 'nagpur_vnit', 2.0, 360, 'city_road'),

('nagpur_seminary_hills', 'nagpur_ambazari_lake', 1.8, 300, 'city_road'),
('nagpur_ambazari_lake', 'nagpur_seminary_hills', 1.8, 300, 'city_road'),

-- South Nagpur Areas
('nagpur_shankar_nagar', 'nagpur_yashodhara_nagar', 1.5, 300, 'city_road'),
('nagpur_yashodhara_nagar', 'nagpur_shankar_nagar', 1.5, 300, 'city_road'),

('nagpur_shankar_nagar', 'nagpur_ajni_railway', 2.0, 360, 'city_road'),
('nagpur_ajni_railway', 'nagpur_shankar_nagar', 2.0, 360, 'city_road'),

('nagpur_shankar_nagar', 'nagpur_alexis_hospital', 1.2, 240, 'city_road'),
('nagpur_alexis_hospital', 'nagpur_shankar_nagar', 1.2, 240, 'city_road'),

-- East Nagpur - Industrial Areas
('nagpur_ajni_railway', 'nagpur_gandhi_nagar', 1.5, 300, 'city_road'),
('nagpur_gandhi_nagar', 'nagpur_ajni_railway', 1.5, 300, 'city_road'),

('nagpur_gandhi_nagar', 'nagpur_wadi', 3.5, 600, 'city_road'),
('nagpur_wadi', 'nagpur_gandhi_nagar', 3.5, 600, 'city_road'),

('nagpur_wadi', 'nagpur_hingna', 4.2, 720, 'city_road'),
('nagpur_hingna', 'nagpur_wadi', 4.2, 720, 'city_road'),

('nagpur_hingna', 'nagpur_hingna_midc', 2.5, 420, 'city_road'),
('nagpur_hingna_midc', 'nagpur_hingna', 2.5, 420, 'city_road'),

('nagpur_hingna', 'nagpur_infotech_park', 1.8, 300, 'city_road'),
('nagpur_infotech_park', 'nagpur_hingna', 1.8, 300, 'city_road'),

-- North Nagpur Areas
('nagpur_pratap_nagar', 'nagpur_khamla', 2.0, 360, 'city_road'),
('nagpur_khamla', 'nagpur_pratap_nagar', 2.0, 360, 'city_road'),

('nagpur_khamla', 'nagpur_orange_city_hospital', 1.0, 180, 'city_road'),
('nagpur_orange_city_hospital', 'nagpur_khamla', 1.0, 180, 'city_road'),

('nagpur_khamla', 'nagpur_manish_nagar', 1.5, 300, 'city_road'),
('nagpur_manish_nagar', 'nagpur_khamla', 1.5, 300, 'city_road'),

('nagpur_manish_nagar', 'nagpur_jaripatka', 2.2, 420, 'city_road'),
('nagpur_jaripatka', 'nagpur_manish_nagar', 2.2, 420, 'city_road'),

('nagpur_jaripatka', 'nagpur_nandanvan', 1.8, 360, 'city_road'),
('nagpur_nandanvan', 'nagpur_jaripatka', 1.8, 360, 'city_road'),

('nagpur_nandanvan', 'nagpur_koradi', 8.5, 1200, 'highway'),
('nagpur_koradi', 'nagpur_nandanvan', 8.5, 1200, 'highway'),

-- Hospital Connections
('nagpur_medical_square', 'nagpur_mayo_hospital', 0.5, 120, 'city_road'),
('nagpur_mayo_hospital', 'nagpur_medical_square', 0.5, 120, 'city_road'),

('nagpur_medical_square', 'nagpur_gmch', 0.7, 150, 'city_road'),
('nagpur_gmch', 'nagpur_medical_square', 0.7, 150, 'city_road'),

('nagpur_dhantoli', 'nagpur_wockhardt_hospital', 1.2, 240, 'city_road'),
('nagpur_wockhardt_hospital', 'nagpur_dhantoli', 1.2, 240, 'city_road'),

-- Airport Connections
('nagpur_airport', 'nagpur_airport_road', 1.5, 240, 'airport_road'),
('nagpur_airport_road', 'nagpur_airport', 1.5, 240, 'airport_road'),

('nagpur_airport_road', 'nagpur_mihan', 2.8, 420, 'highway'),
('nagpur_mihan', 'nagpur_airport_road', 2.8, 420, 'highway'),

('nagpur_mihan', 'nagpur_mihan_sez', 1.2, 180, 'city_road'),
('nagpur_mihan_sez', 'nagpur_mihan', 1.2, 180, 'city_road'),

('nagpur_mihan', 'nagpur_aiims', 3.5, 540, 'highway'),
('nagpur_aiims', 'nagpur_mihan', 3.5, 540, 'highway'),

('nagpur_aiims', 'nagpur_trimurti_nagar', 4.2, 720, 'city_road'),
('nagpur_trimurti_nagar', 'nagpur_aiims', 4.2, 720, 'city_road'),

-- Ring Road Connections (Outer Nagpur)
('nagpur_ring_road_north', 'nagpur_pratap_nagar', 2.5, 420, 'highway'),
('nagpur_pratap_nagar', 'nagpur_ring_road_north', 2.5, 420, 'highway'),

('nagpur_ring_road_north', 'nagpur_ring_road_east', 5.8, 840, 'highway'),
('nagpur_ring_road_east', 'nagpur_ring_road_north', 5.8, 840, 'highway'),

('nagpur_ring_road_east', 'nagpur_wardha_road', 2.0, 300, 'highway'),
('nagpur_wardha_road', 'nagpur_ring_road_east', 2.0, 300, 'highway'),

('nagpur_ring_road_east', 'nagpur_ring_road_south', 6.2, 900, 'highway'),
('nagpur_ring_road_south', 'nagpur_ring_road_east', 6.2, 900, 'highway'),

('nagpur_ring_road_south', 'nagpur_airport_road', 3.5, 540, 'highway'),
('nagpur_airport_road', 'nagpur_ring_road_south', 3.5, 540, 'highway'),

('nagpur_ring_road_south', 'nagpur_ring_road_west', 5.5, 780, 'highway'),
('nagpur_ring_road_west', 'nagpur_ring_road_south', 5.5, 780, 'highway'),

('nagpur_ring_road_west', 'nagpur_seminary_hills', 2.8, 420, 'highway'),
('nagpur_seminary_hills', 'nagpur_ring_road_west', 2.8, 420, 'highway'),

('nagpur_ring_road_west', 'nagpur_ring_road_north', 6.0, 840, 'highway'),
('nagpur_ring_road_north', 'nagpur_ring_road_west', 6.0, 840, 'highway'),

-- Major Highway Access Points
('nagpur_wardha_road', 'nagpur_hingna', 3.2, 540, 'highway'),
('nagpur_hingna', 'nagpur_wardha_road', 3.2, 540, 'highway'),

('nagpur_kamptee_road', 'nagpur_jaripatka', 2.5, 420, 'highway'),
('nagpur_jaripatka', 'nagpur_kamptee_road', 2.5, 420, 'highway'),

('nagpur_amravati_road', 'nagpur_pratap_nagar', 1.8, 300, 'highway'),
('nagpur_pratap_nagar', 'nagpur_amravati_road', 1.8, 300, 'highway'),

('nagpur_katol_road', 'nagpur_seminary_hills', 2.0, 360, 'highway'),
('nagpur_seminary_hills', 'nagpur_katol_road', 2.0, 360, 'highway'),

-- Cross-City Main Routes
('nagpur_variety_square', 'nagpur_sadar', 1.2, 240, 'city_road'),
('nagpur_sadar', 'nagpur_variety_square', 1.2, 240, 'city_road'),

('nagpur_sadar', 'nagpur_lakadganj', 1.0, 200, 'city_road'),
('nagpur_lakadganj', 'nagpur_sadar', 1.0, 200, 'city_road'),

('nagpur_lakadganj', 'nagpur_cotton_market', 0.8, 180, 'city_road'),
('nagpur_cotton_market', 'nagpur_lakadganj', 0.8, 180, 'city_road'),

('nagpur_cotton_market', 'nagpur_itwari_railway', 1.5, 300, 'city_road'),
('nagpur_itwari_railway', 'nagpur_cotton_market', 1.5, 300, 'city_road'),

-- Market Connections
('nagpur_itwari_market', 'nagpur_itwari_railway', 0.3, 90, 'city_road'),
('nagpur_itwari_railway', 'nagpur_itwari_market', 0.3, 90, 'city_road'),

('nagpur_sadar_market', 'nagpur_sadar', 0.2, 60, 'city_road'),
('nagpur_sadar', 'nagpur_sadar_market', 0.2, 60, 'city_road'),

-- Connecting Zero Mile to outer areas
('nagpur_zero_mile', 'nagpur_shankar_nagar', 3.5, 600, 'city_road'),
('nagpur_shankar_nagar', 'nagpur_zero_mile', 3.5, 600, 'city_road'),

('nagpur_zero_mile', 'nagpur_dharampeth', 2.2, 420, 'city_road'),
('nagpur_dharampeth', 'nagpur_zero_mile', 2.2, 420, 'city_road'),

('nagpur_zero_mile', 'nagpur_civil_lines', 2.8, 480, 'city_road'),
('nagpur_civil_lines', 'nagpur_zero_mile', 2.8, 480, 'city_road');

-- ==================== VNIT GATE TO SHANKAR NAGAR - DETAILED ROAD NETWORK ====================
-- Adding granular road nodes for accurate routing between VNIT and Shankar Nagar
-- Following actual Nagpur roads: South Ambazari Road → Law College Square → Central Avenue

-- Additional road junction nodes
INSERT INTO graph_nodes (node_id, name, latitude, longitude, node_type) VALUES
-- VNIT Area (South West Nagpur)
('nagpur_vnit_gate', 'VNIT Main Gate', 21.1250, 79.0508, 'landmark'),
('nagpur_congress_nagar', 'Congress Nagar Chowk', 21.1280, 79.0550, 'junction'),
('nagpur_law_college_square', 'Law College Square', 21.1305, 79.0620, 'junction'),
('nagpur_ambazari_chowk', 'Ambazari Chowk', 21.1200, 79.0480, 'junction'),
('nagpur_ambazari_garden', 'Ambazari Garden Junction', 21.1180, 79.0520, 'junction'),

-- Route connecting VNIT to Central Nagpur
('nagpur_central_avenue_west', 'Central Avenue West', 21.1330, 79.0700, 'junction'),
('nagpur_laxmi_bhavan_square', 'Laxmi Bhavan Square', 21.1350, 79.0750, 'junction'),
('nagpur_ram_nagar_square', 'Ram Nagar Square', 21.1340, 79.0780, 'junction'),
('nagpur_panchsheel_square', 'Panchsheel Square', 21.1320, 79.0820, 'junction'),
('nagpur_laxmi_nagar_chowk', 'Laxmi Nagar Chowk', 21.1310, 79.0840, 'junction'),

-- Alternative route via Ring Road
('nagpur_sakkardara_square', 'Sakkardara Square', 21.1150, 79.0650, 'junction'),
('nagpur_bajaj_nagar_square', 'Bajaj Nagar Square', 21.1250, 79.0700, 'junction')
ON CONFLICT (node_id) DO NOTHING;

-- Road connections from VNIT Gate to Shankar Nagar (via Central Avenue - shortest route)
INSERT INTO graph_edges (from_node_id, to_node_id, distance, duration, road_type) VALUES
-- VNIT Gate connections
('nagpur_vnit_gate', 'nagpur_vnit', 0.3, 60, 'campus_road'),
('nagpur_vnit', 'nagpur_vnit_gate', 0.3, 60, 'campus_road'),

('nagpur_vnit_gate', 'nagpur_congress_nagar', 0.5, 120, 'city_road'),
('nagpur_congress_nagar', 'nagpur_vnit_gate', 0.5, 120, 'city_road'),

('nagpur_vnit_gate', 'nagpur_ambazari_chowk', 0.6, 150, 'city_road'),
('nagpur_ambazari_chowk', 'nagpur_vnit_gate', 0.6, 150, 'city_road'),

-- Congress Nagar to Law College (South Ambazari Road)
('nagpur_congress_nagar', 'nagpur_law_college_square', 0.9, 180, 'city_road'),
('nagpur_law_college_square', 'nagpur_congress_nagar', 0.9, 180, 'city_road'),

-- Alternative: Ambazari route
('nagpur_ambazari_chowk', 'nagpur_ambazari_garden', 0.5, 120, 'city_road'),
('nagpur_ambazari_garden', 'nagpur_ambazari_chowk', 0.5, 120, 'city_road'),

('nagpur_ambazari_garden', 'nagpur_sakkardara_square', 1.5, 300, 'city_road'),
('nagpur_sakkardara_square', 'nagpur_ambazari_garden', 1.5, 300, 'city_road'),

-- Law College to Central Avenue
('nagpur_law_college_square', 'nagpur_central_avenue_west', 1.0, 210, 'city_road'),
('nagpur_central_avenue_west', 'nagpur_law_college_square', 1.0, 210, 'city_road'),

-- Central Avenue (main route towards Shankar Nagar)
('nagpur_central_avenue_west', 'nagpur_laxmi_bhavan_square', 0.6, 150, 'main_road'),
('nagpur_laxmi_bhavan_square', 'nagpur_central_avenue_west', 0.6, 150, 'main_road'),

('nagpur_laxmi_bhavan_square', 'nagpur_ram_nagar_square', 0.4, 90, 'main_road'),
('nagpur_ram_nagar_square', 'nagpur_laxmi_bhavan_square', 0.4, 90, 'main_road'),

('nagpur_ram_nagar_square', 'nagpur_panchsheel_square', 0.5, 120, 'main_road'),
('nagpur_panchsheel_square', 'nagpur_ram_nagar_square', 0.5, 120, 'main_road'),

('nagpur_panchsheel_square', 'nagpur_laxmi_nagar_chowk', 0.3, 60, 'city_road'),
('nagpur_laxmi_nagar_chowk', 'nagpur_panchsheel_square', 0.3, 60, 'city_road'),

-- Final stretch to Shankar Nagar
('nagpur_laxmi_nagar_chowk', 'nagpur_shankar_nagar', 0.2, 45, 'city_road'),
('nagpur_shankar_nagar', 'nagpur_laxmi_nagar_chowk', 0.2, 45, 'city_road'),

-- Alternative route connections
('nagpur_sakkardara_square', 'nagpur_bajaj_nagar_square', 1.2, 240, 'city_road'),
('nagpur_bajaj_nagar_square', 'nagpur_sakkardara_square', 1.2, 240, 'city_road'),

('nagpur_bajaj_nagar_square', 'nagpur_central_avenue_west', 0.8, 180, 'city_road'),
('nagpur_central_avenue_west', 'nagpur_bajaj_nagar_square', 0.8, 180, 'city_road'),

-- Connect to existing Dharampeth network
('nagpur_laxmi_bhavan_square', 'nagpur_dharampeth', 0.5, 120, 'city_road'),
('nagpur_dharampeth', 'nagpur_laxmi_bhavan_square', 0.5, 120, 'city_road'),

-- Connect Panchsheel to Medical Square (towards city center)
('nagpur_panchsheel_square', 'nagpur_medical_square', 1.2, 240, 'city_road'),
('nagpur_medical_square', 'nagpur_panchsheel_square', 1.2, 240, 'city_road');

-- ==================== VERIFICATION ====================

SELECT 'Nagpur city network added successfully!' as status;

-- Count Nagpur nodes
SELECT 'Total Nagpur nodes:' as info, COUNT(*) as count 
FROM graph_nodes 
WHERE node_id LIKE 'nagpur_%';

-- Count Nagpur edges
SELECT 'Total Nagpur edges:' as info, COUNT(*) as count 
FROM graph_edges 
WHERE from_node_id LIKE 'nagpur_%';

-- Sample routes within Nagpur
SELECT 
    'Sample Nagpur routes:' as info,
    COUNT(DISTINCT from_node_id) as from_locations,
    COUNT(DISTINCT to_node_id) as to_locations
FROM graph_edges 
WHERE from_node_id LIKE 'nagpur_%';

-- Popular routes
SELECT 
    n1.name as from_location,
    n2.name as to_location,
    e.distance as distance_km,
    ROUND(e.duration / 60.0, 1) as duration_mins
FROM graph_edges e
JOIN graph_nodes n1 ON e.from_node_id = n1.node_id
JOIN graph_nodes n2 ON e.to_node_id = n2.node_id
WHERE e.from_node_id LIKE 'nagpur_%'
AND e.from_node_id IN (
    'nagpur_zero_mile', 'nagpur_railway_station', 
    'nagpur_airport', 'nagpur_sitabuldi'
)
ORDER BY e.distance
LIMIT 10;