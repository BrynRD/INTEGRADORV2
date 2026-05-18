// =============================================================================
// FILE: __tests__/unit/tracking.service.test.js
// PURPOSE: Unit tests for the tracking service — the heart of the system.
//
// WHAT WE'RE TESTING:
//   The advanceToStage() function enforces all business rules:
//   1. Order must exist
//   2. Order must not be delivered or cancelled
//   3. Production stage must exist and be active
//   4. Operator (if given) must exist and be active
//   5. Machine (if given) must exist and not be inactive/maintenance
//   6. Stage sequence must not be skipped (THE CORE RULE)
//   7. Happy path — everything valid → creates tracking record
//
// HOW MOCKING WORKS HERE:
//   We use jest.mock() to replace real Sequelize models with fake ones.
//   This means no database is needed — tests run purely in memory.
//   Each test controls what the fakes return via mockResolvedValue().
//
// NOTE ON _finalStageCache:
//   tracking.service.js has a module-level cache: `let _finalStageCache = null`
//   Once populated, it never re-queries ProductionStage.findOne.
//   We use jest.resetModules() + re-require in beforeEach to get a fresh module
//   with a null cache each time. This is the correct Jest pattern for this.
// =============================================================================

// We CANNOT use jest.mock() at the top when using jest.resetModules(),
// because jest.mock() is hoisted but the module reference changes each test.
// Instead, we mock the dependencies manually after each resetModules().

let trackingService;
let mockModels;
let mockCache;
let mockQueue;

// Shared mock transaction object
// advanceToStage() calls transaction.commit() on success, transaction.rollback() on failure
const mockTransaction = {
  commit:   jest.fn().mockResolvedValue(undefined),
  rollback: jest.fn().mockResolvedValue(undefined)
};

// The FINAL stage in our fake DB — highest sequence_order = 5
// All tests that reach _getFinalStage() will get this back
const FINAL_STAGE = { id: 5, sequenceOrder: 5, name: 'Delivery', isActive: true };

// Helper: build a minimal fake Order object
function makeOrder(overrides = {}) {
  return {
    id:          1,
    orderNumber: 'ORD-001',
    status:      'pending',
    ...overrides
  };
}

// Helper: build a minimal fake ProductionStage object
function makeStage(overrides = {}) {
  return {
    id:            1,
    name:          'Design',
    sequenceOrder: 1,
    isActive:      true,
    ...overrides
  };
}

// Helper: build a minimal fake Operator object
function makeOperator(overrides = {}) {
  return {
    id:        10,
    firstName: 'Juan',
    lastName:  'Perez',
    status:    'active',
    ...overrides
  };
}

// Helper: build a minimal fake Machine object
function makeMachine(overrides = {}) {
  return {
    id:     20,
    name:   'Printer A',
    status: 'active',
    ...overrides
  };
}

// Helper: build a minimal fake OrderTracking record (in_progress)
function makeTrackingRecord(overrides = {}) {
  return {
    id:      100,
    orderId: 1,
    status:  'in_progress',
    stage:   makeStage(),  // Joined stage info
    ...overrides
  };
}

