-- =============================================================================
-- PROJECT:  ImprimePe - Production Management System
-- DATABASE: imprimepe_db
-- VERSION:  1.0
-- DATE:     2026-04-08
-- AUTHOR:   ImprimePe Dev Team
--
-- DESCRIPTION:
--   Full MySQL database schema for a printing company production management
--   system. Tracks clients, orders, production stages, machines, operators,
--   scheduling, and inventory.
--
-- HOW TO USE:
--   1. Open MySQL Workbench
--   2. Open a new SQL tab
--   3. Paste or open this file
--   4. Execute with Ctrl+Shift+Enter (run entire script)
-- =============================================================================


-- =============================================================================
-- STEP 1: CREATE AND SELECT THE DATABASE
-- =============================================================================

-- Drop the database if it already exists (useful when re-running during dev)
DROP DATABASE IF EXISTS imprimepe_db;

-- Create a fresh database using UTF-8 encoding to support all characters
CREATE DATABASE imprimepe_db
    CHARACTER SET utf8mb4
    COLLATE utf8mb4_unicode_ci
    COMMENT 'ImprimePe Production Management System';

-- Tell MySQL to use this database for all following statements
USE imprimepe_db;


-- =============================================================================
-- STEP 2: CREATE TABLES
-- Order matters! Tables with no foreign keys go first.
-- Tables that reference other tables go after.
-- =============================================================================


-- -----------------------------------------------------------------------------
-- TABLE: clients
-- PURPOSE: Stores all customers who place printing orders with ImprimePe.
-- RELATIONSHIPS:
--   - One client can have MANY orders (1:N with orders table)
-- -----------------------------------------------------------------------------
CREATE TABLE clients (
    id              INT UNSIGNED    NOT NULL AUTO_INCREMENT  COMMENT 'Unique identifier for each client (auto-generated)',
    ruc             VARCHAR(11)     NOT NULL                 COMMENT 'Peruvian tax ID (RUC) - must be unique per company',
    company_name    VARCHAR(150)    NOT NULL                 COMMENT 'Official name of the client company',
    contact_name    VARCHAR(100)    NOT NULL                 COMMENT 'Name of the main contact person at the client',
    email           VARCHAR(120)    NOT NULL                 COMMENT 'Contact email for sending quotes and invoices',
    phone           VARCHAR(20)     NOT NULL                 COMMENT 'Contact phone number',
    address         VARCHAR(255)        NULL                 COMMENT 'Physical address of the client (optional)',
    city            VARCHAR(80)         NULL                 COMMENT 'City where the client is located',
    is_active       TINYINT(1)      NOT NULL DEFAULT 1       COMMENT '1 = active client, 0 = inactive/deleted client',
    created_at      DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP         COMMENT 'Timestamp when this record was created',
    updated_at      DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP
                                             ON UPDATE CURRENT_TIMESTAMP      COMMENT 'Timestamp when this record was last modified',

    -- PRIMARY KEY: uniquely identifies each row in this table
    PRIMARY KEY (id),

    -- UNIQUE: no two clients can share the same RUC
    UNIQUE KEY uq_clients_ruc (ruc),

    -- INDEX: speeds up searches by email (e.g. login lookups)
    INDEX idx_clients_email (email)

) ENGINE=InnoDB
  COMMENT='Stores all clients (customers) of ImprimePe printing company';


