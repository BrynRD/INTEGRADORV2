-- =============================================================================
-- PROJECT:  ImprimePe - Production Management System
-- FILE:     imprimepe_seed.sql
-- PURPOSE:  Sample data for development and testing
--
-- HOW TO USE:
--   Run AFTER imprimepe_schema.sql
--   Execute in MySQL Workbench: Ctrl+Shift+Enter
-- =============================================================================

USE imprimepe_db;

-- Temporarily disable FK checks so we can insert in any order if needed
SET FOREIGN_KEY_CHECKS = 0;


-- =============================================================================
-- 1. CLIENTS
-- =============================================================================
INSERT INTO clients (ruc, company_name, contact_name, email, phone, address, city) VALUES
('20512345671', 'Distribuidora El Sol S.A.C.',      'Carlos Quispe',    'carlos@elsol.pe',       '987654321', 'Av. Arequipa 1234',    'Lima'),
('20598765431', 'Agencia Creativa Norte E.I.R.L.',  'Lucía Fernández',  'lucia@agenortePE.com',  '965432187', 'Jr. Callao 456',       'Trujillo'),
('20567891231', 'Instituto Educativo San Marcos',   'Pedro Vásquez',    'pedro@isanmarcos.edu',  '912345678', 'Calle Los Pinos 789',  'Lima'),
('20534512341', 'Supermercados Andinos S.A.',        'Ana Torres',       'ana.torres@andinosSA.com','998877665','Av. La Marina 567',  'Lima'),
('20576543211', 'Constructora Los Andes S.R.L.',    'Jorge Mamani',     'jmamani@losandes.pe',   '956789012', 'Av. Industrial 890',   'Arequipa');


-- =============================================================================
-- 2. PRODUCTION STAGES
-- Defines the workflow every order follows (in sequence)
-- =============================================================================
INSERT INTO production_stages (name, description, sequence_order, estimated_duration_hours) VALUES
('Order Review',      'Validate order specifications and confirm with client before starting',   1,  1.00),
('Design & Prepress', 'Create or adjust design files, color separation, plate preparation',      2,  4.00),
('Proof Approval',    'Send proof to client for approval before mass printing',                  3,  2.00),
('Printing',          'Actual printing on the press or digital machine',                         4,  6.00),
('Cutting & Trimming','Trim printed sheets to final dimensions using guillotine/cutter',         5,  2.00),
('Finishing',         'Post-print processes: lamination, UV coating, folding, binding, etc.',    6,  3.00),
('Quality Control',   'Inspect final product for defects, color accuracy, dimensions',           7,  1.50),
('Packaging',         'Package finished products safely for transport or pickup',                8,  1.00),
('Delivery',          'Deliver order to client or notify them it is ready for pickup',           9,  2.00);


-- =============================================================================
-- 3. MACHINES
-- =============================================================================
INSERT INTO machines (code, name, machine_type, brand, model, capacity_per_hour, status, purchase_date) VALUES
('OFF-01', 'Offset Press Heidelberg A1',   'offset_press',    'Heidelberg', 'SpeedMaster CD 102',  10000, 'available',   '2019-03-15'),
('OFF-02', 'Offset Press Komori B2',       'offset_press',    'Komori',     'Lithrone G40',         8000, 'available',   '2021-06-20'),
('DIG-01', 'Digital Printer Xerox 1',      'digital_printer', 'Xerox',      'iGen 5 Press',         3000, 'available',   '2022-01-10'),
('DIG-02', 'Digital Printer HP Indigo',    'digital_printer', 'HP',         'Indigo 100K',          2500, 'in_use',      '2023-08-05'),
('LGF-01', 'Large Format Roland',          'large_format',    'Roland',     'VersaCAMM VS-640',      200, 'available',   '2020-11-30'),
('CUT-01', 'Guillotine Polar 115',         'cutter',          'Polar',      'Mohr 115',             5000, 'available',   '2018-07-22'),
('LAM-01', 'Laminator SEAL 65',            'laminator',       'SEAL',       'Image Pro 65',         1000, 'maintenance', '2020-04-18');


-- =============================================================================
-- 4. OPERATORS
-- =============================================================================
INSERT INTO operators (employee_code, first_name, last_name, email, phone, specialization, status, hired_at) VALUES
('EMP-001', 'Roberto',   'Huanca',    'r.huanca@imprimepe.pe',    '951234567', 'offset',       'active',   '2018-03-01'),
('EMP-002', 'María',     'Ccopa',     'm.ccopa@imprimepe.pe',     '962345678', 'digital',      'active',   '2020-06-15'),
('EMP-003', 'Luis',      'Apaza',     'l.apaza@imprimepe.pe',     '973456789', 'prepress',     'active',   '2019-01-10'),
('EMP-004', 'Carmen',    'Quispe',    'c.quispe@imprimepe.pe',    '984567890', 'finishing',    'active',   '2021-09-20'),
('EMP-005', 'Marcos',    'Soto',      'm.soto@imprimepe.pe',      '995678901', 'large_format', 'active',   '2022-02-28'),
('EMP-006', 'Elena',     'Paredes',   'e.paredes@imprimepe.pe',   '906789012', 'general',      'on_leave', '2017-05-14');


