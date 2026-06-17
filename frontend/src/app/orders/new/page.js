'use client';

// =============================================================================
// PAGE: New Order ('/orders/new')
// PURPOSE: Form to create a new print production order.
//
// FLOW:
//   1. Load client list from GET /api/clients
//   2. User fills in order details + at least one item
//   3. POST /api/orders  (requires auth: admin or supervisor role)
//   4. On success → redirect to /orders/:id (the new order's detail page)
//
// AUTH:
//   The backend requires a valid JWT with role admin or supervisor.
//   This page redirects to /login if no token is found in localStorage.
// =============================================================================

import { useEffect, useState }   from 'react';
import { useRouter }              from 'next/navigation';
import Link                       from 'next/link';
import AppLayout                  from '@/components/layout/AppLayout';
import { getClients, createOrder, getStoredUser, predictProductionTime } from '@/services/api';

// ---------------------------------------------------------------------------
// CONSTANTS — must match the Joi validator and MySQL ENUMs exactly
// ---------------------------------------------------------------------------
const PRINT_TYPES = [
  { value: 'digital',      label: 'Digital' },
  { value: 'offset',       label: 'Offset' },
  { value: 'large_format', label: 'Gran Formato' },
  { value: 'mixed',        label: 'Mixto' }
];

const PRIORITIES = [
  { value: 'low',    label: 'Baja' },
  { value: 'normal', label: 'Normal' },
  { value: 'high',   label: 'Alta' },
  { value: 'urgent', label: 'Urgente' }
];

const PRODUCT_TYPES = [
  { value: 'flyer',         label: 'Volante' },
  { value: 'brochure',      label: 'Brochure' },
  { value: 'banner',        label: 'Banner' },
  { value: 'poster',        label: 'Afiche' },
  { value: 'business_card', label: 'Tarjeta de presentación' },
  { value: 'catalog',       label: 'Catálogo' },
  { value: 'packaging',     label: 'Empaque' },
  { value: 'label',         label: 'Etiqueta' },
  { value: 'other',         label: 'Otro' }
];

// Default state for a single item row
const EMPTY_ITEM = {
  productName: '',
  productType: 'flyer',
  quantity:    1,
  unitPrice:   ''
};

