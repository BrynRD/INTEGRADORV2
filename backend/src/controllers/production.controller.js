const { ProductionStage } = require('../models');
const productionService   = require('../services/production.service');
const logger              = require('../utils/logger');

// ======================================================
// GET /production/stages
// ======================================================
async function getStages(req, res) {
  try {
    const stages = await ProductionStage.findAll({
      where: { isActive: 1 },
      order: [['sequenceOrder', 'ASC']]
    });

    res.json({ success: true, data: stages });
  } catch (error) {
    logger.error('Error fetching production stages', { error: error.message });
    res.status(500).json({ success: false, message: 'Error fetching production stages' });
  }
}

// ======================================================
// GET /production/current
// Returns all active orders with their current stage info.
// Response shape: { success, totalActive, overdue, dueSoon, asOf, data: [...] }
// ======================================================
async function getCurrentProduction(req, res, next) {
  try {
    const orders = await productionService.getCurrentProduction();

    const overdue  = orders.filter(o => o.deadlineStatus === 'overdue').length;
    const dueSoon  = orders.filter(o => o.deadlineStatus === 'due_soon').length;

    res.json({
      success:     true,
      totalActive: orders.length,
      overdue,
      dueSoon,
      asOf:        new Date().toISOString(),
      data:        orders
    });
  } catch (error) {
    next(error);
  }
}

module.exports = { getStages, getCurrentProduction };
