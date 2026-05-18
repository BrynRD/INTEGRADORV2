// =============================================================================
// MIGRATION: 20260408000002-add-notes-to-orders.js
//
// PURPOSE: Demonstrate how to ADD A COLUMN to an existing table.
//
// REAL-WORLD SCENARIO:
//   After the system is live, a new requirement arrives:
//   "We need to store internal notes about why an order was prioritized."
//
//   With raw SQL you'd connect to production, ALTER TABLE manually,
//   and hope every developer does the same.
//   With migrations, you just write this file and run db:migrate — done.
//
// WHAT THIS MIGRATION DOES:
//   Adds `internal_notes` column to the orders table.
//   The column is nullable so existing rows are not affected.
//
// HOW TO RUN:
//   npx sequelize-cli db:migrate
//
// HOW TO UNDO:
//   npx sequelize-cli db:migrate:undo
//   (This drops the column — existing data in it is lost)
// =============================================================================

'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {

  // UP: Add the new column
  async up(queryInterface, Sequelize) {
    await queryInterface.addColumn(
      'orders',            // Table name
      'internal_notes',    // New column name
      {
        type:      Sequelize.TEXT,
        allowNull: true,   // Nullable so existing rows are unaffected
        after:     'notes', // Position: place it right after the existing `notes` column
        comment:   'Internal notes for supervisors — not shown to clients'
      }
    );

    // Example of adding an index alongside the column
    // (useful if you'll query by this column frequently)
    // await queryInterface.addIndex('orders', ['internal_notes'], { name: 'idx_orders_internal_notes' });
  },


  // DOWN: Remove the column (rollback)
  async down(queryInterface, Sequelize) {
    await queryInterface.removeColumn('orders', 'internal_notes');
  }
};
