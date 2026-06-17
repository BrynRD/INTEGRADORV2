// =============================================================================
// FILE: src/services/api.js
// PURPOSE: Central API client for all backend calls.
//
// WHY CENTRALIZE API CALLS?
//   If we scatter fetch() calls across every component, we end up with:
//   - Duplicate error handling in 20 places
//   - Different URL structures per component
//   - Auth token management scattered everywhere
//   This file is the SINGLE place where HTTP calls are made.
//   All components call functions from here — they never use fetch() directly.
//
// RESPONSE SHAPES (from the backend):
//   Success:    { success: true, message?, data? }
//   Paginated:  { success: true, data: [...], pagination: { total, page, limit, pages, hasNext, hasPrev } }
//   Error:      { error: true, message, details? }
//   Health:     { success, status, timestamp, uptimeSeconds, memory, database, cache }
// =============================================================================

// Base URL from environment variable — falls back to localhost for development
const API_BASE = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3000/api';


// =============================================================================
// TOKEN HELPERS
// The JWT is stored in localStorage after login.
// Every protected request reads it here and adds it to the header.
//
// WHY localStorage (and not httpOnly cookies)?
//   For an MVP/course project, localStorage is simpler.
//   In production, httpOnly cookies are more secure (protected from XSS).
// =============================================================================
export function getToken() {
  if (typeof window === 'undefined') return null;  // Server-side render guard
  return localStorage.getItem('imprimepe_token');
}

export function saveToken(token) {
  localStorage.setItem('imprimepe_token', token);
}

export function removeToken() {
  localStorage.removeItem('imprimepe_token');
  localStorage.removeItem('imprimepe_user');
}

export function getStoredUser() {
  if (typeof window === 'undefined') return null;
  try {
    const raw = localStorage.getItem('imprimepe_user');
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function saveUser(user) {
  localStorage.setItem('imprimepe_user', JSON.stringify(user));
}


// =============================================================================
// CORE FETCH WRAPPER
//
// This wraps the native fetch() API with:
//   1. Automatic base URL prepending
//   2. Automatic JSON headers
//   3. Automatic JWT Bearer token (if logged in)
//   4. Consistent error handling — throws an Error with a readable message
//   5. Auto-logout on 401 (expired/invalid token)
// =============================================================================
async function request(path, options = {}) {
  const token = getToken();

  // Build headers — always send JSON content type
  const headers = {
    'Content-Type': 'application/json',
    ...options.headers
  };

  // Attach the JWT token if available
  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }

  const response = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers
  });

  // Parse the JSON body regardless of status code
  let body;
  try {
    body = await response.json();
  } catch {
    // Response was not JSON (e.g. server crash, network error)
    throw new Error(`Server returned non-JSON response (status ${response.status})`);
  }

  // If the server says 401 (unauthorized), the token is invalid or expired.
  // Clear stored credentials so the user is effectively logged out.
  if (response.status === 401) {
    removeToken();
    // Optionally redirect to login — done in the component, not here
    throw new Error(body.message || 'Session expired. Please log in again.');
  }

  // For any other non-OK status, throw with the backend's error message
  if (!response.ok) {
    const err = new Error(body.message || `Request failed with status ${response.status}`);
    err.status  = response.status;
    err.details = body.details || null;  // Joi validation details array
    throw err;
  }

  return body;
}


// =============================================================================
// AUTH ENDPOINTS
// =============================================================================

/**
 * Log in with email and password.
 * Returns: { token, expiresIn, user }
 * Automatically saves the token and user to localStorage.
 */
export async function login(email, password) {
  const body = await request('/auth/login', {
    method: 'POST',
    body:   JSON.stringify({ email, password })
  });

  // Save credentials to localStorage so future requests use the token
  saveToken(body.data.token);
  saveUser(body.data.user);

  return body.data;
}

/**
 * Log out — clear stored credentials.
 */
export function logout() {
  removeToken();
}


// =============================================================================
// ORDERS ENDPOINTS
// =============================================================================

/**
 * Get a paginated list of orders.
 * @param {object} params - { status, priority, page, limit, sortBy, order }
 * @returns {{ data: Order[], pagination: object }}
 */
export async function getOrders(params = {}) {
  // Build query string from the params object
  // Object.entries converts { status: 'pending', page: 2 } → 'status=pending&page=2'
  const query = new URLSearchParams(
    Object.entries(params).filter(([, v]) => v !== undefined && v !== '')
  ).toString();

  const body = await request(`/orders${query ? `?${query}` : ''}`);

  // Paginated response shape: { success, data: [...], pagination: {...} }
  return {
    orders:     body.data || [],
    pagination: body.pagination || {}
  };
}

/**
 * Get a single order with full details (client, items, tracking history).
 * @param {number} id - Order ID
 * @returns {Order}
 */
export async function getOrderById(id) {
  const body = await request(`/orders/${id}`);
  return body.data;
}

