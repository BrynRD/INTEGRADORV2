// =============================================================================
// FILE: src/app.js
// PURPOSE: Creates and configures the Express application.
//
// WHAT HAPPENS HERE:
//   1. Create the Express app
//   2. Register global middleware (CORS, JSON parsing)
//   3. Mount all API routes under /api
//   4. Register a global error handler
//
// NOTE: This file does NOT start the server.
//       Starting the server (listening on a port) is done in server.js.
//       This separation makes testing easier.
// =============================================================================

const express       = require('express');
const cors          = require('cors');
const swaggerUi     = require('swagger-ui-express');
const logger        = require('./utils/logger');
const AppError      = require('./utils/AppError');
const requestLogger = require('./middleware/requestLogger');
const { globalLimiter, authLimiter } = require('./middleware/rateLimiter');
const swaggerSpec   = require('./docs/swagger');
const config        = require('./config/env');

const apiRoutes = require('./routes/index');

const app = express();

// =============================================================================
// MIDDLEWARE
// Middleware = functions that run on EVERY request before hitting the route handler.
// =============================================================================

// =============================================================================
// CORS — Cross-Origin Resource Sharing
// Controls which domains can call this API from a browser.
//
// Development: allow all origins (*) — convenient for local dev
// Production:  only allow the domains listed in FRONTEND_URL (.env)
//
// WHY THIS MATTERS FOR FRONTEND INTEGRATION:
//   When your React app on https://app.imprimepe.pe calls this API,
//   the browser first sends an OPTIONS "preflight" request to check if it's allowed.
//   Without correct CORS headers, the browser blocks the request entirely.
//   Setting this correctly is REQUIRED before the frontend can work.
// =============================================================================
const corsOptions = {
  origin(origin, callback) {
    // Allow requests with no origin (server-to-server, curl, etc.)
    if (!origin || config.cors.allowedOrigins === '*') return callback(null, true);
    // In production, check against the allowed list
    if (config.cors.allowedOrigins.indexOf(origin) !== -1) return callback(null, true);
    callback(new Error(`Origin ${origin} not allowed by CORS`));
  },
  methods:        ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization'],
  credentials:    true,
  maxAge:         86400
};
app.use(cors(corsOptions));

// Handle preflight OPTIONS requests explicitly
app.options('*', cors(corsOptions));

// JSON parser: automatically parse request bodies as JSON
// Without this, req.body would be undefined
app.use(express.json());

// Rate limiter: apply to all /api routes (100 req / 15 min per IP)
app.use('/api', globalLimiter);

// Stricter limiter for login only (10 req / 15 min per IP)
app.use('/api/auth', authLimiter);

// Request logger: logs every request with method, URL, status, timing, and user
app.use(requestLogger);


// =============================================================================
// API DOCUMENTATION — Swagger UI
// Served at: GET /api/docs
// Interactive interface where developers can try every endpoint in the browser.
// =============================================================================
app.use('/api/docs', swaggerUi.serve, swaggerUi.setup(swaggerSpec, {
  customSiteTitle: 'ImprimePe API Docs',
  customCss: '.swagger-ui .topbar { background-color: #1a365d; }',
  swaggerOptions: {
    persistAuthorization: true   // Remember the JWT token between page refreshes
  }
}));

// Also serve the raw JSON spec (useful for code generators like openapi-generator)
app.get('/api/docs.json', (req, res) => {
  res.setHeader('Content-Type', 'application/json');
  res.send(swaggerSpec);
});

// =============================================================================
// ROUTES
// Mount all API routes under /api
// =============================================================================
app.use('/api', apiRoutes);


// =============================================================================
// 404 HANDLER
// If a request reaches here, no route matched — return a clean 404 message.
// This must be defined AFTER all routes.
// =============================================================================
app.use((req, res) => {
  res.status(404).json({
    error:   true,
    message: `Endpoint not found: ${req.method} ${req.originalUrl}`,
    details: null
  });
});


// =============================================================================
// GLOBAL ERROR HANDLER
// Express calls this when any controller calls next(error) or throws.
// The 4-parameter signature (err, req, res, next) is required by Express.
//
// TWO CASES:
//   1. AppError (isOperational = true) — a known business error
//      → Use its statusCode and message, log at warn level
//   2. Unexpected error (bug, DB crash, etc.)
//      → Always return 500, log at error level with full stack trace
//
// STANDARD ERROR FORMAT (all errors use this shape):
//   { "error": true, "message": "...", "details": [...] }
// =============================================================================
// eslint-disable-next-line no-unused-vars
app.use((err, req, res, next) => {

  // CASE 1: Operational error — we expected this, handle gracefully
  if (err.isOperational) {
    logger.warn(`${req.method} ${req.originalUrl} → ${err.statusCode}: ${err.message}`, {
      details: err.details
    });

    return res.status(err.statusCode).json({
      error:   true,
      message: err.message,
      details: err.details || null   // e.g. array of Joi validation messages
    });
  }

  // CASE 2: Sequelize / database errors — map common ones to clean messages
  if (err.name === 'SequelizeUniqueConstraintError') {
    const field = err.errors[0]?.path || 'field';
    logger.warn(`Duplicate key on ${field}`, { originalError: err.message });
    return res.status(409).json({
      error:   true,
      message: `A record with this ${field} already exists`,
      details: null
    });
  }

  if (err.name === 'SequelizeForeignKeyConstraintError') {
    logger.warn('Foreign key constraint error', { originalError: err.message });
    return res.status(400).json({
      error:   true,
      message: 'Referenced record does not exist (foreign key constraint failed)',
      details: null
    });
  }

  if (err.name === 'SequelizeConnectionError' || err.name === 'SequelizeConnectionRefusedError') {
    logger.error('Database connection error', { error: err.message });
    return res.status(503).json({
      error:   true,
      message: 'Database is temporarily unavailable. Please try again.',
      details: null
    });
  }

  // CASE 3: Completely unexpected error — log everything, expose nothing
  logger.error(`Unhandled error: ${req.method} ${req.originalUrl}`, {
    error: err.message,
    stack: err.stack
  });

  return res.status(500).json({
    error:   true,
    message: 'An unexpected server error occurred',
    details: process.env.NODE_ENV === 'development' ? err.message : null
  });
});


module.exports = app;
