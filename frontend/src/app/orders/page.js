'use client';

// =============================================================================
// PAGE: Orders List ('/orders')
// PURPOSE: Paginated, filterable table of all orders.
//
// FEATURES:
//   - Filter by status (dropdown)
//   - Filter by priority (dropdown)
//   - Pagination (previous / next / page numbers)
//   - Click on any row → opens the order detail page
//   - URL reflects the current filters (via useSearchParams + useRouter)
//
// WHY SYNC FILTERS WITH THE URL?
//   If a user filters by status=in_production and shares the URL,
//   the other person opens the same filtered view — no re-configuration needed.
//   Also, the browser back button restores the previous filter state.
//
// PAGINATION SHAPE FROM BACKEND:
//   { total, page, limit, pages, hasNext, hasPrev }
// =============================================================================

import { useEffect, useState, useCallback } from 'react';
import { useRouter, useSearchParams }        from 'next/navigation';
import Link                                  from 'next/link';
import AppLayout                             from '@/components/layout/AppLayout';
import StatusBadge                           from '@/components/ui/StatusBadge';
import LoadingSpinner                        from '@/components/ui/LoadingSpinner';
import ErrorMessage                          from '@/components/ui/ErrorMessage';
import { getOrders }                         from '@/services/api';

// ---------------------------------------------------------------------------
// FILTER OPTION LISTS
// ---------------------------------------------------------------------------
const STATUS_OPTIONS = [
  { value: '',             label: 'All statuses' },
  { value: 'pending',      label: 'Pending' },
  { value: 'confirmed',    label: 'Confirmed' },
  { value: 'in_production',label: 'In Production' },
  { value: 'quality_check',label: 'Quality Check' },
  { value: 'ready',        label: 'Ready' },
  { value: 'delivered',    label: 'Delivered' },
  { value: 'cancelled',    label: 'Cancelled' }
];

const PRIORITY_OPTIONS = [
  { value: '',       label: 'All priorities' },
  { value: 'urgent', label: 'Urgent' },
  { value: 'high',   label: 'High' },
  { value: 'normal', label: 'Normal' },
  { value: 'low',    label: 'Low' }
];

const PAGE_SIZE = 15;  // Orders per page


// ---------------------------------------------------------------------------
// HELPER: Format currency in Peruvian Soles (PEN)
// ---------------------------------------------------------------------------
function formatCurrency(amount) {
  if (amount == null) return '—';
  return `S/ ${parseFloat(amount).toLocaleString('es-PE', { minimumFractionDigits: 2 })}`;
}

// Format date to short readable format: "15 Apr 2026"
function formatDate(dateStr) {
  if (!dateStr) return '—';
  return new Date(dateStr).toLocaleDateString('en-GB', {
    day: 'numeric', month: 'short', year: 'numeric'
  });
}


