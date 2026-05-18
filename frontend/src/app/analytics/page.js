'use client';

// =============================================================================
// PAGE: Analytics ('/analytics')
// PURPOSE: Delayed orders report with KPIs and charts.
//
// DATA SOURCE:
//   GET /api/analytics/delays → {
//     totalDelayed, averageDaysOverdue,
//     byPriority: { urgent, high, normal, low },
//     orders: [{ orderId, orderNumber, priority, daysOverdue, client, currentStage, ... }]
//   }
//
// SECTIONS:
//   1. KPI row      — total delayed, avg days overdue, worst priority count
//   2. Bar chart    — delayed orders by priority (Recharts BarChart)
//   3. Orders table — sortable list of every delayed order with details
// =============================================================================

import { useEffect, useState } from 'react';
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid,
  Tooltip, ResponsiveContainer, Cell
} from 'recharts';
import AppLayout     from '@/components/layout/AppLayout';
import LoadingSpinner from '@/components/ui/LoadingSpinner';
import ErrorMessage   from '@/components/ui/ErrorMessage';
import { getDelayedOrders } from '@/services/api';


// ---------------------------------------------------------------------------
// CONSTANTS
// ---------------------------------------------------------------------------

const PRIORITY_CONFIG = {
  urgent: { label: 'Urgente',  color: '#ef4444', bg: 'bg-red-100',    text: 'text-red-700'    },
  high:   { label: 'Alta',     color: '#f97316', bg: 'bg-orange-100', text: 'text-orange-700' },
  normal: { label: 'Normal',   color: '#3b82f6', bg: 'bg-blue-100',   text: 'text-blue-700'   },
  low:    { label: 'Baja',     color: '#94a3b8', bg: 'bg-slate-100',  text: 'text-slate-600'  }
};

const STATUS_LABELS = {
  pending:     'Pendiente',
  in_progress: 'En Producción',
  on_hold:     'En Espera',
  delivered:   'Entregado',
  cancelled:   'Cancelado'
};


// ---------------------------------------------------------------------------
// HELPERS
// ---------------------------------------------------------------------------

function fmtDate(iso) {
  if (!iso) return '—';
  return new Date(iso).toLocaleDateString('es-PE', {
    day: '2-digit', month: 'short', year: 'numeric'
  });
}

function fmtCurrency(n) {
  if (n == null) return '—';
  return new Intl.NumberFormat('es-PE', {
    style: 'currency', currency: 'PEN', minimumFractionDigits: 0
  }).format(n);
}


// ---------------------------------------------------------------------------
// SUB-COMPONENTS
// ---------------------------------------------------------------------------

function KpiCard({ title, value, subtitle, colorClass = 'text-slate-800', bgClass = 'bg-white' }) {
  return (
    <div className={`rounded-xl border border-slate-200 p-5 ${bgClass} shadow-sm`}>
      <p className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-1">{title}</p>
      <p className={`text-4xl font-bold leading-none ${colorClass}`}>{value ?? '—'}</p>
      {subtitle && <p className="text-xs text-slate-400 mt-2">{subtitle}</p>}
    </div>
  );
}

function PriorityBadge({ priority }) {
  const cfg = PRIORITY_CONFIG[priority] || PRIORITY_CONFIG.normal;
  return (
    <span className={`inline-flex items-center px-2 py-0.5 rounded text-xs font-semibold ${cfg.bg} ${cfg.text}`}>
      {cfg.label}
    </span>
  );
}

// Custom tooltip for the bar chart
function ChartTooltip({ active, payload }) {
  if (!active || !payload?.length) return null;
  const { name, value, fill } = payload[0].payload;
  return (
    <div className="bg-white border border-slate-200 rounded-lg shadow-lg px-3 py-2 text-sm">
      <p className="font-semibold" style={{ color: fill }}>{name}</p>
      <p className="text-slate-700">{value} orden{value !== 1 ? 'es' : ''} retrasada{value !== 1 ? 's' : ''}</p>
    </div>
  );
}


// ---------------------------------------------------------------------------
// MAIN PAGE
// ---------------------------------------------------------------------------

