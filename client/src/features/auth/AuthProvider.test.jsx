import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { AuthProvider } from './AuthProvider.jsx';
import { useAuth } from './auth-context.js';
import { logout, restoreSession } from '../../api.js';

vi.mock('../../api.js', () => ({
  logout: vi.fn(),
  restoreSession: vi.fn()
}));

function SessionStatus() {
  const { user, initializing, authError, signOut } = useAuth();
  return (
    <div>
      <p>{initializing ? 'Loading session' : user ? `Signed in as ${user.name}` : 'Signed out'}</p>
      {authError && <p role="alert">{authError}</p>}
      {user && <button onClick={signOut} type="button">Sign out</button>}
    </div>
  );
}

describe('AuthProvider', () => {
  afterEach(() => {
    cleanup();
    vi.clearAllMocks();
  });

  it('restores a user from the HttpOnly-cookie session endpoint', async () => {
    restoreSession.mockResolvedValue({ user: { id: 'user-1', name: 'Ada' } });
    render(<AuthProvider><SessionStatus /></AuthProvider>);

    expect(await screen.findByText('Signed in as Ada')).toBeInTheDocument();
    expect(restoreSession).toHaveBeenCalledOnce();
  });

  it('clears the session after server logout succeeds', async () => {
    restoreSession.mockResolvedValue({ user: { id: 'user-1', name: 'Ada' } });
    logout.mockResolvedValue({ success: true });
    render(<AuthProvider><SessionStatus /></AuthProvider>);
    await screen.findByText('Signed in as Ada');

    await userEvent.click(screen.getByRole('button', { name: 'Sign out' }));
    expect(await screen.findByText('Signed out')).toBeInTheDocument();
  });

  it('surfaces logout failures instead of pretending the cookie was cleared', async () => {
    restoreSession.mockResolvedValue({ user: { id: 'user-1', name: 'Ada' } });
    logout.mockRejectedValue(new Error('Network unavailable'));
    render(<AuthProvider><SessionStatus /></AuthProvider>);
    await screen.findByText('Signed in as Ada');

    await userEvent.click(screen.getByRole('button', { name: 'Sign out' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Network unavailable');
    expect(screen.getByText('Signed in as Ada')).toBeInTheDocument();
  });
});