// ---------------------------------------------------------------------------
// PAGE COMPONENT
// ---------------------------------------------------------------------------
export default function OrdersPage() {
  const router       = useRouter();
  const searchParams = useSearchParams();

  // Read initial filter values from URL (so refreshing keeps the same filters)
  const [status,   setStatus]   = useState(searchParams.get('status')   || '');
  const [priority, setPriority] = useState(searchParams.get('priority') || '');
  const [page,     setPage]     = useState(parseInt(searchParams.get('page') || '1', 10));

  // Data state
  const [orders,     setOrders]     = useState([]);
  const [pagination, setPagination] = useState(null);
  const [loading,    setLoading]    = useState(true);
  const [error,      setError]      = useState(null);

  // ---------------------------------------------------------------------------
  // FETCH — called whenever filters or page change
  // ---------------------------------------------------------------------------
  const fetchOrders = useCallback(async () => {
    setLoading(true);
    setError(null);

    try {
      const result = await getOrders({
        status:   status   || undefined,
        priority: priority || undefined,
        page,
        limit: PAGE_SIZE
      });

      setOrders(result.orders);
      setPagination(result.pagination);
    } catch (err) {
      setError(err.message || 'Failed to load orders');
    } finally {
      setLoading(false);
    }
  }, [status, priority, page]);

  // Run fetch whenever filters/page change
  useEffect(() => {
    fetchOrders();
  }, [fetchOrders]);

  // Sync URL with current filter state (so the URL stays bookmarkable)
  useEffect(() => {
    const params = new URLSearchParams();
    if (status)   params.set('status', status);
    if (priority) params.set('priority', priority);
    if (page > 1) params.set('page', String(page));

    // Replace URL without adding a browser history entry for every keystroke
    router.replace(`/orders${params.toString() ? `?${params}` : ''}`, { scroll: false });
  }, [status, priority, page, router]);


  // ---------------------------------------------------------------------------
  // HANDLERS
  // ---------------------------------------------------------------------------
  function handleStatusChange(e) {
    setStatus(e.target.value);
    setPage(1);  // Reset to page 1 when filter changes
  }

  function handlePriorityChange(e) {
    setPriority(e.target.value);
    setPage(1);
  }

  function handlePageChange(newPage) {
    setPage(newPage);
    // Scroll to top of table
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }


  // ===========================================================================
  // RENDER
  // ===========================================================================
  return (
    <AppLayout title="Orders">

      {/* -----------------------------------------------------------------------
          PAGE HEADER
      ----------------------------------------------------------------------- */}
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-xl font-bold text-slate-800">Pedidos</h1>
        <Link
          href="/orders/new"
          className="flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-semibold bg-blue-600 text-white hover:bg-blue-700 transition-colors"
        >
          <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M12 4v16m8-8H4" />
          </svg>
          Nuevo Pedido
        </Link>
      </div>

      {/* -----------------------------------------------------------------------
          FILTER BAR
      ----------------------------------------------------------------------- */}
      <div className="flex flex-wrap items-center gap-3 mb-6">

        {/* Status filter */}
        <div className="flex flex-col gap-1">
          <label className="text-xs font-medium text-slate-500 uppercase tracking-wide">
            Status
          </label>
          <select
            value={status}
            onChange={handleStatusChange}
            className="
              px-3 py-2 pr-8 rounded-lg border border-slate-200
              text-sm text-slate-700 bg-white
              focus:outline-none focus:ring-2 focus:ring-blue-500
              appearance-none cursor-pointer
            "
          >
            {STATUS_OPTIONS.map(opt => (
              <option key={opt.value} value={opt.value}>{opt.label}</option>
            ))}
          </select>
        </div>

        {/* Priority filter */}
        <div className="flex flex-col gap-1">
          <label className="text-xs font-medium text-slate-500 uppercase tracking-wide">
            Priority
          </label>
          <select
            value={priority}
            onChange={handlePriorityChange}
            className="
              px-3 py-2 pr-8 rounded-lg border border-slate-200
              text-sm text-slate-700 bg-white
              focus:outline-none focus:ring-2 focus:ring-blue-500
              appearance-none cursor-pointer
            "
          >
            {PRIORITY_OPTIONS.map(opt => (
              <option key={opt.value} value={opt.value}>{opt.label}</option>
            ))}
          </select>
        </div>

        {/* Active filter tags + clear button */}
        {(status || priority) && (
          <div className="flex items-end pb-0.5">
            <button
              onClick={() => { setStatus(''); setPriority(''); setPage(1); }}
              className="text-xs text-slate-400 hover:text-red-500 transition-colors mt-5"
            >
              Clear filters
            </button>
          </div>
        )}

        {/* Result count — pushed to the right */}
        <div className="ml-auto mt-5">
          {pagination && (
            <span className="text-sm text-slate-500">
              {pagination.total} order{pagination.total !== 1 ? 's' : ''}
            </span>
          )}
        </div>
      </div>


      {/* -----------------------------------------------------------------------
          ORDERS TABLE
      ----------------------------------------------------------------------- */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-sm">

        {/* Loading overlay */}
        {loading && (
          <div className="py-20">
            <LoadingSpinner size="lg" label="Loading orders..." />
          </div>
        )}

        {/* Error state */}
        {!loading && error && (
          <ErrorMessage message={error} onRetry={fetchOrders} />
        )}

        {/* Empty state */}
        {!loading && !error && orders.length === 0 && (
          <div className="py-16 text-center">
            <div className="w-12 h-12 mx-auto mb-4 rounded-full bg-slate-100 flex items-center justify-center">
              <svg className="w-6 h-6 text-slate-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
                  d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2" />
              </svg>
            </div>
            <p className="text-slate-500 text-sm font-medium">No orders found</p>
            {(status || priority) && (
              <p className="text-slate-400 text-xs mt-1">
                Try removing the active filters
              </p>
            )}
          </div>
        )}

        {/* Table */}
        {!loading && !error && orders.length > 0 && (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-xs font-medium text-slate-500 uppercase tracking-wide bg-slate-50 border-b border-slate-100">
                  <th className="px-6 py-3">Order #</th>
                  <th className="px-4 py-3">Client</th>
                  <th className="px-4 py-3">Print Type</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Priority</th>
                  <th className="px-4 py-3">Total</th>
                  <th className="px-4 py-3">Est. Delivery</th>
                  <th className="px-4 py-3"></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-50">
                {orders.map((order) => (
                  <tr
                    key={order.id}
                    className="hover:bg-slate-50 transition-colors group"
                  >
                    {/* Order number */}
                    <td className="px-6 py-3.5">
                      <span className="font-mono text-slate-800 font-medium text-xs">
                        {order.orderNumber}
                      </span>
                    </td>

                    {/* Client */}
                    <td className="px-4 py-3.5 text-slate-700">
                      <div className="font-medium">{order.client?.companyName ?? '—'}</div>
                      <div className="text-xs text-slate-400">{order.client?.contactName}</div>
                    </td>

                    {/* Print type */}
                    <td className="px-4 py-3.5 text-slate-600 capitalize">
                      {order.printType}
                    </td>

                    {/* Status badge + current production stage */}
                    <td className="px-4 py-3.5">
                      <StatusBadge type="status" value={order.status} />
                      {order.currentTracking?.stage?.name && (
                        <div className="text-xs text-slate-400 mt-1">
                          {order.currentTracking.stage.name}
                        </div>
                      )}
                    </td>

                    {/* Priority badge */}
                    <td className="px-4 py-3.5">
                      <StatusBadge type="priority" value={order.priority} />
                    </td>

                    {/* Total amount */}
                    <td className="px-4 py-3.5 text-slate-700 font-medium">
                      {formatCurrency(order.totalAmount)}
                    </td>

                    {/* Estimated delivery date */}
                    <td className="px-4 py-3.5 text-slate-600 text-xs">
                      {formatDate(order.estimatedDeliveryDate)}
                    </td>

                    {/* Action button — visible on row hover */}
                    <td className="px-4 py-3.5 text-right">
                      <Link
                        href={`/orders/${order.id}`}
                        className="
                          text-xs text-blue-600 font-medium
                          opacity-0 group-hover:opacity-100
                          transition-opacity hover:underline
                        "
                      >
                        View →
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}


        {/* -----------------------------------------------------------------------
            PAGINATION
        ----------------------------------------------------------------------- */}
        {pagination && pagination.pages > 1 && (
          <div className="flex items-center justify-between px-6 py-3 border-t border-slate-100">

            {/* Page info */}
            <p className="text-xs text-slate-500">
              Page {pagination.page} of {pagination.pages}
              {' '}·{' '}
              {pagination.total} total
            </p>

            {/* Page buttons */}
            <div className="flex items-center gap-1">

              {/* Previous */}
              <button
                onClick={() => handlePageChange(page - 1)}
                disabled={!pagination.hasPrev}
                className="
                  px-3 py-1.5 text-xs rounded-md border border-slate-200
                  text-slate-600 hover:bg-slate-50 transition-colors
                  disabled:opacity-40 disabled:cursor-not-allowed
                "
              >
                ← Prev
              </button>

              {/* Page numbers — show up to 5 around the current page */}
              {Array.from({ length: pagination.pages }, (_, i) => i + 1)
                .filter(p => p === 1 || p === pagination.pages || Math.abs(p - page) <= 2)
                .map((p, idx, arr) => {
                  // Show "..." between non-consecutive page numbers
                  const showEllipsisBefore = idx > 0 && arr[idx - 1] !== p - 1;
                  return (
                    <span key={p} className="flex items-center gap-1">
                      {showEllipsisBefore && (
                        <span className="text-xs text-slate-400 px-1">…</span>
                      )}
                      <button
                        onClick={() => handlePageChange(p)}
                        className={`
                          w-8 h-8 text-xs rounded-md transition-colors
                          ${p === page
                            ? 'bg-blue-600 text-white font-medium'
                            : 'text-slate-600 hover:bg-slate-100'
                          }
                        `}
                      >
                        {p}
                      </button>
                    </span>
                  );
                })
              }

              {/* Next */}
              <button
                onClick={() => handlePageChange(page + 1)}
                disabled={!pagination.hasNext}
                className="
                  px-3 py-1.5 text-xs rounded-md border border-slate-200
                  text-slate-600 hover:bg-slate-50 transition-colors
                  disabled:opacity-40 disabled:cursor-not-allowed
                "
              >
                Next →
              </button>
            </div>
          </div>
        )}
      </div>

    </AppLayout>
  );
}
