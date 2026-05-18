// =============================================================================
// FILE: src/middleware/auth.js
// PURPOSE: JWT verification middleware — protects endpoints from unauthenticated access.
//
// HOW TO USE IN ROUTES:
//   const { requireAuth, requireRole } = require('../middleware/auth');
//
//   router.post('/', requireAuth, validate(schema), controller.create);
//   router.delete('/:id', requireAuth, requireRole('admin'), controller.delete);
//
// WHAT requireAuth DOES:
//   1. Reads the Authorization header: "Bearer <token>"
//   2. Verifies the JWT signature using JWT_SECRET
//   3. If valid: attaches the decoded payload to req.user and calls next()
//   4. If invalid or missing: returns 401 immediately
//
// WHAT requireRole DOES:
//   A factory that returns a middleware checking req.user.role.
//   Use AFTER requireAuth (req.user must exist).
// =============================================================================

const jwt      = require('jsonwebtoken');
const AppError = require('../utils/AppError');
const logger   = require('../utils/logger');


// =============================================================================
// requireAuth — verifies any valid JWT
// =============================================================================
function requireAuth(req, res, next) {
  // 1. Read the Authorization header
  const authHeader = req.headers['authorization'];

  if (!authHeader) {
    return next(new AppError('Authentication required. Include: Authorization: Bearer <token>', 401));
  }

  // 2. The header must be in the format: "Bearer <token>"
  //    Split by space and take the second part
  const parts = authHeader.split(' ');
  if (parts.length !== 2 || parts[0] !== 'Bearer') {
    return next(new AppError('Invalid Authorization header format. Use: Bearer <token>', 401));
  }

  const token = parts[1];

  // 3. Verify the token — jwt.verify() throws if the token is invalid or expired
  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET);

    // 4. Attach user info to req — available to all subsequent middleware and controllers
    req.user = {
      id:       decoded.id,
      email:    decoded.email,
      role:     decoded.role,
      fullName: decoded.fullName
    };

    next();

  } catch (error) {
    // TokenExpiredError, JsonWebTokenError, etc.
    if (error.name === 'TokenExpiredError') {
      logger.warn(`Expired token used by: ${req.ip}`);
      return next(new AppError('Your session has expired. Please log in again.', 401));
    }

    logger.warn(`Invalid token from: ${req.ip}`, { error: error.message });
    return next(new AppError('Invalid authentication token.', 401));
  }
}


// =============================================================================
// requireRole — role-based access control
// Usage: requireRole('admin') or requireRole('admin', 'supervisor')
// =============================================================================
function requireRole(...allowedRoles) {
  return (req, res, next) => {
    // requireAuth must run first — req.user must exist
    if (!req.user) {
      return next(new AppError('requireAuth must run before requireRole', 500));
    }

    if (!allowedRoles.includes(req.user.role)) {
      logger.warn(`Access denied: user ${req.user.email} (${req.user.role}) tried to access ${req.method} ${req.originalUrl}`);
      return next(new AppError(
        `Access denied. This action requires one of these roles: ${allowedRoles.join(', ')}`,
        403
      ));
    }

    next();
  };
}


module.exports = { requireAuth, requireRole };