-- -----------------------------------------------------------------------------
-- TABLE: production_stages
-- PURPOSE: A catalog (lookup table) of all stages an order goes through.
--          Examples: "Design Review", "Pre-press", "Printing", "Cutting",
--                    "Lamination", "Quality Control", "Delivery".
-- RELATIONSHIPS:
--   - Referenced by order_tracking and production_schedule
-- NOTE:
--   This is a STATIC table — rows are inserted once and rarely changed.
--   The sequence_order column defines the typical flow from start to finish.
-- -----------------------------------------------------------------------------
CREATE TABLE production_stages (
    id                          INT UNSIGNED    NOT NULL AUTO_INCREMENT  COMMENT 'Unique identifier for each stage',
    name                        VARCHAR(80)     NOT NULL                 COMMENT 'Human-readable name of the stage (e.g. "Printing", "Cutting")',
    description                 TEXT                NULL                 COMMENT 'Detailed explanation of what happens in this stage',
    sequence_order              TINYINT UNSIGNED NOT NULL                COMMENT 'Defines the default order stages should happen (1=first, 10=last)',
    estimated_duration_hours    DECIMAL(5,2)    NOT NULL DEFAULT 1.00    COMMENT 'Typical time this stage takes in hours (used for planning)',
    is_active                   TINYINT(1)      NOT NULL DEFAULT 1       COMMENT '1 = this stage is currently in use, 0 = deprecated',

    PRIMARY KEY (id),

    -- Prevent duplicate stage names
    UNIQUE KEY uq_stages_name (name),

    -- Index for sorting stages by their sequence
    INDEX idx_stages_sequence (sequence_order)

) ENGINE=InnoDB
  COMMENT='Catalog of all production stages an order passes through (e.g. Design, Printing, Cutting)';


-- -----------------------------------------------------------------------------
-- TABLE: machines
-- PURPOSE: Represents every physical machine available in the print shop.
--          Used to schedule production and track machine workloads.
-- RELATIONSHIPS:
--   - Referenced by production_schedule and order_tracking
-- -----------------------------------------------------------------------------
CREATE TABLE machines (
    id                  INT UNSIGNED    NOT NULL AUTO_INCREMENT  COMMENT 'Unique identifier for each machine',
    code                VARCHAR(20)     NOT NULL                 COMMENT 'Short internal code for the machine (e.g. "OFF-01", "DIG-02")',
    name                VARCHAR(100)    NOT NULL                 COMMENT 'Descriptive name of the machine (e.g. "Offset Press Heidelberg")',
    machine_type        ENUM(
                            'offset_press',
                            'digital_printer',
                            'large_format',
                            'cutter',
                            'laminator',
                            'folder',
                            'other'
                        )               NOT NULL                 COMMENT 'Category of machine — determines what jobs it can handle',
    brand               VARCHAR(80)         NULL                 COMMENT 'Manufacturer brand (e.g. Heidelberg, Epson, Roland)',
    model               VARCHAR(80)         NULL                 COMMENT 'Specific model name or number',
    capacity_per_hour   INT UNSIGNED    NOT NULL DEFAULT 0       COMMENT 'How many units (pages/sheets) this machine can process per hour',
    status              ENUM(
                            'available',
                            'in_use',
                            'maintenance',
                            'inactive'
                        )               NOT NULL DEFAULT 'available' COMMENT 'Current status of the machine',
    purchase_date       DATE                NULL                 COMMENT 'Date the machine was acquired (for asset tracking)',
    notes               TEXT                NULL                 COMMENT 'Additional notes about the machine (maintenance history, limitations, etc.)',
    created_at          DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP  COMMENT 'When this machine record was created',

    PRIMARY KEY (id),
    UNIQUE KEY uq_machines_code (code),
    INDEX idx_machines_status (status),
    INDEX idx_machines_type (machine_type)

) ENGINE=InnoDB
  COMMENT='Physical machines in the print shop used for production scheduling';


