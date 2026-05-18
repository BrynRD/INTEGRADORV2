// =============================================================================
// FILE: server.js
// PURPOSE: Entry point — loads config, connects to the database, starts server.
//
// HOW IT WORKS:
//   1. Load environment variables from .env
//   2. Import the Express app (configured in src/app.js)
//   3. Test the database connection
//   4. Start listening for HTTP requests on the configured port
//
// RUN WITH:
//   node server.js         (production)
//   npx nodemon server.js  (development — auto-restarts on file changes)
// =============================================================================

require('dotenv').config();        // Must be first — loads .env before anything else
const config = require('./src/config/env');  // Validates ALL env vars — exits if invalid

const app       = require('./src/app');
const sequelize = require('./src/config/database');

// Load all models and define associations
require('./src/models/index');

// Register background job processors
require('./src/jobs/processors/analytics.processor');

const PORT = config.port;

// =============================================================================
// STARTUP FUNCTION
// Using async/await so we can await the DB connection before starting.
// =============================================================================
async function startServer() {
  try {
    // Test the database connection
    // authenticate() sends a simple "SELECT 1" query to verify connectivity
    console.log('[DB] Connecting to MySQL...');
    await sequelize.authenticate();
    console.log('[DB] Connected to MySQL successfully');

    // Start the HTTP server
    app.listen(PORT, () => {
      console.log('');
      console.log('==============================================');
      console.log('  ImprimePe Production Management System');
      console.log('  Backend API running');
      console.log(`  URL:  http://localhost:${PORT}/api`);
      console.log(`  Docs: http://localhost:${PORT}/api/docs`);
      console.log(`  Mode: ${config.env}`);
      console.log('==============================================');
      console.log('');
    });

  } catch (error) {
    console.error('[ERROR] Failed to start server:', error.message);
    console.error('');
    console.error('Common causes:');
    console.error('  - MySQL is not running → start it in MySQL Workbench or XAMPP');
    console.error('  - Wrong password in .env → check DB_PASSWORD');
    console.error('  - Database does not exist → run imprimepe_schema.sql first');
    process.exit(1);  // Exit with error code so the OS knows the process failed
  }
}

startServer();