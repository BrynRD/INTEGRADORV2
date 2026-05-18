// =============================================================================
// FILE: src/controllers/tracking.controller.js
// PURPOSE: Handles HTTP requests for the /tracking endpoints.
//
// WHAT CHANGED FROM V1:
//   - Removed all manual validation (now Joi middleware handles it)
//   - Controllers are now just thin pass-through to services
//   - Error handling is centralized in app.js via next(error)
// =============================================================================

const trackingService = require('../services/tracking.service');
const logger          = require('../utils/logger');

// =============================================================================
// POST /tracking
// Body already validated by Joi middleware — just call the service.
// =============================================================================
async function advanceToStage(req, res, next) {
  try {
    const tracking = await trackingService.advanceToStage({
      ...req.body,
      performedBy: req.user || null    // Populated by requireAuth middleware
    });

    return res.status(201).json({
      success: true,
      message: `Order advanced to stage "${tracking.stage.name}"`,
      data:    tracking
    });

  } catch (error) {
    next(error);
  }
}


// =============================================================================
// GET /orders/:id/tracking
// =============================================================================
async function getOrderTrackingHistory(req, res, next) {
  try {
    const id     = parseInt(req.params.id, 10);
    const result = await trackingService.getOrderTrackingHistory(id);

    return res.status(200).json({
      success: true,
      data:    result
    });

  } catch (error) {
    next(error);
  }
}


module.exports = {
  advanceToStage,
  getOrderTrackingHistory
};
