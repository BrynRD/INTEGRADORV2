// =============================================================================
// FILE: src/services/tracking.service.js
// PURPOSE: Business logic for order tracking — the CORE of the system.
//
// BUSINESS RULES ENFORCED HERE:
//   1. Orders cannot skip production stages (must follow sequence_order)
//   2. Cannot start a stage if the order is already closed (delivered/cancelled)
//   3. Cannot advance if the target stage breaks the sequence
//   4. An order can only be marked 'delivered' when it completes the FINAL stage
//   5. Only ONE stage can be 'in_progress' per order at a time
//
// DESIGN RULE (enforced here):
//   order_tracking is the single source of truth.
//   production_schedule is for planning only — never read here.
// =============================================================================

const { Op }     = require('sequelize');
const AppError   = require('../utils/AppError');
const logger     = require('../utils/logger');
const cache      = require('../utils/cache');
const queue      = require('../jobs/queue');
const { Order, OrderTracking, ProductionStage, Operator, Machine } = require('../models');


// =============================================================================
// PRIVATE HELPER: Get the current active tracking record for an order
// (the one with status = 'in_progress')
//
// TRANSACTION CONSISTENCY — FOR UPDATE LOCK:
//   When inside a transaction, we pass `lock: Transaction.LOCK.UPDATE`.
//   This generates: SELECT ... FOR UPDATE
//
//   WHY: Without the lock, two simultaneous POST /tracking requests
//   for the same order could BOTH pass the _enforceStageProgression check
//   (both see "no in_progress stage"), and BOTH create a new first stage.
//   This is a race condition.
//
//   With FOR UPDATE: the second request is BLOCKED until the first commits
//   or rolls back. Then it re-reads the now-locked row and fails the check
//   correctly. This guarantees correctness at the database level.
// =============================================================================
async function _getCurrentStage(orderId, transaction = null) {
  const options = {
    where:   { orderId, status: 'in_progress' },
    include: [{ model: ProductionStage, as: 'stage' }],
    order:   [['createdAt', 'DESC']],
    transaction
  };

  // Add FOR UPDATE lock only when inside a transaction
  if (transaction) {
    const { Transaction } = require('sequelize');
    options.lock = Transaction.LOCK.UPDATE;
  }

  return OrderTracking.findOne(options);
}


// =============================================================================
// PRIVATE HELPER: Get the last COMPLETED stage for an order
// =============================================================================
async function _getLastCompletedStage(orderId, transaction = null) {
  const options = {
    where:   { orderId, status: 'completed' },
    include: [{ model: ProductionStage, as: 'stage' }],
    order:   [['createdAt', 'DESC']],   // Most recently completed
    transaction
  };

  if (transaction) {
    const { Transaction } = require('sequelize');
    options.lock = Transaction.LOCK.UPDATE;
  }

  return OrderTracking.findOne(options);
}


// =============================================================================
// PRIVATE HELPER: Get the final stage (highest sequence_order)
// Cached lazily — stages don't change at runtime.
// =============================================================================
let _finalStageCache = null;
async function _getFinalStage() {
  if (_finalStageCache) return _finalStageCache;

  _finalStageCache = await ProductionStage.findOne({
    where:  { isActive: 1 },
    order:  [['sequenceOrder', 'DESC']],  // Highest sequence_order = last stage
    limit:  1
  });

  return _finalStageCache;
}


// =============================================================================
// PRIVATE HELPER: Enforce stage progression rules
//
// Rules:
//   - If no stages have been started: new stage must have sequence_order = 1
//   - If a stage is currently in_progress: new stage must be sequence + 1
//   - If last stage was completed (no in_progress): new stage must be sequence + 1
//
// This prevents:
//   - Jumping from stage 2 directly to stage 5
//   - Re-doing a stage that was already completed
//   - Starting at a stage other than the first
// =============================================================================
async function _enforceStageProgression(orderId, targetStage, transaction) {

  // Find the currently active stage
  const currentTracking = await _getCurrentStage(orderId, transaction);

  if (currentTracking) {
    // There IS an active stage — the new one must be exactly the next in sequence
    const currentSeq = currentTracking.stage.sequenceOrder;
    const targetSeq  = targetStage.sequenceOrder;

    if (targetSeq !== currentSeq + 1) {
      throw new AppError(
        `Stage sequence violation: cannot skip stages.`,
        422,
        [
          `Current stage: "${currentTracking.stage.name}" (step ${currentSeq})`,
          `Requested stage: "${targetStage.name}" (step ${targetSeq})`,
          `Expected next stage: step ${currentSeq + 1}`
        ]
      );
    }

    return;  // Progression is valid
  }

  // No in_progress stage — check if any stages were previously completed
  const lastCompleted = await _getLastCompletedStage(orderId, transaction);

  if (lastCompleted) {
    // Stages were completed but no current in_progress — allow the next one
    const expectedSeq = lastCompleted.stage.sequenceOrder + 1;
    const targetSeq   = targetStage.sequenceOrder;

    if (targetSeq !== expectedSeq) {
      throw new AppError(
        `Stage sequence violation: cannot skip stages.`,
        422,
        [
          `Last completed stage: "${lastCompleted.stage.name}" (step ${lastCompleted.stage.sequenceOrder})`,
          `Requested stage: "${targetStage.name}" (step ${targetSeq})`,
          `Expected next stage: step ${expectedSeq}`
        ]
      );
    }

    return;  // Valid
  }

  // No stages at all — this is the FIRST stage for this order
  // It must have sequence_order = 1
  if (targetStage.sequenceOrder !== 1) {
    throw new AppError(
      `Orders must start at the first production stage.`,
      422,
      [
        `Requested stage: "${targetStage.name}" (step ${targetStage.sequenceOrder})`,
        `Expected: stage with step 1 (the first stage in the workflow)`
      ]
    );
  }
}


