// =============================================================================
// COMPONENT: ProductionColumn
// PURPOSE: One column of the Kanban board — represents a single production stage.
//
// COLUMN STRUCTURE:
//   ┌──────────────────────────────┐
//   │ PRINTING        [3 orders]  │  ← stage name + order count badge
//   │ ⚠ 1 bottleneck              │  ← warning if any order is stuck
//   ├──────────────────────────────┤
//   │ [OrderCard]                  │
//   │ [OrderCard]                  │
//   │ [OrderCard]                  │
//   └──────────────────────────────┘
//
// THE "NOT STARTED" COLUMN:
//   Orders that are confirmed but have not entered any production stage yet
//   are shown in a special first column with no stage number.
//
// BOTTLENECK WARNING:
//   If any card in this column is "stuck" (time > 1.5× estimated),
//   the column header shows a subtle warning — alerting the supervisor
//   that this stage is a bottleneck.
// =============================================================================

import OrderCard from './OrderCard';

// Same threshold as OrderCard — orders stuck > 1.5× estimated time
const STUCK_THRESHOLD = 1.5;

/**
 * @param {{
 *   stage:  { id, name, sequenceOrder } | { id: 'pending', name: 'Not Started', sequenceOrder: 0 },
 *   orders: ActiveOrder[]
 * }} props
 */
export default function ProductionColumn({ stage, orders }) {
  // Count stuck orders in this column — used to show the bottleneck warning
  const stuckCount = orders.filter(order => {
    const h = order.currentStage?.hoursInCurrentStage;
    const e = order.currentStage?.stage?.estimatedDurationHours;
    return h != null && e != null && h > e * STUCK_THRESHOLD;
  }).length;

  const isSpecialColumn = stage.id === 'pending';  // The "Not Started" column

  return (
    // Fixed-width column that shrinks are handled by the board's scroll container
    <div className="flex flex-col w-56 flex-shrink-0">

      {/* Column header */}
      <div className={`
        px-3 py-2.5 rounded-t-lg border border-b-0
        ${isSpecialColumn
          ? 'bg-slate-100 border-slate-200'
          : 'bg-slate-800 border-slate-700'
        }
      `}>
        {/* Stage name + step number */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-1.5 min-w-0">
            {!isSpecialColumn && (
              <span className="text-slate-400 text-xs font-mono flex-shrink-0">
                {stage.sequenceOrder}.
              </span>
            )}
            <h3 className={`text-xs font-semibold uppercase tracking-wide truncate ${
              isSpecialColumn ? 'text-slate-500' : 'text-white'
            }`}>
              {stage.name}
            </h3>
          </div>

          {/* Order count badge */}
          <span className={`
            ml-2 flex-shrink-0 text-xs font-bold
            px-2 py-0.5 rounded-full min-w-[1.5rem] text-center
            ${orders.length === 0
              ? 'bg-slate-200 text-slate-400'
              : isSpecialColumn
                ? 'bg-slate-300 text-slate-700'
                : 'bg-blue-600 text-white'
            }
          `}>
            {orders.length}
          </span>
        </div>

        {/* Bottleneck warning */}
        {stuckCount > 0 && (
          <div className="flex items-center gap-1 mt-1.5">
            <svg className="w-3 h-3 text-amber-400 flex-shrink-0" fill="currentColor" viewBox="0 0 20 20">
              <path fillRule="evenodd" clipRule="evenodd"
                d="M8.257 3.099c.765-1.36 2.722-1.36 3.486 0l5.58 9.92c.75 1.334-.213 2.98-1.742 2.98H4.42c-1.53 0-2.493-1.646-1.743-2.98l5.58-9.92zM11 13a1 1 0 11-2 0 1 1 0 012 0zm-1-8a1 1 0 00-1 1v3a1 1 0 002 0V6a1 1 0 00-1-1z" />
            </svg>
            <span className="text-[10px] text-amber-300">
              {stuckCount} stuck
            </span>
          </div>
        )}
      </div>

      {/* Cards area — scrollable if there are many cards in one column */}
      <div className={`
        flex-1 border border-t-0 rounded-b-lg p-2 space-y-2
        min-h-[120px] max-h-[calc(100vh-280px)] overflow-y-auto
        ${isSpecialColumn ? 'bg-slate-50 border-slate-200' : 'bg-slate-100 border-slate-200'}
      `}>
        {orders.length === 0 ? (
          // Empty column placeholder
          <div className="flex items-center justify-center h-16">
            <p className="text-xs text-slate-300">Empty</p>
          </div>
        ) : (
          orders.map(order => (
            <OrderCard key={order.orderId} order={order} />
          ))
        )}
      </div>
    </div>
  );
}