-- -----------------------------------------------------------------------------
-- TABLE: operators
-- PURPOSE: Stores the employees (operators/technicians) who operate machines
--          and work on production stages.
-- RELATIONSHIPS:
--   - Referenced by production_schedule, order_tracking, inventory_movements
-- -----------------------------------------------------------------------------
CREATE TABLE operators (
    id              INT UNSIGNED    NOT NULL AUTO_INCREMENT  COMMENT 'Unique identifier for each operator',
    employee_code   VARCHAR(20)     NOT NULL                 COMMENT 'Internal employee ID (e.g. "EMP-001")',
    first_name      VARCHAR(80)     NOT NULL                 COMMENT 'First name of the operator',
    last_name       VARCHAR(80)     NOT NULL                 COMMENT 'Last name of the operator',
    email           VARCHAR(120)        NULL                 COMMENT 'Work email address',
    phone           VARCHAR(20)         NULL                 COMMENT 'Contact phone number',
    specialization  ENUM(
                        'offset',
                        'digital',
                        'large_format',
                        'finishing',
                        'prepress',
                        'general'
                    )               NOT NULL DEFAULT 'general' COMMENT 'Main area of expertise for this operator',
    status          ENUM(
                        'active',
                        'inactive',
                        'on_leave'
                    )               NOT NULL DEFAULT 'active'  COMMENT 'Current employment status',
    hired_at        DATE                NULL                 COMMENT 'Date the operator was hired',
    created_at      DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP  COMMENT 'When this record was created',
    updated_at      DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP
                                             ON UPDATE CURRENT_TIMESTAMP COMMENT 'When this record was last updated',

    PRIMARY KEY (id),
    UNIQUE KEY uq_operators_employee_code (employee_code),
    UNIQUE KEY uq_operators_email (email),
    INDEX idx_operators_status (status)

) ENGINE=InnoDB
  COMMENT='Employees and operators who work on production tasks and machines';


-- -----------------------------------------------------------------------------
-- TABLE: inventory_materials
-- PURPOSE: Master catalog of all raw materials used in production.
--          Examples: paper types, inks, laminates, adhesives.
-- RELATIONSHIPS:
--   - Referenced by inventory_movements
-- NOTE:
--   This table stores the CURRENT stock level. Every time materials are
--   used or received, a record is inserted in inventory_movements, and
--   current_stock in this table is updated accordingly.
-- -----------------------------------------------------------------------------
CREATE TABLE inventory_materials (
    id              INT UNSIGNED        NOT NULL AUTO_INCREMENT  COMMENT 'Unique identifier for each material',
    code            VARCHAR(30)         NOT NULL                 COMMENT 'Internal material code (e.g. "PAP-A4-80G")',
    name            VARCHAR(150)        NOT NULL                 COMMENT 'Descriptive name of the material (e.g. "Bond Paper A4 80gr")',
    description     TEXT                    NULL                 COMMENT 'Detailed description, specifications, or notes',
    category        ENUM(
                        'paper',
                        'ink',
                        'laminate',
                        'adhesive',
                        'substrate',
                        'chemical',
                        'packaging',
                        'other'
                    )                   NOT NULL                 COMMENT 'Type/category of the material',
    unit_of_measure VARCHAR(20)         NOT NULL                 COMMENT 'Unit used to measure this material (e.g. "sheets", "liters", "kg", "rolls")',
    current_stock   DECIMAL(12,2)       NOT NULL DEFAULT 0.00    COMMENT 'Current quantity available in the warehouse',
    minimum_stock   DECIMAL(12,2)       NOT NULL DEFAULT 0.00    COMMENT 'Minimum acceptable stock level — alerts are triggered below this',
    unit_cost       DECIMAL(10,2)       NOT NULL DEFAULT 0.00    COMMENT 'Cost per unit in Peruvian Soles (PEN)',
    supplier        VARCHAR(150)            NULL                 COMMENT 'Main supplier name for this material',
    is_active       TINYINT(1)          NOT NULL DEFAULT 1       COMMENT '1 = material is in use, 0 = discontinued',
    created_at      DATETIME            NOT NULL DEFAULT CURRENT_TIMESTAMP  COMMENT 'When this material was added to the catalog',
    updated_at      DATETIME            NOT NULL DEFAULT CURRENT_TIMESTAMP
                                                 ON UPDATE CURRENT_TIMESTAMP COMMENT 'When this record was last updated',

    PRIMARY KEY (id),
    UNIQUE KEY uq_materials_code (code),
    INDEX idx_materials_category (category),

    -- This index helps quickly find materials that need restocking
    INDEX idx_materials_stock (current_stock, minimum_stock)

) ENGINE=InnoDB
  COMMENT='Master catalog of raw materials used in printing production (paper, ink, laminates, etc.)';


