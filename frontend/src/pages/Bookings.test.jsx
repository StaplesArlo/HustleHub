import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import Bookings from './Bookings.jsx';
import { api } from '../api/api.js';
import { useAuth } from '../context/AuthContext.jsx';

vi.mock('../api/api.js', () => ({
  api: { get: vi.fn(), patch: vi.fn() },
}));
vi.mock('../context/AuthContext.jsx', () => ({ useAuth: vi.fn() }));

const pending = {
  _id: 'booking1',
  gigTitle: 'Secure API review',
  price: 900,
  status: 'pending',
  createdAt: '2026-11-04T10:00:00.000Z',
};

describe('booking decisions', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.spyOn(window, 'confirm').mockReturnValue(true);
    api.get.mockResolvedValue({ data: { data: [pending] } });
    api.patch.mockResolvedValue({ data: { success: true } });
  });

  it('shows accept and reject only to a freelancer and calls the accept endpoint', async () => {
    useAuth.mockReturnValue({ user: { role: 'freelancer' } });
    render(<MemoryRouter><Bookings /></MemoryRouter>);

    fireEvent.click(await screen.findByRole('button', { name: 'Accept' }));

    await waitFor(() => {
      expect(api.patch).toHaveBeenCalledWith('/bookings/booking1/accept');
    });
    expect(screen.getByRole('button', { name: 'Reject' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Cancel' })).not.toBeInTheDocument();
  });

  it('does not let a client see freelancer decision controls', async () => {
    useAuth.mockReturnValue({ user: { role: 'client' } });
    render(<MemoryRouter><Bookings /></MemoryRouter>);

    expect(await screen.findByText('Secure API review')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Cancel' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Accept' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Reject' })).not.toBeInTheDocument();
  });
});
