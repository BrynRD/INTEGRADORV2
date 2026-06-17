'use client';

// =============================================================================
// PAGE: Dashboard (root — '/')
// PURPOSE: Main overview page showing production KPIs and active orders.
//
// DATA SOURCES:
//   - GET /api/analytics/delays  → delayed order count + average days overdue
//   - GET /api/production/current → active orders count + per-order stage info
//   - GET /api/orders?status=delivered&limit=1 → total delivered (from pagination)
//   - GET /api/health             → database status indicator
//
// LOADING STRATEGY:
//   All 4 fetches run in PARALLEL using Promise.allSettled().
//   allSettled() (vs Promise.all) means: if one API fails, the others still display.
//   Each section handles its own loading/error state independently.
// =============================================================================

import { useEffect, useState }       from 'react';
import Link                          from 'next/link';
import AppLayout                     from '@/components/layout/AppLayout';
import KpiCard                       from '@/components/ui/KpiCard';
import StatusBadge                   from '@/components/ui/StatusBadge';
import LoadingSpinner                from '@/components/ui/LoadingSpinner';
import ErrorMessage                  from '@/components/ui/ErrorMessage';
import { getDelayedOrders, getCurrentProduction, getOrders, getHealthStatus, getMLMetrics } from '@/services/api';

// ---------------------------------------------------------------------------
// ICONS — inline SVG avoids needing an icon library dependency
// ---------------------------------------------------------------------------
const AlertIcon = () => (
  <svg fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
    <path strokeLinecap="round" strokeLinejoin="round"
      d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-2.5L13.732 4c-.77-.833-1.964-.833-2.732 0L4.072 16.5c-.77.833.192 2.5 1.732 2.5z" />
  </svg>
);

const FactoryIcon = () => (
  <svg fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
    <path strokeLinecap="round" strokeLinejoin="round"
      d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4" />
  </svg>
);

const CheckIcon = () => (
  <svg fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
    <path strokeLinecap="round" strokeLinejoin="round"
      d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
  </svg>
);

const ServerIcon = () => (
  <svg fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
    <path strokeLinecap="round" strokeLinejoin="round"
      d="M5 12h14M5 12a2 2 0 01-2-2V6a2 2 0 012-2h14a2 2 0 012 2v4a2 2 0 01-2 2M5 12a2 2 0 00-2 2v4a2 2 0 002 2h14a2 2 0 002-2v-4a2 2 0 00-2-2m-2-4h.01M17 16h.01" />
  </svg>
);


// ---------------------------------------------------------------------------
// HELPERS
// ---------------------------------------------------------------------------

// Format a date string to a readable short format: "15 Apr"
function formatDate(dateStr) {
  if (!dateStr) return '—';
  return new Date(dateStr).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
}

// Return a color class based on deadline status
function deadlineColor(status) {
  if (status === 'overdue')  return 'text-red-600';
  if (status === 'due_soon') return 'text-amber-600';
  return 'text-green-600';
}


