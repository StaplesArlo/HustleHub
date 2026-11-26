import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { mockApi, renderApp, signInAs, users } from '../test/testUtils.jsx';

const gig = {
  _id: 'g1',
  title: 'Logo design',
  description: 'A clean, modern logo with three revisions included.',
  category: 'design',
  price: 850,
  deliveryTime: 3,
  isActive: true,
  freelancer: { _id: 'f1', username: 'freelancer_one' },
};

const browseReply = (gigs) => ({ status: 200, body: { success: true, data: { gigs, pagination: { total: gigs.length } } } });

describe('browse gigs', () => {
  it('lists the gigs the API returns', async () => {
    mockApi({ ...signInAs(users.client), 'GET /api/v1/gigs': browseReply([gig]) });
    renderApp('/gigs');

    expect(await screen.findByText('Logo design')).toBeInTheDocument();
    expect(screen.getByText('R850.00')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'View Logo design' })).toHaveAttribute('href', '/gigs/g1');
  });

  it('searches by text and category', async () => {
    const fetchMock = mockApi({
      ...signInAs(users.client),
      'GET /api/v1/gigs': browseReply([]),
      'GET /api/v1/gigs?q=logo&category=design': browseReply([gig]),
    });
    const user = userEvent.setup();
    renderApp('/gigs');

    expect(await screen.findByText('No gigs match your search yet.')).toBeInTheDocument();
    await user.type(screen.getByLabelText('Search'), 'logo');
    await user.selectOptions(screen.getByLabelText('Category'), 'design');
    await user.click(screen.getByRole('button', { name: 'Search' }));

    expect(await screen.findByText('Logo design')).toBeInTheDocument();
    const urls = fetchMock.mock.calls.map(([url]) => url);
    expect(urls).toContain('/api/v1/gigs?q=logo&category=design');
  });
});

describe('gig details', () => {
  it('offers a client the booking button but not edit or delete', async () => {
    mockApi({ ...signInAs(users.client), 'GET /api/v1/gigs/g1': { status: 200, body: { success: true, data: { gig } } } });
    renderApp('/gigs/g1');

    expect(await screen.findByRole('heading', { name: 'Logo design' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Book this gig' })).toHaveAttribute('href', '/gigs/g1/book');
    expect(screen.queryByRole('link', { name: 'Edit' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Delete' })).not.toBeInTheDocument();
  });

  it('lets the owner delete the gig after confirming', async () => {
    const fetchMock = mockApi({
      ...signInAs(users.freelancer),
      'GET /api/v1/gigs/g1': { status: 200, body: { success: true, data: { gig } } },
      'DELETE /api/v1/gigs/g1': { status: 200, body: { success: true, data: { gig: { ...gig, isActive: false } } } },
      'GET /api/v1/gigs/mine': { status: 200, body: { success: true, data: { gigs: [{ ...gig, isActive: false }] } } },
    });
    const user = userEvent.setup();
    renderApp('/gigs/g1');

    expect(screen.queryByRole('link', { name: 'Book this gig' })).not.toBeInTheDocument();
    await user.click(await screen.findByRole('button', { name: 'Delete' }));
    await user.click(screen.getByRole('button', { name: 'Yes, delete' }));

    expect(await screen.findByRole('heading', { name: 'My gigs' })).toBeInTheDocument();
    expect(await screen.findByText('Deleted')).toBeInTheDocument();
    const calls = fetchMock.mock.calls.map(([url, options]) => `${options.method} ${url}`);
    expect(calls).toContain('DELETE /api/v1/gigs/g1');
  });
});

describe('gig form', () => {
  it('checks the fields before anything is sent', async () => {
    const fetchMock = mockApi(signInAs(users.freelancer));
    const user = userEvent.setup();
    renderApp('/freelancer/gigs/new');

    await user.click(await screen.findByRole('button', { name: 'Create gig' }));

    expect(screen.getByText('Title must be between 3 and 100 characters.')).toBeInTheDocument();
    expect(screen.getByText('Choose a category.')).toBeInTheDocument();
    const posts = fetchMock.mock.calls.filter(([, options]) => options.method === 'POST');
    expect(posts).toHaveLength(0);
  });

  it('creates the gig and opens it', async () => {
    const fetchMock = mockApi({
      ...signInAs(users.freelancer),
      'POST /api/v1/gigs': { status: 201, body: { success: true, data: { gig } } },
      'GET /api/v1/gigs/g1': { status: 200, body: { success: true, data: { gig } } },
    });
    const user = userEvent.setup();
    renderApp('/freelancer/gigs/new');

    await user.type(await screen.findByLabelText('Title'), 'Logo design');
    await user.type(screen.getByLabelText('Description'), 'A clean, modern logo with three revisions included.');
    await user.selectOptions(screen.getByLabelText('Category'), 'design');
    await user.type(screen.getByLabelText('Price (Rands)'), '850');
    await user.type(screen.getByLabelText('Delivery time (days)'), '3');
    await user.click(screen.getByRole('button', { name: 'Create gig' }));

    expect(await screen.findByRole('heading', { name: 'Logo design' })).toBeInTheDocument();
    const post = fetchMock.mock.calls.find(([, options]) => options.method === 'POST');
    expect(JSON.parse(post[1].body)).toEqual({
      title: 'Logo design',
      description: 'A clean, modern logo with three revisions included.',
      category: 'design',
      price: 850,
      deliveryTime: 3,
    });
  });
});
