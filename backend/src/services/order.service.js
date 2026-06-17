// =============================================================================
// FILE: src/services/order.service.js
// PURPOSE: Business logic for orders.
//
// WHY A SERVICE LAYER?
//   Controllers handle HTTP (request/response).
//   Services handle BUSINESS LOGIC (rules, database queries, calculations).
//   Separating them means: if you ever change from REST to GraphQL,
//   you only rewrite controllers — the logic stays the same.
// =============================================================================

const { Op }   = require('sequelize');
const AppError = require('../utils/AppError');
const logger   = require('../utils/logger');
const cache    = require('../utils/cache');
const config   = require('../config/env');
const { Order, Client, OrderItem, OrderTracking, ProductionStage, Operator, Machine } = require('../models');

// =============================================================================
// CREATE A NEW ORDER
// Logic: validate the client exists, then create the order + its items.
// We use a TRANSACTION to ensure both inserts succeed or both fail.
// =============================================================================
async function createOrder(data) {
  const { sequelize } = require('../models');

  // sequelize.transaction() with a callback commits automatically on success
  // and rolls back automatically on any thrown error — no manual commit/rollback needed
  let createdOrderId;

  await sequelize.transaction(async (t) => {
    // 1. Verify the client exists
    const client = await Client.findByPk(data.clientId, { transaction: t });
    if (!client) {
      throw new AppError(`Client with id ${data.clientId} does not exist`, 404);
    }
    if (!client.isActive) {
      throw new AppError(`Client "${client.companyName}" is inactive and cannot place orders`, 400);
    }

    // 2. Auto-generate an order number: ORD-YYYY-NNN
    const year      = new Date().getFullYear();
    const count     = await Order.count({ where: { orderNumber: { [Op.like]: `ORD-${year}-%` } }, transaction: t });
    const orderNumber = `ORD-${year}-${String(count + 1).padStart(3, '0')}`;

    // 3. Create the main order record
    const order = await Order.create(
      {
        orderNumber,
        clientId:              data.clientId,
        status:                'confirmed',
        priority:              data.priority              || 'normal',
        printType:             data.printType,
        estimatedDeliveryDate: data.estimatedDeliveryDate,
        totalAmount:           0,
        notes:                 data.notes                || null
      },
      { transaction: t }
    );

    // 4. Create order items and calculate total
    let totalAmount = 0;

    if (data.items && data.items.length > 0) {
      const itemsToCreate = data.items.map((item) => {
        const totalPrice = parseFloat(item.quantity) * parseFloat(item.unitPrice);
        totalAmount += totalPrice;
        return {
          orderId:     order.id,
          productName: item.productName,
          productType: item.productType,
          quantity:    item.quantity,
          unitPrice:   item.unitPrice,
          subtotal:    totalPrice.toFixed(2),
          widthCm:     item.widthCm   || null,
          heightCm:    item.heightCm  || null,
          paperType:   item.paperType || null,
          colors:      item.colors    || null,
          finishing:   item.finishing || null,
          notes:       item.notes     || null
        };
      });

      await OrderItem.bulkCreate(itemsToCreate, { transaction: t });
      await order.update({ totalAmount: totalAmount.toFixed(2) }, { transaction: t });
    }

    // 5. Auto-start in the first active production stage
    const firstStage = await ProductionStage.findOne({
      where: { isActive: true },
      order: [['sequenceOrder', 'ASC']],
      transaction: t
    });

    if (firstStage) {
      await OrderTracking.create(
        { orderId: order.id, stageId: firstStage.id, status: 'in_progress', startedAt: new Date() },
        { transaction: t }
      );
      await order.update({ status: 'in_production' }, { transaction: t });
    }

    logger.info('Order created', {
      orderNumber,
      clientId:   data.clientId,
      totalAmount: totalAmount.toFixed(2),
      itemCount:  data.items ? data.items.length : 0
    });

    createdOrderId = order.id;
  });

  // Invalidate cache after the transaction commits successfully
  const invalidated = cache.delByPrefix('orders:');
  logger.debug(`Cache invalidated: ${invalidated} orders:* keys removed after order creation`);

  return await getOrderById(createdOrderId);
}