-- -----------------------------------------------------------------------------
-- TABLE: orders
-- PURPOSE: The central table. Every print job requested by a client
--          is stored here as an "order".
-- RELATIONSHIPS:
--   - BELONGS TO clients (many orders → one client)
--   - HAS MANY order_items (one order → many line items)
--   - HAS MANY order_tracking records (one order → many stage records)
--   - HAS MANY production_schedule entries
-- -----------------------------------------------------------------------------
CREATE TABLE orders (
    id                      INT UNSIGNED    NOT NULL AUTO_INCREMENT  COMMENT 'Unique identifier for each order',
    order_number            VARCHAR(20)     NOT NULL                 COMMENT 'Human-readable order reference (e.g. "ORD-2026-001")',
    client_id               INT UNSIGNED    NOT NULL                 COMMENT 'FK → which client placed this order',
    status                  ENUM(
                                'draft',
                                'confirmed',
                                'in_production',
                                'quality_check',
                                'ready',
                                'delivered',
                                'cancelled'
                            )               NOT NULL DEFAULT 'draft' COMMENT 'Current status of the order in the overall workflow',
    priority                ENUM(
                                'low',
                                'normal',
                                'high',
                                'urgent'
                            )               NOT NULL DEFAULT 'normal' COMMENT 'Priority level — affects scheduling order in production',
    print_type              ENUM(
                                'offset',
                                'digital',
                                'large_format',
                                'mixed'
                            )               NOT NULL                 COMMENT 'Primary printing method required for this order',
    estimated_delivery_date DATE            NOT NULL                 COMMENT 'Agreed date by which the order must be delivered to the client',
    actual_delivery_date    DATE                NULL                 COMMENT 'Actual date the order was delivered (NULL if not yet delivered)',
    total_amount            DECIMAL(12,2)   NOT NULL DEFAULT 0.00    COMMENT 'Total price of the order in Peruvian Soles (PEN)',
    notes                   TEXT                NULL                 COMMENT 'Internal notes or special client instructions for this order',
    created_at              DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP  COMMENT 'When the order was entered into the system',
    updated_at              DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP
                                                     ON UPDATE CURRENT_TIMESTAMP COMMENT 'When the order record was last modified',

    PRIMARY KEY (id),
    UNIQUE KEY uq_orders_number (order_number),

    -- FK: each order must belong to a valid client
    CONSTRAINT fk_orders_client
        FOREIGN KEY (client_id)
        REFERENCES clients (id)
        ON UPDATE CASCADE    -- if client id changes, update here too
        ON DELETE RESTRICT,  -- cannot delete a client who has orders

    INDEX idx_orders_client   (client_id),
    INDEX idx_orders_status   (status),
    INDEX idx_orders_priority (priority),
    INDEX idx_orders_delivery (estimated_delivery_date)

) ENGINE=InnoDB
  COMMENT='Main orders table — every print job from a client is recorded here';


