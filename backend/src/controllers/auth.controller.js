// =============================================================================
// FILE: src/controllers/auth.controller.js
// PURPOSE: Handles HTTP requests for the /auth endpoints.
// =============================================================================

const authService = require('../services/auth.service');

// =============================================================================
// POST /auth/login
// =============================================================================
async function login(req, res, next) {
  try {
    const { email, password } = req.body;
    const result = await authService.login(email, password);

    return res.status(200).json({
      success: true,
      message: 'Login successful',
      data:    result   // { token, expiresIn, user: { id, email, fullName, role } }
    });

  } catch (error) {
    next(error);
  }
}


module.exports = { login };
