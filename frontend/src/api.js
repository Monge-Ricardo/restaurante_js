const API_BASE = (import.meta.env.VITE_API_BASE_URL || '/api/v1').replace(/\/$/, '');
const BACKEND_ORIGIN = (import.meta.env.VITE_BACKEND_ORIGIN || 'http://localhost:3000').replace(/\/$/, '');

export function assetUrl(path) {
  if (!path || typeof path !== 'string') return '';
  const value = path.trim();
  if (!value) return '';
  if (value.startsWith('data:') || value.startsWith('http://') || value.startsWith('https://')) return value;
  // Logos se guardan como /Uploads/Logos/...
  if (value.startsWith('/')) return `${BACKEND_ORIGIN}${value}`;
  return `${BACKEND_ORIGIN}/${value}`;
}

async function parseResponse(res) {
  const text = await res.text();
  let data = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = { raw: text };
  }

  if (!res.ok) {
    const message =
      data?.error?.message ||
      data?.message ||
      (Array.isArray(data?.errors) && data.errors.map((e) => e.message).filter(Boolean).join(' | ')) ||
      data?.error ||
      `Error HTTP ${res.status}`;
    const err = new Error(message);
    err.status = res.status;
    err.data = data;
    throw err;
  }
  return data;
}

export async function apiGet(path) {
  const res = await fetch(`${API_BASE}${path}`, {
    headers: { Accept: 'application/json' }
  });
  return parseResponse(res);
}

export async function apiJson(path, method, body) {
  const res = await fetch(`${API_BASE}${path}`, {
    method,
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json'
    },
    body: JSON.stringify(body)
  });
  return parseResponse(res);
}

export async function apiForm(path, method, formData) {
  const res = await fetch(`${API_BASE}${path}`, {
    method,
    headers: { Accept: 'application/json' },
    body: formData
  });
  return parseResponse(res);
}

export function unwrap(data) {
  // La API responde { success, data } en la mayoría de casos.
  if (data && typeof data === 'object' && 'data' in data) return data.data;
  return data;
}

export function formatMoney(value) {
  const n = Number(value);
  return Number.isFinite(n) ? n.toFixed(2) : '0.00';
}

export function formatDate(value) {
  if (!value) return '-';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return String(value);
  return d.toLocaleString('es-EC', { dateStyle: 'medium', timeStyle: 'short' });
}