-- -----------------------------------------------------------------------------
-- TABLE: order_items
-- PURPOSE: The line items (individual products) within a single order.
--          One order can have multiple items (e.g. "500 flyers + 200 brochures").
-- RELATIONSHIPS:
--   - BELONGS TO orders (many items → one order)
-- -----------------------------------------------------------------------------
CREATE TABLE order_items (
    id              INT UNSIGNED        NOT NULL AUTO_INCREMENT  COMMENT 'Unique identifier for each line item',
    order_id        INT UNSIGNED        NOT NULL                 COMMENT 'FK → which order this item belongs to',
    product_name    VARCHAR(150)        NOT NULL                 COMMENT 'Name or description of the product (e.g. "Trifold Brochure")',
    product_type    ENUM(
                        'flyer',
                        'brochure',
                        'banner',
                        'poster',
                        'business_card',
                        'catalog',
                        'packaging',
                        'label',
                        'other'
                    )                   NOT NULL                 COMMENT 'Category of the printed product',
    quantity        INT UNSIGNED        NOT NULL                 COMMENT 'Number of units to be produced',
    width_cm        DECIMAL(8,2)            NULL                 COMMENT 'Width of the product in centimeters',
    height_cm       DECIMAL(8,2)            NULL                 COMMENT 'Height of the product in centimeters',
    paper_type      VARCHAR(100)            NULL                 COMMENT 'Paper specification (e.g. "Couche 150gr", "Bond 80gr")',
    colors          VARCHAR(30)             NULL                 COMMENT 'Color specification (e.g. "4+0", "4+4", "1+0" = front+back colors)',
    finishing       VARCHAR(150)            NULL                 COMMENT 'Post-print finishing (e.g. "Matte lamination", "UV spot", "Folding")',
    unit_price      DECIMAL(10,4)       NOT NULL DEFAULT 0.0000  COMMENT 'Price per unit in Peruvian Soles',
    subtotal        DECIMAL(12,2)       NOT NULL DEFAULT 0.00    COMMENT 'Total price for this line item (quantity × unit_price)',
    notes           TEXT                    NULL                 COMMENT 'Specific notes or requirements for this item',

    PRIMARY KEY (id),

    CONSTRAINT fk_order_items_order
        FOREIGN KEY (order_id)
        REFERENCES orders (id)
        ON UPDATE CASCADE
        ON DELETE CASCADE,  -- if an order is deleted, its items are deleted too

    INDEX idx_order_items_order (order_id)

) ENGINE=InnoDB
  COMMENT='Individual product line items within an order (e.g. 500 flyers, 200 brochures)';


-- -----------------------------------------------------------------------------
-- TABLE: order_tracking
-- PURPOSE: Historical log of every production stage an order goes through.
--          This is the WORKFLOW HISTORY table — it records when each stage
--          started, who did it, on which machine, and when it finished.
--
--          Think of it like a "stamp card" — each row is one stamp
--          showing that the order passed through a specific stage.
--
-- RELATIONSHIPS:
--   - BELONGS TO orders (many tracking records → one order)
--   - BELONGS TO production_stages (many records → one stage)
--   - BELONGS TO operators (optional — who worked on this stage)
--   - BELONGS TO machines (optional — which machine was used)
-- -----------------------------------------------------------------------------
CREATE TABLE order_tracking (
    id              INT UNSIGNED    NOT NULL AUTO_INCREMENT  COMMENT 'Unique identifier for each tracking record',
    order_id        INT UNSIGNED    NOT NULL                 COMMENT 'FK → which order is being tracked',
    stage_id        INT UNSIGNED    NOT NULL                 COMMENT 'FK → which production stage this record refers to',
    operator_id     INT UNSIGNED        NULL                 COMMENT 'FK → which operator handled this stage (NULL if unassigned)',
    machine_id      INT UNSIGNED        NULL                 COMMENT 'FK → which machine was used (NULL if no machine needed)',
    status          ENUM(
                        'pending',
                        'in_progress',
                        'completed',
                        'skipped',
                        'blocked'
                    )               NOT NULL DEFAULT 'pending' COMMENT 'Current status of this stage for this order',
    started_at      DATETIME            NULL                 COMMENT 'When work on this stage actually began',
    completed_at    DATETIME            NULL                 COMMENT 'When this stage was finished (NULL if still in progress)',
    notes           TEXT                NULL                 COMMENT 'Notes from the operator about this stage (issues, observations, etc.)',
    created_at      DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP  COMMENT 'When this tracking record was created',

    PRIMARY KEY (id),

    CONSTRAINT fk_tracking_order
        FOREIGN KEY (order_id)
        REFERENCES orders (id)
        ON UPDATE CASCADE
        ON DELETE CASCADE,

    CONSTRAINT fk_tracking_stage
        FOREIGN KEY (stage_id)
        REFERENCES production_stages (id)
        ON UPDATE CASCADE
        ON DELETE RESTRICT,

    CONSTRAINT fk_tracking_operator
        FOREIGN KEY (operator_id)
        REFERENCES operators (id)
        ON UPDATE CASCADE
        ON DELETE SET NULL,  -- if operator is deleted, keep the history but set NULL

    CONSTRAINT fk_tracking_machine
        FOREIGN KEY (machine_id)
        REFERENCES machines (id)
        ON UPDATE CASCADE
        ON DELETE SET NULL,

    INDEX idx_tracking_order    (order_id),
    INDEX idx_tracking_stage    (stage_id),
    INDEX idx_tracking_status   (status),
    INDEX idx_tracking_operator (operator_id),
    INDEX idx_tracking_machine  (machine_id)

) ENGINE=InnoDB
  COMMENT='Historical log of every production stage each order has passed through — the full workflow timeline';


