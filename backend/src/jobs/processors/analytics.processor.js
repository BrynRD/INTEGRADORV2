// =============================================================================
// FILE: src/jobs/processors/analytics.processor.js
// PURPOSE: Registers all analytics-related background job processors.
//
// JOBS HANDLED HERE:
//   1. "log-delay-event"      → logs when an order becomes overdue
//   2. "refresh-delay-cache"  → refreshes the analytics cache in the background
//
// HOW TO ADD A NEW JOB TYPE:
//   1. Add queue.process('my-job-name', async (data) => { ... }) below
//   2. In any service, call: queue.add('my-job-name', { ... })
//   3. The processor runs asynchronously after the HTTP request is done
//
// FUTURE JOBS TO ADD HERE:
//   - "send-delay-notification" → email/SMS the client when their order is late
//   - "generate-weekly-report"  → PDF report every Monday morning
//   - "alert-low-stock"         → notify when inventory drops below minimum
// =============================================================================

const queue  = require('../queue');
const logger = require('../../utils/logger');

// =============================================================================
// JOB: log-delay-event
// Triggered when we detect a new order has become overdue.
// Currently just logs — in production this would send emails/Slack alerts.
// =============================================================================
queue.process('log-delay-event', async (data) => {
  const { orderNumber, clientName, daysOverdue, currentStage } = data;

  logger.warn('Order delay event detected', {
    orderNumber,
    clientName,
    daysOverdue,
    currentStage,
    // In production: trigger an alert here
    // e.g. await emailService.sendDelayAlert(data);
    // e.g. await slackService.postAlert(`⚠️ ${orderNumber} is ${daysOverdue} days late`);
  });
});


// =============================================================================
// JOB: order-created-notification
// Triggered after an order is successfully created.
// Useful for sending a confirmation email to the client.
// =============================================================================
queue.process('order-created-notification', async (data) => {
  const { orderNumber, clientEmail, clientName, estimatedDeliveryDate, totalAmount } = data;

  logger.info('Order creation notification job', {
    orderNumber,
    clientEmail,
    // In production:
    // await emailService.sendOrderConfirmation({
    //   to:      clientEmail,
    //   subject: `Order ${orderNumber} Confirmed — ImprimePe`,
    //   body:    `Hello ${clientName}, your order ${orderNumber} has been confirmed...`
    // });
  });
});


// =============================================================================
// JOB: stage-advanced-notification
// Triggered when a production stage changes.
// Can be used to notify clients that their order is progressing.
// =============================================================================
queue.process('stage-advanced-notification', async (data) => {
  const { orderNumber, stageName, operatorName } = data;

  logger.info('Stage advance notification job', {
    orderNumber,
    stageName,
    operatorName
    // In production: update a client-facing tracking portal, send SMS, etc.
  });
});


logger.debug('[Queue] Analytics processors registered');
