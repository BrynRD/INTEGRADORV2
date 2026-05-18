// =============================================================================
// FILE: __tests__/integration/orders.test.js
// PURPOSE: Integration tests for the Orders API endpoints.
//
// ENDPOINTS TESTED:
//   GET  /api/orders          — paginated list of orders
//   GET  /api/orders/:id      — single order with full details
//   POST /api/orders          — create a new order (requires auth + role)
//
// WHAT IS MOCKED?
//   - order.service.js — no DB needed
//   - The JWT token is generated with the same secret as env.setup.js,
//     so auth middleware can verify it successfully.
// =============================================================================

const request = require('supertest');
const jwt     = require('jsonwebtoken');

jest.mock('../../src/services/order.service');

const orderService = require('../../src/services/order.service');
const app          = require('../../src/app');

// =============================================================================
// HELPERS
// =============================================================================

// Generate a valid JWT for a test user (same secret as env.setup.js)
function makeToken(role = 'admin') {
  return jwt.sign(
    { id: 1, email: 'admin@imprimepe.pe', role, fullName: 'Test User' },
    process.env.JWT_SECRET,
    { expiresIn: '1h' }
  );
}

// A realistic paginated orders response
function makePaginatedOrders(overrides = {}) {
  return {
    orders: [
      {
        id:          1,
        orderNumber: 'ORD-2026-001',
        status:      'in_production',
        priority:    'high',
        printType:   'offset',
        totalAmount: '5000.00',
        estimatedDeliveryDate: '2026-04-15T00:00:00.000Z',
        client: { id: 1, companyName: 'Empresa A', contactName: 'Juan Perez' }
      }
    ],
    pagination: {
      total:       1,
      totalPages:  1,
      currentPage: 1,
      pageSize:    20,
      hasNext:     false,
      hasPrev:     false
    },
    ...overrides
  };
}

// A realistic full order (GET /orders/:id)
const MOCK_ORDER_DETAIL = {
  id:          1,
  orderNumber: 'ORD-2026-001',
  status:      'in_production',
  priority:    'normal',
  printType:   'digital',
  totalAmount: '2500.00',
  client: { id: 1, companyName: 'Empresa A' },
  items: [{ id: 1, description: 'Brochures', quantity: 100, unitPrice: '25.00' }],
  trackingHistory: []
};

// Valid body for POST /api/orders
const VALID_ORDER_BODY = {
  clientId:              1,
  printType:             'digital',
  priority:              'normal',
  estimatedDeliveryDate: '2027-12-31',  // Far future — passes Joi date().greater('now')
  items: [
    { description: 'Business Cards', quantity: 500, unitPrice: 0.1 }
  ]
};


// =============================================================================
// GET /api/orders
// =============================================================================
describe('GET /api/orders', () => {

  beforeEach(() => jest.clearAllMocks());

  it('returns 200 with a paginated list of orders', async () => {
    orderService.getAllOrders.mockResolvedValue(makePaginatedOrders());

    const response = await request(app).get('/api/orders');

    expect(response.status).toBe(200);
    expect(response.body.data.orders).toHaveLength(1);
    expect(response.body.data.pagination).toMatchObject({
      total:       expect.any(Number),
      currentPage: expect.any(Number),
      totalPages:  expect.any(Number)
    });
  });

  it('passes pagination params to the service', async () => {
    orderService.getAllOrders.mockResolvedValue(makePaginatedOrders());

    await request(app).get('/api/orders?page=2&limit=10');

    expect(orderService.getAllOrders).toHaveBeenCalledWith(
      expect.objectContaining({ page: 2, limit: 10 })
    );
  });

  it('passes status filter to the service', async () => {
    orderService.getAllOrders.mockResolvedValue(makePaginatedOrders());

    await request(app).get('/api/orders?status=in_production');

    expect(orderService.getAllOrders).toHaveBeenCalledWith(
      expect.objectContaining({ status: 'in_production' })
    );
  });

  it('returns 200 with empty list when no orders exist', async () => {
    orderService.getAllOrders.mockResolvedValue({
      orders: [],
      pagination: { total: 0, totalPages: 0, currentPage: 1, pageSize: 20, hasNext: false, hasPrev: false }
    });

    const response = await request(app).get('/api/orders');

    expect(response.status).toBe(200);
    expect(response.body.data.orders).toHaveLength(0);
  });
});


// =============================================================================
// GET /api/orders/:id
// =============================================================================
describe('GET /api/orders/:id', () => {

  beforeEach(() => jest.clearAllMocks());

  it('returns 200 with order details', async () => {
    orderService.getOrderById.mockResolvedValue(MOCK_ORDER_DETAIL);

    const response = await request(app).get('/api/orders/1');

    expect(response.status).toBe(200);
    expect(response.body.data.orderNumber).toBe('ORD-2026-001');
    expect(response.body.data.items).toBeDefined();

    // Service must be called with the ID parsed as integer
    expect(orderService.getOrderById).toHaveBeenCalledWith(1);
  });

  it('returns 404 when order does not exist', async () => {
    orderService.getOrderById.mockRejectedValue(
      new (require('../../src/utils/AppError'))('Order with id 999 not found', 404)
    );

    const response = await request(app).get('/api/orders/999');

    expect(response.status).toBe(404);
    expect(response.body.error).toBe(true);
    expect(response.body.message).toContain('999');
  });
});


