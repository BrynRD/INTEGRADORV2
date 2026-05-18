// =============================================================================
// COMPONENT: ErrorMessage
// PURPOSE: Displays a user-friendly error message with optional retry button.
//
// USAGE:
//   <ErrorMessage message="Failed to load orders" onRetry={fetchOrders} />
// =============================================================================

export default function ErrorMessage({ message, onRetry = null, className = '' }) {
  return (
    <div className={`flex flex-col items-center justify-center gap-4 py-12 ${className}`}>
      {/* Error icon */}
      <div className="w-12 h-12 rounded-full bg-red-100 flex items-center justify-center">
        <svg className="w-6 h-6 text-red-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
            d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-2.5L13.732 4c-.77-.833-1.964-.833-2.732 0L4.072 16.5c-.77.833.192 2.5 1.732 2.5z" />
        </svg>
      </div>

      <div className="text-center">
        <p className="text-sm font-medium text-slate-700">Something went wrong</p>
        <p className="text-sm text-slate-500 mt-1">{message}</p>
      </div>

      {onRetry && (
        <button
          onClick={onRetry}
          className="px-4 py-2 text-sm font-medium text-white bg-blue-600 rounded-lg hover:bg-blue-700 transition-colors"
        >
          Try again
        </button>
      )}
    </div>
  );
}
