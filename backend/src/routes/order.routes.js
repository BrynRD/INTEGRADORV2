// =============================================================================
// FILE: src/routes/order.routes.js
// PURPOSE: Defines the URL paths for order-related endpoints
//          and connects them to their controller functions.
//
// ROUTES DEFINED HERE:
//   POST   /orders          → create a new order
//   GET    /orders          → list all orders (supports ?status= & ?priority= filters)
//   GET    /orders/:id      → get one order's full details
//   GET    /orders/:id/tracking → get an order's full tracking history
// =============================================================================

const express = require('express');
const router  = express.Router();

const orderController        = require('../controllers/order.controller');
const trackingController     = require('../controllers/tracking.controller');
const { validate }           = require('../middleware/validate');
const { requireAuth, requireRole } = require('../middleware/auth');
const { createOrderSchema }  = require('../validators/order.validator');

// -- Order CRUD --
// POST requires auth (supervisor or admin can create orders)
router.post(
  '/',
  requireAuth,
  requireRole('admin', 'supervisor'),
  validate(createOrderSchema),
  orderController.createOrder
);

// GET endpoints are public (read-only data, no auth required for this MVP)
router.get('/',    orderController.getAllOrders);
router.get('/:id', orderController.getOrderById);

// -- Tracking history (public read) --
router.get('/:id/tracking', trackingController.getOrderTrackingHistory);

module.exports = router;
