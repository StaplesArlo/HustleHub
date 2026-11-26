import { screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { noIncomeTax } from '../test/taxFixtures.js';
import { mockApi, renderApp, signInAs, users } from '../test/testUtils.jsx';

const incomeReply = {
  'GET /api/v1/income/summary': {
    status: 200,
    body: { success: true, data: { totalEarned: 0, paidBookings: 0, byGig: [], byMonth: [] } },
  },
  'GET /api/v1/income/tax': { status: 200, body: { success: true, data: noIncomeTax } },
};

describe('page protection', () => {
  it('sends a visitor who is not logged in to the login page', async () => {
    mockApi({});
    renderApp('/gigs');
    expect(await screen.findByRole('heading', { name: 'Log in' })).toBeInTheDocument();
  });

  it('shows "Access denied" when a client opens a freelancer page', async () => {
    mockApi(signInAs(users.client));
    renderApp('/freelancer/income');
    expect(await screen.findByRole('heading', { name: 'Access denied' })).toBeInTheDocument();
  });

  it('lets a freelancer open the income page', async () => {
    mockApi({ ...signInAs(users.freelancer), ...incomeReply });
    renderApp('/freelancer/income');
    expect(await screen.findByRole('heading', { name: 'Income and tax' })).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Access denied' })).not.toBeInTheDocument();
  });

  it('keeps the admin page away from freelancers', async () => {
    mockApi(signInAs(users.freelancer));
    renderApp('/admin/users');
    expect(await screen.findByRole('heading', { name: 'Access denied' })).toBeInTheDocument();
  });
});

describe('unknown addresses', () => {
  it('shows "Page not found" with a way back to the gigs', async () => {
    mockApi({});
    renderApp('/this-page-does-not-exist');
    expect(await screen.findByRole('heading', { name: 'Page not found' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Back to gigs' })).toHaveAttribute('href', '/gigs');
  });
});