export default function AnalyticsPage() {
  const [data,    setData]    = useState(null);   // { totalDelayed, averageDaysOverdue, byPriority, orders }
  const [loading, setLoading] = useState(true);
  const [error,   setError]   = useState(null);

  // Sort state for the orders table
  const [sortField, setSortField] = useState('daysOverdue');
  const [sortDir,   setSortDir]   = useState('desc');  // 'asc' | 'desc'

  // -------------------------------------------------------------------------
  // FETCH
  // -------------------------------------------------------------------------
  async function loadData() {
    setLoading(true);
    setError(null);
    try {
      const result = await getDelayedOrders();
      setData(result);
    } catch (err) {
      setError(err.message || 'Error al cargar analytics');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { loadData(); }, []);


  // -------------------------------------------------------------------------
  // DERIVED DATA — chart dataset
  // -------------------------------------------------------------------------
  const chartData = data
    ? Object.entries(PRIORITY_CONFIG).map(([key, cfg]) => ({
        key,
        name:  cfg.label,
        value: data.byPriority?.[key] ?? 0,
        fill:  cfg.color
      })).filter(d => d.value > 0)
    : [];


  // -------------------------------------------------------------------------
  // DERIVED DATA — sorted orders
  // -------------------------------------------------------------------------
  const sortedOrders = data?.orders
    ? [...data.orders].sort((a, b) => {
        let av, bv;
        switch (sortField) {
          case 'daysOverdue':
            av = a.daysOverdue;    bv = b.daysOverdue;    break;
          case 'priority':
            av = Object.keys(PRIORITY_CONFIG).indexOf(a.priority);
            bv = Object.keys(PRIORITY_CONFIG).indexOf(b.priority);
            break;
          case 'orderNumber':
            av = a.orderNumber;    bv = b.orderNumber;    break;
          case 'client':
            av = a.client?.companyName || '';
            bv = b.client?.companyName || '';
            break;
          default:
            av = 0; bv = 0;
        }
        if (av < bv) return sortDir === 'asc' ? -1 : 1;
        if (av > bv) return sortDir === 'asc' ?  1 : -1;
        return 0;
      })
    : [];


  // -------------------------------------------------------------------------
  // SORT TOGGLE
  // -------------------------------------------------------------------------
  function handleSort(field) {
    if (sortField === field) {
      setSortDir(d => d === 'asc' ? 'desc' : 'asc');
    } else {
      setSortField(field);
      setSortDir('desc');
    }
  }

  function SortIcon({ field }) {
    if (sortField !== field) return <span className="opacity-30 ml-1">↕</span>;
    return <span className="ml-1">{sortDir === 'asc' ? '↑' : '↓'}</span>;
  }


  // -------------------------------------------------------------------------
  // RENDER STATES
  // -------------------------------------------------------------------------
  if (loading) {
    return (
      <AppLayout>
        <div className="flex items-center justify-center h-64">
          <LoadingSpinner size="lg" message="Cargando reporte de demoras..." />
        </div>
      </AppLayout>
    );
  }

  if (error) {
    return (
      <AppLayout>
        <div className="p-6">
          <ErrorMessage title="Error al cargar analytics" message={error} onRetry={loadData} />
        </div>
      </AppLayout>
    );
  }


  // -------------------------------------------------------------------------
  // MAIN RENDER
  // -------------------------------------------------------------------------
  const urgentCount = data?.byPriority?.urgent ?? 0;
  const highCount   = data?.byPriority?.high   ?? 0;

  return (
    <AppLayout>
      <div className="p-6 space-y-6 max-w-7xl mx-auto">

        {/* Page header */}
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold text-slate-800">Analytics — Órdenes Retrasadas</h1>
            <p className="text-sm text-slate-500 mt-0.5">
              Órdenes con fecha de entrega vencida que aún no han sido entregadas ni canceladas.
            </p>
          </div>
          <button
            onClick={loadData}
            className="flex items-center gap-2 px-3 py-2 text-sm font-medium rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50 transition-colors"
          >
            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round"
                d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
            </svg>
            Actualizar
          </button>
        </div>


        {/* === KPI ROW === */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <KpiCard
            title="Total retrasadas"
            value={data?.totalDelayed ?? 0}
            subtitle="órdenes con entrega vencida"
            colorClass={data?.totalDelayed > 0 ? 'text-red-600' : 'text-green-600'}
          />
          <KpiCard
            title="Días promedio de retraso"
            value={data?.averageDaysOverdue != null ? `${data.averageDaysOverdue}d` : '0d'}
            subtitle="promedio sobre órdenes retrasadas"
            colorClass="text-amber-600"
          />
          <KpiCard
            title="Urgentes"
            value={urgentCount}
            subtitle="prioridad urgente retrasadas"
            colorClass={urgentCount > 0 ? 'text-red-600' : 'text-slate-400'}
            bgClass={urgentCount > 0 ? 'bg-red-50' : 'bg-white'}
          />
          <KpiCard
            title="Alta prioridad"
            value={highCount}
            subtitle="prioridad alta retrasadas"
            colorClass={highCount > 0 ? 'text-orange-600' : 'text-slate-400'}
            bgClass={highCount > 0 ? 'bg-orange-50' : 'bg-white'}
          />
        </div>


        {/* === CHART + BREAKDOWN === */}
        {data?.totalDelayed > 0 && (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">

            {/* Bar chart */}
            <div className="md:col-span-2 bg-white border border-slate-200 rounded-xl p-5 shadow-sm">
              <h2 className="text-sm font-semibold text-slate-700 mb-4">Retrasos por prioridad</h2>
              <ResponsiveContainer width="100%" height={220}>
                <BarChart data={chartData} barCategoryGap="30%" barGap={0}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" vertical={false} />
                  <XAxis
                    dataKey="name"
                    tick={{ fontSize: 12, fill: '#64748b' }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <YAxis
                    allowDecimals={false}
                    tick={{ fontSize: 12, fill: '#64748b' }}
                    axisLine={false}
                    tickLine={false}
                    width={24}
                  />
                  <Tooltip content={<ChartTooltip />} cursor={{ fill: '#f8fafc' }} />
                  <Bar dataKey="value" radius={[6, 6, 0, 0]}>
                    {chartData.map((entry) => (
                      <Cell key={entry.key} fill={entry.fill} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>

            {/* Priority breakdown list */}
            <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-sm">
              <h2 className="text-sm font-semibold text-slate-700 mb-4">Desglose</h2>
              <div className="space-y-3">
                {Object.entries(PRIORITY_CONFIG).map(([key, cfg]) => {
                  const count = data.byPriority?.[key] ?? 0;
                  const pct   = data.totalDelayed > 0
                    ? Math.round((count / data.totalDelayed) * 100)
                    : 0;
                  return (
                    <div key={key}>
                      <div className="flex items-center justify-between text-sm mb-1">
                        <span className={`font-medium ${cfg.text}`}>{cfg.label}</span>
                        <span className="text-slate-500 font-semibold">{count}</span>
                      </div>
                      <div className="h-2 rounded-full bg-slate-100 overflow-hidden">
                        <div
                          className="h-full rounded-full transition-all duration-500"
                          style={{ width: `${pct}%`, backgroundColor: cfg.color }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
              <p className="text-xs text-slate-400 mt-4 border-t border-slate-100 pt-3">
                {data.totalDelayed} orden{data.totalDelayed !== 1 ? 'es' : ''} en total
              </p>
            </div>
          </div>
        )}


        {/* === ORDERS TABLE === */}
        <div className="bg-white border border-slate-200 rounded-xl shadow-sm overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
            <h2 className="text-sm font-semibold text-slate-700">
              Detalle de órdenes retrasadas
            </h2>
            <span className="text-xs text-slate-400">{sortedOrders.length} orden{sortedOrders.length !== 1 ? 'es' : ''}</span>
          </div>

          {sortedOrders.length === 0 ? (
            <div className="py-16 text-center">
              <div className="text-4xl mb-3">🎉</div>
              <p className="text-slate-600 font-medium">Sin retrasos</p>
              <p className="text-slate-400 text-sm mt-1">Todas las órdenes están dentro del plazo.</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="bg-slate-50 text-xs font-semibold uppercase tracking-wider text-slate-500">
                    <th
                      className="px-4 py-3 text-left cursor-pointer hover:text-slate-700 select-none"
                      onClick={() => handleSort('orderNumber')}
                    >
                      Orden <SortIcon field="orderNumber" />
                    </th>
                    <th
                      className="px-4 py-3 text-left cursor-pointer hover:text-slate-700 select-none"
                      onClick={() => handleSort('client')}
                    >
                      Cliente <SortIcon field="client" />
                    </th>
                    <th
                      className="px-4 py-3 text-left cursor-pointer hover:text-slate-700 select-none"
                      onClick={() => handleSort('priority')}
                    >
                      Prioridad <SortIcon field="priority" />
                    </th>
                    <th className="px-4 py-3 text-left">Estado</th>
                    <th className="px-4 py-3 text-left">Etapa actual</th>
                    <th className="px-4 py-3 text-left">F. Entrega</th>
                    <th
                      className="px-4 py-3 text-right cursor-pointer hover:text-slate-700 select-none"
                      onClick={() => handleSort('daysOverdue')}
                    >
                      Días retraso <SortIcon field="daysOverdue" />
                    </th>
                    <th className="px-4 py-3 text-right">Total</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {sortedOrders.map((order) => {
                    const isUrgent = order.priority === 'urgent';
                    const isHigh   = order.priority === 'high';
                    return (
                      <tr
                        key={order.orderId}
                        className={`hover:bg-slate-50 transition-colors ${
                          isUrgent ? 'bg-red-50/40' : isHigh ? 'bg-orange-50/30' : ''
                        }`}
                      >
                        {/* Order number */}
                        <td className="px-4 py-3 font-mono font-medium text-slate-800">
                          <a
                            href={`/orders/${order.orderId}`}
                            className="hover:text-blue-600 hover:underline"
                          >
                            {order.orderNumber}
                          </a>
                        </td>

                        {/* Client */}
                        <td className="px-4 py-3">
                          <p className="font-medium text-slate-700 leading-tight">
                            {order.client?.companyName || '—'}
                          </p>
                          {order.client?.contactName && (
                            <p className="text-xs text-slate-400">{order.client.contactName}</p>
                          )}
                        </td>

                        {/* Priority */}
                        <td className="px-4 py-3">
                          <PriorityBadge priority={order.priority} />
                        </td>

                        {/* Status */}
                        <td className="px-4 py-3 text-slate-500">
                          {STATUS_LABELS[order.status] || order.status}
                        </td>

                        {/* Current stage */}
                        <td className="px-4 py-3">
                          {order.currentStage ? (
                            <div>
                              <p className="text-slate-700">{order.currentStage.stage?.name || '—'}</p>
                              {order.currentStage.hoursStuck != null && (
                                <p className="text-xs text-slate-400">
                                  {order.currentStage.hoursStuck}h en esta etapa
                                </p>
                              )}
                            </div>
                          ) : (
                            <span className="text-slate-400">—</span>
                          )}
                        </td>

                        {/* Delivery date */}
                        <td className="px-4 py-3 text-slate-500 whitespace-nowrap">
                          {fmtDate(order.estimatedDeliveryDate)}
                        </td>

                        {/* Days overdue */}
                        <td className="px-4 py-3 text-right">
                          <span className={`font-bold ${
                            order.daysOverdue >= 7 ? 'text-red-600' :
                            order.daysOverdue >= 3 ? 'text-orange-500' :
                            'text-amber-500'
                          }`}>
                            +{order.daysOverdue}d
                          </span>
                        </td>

                        {/* Total amount */}
                        <td className="px-4 py-3 text-right font-medium text-slate-600 whitespace-nowrap">
                          {fmtCurrency(order.totalAmount)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>

      </div>
    </AppLayout>
  );
}