// =============================================================================
// ADVANCE ORDER TO A NEW STAGE  (public — called by the controller)
// =============================================================================
async function advanceToStage({ orderId, stageId, operatorId, machineId, notes, performedBy = null }) {
  // performedBy = { id, email, role } from req.user (set by auth middleware)
  const { sequelize } = require('../models');
  const transaction   = await sequelize.transaction();

  try {
    // -------------------------------------------------------------------------
    // STEP 1: Validate the order exists and is not closed
    // -------------------------------------------------------------------------
    const order = await Order.findByPk(orderId, { transaction });

    if (!order) {
      throw new AppError(`Order with id ${orderId} not found`, 404);
    }
    if (order.status === 'delivered') {
      throw new AppError(
        `Order "${order.orderNumber}" has already been delivered. No further tracking allowed.`,
        409
      );
    }
    if (order.status === 'cancelled') {
      throw new AppError(
        `Order "${order.orderNumber}" is cancelled. Cannot add tracking records.`,
        409
      );
    }

    // -------------------------------------------------------------------------
    // STEP 2: Validate the target production stage exists
    // -------------------------------------------------------------------------
    const targetStage = await ProductionStage.findByPk(stageId, { transaction });

    if (!targetStage) {
      throw new AppError(`Production stage with id ${stageId} not found`, 404);
    }
    if (!targetStage.isActive) {
      throw new AppError(
        `Stage "${targetStage.name}" is inactive and cannot be used`,
        400
      );
    }

    // -------------------------------------------------------------------------
    // STEP 3: Validate operator (if provided)
    // -------------------------------------------------------------------------
    if (operatorId) {
      const operator = await Operator.findByPk(operatorId, { transaction });
      if (!operator) {
        throw new AppError(`Operator with id ${operatorId} not found`, 404);
      }
      if (operator.status !== 'active') {
        throw new AppError(
          `Operator "${operator.firstName} ${operator.lastName}" is ${operator.status}. Only active operators can be assigned.`,
          400
        );
      }
    }

    // -------------------------------------------------------------------------
    // STEP 4: Validate machine (if provided)
    // -------------------------------------------------------------------------
    if (machineId) {
      const machine = await Machine.findByPk(machineId, { transaction });
      if (!machine) {
        throw new AppError(`Machine with id ${machineId} not found`, 404);
      }
      if (machine.status === 'inactive') {
        throw new AppError(
          `Machine "${machine.name}" is inactive and cannot be assigned.`,
          400
        );
      }
      if (machine.status === 'maintenance') {
        throw new AppError(
          `Machine "${machine.name}" is currently under maintenance.`,
          409
        );
      }
    }

    // -------------------------------------------------------------------------
    // STEP 5: Enforce stage progression — NO SKIPPING STAGES
    // -------------------------------------------------------------------------
    await _enforceStageProgression(orderId, targetStage, transaction);

    // -------------------------------------------------------------------------
    // STEP 6: Close the currently in_progress stage (if any)
    // This atomically transitions from one stage to the next.
    // -------------------------------------------------------------------------
    const closedCount = await OrderTracking.update(
      { status: 'completed', completedAt: new Date() },
      {
        where:       { orderId, status: 'in_progress' },
        transaction
      }
    );

    if (closedCount[0] > 0) {
      logger.info(`Tracking: closed previous stage for order ${order.orderNumber}`);
    }

    // -------------------------------------------------------------------------
    // STEP 7: Create the new tracking record
    // -------------------------------------------------------------------------
    const newTracking = await OrderTracking.create(
      {
        orderId,
        stageId,
        operatorId: operatorId || null,
        machineId:  machineId  || null,
        status:     'in_progress',
        startedAt:  new Date(),
        notes:      notes || null
      },
      { transaction }
    );

    // -------------------------------------------------------------------------
    // STEP 8: Update order status
    // RULE: Order becomes 'delivered' only when the FINAL stage is started.
    // The final stage is determined by the highest sequence_order in the DB.
    // -------------------------------------------------------------------------
    const finalStage = await _getFinalStage();
    const isFinalStage = (targetStage.sequenceOrder === finalStage.sequenceOrder);

    let newOrderStatus;
    if (isFinalStage) {
      newOrderStatus = 'delivered';
    } else if (targetStage.name.toLowerCase() === 'quality control') {
      newOrderStatus = 'quality_check';
    } else if (targetStage.name.toLowerCase() === 'packaging' || targetStage.name.toLowerCase().includes('packag')) {
      newOrderStatus = 'ready';
    } else {
      newOrderStatus = 'in_production';
    }

    await Order.update(
      {
        status: newOrderStatus,
        ...(isFinalStage && { actualDeliveryDate: new Date() })
      },
      { where: { id: orderId }, transaction }
    );

    // -------------------------------------------------------------------------
    // STEP 9: Commit everything
    // -------------------------------------------------------------------------
    await transaction.commit();

    logger.info(`Tracking: order ${order.orderNumber} advanced to stage "${targetStage.name}"`, {
      orderId,
      stageId,
      operatorId,
      machineId,
      newOrderStatus,
      performedBy: performedBy ? `${performedBy.email} (${performedBy.role})` : 'system'
    });

    // -------------------------------------------------------------------------
    // CACHE INVALIDATION
    // A tracking change affects: orders list, production view, analytics
    // We delete these keys so the next request re-queries fresh data.
    // This is "write-invalidate" strategy: on write → delete cache (not update).
    // -------------------------------------------------------------------------
    const ordersInvalidated = cache.delByPrefix('orders:');
    cache.del('production:current');
    cache.del('analytics:delays');
    logger.debug(`Cache invalidated: ${ordersInvalidated} order keys + production + analytics`);

    // -------------------------------------------------------------------------
    // BACKGROUND JOBS (fire-and-forget)
    // These run after the HTTP response is already sent to the client.
    // -------------------------------------------------------------------------
    queue.add('stage-advanced-notification', {
      orderNumber: order.orderNumber,
      stageName:   targetStage.name,
      operatorName: operatorId ? `Operator #${operatorId}` : 'Unassigned'
    });

    // Return the new tracking record with full details
    return await getTrackingById(newTracking.id);

  } catch (error) {
    await transaction.rollback();

    // Re-throw operational errors as-is, wrap unexpected ones
    if (error.isOperational) throw error;

    logger.error('Tracking: unexpected error in advanceToStage', {
      error:   error.message,
      orderId,
      stageId
    });
    throw new AppError('An error occurred while updating the production stage', 500);
  }
}