// =============================================================================
// SETUP — runs before EVERY test
//
// jest.resetModules() clears the module registry, so the next require() loads
// a brand-new copy of tracking.service.js with _finalStageCache = null.
// This prevents cache state from bleeding between tests.
// =============================================================================
beforeEach(() => {
  jest.resetModules();
  jest.clearAllMocks();

  // Reset the transaction mocks
  mockTransaction.commit.mockResolvedValue(undefined);
  mockTransaction.rollback.mockResolvedValue(undefined);

  // Build fresh mock objects for models, cache, and queue
  // These are plain objects with jest.fn() methods — no real DB involved
  mockModels = {
    sequelize: {
      transaction: jest.fn().mockResolvedValue(mockTransaction)
    },
    Order: {
      findByPk: jest.fn(),
      update:   jest.fn().mockResolvedValue([1])
    },
    OrderTracking: {
      findOne:  jest.fn(),
      update:   jest.fn().mockResolvedValue([0]),
      create:   jest.fn().mockResolvedValue({ id: 100 }),
      findByPk: jest.fn().mockResolvedValue({ id: 100, toJSON: () => ({}) }),
      findAll:  jest.fn().mockResolvedValue([])
    },
    ProductionStage: {
      findByPk: jest.fn(),
      findOne:  jest.fn().mockResolvedValue(FINAL_STAGE)  // For _getFinalStage()
    },
    Operator: {
      findByPk: jest.fn().mockResolvedValue(null)
    },
    Machine: {
      findByPk: jest.fn().mockResolvedValue(null)
    }
  };

  mockCache = {
    delByPrefix: jest.fn().mockReturnValue(0),
    del:         jest.fn()
  };

  mockQueue = {
    add: jest.fn()
  };

  // Register all mocks in Jest's module registry BEFORE requiring the service
  // jest.doMock() works like jest.mock() but is NOT hoisted — used with resetModules
  jest.doMock('../../src/models',      () => mockModels);
  jest.doMock('../../src/utils/cache', () => mockCache);
  jest.doMock('../../src/jobs/queue',  () => mockQueue);
  jest.doMock('../../src/utils/logger', () => ({
    info:  jest.fn(),
    warn:  jest.fn(),
    error: jest.fn(),
    debug: jest.fn()
  }));

  // Load a FRESH copy of tracking.service.js with the mocks in place
  trackingService = require('../../src/services/tracking.service');
});


