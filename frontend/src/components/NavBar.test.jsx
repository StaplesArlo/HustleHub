import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { TOKEN_STORAGE_KEY } from '../context/AuthContext.jsx';
import { mockApi, renderApp, signInAs, users } from '../test/testUtils.jsx';

describe('navigation bar', () => {
  it('shows freelancer links to a freelancer only', async () => {
    mockApi(signInAs(users.freelancer));
    renderApp('/bookings');
    expect(await screen.findByRole('link', { name: 'Income and tax' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'My gigs' })).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Users' })).not.toBeInTheDocument();
  });

  it('hides freelancer and admin links from a client', async () => {
    mockApi(signInAs(users.client));
    renderApp('/bookings');
    expect(await screen.findByText('client_one (client)')).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Income and tax' })).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Users' })).not.toBeInTheDocument();
  });

  it('logs out, forgets the token and returns to the login page', async () => {
    const fetchMock = mockApi({
      ...signInAs(users.client),
      'POST /api/v1/auth/logout': { status: 200, body: { success: true } },
    });
    const user = userEvent.setup();
    renderApp('/bookings');

    await user.click(await screen.findByRole('button', { name: 'Log out' }));

    expect(await screen.findByRole('heading', { name: 'Log in' })).toBeInTheDocument();
    expect(sessionStorage.getItem(TOKEN_STORAGE_KEY)).toBeNull();
    const calls = fetchMock.mock.calls.map(([url, options]) => `${options.method} ${url}`);
    expect(calls).toContain('POST /api/v1/auth/logout');
  });
});
