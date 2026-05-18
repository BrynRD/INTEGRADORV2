// =============================================================================
// FILE: src/models/InventoryMovement.js
// PURPOSE: Sequelize model for the "inventory_movements" table.
//          Every time materials are received or consumed, a row is added here.
//          This creates a full audit trail of inventory changes.
// =============================================================================

const { DataTypes, Model } = require('sequelize');
const sequelize = require('../config/database');

class InventoryMovement extends Model {}

InventoryMovement.init(
  {
    id: {
      type:          DataTypes.INTEGER.UNSIGNED,
      primaryKey:    true,
      autoIncrement: true
    },
    materialId: {       // DB column: material_id
      type:      DataTypes.INTEGER.UNSIGNED,
      allowNull: false
    },
    movementType: {     // DB column: movement_type
      type:      DataTypes.ENUM('entry', 'exit', 'adjustment', 'waste'),
      allowNull: false
    },
    quantity: {
      type:      DataTypes.DECIMAL(12, 2),
      allowNull: false
    },
    unitCost: {         // DB column: unit_cost — cost per unit at time of movement
      type:      DataTypes.DECIMAL(10, 2),
      allowNull: true
    },
    referenceType: {    // DB column: reference_type — what triggered this movement
      type:      DataTypes.ENUM('purchase_order', 'production_order', 'adjustment', 'return'),
      allowNull: true
    },
    referenceId: {      // DB column: reference_id — ID of the triggering record
      type:      DataTypes.INTEGER.UNSIGNED,
      allowNull: true
    },
    operatorId: {       // DB column: operator_id — who registered this movement
      type:      DataTypes.INTEGER.UNSIGNED,
      allowNull: true
    },
    notes: {
      type:      DataTypes.TEXT,
      allowNull: true
    }
  },
  {
    sequelize,
    modelName:  'InventoryMovement',
    tableName:  'inventory_movements',
    timestamps: true,
    updatedAt:  false   // inventory_movements has created_at but NOT updated_at
    // (movement records are immutable — never edit, only add new ones)
  }
);

module.exports = InventoryMovement;
