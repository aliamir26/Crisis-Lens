// Thin wrapper around fetch for the Crisis Lens API.
// VITE_API_URL is PUBLIC (it ends up in the browser bundle). Never put a secret in a VITE_ variable.
const BASE = import.meta.env.VITE_API_URL || '';

export class ApiError extends Error {
  constructor(status, message) { super(message); this.status = status; }
}

export const getToken = () => sessionStorage.getItem('cl_token');

export async function api(method, path, body, { timeout = 20000, auth = true } = {}) {
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), timeout);
  let res;
  try {
    res = await fetch(BASE + '/api' + path, {
      method, signal: ctl.signal,
      headers: { ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}), ...(auth && getToken() ? { Authorization: 'Bearer ' + getToken() } : {}) },
      body: body !== undefined ? JSON.stringify(body) : undefined
    });
  } catch {
    throw new ApiError(0, 'Cannot reach the server. Check the connection and try again.');
  } finally { clearTimeout(timer); }
  let json = null;
  try { json = await res.json(); } catch { /* no body */ }
  // A proxy or host answering without our JSON (bad gateway, sleeping server) means the API itself is not reachable.
  if (!res.ok && !json) throw new ApiError(0, 'Cannot reach the server. Check the connection and try again.');
  if (!res.ok) throw new ApiError(res.status, (json && json.message) || 'Something went wrong on our side. Try again in a moment.');
  return json;
}
