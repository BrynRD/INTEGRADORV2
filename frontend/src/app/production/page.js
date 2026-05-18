'use client';

// =============================================================================
// PAGE: Production View ('/production')
// PURPOSE: Real-time Kanban board of the production floor.
//
// ANSWERS THE SUPERVISOR'S THREE QUESTIONS:
//   1. What orders are in progress?       → orders on the board
//   2. Where are the bottlenecks?         → stuck indicators (⚠) in column headers
//   3. Which orders are stuck/delayed?    → red cards + overdue badges
//
// DATA:
//   - GET /api/production/current  → all active orders + their current stage
//   - GET /api/production/stages   → all stage definitions (for column layout)
//
// AUTO-REFRESH:
//   The board refreshes every 60 seconds so the supervisor always sees
//   the latest state without needing to reload the page manually.
//   A countdown shows when the next refresh is due.
// =============================================================================

import { useEffect, useState, useCallback, useRef } from 'react';
import AppLayout        from '@/components/layout/AppLayout';
import ProductionBoard  from '@/components/production/ProductionBoard';
import LoadingSpinner   from '@/components/ui/LoadingSpinner';
import ErrorMessage     from '@/components/ui/ErrorMessage';
import { getCurrentProduction, getProductionStages } from '@/services/api';

// Auto-refresh interval in seconds
const REFRESH_INTERVAL = 60;


// ---------------------------------------------------------------------------
// HELPER: format time as "HH:MM:SS ago" style → "Updated 2m ago"
// ---------------------------------------------------------------------------
function timeAgo(isoString) {
  if (!isoString) return null;
  const diff = Math.floor((Date.now() - new Date(isoString)) / 1000);
  if (diff < 60)  return `${diff}s ago`;
  if (diff < 3600) return `${Math.floor(diff / 60)}m ago`;
  return `${Math.floor(diff / 3600)}h ago`;
}


// ---------------------------------------------------------------------------
// SUB-COMPONENT: Summary stat pill in the header bar
// ---------------------------------------------------------------------------
function StatPill({ label, value, color = 'slate' }) {
  const colorMap = {
    slate: 'bg-slate-100 text-slate-700',
    red:   'bg-red-100 text-red-700',
    amber: 'bg-amber-100 text-amber-700',
    green: 'bg-green-100 text-green-700'
  };
  return (
    <div className={`flex items-center gap-2 px-3 py-1.5 rounded-lg text-sm ${colorMap[color]}`}>
      <span className="font-bold text-lg leading-none">{value ?? '—'}</span>
      <span className="text-xs font-medium opacity-80">{label}</span>
    </div>
  );
}


