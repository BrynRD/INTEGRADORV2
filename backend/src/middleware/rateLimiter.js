// =============================================================================
// FILE: src/middleware/rateLimiter.js
// PURPOSE: Rate limiting — prevents API abuse and brute-force attacks.
//
// WHY RATE LIMITING MATTERS:
//   Without it, anyone can:
//   - Spam thousands of requests per second (DoS attack)
//   - Try millions of passwords on the login endpoint (brute-force)
//   - Scrape all your data in seconds
//
// HOW IT WORKS:
//   express-rate-limit tracks requests per IP address using an in-memory store.
//   When a client exceeds the limit, it gets a 429 Too Many Requests response.
//
// TWO LIMITERS:
//   1. globalLimiter  — applies to ALL /api routes: 100 req / 15 min
//   2. authLimiter    — applies ONLY to /auth/login: 10 req / 15 min
//      (much stricter to block brute-force login attempts)
//
// NOTE FOR PRODUCTION:
//   The default in-memory store doesn't work across multiple server processes.
//   For clustering or multiple servers, use a Redis store:
//   npm install rate-limit-redis
// =============================================================================

const rateLimit = require('express-rate-limit');

// Standard error response format (must match our AppError convention)
function rateLimitHandler(req, res) {
  res.status(429).json({
    error:   true,
    message: 'Too many requests from this IP. Please slow down and try again later.',
    details: [
      `Limit: ${req.rateLimit.limit} requests per 15 minutes`,
      `Reset: ${new Date(req.rateLimit.resetTime).toISOString()}`
    ]
  });
}


// =============================================================================
// GLOBAL LIMITER — applied to all API routes
// =============================================================================
const isDev = process.env.NODE_ENV === 'development';

const globalLimiter = rateLimit({
  windowMs:          15 * 60 * 1000,  // 15-minute window
  max:               isDev ? 1000 : 100, // Higher limit in dev to avoid Fast Refresh issues
  standardHeaders:   true,             // Return rate limit info in headers (RateLimit-*)
  legacyHeaders:     false,            // Disable the old X-RateLimit-* headers
  handler:           rateLimitHandler,
  skip: (req) => {
    // Skip rate limiting for health checks (monitoring tools ping constantly)
    return req.path === '/health' || isDev;
  }
});


// =============================================================================
// AUTH LIMITER — applied only to login endpoint (stricter)
// =============================================================================
const authLimiter = rateLimit({
  windowMs:        15 * 60 * 1000,  // 15-minute window
  max:             10,               // Only 10 login attempts per 15 min per IP
  standardHeaders: true,
  legacyHeaders:   false,
  handler:         rateLimitHandler,
  skipSuccessfulRequests: true       // Don't count SUCCESSFUL logins against the limit
                                     // Only failed attempts count — friendlier to real users
});


module.exports = { globalLimiter, authLimiter };
