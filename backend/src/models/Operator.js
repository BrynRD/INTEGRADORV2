// =============================================================================
// FILE: src/models/Operator.js
// PURPOSE: Sequelize model for the "operators" table.
//          Represents shop-floor employees who work on production stages.
// =============================================================================

const { DataTypes, Model } = require('sequelize');
const sequelize = require('../config/database');

class Operator extends Model {
  get fullName() {
    return `${this.firstName} ${this.lastName}`;
  }
}

Operator.init(
  {
    id: {
      type:          DataTypes.INTEGER.UNSIGNED,
      primaryKey:    true,
      autoIncrement: true
    },
    firstName: {      // DB column: first_name
      type:      DataTypes.STRING(80),
      allowNull: false
    },
    lastName: {       // DB column: last_name
      type:      DataTypes.STRING(80),
      allowNull: false
    },
    email: {
      type:      DataTypes.STRING(120),
      allowNull: true,
      unique:    true
    },
    phone: {
      type:      DataTypes.STRING(20),
      allowNull: true
    },
    status: {
      type:         DataTypes.ENUM('active', 'inactive', 'on_leave'),
      allowNull:    false,
      defaultValue: 'active'
    },
    isActive: {       // DB column: is_active
      type:         DataTypes.TINYINT,
      allowNull:    false,
      defaultValue: 1
    }
  },
  {
    sequelize,
    modelName:  'Operator',
    tableName:  'operators',
    timestamps: true
  }
);

module.exports = Operator;
