// Every request from the React app to our API goes through this file, so the token, the JSON
// handling and the error handling live in one place instead of being repeated in every page.
//
// Pages use it like this:
//   import { api } from '../api/client.js';
//   const data = await api.get('/gigs');               // GET  /api/v1/gigs
//   await api.post('/bookings', { gigId, notes });      // POST /api/v1/bookings
// If the request fails, it throws an ApiError whose message is safe to show on screen.

const API_BASE = '/api/v1';

let authToken = null;
let onUnauthorized = null;

// AuthContext calls this after login and logout.
export function setAuthToken(token) {
  authToken = token;
}

// AuthContext registers what should happen when the API says the token is no longer valid.
export function setUnauthorizedHandler(handler) {
  onUnauthorized = handler;
}

export class ApiError extends Error {
  constructor(status, message, code, fieldErrors = []) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.fieldErrors = fieldErrors;
  }
}

// Used when the server sends no message of its own.
function defaultMessage(status) {
  if (status === 403) return 'You do not have permission to do that.';
  if (status === 404) return 'We could not find what you were looking for.';
  if (status === 429) return 'Too many requests. Please wait a few minutes and try again.';
  if (status >= 500) return 'Something went wrong on the server. Please try again.';
  return 'The request could not be completed.';
}

async function request(method, path, body, options = {}) {
  const headers = { Accept: 'application/json' };
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  if (authToken) headers.Authorization = `Bearer ${authToken}`;

  let response;
  try {
    response = await fetch(`${API_BASE}${path}`, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    throw new ApiError(0, 'Cannot reach the server. Check that the backend is running.', 'NETWORK_ERROR');
  }

  // Read the body as text first, so an empty or non-JSON reply cannot crash the page.
  const text = await response.text();
  let payload = null;
  if (text) {
    try {
      payload = JSON.parse(text);
    } catch {
      payload = null;
    }
  }

  if (!response.ok) {
    // A 401 on any normal request means the session has ended. A failed login also returns
    // 401, which is why the login request opts out with skipAuthRedirect.
    if (response.status === 401 && !options.skipAuthRedirect && onUnauthorized) {
      onUnauthorized();
    }
    throw new ApiError(
      response.status,
      payload?.message || defaultMessage(response.status),
      payload?.error?.code || `HTTP_${response.status}`,
      Array.isArray(payload?.errors) ? payload.errors : [],
    );
  }

  // Our API wraps results as { success: true, data: ... }. If a route returns a plain body
  // instead, the whole body is passed back unchanged. { raw: true } always returns the whole
  // body (api.js uses it for the pages written in the axios style).
  if (!options.raw && payload && typeof payload === 'object' && 'data' in payload) return payload.data;
  return payload;
}

export const api = {
  get: (path, options) => request('GET', path, undefined, options),
  post: (path, body, options) => request('POST', path, body ?? {}, options),
  patch: (path, body, options) => request('PATCH', path, body ?? {}, options),
  del: (path, options) => request('DELETE', path, undefined, options),
};