// ---------------------------------------------------------------------------
// HELPERS
// ---------------------------------------------------------------------------
function fmtCurrency(n) {
  const num = parseFloat(n);
  if (isNaN(num)) return 'S/ 0.00';
  return `S/ ${num.toLocaleString('es-PE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

// Returns today + 1 day as YYYY-MM-DD — used as the min for the date picker
function minDeliveryDate() {
  const d = new Date();
  d.setDate(d.getDate() + 1);
  return d.toISOString().split('T')[0];
}

// ---------------------------------------------------------------------------
// SUBCOMPONENTS
// ---------------------------------------------------------------------------

function SectionTitle({ children }) {
  return (
    <h2 className="text-sm font-semibold text-slate-500 uppercase tracking-wider mb-4">
      {children}
    </h2>
  );
}

function Field({ label, required, children, hint }) {
  return (
    <div>
      <label className="block text-sm font-medium text-slate-700 mb-1">
        {label}{required && <span className="text-red-500 ml-0.5">*</span>}
      </label>
      {children}
      {hint && <p className="text-xs text-slate-400 mt-1">{hint}</p>}
    </div>
  );
}

const inputCls = 'w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent disabled:bg-slate-50 disabled:text-slate-400';
const selectCls = inputCls + ' bg-white';


// ---------------------------------------------------------------------------
// MAIN PAGE
// ---------------------------------------------------------------------------
export default function NewOrderPage() {
  const router = useRouter();

  // --- State ---
  const [clients,     setClients]     = useState([]);
  const [loadingData, setLoadingData] = useState(true);
  const [submitting,  setSubmitting]  = useState(false);
  const [error,       setError]       = useState(null);

  // ML prediction state
  const [mlPrediction,  setMlPrediction]  = useState(null);
  const [mlLoading,     setMlLoading]     = useState(false);

  // Order-level fields
  const [form, setForm] = useState({
    clientId:              '',
    printType:             'digital',
    priority:              'normal',
    estimatedDeliveryDate: '',
    notes:                 ''
  });

  // Dynamic item rows — at least one required
  const [items, setItems] = useState([{ ...EMPTY_ITEM }]);


  // --- Auth guard + initial data load ---
  useEffect(() => {
    const user = getStoredUser();
    if (!user) {
      router.push('/login');
      return;
    }

    getClients()
      .then(setClients)
      .catch(() => setError('No se pudo cargar la lista de clientes. Verifica la conexión con el backend.'))
      .finally(() => setLoadingData(false));
  }, [router]);


  // --- Form field handlers ---
  function setField(field, value) {
    setForm(prev => ({ ...prev, [field]: value }));
  }

  function setItem(index, field, value) {
    setItems(prev => prev.map((item, i) => i === index ? { ...item, [field]: value } : item));
  }

  function addItem() {
    setItems(prev => [...prev, { ...EMPTY_ITEM }]);
  }

  function removeItem(index) {
    if (items.length <= 1) return;
    setItems(prev => prev.filter((_, i) => i !== index));
  }


  // --- ML Prediction (triggered when printType, priority or items change) ---
  useEffect(() => {
    const qty = parseInt(items[0]?.quantity) || 0;
    if (!form.printType || !qty) return;

    setMlLoading(true);
    predictProductionTime({
      printType: form.printType,
      priority:  form.priority,
      quantity:  qty,
      widthCm:   21,
      heightCm:  29.7,
      paperType: 'none',
      finishing: 'none'
    })
      .then(res => setMlPrediction(res))
      .catch(() => setMlPrediction(null))
      .finally(() => setMlLoading(false));
  }, [form.printType, form.priority, items[0]?.quantity]);


  // --- Calculated totals ---
  const itemTotals = items.map(item => {
    const qty   = parseInt(item.quantity) || 0;
    const price = parseFloat(item.unitPrice) || 0;
    return qty * price;
  });
  const grandTotal = itemTotals.reduce((sum, t) => sum + t, 0);


  // --- Client-side validation ---
  function validate() {
    if (!form.clientId)              return 'Selecciona un cliente.';
    if (!form.estimatedDeliveryDate) return 'Ingresa la fecha estimada de entrega.';

    for (let i = 0; i < items.length; i++) {
      const item = items[i];
      if (!item.productName.trim()) return `Ítem ${i + 1}: falta el nombre del producto.`;
      const qty = parseInt(item.quantity);
      if (!qty || qty < 1)          return `Ítem ${i + 1}: la cantidad debe ser mayor a 0.`;
      const price = parseFloat(item.unitPrice);
      if (item.unitPrice === '' || isNaN(price) || price < 0)
                                     return `Ítem ${i + 1}: ingresa un precio unitario válido.`;
    }
    return null;
  }


  // --- Submit ---
  async function handleSubmit(e) {
    e.preventDefault();
    setError(null);

    const validationError = validate();
    if (validationError) {
      setError(validationError);
      return;
    }

    setSubmitting(true);
    try {
      const payload = {
        clientId:              parseInt(form.clientId),
        printType:             form.printType,
        priority:              form.priority,
        estimatedDeliveryDate: form.estimatedDeliveryDate,
        notes:                 form.notes.trim() || null,
        items: items.map(item => ({
          productName: item.productName.trim(),
          productType: item.productType,
          quantity:    parseInt(item.quantity),
          unitPrice:   parseFloat(item.unitPrice)
        }))
      };

      const order = await createOrder(payload);
      router.push(`/orders/${order.id}`);

    } catch (err) {
      if (err.status === 401) {
        router.push('/login');
      } else if (err.status === 403) {
        setError('No tienes permiso para crear pedidos. Se requiere rol administrador o supervisor.');
      } else {
        setError(err.message || 'Error al crear el pedido. Inténtalo nuevamente.');
      }
      setSubmitting(false);
    }
  }


  // ---------------------------------------------------------------------------
  // RENDER: loading initial data
  // ---------------------------------------------------------------------------
  if (loadingData) {
    return (
      <AppLayout>
        <div className="flex items-center justify-center h-64">
          <div className="text-center">
            <div className="w-8 h-8 border-2 border-blue-600 border-t-transparent rounded-full animate-spin mx-auto mb-3" />
            <p className="text-sm text-slate-500">Cargando datos...</p>
          </div>
        </div>
      </AppLayout>
    );
  }


  // ---------------------------------------------------------------------------
  // RENDER: form
  // ---------------------------------------------------------------------------
  return (
    <AppLayout>
      <div className="max-w-4xl mx-auto p-6">

        {/* Page header */}
        <div className="flex items-center gap-4 mb-6">
          <Link
            href="/orders"
            className="p-2 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition-colors"
            title="Volver a pedidos"
          >
            <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M15 19l-7-7 7-7" />
            </svg>
          </Link>
          <div>
            <h1 className="text-2xl font-bold text-slate-800">Nuevo Pedido</h1>
            <p className="text-sm text-slate-500 mt-0.5">Registra un pedido de impresión y envíalo a producción.</p>
          </div>
        </div>

        <form onSubmit={handleSubmit} noValidate>
          <div className="space-y-6">

            {/* ================================================================
                SECTION 1: ORDER DETAILS
            ================================================================ */}
            <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-6">
              <SectionTitle>Datos del pedido</SectionTitle>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">

                {/* Client */}
                <Field label="Cliente" required>
                  <select
                    value={form.clientId}
                    onChange={e => setField('clientId', e.target.value)}
                    className={selectCls}
                    disabled={submitting}
                    required
                  >
                    <option value="">— Selecciona un cliente —</option>
                    {clients.map(c => (
                      <option key={c.id} value={c.id}>
                        {c.companyName}
                        {c.contactName ? ` · ${c.contactName}` : ''}
                      </option>
                    ))}
                  </select>
                  {clients.length === 0 && (
                    <p className="text-xs text-amber-600 mt-1">No hay clientes activos registrados.</p>
                  )}
                </Field>

                {/* Print type */}
                <Field label="Tipo de impresión" required>
                  <select
                    value={form.printType}
                    onChange={e => setField('printType', e.target.value)}
                    className={selectCls}
                    disabled={submitting}
                  >
                    {PRINT_TYPES.map(t => (
                      <option key={t.value} value={t.value}>{t.label}</option>
                    ))}
                  </select>
                </Field>

                {/* Priority */}
                <Field label="Prioridad">
                  <select
                    value={form.priority}
                    onChange={e => setField('priority', e.target.value)}
                    className={selectCls}
                    disabled={submitting}
                  >
                    {PRIORITIES.map(p => (
                      <option key={p.value} value={p.value}>{p.label}</option>
                    ))}
                  </select>
                </Field>

                {/* Delivery date */}
                <Field
                  label="Fecha estimada de entrega"
                  required
                  hint="Debe ser una fecha futura."
                >
                  <input
                    type="date"
                    value={form.estimatedDeliveryDate}
                    min={minDeliveryDate()}
                    onChange={e => setField('estimatedDeliveryDate', e.target.value)}
                    className={inputCls}
                    disabled={submitting}
                    required
                  />
                </Field>

                {/* ── ML PREDICTION PANEL ── */}
                <div className="md:col-span-2">
                  <div className={`rounded-xl border-2 px-5 py-4 transition-all ${
                    mlPrediction
                      ? 'border-blue-200 bg-blue-50'
                      : 'border-dashed border-slate-200 bg-slate-50'
                  }`}>
                    <div className="flex items-center gap-2 mb-2">
                      <svg className="w-4 h-4 text-blue-600 flex-shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                        <path strokeLinecap="round" strokeLinejoin="round" d="M9.75 17L9 20l-1 1h8l-1-1-.75-3M3 13h18M5 17H3a2 2 0 01-2-2V5a2 2 0 012-2h14a2 2 0 012 2v10a2 2 0 01-2 2h-2" />
                      </svg>
                      <span className="text-sm font-semibold text-blue-700">Predicción IA — Tiempo de Producción</span>
                      {mlLoading && (
                        <span className="ml-auto text-xs text-slate-400 animate-pulse">Calculando...</span>
                      )}
                    </div>

                    {mlPrediction && !mlLoading ? (
                      <div className="flex flex-wrap gap-6 mt-1">
                        <div>
                          <p className="text-xs text-slate-500">Tiempo estimado</p>
                          <p className="text-2xl font-bold text-blue-700">{mlPrediction.estimatedHours}h</p>
                        </div>
                        <div>
                          <p className="text-xs text-slate-500">Días hábiles</p>
                          <p className="text-2xl font-bold text-slate-800">{mlPrediction.workingDays} día{mlPrediction.workingDays !== 1 ? 's' : ''}</p>
                        </div>
                        <div>
                          <p className="text-xs text-slate-500">Confianza del modelo</p>
                          <div className="flex items-center gap-2 mt-0.5">
                            <div className="w-24 h-2 bg-slate-200 rounded-full overflow-hidden">
                              <div className="h-full bg-blue-500 rounded-full" style={{ width: `${mlPrediction.confidence}%` }} />
                            </div>
                            <span className="text-sm font-semibold text-blue-700">{mlPrediction.confidence}%</span>
                          </div>
                        </div>
                        <div className="ml-auto self-center">
                          <span className="text-xs text-slate-400">Random Forest · 500 muestras</span>
                        </div>
                      </div>
                    ) : !mlLoading ? (
                      <p className="text-xs text-slate-400 mt-1">
                        Completa el tipo de impresión, prioridad y cantidad para ver la predicción.
                      </p>
                    ) : null}
                  </div>
                </div>

                {/* Notes — full width */}
                <div className="md:col-span-2">
                  <Field label="Notas del pedido">
                    <textarea
                      value={form.notes}
                      onChange={e => setField('notes', e.target.value)}
                      rows={3}
                      placeholder="Instrucciones especiales, referencias de diseño, observaciones..."
                      className={inputCls + ' resize-none'}
                      disabled={submitting}
                    />
                  </Field>
                </div>

              </div>
            </div>


            {/* ================================================================
                SECTION 2: ITEMS
            ================================================================ */}
            <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
              <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
                <SectionTitle>Productos / Ítems</SectionTitle>
                <button
                  type="button"
                  onClick={addItem}
                  disabled={submitting}
                  className="flex items-center gap-1.5 text-sm font-medium text-blue-600 hover:text-blue-700 disabled:opacity-40"
                >
                  <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M12 4v16m8-8H4" />
                  </svg>
                  Agregar ítem
                </button>
              </div>

              <div className="divide-y divide-slate-100">
                {items.map((item, index) => (
                  <div key={index} className="p-6">
                    <div className="flex items-start justify-between mb-3">
                      <span className="text-xs font-semibold text-slate-400 uppercase tracking-wider">
                        Ítem {index + 1}
                      </span>
                      {items.length > 1 && (
                        <button
                          type="button"
                          onClick={() => removeItem(index)}
                          disabled={submitting}
                          className="text-xs text-red-400 hover:text-red-600 disabled:opacity-40"
                        >
                          Eliminar
                        </button>
                      )}
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">

                      {/* Product name */}
                      <div className="md:col-span-2">
                        <Field label="Nombre del producto" required>
                          <input
                            type="text"
                            value={item.productName}
                            onChange={e => setItem(index, 'productName', e.target.value)}
                            placeholder="Ej: Volantes A5 a color"
                            className={inputCls}
                            disabled={submitting}
                            required
                          />
                        </Field>
                      </div>

                      {/* Product type */}
                      <Field label="Tipo de producto" required>
                        <select
                          value={item.productType}
                          onChange={e => setItem(index, 'productType', e.target.value)}
                          className={selectCls}
                          disabled={submitting}
                        >
                          {PRODUCT_TYPES.map(t => (
                            <option key={t.value} value={t.value}>{t.label}</option>
                          ))}
                        </select>
                      </Field>

                      {/* Quantity */}
                      <Field label="Cantidad" required>
                        <input
                          type="number"
                          value={item.quantity}
                          min="1"
                          step="1"
                          onChange={e => setItem(index, 'quantity', e.target.value)}
                          className={inputCls}
                          disabled={submitting}
                          required
                        />
                      </Field>

                      {/* Unit price */}
                      <Field label="Precio unitario (S/)" required>
                        <input
                          type="number"
                          value={item.unitPrice}
                          min="0"
                          step="0.01"
                          placeholder="0.00"
                          onChange={e => setItem(index, 'unitPrice', e.target.value)}
                          className={inputCls}
                          disabled={submitting}
                          required
                        />
                      </Field>

                      {/* Subtotal (read-only) */}
                      <Field label="Subtotal">
                        <div className={`${inputCls} bg-slate-50 text-slate-500 font-medium`}>
                          {fmtCurrency(itemTotals[index])}
                        </div>
                      </Field>

                    </div>
                  </div>
                ))}
              </div>
            </div>


            {/* ================================================================
                SECTION 3: TOTAL + SUBMIT
            ================================================================ */}
            <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-6">
              <div className="flex items-center justify-between mb-6">
                <span className="text-sm font-semibold text-slate-600">
                  Total estimado ({items.length} ítem{items.length !== 1 ? 's' : ''})
                </span>
                <span className="text-2xl font-bold text-slate-800">
                  {fmtCurrency(grandTotal)}
                </span>
              </div>

              {/* Error message */}
              {error && (
                <div className="mb-4 flex items-start gap-3 rounded-lg border border-red-200 bg-red-50 px-4 py-3">
                  <svg className="w-5 h-5 text-red-500 flex-shrink-0 mt-0.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
                  </svg>
                  <p className="text-sm text-red-700">{error}</p>
                </div>
              )}

              {/* Actions */}
              <div className="flex items-center justify-end gap-3">
                <Link
                  href="/orders"
                  className="px-4 py-2 rounded-lg text-sm font-medium text-slate-600 hover:bg-slate-100 transition-colors"
                >
                  Cancelar
                </Link>
                <button
                  type="submit"
                  disabled={submitting}
                  className="flex items-center gap-2 px-6 py-2 rounded-lg text-sm font-semibold bg-blue-600 text-white hover:bg-blue-700 disabled:opacity-60 disabled:cursor-not-allowed transition-colors"
                >
                  {submitting ? (
                    <>
                      <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                      Creando pedido...
                    </>
                  ) : (
                    <>
                      <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                        <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                      </svg>
                      Crear Pedido
                    </>
                  )}
                </button>
              </div>
            </div>

          </div>
        </form>
      </div>
    </AppLayout>
  );
}
