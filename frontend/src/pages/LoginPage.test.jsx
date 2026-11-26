import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { mockApi, renderApp, users } from '../test/testUtils.jsx';

describe('login page', () => {
  it('lets the user show and hide the password', async () => {
    const user = userEvent.setup();
    renderApp('/login');

    const password = await screen.findByLabelText('Password', { exact: true });
    expect(password).toHaveAttribute('type', 'password');

    await user.click(screen.getByRole('button', { name: 'Show password' }));
    expect(password).toHaveAttribute('type', 'text');

    await user.click(screen.getByRole('button', { name: 'Hide password' }));
    expect(password).toHaveAttribute('type', 'password');
  });

  it('asks for both fields without calling the API', async () => {
    const fetchMock = mockApi({});
    const user = userEvent.setup();
    renderApp('/login');

    await user.click(await screen.findByRole('button', { name: 'Log in' }));

    expect(screen.getByRole('alert')).toHaveTextContent('Enter your email and password.');
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('logs in with the typed details and opens the gigs page', async () => {
    const fetchMock = mockApi({
      'POST /api/v1/auth/login': {
        status: 200,
        body: { success: true, data: { token: 'new-token', user: users.client } },
      },
    });
    const user = userEvent.setup();
    renderApp('/login');

    await user.type(await screen.findByLabelText('Email'), 'client@example.com');
    await user.type(screen.getByLabelText('Password', { exact: true }), 'Correct-Horse-9!');
    await user.click(screen.getByRole('button', { name: 'Log in' }));

    expect(await screen.findByRole('heading', { name: 'Browse gigs' })).toBeInTheDocument();
    const [, options] = fetchMock.mock.calls[0];
    expect(JSON.parse(options.body)).toEqual({ email: 'client@example.com', password: 'Correct-Horse-9!' });
  });

  it('shows the server message when the details are wrong', async () => {
    mockApi({
      'POST /api/v1/auth/login': { status: 401, body: { success: false, message: 'Invalid credentials' } },
    });
    const user = userEvent.setup();
    renderApp('/login');

    await user.type(await screen.findByLabelText('Email'), 'client@example.com');
    await user.type(screen.getByLabelText('Password', { exact: true }), 'wrong-password');
    await user.click(screen.getByRole('button', { name: 'Log in' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('Invalid credentials');
    expect(screen.getByRole('heading', { name: 'Log in' })).toBeInTheDocument();
  });
});
