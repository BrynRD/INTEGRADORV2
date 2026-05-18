// =============================================================================
// FILE: src/utils/AppError.js
// PURPOSE: A custom Error class for operational errors (expected failures).
//
// WHY DO WE NEED THIS?
//   Node.js has a built-in Error class, but it doesn't carry HTTP status codes.
//   When we throw an error in a service, the controller needs to know:
//     - What HTTP status code to send (400? 404? 409?)
//     - Whether this is a "known" business error or an unexpected crash
//
// TWO TYPES OF ERRORS:
//   1. Operational errors — expected failures we handle gracefully:
//      "Client not found", "Invalid date", "Stage cannot be skipped"
//      → Use AppError. We know how to respond.
//
//   2. Programming errors — unexpected bugs:
//      "Cannot read property of undefined", stack overflow
//      → These are NOT AppErrors. They bubble up to the global error handler.
//
// HOW IT WORKS:
//   throw new AppError('Client not found', 404);
//   → The global error handler in app.js catches this and sends:
//     { "error": true, "message": "Client not found" }
//     with HTTP status 404
// =============================================================================

class AppError extends Error {
  /**
   * @param {string} message    - Human-readable error description
   * @param {number} statusCode - HTTP status code (400, 404, 409, etc.)
   * @param {*}      details    - Optional extra info (array of field errors, etc.)
   */
  constructor(message, statusCode, details = null) {
    super(message);       // Call the parent Error constructor

    this.statusCode = statusCode;
    this.details    = details;

    // isOperational = true means "we expected this error, it's not a bug"
    // The global error handler uses this flag to decide how much info to expose
    this.isOperational = true;

    // Capture the stack trace, excluding this constructor from it
    Error.captureStackTrace(this, this.constructor);
  }
}

// =============================================================================
// COMMON STATUS CODE GUIDE (for junior devs):
//   400 Bad Request      — Invalid input from the client
//   401 Unauthorized     — Not authenticated
//   403 Forbidden        — Authenticated but not allowed
//   404 Not Found        — Resource doesn't exist
//   409 Conflict         — State conflict (e.g. order already delivered)
//   422 Unprocessable    — Valid format but business rule violated
//   500 Internal Server  — Unexpected bug (never use AppError for this)
// =============================================================================

module.exports = AppError;
