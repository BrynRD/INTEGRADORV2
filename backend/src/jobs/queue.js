// =============================================================================
// FILE: src/jobs/queue.js
// PURPOSE: Lightweight async job queue for background processing.
//
// WHY BACKGROUND JOBS?
//   Some operations should NOT block the HTTP response:
//   - Sending email notifications (can take 1-3 seconds)
//   - Generating PDF reports (CPU-intensive)
//   - Logging analytics to an external service (network call)
//   - Clearing caches across multiple servers
//
//   Without a job queue, the API waits for ALL of these before responding.
//   With a job queue, the API responds immediately and processes in the background.
//
// HOW THIS IMPLEMENTATION WORKS:
//   1. Jobs are added with queue.add('jobName', data)
//   2. The job goes into an in-memory array
//   3. setImmediate() schedules processing on the next event loop iteration
//      (after the current request is fully handled)
//   4. Registered processors handle each job type
//
// UPGRADE PATH TO BULLMQ (production-scale):
//   BullMQ uses Redis for persistence, retries, and distributed processing.
//   Our interface mirrors BullMQ's API intentionally.
//   To upgrade:
//     1. npm install bullmq
//     2. Replace this file with a BullMQ queue
//     3. The processors in src/jobs/processors/ don't change
//
// LIMITATIONS OF THIS IMPLEMENTATION:
//   - In-memory: jobs are LOST if the server restarts
//   - Single process: doesn't scale across multiple servers
//   - No retry: failed jobs are just logged, not retried
//   These are acceptable for an MVP — upgrade when you need them.
// =============================================================================

const logger = require('../utils/logger');

class JobQueue {
  constructor(name) {
    this.name       = name;
    this._pending   = [];       // Queue of unprocessed jobs
    this._processors = {};     // Map of jobType → processor function
    this._running   = false;
    this._processed = 0;
    this._failed    = 0;
  }

  // ---------------------------------------------------------------------------
  // REGISTER: Bind a processor function to a job type.
  // Called at startup to wire up job handlers.
  //
  // Usage: queue.process('send-email', async (data) => { ... })
  // ---------------------------------------------------------------------------
  process(jobType, handler) {
    if (typeof handler !== 'function') {
      throw new Error(`Job processor for "${jobType}" must be a function`);
    }
    this._processors[jobType] = handler;
    logger.debug(`[Queue:${this.name}] Processor registered for "${jobType}"`);
  }

  // ---------------------------------------------------------------------------
  // ADD: Enqueue a new job for async processing.
  //
  // Usage: queue.add('send-email', { to: 'user@example.com', subject: '...' })
  // Returns immediately — does NOT wait for processing.
  // ---------------------------------------------------------------------------
  add(jobType, data = {}, options = {}) {
    const job = {
      id:        `${jobType}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      type:      jobType,
      data,
      options,
      addedAt:   new Date(),
      attempts:  0
    };

    this._pending.push(job);

    logger.debug(`[Queue:${this.name}] Job added: ${job.type} (id: ${job.id})`);

    // Schedule processing on the next event loop tick
    // This ensures the current HTTP request finishes FIRST, then we process
    setImmediate(() => this._processNext());

    return job.id;
  }

  // ---------------------------------------------------------------------------
  // INTERNAL: Process the next job in the queue
  // ---------------------------------------------------------------------------
  async _processNext() {
    if (this._running || this._pending.length === 0) return;

    this._running = true;
    const job = this._pending.shift();

    const processor = this._processors[job.type];

    if (!processor) {
      logger.warn(`[Queue:${this.name}] No processor for job type: "${job.type}"`);
      this._running = false;
      return;
    }

    try {
      job.attempts++;
      logger.debug(`[Queue:${this.name}] Processing: ${job.type} (id: ${job.id})`);

      await processor(job.data, job);

      this._processed++;
      logger.debug(`[Queue:${this.name}] Completed: ${job.type} (id: ${job.id})`);

    } catch (error) {
      this._failed++;
      logger.error(`[Queue:${this.name}] Failed: ${job.type} (id: ${job.id})`, {
        error:   error.message,
        jobData: job.data
      });
      // TODO: implement retry logic here for production (BullMQ handles this automatically)
    } finally {
      this._running = false;
      // Process the next job if more are waiting
      if (this._pending.length > 0) {
        setImmediate(() => this._processNext());
      }
    }
  }

  // ---------------------------------------------------------------------------
  // STATS: Queue health for /health endpoint
  // ---------------------------------------------------------------------------
  stats() {
    return {
      name:      this.name,
      pending:   this._pending.length,
      processed: this._processed,
      failed:    this._failed
    };
  }
}

// Export the main application queue as a singleton
module.exports = new JobQueue('imprimepe');
