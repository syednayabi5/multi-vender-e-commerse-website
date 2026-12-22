const BASE = import.meta.env.VITE_API_URL || 'http://localhost:9797';

export class ApiError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

// Turns Spring's error JSON into one readable string.
function extractMessage(data, res) {
  if (data && typeof data === 'object') {
    if (Array.isArray(data.errors) && data.errors.length) {
      return data.errors.map((e) => e.defaultMessage || e.message).filter(Boolean).join(', ');
    }
    if (data.message) return data.message;
    if (data.detail) return data.detail;
    if (data.error) return `${data.error}${data.status ? ` (${data.status})` : ''}`;
  }
  if (typeof data === 'string' && data) return data;
  return `Request failed (${res.status})`;
}

export async function request(method, path, { body, params } = {}) {
  const url = new URL(BASE + path);
  if (params) {
    Object.entries(params).forEach(([k, v]) => {
      if (v !== undefined && v !== null && v !== '') url.searchParams.set(k, v);
    });
  }
  let res;
  try {
    res = await fetch(url, {
      method,
      headers: body !== undefined ? { 'Content-Type': 'application/json' } : {},
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new ApiError(0, `Cannot reach the server at ${BASE}. Is the Spring Boot app running?`);
  }
  if (res.status === 204) return null;
  const text = await res.text();
  let data = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = text;
  }
  if (!res.ok) throw new ApiError(res.status, extractMessage(data, res));
  return data;
}

export const get = (p, params) => request('GET', p, { params });
export const post = (p, body, params) => request('POST', p, { body: body ?? undefined, params });
export const put = (p, body) => request('PUT', p, { body: body ?? undefined });
export const patch = (p, body) => request('PATCH', p, { body: body ?? undefined });
export const del = (p) => request('DELETE', p);
