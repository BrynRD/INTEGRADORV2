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
    name: {
      type:      DataTypes.STRING(100),
      allowNull: false
    },
    type: {
      type:      DataTypes.STRING(50),
      allowNull: true
    },
    status: {
      type:         DataTypes.STRING(30),
      allowNull:    false,
      defaultValue: 'available'
    },
    isActive: {       // DB column: is_active
      type:         DataTypes.TINYINT,
      allowNull:    false,
      defaultValue: 1
    }
  },
  {
    sequelize,
    modelName:  'Machine',
    tableName:  'machines',
    timestamps: true
  }
);

module.exports = Machine;
