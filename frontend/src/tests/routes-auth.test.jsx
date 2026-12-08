import { describe, expect, it, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { AuthProvider, useAuth } from '../context/AuthContext';
import ProtectedRoute from '../routes/ProtectedRoute';
import RoleRoute from '../routes/RoleRoute';
import api from '../api/client';

vi.mock('../api/client', () => ({
  default: {
    get: vi.fn(),
    post: vi.fn(),
    put: vi.fn(),
    delete: vi.fn(),
    defaults: { baseURL: '/api' },
  },
  getSocketOrigin: () => '/',
  getApiBaseUrl: () => '/api',
  isStaticDemoMode: () => false,
  getSavedBackendUrl: () => '',
  setSavedBackendUrl: vi.fn(),
}));

function StatusProbe() {
  const { user, loading } = useAuth();
  if (loading) return <div>loading</div>;
  return <div>{user ? `user:${user.name}:${user.role}` : 'guest'}</div>;
}

describe('Frontend AuthContext, ProtectedRoute & RoleRoute', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('redirects unauthenticated users from ProtectedRoute to /login', async () => {
    api.get.mockRejectedValueOnce({ response: { status: 401 } });

    render(
      <AuthProvider>
        <MemoryRouter initialEntries={['/dashboard']}>
          <Routes>
            <Route path="/login" element={<div>Login Page</div>} />
            <Route element={<ProtectedRoute />}>
              <Route path="/dashboard" element={<div>Private Dashboard</div>} />
            </Route>
          </Routes>
        </MemoryRouter>
      </AuthProvider>
    );

    await waitFor(() => {
      expect(screen.getByText('Login Page')).toBeInTheDocument();
    });
    expect(screen.queryByText('Private Dashboard')).not.toBeInTheDocument();
  });

  it('loads authenticated user into AuthContext and enforces RoleRoute', async () => {
    api.get.mockResolvedValueOnce({
      data: { user: { _id: 'u1', name: 'Ananya', role: 'participant' } },
    });

    render(
      <AuthProvider>
        <MemoryRouter initialEntries={['/admin']}>
          <StatusProbe />
          <Routes>
            <Route path="/dashboard" element={<div>Participant Dashboard</div>} />
            <Route element={<RoleRoute roles={['organizer']} />}>
              <Route path="/admin" element={<div>Admin Panel</div>} />
            </Route>
          </Routes>
        </MemoryRouter>
      </AuthProvider>
    );

    await waitFor(() => {
      expect(screen.getByText('user:Ananya:participant')).toBeInTheDocument();
      expect(screen.getByText('Participant Dashboard')).toBeInTheDocument();
    });
    expect(screen.queryByText('Admin Panel')).not.toBeInTheDocument();
  });

  it('allows matching role inside RoleRoute', async () => {
    api.get.mockResolvedValueOnce({
      data: { user: { _id: 'u2', name: 'Dr. Priya', role: 'judge' } },
    });

    render(
      <AuthProvider>
        <MemoryRouter initialEntries={['/judge']}>
          <Routes>
            <Route path="/dashboard" element={<div>Participant Dashboard</div>} />
            <Route element={<RoleRoute roles={['judge', 'organizer']} />}>
              <Route path="/judge" element={<div>Judge Portal</div>} />
            </Route>
          </Routes>
        </MemoryRouter>
      </AuthProvider>
    );

    await waitFor(() => {
      expect(screen.getByText('Judge Portal')).toBeInTheDocument();
    });
  });
});
