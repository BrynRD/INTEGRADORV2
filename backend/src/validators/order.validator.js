// =============================================================================
// FILE: src/validators/order.validator.js
// PURPOSE: Joi schemas for order-related request bodies.
//
// WHAT IS JOI?
//   Joi is a schema description language. You describe the SHAPE of valid data,
//   and Joi tells you if the incoming data matches.
//   It also sanitizes inputs: trims whitespace, converts types, sets defaults.
//
// HOW TO READ A JOI SCHEMA:
//   Joi.string()             → must be a string
//        .required()         → field is mandatory
//        .min(1)             → at least 1 character
//        .trim()             → strip leading/trailing spaces automatically
//   Joi.number().integer().positive()  → a positive whole number
//   Joi.date().greater('now')          → a date in the future
//   Joi.array().items(Joi.object())    → an array of objects
// =============================================================================

const Joi = require('joi');

// =============================================================================
// VALID ENUM VALUES (must match the MySQL ENUM columns exactly)
// =============================================================================
const PRINT_TYPES   = ['offset', 'digital', 'large_format', 'mixed'];
const PRIORITIES    = ['low', 'normal', 'high', 'urgent'];
const PRODUCT_TYPES = [
  'flyer', 'brochure', 'banner', 'poster',
  'business_card', 'catalog', 'packaging', 'label', 'other'
];


// =============================================================================
// SCHEMA: Single order item (used inside the items array)
// =============================================================================
const orderItemSchema = Joi.object({
  productName: Joi.string().trim().min(2).max(150).required()
    .messages({
      'string.base':    '"productName" must be a string',
      'string.min':     '"productName" must be at least 2 characters',
      'any.required':   '"productName" is required'
    }),

  productType: Joi.string().valid(...PRODUCT_TYPES).required()
    .messages({
      'any.only':     `"productType" must be one of: ${PRODUCT_TYPES.join(', ')}`,
      'any.required': '"productType" is required'
    }),

  quantity: Joi.number().integer().min(1).max(10_000_000).required()
    .messages({
      'number.base':    '"quantity" must be a number',
      'number.integer': '"quantity" must be a whole number (no decimals)',
      'number.min':     '"quantity" must be at least 1',
      'any.required':   '"quantity" is required'
    }),

  widthCm:  Joi.number().positive().max(9999).optional().allow(null),
  heightCm: Joi.number().positive().max(9999).optional().allow(null),

  paperType: Joi.string().trim().max(100).optional().allow(null, ''),
  colors:    Joi.string().trim().max(30).optional().allow(null, ''),
  finishing: Joi.string().trim().max(150).optional().allow(null, ''),

  unitPrice: Joi.number().min(0).max(99999).precision(4).required()
    .messages({
      'number.base':    '"unitPrice" must be a number',
      'number.min':     '"unitPrice" cannot be negative',
      'any.required':   '"unitPrice" is required'
    }),

  notes: Joi.string().trim().max(500).optional().allow(null, '')
});


// =============================================================================
// SCHEMA: POST /orders — Create a new order
// =============================================================================
const createOrderSchema = Joi.object({

  clientId: Joi.number().integer().positive().required()
    .messages({
      'number.base':    '"clientId" must be a number',
      'number.integer': '"clientId" must be a whole number',
      'number.positive':'"clientId" must be positive',
      'any.required':   '"clientId" is required'
    }),

  printType: Joi.string().valid(...PRINT_TYPES).required()
    .messages({
      'any.only':     `"printType" must be one of: ${PRINT_TYPES.join(', ')}`,
      'any.required': '"printType" is required'
    }),

  priority: Joi.string().valid(...PRIORITIES).default('normal'),

  estimatedDeliveryDate: Joi.date()
    .greater('now')       // Must be a FUTURE date
    .required()
    .messages({
      'date.base':     '"estimatedDeliveryDate" must be a valid date (YYYY-MM-DD)',
      'date.greater':  '"estimatedDeliveryDate" must be a future date',
      'any.required':  '"estimatedDeliveryDate" is required'
    }),

  notes: Joi.string().trim().max(1000).optional().allow(null, ''),

  // items is an array of order items — at least one is required
  items: Joi.array()
    .items(orderItemSchema)
    .min(1)
    .required()
    .messages({
      'array.base':   '"items" must be an array',
      'array.min':    '"items" must contain at least one product',
      'any.required': '"items" is required'
    })
});


module.exports = { createOrderSchema };
