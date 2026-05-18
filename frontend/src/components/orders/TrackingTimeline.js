// =============================================================================
// COMPONENT: TrackingTimeline
// PURPOSE: Vertical timeline showing all production stages for one order.
//
// VISUAL STRUCTURE:
//
//   ●  Design                         ✓ completed   2.1h
//   │
//   ●  Prepress                       ✓ completed   4.3h
//   │
//   ◉  Printing          ← active    ⟳ in progress  1.2h elapsed
//   │
//   ○  Finishing                         pending
//   │
//   ○  Quality Control                   pending
//   │
//   ○  Packaging                         pending
//   │
//   ○  Delivery                          pending
//
// HOW STAGE STATUS IS DERIVED:
//   We receive all active production stages (from GET /production/stages)
//   and the order's tracking history. We merge them to determine each
//   stage's status:
//     - If a tracking record exists with status='completed' → completed
//     - If a tracking record exists with status='in_progress' → in_progress
//     - Otherwise → pending
//
// PROPS:
//   stages  — full list of all active stages [ { id, name, sequenceOrder } ]
//   history — tracking records for this order [ { stageId, status, ... } ]
// =============================================================================

// ---------------------------------------------------------------------------
// STATUS CONFIG — icon, color, and label per stage state
// ---------------------------------------------------------------------------
const STAGE_CONFIG = {
  completed: {
    dotClass:  'bg-green-500 border-green-500',
    lineClass: 'bg-green-200',
    badge:     'bg-green-100 text-green-700',
    label:     'Completed',
    icon:      (
      <svg className="w-3 h-3 text-white" fill="currentColor" viewBox="0 0 20 20">
        <path fillRule="evenodd" clipRule="evenodd"
          d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" />
      </svg>
    )
  },
  in_progress: {
    dotClass:  'bg-blue-600 border-blue-600 ring-4 ring-blue-100',
    lineClass: 'bg-slate-200',
    badge:     'bg-blue-100 text-blue-700',
    label:     'In Progress',
    icon:      (
      <svg className="w-3 h-3 text-white animate-spin" fill="none" viewBox="0 0 24 24">
        <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
        <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
      </svg>
    )
  },
  pending: {
    dotClass:  'bg-white border-slate-300',
    lineClass: 'bg-slate-200',
    badge:     'bg-slate-100 text-slate-500',
    label:     'Pending',
    icon:      null
  }
};

// ---------------------------------------------------------------------------
// HELPERS
// ---------------------------------------------------------------------------
function formatDateTime(dateStr) {
  if (!dateStr) return null;
  return new Date(dateStr).toLocaleString('en-GB', {
    day: 'numeric', month: 'short', year: 'numeric',
    hour: '2-digit', minute: '2-digit'
  });
}

function formatDuration(hours) {
  if (hours == null) return null;
  const value = Number(hours);
  if (isNaN(value)) return null;
  if (value < 1) return `${Math.round(value * 60)}m`;
  return `${value.toFixed(1)}h`;
}


// ---------------------------------------------------------------------------
// COMPONENT
// ---------------------------------------------------------------------------

/**
 * @param {{
 *   stages:  Array<{ id, name, sequenceOrder, estimatedDurationHours }>,
 *   history: Array<{ id, stageId, status, startedAt, completedAt, actualDurationHours, operator, machine, notes }>
 * }} props
 */
export default function TrackingTimeline({ stages, history }) {
  if (!stages || stages.length === 0) {
    return (
      <p className="text-sm text-slate-400 py-4">No stage information available.</p>
    );
  }

  // Build a lookup: stageId → tracking record (most recent, if any)
  // An order can only have one in_progress record, and one completed per stage
  const trackingByStageId = {};
  for (const record of (history || [])) {
    // Keep the most recent record per stage
    const existing = trackingByStageId[record.stageId];
    if (!existing || new Date(record.createdAt) > new Date(existing.createdAt)) {
      trackingByStageId[record.stageId] = record;
    }
  }

  return (
    <div className="relative">
      {stages.map((stage, index) => {
        const record  = trackingByStageId[stage.id];
        const status  = record?.status || 'pending';
        const config  = STAGE_CONFIG[status];
        const isLast  = index === stages.length - 1;

        return (
          <div key={stage.id} className="flex gap-4">

            {/* Left column: dot + vertical line */}
            <div className="flex flex-col items-center flex-shrink-0">

              {/* Stage dot */}
              <div
                className={`
                  w-7 h-7 rounded-full border-2 flex items-center justify-center
                  flex-shrink-0 z-10
                  ${config.dotClass}
                `}
              >
                {config.icon}
              </div>

              {/* Connecting line between dots — hidden on last item */}
              {!isLast && (
                <div className={`w-0.5 flex-1 min-h-[2rem] mt-1 ${config.lineClass}`} />
              )}
            </div>

            {/* Right column: stage content */}
            <div className={`pb-6 flex-1 min-w-0 ${isLast ? 'pb-0' : ''}`}>

              {/* Stage name + status badge */}
              <div className="flex items-center gap-2 flex-wrap">
                <span className={`
                  text-sm font-semibold
                  ${status === 'pending' ? 'text-slate-400' : 'text-slate-800'}
                `}>
                  <span className="text-slate-400 text-xs mr-1.5">
                    {stage.sequenceOrder}.
                  </span>
                  {stage.name}
                </span>

                <span className={`
                  inline-flex items-center gap-1 px-2 py-0.5
                  rounded-full text-xs font-medium
                  ${config.badge}
                `}>
                  {config.label}
                </span>

                {/* Duration (actual or estimated) */}
                {status !== 'pending' && (
                  <span className="text-xs text-slate-400 ml-auto">
                    {record?.actualDurationHours != null
                      ? formatDuration(record.actualDurationHours)
                      : stage.estimatedDurationHours
                        ? `est. ${formatDuration(stage.estimatedDurationHours)}`
                        : null
                    }
                  </span>
                )}
                {status === 'pending' && stage.estimatedDurationHours && (
                  <span className="text-xs text-slate-300 ml-auto">
                    est. {formatDuration(stage.estimatedDurationHours)}
                  </span>
                )}
              </div>

              {/* Metadata: timestamps, operator, machine, notes */}
              {record && (
                <div className="mt-1.5 space-y-0.5">

                  {/* Started at */}
                  {record.startedAt && (
                    <p className="text-xs text-slate-500">
                      <span className="text-slate-400">Started:</span>{' '}
                      {formatDateTime(record.startedAt)}
                    </p>
                  )}

                  {/* Completed at */}
                  {record.completedAt && (
                    <p className="text-xs text-slate-500">
                      <span className="text-slate-400">Finished:</span>{' '}
                      {formatDateTime(record.completedAt)}
                    </p>
                  )}

                  {/* Operator */}
                  {record.operator && (
                    <p className="text-xs text-slate-500">
                      <span className="text-slate-400">Operator:</span>{' '}
                      {record.operator.firstName} {record.operator.lastName}
                    </p>
                  )}

                  {/* Machine */}
                  {record.machine && (
                    <p className="text-xs text-slate-500">
                      <span className="text-slate-400">Machine:</span>{' '}
                      {record.machine.name}
                      {record.machine.code && (
                        <span className="text-slate-400 ml-1">({record.machine.code})</span>
                      )}
                    </p>
                  )}

                  {/* Notes */}
                  {record.notes && (
                    <p className="text-xs text-slate-500 italic mt-1">
                      &ldquo;{record.notes}&rdquo;
                    </p>
                  )}
                </div>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}
