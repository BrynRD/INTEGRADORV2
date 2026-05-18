// =============================================================================
// FILE: src/models/Order.js
// PURPOSE: Sequelize model for the "orders" table.
//          This is the CENTRAL table of the system.
// =============================================================================

const { DataTypes, Model } = require('sequelize');
const sequelize = require('../config/database');

class Order extends Model {}

Order.init(
  {
    id: {
      type:          DataTypes.INTEGER.UNSIGNED,
      primaryKey:    true,
      autoIncrement: true
    },
    orderNumber: {    // DB column: order_number
      type:      DataTypes.STRING(20),
      allowNull: false,
      unique:    true
    },
    clientId: {       // DB column: client_id — Foreign Key to clients.id
      type:      DataTypes.INTEGER.UNSIGNED,
      allowNull: false
    },
    status: {
      type:         DataTypes.ENUM(
        'draft',
        'confirmed',
        'in_production',
        'quality_check',
        'ready',
        'delivered',
        'cancelled'
      ),
      allowNull:    false,
      defaultValue: 'draft'
    },
    priority: {
      type:         DataTypes.ENUM('low', 'normal', 'high', 'urgent'),
      allowNull:    false,
      defaultValue: 'normal'
    },
    printType: {      // DB column: print_type
      type:      DataTypes.ENUM('offset', 'digital', 'large_format', 'mixed'),
      allowNull: false
    },
    estimatedDeliveryDate: {  // DB column: estimated_delivery_date
      type:      DataTypes.DATEONLY,  // DATEONLY = DATE without time (YYYY-MM-DD)
      allowNull: false
    },
    actualDeliveryDate: {     // DB column: actual_delivery_date
      type:      DataTypes.DATEONLY,
      allowNull: true
    },
    totalAmount: {    // DB column: total_amount
      type:         DataTypes.DECIMAL(12, 2),
      allowNull:    false,
      defaultValue: 0.00
    },
    notes: {
      type:      DataTypes.TEXT,
      allowNull: true
    }
  },
  {
    sequelize,
    modelName:  'Order',
    tableName:  'orders',
    timestamps: true  // Manages created_at and updated_at
  }
);

module.exports = Order;
