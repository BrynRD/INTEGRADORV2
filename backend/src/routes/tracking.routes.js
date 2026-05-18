// =============================================================================
// FILE: src/routes/tracking.routes.js
// PURPOSE: Defines the URL path for creating tracking records.
//
// ROUTES DEFINED HERE:
//   POST /tracking → move an order to a new production stage
//
// NOTE: GET tracking history is under /orders/:id/tracking (see order.routes.js)
//       because it semantically belongs to the order resource.
// =============================================================================

const express = require('express');
const router  = express.Router();

const trackingController             = require('../controllers/tracking.controller');
const { validate }                   = require('../middleware/validate');
const { requireAuth, requireRole }   = require('../middleware/auth');
const { advanceToStageSchema }       = require('../validators/tracking.validator');

// POST /tracking requires auth — any logged-in user can advance stages
// (admin, supervisor, and operator roles are all allowed)
router.post(
  '/',
  requireAuth,                            // Must be logged in
  validate(advanceToStageSchema),         // Input must be valid
  trackingController.advanceToStage       // Then run the logic
);

module.exports = router;
