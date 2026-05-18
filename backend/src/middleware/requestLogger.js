// =============================================================================
// FILE: src/middleware/requestLogger.js
// PURPOSE: Logs every HTTP request with its method, URL, status code,
//          response time, and the user who made it.
//
// WHY LOG RESPONSE TIME?
//   - Slow endpoints are easy to spot at a glance
//   - Performance regressions show up immediately in logs
//   - Helps prioritize which endpoints need optimization
//
// WHY LOG THE USER?
//   - Complete audit trail: "who changed what, and when"
//   - Required for security compliance (ISO 27001, SOC 2, etc.)
//   - Essential for debugging: "the production manager says something changed,
//     but who did it?"
//
// HOW IT WORKS:
//   We listen to the 'finish' event on the response object.
//   This fires AFTER Express sends the response, giving us the final status code
//   and letting us calculate the exact time it took.
// =============================================================================

const logger = require('../utils/logger');

function requestLogger(req, res, next) {
  const startTime = Date.now();  // Record when the request arrived

  // Use 'finish' event — fires after response is fully sent to client
  res.on('finish', () => {
    const duration = Date.now() - startTime;  // ms from request to response

    // Who made this request? (populated by auth middleware if token is present)
    const userId   = req.user ? req.user.id   : null;
    const userInfo = req.user ? req.user.email : 'anonymous';

    // Choose log level based on HTTP status code
    // 5xx → error (server fault)
    // 4xx → warn  (client sent bad data, but server handled it)
    // 2xx/3xx → info (all good)
    const level =
      res.statusCode >= 500 ? 'error' :
      res.statusCode >= 400 ? 'warn'  : 'info';

    logger[level](
      `${req.method} ${req.originalUrl} → ${res.statusCode} [${duration}ms] by ${userInfo}`,
      {
        method:     req.method,
        url:        req.originalUrl,
        statusCode: res.statusCode,
        duration,   // milliseconds
        userId,
        ip:         req.ip
      }
    );
  });

  next();  // Continue to the next middleware/route
}

module.exports = requestLogger;
