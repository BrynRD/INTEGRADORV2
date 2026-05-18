'use client';

// =============================================================================
// COMPONENT: OrderCard
// PURPOSE: A single order card in the Kanban board.
//
// VISUAL DESIGN:
//   ┌─────────────────────────────┐
//   │ ORD-2026-001    [URGENT] ⚠ │  ← order # + priority badge + alert
//   │ Empresa ABC                 │  ← client name
//   │ ──────────────────────────  │
//   │ ⏱ 3.2h in stage            │  ← time elapsed (+ stuck warning if too long)
//   │ 📅 Due: 10 Apr  [2d late]  │  ← deadline + overdue indicator
//   └─────────────────────────────┘
//
// LEFT BORDER COLOR:
//   Encodes the most urgent signal at a glance:
//     - Red   = overdue
//     - Amber = due soon (≤1 day)
//     - Orange= high/urgent priority (on track)
//     - Slate = normal/low (on track)
//
// STUCK INDICATOR:
//   If hoursInCurrentStage > estimatedDurationHours × STUCK_THRESHOLD,
//   the card shows a "stuck" badge. This signals a bottleneck to the supervisor.
//   STUCK_THRESHOLD = 1.5 (50% over the estimated time)
//
// CLICKING:
//   Navigates to the full Order Detail page (/orders/:id).
// =============================================================================

import Link from 'next/link';

// Orders stuck more than 1.5× the estimated duration are flagged
const STUCK_THRESHOLD = 1.5;

// Left border color — conveys urgency at a glance
const BORDER_COLORS = {
  overdue:  'border-red-500',
  due_soon: 'border-amber-400',
  urgent:   'border-orange-500',
  high:     'border-orange-400',
  normal:   'border-slate-300',
  low:      'border-slate-200'
};

// Priority badge styles
const PRIORITY_STYLES = {
  urgent: 'bg-red-100 text-red-700',
  high:   'bg-orange-100 text-orange-700',
  normal: 'bg-blue-50 text-blue-600',
  low:    'bg-slate-100 text-slate-500'
};

// Formats hours to a readable string: 2h 30m
function formatHours(h) {
  if (h == null) return null;
  if (h < 1)     return `${Math.round(h * 60)}m`;
  const hrs  = Math.floor(h);
  const mins = Math.round((h - hrs) * 60);
  return mins > 0 ? `${hrs}h ${mins}m` : `${hrs}h`;
}

// Format short date: "10 Apr"
function formatShortDate(dateStr) {
  if (!dateStr) return null;
  return new Date(dateStr).toLocaleDateString('en-GB', {
    day: 'numeric', month: 'short'
  });
}

/**
 * @param {{ order: ActiveOrder }} props
 *
 * ActiveOrder shape (from GET /api/production/current):
 *  { orderId, orderNumber, priority, status, client,
 *    estimatedDeliveryDate, daysUntilDeadline, deadlineStatus,
 *    currentStage: { stage, operator, machine, startedAt, hoursInCurrentStage, notes } | null,
 *    totalAmount }
 */
