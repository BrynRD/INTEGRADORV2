// =============================================================================
// FILE: src/models/index.js
// PURPOSE: Central hub — imports all models, defines associations, exports everything.
//
// HOW SEQUELIZE MODELS WORK IN THIS PROJECT:
//   Each model file (User.js, Order.js, etc.) defines its own class and calls
//   Model.init() directly, importing the sequelize instance from config/database.js.
//   This file does NOT call init() — the models are already initialized.
//   This file ONLY:
//     1. Imports all initialized models
//     2. Defines the relationships between them (associations)
//     3. Exports everything so services can do:
//          const { Order, Client, sequelize } = require('../models')
//
// WHY ASSOCIATIONS LIVE HERE (not in each model file):
//   Associations are bidirectional — Order knows about Client AND Client knows about Order.
//   If both model files tried to import each other to define associations, we'd get
//   circular imports (Order imports Client imports Order → crash).
//   Defining all associations in this one central file avoids that problem.
//
// PREVIOUSLY BROKEN:
//   - ProductionStage was a factory function, not a model class
//   - The init loop called model.init() on already-initialized models with undefined arguments
//   - No associations were defined
//   - Nothing was exported — all destructured imports in services returned undefined
// =============================================================================

// --- Sequelize instance (needed by services for transactions) ---
const sequelize = require('../config/database');

// --- Import all models (already initialized by their own files) ---
const User               = require('./User');
const Client             = require('./Client');
const Order              = require('./Order');
const OrderItem          = require('./OrderItem');
const ProductionStage    = require('./ProductionStage');
const Machine            = require('./Machine');
const Operator           = require('./Operator');
const OrderTracking      = require('./OrderTracking');
const ProductionSchedule = require('./ProductionSchedule');
const InventoryMaterial  = require('./InventoryMaterial');
const InventoryMovement  = require('./InventoryMovement');


// =============================================================================
// ASSOCIATIONS
//
// Sequelize association methods:
//   hasMany(Target, options)    → this model has many Target rows (one-to-many, source side)
//   belongsTo(Target, options)  → this model has a FK pointing to Target (one-to-many, FK side)
//
// The `as` alias MUST match what the services use in their `include` arrays.
// Example: Order.hasMany(OrderTracking, { as: 'tracking' }) means:
//   Order.findByPk(1, { include: [{ model: OrderTracking, as: 'tracking' }] })  ← works
//   Order.findByPk(1, { include: [{ model: OrderTracking, as: 'history'  }] })  ← fails
//
// foreignKey names use camelCase here because `underscored: true` (set in database.js)
// automatically maps them to snake_case column names in SQL.
// =============================================================================


// --- Client ↔ Order (one client, many orders) ---
Client.hasMany(Order, { foreignKey: 'clientId', as: 'orders' });
Order.belongsTo(Client, { foreignKey: 'clientId', as: 'client' });


// --- Order ↔ OrderItem (one order, many line items) ---
Order.hasMany(OrderItem, { foreignKey: 'orderId', as: 'items' });
OrderItem.belongsTo(Order, { foreignKey: 'orderId', as: 'order' });


// --- Order ↔ OrderTracking (one order, many tracking records) ---
Order.hasMany(OrderTracking, { foreignKey: 'orderId', as: 'tracking' });
OrderTracking.belongsTo(Order, { foreignKey: 'orderId', as: 'order' });


// --- ProductionStage ↔ OrderTracking (one stage, many tracking records) ---
ProductionStage.hasMany(OrderTracking, { foreignKey: 'stageId', as: 'trackings' });
OrderTracking.belongsTo(ProductionStage, { foreignKey: 'stageId', as: 'stage' });


// --- Operator ↔ OrderTracking (one operator, many tracking records) ---
Operator.hasMany(OrderTracking, { foreignKey: 'operatorId', as: 'trackings' });
OrderTracking.belongsTo(Operator, { foreignKey: 'operatorId', as: 'operator' });


// --- Machine ↔ OrderTracking (one machine, many tracking records) ---
Machine.hasMany(OrderTracking, { foreignKey: 'machineId', as: 'trackings' });
OrderTracking.belongsTo(Machine, { foreignKey: 'machineId', as: 'machine' });


// --- Order ↔ ProductionSchedule (one order, many schedule slots) ---
Order.hasMany(ProductionSchedule, { foreignKey: 'orderId', as: 'schedules' });
ProductionSchedule.belongsTo(Order, { foreignKey: 'orderId', as: 'order' });


// --- ProductionStage ↔ ProductionSchedule ---
ProductionStage.hasMany(ProductionSchedule, { foreignKey: 'stageId', as: 'schedules' });
ProductionSchedule.belongsTo(ProductionStage, { foreignKey: 'stageId', as: 'stage' });


// --- Machine ↔ ProductionSchedule ---
Machine.hasMany(ProductionSchedule, { foreignKey: 'machineId', as: 'schedules' });
ProductionSchedule.belongsTo(Machine, { foreignKey: 'machineId', as: 'machine' });


// --- Operator ↔ ProductionSchedule ---
Operator.hasMany(ProductionSchedule, { foreignKey: 'operatorId', as: 'schedules' });
ProductionSchedule.belongsTo(Operator, { foreignKey: 'operatorId', as: 'operator' });


// --- InventoryMaterial ↔ InventoryMovement (one material, many in/out movements) ---
InventoryMaterial.hasMany(InventoryMovement, { foreignKey: 'materialId', as: 'movements' });
InventoryMovement.belongsTo(InventoryMaterial, { foreignKey: 'materialId', as: 'material' });


// --- Operator ↔ InventoryMovement (who registered the stock movement) ---
Operator.hasMany(InventoryMovement, { foreignKey: 'operatorId', as: 'inventoryMovements' });
InventoryMovement.belongsTo(Operator, { foreignKey: 'operatorId', as: 'operator' });


// =============================================================================
// EXPORTS
// Services import from here:
//   const { Order, OrderTracking, sequelize } = require('../models');
// =============================================================================
module.exports = {
  sequelize,            // The Sequelize instance — needed for transactions and authenticate()

  // Models
  User,
  Client,
  Order,
  OrderItem,
  ProductionStage,
  Machine,
  Operator,
  OrderTracking,
  ProductionSchedule,
  InventoryMaterial,
  InventoryMovement
};
