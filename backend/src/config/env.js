// =============================================================================
// FILE: src/config/env.js
// PURPOSE: Validate and export all environment variables at startup.
//
// WHY VALIDATE AT STARTUP?
//   Without this, missing variables cause cryptic runtime errors deep inside
//   the application. For example, a missing JWT_SECRET causes auth to silently
//   fail on the first login attempt — hard to debug.
//
//   With this module, the server REFUSES to start if required variables are
//   missing, and prints a clear list of what's wrong. Fail fast, fail loudly.
//
// HOW TO USE:
//   This file is imported FIRST in server.js, before anything else.
//   It exports a typed config object so the rest of the app can use:
//     const config = require('./config/env');
//     config.jwt.secret   → instead of process.env.JWT_SECRET
//
// SEPARATION BY SECTION:
//   db     → database connection
//   jwt    → authentication
//   cache  → caching TTLs
//   cors   → allowed frontend origins
// =============================================================================

const Joi = require('joi');

// Define the schema for ALL required and optional environment variables
const envSchema = Joi.object({

  // -- Application --
  NODE_ENV: Joi.string()
    .valid('development', 'production', 'test')
    .default('development'),

  PORT: Joi.number().integer().min(1).max(65535).default(3000),

  // -- Database (all required) --
  DB_HOST:     Joi.string().default('localhost'),
  DB_PORT:     Joi.number().integer().default(3306),
  DB_NAME:     Joi.string().required(),
  DB_USER:     Joi.string().required(),
  DB_PASSWORD: Joi.string().allow('').default(''),

  // -- JWT (required in all environments) --
  JWT_SECRET: Joi.string().min(32).required()
    .messages({
      'string.min':   'JWT_SECRET must be at least 32 characters long for security',
      'any.required': 'JWT_SECRET is required — generate one with: node -e "console.log(require(\'crypto\').randomBytes(64).toString(\'hex\'))"'
    }),

  JWT_EXPIRY: Joi.string().default('8h'),

  // -- Cache TTLs (optional, with sensible defaults) --
  CACHE_TTL_ORDERS:     Joi.number().integer().min(0).default(60),   // seconds
  CACHE_TTL_PRODUCTION: Joi.number().integer().min(0).default(30),
  CACHE_TTL_ANALYTICS:  Joi.number().integer().min(0).default(120),

  // -- CORS (optional — only needed in production) --
  // Comma-separated list of allowed frontend origins
  // Example: https://imprimepe.pe,https://app.imprimepe.pe
  FRONTEND_URL: Joi.string().default(''),

}).unknown(true);  // Allow other env vars (OS-level vars, npm vars, etc.)


// Run the validation against the current process.env
const { error, value: validatedEnv } = envSchema.validate(process.env, {
  abortEarly: false  // Collect ALL errors, not just the first
});

// If any required variable is missing or invalid, fail immediately
if (error) {
  console.error('\n❌  INVALID ENVIRONMENT CONFIGURATION — Server cannot start:\n');
  error.details.forEach((detail) => {
    console.error(`   • ${detail.message}`);
  });
  console.error('\n   Check your .env file and compare it with .env.example\n');
  process.exit(1);
}


// =============================================================================
// EXPORT: Typed config object
// The rest of the application imports from here, not from process.env directly.
// =============================================================================
const config = {
  env:  validatedEnv.NODE_ENV,
  port: validatedEnv.PORT,
  isDev:  validatedEnv.NODE_ENV === 'development',
  isProd: validatedEnv.NODE_ENV === 'production',

  db: {
    host:     validatedEnv.DB_HOST,
    port:     validatedEnv.DB_PORT,
    name:     validatedEnv.DB_NAME,
    user:     validatedEnv.DB_USER,
    password: validatedEnv.DB_PASSWORD
  },

  jwt: {
    secret: validatedEnv.JWT_SECRET,
    expiry: validatedEnv.JWT_EXPIRY
  },

  cache: {
    ttl: {
      orders:     validatedEnv.CACHE_TTL_ORDERS,
      production: validatedEnv.CACHE_TTL_PRODUCTION,
      analytics:  validatedEnv.CACHE_TTL_ANALYTICS
    }
  },

  cors: {
    // In development: allow all origins (*)
    // In production: only the URLs listed in FRONTEND_URL
    allowedOrigins: validatedEnv.NODE_ENV === 'production'
      ? validatedEnv.FRONTEND_URL.split(',').map(s => s.trim()).filter(Boolean)
      : '*'
  }
};

module.exports = config;