-- -----------------------------------------------------------------------------
-- TABLE: production_schedule
-- PURPOSE: Future planning table. Records WHEN a job is scheduled to run,
--          on which machine, and by which operator.
--
--          Difference from order_tracking:
--          - order_tracking = what ALREADY HAPPENED (history)
--          - production_schedule = what IS PLANNED to happen (future)
--
-- RELATIONSHIPS:
--   - BELONGS TO orders
--   - BELONGS TO machines
--   - BELONGS TO operators
--   - BELONGS TO production_stages
-- -----------------------------------------------------------------------------
CREATE TABLE production_schedule (
    id                  INT UNSIGNED    NOT NULL AUTO_INCREMENT  COMMENT 'Unique identifier for each schedule entry',
    order_id            INT UNSIGNED    NOT NULL                 COMMENT 'FK → which order is being scheduled',
    stage_id            INT UNSIGNED    NOT NULL                 COMMENT 'FK → which production stage is scheduled',
    machine_id          INT UNSIGNED        NULL                 COMMENT 'FK → which machine will be used (NULL if TBD)',
    operator_id         INT UNSIGNED        NULL                 COMMENT 'FK → which operator is assigned (NULL if TBD)',
    scheduled_start     DATETIME        NOT NULL                 COMMENT 'Planned date and time to begin this job',
    scheduled_end       DATETIME        NOT NULL                 COMMENT 'Planned date and time to finish this job',
    actual_start        DATETIME            NULL                 COMMENT 'Real start time (filled in when work begins)',
    actual_end          DATETIME            NULL                 COMMENT 'Real end time (filled in when work finishes)',
    status              ENUM(
                            'scheduled',
                            'in_progress',
                            'completed',
                            'cancelled',
                            'rescheduled'
                        )               NOT NULL DEFAULT 'scheduled' COMMENT 'Current status of this schedule entry',
    notes               TEXT                NULL                 COMMENT 'Planning notes or reason for rescheduling',
    created_at          DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP  COMMENT 'When this schedule entry was created',
    updated_at          DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP
                                                 ON UPDATE CURRENT_TIMESTAMP COMMENT 'When this schedule was last modified',

    PRIMARY KEY (id),

    CONSTRAINT fk_schedule_order
        FOREIGN KEY (order_id)
        REFERENCES orders (id)
        ON UPDATE CASCADE
        ON DELETE CASCADE,

    CONSTRAINT fk_schedule_stage
        FOREIGN KEY (stage_id)
        REFERENCES production_stages (id)
        ON UPDATE CASCADE
        ON DELETE RESTRICT,

    CONSTRAINT fk_schedule_machine
        FOREIGN KEY (machine_id)
        REFERENCES machines (id)
        ON UPDATE CASCADE
        ON DELETE SET NULL,

    CONSTRAINT fk_schedule_operator
        FOREIGN KEY (operator_id)
        REFERENCES operators (id)
        ON UPDATE CASCADE
        ON DELETE SET NULL,

    INDEX idx_schedule_order    (order_id),
    INDEX idx_schedule_machine  (machine_id),
    INDEX idx_schedule_operator (operator_id),
    INDEX idx_schedule_start    (scheduled_start),
    INDEX idx_schedule_status   (status)

) ENGINE=InnoDB
  COMMENT='Production planning table — schedules future jobs to machines and operators';