// ---------------------------------------------------------------------------
// MAIN PAGE COMPONENT
// ---------------------------------------------------------------------------
export default function DashboardPage() {
  // State for each data source
  const [kpis, setKpis]           = useState({ delayed: null, inProgress: null, delivered: null });
  const [activeOrders, setActive] = useState([]);
  const [health, setHealth]       = useState(null);
  const [loading, setLoading]     = useState(true);
  const [error, setError]         = useState(null);
  const [mlMetrics, setMlMetrics] = useState(null);

  // Fetch all data in parallel
  async function fetchDashboardData() {
    setLoading(true);
    setError(null);

    // Promise.allSettled runs all promises concurrently and returns results
    // even if some promises reject — each result has { status, value } or { status, reason }
    const [delaysResult, productionResult, deliveredResult, healthResult, mlResult] =
      await Promise.allSettled([
        getDelayedOrders(),
        getCurrentProduction(),
        getOrders({ status: 'delivered', limit: 1 }),
        getHealthStatus(),
        getMLMetrics()
      ]);

    // Extract values (or null if the call failed)
    const delaysData     = delaysResult.status     === 'fulfilled' ? delaysResult.value         : null;
    // getCurrentProduction() now returns the full body: { data, totalActive, overdue, dueSoon, asOf }
    const productionBody = productionResult.status === 'fulfilled' ? productionResult.value      : null;
    const deliveredData  = deliveredResult.status  === 'fulfilled' ? deliveredResult.value       : null;
    const healthData     = healthResult.status     === 'fulfilled' ? healthResult.value          : null;

    const activeOrders   = productionBody?.data || [];

    setKpis({
      delayed:    delaysData?.totalDelayed   ?? null,
      inProgress: productionBody?.totalActive ?? activeOrders.length,
      delivered:  deliveredData?.pagination?.total ?? null
    });

    setActive(activeOrders.slice(0, 8));
    setHealth(healthData);
    setMlMetrics(mlResult.status === 'fulfilled' ? mlResult.value?.data : null);
    setLoading(false);

    // Only show a page-level error if ALL calls failed
if (!delaysData && activeOrders.length === 0 && !deliveredData) {
  setError('Could not connect to the backend. Make sure the API server is running.');
}
  }

  // Fetch on mount
  useEffect(() => {
    fetchDashboardData();
  }, []);

  // ===========================================================================
  // RENDER
  // ===========================================================================
  return (
    <AppLayout title="Dashboard">

      {/* Global error banner */}
      {error && (
        <ErrorMessage message={error} onRetry={fetchDashboardData} className="mb-6" />
      )}

      {/* -----------------------------------------------------------------------
          KPI CARDS ROW
          4 metric cards showing the most important production numbers at a glance.
      ----------------------------------------------------------------------- */}
      <section className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4 mb-8">
        <KpiCard
          label="Delayed Orders"
          value={kpis.delayed}
          icon={<AlertIcon />}
          color="red"
          subtitle="Past estimated delivery"
          loading={loading}
        />
        <KpiCard
          label="In Production"
          value={kpis.inProgress}
          icon={<FactoryIcon />}
          color="amber"
          subtitle="Active right now"
          loading={loading}
        />
        <KpiCard
          label="Delivered"
          value={kpis.delivered}
          icon={<CheckIcon />}
          color="green"
          subtitle="Total completed orders"
          loading={loading}
        />
        <KpiCard
          label="API Status"
          value={health ? (health.status === 'healthy' ? 'OK' : 'Degraded') : '—'}
          icon={<ServerIcon />}
          color={health?.status === 'healthy' ? 'blue' : 'red'}
          subtitle={health ? `DB: ${health.database?.status ?? 'unknown'}` : 'Checking...'}
          loading={loading && !health}
        />
      </section>


      {/* -----------------------------------------------------------------------
          ACTIVE ORDERS TABLE
          Shows all orders currently going through production.
      ----------------------------------------------------------------------- */}
      <section className="bg-white rounded-xl border border-slate-200 shadow-sm">

        {/* Section header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100">
          <div>
            <h2 className="text-base font-semibold text-slate-800">Active Orders</h2>
            <p className="text-sm text-slate-500 mt-0.5">
              Orders currently in production — sorted by urgency
            </p>
          </div>
          <Link
            href="/production"
            className="text-sm text-blue-600 hover:underline font-medium"
          >
            View full production →
          </Link>
        </div>

        {/* Loading state */}
        {loading && (
          <div className="py-16">
            <LoadingSpinner size="lg" label="Loading production data..." />
          </div>
        )}

        {/* Empty state */}
        {!loading && activeOrders.length === 0 && (
          <div className="py-12 text-center">
            <p className="text-slate-500 text-sm">No active orders in production.</p>
            <Link
              href="/orders"
              className="mt-3 inline-block text-sm text-blue-600 hover:underline"
            >
              View all orders →
            </Link>
          </div>
        )}

        {/* Orders table */}
        {!loading && activeOrders.length > 0 && (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-xs font-medium text-slate-500 uppercase tracking-wide border-b border-slate-100">
                  <th className="px-6 py-3">Order</th>
                  <th className="px-4 py-3">Client</th>
                  <th className="px-4 py-3">Current Stage</th>
                  <th className="px-4 py-3">Priority</th>
                  <th className="px-4 py-3">Deadline</th>
                  <th className="px-4 py-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-50">
                {activeOrders.map((order) => (
                  <tr
                    key={order.orderId}
                    className="hover:bg-slate-50 transition-colors"
                  >
                    {/* Order number — click to open detail */}
                    <td className="px-6 py-3">
                      <Link
                        href={`/orders/${order.orderId}`}
                        className="font-mono text-blue-600 hover:underline font-medium"
                      >
                        {order.orderNumber}
                      </Link>
                    </td>

                    {/* Client name */}
                    <td className="px-4 py-3 text-slate-700">
                      {order.client?.companyName ?? '—'}
                    </td>

                    {/* Current production stage */}
                    <td className="px-4 py-3">
                      {order.currentStage ? (
                        <span className="text-slate-700">
                          {order.currentStage.stage?.name}
                          <span className="text-slate-400 ml-1 text-xs">
                            (step {order.currentStage.stage?.sequenceOrder})
                          </span>
                        </span>
                      ) : (
                        <span className="text-slate-400 text-xs">Not started</span>
                      )}
                    </td>

                    {/* Priority badge */}
                    <td className="px-4 py-3">
                      <StatusBadge type="priority" value={order.priority} />
                    </td>

                    {/* Deadline with color coding */}
                    <td className="px-4 py-3">
                      <span className={`font-medium ${deadlineColor(order.deadlineStatus)}`}>
                        {formatDate(order.estimatedDeliveryDate)}
                      </span>
                      {order.deadlineStatus === 'overdue' && (
                        <span className="ml-1.5 text-xs text-red-500">
                          ({Math.abs(order.daysUntilDeadline)}d late)
                        </span>
                      )}
                      {order.deadlineStatus === 'due_soon' && (
                        <span className="ml-1.5 text-xs text-amber-500">today</span>
                      )}
                    </td>

                    {/* Order status badge */}
                    <td className="px-4 py-3">
                      <StatusBadge type="status" value={order.status} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {/* Footer link */}
        {!loading && activeOrders.length > 0 && (
          <div className="px-6 py-3 border-t border-slate-100 text-right">
            <Link href="/orders" className="text-sm text-slate-500 hover:text-blue-600 transition-colors">
              View all orders →
            </Link>
          </div>
        )}
      </section>


      {/* -----------------------------------------------------------------------
          SYSTEM INFO ROW
          Quick health stats shown at the bottom of the dashboard.
      ----------------------------------------------------------------------- */}
      {health && (
        <section className="grid grid-cols-2 md:grid-cols-4 gap-4 mt-6">
          {[
            { label: 'DB Latency',   value: health.database?.latencyMs != null ? `${health.database.latencyMs}ms` : '—' },
            { label: 'Uptime',       value: health.uptimeSeconds != null ? `${Math.floor(health.uptimeSeconds / 60)}m` : '—' },
            { label: 'Memory Used',  value: health.memory?.heapUsedMB != null ? `${health.memory.heapUsedMB} MB` : '—' },
            { label: 'Cache Keys',   value: health.cache?.activeKeys ?? '—' }
          ].map(({ label, value }) => (
            <div key={label} className="bg-white rounded-lg border border-slate-200 px-4 py-3">
              <p className="text-xs text-slate-500">{label}</p>
              <p className="text-sm font-semibold text-slate-800 mt-0.5">{value}</p>
            </div>
          ))}
        </section>
      )}

      {/* -----------------------------------------------------------------------
          ML MODEL PANEL
      ----------------------------------------------------------------------- */}
      <section className="mt-6 bg-gradient-to-r from-blue-50 to-indigo-50 border border-blue-100 rounded-xl p-5">
        <div className="flex items-center gap-2 mb-4">
          <div className="w-7 h-7 bg-blue-600 rounded-lg flex items-center justify-center flex-shrink-0">
            <svg className="w-4 h-4 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M9.75 17L9 20l-1 1h8l-1-1-.75-3M3 13h18M5 17H3a2 2 0 01-2-2V5a2 2 0 012-2h14a2 2 0 012 2v10a2 2 0 01-2 2h-2" />
            </svg>
          </div>
          <div>
            <h3 className="text-sm font-bold text-slate-800">Módulo de Inteligencia Artificial</h3>
            <p className="text-xs text-slate-500">Predicción de tiempos de producción — Random Forest</p>
          </div>
          <span className={`ml-auto text-xs font-semibold px-2.5 py-1 rounded-full ${mlMetrics ? 'bg-green-100 text-green-700' : 'bg-red-100 text-red-600'}`}>
            {mlMetrics ? 'Activo' : 'Inactivo'}
          </span>
        </div>

        {mlMetrics ? (
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            {[
              { label: 'Algoritmo',        value: 'Random Forest' },
              { label: 'Precisión (R²)',   value: `${mlMetrics.r2_pct}%` },
              { label: 'Error promedio',   value: `${mlMetrics.mae}h` },
              { label: 'Muestras entren.', value: mlMetrics.train_size },
            ].map(({ label, value }) => (
              <div key={label} className="bg-white rounded-lg border border-blue-100 px-4 py-3">
                <p className="text-xs text-slate-500">{label}</p>
                <p className="text-sm font-bold text-blue-700 mt-0.5">{value}</p>
              </div>
            ))}
          </div>
        ) : (
          <p className="text-xs text-slate-500 bg-white rounded-lg border border-blue-100 px-4 py-3">
            Servicio ML no disponible. Ejecuta <code className="font-mono bg-slate-100 px-1 rounded">python ml-service/app.py</code> para activarlo.
          </p>
        )}
      </section>

    </AppLayout>
  );
}
