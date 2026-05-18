// =============================================================================
// FILE: src/controllers/analytics.controller.js
// PURPOSE: Handles HTTP requests for the /analytics endpoints.
// =============================================================================

const analyticsService = require('../services/analytics.service');
const logger           = require('../utils/logger');

// =============================================================================
// GET /analytics/delays
// Returns all delayed orders with context about why they're delayed.
// =============================================================================
async function getDelays(req, res, next) {
  try {
    logger.debug('Analytics: fetching delayed orders');

    const result = await analyticsService.getDelayedOrders();

    logger.info('Analytics: delayed orders report generated', {
      totalDelayed: result.totalDelayed
    });

    return res.status(200).json({
      success: true,
      data:    result
    });

  } catch (error) {
    next(error);  // Pass to global error handler
  }
}


module.exports = { getDelays };
