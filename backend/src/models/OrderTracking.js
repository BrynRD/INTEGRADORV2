// =============================================================================
// FILE: src/models/OrderTracking.js
// PURPOSE: Sequelize model for the "order_tracking" table.
//
// THIS IS THE MOST IMPORTANT MODEL IN THE SYSTEM.
//
// Every time an order moves to a new production stage, a new row is inserted
// here. This table is the source of truth for:
//   - What is happening RIGHT NOW (status = 'in_progress')
//   - What has ALREADY HAPPENED (status = 'completed')
//   - The FULL HISTORY of an order
//
// Rule: only ONE tracking record per order should have status = 'in_progress'
//       at any given time. When a new stage starts, the previous one
//       is marked as 'completed'. This logic lives in the service layer.
// =============================================================================

const { DataTypes, Model } = require('sequelize');
const sequelize = require('../config/database');

class OrderTracking extends Model {}

OrderTracking.init(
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
    stageId: {        // DB column: stage_id — Foreign Key to production_stages.id
      type:      DataTypes.INTEGER.UNSIGNED,
      allowNull: false
    },
    operatorId: {     // DB column: operator_id — Foreign Key to operators.id (nullable)
      type:      DataTypes.INTEGER.UNSIGNED,
      allowNull: true
    },
    machineId: {      // DB column: machine_id — Foreign Key to machines.id (nullable)
      type:      DataTypes.INTEGER.UNSIGNED,
      allowNull: true
    },
    status: {
      type:         DataTypes.ENUM('pending', 'in_progress', 'completed', 'skipped', 'blocked'),
      allowNull:    false,
      defaultValue: 'pending'
    },
    startedAt: {      // DB column: started_at — when work on this stage actually began
      type:      DataTypes.DATE,
      allowNull: true
    },
    completedAt: {    // DB column: completed_at — when this stage finished
      type:      DataTypes.DATE,
      allowNull: true
    },
    notes: {
      type:      DataTypes.TEXT,
      allowNull: true
    }
  },
  {
    sequelize,
    modelName:  'OrderTracking',
    tableName:  'order_tracking',
    timestamps: true,
    updatedAt:  false   // order_tracking has created_at but NOT updated_at
    // (tracking records are immutable — once created, they should not be edited,
    //  except for completedAt which is set by the service when the stage finishes)
  }
);

module.exports = OrderTracking;
