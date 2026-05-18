// =============================================================================
// FILE: src/middleware/validate.js
// PURPOSE: A reusable validation middleware factory.
//
// HOW IT WORKS:
//   This function takes a Joi schema and returns an Express middleware function.
//   The middleware validates req.body against the schema.
//   If validation fails → send a 400 error immediately (never reach the controller).
//   If validation passes → call next() to continue to the controller.
//
// USAGE IN ROUTES:
//   const { validate } = require('../middleware/validate');
//   const { createOrderSchema } = require('../validators/order.validator');
//
//   router.post('/', validate(createOrderSchema), orderController.createOrder);
//
// WHAT IS A MIDDLEWARE FACTORY?
//   It's a function that RETURNS a function.
//   validate(schema) → returns a function(req, res, next)
//   This pattern lets us reuse the same validation logic with different schemas.
// =============================================================================

const AppError = require('../utils/AppError');

/**
 * Returns an Express middleware that validates req.body against a Joi schema.
 * @param {import('joi').ObjectSchema} schema - A Joi schema object
 * @param {'body'|'query'|'params'} source    - Where to read data from (default: body)
 */
function validate(schema, source = 'body') {
  return (req, res, next) => {
    const data = req[source];

    // Joi validate() returns { error, value }
    // abortEarly: false → collect ALL errors, not just the first one
    const { error, value } = schema.validate(data, { abortEarly: false });

    if (error) {
      // Map Joi's error objects into a clean array of messages
      // e.g. ['"clientId" must be a number', '"estimatedDeliveryDate" is required']
      const details = error.details.map((d) => d.message);

      // Throw a standard 400 error — the global handler will format the response
      return next(new AppError('Validation failed', 400, details));
    }

    // Replace req.body with the validated + sanitized value
    // (Joi can strip unknown keys, set defaults, convert types, etc.)
    req[source] = value;

    next();
  };
}

module.exports = { validate };
