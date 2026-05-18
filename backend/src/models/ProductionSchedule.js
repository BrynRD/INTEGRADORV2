// =============================================================================
// FILE: src/models/ProductionSchedule.js
// PURPOSE: Sequelize model for the "production_schedule" table.
//
// IMPORTANT CLARIFICATION (system design rule):
//   production_schedule = PLANNED future work
//   order_tracking      = ACTUAL real-time execution + history
//
// This model stores future intentions.
// OrderTracking stores what actually happened.
// The system reports reality using order_tracking, not this table.
// =============================================================================

const { DataTypes, Model } = require('sequelize');
const sequelize = require('../config/database');

class ProductionSchedule extends Model {}

ProductionSchedule.init(
  {
    id: {
      type:          DataTypes.INTEGER.UNSIGNED,
      primaryKey:    true,
      autoIncrement: true
    },
    orderId: {          // DB column: order_id
      type:      DataTypes.INTEGER.UNSIGNED,
      allowNull: false
    },
    stageId: {          // DB column: stage_id
      type:      DataTypes.INTEGER.UNSIGNED,
      allowNull: false
    },
    machineId: {        // DB column: machine_id (can be null if TBD)
      type:      DataTypes.INTEGER.UNSIGNED,
      allowNull: true
    },
    operatorId: {       // DB column: operator_id (can be null if TBD)
      type:      DataTypes.INTEGER.UNSIGNED,
      allowNull: true
    },
    scheduledStart: {   // DB column: scheduled_start
      type:      DataTypes.DATE,
      allowNull: false
    },
    scheduledEnd: {     // DB column: scheduled_end
      type:      DataTypes.DATE,
      allowNull: false
    },
    actualStart: {      // DB column: actual_start — filled when work begins
      type:      DataTypes.DATE,
      allowNull: true
    },
    actualEnd: {        // DB column: actual_end — filled when work ends
      type:      DataTypes.DATE,
      allowNull: true
    },
    status: {
      type:         DataTypes.ENUM('scheduled', 'in_progress', 'completed', 'cancelled', 'rescheduled'),
      allowNull:    false,
      defaultValue: 'scheduled'
    },
    notes: {
      type:      DataTypes.TEXT,
      allowNull: true
    }
  },
  {
    sequelize,
    modelName:  'ProductionSchedule',
    tableName:  'production_schedule',
    timestamps: true    // Has created_at and updated_at
  }
);

module.exports = ProductionSchedule;
