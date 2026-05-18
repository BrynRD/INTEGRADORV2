// =============================================================================
// FILE: src/models/InventoryMaterial.js
// PURPOSE: Sequelize model for the "inventory_materials" table.
//          Master catalog of all raw materials (paper, ink, laminates, etc.)
// =============================================================================

const { DataTypes, Model } = require('sequelize');
const sequelize = require('../config/database');

class InventoryMaterial extends Model {}

InventoryMaterial.init(
  {
    id: {
      type:          DataTypes.INTEGER.UNSIGNED,
      primaryKey:    true,
      autoIncrement: true
    },
    code: {
      type:      DataTypes.STRING(30),
      allowNull: false,
      unique:    true
    },
    name: {
      type:      DataTypes.STRING(150),
      allowNull: false
    },
    description: {
      type:      DataTypes.TEXT,
      allowNull: true
    },
    category: {
      type:      DataTypes.ENUM(
        'paper', 'ink', 'laminate', 'adhesive',
        'substrate', 'chemical', 'packaging', 'other'
      ),
      allowNull: false
    },
    unitOfMeasure: {    // DB column: unit_of_measure
      type:      DataTypes.STRING(20),
      allowNull: false
    },
    currentStock: {     // DB column: current_stock
      type:         DataTypes.DECIMAL(12, 2),
      allowNull:    false,
      defaultValue: 0.00
    },
    minimumStock: {     // DB column: minimum_stock
      type:         DataTypes.DECIMAL(12, 2),
      allowNull:    false,
      defaultValue: 0.00
    },
    unitCost: {         // DB column: unit_cost
      type:         DataTypes.DECIMAL(10, 2),
      allowNull:    false,
      defaultValue: 0.00
    },
    supplier: {
      type:      DataTypes.STRING(150),
      allowNull: true
    },
    isActive: {         // DB column: is_active
      type:         DataTypes.TINYINT,
      allowNull:    false,
      defaultValue: 1
    }
  },
  {
    sequelize,
    modelName:  'InventoryMaterial',
    tableName:  'inventory_materials',
    timestamps: true    // Has created_at and updated_at
  }
);

module.exports = InventoryMaterial;
