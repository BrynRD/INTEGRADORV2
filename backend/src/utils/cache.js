// =============================================================================
// FILE: src/utils/cache.js
// PURPOSE: In-memory TTL cache — zero external dependencies.
//
// CACHING STRATEGY EXPLAINED:
//   Some API responses are expensive to compute (multiple DB JOINs, aggregations).
//   If 50 users hit GET /production/current at the same time, we'd run 50 identical
//   queries. With caching, only the FIRST request hits the database.
//   The next 49 get the cached result instantly (< 1ms vs ~50ms).
//
// WHAT WE CACHE (and why):
//   ┌──────────────────────────────┬───────────┬─────────────────────────────┐
//   │ Endpoint                     │ TTL (sec) │ Reason                      │
//   ├──────────────────────────────┼───────────┼─────────────────────────────┤
//   │ GET /orders (paginated)      │ 60s       │ Heavy JOIN query, changes   │
//   │                              │           │ only on create/update       │
//   │ GET /production/current      │ 30s       │ Real-time but tolerable     │
//   │                              │           │ 30-second delay             │
//   │ GET /analytics/delays        │ 120s      │ Reporting, not real-time    │
//   └──────────────────────────────┴───────────┴─────────────────────────────┘
//
// CACHE INVALIDATION (the hard part of caching):
//   When data changes, old cache entries must be removed immediately.
//   We use prefix-based invalidation:
//     - Order created    → delete all  "orders:*" keys
//     - Stage advanced   → delete all  "orders:*", "production:current",
//                                      "analytics:delays"
//
// WHY NOT REDIS?
//   Redis is the production-standard cache. This is a drop-in-compatible
//   in-memory implementation that works without any extra infrastructure.
//   The interface is identical — swap the class for a Redis adapter and
//   zero service code needs to change.
//
// UPGRADE PATH TO REDIS:
//   1. npm install ioredis
//   2. Replace the Map-based implementation below with ioredis calls
//   3. The rest of the codebase doesn't change
// =============================================================================

class Cache {
  constructor() {
    // Map<key, { value, expiresAt }>
    this._store = new Map();

    // Periodically remove expired entries to prevent memory leaks.
    // This runs every 5 minutes and is invisible to application code.
    this._cleanupInterval = setInterval(() => this._cleanup(), 5 * 60 * 1000);

    // Prevent the cleanup interval from keeping the process alive on shutdown
    if (this._cleanupInterval.unref) {
      this._cleanupInterval.unref();
    }
  }

  // ---------------------------------------------------------------------------
  // SET: Store a value with a TTL (time-to-live in seconds)
  // ---------------------------------------------------------------------------
  set(key, value, ttlSeconds) {
    if (ttlSeconds <= 0) return;  // TTL=0 means "don't cache"

    this._store.set(key, {
      value,
      expiresAt: Date.now() + (ttlSeconds * 1000)
    });
  }

  // ---------------------------------------------------------------------------
  // GET: Retrieve a value. Returns null if missing or expired.
  // ---------------------------------------------------------------------------
  get(key) {
    const entry = this._store.get(key);

    if (!entry) return null;

    // Check if the entry has expired
    if (Date.now() > entry.expiresAt) {
      this._store.delete(key);  // Lazy deletion
      return null;
    }

    return entry.value;
  }

  // ---------------------------------------------------------------------------
  // DEL: Delete a specific key
  // ---------------------------------------------------------------------------
  del(key) {
    this._store.delete(key);
  }

  // ---------------------------------------------------------------------------
  // DEL BY PREFIX: Delete all keys that start with a given prefix.
  // Used for bulk invalidation (e.g., deleting all paginated order results).
  //
  // Example: cache.delByPrefix('orders:') deletes:
  //   orders:{"page":1,"limit":10}
  //   orders:{"page":2,"limit":10,"status":"in_production"}
  //   etc.
  // ---------------------------------------------------------------------------
  delByPrefix(prefix) {
    let deleted = 0;
    for (const key of this._store.keys()) {
      if (key.startsWith(prefix)) {
        this._store.delete(key);
        deleted++;
      }
    }
    return deleted;
  }

  // ---------------------------------------------------------------------------
  // FLUSH: Clear everything (useful in tests or for manual resets)
  // ---------------------------------------------------------------------------
  flush() {
    this._store.clear();
  }

  // ---------------------------------------------------------------------------
  // STATS: Useful for the /health endpoint and debugging
  // ---------------------------------------------------------------------------
  stats() {
    // Count only non-expired entries
    let activeCount = 0;
    const now = Date.now();
    for (const entry of this._store.values()) {
      if (now <= entry.expiresAt) activeCount++;
    }
    return {
      totalKeys:  this._store.size,
      activeKeys: activeCount,
      expiredKeys: this._store.size - activeCount
    };
  }

  // ---------------------------------------------------------------------------
  // CLEANUP: Remove all expired entries (runs on a timer)
  // ---------------------------------------------------------------------------
  _cleanup() {
    const now = Date.now();
    let removed = 0;
    for (const [key, entry] of this._store.entries()) {
      if (now > entry.expiresAt) {
        this._store.delete(key);
        removed++;
      }
    }
    if (removed > 0) {
      // Only log if something was actually cleaned up
      require('./logger').debug(`Cache cleanup: removed ${removed} expired entries`);
    }
  }
}

// Export a SINGLETON — the same cache instance is shared across the entire app.
// This is important: if each file created its own cache, they wouldn't share state.
module.exports = new Cache();
