// =============================================================================
// COMPONENT: StatusBadge
// PURPOSE: Renders a colored pill badge for order status or priority.
//
// USAGE:
//   <StatusBadge type="status" value="in_production" />
//   <StatusBadge type="priority" value="urgent" />
//
// WHY A COMPONENT?
//   Status badges appear in the orders table, order detail, and production view.
//   Without this component, the color logic would be duplicated in 3+ places.
//   Any status → color mapping change only needs to happen here.
// =============================================================================

// Color maps: each value → Tailwind classes
// We use bg-*/text-* classes that are safe with Tailwind's purge
const STATUS_COLORS = {
  pending:       'bg-slate-100 text-slate-700',
  confirmed:     'bg-blue-100 text-blue-700',
  in_production: 'bg-amber-100 text-amber-700',
  quality_check: 'bg-purple-100 text-purple-700',
  ready:         'bg-cyan-100 text-cyan-700',
  delivered:     'bg-green-100 text-green-700',
  cancelled:     'bg-red-100 text-red-700'
};

const PRIORITY_COLORS = {
  urgent: 'bg-red-100 text-red-700',
  high:   'bg-orange-100 text-orange-700',
  normal: 'bg-blue-100 text-blue-700',
  low:    'bg-slate-100 text-slate-600'
};

// Human-readable labels (DB values use underscores, UI shows spaces)
const STATUS_LABELS = {
  pending:       'Pending',
  confirmed:     'Confirmed',
  in_production: 'In Production',
  quality_check: 'Quality Check',
  ready:         'Ready',
  delivered:     'Delivered',
  cancelled:     'Cancelled'
};

const PRIORITY_LABELS = {
  urgent: 'Urgent',
  high:   'High',
  normal: 'Normal',
  low:    'Low'
};

/**
 * @param {{ type: 'status' | 'priority', value: string, className?: string }} props
 */
export default function StatusBadge({ type = 'status', value, className = '' }) {
  const colorMap = type === 'status' ? STATUS_COLORS : PRIORITY_COLORS;
  const labelMap = type === 'status' ? STATUS_LABELS : PRIORITY_LABELS;

  const colorClass = colorMap[value] || 'bg-slate-100 text-slate-600';
  const label      = labelMap[value] || value;

  return (
    <span
      className={`
        inline-flex items-center px-2.5 py-0.5
        rounded-full text-xs font-medium
        ${colorClass} ${className}
      `}
    >
      {label}
    </span>
  );
}
