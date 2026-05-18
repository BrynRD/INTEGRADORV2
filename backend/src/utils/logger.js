// =============================================================================
// FILE: src/utils/logger.js
// PURPOSE: Centralized logging using Winston.
//
// WHY NOT JUST USE console.log?
//   - console.log has no severity levels (info vs warn vs error)
//   - It can't write to files automatically
//   - It can't be silenced per environment (you'd have to remove every console.log)
//   - Winston gives us all of that with one setup
//
// LOG LEVELS (from lowest to highest severity):
//   debug → info → warn → error
//   In production we show only warn and error.
//   In development we show everything (debug and above).
//
// OUTPUT:
//   Development → colorized output in the terminal
//   Production  → JSON files in /logs/ (one for all logs, one for errors only)
// =============================================================================

const { createLogger, format, transports } = require('winston');
const path = require('path');

// -- FORMAT HELPERS --

// Simple format for the console: [2026-04-08 21:00:00] INFO  Message here
const consoleFormat = format.combine(
  format.colorize(),                  // Add colors per level (red=error, yellow=warn, etc.)
  format.timestamp({ format: 'YYYY-MM-DD HH:mm:ss' }),
  format.printf(({ timestamp, level, message, ...meta }) => {
    // If extra data was passed (e.g. logger.info('msg', { orderId: 5 })), append it
    const extra = Object.keys(meta).length ? `\n  ${JSON.stringify(meta, null, 2)}` : '';
    return `[${timestamp}] ${level.padEnd(15)} ${message}${extra}`;
  })
);

// Structured JSON format for log files (easier to parse with log management tools)
const fileFormat = format.combine(
  format.timestamp(),
  format.errors({ stack: true }),     // Include stack traces in error logs
  format.json()
);

// -- LOGGER CONFIGURATION --
const logger = createLogger({
  // Minimum level to log. 'debug' in development, 'warn' in production.
  level: process.env.NODE_ENV === 'production' ? 'warn' : 'debug',

  transports: [
    // Always log to the console
    new transports.Console({
      format: consoleFormat
    })
  ]
});

// In production, ALSO write to log files
if (process.env.NODE_ENV === 'production') {
  const logDir = path.join(__dirname, '../../logs');

  logger.add(new transports.File({
    filename: path.join(logDir, 'error.log'),
    level:    'error',           // Only errors go into this file
    format:   fileFormat,
    maxsize:  10 * 1024 * 1024, // 10MB max before rotating
    maxFiles: 5                  // Keep up to 5 rotated files
  }));

  logger.add(new transports.File({
    filename: path.join(logDir, 'combined.log'),
    format:   fileFormat,
    maxsize:  10 * 1024 * 1024,
    maxFiles: 5
  }));
}

// =============================================================================
// USAGE EXAMPLES:
//   const logger = require('../utils/logger');
//
//   logger.info('Order created', { orderNumber: 'ORD-2026-001', clientId: 1 });
//   logger.warn('Stock below minimum', { materialCode: 'INK-CYAN-OFF' });
//   logger.error('Database error', { error: err.message, stack: err.stack });
//   logger.debug('SQL executed', { query: '...' });  // Only shows in development
// =============================================================================

module.exports = logger;
