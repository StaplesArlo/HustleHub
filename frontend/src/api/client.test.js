import { describe, expect, it, vi } from 'vitest';
import { mockApi } from '../test/testUtils.jsx';
import { api, ApiError, setAuthToken, setUnauthorizedHandler } from './client.js';

describe('API client', () => {
  it('sends the token as a Bearer header and returns the data part of the reply', async () => {
    const fetchMock = mockApi({
      'GET /api/v1/gigs': { status: 200, body: { success: true, data: { items: [] } } },
    });
    setAuthToken('abc123');

    const data = await api.get('/gigs');

    expect(data).toEqual({ items: [] });
    const [url, options] = fetchMock.mock.calls[0];
    expect(url).toBe('/api/v1/gigs');
    expect(options.headers.Authorization).toBe('Bearer abc123');
  });

  it('turns a 422 reply into an ApiError that keeps the field messages', async () => {
    mockApi({
      'POST /api/v1/auth/register': {
        status: 422,
        body: {
          success: false,
          message: 'Validation failed.',
          error: { code: 'VALIDATION_FAILED' },
          errors: [{ field: 'email', message: 'Enter a valid email address.' }],
        },
      },
    });

    const error = await api.post('/auth/register', {}).catch((err) => err);

    expect(error).toBeInstanceOf(ApiError);
    expect(error.status).toBe(422);
    expect(error.code).toBe('VALIDATION_FAILED');
    expect(error.fieldErrors).toEqual([{ field: 'email', message: 'Enter a valid email address.' }]);
  });

  it('reports a 401 so the app can sign the user out', async () => {
    mockApi({
      'GET /api/v1/auth/me': {
        status: 401,
        body: { success: false, message: 'The authentication token is invalid or expired.' },
      },
    });
    const onUnauthorized = vi.fn();
    setUnauthorizedHandler(onUnauthorized);

    await expect(api.get('/auth/me')).rejects.toMatchObject({ status: 401 });
    expect(onUnauthorized).toHaveBeenCalledTimes(1);
  });

  it('does not treat a wrong password as an expired session', async () => {
    mockApi({
      'POST /api/v1/auth/login': { status: 401, body: { success: false, message: 'Invalid credentials' } },
    });
    const onUnauthorized = vi.fn();
    setUnauthorizedHandler(onUnauthorized);

    await expect(
      api.post('/auth/login', { email: 'a@example.com', password: 'wrong' }, { skipAuthRedirect: true }),
    ).rejects.toMatchObject({ status: 401, message: 'Invalid credentials' });
    expect(onUnauthorized).not.toHaveBeenCalled();
  });

  it('gives a friendly message when the server cannot be reached', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => {
        throw new TypeError('Failed to fetch');
      }),
    );

    await expect(api.get('/gigs')).rejects.toMatchObject({ status: 0, code: 'NETWORK_ERROR' });
  });
});
