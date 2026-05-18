// =============================================================================
// FILE: __tests__/setup/env.setup.js
// PURPOSE: Set required environment variables BEFORE any application module loads.
//
// WHY IS THIS NEEDED?
//   Our src/config/env.js validates process.env at module load time and calls
//   process.exit(1) if required variables are missing.
//   If we let the test runner load the app first, it would exit immediately.
//
//   Jest's "setupFiles" runs this file BEFORE any test module is imported,
//   so these variables are available when env.js validates them.
//
// NOTE: These are test-only values. They never touch a real database.
//       Tests mock the database layer entirely.
// =============================================================================

process.env.NODE_ENV    = 'test';
process.env.PORT        = '3001';    // Different from dev (3000) to avoid conflicts

// Database — these won't be used in unit tests (DB is mocked)
// but env.js requires them to be present
process.env.DB_HOST     = 'localhost';
process.env.DB_PORT     = '3306';
process.env.DB_NAME     = 'imprimepe_test';
process.env.DB_USER     = 'root';
process.env.DB_PASSWORD = 'test';

// JWT — use a fixed test secret (long enough to pass validation)
process.env.JWT_SECRET  = 'this-is-a-test-secret-that-is-definitely-at-least-32-characters-long';
process.env.JWT_EXPIRY  = '1h';

// Cache TTLs
process.env.CACHE_TTL_ORDERS     = '60';
process.env.CACHE_TTL_PRODUCTION = '30';
process.env.CACHE_TTL_ANALYTICS  = '120';

// CORS
process.env.FRONTEND_URL = '';