-- =============================================================================
-- 5. INVENTORY MATERIALS
-- =============================================================================
INSERT INTO inventory_materials (code, name, category, unit_of_measure, current_stock, minimum_stock, unit_cost, supplier) VALUES
('PAP-BOND-A4-80',   'Bond Paper A4 80gr',           'paper',    'sheets', 50000.00,  5000.00,  0.05,   'Papelería Andina S.A.'),
('PAP-COUCH-A3-150', 'Couche Paper A3 150gr',        'paper',    'sheets', 20000.00,  2000.00,  0.18,   'Papelería Andina S.A.'),
('PAP-COUCH-A4-300', 'Couche Card A4 300gr',         'paper',    'sheets',  8000.00,  1000.00,  0.35,   'Papelería Andina S.A.'),
('PAP-BANNER-510',   'Banner Vinyl 510gr',           'substrate','meters',   500.00,   100.00,  8.50,   'Viniles Lima E.I.R.L.'),
('INK-CYAN-OFF',     'Offset Ink Cyan 1kg',          'ink',      'kg',       45.00,    10.00, 35.00,   'Tintas Gráficas S.A.C.'),
('INK-MAG-OFF',      'Offset Ink Magenta 1kg',       'ink',      'kg',       42.00,    10.00, 35.00,   'Tintas Gráficas S.A.C.'),
('INK-YEL-OFF',      'Offset Ink Yellow 1kg',        'ink',      'kg',       38.00,    10.00, 35.00,   'Tintas Gráficas S.A.C.'),
('INK-BLK-OFF',      'Offset Ink Black 1kg',         'ink',      'kg',       60.00,    15.00, 28.00,   'Tintas Gráficas S.A.C.'),
('LAM-MATT-R',       'Matte Laminate Roll 650mm',    'laminate', 'meters',  200.00,    30.00,  4.20,   'Laminados del Perú S.R.L.'),
('LAM-GLOSS-R',      'Glossy Laminate Roll 650mm',   'laminate', 'meters',  180.00,    30.00,  3.80,   'Laminados del Perú S.R.L.');


-- =============================================================================
-- 6. ORDERS
-- =============================================================================
INSERT INTO orders (order_number, client_id, status, priority, print_type, estimated_delivery_date, total_amount, notes) VALUES
-- Delivered order (on time)
('ORD-2026-001', 1, 'delivered',     'normal', 'offset',  '2026-03-20', 4500.00,  'Full color catalog, 4+4, couche 150gr'),
-- In production, urgent
('ORD-2026-002', 2, 'in_production', 'urgent', 'digital', '2026-04-10', 1200.00,  'Event flyers — tight deadline, client approved proof'),
-- DELAYED: deadline was yesterday and still in production
('ORD-2026-003', 3, 'in_production', 'high',   'offset',  '2026-04-07', 8750.00,  'Annual report 200 pages, perfect binding'),
-- Just confirmed, not started yet
('ORD-2026-004', 4, 'confirmed',     'normal', 'digital', '2026-04-20',  650.00,  'Price tags and shelf labels'),
-- Large format banners
('ORD-2026-005', 5, 'in_production', 'normal', 'large_format', '2026-04-15', 2300.00, 'Construction site banners and safety signs');


-- =============================================================================
-- 7. ORDER ITEMS
-- =============================================================================
INSERT INTO order_items (order_id, product_name, product_type, quantity, width_cm, height_cm, paper_type, colors, finishing, unit_price, subtotal) VALUES
-- ORD-2026-001 items
(1, 'Product Catalog 2026',     'catalog',       500,  21.0, 29.7, 'Couche 150gr', '4+4', 'Matte lamination cover + saddle stitch', 9.00,  4500.00),
-- ORD-2026-002 items
(2, 'Event Flyer A5',           'flyer',        2000,  14.8, 21.0, 'Couche 150gr', '4+0', 'None',                                   0.60,  1200.00),
-- ORD-2026-003 items
(3, 'Annual Report 2025',       'catalog',       200,  21.0, 29.7, 'Bond 90gr interior + Couche 300gr cover', '4+4', 'Perfect binding + spot UV cover', 43.75, 8750.00),
-- ORD-2026-004 items
(4, 'Price Tag 10x5cm',         'label',        5000,  10.0,  5.0, 'Couche 300gr', '4+0', 'Die cut',                                0.08,   400.00),
(4, 'Shelf Strip 60x10cm',      'label',         500,  60.0, 10.0, 'Couche 150gr', '4+0', 'None',                                   0.50,   250.00),
-- ORD-2026-005 items
(5, 'Construction Banner 3x1m', 'banner',         10, 300.0,100.0, 'Banner Vinyl 510gr', '4+0', 'Eyelets every 50cm',              180.00, 1800.00),
(5, 'Safety Sign A2',           'poster',         20,  42.0, 59.4, 'Banner Vinyl 510gr', '4+0', 'Laminated + eyelets',             25.00,   500.00);


