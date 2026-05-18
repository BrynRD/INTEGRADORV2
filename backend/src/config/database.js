// =============================================================================
// FILE: src/config/database.js
// PURPOSE: Creates and exports the Sequelize connection to MySQL.
//
// WHAT IS SEQUELIZE?
//   Sequelize is an ORM (Object-Relational Mapper). It lets us interact
//   with the database using JavaScript objects instead of raw SQL queries.
//   Example: instead of writing "SELECT * FROM orders", we write Order.findAll()
//
// WHAT IS A CONNECTION POOL?
//   Instead of opening/closing a DB connection on every request (slow),
//   a pool keeps several connections open and reuses them (fast).
// =============================================================================

const { Sequelize } = require('sequelize');

// Load environment variables from the .env file
require('dotenv').config();

// Create the Sequelize instance with our MySQL credentials
const sequelize = new Sequelize(
  process.env.DB_NAME,     // database name: imprimepe_db
  process.env.DB_USER,     // MySQL username: root
  process.env.DB_PASSWORD, // MySQL password
  {
    host:    process.env.DB_HOST || 'localhost',
    port:    process.env.DB_PORT || 3306,
    dialect: 'mysql',  // Tell Sequelize we're using MySQL (not PostgreSQL, SQLite, etc.)

    // Connection pool settings
    pool: {
      max:     10,   // Maximum number of simultaneous connections
      min:     0,    // Minimum connections to keep open
      acquire: 30000, // Max ms to wait to get a connection before throwing an error
      idle:    10000  // Close a connection after 10s of being unused
    },

    // Logging: in development, print every SQL query to the console.
    // In production, set this to false to avoid cluttering logs.
    logging: process.env.NODE_ENV === 'development'
      ? (sql) => console.log(`\n[SQL] ${sql}\n`)
      : false,

    // Tell Sequelize that our column names use snake_case (e.g. created_at)
    // and our JavaScript attributes use camelCase (e.g. createdAt).
    // Setting this globally avoids repeating it in every model.
    define: {
      underscored: true,    // snake_case in DB ↔ camelCase in JS
      freezeTableName: true // Don't pluralize table names automatically
    }
  }
);

module.exports = sequelize;
