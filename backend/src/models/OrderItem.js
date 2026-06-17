// =============================================================================
// FILE: src/models/OrderItem.js
// PURPOSE: Sequelize model for the "order_items" table.
//          Represents individual products within an order
//          (e.g., "500 flyers" and "200 brochures" in the same order).
// =============================================================================

const { DataTypes, Model } = require('sequelize');
const sequelize = require('../config/database');

class OrderItem extends Model {}

OrderItem.init(
  {
    id: {
      type:          DataTypes.INTEGER.UNSIGNED,
      primaryKey:    true,
      autoIncrement: true
    },
    orderId: {        // DB column: order_id — Foreign Key to orders.id
      type:      DataTypes.INTEGER.UNSIGNED,
      allowNull: false
    },
    productName: {    // DB column: product_name
      type:      DataTypes.STRING(150),
      allowNull: false
    },
    productType: {    // DB column: product_type
      type:      DataTypes.STRING(50),
      allowNull: false
    },
    quantity: {
      type:      DataTypes.INTEGER.UNSIGNED,
      allowNull: false
    },
    widthCm: {        // DB column: width_cm
      type:      DataTypes.DECIMAL(8, 2),
      allowNull: true
    },
    heightCm: {       // DB column: height_cm
      type:      DataTypes.DECIMAL(8, 2),
      allowNull: true
    },
    paperType: {      // DB column: paper_type
      type:      DataTypes.STRING(100),
      allowNull: true
    },
    colors: {
      type:      DataTypes.STRING(30),
      allowNull: true
    },
    finishing: {
      type:      DataTypes.STRING(150),
      allowNull: true
    },
    unitPrice: {      // DB column: unit_price
      type:         DataTypes.DECIMAL(10, 4),
      allowNull:    false,
      defaultValue: 0.0000
    },
    subtotal: {       // DB column: subtotal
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
    modelName:  'OrderItem',
    tableName:  'order_items',
    timestamps: false   // This table has NO created_at / updated_at columns
  }
);

module.exports = OrderItem;
