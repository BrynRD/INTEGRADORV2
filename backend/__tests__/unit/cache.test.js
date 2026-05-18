// =============================================================================
// FILE: __tests__/unit/cache.test.js
// PURPOSE: Unit tests for the in-memory TTL cache.
//
// WHY TEST THIS?
//   The cache is shared across all services. A bug here means:
//   - Stale data served to users
//   - Cache invalidation failing silently
//   - Memory leaks from expired entries not being cleaned up
//
//   These tests are pure unit tests — no mocking needed because
//   the Cache class has no external dependencies.
// =============================================================================

// Import the Cache CLASS directly (not the singleton) for isolated testing
// We do this to get a fresh instance per test group
const Cache = require('../../src/utils/cache').constructor;

describe('Cache', () => {
  let cache;

  beforeEach(() => {
    // Create a fresh cache instance for each test
    // This prevents state from leaking between tests
    cache = new Cache();
  });

  // -------------------------------------------------------------------------
  // Basic SET and GET
  // -------------------------------------------------------------------------
  describe('set() and get()', () => {

    it('should store and retrieve a value', () => {
      cache.set('key1', { data: 'hello' }, 60);
      expect(cache.get('key1')).toEqual({ data: 'hello' });
    });

    it('should return null for a missing key', () => {
      expect(cache.get('nonexistent')).toBeNull();
    });

    it('should return null for an expired entry', (done) => {
      // Store with 1ms TTL (expires almost immediately)
      cache.set('short-lived', 'value', 0.001);

      // Wait 10ms to ensure it has expired
      setTimeout(() => {
        expect(cache.get('short-lived')).toBeNull();
        done();
      }, 10);
    });

    it('should not cache when TTL is 0', () => {
      // TTL=0 means "caching disabled" — useful for testing environments
      cache.set('no-cache', 'value', 0);
      expect(cache.get('no-cache')).toBeNull();
    });

    it('should return the value before expiry', (done) => {
      cache.set('temp', 'alive', 0.5);  // 500ms TTL

      // Check at 100ms — should still be valid
      setTimeout(() => {
        expect(cache.get('temp')).toBe('alive');
        done();
      }, 100);
    });

    it('should overwrite an existing key', () => {
      cache.set('key', 'first', 60);
      cache.set('key', 'second', 60);
      expect(cache.get('key')).toBe('second');
    });
  });


  // -------------------------------------------------------------------------
  // DEL
  // -------------------------------------------------------------------------
  describe('del()', () => {

    it('should delete a specific key', () => {
      cache.set('key-to-delete', 'value', 60);
      cache.del('key-to-delete');
      expect(cache.get('key-to-delete')).toBeNull();
    });

    it('should not throw when deleting a non-existent key', () => {
      expect(() => cache.del('ghost')).not.toThrow();
    });
  });


  // -------------------------------------------------------------------------
  // DEL BY PREFIX (bulk invalidation)
  // -------------------------------------------------------------------------
  describe('delByPrefix()', () => {

    it('should delete all keys starting with the prefix', () => {
      cache.set('orders:page=1', 'data-1', 60);
      cache.set('orders:page=2', 'data-2', 60);
      cache.set('orders:page=3', 'data-3', 60);
      cache.set('production:current', 'prod-data', 60);  // Different prefix

      const deleted = cache.delByPrefix('orders:');

      // All orders:* keys are gone
      expect(cache.get('orders:page=1')).toBeNull();
      expect(cache.get('orders:page=2')).toBeNull();
      expect(cache.get('orders:page=3')).toBeNull();

      // Other prefixes are NOT affected
      expect(cache.get('production:current')).toBe('prod-data');

      // Returns the count of deleted keys
      expect(deleted).toBe(3);
    });

    it('should return 0 when no keys match the prefix', () => {
      cache.set('unrelated', 'value', 60);
      const deleted = cache.delByPrefix('orders:');
      expect(deleted).toBe(0);
    });
  });


  // -------------------------------------------------------------------------
  // FLUSH
  // -------------------------------------------------------------------------
  describe('flush()', () => {

    it('should remove all entries', () => {
      cache.set('a', 1, 60);
      cache.set('b', 2, 60);
      cache.set('c', 3, 60);

      cache.flush();

      expect(cache.get('a')).toBeNull();
      expect(cache.get('b')).toBeNull();
      expect(cache.get('c')).toBeNull();
    });
  });


  // -------------------------------------------------------------------------
  // STATS
  // -------------------------------------------------------------------------
  describe('stats()', () => {

    it('should report correct active key count', () => {
      cache.set('k1', 'v', 60);
      cache.set('k2', 'v', 60);

      const stats = cache.stats();
      expect(stats.activeKeys).toBe(2);
      expect(stats.totalKeys).toBe(2);
    });

    it('should report 0 keys on empty cache', () => {
      const stats = cache.stats();
      expect(stats.totalKeys).toBe(0);
      expect(stats.activeKeys).toBe(0);
    });
  });


  // -------------------------------------------------------------------------
  // DATA TYPES
  // -------------------------------------------------------------------------
  describe('value types', () => {

    it('should cache arrays', () => {
      const arr = [1, 2, 3];
      cache.set('arr', arr, 60);
      expect(cache.get('arr')).toEqual([1, 2, 3]);
    });

    it('should cache nested objects', () => {
      const obj = { data: [{ id: 1, name: 'Order' }], pagination: { total: 1 } };
      cache.set('complex', obj, 60);
      expect(cache.get('complex')).toEqual(obj);
    });

    it('should cache null values... wait, null means cache miss', () => {
      // Storing null is treated as a cache miss when retrieved
      // This is by design — null is our "not found" sentinel value
      cache.set('null-val', null, 60);
      // The entry IS stored, but get() returns null which is indistinguishable
      // from "not found" — don't cache null values
    });
  });
});