/**
 * Get the enriched tracking history for an order.
 * Includes calculated actualDurationHours per stage.
 * @param {number} id - Order ID
 * @returns {{ order, stagesCompleted, currentStage, history }}
 */
export async function getOrderTracking(id) {
  const body = await request(`/orders/${id}/tracking`);
  return body.data;
}


// =============================================================================
// TRACKING ENDPOINT
// =============================================================================

/**
 * Advance an order to the next production stage.
 * Requires: JWT token (any role).
 * @param {{ orderId, stageId, operatorId?, machineId?, notes? }} data
 * @returns {TrackingRecord}
 */
export async function advanceToStage(data) {
  const body = await request('/tracking', {
    method: 'POST',
    body:   JSON.stringify(data)
  });
  return body.data;
}


// =============================================================================
// PRODUCTION ENDPOINT
// =============================================================================

/**
 * Get all currently active orders with their real-time stage information.
 * Returns the full response so callers can access summary stats.
 * @returns {{ data: ActiveOrder[], totalActive, overdue, dueSoon, asOf }}
 */
export async function getCurrentProduction() {
  // Return the full body — the controller includes useful summary fields:
  //   { success, asOf, totalActive, overdue, dueSoon, data: [...orders] }
  return request('/production/current');
}


// =============================================================================
// ANALYTICS ENDPOINT
// =============================================================================

/**
 * Get the delayed orders report.
 * @returns {{ totalDelayed, averageDaysOverdue, byPriority, orders }}
 */
export async function getDelayedOrders() {
  const body = await request('/analytics/delays');
  return body.data;
}


// =============================================================================
// CLIENTS ENDPOINT
// =============================================================================

/**
 * Get all active clients for the order creation dropdown.
 * @returns {Client[]} — [{ id, companyName, contactName, ruc }]
 */
export async function getClients() {
  const body = await request('/clients');
  return body.data || [];
}


// =============================================================================
// CREATE ORDER ENDPOINT
// =============================================================================

/**
 * Create a new order with items. Requires a logged-in admin or supervisor.
 * @param {{ clientId, printType, priority, estimatedDeliveryDate, notes?, items[] }} data
 * @returns {Order} — the newly created order with tracking already started
 */
export async function createOrder(data) {
  const body = await request('/orders', {
    method: 'POST',
    body:   JSON.stringify(data)
  });
  return body.data;
}


// =============================================================================
// ML SERVICE ENDPOINTS
// =============================================================================

const ML_BASE = 'http://localhost:5000';

export async function predictProductionTime({ printType, priority, quantity, widthCm, heightCm, paperType, finishing }) {
  const res = await fetch(`${ML_BASE}/predict`, {
    method:  'POST',
    headers: { 'Content-Type': 'application/json' },
    body:    JSON.stringify({ printType, priority, quantity, widthCm, heightCm, paperType, finishing })
  });
  if (!res.ok) throw new Error('ML service unavailable');
  return res.json();
}

export async function getMLMetrics() {
  const res = await fetch(`${ML_BASE}/metrics`);
  if (!res.ok) throw new Error('ML metrics unavailable');
  return res.json();
}

/** Caso 2 — Predecir prioridad de producción */
export async function predictPriority({ cantidad_unidades, tipo_trabajo, tipo_material, maquina_utilizada, tiempo_total_h, fecha_prometida }) {
  const res = await fetch(`${ML_BASE}/predict-priority`, {
    method:  'POST',
    headers: { 'Content-Type': 'application/json' },
    body:    JSON.stringify({ cantidad_unidades, tipo_trabajo, tipo_material, maquina_utilizada, tiempo_total_h, fecha_prometida })
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error || 'ML priority service unavailable');
  }
  return res.json();
}

/** Caso 3 — Predecir riesgo de merma */
export async function predictWaste({ tipo_insumo, cantidad_planificada, cantidad_utilizada, tipo_trabajo, tipo_material, maquina_utilizada, operario_asignado }) {
  const res = await fetch(`${ML_BASE}/predict-waste`, {
    method:  'POST',
    headers: { 'Content-Type': 'application/json' },
    body:    JSON.stringify({ tipo_insumo, cantidad_planificada, cantidad_utilizada, tipo_trabajo, tipo_material, maquina_utilizada, operario_asignado })
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error || 'ML waste service unavailable');
  }
  return res.json();
}


// =============================================================================
// STAGES ENDPOINT
// =============================================================================

/**
 * Get all active production stages in sequence order.
 * Used to identify the next stage ID when advancing an order.
 * @returns {Stage[]} — [{ id, name, sequenceOrder, estimatedDurationHours }]
 */
export async function getProductionStages() {
  const body = await request('/production/stages');
  return body.data || [];
}


// =============================================================================
// HEALTH ENDPOINT
// =============================================================================

/**
 * Get system health status.
 * @returns {{ status, database, cache, memory, uptimeSeconds }}
 */
export async function getHealthStatus() {
  // Health endpoint returns a different shape (no .data wrapper)
  return request('/health');
}