-- =============================================================================
-- 8. ORDER TRACKING (the workflow history)
-- =============================================================================

-- ORD-2026-001: DELIVERED — all stages completed
INSERT INTO order_tracking (order_id, stage_id, operator_id, machine_id, status, started_at, completed_at, notes) VALUES
(1, 1, 3, NULL,  'completed', '2026-03-10 08:00:00', '2026-03-10 09:00:00', 'Specs verified with client'),
(1, 2, 3, NULL,  'completed', '2026-03-10 09:30:00', '2026-03-11 14:00:00', 'Files prepared in InDesign, plates made'),
(1, 3, 3, NULL,  'completed', '2026-03-11 15:00:00', '2026-03-12 10:00:00', 'Client approved digital proof via email'),
(1, 4, 1, 1,     'completed', '2026-03-13 08:00:00', '2026-03-14 16:00:00', 'Printed on Heidelberg OFF-01, 4 colors'),
(1, 5, 4, 6,     'completed', '2026-03-15 08:00:00', '2026-03-15 11:00:00', 'Trimmed to A4 format'),
(1, 6, 4, 7,     'completed', '2026-03-15 13:00:00', '2026-03-16 16:00:00', 'Matte lamination applied'),
(1, 7, 3, NULL,  'completed', '2026-03-17 08:00:00', '2026-03-17 10:00:00', 'All 500 catalogs passed QC'),
(1, 8, 4, NULL,  'completed', '2026-03-17 11:00:00', '2026-03-17 13:00:00', 'Packed in boxes of 50 units'),
(1, 9, NULL, NULL,'completed','2026-03-18 09:00:00', '2026-03-18 14:00:00', 'Delivered to client warehouse on time');

-- ORD-2026-002: IN PRODUCTION — currently in Printing stage
INSERT INTO order_tracking (order_id, stage_id, operator_id, machine_id, status, started_at, completed_at, notes) VALUES
(2, 1, 3, NULL,  'completed', '2026-04-01 08:00:00', '2026-04-01 09:00:00', 'Urgent — fast tracked'),
(2, 2, 3, NULL,  'completed', '2026-04-01 09:30:00', '2026-04-01 13:00:00', 'Received client files, minor adjustments'),
(2, 3, 3, NULL,  'completed', '2026-04-01 14:00:00', '2026-04-02 10:00:00', 'Client approved by WhatsApp'),
(2, 4, 2, 4,     'in_progress','2026-04-02 11:00:00', NULL,                 'Printing on HP Indigo DIG-02');

-- ORD-2026-003: DELAYED — stuck in Printing, past deadline (2026-04-07)
INSERT INTO order_tracking (order_id, stage_id, operator_id, machine_id, status, started_at, completed_at, notes) VALUES
(3, 1, 3, NULL,  'completed',  '2026-03-20 08:00:00', '2026-03-20 09:30:00', 'Reviewed and confirmed'),
(3, 2, 3, NULL,  'completed',  '2026-03-20 10:00:00', '2026-03-24 17:00:00', '200 page layout took longer than planned'),
(3, 3, 3, NULL,  'completed',  '2026-03-25 09:00:00', '2026-03-27 11:00:00', 'Client requested 3 rounds of revisions'),
(3, 4, 1, 1,     'in_progress','2026-04-03 08:00:00', NULL,                  'Machine OFF-01 had jam on day 2, delayed');

-- ORD-2026-005: IN PRODUCTION — large format, currently in printing
INSERT INTO order_tracking (order_id, stage_id, operator_id, machine_id, status, started_at, completed_at, notes) VALUES
(5, 1, 3, NULL,  'completed',  '2026-04-05 08:00:00', '2026-04-05 09:00:00', 'Specs and dimensions confirmed'),
(5, 2, 5, NULL,  'completed',  '2026-04-05 09:30:00', '2026-04-06 12:00:00', 'Files set up for large format RIP'),
(5, 4, 5, 5,     'in_progress','2026-04-06 13:00:00', NULL,                  'Printing on Roland LGF-01');


