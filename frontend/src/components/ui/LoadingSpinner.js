// =============================================================================
// COMPONENT: LoadingSpinner
// PURPOSE: Animated spinner shown while data is loading.
//
// USAGE:
//   <LoadingSpinner />                         — centered, default size
//   <LoadingSpinner size="sm" />               — small inline spinner
//   <LoadingSpinner label="Loading orders..." /> — with text below
// =============================================================================

const SIZE_CLASSES = {
  sm: 'w-4 h-4 border-2',
  md: 'w-8 h-8 border-2',
  lg: 'w-12 h-12 border-3'
};

export default function LoadingSpinner({ size = 'md', label = null, className = '' }) {
  return (
    <div className={`flex flex-col items-center justify-center gap-3 ${className}`}>
      <div
        className={`
          ${SIZE_CLASSES[size]}
          rounded-full
          border-slate-200
          border-t-blue-600
          animate-spin
        `}
      />
      {label && (
        <p className="text-sm text-slate-500">{label}</p>
      )}
    </div>
  );
}
