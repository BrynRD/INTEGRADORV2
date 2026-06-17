// =============================================================================
// FILE: src/services/analytics.service.js (FIXED)
// =============================================================================

const { Op }    = require('sequelize');
const cache     = require('../utils/cache');
const config    = require('../config/env');
const logger    = require('../utils/logger');
const queue     = require('../jobs/queue');

const {
  Order,
  Client,
  OrderTracking,
  ProductionStage,
  Operator,
  Machine
} = require('../models');


async function getDelayedOrders() {
  const CACHE_KEY = 'analytics:delays';

  const cached = cache.get(CACHE_KEY);
  if (cached) {
    logger.debug('Cache HIT: analytics:delays');
    return cached;
  }

  logger.debug('Cache MISS: analytics:delays');

  const today = new Date();
  today.setHours(0, 0, 0, 0);

  try {

    // Use camelCase Sequelize attribute names throughout.
    // underscored: true (set in database.js) maps camelCase → snake_case in SQL automatically.
    // Model instances always expose camelCase attribute names regardless of DB column names.
    const delayedOrders = await Order.findAll({
      where: {
        estimatedDeliveryDate: {
          [Op.lt]: today
        },
        status: {
          [Op.notIn]: ['delivered', 'cancelled']
        }
      },
      include: [
        {
          model: Client,
          as: 'client',
          attributes: ['id', 'companyName', 'contactName', 'phone', 'email']
        }
      ],
      order: [['estimatedDeliveryDate', 'ASC']]
    });

    if (delayedOrders.length === 0) {
      return { totalDelayed: 0, orders: [] };
    }

    const enriched = await Promise.all(
      delayedOrders.map(async (order) => {

        const currentTracking = await OrderTracking.findOne({
          where: { orderId: order.id, status: 'in_progress' },
          include: [
            {
              model: ProductionStage,
              as: 'stage',
              attributes: ['id', 'name', 'sequenceOrder']
            },
            {
              model: Operator,
              as: 'operator',
              attributes: ['id', 'firstName', 'lastName']
            },
            {
              model: Machine,
              as: 'machine',
              attributes: ['id', 'name', 'machineType']
            }
          ]
        });

        const deadline = new Date(order.estimatedDeliveryDate);
        deadline.setHours(0, 0, 0, 0);

        const daysOverdue = Math.floor(
          (today - deadline) / (1000 * 60 * 60 * 24)
        );

        const stagesCompleted = await OrderTracking.count({
          where: { orderId: order.id, status: 'completed' }
        });

        return {
          orderId: order.id,
          orderNumber: order.orderNumber,
          priority: order.priority,
          status: order.status,
          printType: order.printType,

          client: order.client
            ? {
                id: order.client.id,
                companyName: order.client.companyName,
                contactName: order.client.contactName,
                phone: order.client.phone,
                email: order.client.email
              }
            : null,

          estimatedDeliveryDate: order.estimatedDeliveryDate,
          daysOverdue,
          totalAmount: parseFloat(order.totalAmount),
          stagesCompleted,

          currentStage: currentTracking
            ? {
                stage: currentTracking.stage,
                operator: currentTracking.operator,
                machine: currentTracking.machine,
                startedAt: currentTracking.startedAt,
                hoursStuck: currentTracking.startedAt
                  ? parseFloat(
                      ((new Date() - new Date(currentTracking.startedAt)) /
                        (1000 * 60 * 60)
                      ).toFixed(1)
                    )
                  : null
              }
            : null
        };
      })
    );

    const totalDaysLost = enriched.reduce((sum, o) => sum + o.daysOverdue, 0);

    const byPriority = {
      urgent: enriched.filter(o => o.priority === 'urgent').length,
      high:   enriched.filter(o => o.priority === 'high').length,
      normal: enriched.filter(o => o.priority === 'normal').length,
      low:    enriched.filter(o => o.priority === 'low').length
    };

    const result = {
      totalDelayed: enriched.length,
      averageDaysOverdue: enriched.length > 0
        ? parseFloat((totalDaysLost / enriched.length).toFixed(1))
        : 0,
      byPriority,
      orders: enriched
    };

    cache.set(CACHE_KEY, result, config.cache.ttl.analytics);

    enriched.forEach((order) => {
      if (order.daysOverdue >= 1) {
        queue.add('log-delay-event', {
          orderNumber: order.orderNumber,
          clientName: order.client?.companyName,
          daysOverdue: order.daysOverdue,
          currentStage: order.currentStage?.stage?.name || 'Unknown'
        });
      }
    });

    return result;

  } catch (error) {
    logger.error('ERROR in getDelayedOrders:', error);
    throw error;
  }
}

module.exports = { getDelayedOrders };