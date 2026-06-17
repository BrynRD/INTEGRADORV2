// =============================================================================
// FILE: src/models/Machine.js
// PURPOSE: Sequelize model for the "machines" table.
// =============================================================================

const { DataTypes, Model } = require('sequelize');
const sequelize = require('../config/database');

class Machine extends Model {}

Machine.init(
  {
    id: {
      type:          DataTypes.INTEGER.UNSIGNED,
      primaryKey:    true,
      autoIncrement: true
    },
    code: {
      type:      DataTypes.STRING(20),
      allowNull: false
    },
    name: {
      type:      DataTypes.STRING(100),
      allowNull: false
    },
    machineType: {    // DB column: machine_type
      type:      DataTypes.STRING(50),
      allowNull: true
    },
    status: {
      type:         DataTypes.STRING(30),
      allowNull:    false,
      defaultValue: 'available'
    }
  },
  {
    sequelize,
    modelName:  'Machine',
    tableName:  'machines',
    timestamps: true,
    updatedAt:  false   // machines has created_at but NOT updated_at
  }
);

module.exports = Machine;
