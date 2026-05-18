// =============================================================================
// FILE: src/controllers/order.controller.js
// PURPOSE: Handles HTTP requests and responses for the /orders endpoints.
//
// WHAT CHANGED FROM V1:
//   - Removed all manual validation (now handled by Joi middleware in routes)
//   - Uses next(error) instead of try/catch in every handler
//   - All error formatting is done by the global handler in app.js
//
// CONTROLLER RESPONSIBILITY (remains the same):
//   1. Read data from req.body / req.params / req.query
//   2. Call the service
//   3. Send the HTTP response
// =============================================================================

const orderService = require('../services/order.service');
const logger       = require('../utils/logger');

// =============================================================================
// POST /orders
// Body is already validated by the Joi middleware before reaching here.
// =============================================================================
async function createOrder(req, res, next) {
  try {
    const order = await orderService.createOrder(req.body);

    logger.info('Order created via API', {
      orderNumber: order.orderNumber,
      createdBy:   req.user ? req.user.email : 'unknown'
    });

    return res.status(201).json({
      success: true,
      message: `Order ${order.orderNumber} created successfully`,
      data:    order
    });

  } catch (error) {
    next(error);   // Let the global error handler format and send the response
  }
}


// =============================================================================
// GET /orders
// Supports: ?status=  ?priority=  ?page=  ?limit=  ?sortBy=  ?order=
// =============================================================================
async function getAllOrders(req, res, next) {
  try {
    const { status, priority, page, limit, sortBy, order: sortOrder } = req.query;

    const result = await orderService.getAllOrders({
      status, priority, page, limit, sortBy, sortOrder
    });

    return res.status(200).json({
      success:    true,
      data:       result.data,
      pagination: result.pagination
    });

  } catch (error) {
    next(error);
  }
}


// =============================================================================
// GET /orders/:id
// =============================================================================
async function getOrderById(req, res, next) {
  try {
    const id    = parseInt(req.params.id, 10);
    const order = await orderService.getOrderById(id);

    return res.status(200).json({
      success: true,
      data:    order
    });

  } catch (error) {
    next(error);
  }
}


module.exports = {
  createOrder,
  getAllOrders,
  getOrderById
};
