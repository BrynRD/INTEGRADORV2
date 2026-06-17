const { Op } = require('sequelize');
const cache = require('../utils/cache');
const config = require('../config/env');
const logger = require('../utils/logger');
const { Order, Client, OrderTracking, ProductionStage, Operator, Machine } = require('../models');

async function getCurrentProduction() {
  const CACHE_KEY = 'production:current';

  const cached = cache.get(CACHE_KEY);
  if (cached) {
    logger.debug('Cache HIT: production:current');
    return cached;
  }

  logger.debug('Cache MISS: production:current');

  const activeOrders = await Order.findAll({
    where: {
      status: {
        [Op.notIn]: ['delivered', 'cancelled']
      }
    },
    include: [
      {
        model: Client,
        as: 'client',
        attributes: ['id', 'companyName', 'contactName', 'phone']
      }
    ],
    order: [['estimatedDeliveryDate', 'ASC']]
  });

  if (activeOrders.length === 0) return [];

  const result = await Promise.all(
    activeOrders.map(async (order) => {

      const currentTracking = await OrderTracking.findOne({
        where: {
          orderId: order.id,
          status: 'in_progress'
        },
        include: [
          {
            model: ProductionStage,
            as: 'stage',
            attributes: ['id', 'name', 'sequenceOrder', 'estimatedDurationHours']
          },
          {
            model: Operator,
            as: 'operator',
            attributes: ['id', 'firstName', 'lastName']
          },
          {
            model: Machine,
            as: 'machine',
            attributes: ['id', 'name', 'machineType', 'status']
          }
        ],
        order: [['createdAt', 'DESC']]
      });

      const today = new Date();
      today.setHours(0, 0, 0, 0);

      const deadline = new Date(order.estimatedDeliveryDate);
      const daysLeft = Math.ceil((deadline - today) / (1000 * 60 * 60 * 24));

      let deadlineStatus;
      if (daysLeft < 0) deadlineStatus = 'overdue';
      else if (daysLeft <= 1) deadlineStatus = 'due_soon';
      else deadlineStatus = 'on_track';

      let hoursInCurrentStage = null;
      if (currentTracking?.startedAt) {
        const msElapsed = new Date() - new Date(currentTracking.startedAt);
        hoursInCurrentStage = parseFloat((msElapsed / (1000 * 60 * 60)).toFixed(1));
      }

      return {
        orderId: order.id,
        orderNumber: order.orderNumber,
        priority: order.priority,
        status: order.status,
        client: order.client,
        estimatedDeliveryDate: order.estimatedDeliveryDate,
        daysUntilDeadline: daysLeft,
        deadlineStatus,

        currentStage: currentTracking
          ? {
              trackingId: currentTracking.id,
              stage: currentTracking.stage,
              operator: currentTracking.operator,
              machine: currentTracking.machine,
              startedAt: currentTracking.startedAt,
              hoursInCurrentStage,
              notes: currentTracking.notes
            }
          : null,

        totalAmount: parseFloat(order.totalAmount)
      };
    })
  );

  const priority = { overdue: 0, due_soon: 1, on_track: 2 };
  result.sort((a, b) => priority[a.deadlineStatus] - priority[b.deadlineStatus]);

  cache.set(CACHE_KEY, result, config.cache.ttl.production);

  return result;
}

module.exports = { getCurrentProduction };