-- =============================================================================
-- 9. PRODUCTION SCHEDULE (future planning)
-- =============================================================================
INSERT INTO production_schedule (order_id, stage_id, machine_id, operator_id, scheduled_start, scheduled_end, actual_start, status, notes) VALUES
-- ORD-2026-002: remaining stages after printing
(2, 5, 6, 4, '2026-04-09 08:00:00', '2026-04-09 10:00:00', NULL, 'scheduled', 'Cut A5 format after printing done'),
(2, 7, NULL, 3, '2026-04-09 11:00:00', '2026-04-09 12:30:00', NULL, 'scheduled', 'QC before packaging'),
(2, 8, NULL, 4, '2026-04-09 13:00:00', '2026-04-09 14:00:00', NULL, 'scheduled', 'Pack in bundles of 100'),
(2, 9, NULL, NULL, '2026-04-10 09:00:00', '2026-04-10 12:00:00', NULL, 'scheduled', 'Deliver before noon to meet deadline'),

-- ORD-2026-003: recovery schedule — rescheduled after machine jam
(3, 4, 2, 1, '2026-04-08 08:00:00', '2026-04-09 17:00:00', '2026-04-08 08:30:00', 'in_progress', 'Switched to Komori OFF-02, running now'),
(3, 5, 6, 4, '2026-04-10 08:00:00', '2026-04-10 11:00:00', NULL, 'scheduled', 'Cut after printing completes'),
(3, 6, NULL, 4, '2026-04-10 12:00:00', '2026-04-11 12:00:00', NULL, 'scheduled', 'Perfect binding — outsourced to bindery'),

-- ORD-2026-004: not started, all stages scheduled
(4, 1, NULL, 3, '2026-04-11 08:00:00', '2026-04-11 09:00:00', NULL, 'scheduled', 'Review label specs'),
(4, 2, NULL, 3, '2026-04-11 09:00:00', '2026-04-11 13:00:00', NULL, 'scheduled', 'Prepare print-ready files'),
(4, 4, 3, 2, '2026-04-14 08:00:00', '2026-04-14 14:00:00', NULL, 'scheduled', 'Print on Xerox DIG-01');


-- =============================================================================
-- 10. INVENTORY MOVEMENTS
-- =============================================================================
INSERT INTO inventory_movements (material_id, movement_type, quantity, unit_cost, reference_type, reference_id, operator_id, notes) VALUES
-- Initial stock entries (purchasing)
(1, 'entry', 50000, 0.05, 'purchase_order', NULL, NULL, 'Initial stock — Bond Paper A4 80gr'),
(2, 'entry', 20000, 0.18, 'purchase_order', NULL, NULL, 'Initial stock — Couche A3 150gr'),
(3, 'entry',  8000, 0.35, 'purchase_order', NULL, NULL, 'Initial stock — Couche Card 300gr'),
(4, 'entry',   500, 8.50, 'purchase_order', NULL, NULL, 'Initial stock — Banner Vinyl'),
(5, 'entry',    45, 35.00,'purchase_order', NULL, NULL, 'Initial stock — Offset Ink Cyan'),
(6, 'entry',    42, 35.00,'purchase_order', NULL, NULL, 'Initial stock — Offset Ink Magenta'),
(7, 'entry',    38, 35.00,'purchase_order', NULL, NULL, 'Initial stock — Offset Ink Yellow'),
(8, 'entry',    60, 28.00,'purchase_order', NULL, NULL, 'Initial stock — Offset Ink Black'),
(9, 'entry',   200, 4.20, 'purchase_order', NULL, NULL, 'Initial stock — Matte Laminate Roll'),
(10,'entry',   180, 3.80, 'purchase_order', NULL, NULL, 'Initial stock — Glossy Laminate Roll'),

-- Consumption for ORD-2026-001 (catalog, already delivered)
(2, 'exit',  520, 0.18, 'production_order', 1, 1, 'Couche 150gr sheets for catalog ORD-2026-001 (+5% waste)'),
(5, 'exit',  0.8, 35.00,'production_order', 1, 1, 'Cyan ink for ORD-2026-001'),
(6, 'exit',  0.7, 35.00,'production_order', 1, 1, 'Magenta ink for ORD-2026-001'),
(7, 'exit',  0.6, 35.00,'production_order', 1, 1, 'Yellow ink for ORD-2026-001'),
(8, 'exit',  0.5, 28.00,'production_order', 1, 1, 'Black ink for ORD-2026-001'),
(9, 'exit',   25, 4.20, 'production_order', 1, 4, 'Matte laminate for catalog covers'),
(2, 'waste',  15, 0.18, 'production_order', 1, 1, 'Spoiled sheets during makeready'),

-- Consumption for ORD-2026-002 (in progress)
(2, 'exit', 2100, 0.18, 'production_order', 2, 2, 'Couche 150gr for event flyer ORD-2026-002');


-- Re-enable FK checks
SET FOREIGN_KEY_CHECKS = 1;


-- =============================================================================
-- END OF SEED DATA
-- =============================================================================