// =============================================================================
// POST /api/orders (requires auth + admin/supervisor role)
// =============================================================================
describe('POST /api/orders', () => {

  beforeEach(() => jest.clearAllMocks());

  // -------------------------------------------------------------------------
  // AUTH GUARD TESTS
  // These tests verify that the auth middleware is protecting the route.
  // We don't even need to mock the service — it should never be called.
  // -------------------------------------------------------------------------
  describe('Auth protection', () => {

    it('returns 401 when no Authorization header is provided', async () => {
      const response = await request(app)
        .post('/api/orders')
        .send(VALID_ORDER_BODY);

      expect(response.status).toBe(401);
      expect(response.body.error).toBe(true);
      // Service should not be called — blocked at auth middleware
      expect(orderService.createOrder).not.toHaveBeenCalled();
    });

    it('returns 401 when Authorization header has invalid JWT', async () => {
      const response = await request(app)
        .post('/api/orders')
        .set('Authorization', 'Bearer this.is.not.a.valid.jwt')
        .send(VALID_ORDER_BODY);

      expect(response.status).toBe(401);
      expect(orderService.createOrder).not.toHaveBeenCalled();
    });

    it('returns 403 when user role is "operator" (insufficient permissions)', async () => {
      const operatorToken = makeToken('operator');

      const response = await request(app)
        .post('/api/orders')
        .set('Authorization', `Bearer ${operatorToken}`)
        .send(VALID_ORDER_BODY);

      // Auth passes (valid token), but role check fails
      expect(response.status).toBe(403);
      expect(response.body.error).toBe(true);
      expect(orderService.createOrder).not.toHaveBeenCalled();
    });

    it('allows access for "admin" role', async () => {
      const adminToken = makeToken('admin');
      orderService.createOrder.mockResolvedValue({ id: 1, orderNumber: 'ORD-2026-001' });

      const response = await request(app)
        .post('/api/orders')
        .set('Authorization', `Bearer ${adminToken}`)
        .send(VALID_ORDER_BODY);

      // Should reach the service (not blocked at auth)
      expect(response.status).not.toBe(401);
      expect(response.status).not.toBe(403);
    });

    it('allows access for "supervisor" role', async () => {
      const supervisorToken = makeToken('supervisor');
      orderService.createOrder.mockResolvedValue({ id: 2, orderNumber: 'ORD-2026-002' });

      const response = await request(app)
        .post('/api/orders')
        .set('Authorization', `Bearer ${supervisorToken}`)
        .send(VALID_ORDER_BODY);

      expect(response.status).not.toBe(401);
      expect(response.status).not.toBe(403);
    });
  });


  // -------------------------------------------------------------------------
  // VALIDATION TESTS (Joi)
  // -------------------------------------------------------------------------
  describe('Input validation', () => {

    const adminToken = () => makeToken('admin');

    it('returns 400 when clientId is missing', async () => {
      const { clientId, ...body } = VALID_ORDER_BODY;

      const response = await request(app)
        .post('/api/orders')
        .set('Authorization', `Bearer ${adminToken()}`)
        .send(body);

      expect(response.status).toBe(400);
      expect(response.body.details).toEqual(
        expect.arrayContaining([expect.stringContaining('clientId')])
      );
    });

    it('returns 400 when items array is empty', async () => {
      const response = await request(app)
        .post('/api/orders')
        .set('Authorization', `Bearer ${adminToken()}`)
        .send({ ...VALID_ORDER_BODY, items: [] });

      expect(response.status).toBe(400);
    });

    it('returns 400 when estimatedDeliveryDate is in the past', async () => {
      const response = await request(app)
        .post('/api/orders')
        .set('Authorization', `Bearer ${adminToken()}`)
        .send({ ...VALID_ORDER_BODY, estimatedDeliveryDate: '2020-01-01' });

      expect(response.status).toBe(400);
      expect(orderService.createOrder).not.toHaveBeenCalled();
    });

    it('returns 400 when printType is missing', async () => {
      const { printType, ...body } = VALID_ORDER_BODY;

      const response = await request(app)
        .post('/api/orders')
        .set('Authorization', `Bearer ${adminToken()}`)
        .send(body);

      expect(response.status).toBe(400);
    });
  });


  // -------------------------------------------------------------------------
  // SUCCESS PATH
  // -------------------------------------------------------------------------
  describe('Success', () => {

    it('returns 201 with the created order', async () => {
      const adminToken = makeToken('admin');
      const newOrder = { id: 5, orderNumber: 'ORD-2026-005', status: 'confirmed' };
      orderService.createOrder.mockResolvedValue(newOrder);

      const response = await request(app)
        .post('/api/orders')
        .set('Authorization', `Bearer ${adminToken}`)
        .send(VALID_ORDER_BODY);

      expect(response.status).toBe(201);
      expect(response.body.data.orderNumber).toBe('ORD-2026-005');

      // Service must be called with the validated body
      expect(orderService.createOrder).toHaveBeenCalledWith(
        expect.objectContaining({
          clientId:  VALID_ORDER_BODY.clientId,
          printType: VALID_ORDER_BODY.printType,
          items:     expect.arrayContaining([expect.objectContaining({ description: 'Business Cards' })])
        })
      );
    });

    it('returns 404 when the specified client does not exist', async () => {
      const adminToken = makeToken('admin');
      orderService.createOrder.mockRejectedValue(
        new (require('../../src/utils/AppError'))('Client with id 999 does not exist', 404)
      );

      const response = await request(app)
        .post('/api/orders')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ ...VALID_ORDER_BODY, clientId: 999 });

      expect(response.status).toBe(404);
      expect(response.body.message).toContain('999');
    });
  });
});
