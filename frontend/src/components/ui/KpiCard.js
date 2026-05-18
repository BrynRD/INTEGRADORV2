// =============================================================================
// COMPONENT: KpiCard
// PURPOSE: A dashboard metric card showing a number with an icon and label.
//
// USAGE:
//   <KpiCard
//     label="Delayed Orders"
//     value={7}
//     icon={<ClockIcon />}
//     color="red"
//     subtitle="Need attention"
//   />
//
// WHY A COMPONENT?
//   The dashboard has 4 KPI cards with the same structure but different colors.
//   Extracting this prevents copy-paste and keeps all card styling consistent.
// =============================================================================

// Color variants: one config per accent color
const COLOR_VARIANTS = {
  red: {
    iconBg:   'bg-red-100',
    iconText: 'text-red-600',
    value:    'text-red-700'
  },
  amber: {
    iconBg:   'bg-amber-100',
    iconText: 'text-amber-600',
    value:    'text-amber-700'
  },
  green: {
    iconBg:   'bg-green-100',
    iconText: 'text-green-600',
    value:    'text-green-700'
  },
  blue: {
    iconBg:   'bg-blue-100',
    iconText: 'text-blue-600',
    value:    'text-blue-700'
  }
};

/**
 * @param {{
 *   label:    string,
 *   value:    number | string | null,
 *   icon:     React.ReactNode,
 *   color?:   'red' | 'amber' | 'green' | 'blue',
 *   subtitle?: string,
 *   loading?:  boolean
 * }} props
 */
export default function KpiCard({
  label,
  value,
  icon,
  color    = 'blue',
  subtitle = null,
  loading  = false
}) {
  const colors = COLOR_VARIANTS[color] || COLOR_VARIANTS.blue;

  return (
    <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-6">
      <div className="flex items-start justify-between">

        {/* Icon box */}
        <div className={`p-3 rounded-lg ${colors.iconBg}`}>
          <div className={`w-6 h-6 ${colors.iconText}`}>
            {icon}
          </div>
        </div>

        {/* Value */}
        {loading ? (
          <div className="h-9 w-16 bg-slate-100 rounded animate-pulse" />
        ) : (
          <span className={`text-3xl font-bold ${colors.value}`}>
            {value ?? '—'}
          </span>
        )}
      </div>

      {/* Label and subtitle */}
      <div className="mt-4">
        <p className="text-sm font-medium text-slate-600">{label}</p>
        {subtitle && (
          <p className="text-xs text-slate-400 mt-0.5">{subtitle}</p>
        )}
      </div>
    </div>
  );
}
