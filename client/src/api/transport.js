// The one door to the data. In development it answers from sample data; a production build only knows the real server.
// When the server exists, remove the `import.meta.env.DEV` branch and the api/sample folder: no page has to change.
import { ApiError } from './errors.js';

async function http(method, path, { params, body } = {}) {
  const query = new URLSearchParams(Object.entries(params || {}).filter(([, v]) => v !== '' && v !== undefined && v !== null)).toString();
  let res;
  try {
    res = await fetch(`/api${path}${query ? `?${query}` : ''}`, {
      method,
      credentials: 'same-origin',
      headers: { Accept: 'application/json', ...(body && !(body instanceof FormData) ? { 'Content-Type': 'application/json' } : {}) },
      body: body instanceof FormData ? body : body && JSON.stringify(body),
    });
  } catch {
    throw new ApiError(0, 'Could not reach the server. Check your connection and try again.');
  }
  const type = res.headers.get('content-type') || '';
  const data = type.includes('application/json') ? await res.json() : null;
  if (!res.ok) throw new ApiError(res.status, data?.message || 'Something went wrong. Please try again.', data || {});
  if (res.status !== 204 && !data) throw new ApiError(0, 'Could not reach the server. Check your connection and try again.');
  return data;
}

async function send(method, path, options) {
  if (import.meta.env.DEV) {
    const { handle } = await import('./sample/server.js');
    return handle(method, path, options);
  }
  return http(method, path, options);
}

// Screens that are open reload their data after a change is saved.
const listeners = new Set();
export const onDataChange = (fn) => { listeners.add(fn); return () => listeners.delete(fn); };
export const dataChanged = () => listeners.forEach((fn) => fn());

export const get = (path, params) => send('GET', path, { params });
export const ask = (method, path, body) => send(method, path, { body }); // a POST that changes nothing (previews, exports)
export async function change(method, path, body) {
  const res = await send(method, path, { body });
  dataChanged();
  return res;
}
