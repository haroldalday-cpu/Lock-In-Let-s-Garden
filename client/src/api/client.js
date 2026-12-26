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

// While the free server wakes up, the proxy can answer 502/503/504 for a while.
const WAKING_STATUSES = [502, 503, 504];
const RETRIES = 4;
const RETRY_DELAY = 4000;

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

export async function api(path, { method = 'GET', body } = {}) {
  const request = () =>
    fetch(`/api${path}`, {
      method,
      headers: body === undefined ? undefined : { 'Content-Type': 'application/json' },
      body: body === undefined ? undefined : JSON.stringify(body),
    });

  // Only reads are retried: repeating a write the server may already have done is unsafe.
  const attempts = method === 'GET' ? RETRIES + 1 : 1;
  let res;
  for (let attempt = 1; attempt <= attempts; attempt += 1) {
    try {
      res = await request();
      if (!WAKING_STATUSES.includes(res.status) || attempt === attempts) break;
    } catch {
      if (attempt === attempts) {
        throw new ApiError(0, 'Could not reach the server. Check your connection and try again.');
      }
    }
    await wait(RETRY_DELAY);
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