-- -----------------------------------------------------------------------------
-- TABLE: inventory_movements
-- PURPOSE: Records every time materials are added or consumed.
--          This creates a complete audit trail for inventory.
--
--          Every entry/exit of materials creates ONE row here.
--          After each movement, the current_stock in inventory_materials
--          must be updated accordingly.
--
-- RELATIONSHIPS:
--   - BELONGS TO inventory_materials (many movements → one material)
--   - BELONGS TO operators (who registered the movement)
--   - Optionally linked to orders (when materials are consumed for a job)
-- -----------------------------------------------------------------------------
CREATE TABLE inventory_movements (
    id              INT UNSIGNED    NOT NULL AUTO_INCREMENT  COMMENT 'Unique identifier for each movement record',
    material_id     INT UNSIGNED    NOT NULL                 COMMENT 'FK → which material is being moved',
    movement_type   ENUM(
                        'entry',        -- Materials arriving from supplier
                        'exit',         -- Materials consumed in production
                        'adjustment',   -- Manual correction after physical count
                        'waste'         -- Material discarded due to defects or errors
                    )               NOT NULL                 COMMENT 'Direction of the movement: entry (in) or exit/waste (out)',
    quantity        DECIMAL(12,2)   NOT NULL                 COMMENT 'Amount of material moved (always positive — movement_type defines direction)',
    unit_cost       DECIMAL(10,2)       NULL                 COMMENT 'Cost per unit at the time of this movement (important for valuation)',
    reference_type  ENUM(
                        'purchase_order',
                        'production_order',
                        'adjustment',
                        'return'
                    )                   NULL                 COMMENT 'What triggered this movement (for traceability)',
    reference_id    INT UNSIGNED        NULL                 COMMENT 'ID of the related record (e.g. order_id if reference_type is production_order)',
    operator_id     INT UNSIGNED        NULL                 COMMENT 'FK → which operator registered this movement',
    notes           TEXT                NULL                 COMMENT 'Reason for adjustment or additional context',
    created_at      DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP  COMMENT 'When this movement was recorded',

    PRIMARY KEY (id),

    CONSTRAINT fk_movements_material
        FOREIGN KEY (material_id)
        REFERENCES inventory_materials (id)
        ON UPDATE CASCADE
        ON DELETE RESTRICT,  -- never delete a material that has movement history

    CONSTRAINT fk_movements_operator
        FOREIGN KEY (operator_id)
        REFERENCES operators (id)
        ON UPDATE CASCADE
        ON DELETE SET NULL,

    INDEX idx_movements_material    (material_id),
    INDEX idx_movements_type        (movement_type),
    INDEX idx_movements_operator    (operator_id),
    INDEX idx_movements_created     (created_at),
    INDEX idx_movements_reference   (reference_type, reference_id)

) ENGINE=InnoDB
  COMMENT='Complete audit trail of all inventory movements (entries, exits, adjustments, waste)';


-- =============================================================================
-- END OF SCHEMA
-- All tables created successfully.
-- Next step: Run imprimepe_seed.sql to insert sample data.
-- =============================================================================