// =============================================================================
// GET THE FULL TRACKING HISTORY OF AN ORDER
// =============================================================================
async function getOrderTrackingHistory(orderId) {
  const order = await Order.findByPk(orderId);

  if (!order) {
    throw new AppError(`Order with id ${orderId} not found`, 404);
  }

  const history = await OrderTracking.findAll({
    where: { orderId },
    include: [
      {
        model:      ProductionStage,
        as:         'stage',
        attributes: ['id', 'name', 'sequenceOrder', 'estimatedDurationHours']
      },
      {
        model:      Operator,
        as:         'operator',
        attributes: ['id', 'firstName', 'lastName']
      },
      {
        model:      Machine,
        as:         'machine',
        attributes: ['id', 'name', 'machineType']
      }
    ],
    order: [['createdAt', 'ASC']]
  });

  // Enrich each record with the actual duration (if completed)
  const enrichedHistory = history.map((record) => {
    const r = record.toJSON();

    if (r.startedAt && r.completedAt) {
      const ms = new Date(r.completedAt) - new Date(r.startedAt);
      r.actualDurationHours = parseFloat((ms / (1000 * 60 * 60)).toFixed(2));
    } else if (r.startedAt && r.status === 'in_progress') {
      const ms = new Date() - new Date(r.startedAt);
      r.actualDurationHours = parseFloat((ms / (1000 * 60 * 60)).toFixed(2));
    } else {
      r.actualDurationHours = null;
    }

    return r;
  });

  return {
    order: {
      id:          order.id,
      orderNumber: order.orderNumber,
      status:      order.status,
      priority:    order.priority,
      estimatedDeliveryDate: order.estimatedDeliveryDate,
      actualDeliveryDate:    order.actualDeliveryDate
    },
    stagesCompleted: history.filter(t => t.status === 'completed').length,
    currentStage:    history.find(t => t.status === 'in_progress') || null,
    history:         enrichedHistory
  };
}


// =============================================================================
// HELPER: Get one tracking record with full associations (used internally)
// =============================================================================
async function getTrackingById(id) {
  return OrderTracking.findByPk(id, {
    include: [
      { model: ProductionStage, as: 'stage' },
      { model: Operator,        as: 'operator', attributes: ['id', 'firstName', 'lastName'] },
      { model: Machine,         as: 'machine',  attributes: ['id', 'name', 'machineType'] }
    ]
  });
}


module.exports = {
  advanceToStage,
  getOrderTrackingHistory
};
