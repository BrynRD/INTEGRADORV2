'use client';

// =============================================================================
// PAGE: Order Detail ('/orders/[id]')
// PURPOSE: Full detail view for one order — info, items, timeline, and actions.
//
// DATA FETCHED (in parallel):
//   - GET /api/orders/:id          → order info, client, items, tracking history
//   - GET /api/orders/:id/tracking → enriched timeline with durations
//   - GET /api/production/stages   → all stages (to show pending stages + next ID)
//
// ADVANCE STAGE FLOW:
//   1. User clicks "Move to next stage"
//   2. Frontend looks up the next stage's ID from the stages list
//   3. Calls POST /api/tracking with { orderId, stageId }
//   4. Backend enforces all business rules (sequence, order status, etc.)
//   5. On success: refetch data to show the updated timeline
//   6. On failure: show the backend's error message (e.g. "cannot skip stages")
//
// BUTTON DISABLED WHEN:
//   - Order is 'delivered' or 'cancelled' (closed)
//   - User is not logged in (no JWT token)
//   - A request is in progress
//   - There is no next stage (final stage already reached)
// =============================================================================

import { useEffect, useState, useCallback } from 'react';
import { useParams, useRouter }              from 'next/navigation';
import Link                                  from 'next/link';
import AppLayout                             from '@/components/layout/AppLayout';
import StatusBadge                           from '@/components/ui/StatusBadge';
import LoadingSpinner                        from '@/components/ui/LoadingSpinner';
import ErrorMessage                          from '@/components/ui/ErrorMessage';
import TrackingTimeline                      from '@/components/orders/TrackingTimeline';
import {
  getOrderById,
  getOrderTracking,
  getProductionStages,
  advanceToStage,
  getToken
} from '@/services/api';


// ---------------------------------------------------------------------------
// HELPERS
// ---------------------------------------------------------------------------
function formatDate(dateStr) {
  if (!dateStr) return '—';
  return new Date(dateStr).toLocaleDateString('en-GB', {
    day: 'numeric', month: 'long', year: 'numeric'
  });
}

function formatCurrency(amount) {
  if (amount == null) return '—';
  return `S/ ${parseFloat(amount).toLocaleString('es-PE', { minimumFractionDigits: 2 })}`;
}

// Orders in these states cannot advance further
const CLOSED_STATUSES = ['delivered', 'cancelled'];


// ---------------------------------------------------------------------------
// SUB-COMPONENT: Info row for the detail panel
// ---------------------------------------------------------------------------
function InfoRow({ label, value, mono = false }) {
  return (
    <div className="flex justify-between py-2.5 border-b border-slate-50 last:border-0">
      <span className="text-sm text-slate-500">{label}</span>
      <span className={`text-sm font-medium text-slate-800 text-right ${mono ? 'font-mono' : ''}`}>
        {value ?? '—'}
      </span>
    </div>
  );
}


// ---------------------------------------------------------------------------
// SUB-COMPONENT: Section card wrapper
// ---------------------------------------------------------------------------
function Card({ title, children, action = null }) {
  return (
    <div className="bg-white rounded-xl border border-slate-200 shadow-sm">
      <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100">
        <h2 className="text-sm font-semibold text-slate-700 uppercase tracking-wide">
          {title}
        </h2>
        {action}
      </div>
      <div className="px-6 py-4">
        {children}
      </div>
    </div>
  );
}


