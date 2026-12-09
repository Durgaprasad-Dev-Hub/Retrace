export class ApiError extends Error {
  constructor(message, status, issues) { super(message); this.status = status; this.issues = issues; }
}
const csrf = () => document.cookie.split('; ').find((c) => c.startsWith('csrf='))?.split('=')[1];

export async function api(path, { method = 'GET', body, form } = {}) {
  const headers = {};
  if (method !== 'GET') {
    if (!csrf()) await fetch('/api/auth/csrf', { credentials: 'include' });
    headers['x-csrf-token'] = csrf() || '';
  }
  if (body) headers['content-type'] = 'application/json';
  let res;
  try {
    res = await fetch(`/api${path}`, { method, headers, credentials: 'include', body: form || (body ? JSON.stringify(body) : undefined) });
  } catch {
    throw new ApiError('Cannot reach the server. Check your connection and try again.', 0);
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new ApiError(data.error || 'Request failed.', res.status, data.issues);
  return data;
}
