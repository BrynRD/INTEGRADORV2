// =============================================================================
// FILE: src/routes/analytics.routes.js
// PURPOSE: Defines routes for the /analytics endpoint group.
//
// ROUTES:
//   GET /analytics/delays → delayed orders report
// =============================================================================

const express = require('express');
const router  = express.Router();

const analyticsController = require('../controllers/analytics.controller');

router.get('/delays', analyticsController.getDelays);  // GET /api/analytics/delays

module.exports = router;