// =============================================================================
// GET ALL ORDERS — with pagination, filtering, and sorting
//
// PAGINATION EXPLAINED:
//   Instead of returning all 10,000 orders at once (slow + heavy),
//   we return a "page" of results and tell the client how many total exist.
//
//   page=1 limit=10 → rows 1-10
//   page=2 limit=10 → rows 11-20
//   offset = (page - 1) * limit  ← this is how Sequelize/SQL implements it
//
// SORT WHITELIST:
//   We never trust user input for column names (SQL injection risk).
//   We validate sortBy against a fixed list of allowed column names.
// =============================================================================
async function getAllOrders({
  status, priority,
  page     = 1,
  limit    = 10,
  sortBy   = 'created_at',
  sortOrder = 'DESC'
} = {}) {

  // -- Check cache first --
  // Key encodes all query params so each unique combination is cached separately
  const cacheKey = `orders:${JSON.stringify({ status, priority, page, limit, sortBy, sortOrder })}`;
  const cached   = cache.get(cacheKey);

  if (cached) {
    logger.debug(`Cache HIT: ${cacheKey}`);
    return cached;
  }

  logger.debug(`Cache MISS: ${cacheKey}`);

  // -- Sanitize pagination inputs --
  const safePage  = Math.max(1, parseInt(page,  10) || 1);
  const safeLimit = Math.min(100, Math.max(1, parseInt(limit, 10) || 10));  // cap at 100
  const offset    = (safePage - 1) * safeLimit;

  // -- Whitelist allowed sort columns to prevent SQL injection --
  const ALLOWED_SORT_FIELDS = {
    created_at:             'createdAt',
    estimated_delivery_date: 'estimatedDeliveryDate',
    total_amount:           'totalAmount',
    priority:               'priority',
    status:                 'status'
  };
  const sortField = ALLOWED_SORT_FIELDS[sortBy] || 'createdAt';
  const sortDir   = sortOrder.toUpperCase() === 'ASC' ? 'ASC' : 'DESC';

  // -- Build WHERE clause dynamically --
  const where = {};
  if (status)   where.status   = status;
  if (priority) where.priority = priority;

  // ==========================================================================
  // THREE-QUERY ARCHITECTURE
  //
  // Nested Sequelize includes (Order → OrderTracking → ProductionStage) with
  // pagination consistently generate broken SQL in MySQL regardless of whether
  // subQuery, separate, or distinct flags are used. The alias formats that
  // Sequelize generates for multi-level JOINs (`tracking->stage.sequence_order`)
  // are not resolvable by MySQL in the contexts Sequelize places them.
  //
  // Solution: abandon nested includes for this endpoint entirely. Run three
  // independent, flat queries and assemble the result in JavaScript.
  //
  // QUERY 1 — COUNT
  //   Pure orders table, zero JOINs. Always accurate.
  //
  // QUERY 2 — ORDERS + CLIENT
  //   Single-level JOIN to clients only. No hasMany associations touched.
  //   LIMIT/OFFSET work correctly because no JOIN inflation is possible.
  //
  // QUERY 3 — CURRENT TRACKING
  //   Flat OrderTracking.findAll with a single-level JOIN to ProductionStage.
  //   Scoped to the IDs returned by Query 2. No pagination, no subquery.
  //   Only id and name from ProductionStage — no snake_case compound columns.
  //
  // MERGE — done in JavaScript via a Map, O(n) lookup.
  // ==========================================================================

  // QUERY 1: count matching orders (no JOINs)
  const total = await Order.count({ where });

  // QUERY 2: fetch the current page of orders with client name only
  const orders = await Order.findAll({
    where,
    include: [
      {
        model:      Client,
        as:         'client',
        attributes: ['id', 'companyName', 'contactName']
      }
    ],
    order:  [[sortField, sortDir]],
    limit:  safeLimit,
    offset
  });

  // Short-circuit: nothing on this page
  if (orders.length === 0) {
    const result = {
      data: [],
      pagination: {
        total,
        page:    safePage,
        limit:   safeLimit,
        pages:   Math.ceil(total / safeLimit),
        hasNext: false,
        hasPrev: safePage > 1
      }
    };
    cache.set(cacheKey, result, config.cache.ttl.orders);
    return result;
  }

  // QUERY 3: flat tracking query — no nesting, no compound column references
  const orderIds   = orders.map(o => o.id);
  const trackingRows = await OrderTracking.findAll({
    where: {
      orderId: orderIds,
      status:  'in_progress'
    },
    attributes: ['id', 'orderId', 'status'],
    include: [
      {
        // Single-level JOIN: OrderTracking → ProductionStage.
        // Only id and name — avoids any snake_case compound column (sequence_order)
        // that MySQL cannot resolve in nested alias contexts.
        model:      ProductionStage,
        as:         'stage',
        attributes: ['id', 'name']
      }
    ]
  });

  // MERGE: build a Map from orderId → tracking record, then attach to each order
  const trackingByOrderId = new Map(trackingRows.map(t => [t.orderId, t]));

  const rows = orders.map(order => {
    const plain = order.toJSON();
    plain.currentTracking = trackingByOrderId.get(order.id) || null;
    return plain;
  });

  const totalPages = Math.ceil(total / safeLimit);

  const result = {
    data: rows,
    pagination: {
      total,
      page:    safePage,
      limit:   safeLimit,
      pages:   totalPages,
      hasNext: safePage < totalPages,
      hasPrev: safePage > 1
    }
  };

  // Store in cache — expire after configured TTL (default: 60 seconds)
  cache.set(cacheKey, result, config.cache.ttl.orders);

  return result;
}