// =============================================================================
// TEST SUITE: advanceToStage()
// =============================================================================
describe('advanceToStage()', () => {

  // ---------------------------------------------------------------------------
  // VALIDATION: Order
  // ---------------------------------------------------------------------------
  describe('Order validation', () => {

    it('throws 404 when order does not exist', async () => {
      mockModels.Order.findByPk.mockResolvedValue(null);  // No order found

      await expect(
        trackingService.advanceToStage({ orderId: 999, stageId: 1 })
      ).rejects.toMatchObject({
        statusCode: 404,
        message:    expect.stringContaining('999')
      });

      // Transaction must be rolled back on error
      expect(mockTransaction.rollback).toHaveBeenCalled();
      expect(mockTransaction.commit).not.toHaveBeenCalled();
    });

    it('throws 409 when order is already delivered', async () => {
      mockModels.Order.findByPk.mockResolvedValue(
        makeOrder({ status: 'delivered', orderNumber: 'ORD-001' })
      );

      await expect(
        trackingService.advanceToStage({ orderId: 1, stageId: 1 })
      ).rejects.toMatchObject({
        statusCode: 409,
        message:    expect.stringContaining('ORD-001')
      });

      expect(mockTransaction.rollback).toHaveBeenCalled();
    });

    it('throws 409 when order is cancelled', async () => {
      mockModels.Order.findByPk.mockResolvedValue(
        makeOrder({ status: 'cancelled', orderNumber: 'ORD-002' })
      );

      await expect(
        trackingService.advanceToStage({ orderId: 1, stageId: 1 })
      ).rejects.toMatchObject({
        statusCode: 409,
        message:    expect.stringContaining('ORD-002')
      });

      expect(mockTransaction.rollback).toHaveBeenCalled();
    });
  });


  // ---------------------------------------------------------------------------
  // VALIDATION: Production Stage
  // ---------------------------------------------------------------------------
  describe('Stage validation', () => {

    beforeEach(() => {
      // Order is valid for all tests in this group
      mockModels.Order.findByPk.mockResolvedValue(makeOrder());
    });

    it('throws 404 when stage does not exist', async () => {
      mockModels.ProductionStage.findByPk.mockResolvedValue(null);

      await expect(
        trackingService.advanceToStage({ orderId: 1, stageId: 999 })
      ).rejects.toMatchObject({
        statusCode: 404,
        message:    expect.stringContaining('999')
      });

      expect(mockTransaction.rollback).toHaveBeenCalled();
    });

    it('throws 400 when stage is inactive', async () => {
      mockModels.ProductionStage.findByPk.mockResolvedValue(
        makeStage({ isActive: false, name: 'Old Process' })
      );

      await expect(
        trackingService.advanceToStage({ orderId: 1, stageId: 1 })
      ).rejects.toMatchObject({
        statusCode: 400,
        message:    expect.stringContaining('Old Process')
      });

      expect(mockTransaction.rollback).toHaveBeenCalled();
    });
  });


  // ---------------------------------------------------------------------------
  // VALIDATION: Operator (optional field)
  // ---------------------------------------------------------------------------
  describe('Operator validation', () => {

    beforeEach(() => {
      mockModels.Order.findByPk.mockResolvedValue(makeOrder());
      mockModels.ProductionStage.findByPk.mockResolvedValue(makeStage({ sequenceOrder: 1 }));
      // No existing tracking → this is the first stage (seq=1 is valid)
      mockModels.OrderTracking.findOne.mockResolvedValue(null);
    });

    it('throws 404 when operator does not exist', async () => {
      mockModels.Operator.findByPk.mockResolvedValue(null);

      await expect(
        trackingService.advanceToStage({ orderId: 1, stageId: 1, operatorId: 999 })
      ).rejects.toMatchObject({
        statusCode: 404,
        message:    expect.stringContaining('999')
      });

      expect(mockTransaction.rollback).toHaveBeenCalled();
    });

    it('throws 400 when operator is on leave', async () => {
      mockModels.Operator.findByPk.mockResolvedValue(
        makeOperator({ status: 'on_leave', firstName: 'Ana', lastName: 'Torres' })
      );

      await expect(
        trackingService.advanceToStage({ orderId: 1, stageId: 1, operatorId: 10 })
      ).rejects.toMatchObject({
        statusCode: 400,
        message:    expect.stringContaining('Ana Torres')
      });
    });

    it('does not validate operator when operatorId is not provided', async () => {
      // Should not call Operator.findByPk if operatorId is absent
      // Set up tracking.findOne to return null (first stage scenario)
      mockModels.OrderTracking.findOne.mockResolvedValue(null);

      // This will fail at stage progression or succeed — point is Operator.findByPk is NOT called
      // We skip full happy path here; just verify the operator check is skipped
      mockModels.Operator.findByPk.mockResolvedValue(null); // Would cause 404 if called

      // Provide no operatorId — should NOT throw 404 for operator
      // (may still fail on other steps, but not on operator validation)
      try {
        await trackingService.advanceToStage({ orderId: 1, stageId: 1 }); // no operatorId
      } catch (err) {
        // It might throw for other reasons (e.g. getTrackingById mock)
        // but it should NOT throw a 404 mentioning operator
        expect(err.message).not.toContain('Operator');
      }

      expect(mockModels.Operator.findByPk).not.toHaveBeenCalled();
    });
  });


  // ---------------------------------------------------------------------------
  // VALIDATION: Machine (optional field)
  // ---------------------------------------------------------------------------
  describe('Machine validation', () => {

    beforeEach(() => {
      mockModels.Order.findByPk.mockResolvedValue(makeOrder());
      mockModels.ProductionStage.findByPk.mockResolvedValue(makeStage({ sequenceOrder: 1 }));
      mockModels.OrderTracking.findOne.mockResolvedValue(null);
      mockModels.Operator.findByPk.mockResolvedValue(makeOperator());
    });

    it('throws 404 when machine does not exist', async () => {
      mockModels.Machine.findByPk.mockResolvedValue(null);

      await expect(
        trackingService.advanceToStage({ orderId: 1, stageId: 1, operatorId: 10, machineId: 999 })
      ).rejects.toMatchObject({
        statusCode: 404,
        message:    expect.stringContaining('999')
      });
    });

    it('throws 400 when machine is inactive', async () => {
      mockModels.Machine.findByPk.mockResolvedValue(
        makeMachine({ status: 'inactive', name: 'Broken Printer' })
      );

      await expect(
        trackingService.advanceToStage({ orderId: 1, stageId: 1, machineId: 20 })
      ).rejects.toMatchObject({
        statusCode: 400,
        message:    expect.stringContaining('Broken Printer')
      });
    });

    it('throws 409 when machine is under maintenance', async () => {
      mockModels.Machine.findByPk.mockResolvedValue(
        makeMachine({ status: 'maintenance', name: 'Cutter B' })
      );

      await expect(
        trackingService.advanceToStage({ orderId: 1, stageId: 1, machineId: 20 })
      ).rejects.toMatchObject({
        statusCode: 409,
        message:    expect.stringContaining('Cutter B')
      });
    });
  });


  // ---------------------------------------------------------------------------
  // BUSINESS RULE: Stage Progression
  //
  // This is THE CORE of the system — these tests verify the most important logic.
  // ---------------------------------------------------------------------------
  describe('Stage progression rules', () => {

    beforeEach(() => {
      mockModels.Order.findByPk.mockResolvedValue(makeOrder());
      // No operator or machine in these tests — testing pure stage logic
    });

    it('throws 422 when trying to start at a stage other than step 1 (no history)', async () => {
      // Order has NO tracking history (fresh order)
      mockModels.OrderTracking.findOne.mockResolvedValue(null);  // No in_progress
      // (second call to findOne for lastCompleted also returns null)

      // Trying to jump to step 3 directly
      mockModels.ProductionStage.findByPk.mockResolvedValue(
        makeStage({ sequenceOrder: 3, name: 'Printing' })
      );

      await expect(
        trackingService.advanceToStage({ orderId: 1, stageId: 3 })
      ).rejects.toMatchObject({
        statusCode: 422,
        message:    expect.stringContaining('first production stage')
      });

      expect(mockTransaction.rollback).toHaveBeenCalled();
    });

    it('throws 422 when skipping a stage (jumping from step 1 to step 3)', async () => {
      // There IS a currently in_progress stage at step 1
      mockModels.OrderTracking.findOne.mockResolvedValue(
        makeTrackingRecord({
          stage: makeStage({ sequenceOrder: 1, name: 'Design' })
        })
      );

      // Target stage is step 3 — skipping step 2
      mockModels.ProductionStage.findByPk.mockResolvedValue(
        makeStage({ sequenceOrder: 3, name: 'Printing' })
      );

      await expect(
        trackingService.advanceToStage({ orderId: 1, stageId: 3 })
      ).rejects.toMatchObject({
        statusCode: 422,
        message:    expect.stringContaining('cannot skip stages')
      });

      expect(mockTransaction.rollback).toHaveBeenCalled();
    });

    it('throws 422 when trying to go backwards (step 3 → step 1)', async () => {
      // Currently on step 3
      mockModels.OrderTracking.findOne.mockResolvedValue(
        makeTrackingRecord({
          stage: makeStage({ sequenceOrder: 3, name: 'Printing' })
        })
      );

      // Trying to go back to step 1
      mockModels.ProductionStage.findByPk.mockResolvedValue(
        makeStage({ sequenceOrder: 1, name: 'Design' })
      );

      await expect(
        trackingService.advanceToStage({ orderId: 1, stageId: 1 })
      ).rejects.toMatchObject({
        statusCode: 422,
        message:    expect.stringContaining('cannot skip stages')
      });
    });

    it('throws 422 when skipping after a completed stage (last completed = step 2, target = step 4)', async () => {
      // No in_progress stage
      // First call: _getCurrentStage → null (no in_progress)
      // Second call: _getLastCompletedStage → step 2
      mockModels.OrderTracking.findOne
        .mockResolvedValueOnce(null)                              // getCurrentStage: no in_progress
        .mockResolvedValueOnce(makeTrackingRecord({              // getLastCompleted: step 2 done
          status: 'completed',
          stage:  makeStage({ sequenceOrder: 2, name: 'Prepress' })
        }));

      // Target is step 4 — skipping step 3
      mockModels.ProductionStage.findByPk.mockResolvedValue(
        makeStage({ sequenceOrder: 4, name: 'Finishing' })
      );

      await expect(
        trackingService.advanceToStage({ orderId: 1, stageId: 4 })
      ).rejects.toMatchObject({
        statusCode: 422,
        message:    expect.stringContaining('cannot skip stages')
      });
    });

    it('allows step 1 when order has no tracking history', async () => {
      // Both calls to findOne return null (no history at all)
      mockModels.OrderTracking.findOne.mockResolvedValue(null);

      // Target stage is step 1 (the first stage — valid)
      const stage1 = makeStage({ sequenceOrder: 1, name: 'Design' });
      mockModels.ProductionStage.findByPk.mockResolvedValue(stage1);

      // Mock getTrackingById (called at the end to return the full record)
      const createdRecord = { id: 100, orderId: 1, stageId: 1 };
      mockModels.OrderTracking.findByPk.mockResolvedValue(createdRecord);

      const result = await trackingService.advanceToStage({ orderId: 1, stageId: 1 });

      // Should NOT throw — the result is the new tracking record
      expect(result).toEqual(createdRecord);
      expect(mockTransaction.commit).toHaveBeenCalled();
      expect(mockTransaction.rollback).not.toHaveBeenCalled();
    });

    it('allows step 2 when step 1 is currently in_progress', async () => {
      // Step 1 is in_progress
      mockModels.OrderTracking.findOne.mockResolvedValue(
        makeTrackingRecord({
          stage: makeStage({ sequenceOrder: 1, name: 'Design' })
        })
      );

      // Target is step 2 — valid sequential advance
      const stage2 = makeStage({ id: 2, sequenceOrder: 2, name: 'Prepress' });
      mockModels.ProductionStage.findByPk.mockResolvedValue(stage2);

      const createdRecord = { id: 101, orderId: 1, stageId: 2 };
      mockModels.OrderTracking.findByPk.mockResolvedValue(createdRecord);

      const result = await trackingService.advanceToStage({ orderId: 1, stageId: 2 });

      expect(result).toEqual(createdRecord);
      expect(mockTransaction.commit).toHaveBeenCalled();

      // The previous stage (step 1) should have been marked completed
      expect(mockModels.OrderTracking.update).toHaveBeenCalledWith(
        expect.objectContaining({ status: 'completed' }),
        expect.objectContaining({ where: { orderId: 1, status: 'in_progress' } })
      );
    });
  });


  // ---------------------------------------------------------------------------
  // SIDE EFFECTS: Cache invalidation and job dispatch
  // ---------------------------------------------------------------------------
  describe('Side effects on success', () => {

    beforeEach(() => {
      mockModels.Order.findByPk.mockResolvedValue(makeOrder());
      mockModels.OrderTracking.findOne.mockResolvedValue(null); // No history
      mockModels.ProductionStage.findByPk.mockResolvedValue(
        makeStage({ sequenceOrder: 1, name: 'Design' })
      );
      mockModels.OrderTracking.findByPk.mockResolvedValue({ id: 100 });
    });

    it('invalidates the orders cache prefix after advancing', async () => {
      await trackingService.advanceToStage({ orderId: 1, stageId: 1 });

      // "Write-invalidate" strategy: clear orders:* so next GET re-queries DB
      expect(mockCache.delByPrefix).toHaveBeenCalledWith('orders:');
    });

    it('invalidates production and analytics cache keys after advancing', async () => {
      await trackingService.advanceToStage({ orderId: 1, stageId: 1 });

      expect(mockCache.del).toHaveBeenCalledWith('production:current');
      expect(mockCache.del).toHaveBeenCalledWith('analytics:delays');
    });

    it('dispatches a stage-advanced-notification job', async () => {
      await trackingService.advanceToStage({
        orderId: 1, stageId: 1, performedBy: { email: 'admin@test.com', role: 'admin' }
      });

      expect(mockQueue.add).toHaveBeenCalledWith(
        'stage-advanced-notification',
        expect.objectContaining({
          orderNumber: 'ORD-001',
          stageName:   'Design'
        })
      );
    });
  });


  // ---------------------------------------------------------------------------
  // ORDER STATUS MAPPING
  // The order status field must reflect the current stage name.
  // ---------------------------------------------------------------------------
  describe('Order status update', () => {

    it('sets order status to "in_production" for regular stages', async () => {
      mockModels.Order.findByPk.mockResolvedValue(makeOrder());
      mockModels.OrderTracking.findOne.mockResolvedValue(null);

      // A regular stage (not final, not quality control, not packaging)
      mockModels.ProductionStage.findByPk.mockResolvedValue(
        makeStage({ sequenceOrder: 1, name: 'Design' })
      );
      mockModels.OrderTracking.findByPk.mockResolvedValue({ id: 100 });

      await trackingService.advanceToStage({ orderId: 1, stageId: 1 });

      expect(mockModels.Order.update).toHaveBeenCalledWith(
        expect.objectContaining({ status: 'in_production' }),
        expect.objectContaining({ where: { id: 1 } })
      );
    });

    it('sets order status to "quality_check" when stage name is "quality control"', async () => {
      mockModels.Order.findByPk.mockResolvedValue(makeOrder());

      // Currently on step 1, advancing to step 2 (quality control)
      mockModels.OrderTracking.findOne.mockResolvedValue(
        makeTrackingRecord({ stage: makeStage({ sequenceOrder: 1 }) })
      );
      mockModels.ProductionStage.findByPk.mockResolvedValue(
        makeStage({ sequenceOrder: 2, name: 'Quality Control' })
      );
      mockModels.OrderTracking.findByPk.mockResolvedValue({ id: 101 });

      await trackingService.advanceToStage({ orderId: 1, stageId: 2 });

      expect(mockModels.Order.update).toHaveBeenCalledWith(
        expect.objectContaining({ status: 'quality_check' }),
        expect.any(Object)
      );
    });

    it('sets order status to "delivered" when advancing to the final stage', async () => {
      // FINAL_STAGE has sequenceOrder: 5
      // Currently on step 4
      mockModels.Order.findByPk.mockResolvedValue(makeOrder());
      mockModels.OrderTracking.findOne.mockResolvedValue(
        makeTrackingRecord({ stage: makeStage({ sequenceOrder: 4 }) })
      );

      // Target is the final stage (step 5)
      mockModels.ProductionStage.findByPk.mockResolvedValue(
        makeStage({ id: 5, sequenceOrder: 5, name: 'Delivery' })
      );
      // ProductionStage.findOne → returns FINAL_STAGE (for _getFinalStage())
      mockModels.ProductionStage.findOne.mockResolvedValue(FINAL_STAGE);
      mockModels.OrderTracking.findByPk.mockResolvedValue({ id: 200 });

      await trackingService.advanceToStage({ orderId: 1, stageId: 5 });

      expect(mockModels.Order.update).toHaveBeenCalledWith(
        expect.objectContaining({
          status:             'delivered',
          actualDeliveryDate: expect.any(Date)
        }),
        expect.any(Object)
      );
    });
  });


  // ---------------------------------------------------------------------------
  // UNEXPECTED ERRORS
  // ---------------------------------------------------------------------------
  describe('Unexpected error handling', () => {

    it('wraps unexpected DB errors in AppError(500) and rolls back', async () => {
      // Simulate a DB crash
      mockModels.Order.findByPk.mockRejectedValue(new Error('Connection lost'));

      await expect(
        trackingService.advanceToStage({ orderId: 1, stageId: 1 })
      ).rejects.toMatchObject({
        statusCode:    500,
        isOperational: true
      });

      expect(mockTransaction.rollback).toHaveBeenCalled();
    });

    it('re-throws operational AppErrors without wrapping them in 500', async () => {
      // A known business error (AppError) should bubble up as-is, not wrapped in 500
      mockModels.Order.findByPk.mockResolvedValue(null); // → AppError(404)

      await expect(
        trackingService.advanceToStage({ orderId: 999, stageId: 1 })
      ).rejects.toMatchObject({
        statusCode:    404,  // Must remain 404, NOT become 500
        isOperational: true
      });
    });
  });
});