export default function OrderCard({ order }) {
  const {
    orderId, orderNumber, priority, client,
    estimatedDeliveryDate, daysUntilDeadline, deadlineStatus,
    currentStage
  } = order;

  const hours         = currentStage?.hoursInCurrentStage ?? null;
  const estimatedHours = currentStage?.stage?.estimatedDurationHours ?? null;

  // Determine if the order is stuck in this stage
  const isStuck = hours != null && estimatedHours != null
    && hours > estimatedHours * STUCK_THRESHOLD;

  // Pick border color: deadline urgency takes priority over order priority
  let borderKey;
  if (deadlineStatus === 'overdue')        borderKey = 'overdue';
  else if (deadlineStatus === 'due_soon')  borderKey = 'due_soon';
  else                                     borderKey = priority;

  const borderColor = BORDER_COLORS[borderKey] || BORDER_COLORS.normal;

  // Card background: very subtle red tint if overdue
  const cardBg = deadlineStatus === 'overdue' ? 'bg-red-50' : 'bg-white';

  return (
    <Link href={`/orders/${orderId}`}>
      <div
        className={`
          ${cardBg} ${borderColor}
          border border-l-4 rounded-lg p-3
          shadow-sm hover:shadow-md
          transition-all cursor-pointer
          group
        `}
      >
        {/* Row 1: Order number + priority badge + stuck alert */}
        <div className="flex items-start justify-between gap-1">
          <span className="font-mono text-xs font-semibold text-slate-700 group-hover:text-blue-600 transition-colors">
            {orderNumber}
          </span>

          <div className="flex items-center gap-1 flex-shrink-0">
            {/* Stuck warning icon */}
            {isStuck && (
              <span title={`In this stage ${formatHours(hours)} — expected ~${formatHours(estimatedHours)}`}>
                <svg className="w-3.5 h-3.5 text-amber-500" fill="currentColor" viewBox="0 0 20 20">
                  <path fillRule="evenodd" clipRule="evenodd"
                    d="M8.257 3.099c.765-1.36 2.722-1.36 3.486 0l5.58 9.92c.75 1.334-.213 2.98-1.742 2.98H4.42c-1.53 0-2.493-1.646-1.743-2.98l5.58-9.92zM11 13a1 1 0 11-2 0 1 1 0 012 0zm-1-8a1 1 0 00-1 1v3a1 1 0 002 0V6a1 1 0 00-1-1z" />
                </svg>
              </span>
            )}

            {/* Priority badge */}
            <span className={`text-[10px] font-semibold px-1.5 py-0.5 rounded uppercase tracking-wide ${PRIORITY_STYLES[priority] || PRIORITY_STYLES.normal}`}>
              {priority}
            </span>
          </div>
        </div>

        {/* Row 2: Client name */}
        <p className="text-xs text-slate-600 mt-1 truncate" title={client?.companyName}>
          {client?.companyName ?? '—'}
        </p>

        {/* Divider */}
        <div className="my-2 border-t border-slate-100" />

        {/* Row 3: Time in stage */}
        {hours != null && (
          <div className="flex items-center gap-1">
            {/* Clock icon */}
            <svg className={`w-3 h-3 flex-shrink-0 ${isStuck ? 'text-amber-500' : 'text-slate-400'}`}
              fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round"
                d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
            <span className={`text-xs ${isStuck ? 'text-amber-600 font-medium' : 'text-slate-500'}`}>
              {formatHours(hours)} in stage
              {isStuck && ' — overdue'}
            </span>
          </div>
        )}

        {/* Row 4: Deadline */}
        {estimatedDeliveryDate && (
          <div className="flex items-center gap-1 mt-0.5">
            {/* Calendar icon */}
            <svg className={`w-3 h-3 flex-shrink-0 ${deadlineStatus === 'overdue' ? 'text-red-500' : 'text-slate-400'}`}
              fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round"
                d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
            </svg>
            <span className={`text-xs ${
              deadlineStatus === 'overdue'  ? 'text-red-600 font-medium' :
              deadlineStatus === 'due_soon' ? 'text-amber-600 font-medium' :
              'text-slate-500'
            }`}>
              {formatShortDate(estimatedDeliveryDate)}
              {deadlineStatus === 'overdue' && (
                <span className="ml-1">
                  ({Math.abs(daysUntilDeadline)}d late)
                </span>
              )}
              {deadlineStatus === 'due_soon' && (
                <span className="ml-1">· today</span>
              )}
            </span>
          </div>
        )}

        {/* Row 5: Operator (if assigned) */}
        {currentStage?.operator && (
          <div className="flex items-center gap-1 mt-0.5">
            <svg className="w-3 h-3 text-slate-300 flex-shrink-0" fill="none" viewBox="0 0 24 24"
              stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round"
                d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
            </svg>
            <span className="text-[10px] text-slate-400 truncate">
              {currentStage.operator.firstName} {currentStage.operator.lastName}
            </span>
          </div>
        )}
      </div>
    </Link>
  );
}
