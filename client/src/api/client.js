// All requests to the server go through `api()`. During development Vite forwards /api to
// Express; when deployed, Vercel does the same, so the session cookie is always first-party.

export class ApiError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

const unauthorizedListeners = new Set();

/** Called whenever the server says the session is gone (401). Returns an unsubscribe. */
export function onUnauthorized(listener) {
  unauthorizedListeners.add(listener);
  return () => unauthorizedListeners.delete(listener);
}

export async function api(path, { method = 'GET', body } = {}) {
  let res;
  try {
    res = await fetch(`/api${path}`, {
      method,
      headers: body === undefined ? undefined : { 'Content-Type': 'application/json' },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    throw new ApiError(0, 'Could not reach the server. Check your connection and try again.');
  }

  const data = res.status === 204 ? null : await res.json().catch(() => null);

  if (!res.ok) {
    if (res.status === 401 && path !== '/auth/login') {
      unauthorizedListeners.forEach((listener) => listener());
    }
    throw new ApiError(res.status, data?.error ?? `Request failed (${res.status})`);
  }
  return data;
}
