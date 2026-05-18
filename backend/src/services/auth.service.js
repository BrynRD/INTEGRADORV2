// =============================================================================
// FILE: src/services/auth.service.js
// PURPOSE: Authentication business logic — login, token generation.
//
// HOW JWT AUTHENTICATION WORKS (simple explanation):
//
//   1. Client sends POST /auth/login with email + password
//   2. Server verifies the password against the stored hash (bcrypt)
//   3. Server creates a JWT token containing: { id, email, role }
//   4. Server returns the token to the client
//   5. Client stores the token (e.g. localStorage) and sends it on future requests
//      as: Authorization: Bearer <token>
//   6. Protected routes check this token using the auth middleware
//
// WHY JWT?
//   - Stateless: the server doesn't store sessions — the token contains all info
//   - Portable: works across services (useful for microservices)
//   - Signed: the server can verify the token hasn't been tampered with
//
// WHY BCRYPT?
//   - bcrypt is a one-way hash — you can't reverse it to get the password
//   - Even if the database leaks, the hashes are useless without heavy computation
//   - The "cost factor" (12) makes each hash take ~250ms to compute on purpose,
//     making brute-force attacks impractically slow
// =============================================================================

const bcrypt  = require('bcryptjs');
const jwt     = require('jsonwebtoken');
const AppError = require('../utils/AppError');
const logger   = require('../utils/logger');
const User     = require('../models/User');


// =============================================================================
// LOGIN
// Verifies credentials and returns a JWT token.
// =============================================================================
async function login(email, password) {
  // 1. Find the user by email — include passwordHash (excluded by defaultScope)
  const user = await User.findOne({
    where: { email: email.toLowerCase().trim() },
    attributes: { include: ['passwordHash'] }
  });

  console.log('USER:', user);
  console.log('PASSWORD HASH:', user?.passwordHash);

  // IMPORTANT: use a generic error message for both "user not found" AND
  // "wrong password". This prevents attackers from discovering valid emails
  // via different error messages (user enumeration attack).
  const invalidCredentialsError = new AppError(
    'Invalid email or password',
    401
  );

  if (!user) {
    logger.warn(`Login failed: email not found → ${email}`);
    throw invalidCredentialsError;
  }

  if (!user.isActive) {
    logger.warn(`Login failed: account disabled → ${email}`);
    throw new AppError('Your account is disabled. Contact an administrator.', 403);
  }

  // 2. Compare the submitted password against the stored bcrypt hash
  const isPasswordValid = await bcrypt.compare(password, user.passwordHash);

  console.log('COMPARE RESULT:', isPasswordValid);

  if (!isPasswordValid) {
    logger.warn(`Login failed: wrong password for → ${email}`);
    throw invalidCredentialsError;
  }

  // 3. Build the JWT payload
  // Keep the payload small — only what middleware needs for authorization checks.
  // Do NOT include sensitive data (password, internal IDs, etc.)
  const payload = {
    id:       user.id,
    email:    user.email,
    role:     user.role,
    fullName: user.fullName
  };

  // 4. Sign the token with the secret key from .env
  const secret  = process.env.JWT_SECRET;
  const expiry  = process.env.JWT_EXPIRY || '8h';  // Default: 8-hour sessions

  if (!secret) {
    logger.error('JWT_SECRET is not set in environment variables!');
    throw new AppError('Server configuration error', 500);
  }

  const token = jwt.sign(payload, secret, { expiresIn: expiry });

  logger.info(`User logged in`, { userId: user.id, email: user.email, role: user.role });

  // 5. Return the token and safe user info (no password)
  return {
    token,
    expiresIn: expiry,
    user: {
      id:       user.id,
      email:    user.email,
      fullName: user.fullName,
      role:     user.role
    }
  };
}


// =============================================================================
// HASH A PASSWORD
// Utility used when creating new users (not exposed via API in this MVP).
// Cost factor 12 = ~250ms per hash — strong against brute-force.
// =============================================================================
async function hashPassword(plainText) {
  return bcrypt.hash(plainText, 12);
}


module.exports = { login, hashPassword };
