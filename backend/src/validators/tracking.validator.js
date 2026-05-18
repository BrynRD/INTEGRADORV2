// =============================================================================
// FILE: src/validators/tracking.validator.js
// PURPOSE: Joi schemas for tracking-related request bodies.
// =============================================================================

const Joi = require('joi');

// =============================================================================
// SCHEMA: POST /tracking — Advance an order to a new stage
// =============================================================================
const advanceToStageSchema = Joi.object({

  orderId: Joi.number().integer().positive().required()
    .messages({
      'number.base':     '"orderId" must be a number',
      'number.integer':  '"orderId" must be a whole number',
      'number.positive': '"orderId" must be positive',
      'any.required':    '"orderId" is required'
    }),

  stageId: Joi.number().integer().positive().required()
    .messages({
      'number.base':     '"stageId" must be a number',
      'number.integer':  '"stageId" must be a whole number',
      'number.positive': '"stageId" must be positive',
      'any.required':    '"stageId" is required'
    }),

  // operatorId and machineId are optional — not all stages require them
  operatorId: Joi.number().integer().positive().optional().allow(null)
    .messages({
      'number.integer': '"operatorId" must be a whole number',
      'number.positive': '"operatorId" must be positive'
    }),

  machineId: Joi.number().integer().positive().optional().allow(null)
    .messages({
      'number.integer': '"machineId" must be a whole number',
      'number.positive': '"machineId" must be positive'
    }),

  notes: Joi.string().trim().max(1000).optional().allow(null, '')
});


module.exports = { advanceToStageSchema };
