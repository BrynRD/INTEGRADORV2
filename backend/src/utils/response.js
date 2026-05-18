// =============================================================================
// FILE: src/utils/response.js
// PURPOSE: Standardized response helpers for all API endpoints.
//
// WHY THIS MATTERS FOR FRONTEND INTEGRATION:
//   When the frontend (React, Vue, etc.) calls this API, it needs to handle
//   responses consistently. If some endpoints return { data } and others return
//   { result } or { orders }, the frontend must write custom handling for each.
//
//   With these helpers, EVERY success response has this shape:
//     { success: true, message?, data?, pagination? }
//
//   And EVERY error response (from app.js error handler) has:
//     { error: true, message, details? }
//
//   The frontend can write ONE response interceptor that handles everything.
//
// USAGE IN CONTROLLERS:
//   const { sendSuccess, sendPaginated } = require('../utils/response');
//   return sendSuccess(res, order, 'Order created', 201);
//   return sendPaginated(res, result.data, result.pagination);
// =============================================================================


/**
 * Send a successful response.
 * @param {object} res        - Express response object
 * @param {*}      data       - The payload to return
 * @param {string} message    - Optional human-readable message
 * @param {number} statusCode - HTTP status (default: 200)
 */
function sendSuccess(res, data, message = null, statusCode = 200) {
  const body = { success: true };
  if (message) body.message = message;
  if (data !== undefined && data !== null) body.data = data;
  return res.status(statusCode).json(body);
}


/**
 * Send a paginated list response.
 * Always includes both data and pagination metadata.
 * @param {object} res        - Express response object
 * @param {Array}  data       - Array of results for this page
 * @param {object} pagination - { total, page, limit, pages, hasNext, hasPrev }
 */
function sendPaginated(res, data, pagination) {
  return res.status(200).json({
    success: true,
    data,
    pagination
  });
}


/**
 * Send a "created" response (201 status).
 * @param {object} res     - Express response object
 * @param {*}      data    - The newly created resource
 * @param {string} message - Success message
 */
function sendCreated(res, data, message) {
  return sendSuccess(res, data, message, 201);
}


module.exports = { sendSuccess, sendPaginated, sendCreated };
