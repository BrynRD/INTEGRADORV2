-- =============================================================================
-- FILE: add_users_table.sql
-- PURPOSE: Adds the "users" table for authentication.
--          Run this AFTER imprimepe_schema.sql and imprimepe_seed.sql.
--
-- NOTE: This is a separate migration file so the core schema stays clean.
--       In a real project you would use a migration tool (like Sequelize CLI
--       or Flyway) to track which scripts have been applied.
-- =============================================================================

USE imprimepe_db;

-- -----------------------------------------------------------------------------
-- TABLE: users
-- PURPOSE: System users who can log in to the API.
--          This is separate from "operators" (shop-floor workers).
--          A user could be a manager, admin, or supervisor who uses the web app.
-- ROLES:
--   admin      → full access to everything
--   supervisor → can create orders and move tracking stages
--   operator   → read-only access + can update tracking stages they're assigned to
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS users (
    id            INT UNSIGNED   NOT NULL AUTO_INCREMENT  COMMENT 'Unique identifier',
    email         VARCHAR(120)   NOT NULL                 COMMENT 'Login email address — must be unique',
    password_hash VARCHAR(255)   NOT NULL                 COMMENT 'bcrypt hash of the password — NEVER store plain text',
    full_name     VARCHAR(150)   NOT NULL                 COMMENT 'Display name of the user',
    role          ENUM(
                    'admin',
                    'supervisor',
                    'operator'
                  )              NOT NULL DEFAULT 'operator' COMMENT 'Access role — determines what the user can do',
    is_active     TINYINT(1)     NOT NULL DEFAULT 1       COMMENT '1 = can log in, 0 = account disabled',
    created_at    DATETIME       NOT NULL DEFAULT CURRENT_TIMESTAMP         COMMENT 'When this account was created',
    updated_at    DATETIME       NOT NULL DEFAULT CURRENT_TIMESTAMP
                                          ON UPDATE CURRENT_TIMESTAMP       COMMENT 'When this account was last updated',

    PRIMARY KEY (id),
    UNIQUE KEY uq_users_email (email),
    INDEX idx_users_role (role)

) ENGINE=InnoDB
  COMMENT='System users who can authenticate via the API (managers, supervisors, admins)';


-- -----------------------------------------------------------------------------
-- SEED: Insert one admin user for initial access.
--
-- Password: Admin123!
-- Hash generated with bcrypt (cost factor 12).
-- You can verify this at: https://bcrypt-generator.com/
--
-- IMPORTANT: Change this password immediately in production!
-- -----------------------------------------------------------------------------
INSERT INTO users (email, password_hash, full_name, role) VALUES
(
  'admin@imprimepe.pe',
  '$2b$12$LQv3c1yqBWVHxkd0LHAkCOYz6TtxMQJqhN8/LewdBPj/oKnFkHp8a',
  'System Administrator',
  'admin'
),
(
  'supervisor@imprimepe.pe',
  '$2b$12$LQv3c1yqBWVHxkd0LHAkCOYz6TtxMQJqhN8/LewdBPj/oKnFkHp8a',
  'Production Supervisor',
  'supervisor'
);

-- Password for both accounts: Admin123!
-- Change these before deploying!
