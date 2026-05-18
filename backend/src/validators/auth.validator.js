// =============================================================================
// FILE: src/validators/auth.validator.js
// PURPOSE: Joi schema for the POST /auth/login endpoint.
// =============================================================================

const Joi = require('joi');

const loginSchema = Joi.object({
  email: Joi.string().email().trim().lowercase().required()
    .messages({
      'string.email':  '"email" must be a valid email address',
      'any.required':  '"email" is required'
    }),

  password: Joi.string().min(6).required()
    .messages({
      'string.min':   '"password" must be at least 6 characters',
      'any.required': '"password" is required'
    })
});

module.exports = { loginSchema };