// ---------------------------------------------------------------------------
// MAIN PAGE
// ---------------------------------------------------------------------------
export default function OrderDetailPage() {
  const { id }  = useParams();      // Next.js gives us the [id] segment here
  const router  = useRouter();
  const orderId = parseInt(id, 10);

  // --- Data state ---
  const [order,    setOrder]    = useState(null);
  const [tracking, setTracking] = useState(null);  // enriched timeline
  const [stages,   setStages]   = useState([]);     // all production stages
  const [loading,  setLoading]  = useState(true);
  const [error,    setError]    = useState(null);

  // --- Advance-stage action state ---
  const [advancing,      setAdvancing]      = useState(false);
  const [advanceError,   setAdvanceError]   = useState(null);
  const [advanceSuccess, setAdvanceSuccess] = useState(null);


  // -------------------------------------------------------------------------
  // FETCH: load all data in parallel
  // -------------------------------------------------------------------------
  const fetchAll = useCallback(async () => {
    setLoading(true);
    setError(null);

    const [orderRes, trackingRes, stagesRes] = await Promise.allSettled([
      getOrderById(orderId),
      getOrderTracking(orderId),
      getProductionStages()
    ]);

    if (orderRes.status === 'rejected') {
      // If the order itself fails to load, show a full-page error
      setError(orderRes.reason?.message || 'Failed to load order');
      setLoading(false);
      return;
    }

    setOrder(orderRes.value);
    setTracking(trackingRes.status === 'fulfilled' ? trackingRes.value : null);
    setStages(stagesRes.status === 'fulfilled' ? stagesRes.value : []);
    setLoading(false);
  }, [orderId]);

  useEffect(() => {
    fetchAll();
  }, [fetchAll]);


  // -------------------------------------------------------------------------
  // ADVANCE TO NEXT STAGE
  //
  // Logic:
  //   1. Find the current in_progress tracking record from the order data
  //   2. Get its stage's sequenceOrder
  //   3. Find the next stage (sequenceOrder + 1) from the stages list
  //   4. Call POST /api/tracking with that stageId
  //
  // For a brand-new order with no tracking history, current sequenceOrder = 0
  // so next = stage with sequenceOrder = 1 (the first stage).
  // -------------------------------------------------------------------------
  async function handleAdvanceStage() {
    setAdvancing(true);
    setAdvanceError(null);
    setAdvanceSuccess(null);

    try {
      // Find the current in_progress stage (if any) from the embedded tracking
      const currentTracking = order?.tracking?.find(t => t.status === 'in_progress');
      const currentSeq      = currentTracking?.stage?.sequenceOrder ?? 0;

      // Look up the next stage from the full stages list
      const nextStage = stages.find(s => s.sequenceOrder === currentSeq + 1);

      if (!nextStage) {
        setAdvanceError('No next stage found. This order may have already completed all stages.');
        setAdvancing(false);
        return;
      }

      // Call the backend
      const result = await advanceToStage({
        orderId: orderId,
        stageId: nextStage.id
      });

      setAdvanceSuccess(`Order advanced to "${result?.stage?.name || nextStage.name}" successfully.`);

      // Refetch data to show the updated timeline without a full page reload
      await fetchAll();

    } catch (err) {
      // The backend error message is shown directly — it's already user-friendly
      // e.g. "Stage sequence violation: cannot skip stages."
      setAdvanceError(err.message || 'Failed to advance the order stage.');
    } finally {
      setAdvancing(false);
    }
  }


  // -------------------------------------------------------------------------
  // DERIVE: what is the next stage for this order?
  // Used to show the button label and enable/disable logic.
  // -------------------------------------------------------------------------
  const currentTracking = order?.tracking?.find(t => t.status === 'in_progress');
  const currentSeq      = currentTracking?.stage?.sequenceOrder ?? 0;
  const nextStage       = stages.find(s => s.sequenceOrder === currentSeq + 1);
  const isClosed        = CLOSED_STATUSES.includes(order?.status);
  const isLoggedIn      = !!getToken();
  const canAdvance      = !isClosed && !!nextStage && isLoggedIn;


  // ===========================================================================
  // RENDER: loading state
  // ===========================================================================
  if (loading) {
    return (
      <AppLayout title="Order Detail">
        <div className="flex items-center justify-center min-h-[60vh]">
          <LoadingSpinner size="lg" label="Loading order..." />
        </div>
      </AppLayout>
    );
  }

  // ===========================================================================
  // RENDER: error state (order not found, network error, etc.)
  // ===========================================================================
  if (error) {
    return (
      <AppLayout title="Order Detail">
        <ErrorMessage message={error} onRetry={fetchAll} />
      </AppLayout>
    );
  }


  // ===========================================================================
  // RENDER: full order detail
  // ===========================================================================
  return (
    <AppLayout title={order?.orderNumber ?? 'Order Detail'}>

      {/* -----------------------------------------------------------------------
          BREADCRUMB
      ----------------------------------------------------------------------- */}
      <nav className="flex items-center gap-2 text-sm text-slate-500 mb-6">
        <Link href="/orders" className="hover:text-blue-600 transition-colors">
          Orders
        </Link>
        <span className="text-slate-300">/</span>
        <span className="text-slate-700 font-mono font-medium">
          {order?.orderNumber}
        </span>
      </nav>


      {/* -----------------------------------------------------------------------
          PAGE HEADER — order number, status, action button
      ----------------------------------------------------------------------- */}
      <div className="flex items-start justify-between mb-6 flex-wrap gap-4">
        <div className="flex items-center gap-3 flex-wrap">
          <h1 className="text-2xl font-bold text-slate-800 font-mono">
            {order?.orderNumber}
          </h1>
          <StatusBadge type="status"   value={order?.status} />
          <StatusBadge type="priority" value={order?.priority} />
        </div>

        {/* ADVANCE STAGE BUTTON */}
        <div className="flex flex-col items-end gap-2">
          <button
            onClick={handleAdvanceStage}
            disabled={!canAdvance || advancing}
            title={
              !isLoggedIn ? 'Log in to advance stages' :
              isClosed    ? 'This order is already closed' :
              !nextStage  ? 'No more stages available' :
              undefined
            }
            className={`
              flex items-center gap-2
              px-5 py-2.5 rounded-lg text-sm font-medium
              transition-all
              ${canAdvance && !advancing
                ? 'bg-blue-600 hover:bg-blue-700 text-white shadow-sm'
                : 'bg-slate-100 text-slate-400 cursor-not-allowed'
              }
            `}
          >
            {advancing ? (
              <>
                {/* Inline spinner while the request is in flight */}
                <svg className="w-4 h-4 animate-spin" fill="none" viewBox="0 0 24 24">
                  <circle className="opacity-25" cx="12" cy="12" r="10"
                    stroke="currentColor" strokeWidth="4" />
                  <path className="opacity-75" fill="currentColor"
                    d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
                </svg>
                Advancing...
              </>
            ) : (
              <>
                {/* Arrow icon */}
                <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                  <path strokeLinecap="round" strokeLinejoin="round"
                    d="M13 7l5 5m0 0l-5 5m5-5H6" />
                </svg>
                {nextStage
                  ? `Move to ${nextStage.name}`
                  : isClosed
                    ? 'Order closed'
                    : 'No next stage'
                }
              </>
            )}
          </button>

          {/* Login hint if not authenticated */}
          {!isLoggedIn && !isClosed && (
            <p className="text-xs text-slate-400">
              <Link href="/login" className="text-blue-600 hover:underline">
                Log in
              </Link>
              {' '}to advance stages
            </p>
          )}
        </div>
      </div>

      {/* Advance stage feedback messages */}
      {advanceSuccess && (
        <div className="mb-4 p-3 rounded-lg bg-green-50 border border-green-200 flex items-start gap-2">
          <svg className="w-4 h-4 text-green-600 flex-shrink-0 mt-0.5" fill="currentColor" viewBox="0 0 20 20">
            <path fillRule="evenodd" clipRule="evenodd"
              d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" />
          </svg>
          <p className="text-sm text-green-700">{advanceSuccess}</p>
        </div>
      )}
      {advanceError && (
        <div className="mb-4 p-3 rounded-lg bg-red-50 border border-red-200 flex items-start gap-2">
          <svg className="w-4 h-4 text-red-600 flex-shrink-0 mt-0.5" fill="currentColor" viewBox="0 0 20 20">
            <path fillRule="evenodd" clipRule="evenodd"
              d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.707 7.293a1 1 0 00-1.414 1.414L8.586 10l-1.293 1.293a1 1 0 101.414 1.414L10 11.414l1.293 1.293a1 1 0 001.414-1.414L11.414 10l1.293-1.293a1 1 0 00-1.414-1.414L10 8.586 8.707 7.293z" />
          </svg>
          <p className="text-sm text-red-700">{advanceError}</p>
        </div>
      )}


      {/* -----------------------------------------------------------------------
          TWO-COLUMN LAYOUT: left = tracking timeline, right = details panels
      ----------------------------------------------------------------------- */}
      <div className="grid grid-cols-1 xl:grid-cols-[1fr_360px] gap-6">

        {/* ===================================================================
            LEFT: TRACKING TIMELINE
        =================================================================== */}
        <Card title="Production Timeline">
          {tracking ? (
            <TrackingTimeline
              stages={stages}
              history={tracking.history}
            />
          ) : (
            <p className="text-sm text-slate-400 py-4">
              Timeline not available.
            </p>
          )}
        </Card>


        {/* ===================================================================
            RIGHT COLUMN — stacked panels
        =================================================================== */}
        <div className="space-y-4">

          {/* ----------------------------------------------------------------
              ORDER DETAILS PANEL
          ---------------------------------------------------------------- */}
          <Card title="Order Details">
            <InfoRow label="Order #"    value={order?.orderNumber} mono />
            <InfoRow label="Print Type" value={order?.printType} />
            <InfoRow label="Status"     value={<StatusBadge type="status" value={order?.status} />} />
            <InfoRow label="Priority"   value={<StatusBadge type="priority" value={order?.priority} />} />
            <InfoRow label="Total"      value={formatCurrency(order?.totalAmount)} />
            <InfoRow label="Est. Delivery" value={formatDate(order?.estimatedDeliveryDate)} />
            {order?.actualDeliveryDate && (
              <InfoRow label="Delivered On" value={formatDate(order?.actualDeliveryDate)} />
            )}
            {order?.notes && (
              <div className="pt-2 mt-2 border-t border-slate-50">
                <p className="text-xs text-slate-400 mb-1">Notes</p>
                <p className="text-sm text-slate-600 italic">{order.notes}</p>
              </div>
            )}
          </Card>


          {/* ----------------------------------------------------------------
              CLIENT PANEL
          ---------------------------------------------------------------- */}
          <Card title="Client">
            <InfoRow label="Company"    value={order?.client?.companyName} />
            <InfoRow label="Contact"    value={order?.client?.contactName} />
            <InfoRow label="Email"      value={order?.client?.email} />
            <InfoRow label="Phone"      value={order?.client?.phone} />
            {order?.client?.ruc && (
              <InfoRow label="RUC" value={order.client.ruc} mono />
            )}
          </Card>


          {/* ----------------------------------------------------------------
              ORDER ITEMS PANEL
          ---------------------------------------------------------------- */}
          <Card title={`Items (${order?.items?.length ?? 0})`}>
            {order?.items?.length > 0 ? (
              <div className="space-y-3">
                {order.items.map((item, idx) => (
                  <div
                    key={item.id ?? idx}
                    className="p-3 rounded-lg bg-slate-50 border border-slate-100"
                  >
                    {/* Item name + quantity */}
                    <div className="flex justify-between items-start">
                      <div>
                        <p className="text-sm font-medium text-slate-800">
                          {item.productName || item.description || `Item ${idx + 1}`}
                        </p>
                        {item.productType && (
                          <p className="text-xs text-slate-500 capitalize">{item.productType}</p>
                        )}
                      </div>
                      <span className="text-xs text-slate-500 font-mono">
                        ×{item.quantity}
                      </span>
                    </div>

                    {/* Item specs */}
                    <div className="mt-1.5 flex flex-wrap gap-x-3 gap-y-0.5">
                      {item.paperType && (
                        <span className="text-xs text-slate-400">{item.paperType}</span>
                      )}
                      {item.colors && (
                        <span className="text-xs text-slate-400">{item.colors}</span>
                      )}
                      {item.widthCm && item.heightCm && (
                        <span className="text-xs text-slate-400">
                          {item.widthCm}×{item.heightCm} cm
                        </span>
                      )}
                      {item.finishing && (
                        <span className="text-xs text-slate-400">{item.finishing}</span>
                      )}
                    </div>

                    {/* Subtotal */}
                    <div className="mt-1.5 flex justify-between items-center">
                      <span className="text-xs text-slate-400">
                        {formatCurrency(item.unitPrice)} × {item.quantity}
                      </span>
                      <span className="text-sm font-semibold text-slate-700">
                        {formatCurrency(item.subtotal)}
                      </span>
                    </div>
                  </div>
                ))}

                {/* Total row */}
                <div className="flex justify-between items-center pt-2 border-t border-slate-200">
                  <span className="text-sm font-medium text-slate-600">Total</span>
                  <span className="text-base font-bold text-slate-800">
                    {formatCurrency(order?.totalAmount)}
                  </span>
                </div>
              </div>
            ) : (
              <p className="text-sm text-slate-400 py-2">No items recorded.</p>
            )}
          </Card>


          {/* ----------------------------------------------------------------
              TIMELINE SUMMARY — quick stats
          ---------------------------------------------------------------- */}
          {tracking && (
            <Card title="Progress Summary">
              <div className="grid grid-cols-2 gap-3">
                <div className="p-3 rounded-lg bg-green-50 text-center">
                  <p className="text-2xl font-bold text-green-700">
                    {tracking.stagesCompleted}
                  </p>
                  <p className="text-xs text-green-600 mt-0.5">Stages done</p>
                </div>
                <div className="p-3 rounded-lg bg-slate-50 text-center">
                  <p className="text-2xl font-bold text-slate-700">
                    {stages.length - tracking.stagesCompleted}
                  </p>
                  <p className="text-xs text-slate-500 mt-0.5">Remaining</p>
                </div>
              </div>

              {/* Progress bar */}
              {stages.length > 0 && (
                <div className="mt-3">
                  <div className="flex justify-between text-xs text-slate-400 mb-1">
                    <span>Progress</span>
                    <span>
                      {Math.round((tracking.stagesCompleted / stages.length) * 100)}%
                    </span>
                  </div>
                  <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-blue-500 rounded-full transition-all duration-500"
                      style={{
                        width: `${(tracking.stagesCompleted / stages.length) * 100}%`
                      }}
                    />
                  </div>
                </div>
              )}
            </Card>
          )}

        </div>
      </div>
    </AppLayout>
  );
}
