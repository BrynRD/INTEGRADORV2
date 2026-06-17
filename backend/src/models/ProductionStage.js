// =============================================================================
// FILE: src/models/ProductionStage.js
// PURPOSE: Sequelize model for the "production_stages" table.
//
// WHAT THIS TABLE STORES:
//   The ordered list of steps every print job must go through.
//   Example (sequence_order determines the mandatory order):
//     1 → Design
//     2 → Prepress
//     3 → Printing
//     4 → Finishing
//     5 → Quality Control
//     6 → Packaging
//     7 → Delivery
//
// KEY BUSINESS RULE (enforced in tracking.service.js, not here):
//   Orders CANNOT skip stages. They must advance through each step in order.
//   The sequence_order column is what the service uses to enforce this rule.
//
// PREVIOUSLY BROKEN:
//   This file used a factory function pattern: module.exports = (sequelize) => { ... }
//   That pattern requires the caller to invoke it with the sequelize instance.
//   The rest of the codebase uses the class+init pattern (sequelize imported directly).
//   Mixing both patterns caused "ProductionStage.hasMany is not a function" errors.
//   Fixed: now uses the same class+init pattern as every other model.
// =============================================================================

const { DataTypes, Model } = require('sequelize');
const sequelize = require('../config/database');  // Same import pattern as all other models

class ProductionStage extends Model {}

ProductionStage.init(
  {
    id: {
      type:          DataTypes.INTEGER.UNSIGNED,
      primaryKey:    true,
      autoIncrement: true
    },
    name: {
      type:      DataTypes.STRING(100),
      allowNull: false,
      unique:    true   // Stage names must be unique (e.g. only one "Printing" stage)
    },
    description: {
      type:      DataTypes.TEXT,
      allowNull: true
    },
    sequenceOrder: {    // DB column: sequence_order (underscored: true maps camelCase → snake_case)
      type:      DataTypes.INTEGER.UNSIGNED,
      allowNull: false,
      unique:    true   // Each position in the workflow is unique
    },
    estimatedDurationHours: {   // DB column: estimated_duration_hours
      type:      DataTypes.DECIMAL(5, 2),
      allowNull: true
    },
    isActive: {         // DB column: is_active
      type:         DataTypes.TINYINT,
      allowNull:    false,
      defaultValue: 1   // 1 = active, 0 = inactive (soft-disable a stage)
    }
  },
  {
    sequelize,
    modelName:  'ProductionStage',
    tableName:  'production_stages',
    timestamps: false   // production_stages has NO created_at / updated_at columns
    // underscored: true is inherited from database.js define options
    // freezeTableName: true is also inherited — no auto-pluralization
  }
);

module.exports = ProductionStage;
