import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import Register from '../Register';
import { api } from '../../api/api';

vi.mock('../../api/api', () => ({
  api: { post: vi.fn() },
}));

const mockNavigate = vi.fn();
vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => mockNavigate };
});

describe('Register page', () => {
  beforeEach(() => vi.clearAllMocks());

  it('renders all required fields', () => {
    render(<MemoryRouter><Register /></MemoryRouter>);
    expect(screen.getByLabelText(/username/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/email/i)).toBeInTheDocument();
    expect(screen.getByLabelText('Password', { exact: true })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Show password' })).toBeInTheDocument();
    expect(screen.getByLabelText(/i am a/i)).toBeInTheDocument();
  });

  it('submits form and navigates on success', async () => {
    api.post.mockResolvedValueOnce({ data: { success: true } });

    render(<MemoryRouter><Register /></MemoryRouter>);

    fireEvent.change(screen.getByLabelText(/username/i), { target: { value: 'testuser' } });
    fireEvent.change(screen.getByLabelText(/email/i), { target: { value: 'test@test.local' } });
    fireEvent.change(screen.getByLabelText('Password', { exact: true }), { target: { value: 'StrongPass123!Aa' } });
    fireEvent.click(screen.getByRole('button', { name: /register/i }));

    await waitFor(() => {
      expect(api.post).toHaveBeenCalledWith('/auth/register', expect.objectContaining({
        username: 'testuser',
        email: 'test@test.local',
      }));
      expect(mockNavigate).toHaveBeenCalledWith('/login', expect.any(Object));
    });
  });

  it('shows duplicate email error from server', async () => {
    api.post.mockRejectedValueOnce({
      response: { data: { message: 'Email is already registered.' } },
    });

    render(<MemoryRouter><Register /></MemoryRouter>);

    fireEvent.change(screen.getByLabelText(/username/i), { target: { value: 'testuser' } });
    fireEvent.change(screen.getByLabelText(/email/i), { target: { value: 'test@test.local' } });
    fireEvent.change(screen.getByLabelText('Password', { exact: true }), { target: { value: 'StrongPass123!Aa' } });
    fireEvent.click(screen.getByRole('button', { name: /register/i }));

    expect(await screen.findByRole('alert')).toHaveTextContent(/already registered/i);
  });
});