// =============================================================================
// GET ONE ORDER BY ID
// Three flat queries merged in JS to avoid Sequelize nested JOIN alias errors.
// =============================================================================
async function getOrderById(id) {
  // Query 1: order + client + items (no nested hasMany → no subquery issue)
  const order = await Order.findByPk(id, {
    include: [
      {
        model:      Client,
        as:         'client',
        attributes: ['id', 'ruc', 'companyName', 'contactName', 'email', 'phone']
      },
      {
        model: OrderItem,
        as:    'items'
      }
    ]
  });

  if (!order) {
    throw new AppError(`Order with id ${id} not found`, 404);
  }

  // Query 2: tracking rows for this order (flat, no nested includes)
  const trackingRows = await OrderTracking.findAll({
    where: { orderId: id },
    order: [['createdAt', 'ASC']]
  });

  // Query 3: enrich each tracking row with stage / operator / machine individually
  const enrichedTracking = await Promise.all(
    trackingRows.map(async (t) => {
      const plain = t.toJSON();

      const [stage, operator, machine] = await Promise.all([
        plain.stageId
          ? ProductionStage.findByPk(plain.stageId, { attributes: ['id', 'name', 'sequenceOrder'] })
          : null,
        plain.operatorId
          ? Operator.findByPk(plain.operatorId, { attributes: ['id', 'firstName', 'lastName'] })
          : null,
        plain.machineId
          ? Machine.findByPk(plain.machineId, { attributes: ['id', 'name', 'machineType'] })
          : null
      ]);

      plain.stage    = stage    ? stage.toJSON()    : null;
      plain.operator = operator ? operator.toJSON() : null;
      plain.machine  = machine  ? machine.toJSON()  : null;
      return plain;
    })
  );

  const result = order.toJSON();
  result.tracking = enrichedTracking;
  return result;
}


module.exports = {
  createOrder,
  getAllOrders,
  getOrderById
};
