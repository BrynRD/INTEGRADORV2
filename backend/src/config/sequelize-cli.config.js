// =============================================================================
// FILE: src/config/sequelize-cli.config.js
// PURPOSE: Database configuration for the sequelize-cli tool.
//
// HOW TO USE THIS:
//   npx sequelize-cli db:migrate          -- run all pending migrations
//   npx sequelize-cli db:migrate:undo     -- undo the last migration
//   npx sequelize-cli db:migrate:undo:all -- undo ALL migrations
//   npx sequelize-cli db:seed:all         -- run all seeders
//
// WHY NOT USE src/config/database.js DIRECTLY?
//   sequelize-cli expects a specific format: an object with keys
//   'development', 'test', 'production' — each with dialect, host, etc.
//   Our runtime config is a Sequelize instance, not this format.
//
// NOTE: Load .env before reading process.env values
// =============================================================================

require('dotenv').config();  // Load .env file

module.exports = {
  development: {
    username: process.env.DB_USER     || 'root',
    password: process.env.DB_PASSWORD || null,
    database: process.env.DB_NAME     || 'imprimepe_db',
    host:     process.env.DB_HOST     || '127.0.0.1',
    port:     parseInt(process.env.DB_PORT || '3306'),
    dialect:  'mysql',

    // Use snake_case columns in migrations (matches our model config)
    define: {
      underscored:   true,
      freezeTableName: false
    },

    // Log SQL queries during development
    logging: console.log
  },

  test: {
    username: process.env.DB_USER     || 'root',
    password: process.env.DB_PASSWORD || null,
    database: process.env.DB_NAME     || 'imprimepe_test',
    host:     process.env.DB_HOST     || '127.0.0.1',
    port:     parseInt(process.env.DB_PORT || '3306'),
    dialect:  'mysql',
    logging:  false  // No SQL noise during tests
  },

  production: {
    username: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    database: process.env.DB_NAME,
    host:     process.env.DB_HOST,
    port:     parseInt(process.env.DB_PORT || '3306'),
    dialect:  'mysql',
    logging:  false,

    // Production pool settings
    pool: {
      max:     10,
      min:     2,
      acquire: 30000,
      idle:    10000
    }
  }
};
