import { render } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { vi } from 'vitest';
import App from '../App.jsx';
import { AuthProvider, TOKEN_STORAGE_KEY } from '../context/AuthContext.jsx';

// Shared helpers for the frontend tests. The tests never talk to the real backend: fetch is
// replaced with a fake that answers from a table, for example
//   mockApi({ 'GET /api/v1/auth/me': { status: 200, body: { success: true, data: { user } } } })
export function mockApi(routes) {
  const fetchMock = vi.fn(async (url, options = {}) => {
    const key = `${options.method || 'GET'} ${url}`;
    const route = routes[key];
    const status = route ? (route.status ?? 200) : 404;
    const body = route ? (route.body ?? {}) : { success: false, message: `No mock for ${key}` };
    return new Response(JSON.stringify(body), {
      status,
      headers: { 'Content-Type': 'application/json' },
    });
  });
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
}

export const users = {
  client: { id: 'c1', username: 'client_one', email: 'client@example.com', role: 'client' },
  freelancer: { id: 'f1', username: 'freelancer_one', email: 'freelancer@example.com', role: 'freelancer' },
  admin: { id: 'a1', username: 'admin', email: 'admin@example.com', role: 'admin' },
};

// Starts the app as if this user had already logged in earlier in the same browser tab.
// Returns the fake /auth/me answer to include in mockApi(...).
export function signInAs(user) {
  sessionStorage.setItem(TOKEN_STORAGE_KEY, 'test-token');
  return { 'GET /api/v1/auth/me': { status: 200, body: { success: true, data: { user } } } };
}

// Renders the whole app at the given URL, the same way main.jsx does in the browser.
export function renderApp(path) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <AuthProvider>
        <App />
      </AuthProvider>
    </MemoryRouter>,
  );
}
