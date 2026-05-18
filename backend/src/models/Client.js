// =============================================================================
// FILE: src/models/Client.js
// PURPOSE: Sequelize model for the "clients" table.
//
// A MODEL is a JavaScript class that represents one table in the database.
// Each instance of the class = one row in the table.
// =============================================================================

const { DataTypes, Model } = require('sequelize');
const sequelize = require('../config/database');

class Client extends Model {}

Client.init(
  {
    // -- COLUMNS (must match exactly what's in the DB) --

    id: {
      type:          DataTypes.INTEGER.UNSIGNED,
      primaryKey:    true,
      autoIncrement: true,
      comment:       'Unique identifier'
    },
    ruc: {
      type:      DataTypes.STRING(11),
      allowNull: false,
      unique:    true,
      comment:   'Peruvian tax ID'
    },
    companyName: {   // DB column: company_name (underscored: true handles the mapping)
      type:      DataTypes.STRING(150),
      allowNull: false
    },
    contactName: {   // DB column: contact_name
      type:      DataTypes.STRING(100),
      allowNull: false
    },
    email: {
      type:      DataTypes.STRING(120),
      allowNull: false
    },
    phone: {
      type:      DataTypes.STRING(20),
      allowNull: false
    },
    address: {
      type:      DataTypes.STRING(255),
      allowNull: true
    },
    city: {
      type:      DataTypes.STRING(80),
      allowNull: true
    },
    isActive: {      // DB column: is_active
      type:         DataTypes.TINYINT,
      allowNull:    false,
      defaultValue: 1
    }
    // created_at and updated_at are managed automatically by Sequelize
    // because timestamps: true (set below)
  },
  {
    sequelize,          // Pass the connection instance
    modelName: 'Client',
    tableName:  'clients', // Match the exact table name in MySQL
    timestamps: true    // Sequelize will manage created_at and updated_at
  }
);

module.exports = Client;