// =============================================================================
// TEST SUITE: getOrderTrackingHistory()
// =============================================================================
describe('getOrderTrackingHistory()', () => {

  beforeEach(() => {
    jest.resetModules();
    jest.clearAllMocks();

    mockModels = {
      sequelize: { transaction: jest.fn() },
      Order:          { findByPk: jest.fn() },
      OrderTracking:  { findAll: jest.fn(), findOne: jest.fn() },
      ProductionStage: { findByPk: jest.fn(), findOne: jest.fn() },
      Operator:        { findByPk: jest.fn() },
      Machine:         { findByPk: jest.fn() }
    };

    jest.doMock('../../src/models',       () => mockModels);
    jest.doMock('../../src/utils/cache',  () => ({ del: jest.fn(), delByPrefix: jest.fn() }));
    jest.doMock('../../src/jobs/queue',   () => ({ add: jest.fn() }));
    jest.doMock('../../src/utils/logger', () => ({ info: jest.fn(), warn: jest.fn(), error: jest.fn(), debug: jest.fn() }));

    trackingService = require('../../src/services/tracking.service');
  });

  it('throws 404 when the order does not exist', async () => {
    mockModels.Order.findByPk.mockResolvedValue(null);

    await expect(
      trackingService.getOrderTrackingHistory(999)
    ).rejects.toMatchObject({
      statusCode: 404,
      message:    expect.stringContaining('999')
    });
  });

  it('returns history with enriched duration for completed stages', async () => {
    const startedAt   = new Date('2026-01-01T08:00:00Z');
    const completedAt = new Date('2026-01-01T10:00:00Z'); // 2 hours later

    mockModels.Order.findByPk.mockResolvedValue(
      makeOrder({ id: 1, orderNumber: 'ORD-001', status: 'in_production' })
    );

    mockModels.OrderTracking.findAll.mockResolvedValue([
      {
        toJSON: () => ({
          id:          1,
          status:      'completed',
          startedAt,
          completedAt,
          stage:       makeStage({ sequenceOrder: 1, name: 'Design' }),
          operator:    null,
          machine:     null
        })
      }
    ]);

    const result = await trackingService.getOrderTrackingHistory(1);

    // Order summary is included
    expect(result.order.orderNumber).toBe('ORD-001');

    // Duration should be calculated: 2 hours
    expect(result.history[0].actualDurationHours).toBe(2);

    // One completed stage
    expect(result.stagesCompleted).toBe(1);
    expect(result.currentStage).toBeNull(); // No in_progress stage
  });

  it('calculates elapsed duration for in_progress stages', async () => {
    // A stage that started 1 hour ago and is still running
    const oneHourAgo = new Date(Date.now() - 60 * 60 * 1000);

    mockModels.Order.findByPk.mockResolvedValue(makeOrder({ status: 'in_production' }));

    mockModels.OrderTracking.findAll.mockResolvedValue([
      {
        toJSON: () => ({
          id:          2,
          status:      'in_progress',
          startedAt:   oneHourAgo,
          completedAt: null,
          stage:       makeStage({ sequenceOrder: 1 }),
          operator:    null,
          machine:     null
        })
      }
    ]);

    const result = await trackingService.getOrderTrackingHistory(1);

    // Duration should be approximately 1 hour (allow ±0.01 for timing)
    expect(result.history[0].actualDurationHours).toBeCloseTo(1, 1);
    expect(result.currentStage).not.toBeNull();
    expect(result.stagesCompleted).toBe(0); // in_progress ≠ completed
  });
});
