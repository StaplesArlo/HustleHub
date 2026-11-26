import { screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { mockApi, renderApp, signInAs, users } from '../test/testUtils.jsx';

const transactions = [
  {
    id: 't1',
    reference: 'HH-7K2P9Q',
    amount: 6250,
    status: 'completed',
    createdAt: '2026-09-28T10:00:00.000Z',
    gig: { id: 'g1', title: 'Logo design' },
    client: { id: 'c1', username: 'client_one' },
    freelancer: { id: 'f1', username: 'freelancer_one' },
  },
];

describe('payments page', () => {
  it('lists a client payment with the freelancer it went to', async () => {
    mockApi({
      ...signInAs(users.client),
      'GET /api/v1/transactions': { status: 200, body: { success: true, data: { items: transactions } } },
    });
    renderApp('/transactions');

    expect(await screen.findByRole('heading', { name: 'My payments' })).toBeInTheDocument();
    const row = await screen.findByRole('row', { name: /HH-7K2P9Q/ });
    expect(row).toHaveTextContent('Logo design');
    expect(row).toHaveTextContent('freelancer_one');
    expect(row).toHaveTextContent('R6 250.00');
  });

  it('labels the list for a freelancer and shows the client instead', async () => {
    mockApi({
      ...signInAs(users.freelancer),
      'GET /api/v1/transactions': { status: 200, body: { success: true, data: transactions } },
    });
    renderApp('/transactions');

    expect(await screen.findByRole('heading', { name: 'Payments received' })).toBeInTheDocument();
    expect(await screen.findByRole('row', { name: /client_one/ })).toBeInTheDocument();
  });

  it('says so when there are no payments yet', async () => {
    mockApi({
      ...signInAs(users.client),
      'GET /api/v1/transactions': { status: 200, body: { success: true, data: { items: [] } } },
    });
    renderApp('/transactions');

    expect(await screen.findByText('No payments yet.')).toBeInTheDocument();
  });
});
