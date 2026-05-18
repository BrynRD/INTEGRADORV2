// =============================================================================
// MIGRATION: 20260408000001-initial-schema.js
//
// WHAT ARE MIGRATIONS?
//   Migrations are version-controlled database schema changes.
//   Instead of editing the database manually (and forgetting what changed),
//   you write migrations that can be applied (up) or rolled back (down).
//
// WHY USE MIGRATIONS INSTEAD OF THE PLAIN SQL FILE?
//   - The SQL file (imprimepe_schema.sql) creates everything from scratch.
//   - Migrations allow incremental changes on top of an existing database.
//   - Each developer runs "db:migrate" to apply all pending changes.
//   - If a migration breaks something, you run "db:migrate:undo" to roll back.
//
// THIS MIGRATION:
//   Creates the core tables needed for the production tracking system.
//   Mirrors the structure in imprimepe_schema.sql.
//
// HOW TO RUN:
//   npx sequelize-cli db:migrate
// =============================================================================

'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {

  // UP: Apply the migration (create tables)
  async up(queryInterface, Sequelize) {

    // -------------------------------------------------------------------------
    // clients
    // -------------------------------------------------------------------------
    await queryInterface.createTable('clients', {
      id: {
        type:          Sequelize.INTEGER,
        primaryKey:    true,
        autoIncrement: true
      },
      company_name: {
        type:      Sequelize.STRING(200),
        allowNull: false,
        comment:   'Legal name of the client company'
      },
      contact_name: {
        type:      Sequelize.STRING(150),
        allowNull: false
      },
      email: {
        type:   Sequelize.STRING(150),
        unique: true
      },
      phone: {
        type: Sequelize.STRING(20)
      },
      address: {
        type: Sequelize.TEXT
      },
      is_active: {
        type:         Sequelize.BOOLEAN,
        defaultValue: true,
        comment:      'Soft-delete flag — inactive clients cannot place new orders'
      },
      created_at: {
        type:      Sequelize.DATE,
        allowNull: false,
        defaultValue: Sequelize.NOW
      },
      updated_at: {
        type:      Sequelize.DATE,
        allowNull: false,
        defaultValue: Sequelize.NOW
      }
    });


    // -------------------------------------------------------------------------
    // production_stages
    // -------------------------------------------------------------------------
    await queryInterface.createTable('production_stages', {
      id: {
        type:          Sequelize.INTEGER,
        primaryKey:    true,
        autoIncrement: true
      },
      name: {
        type:      Sequelize.STRING(100),
        allowNull: false,
        unique:    true,
        comment:   'e.g. Design, Prepress, Printing, Finishing, Quality Control, Packaging, Delivery'
      },
      description: {
        type: Sequelize.TEXT
      },
      sequence_order: {
        type:      Sequelize.INTEGER,
        allowNull: false,
        unique:    true,
        comment:   'Enforces the order of stages — cannot skip a stage with higher sequence'
      },
      estimated_duration_hours: {
        type:    Sequelize.DECIMAL(5, 2),
        comment: 'Expected hours for this stage — used for schedule planning'
      },
      is_active: {
        type:         Sequelize.BOOLEAN,
        defaultValue: true
      },
      created_at: {
        type:         Sequelize.DATE,
        allowNull:    false,
        defaultValue: Sequelize.NOW
      },
      updated_at: {
        type:         Sequelize.DATE,
        allowNull:    false,
        defaultValue: Sequelize.NOW
      }
    });


    // -------------------------------------------------------------------------
    // orders
    // -------------------------------------------------------------------------
    await queryInterface.createTable('orders', {
      id: {
        type:          Sequelize.INTEGER,
        primaryKey:    true,
        autoIncrement: true
      },
      order_number: {
        type:      Sequelize.STRING(20),
        allowNull: false,
        unique:    true,
        comment:   'Human-readable ID: ORD-YYYY-NNN'
      },
      client_id: {
        type:       Sequelize.INTEGER,
        allowNull:  false,
        references: { model: 'clients', key: 'id' },
        onDelete:   'RESTRICT'
      },
      status: {
        type:         Sequelize.ENUM('pending', 'confirmed', 'in_production', 'quality_check', 'ready', 'delivered', 'cancelled'),
        defaultValue: 'pending',
        comment:      'Auto-updated by tracking.service.js when a stage is advanced'
      },
      priority: {
        type:         Sequelize.ENUM('low', 'normal', 'high', 'urgent'),
        defaultValue: 'normal'
      },
      print_type: {
        type:      Sequelize.STRING(100),
        allowNull: false,
        comment:   'e.g. offset, digital, large-format, screen'
      },
      total_amount: {
        type:         Sequelize.DECIMAL(12, 2),
        defaultValue: 0.00
      },
      notes: {
        type: Sequelize.TEXT
      },
      estimated_delivery_date: {
        type:    Sequelize.DATE,
        comment: 'Agreed delivery date — used to detect delays'
      },
      actual_delivery_date: {
        type:    Sequelize.DATE,
        comment: 'Set by system when order reaches the final production stage'
      },
      created_at: {
        type:         Sequelize.DATE,
        allowNull:    false,
        defaultValue: Sequelize.NOW
      },
      updated_at: {
        type:         Sequelize.DATE,
        allowNull:    false,
        defaultValue: Sequelize.NOW
      }
    });


    // -------------------------------------------------------------------------
    // order_tracking
    // -------------------------------------------------------------------------
    await queryInterface.createTable('order_tracking', {
      id: {
        type:          Sequelize.INTEGER,
        primaryKey:    true,
        autoIncrement: true
      },
      order_id: {
        type:       Sequelize.INTEGER,
        allowNull:  false,
        references: { model: 'orders', key: 'id' },
        onDelete:   'CASCADE',
        comment:    'Cascade: deleting an order deletes its history'
      },
      stage_id: {
        type:       Sequelize.INTEGER,
        allowNull:  false,
        references: { model: 'production_stages', key: 'id' },
        onDelete:   'RESTRICT'
      },
      operator_id: {
        type:       Sequelize.INTEGER,
        allowNull:  true,
        references: { model: 'operators', key: 'id' },
        onDelete:   'SET NULL'
      },
      machine_id: {
        type:       Sequelize.INTEGER,
        allowNull:  true,
        references: { model: 'machines', key: 'id' },
        onDelete:   'SET NULL'
      },
      status: {
        type:         Sequelize.ENUM('in_progress', 'completed', 'failed'),
        defaultValue: 'in_progress',
        comment:      'Only ONE record per order should be in_progress at any time'
      },
      started_at: {
        type: Sequelize.DATE
      },
      completed_at: {
        type: Sequelize.DATE
      },
      notes: {
        type: Sequelize.TEXT
      },
      created_at: {
        type:         Sequelize.DATE,
        allowNull:    false,
        defaultValue: Sequelize.NOW
      }
      // Note: no updated_at — tracking records are immutable once created
    });


    // -------------------------------------------------------------------------
    // INDEXES
    // -------------------------------------------------------------------------
    // Speed up "find current stage for order X" queries
    await queryInterface.addIndex('order_tracking', ['order_id', 'status'], {
      name: 'idx_tracking_order_status'
    });

    // Speed up order filtering by status and priority
    await queryInterface.addIndex('orders', ['status'], {
      name: 'idx_orders_status'
    });
    await queryInterface.addIndex('orders', ['estimated_delivery_date', 'status'], {
      name: 'idx_orders_delivery_status'
    });
  },


  // DOWN: Undo the migration (drop tables in reverse order)
  // IMPORTANT: Drop in reverse dependency order to avoid FK constraint errors
  async down(queryInterface, Sequelize) {
    await queryInterface.removeIndex('order_tracking', 'idx_tracking_order_status').catch(() => {});
    await queryInterface.removeIndex('orders', 'idx_orders_status').catch(() => {});
    await queryInterface.removeIndex('orders', 'idx_orders_delivery_status').catch(() => {});

    await queryInterface.dropTable('order_tracking');
    await queryInterface.dropTable('orders');
    await queryInterface.dropTable('production_stages');
    await queryInterface.dropTable('clients');
  }
};
