// =============================================================================
// FILE: src/routes/index.js
// PURPOSE: The router aggregator — registers all route groups under their
//          base paths and exports a single router for app.js to use.
//
// URL STRUCTURE:
//   /api/orders          → order.routes.js
//   /api/tracking        → tracking.routes.js
//   /api/production      → production.routes.js
//
// WHY /api PREFIX?
//   It clearly distinguishes API endpoints from future static file routes.
//   It also allows versioning later: /api/v2/orders
// =============================================================================

const express = require('express');
const router  = express.Router();

// Import each route module
const authRoutes       = require('./auth.routes');
const clientRoutes     = require('./client.routes');
const orderRoutes      = require('./order.routes');
const trackingRoutes   = require('./tracking.routes');
const productionRoutes = require('./production.routes');
const analyticsRoutes  = require('./analytics.routes');

// Register route groups
router.use('/auth',       authRoutes);        // All /api/auth/* routes (public)
router.use('/clients',    clientRoutes);      // All /api/clients/* routes (public read)
router.use('/orders',     orderRoutes);       // All /api/orders/* routes
router.use('/tracking',   trackingRoutes);    // All /api/tracking/* routes
router.use('/production', productionRoutes);  // All /api/production/* routes
router.use('/analytics',  analyticsRoutes);   // All /api/analytics/* routes


// =============================================================================
// EXTENDED HEALTH CHECK
// Returns: DB connectivity, server uptime, memory usage.
// Used by monitoring tools (UptimeRobot, AWS health checks, etc.)
// This is the ONE endpoint that must NEVER be rate-limited or auth-protected.
// =============================================================================
router.get('/health', async (req, res) => {
  const { sequelize } = require('../models');
  const cache         = require('../utils/cache');
  const queue         = require('../jobs/queue');

  // Check database connectivity
  let dbStatus   = 'connected';
  let dbLatencyMs = null;

  try {
    const dbStart = Date.now();
    await sequelize.authenticate();        // Runs: SELECT 1+1 AS result
    dbLatencyMs = Date.now() - dbStart;
  } catch {
    dbStatus = 'disconnected';
  }

  // Memory usage in MB (easier to read than raw bytes)
  const memUsage = process.memoryUsage();
  const memory = {
    heapUsedMB:  Math.round(memUsage.heapUsed  / 1024 / 1024),
    heapTotalMB: Math.round(memUsage.heapTotal / 1024 / 1024),
    externalMB:  Math.round(memUsage.external   / 1024 / 1024),
    rssMB:       Math.round(memUsage.rss        / 1024 / 1024)  // Resident Set Size
  };

  // Overall health: 'healthy' if DB is up, 'degraded' if DB is down
  const overallStatus = dbStatus === 'connected' ? 'healthy' : 'degraded';
  const httpStatus    = dbStatus === 'connected' ? 200 : 503;

  return res.status(httpStatus).json({
    success:    dbStatus === 'connected',
    status:     overallStatus,
    timestamp:  new Date().toISOString(),
    uptimeSeconds: Math.floor(process.uptime()),  // How long the server has been running
    memory,
    database: {
      status:    dbStatus,
      latencyMs: dbLatencyMs
    },
    cache:    cache.stats(),
    jobQueue: queue.stats(),
    version:  process.env.npm_package_version || '1.0.0',
    docsUrl:  `/api/docs`
  });
});

module.exports = router;