// ---------------------------------------------------------------------------
// MAIN PAGE
// ---------------------------------------------------------------------------
export default function ProductionPage() {
  const [orders,    setOrders]    = useState([]);
  const [stages,    setStages]    = useState([]);
  const [meta,      setMeta]      = useState(null);   // { asOf, totalActive, overdue, dueSoon }
  const [loading,   setLoading]   = useState(true);
  const [error,     setError]     = useState(null);
  const [countdown, setCountdown] = useState(REFRESH_INTERVAL);

  // Ref for the countdown interval — lets us clear it on unmount
  const countdownRef = useRef(null);


  // -------------------------------------------------------------------------
  // FETCH DATA
  // -------------------------------------------------------------------------
  const fetchData = useCallback(async (showFullLoader = false) => {
    if (showFullLoader) setLoading(true);
    setError(null);

    const [productionRes, stagesRes] = await Promise.allSettled([
      getCurrentProduction(),
      getProductionStages()
    ]);

    if (productionRes.status === 'fulfilled') {
      const body = productionRes.value;
      setOrders(body.data || []);
      setMeta({
        asOf:        body.asOf,
        totalActive: body.totalActive,
        overdue:     body.overdue,
        dueSoon:     body.dueSoon
      });
    } else {
      setError(productionRes.reason?.message || 'Failed to load production data');
    }

    if (stagesRes.status === 'fulfilled') {
      setStages(stagesRes.value);
    }

    setLoading(false);
    setCountdown(REFRESH_INTERVAL);  // Reset the countdown after each fetch
  }, []);


  // -------------------------------------------------------------------------
  // AUTO-REFRESH SETUP
  // Start a 1-second countdown timer. When it hits 0, refresh data.
  // -------------------------------------------------------------------------
  useEffect(() => {
    // Initial load
    fetchData(true);

    // Countdown tick every second
    countdownRef.current = setInterval(() => {
      setCountdown(prev => {
        if (prev <= 1) {
          // Time to refresh — fetch silently (no full loader)
          fetchData(false);
          return REFRESH_INTERVAL;
        }
        return prev - 1;
      });
    }, 1000);

    // Cleanup: stop the interval when the component unmounts (navigation away)
    return () => clearInterval(countdownRef.current);
  }, [fetchData]);


  // =========================================================================
  // RENDER
  // =========================================================================
  return (
    <AppLayout title="Production Floor">

      {/* -----------------------------------------------------------------------
          HEADER BAR: Summary stats + refresh control
      ----------------------------------------------------------------------- */}
      <div className="flex flex-wrap items-center justify-between gap-3 mb-6">

        {/* Left: Summary stats */}
        <div className="flex flex-wrap items-center gap-2">
          <StatPill
            label="Active"
            value={meta?.totalActive ?? orders.length}
            color="slate"
          />
          {(meta?.overdue ?? 0) > 0 && (
            <StatPill label="Overdue"  value={meta.overdue}  color="red" />
          )}
          {(meta?.dueSoon ?? 0) > 0 && (
            <StatPill label="Due soon" value={meta.dueSoon}  color="amber" />
          )}
        </div>

        {/* Right: Updated time + auto-refresh countdown */}
        <div className="flex items-center gap-3">
          {meta?.asOf && (
            <span className="text-xs text-slate-400">
              Updated {timeAgo(meta.asOf)}
            </span>
          )}

          {/* Refresh countdown ring + manual refresh button */}
          <button
            onClick={() => fetchData(false)}
            className="flex items-center gap-2 text-xs text-slate-500 hover:text-blue-600 transition-colors"
            title="Refresh now"
          >
            {/* Animated countdown arc using SVG — shows visually how close refresh is */}
            <svg className="w-5 h-5" viewBox="0 0 20 20">
              {/* Background circle */}
              <circle cx="10" cy="10" r="8" fill="none" stroke="#e2e8f0" strokeWidth="2" />
              {/* Progress arc — shrinks as countdown decrements */}
              <circle
                cx="10" cy="10" r="8"
                fill="none"
                stroke="#3b82f6"
                strokeWidth="2"
                strokeLinecap="round"
                strokeDasharray={`${2 * Math.PI * 8}`}
                strokeDashoffset={`${2 * Math.PI * 8 * (1 - countdown / REFRESH_INTERVAL)}`}
                transform="rotate(-90 10 10)"
                style={{ transition: 'stroke-dashoffset 0.5s ease' }}
              />
            </svg>
            <span>{countdown}s</span>
          </button>
        </div>
      </div>


      {/* -----------------------------------------------------------------------
          LEGEND — explain visual signals
      ----------------------------------------------------------------------- */}
      <div className="flex flex-wrap items-center gap-4 mb-4 text-xs text-slate-400">
        <span className="font-medium text-slate-500">Legend:</span>
        <span className="flex items-center gap-1">
          <span className="w-3 h-3 rounded-sm bg-red-500 opacity-70 inline-block" />
          Overdue
        </span>
        <span className="flex items-center gap-1">
          <span className="w-3 h-3 rounded-sm bg-amber-400 opacity-70 inline-block" />
          Due today
        </span>
        <span className="flex items-center gap-1">
          <span className="w-3 h-3 rounded-sm bg-orange-400 opacity-70 inline-block" />
          High / Urgent
        </span>
        <span className="flex items-center gap-1">
          <svg className="w-3 h-3 text-amber-500" fill="currentColor" viewBox="0 0 20 20">
            <path fillRule="evenodd" clipRule="evenodd"
              d="M8.257 3.099c.765-1.36 2.722-1.36 3.486 0l5.58 9.92c.75 1.334-.213 2.98-1.742 2.98H4.42c-1.53 0-2.493-1.646-1.743-2.98l5.58-9.92zM11 13a1 1 0 11-2 0 1 1 0 012 0zm-1-8a1 1 0 00-1 1v3a1 1 0 002 0V6a1 1 0 00-1-1z" />
          </svg>
          Stuck in stage (&gt;1.5× estimated)
        </span>
        <span className="ml-auto text-slate-300">Click any card to open order detail</span>
      </div>


      {/* -----------------------------------------------------------------------
          MAIN CONTENT
      ----------------------------------------------------------------------- */}

      {/* Loading */}
      {loading && (
        <div className="flex items-center justify-center min-h-[400px]">
          <LoadingSpinner size="lg" label="Loading production floor..." />
        </div>
      )}

      {/* Error */}
      {!loading && error && (
        <ErrorMessage
          message={error}
          onRetry={() => fetchData(true)}
        />
      )}

      {/* Empty state — no active orders */}
      {!loading && !error && orders.length === 0 && (
        <div className="flex flex-col items-center justify-center min-h-[400px] gap-4">
          <div className="w-16 h-16 rounded-full bg-green-100 flex items-center justify-center">
            <svg className="w-8 h-8 text-green-600" fill="none" viewBox="0 0 24 24"
              stroke="currentColor" strokeWidth={1.5}>
              <path strokeLinecap="round" strokeLinejoin="round"
                d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
          </div>
          <div className="text-center">
            <p className="text-slate-700 font-medium">Production floor is clear</p>
            <p className="text-slate-400 text-sm mt-1">
              No orders are currently in production.
            </p>
          </div>
        </div>
      )}

      {/* Kanban board */}
      {!loading && !error && orders.length > 0 && (
        <ProductionBoard stages={stages} orders={orders} />
      )}

    </AppLayout>
  );
}
