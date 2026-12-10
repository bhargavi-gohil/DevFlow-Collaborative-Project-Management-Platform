import { useCallback, useMemo, useState } from 'react';
import { useEffect } from 'react';
import { logout as endSession, restoreSession } from '../../api.js';
import { AuthContext } from './auth-context.js';

export function AuthProvider({ children }) {
  const [session, setSession] = useState(null);
  const [initializing, setInitializing] = useState(true);
  const [authError, setAuthError] = useState('');
  const [signingOut, setSigningOut] = useState(false);

  useEffect(() => {
    let active = true;
    restoreSession()
      .then((restoredSession) => {
        if (active) setSession(restoredSession.user ? restoredSession : null);
      })
      .catch((error) => {
        if (active && error.status !== 401) {
          setAuthError(error.message || 'Could not restore your sign-in session.');
        }
      })
      .finally(() => {
        if (active) setInitializing(false);
      });
    return () => { active = false; };
  }, []);

  const authenticate = useCallback((nextSession) => {
    setSession(nextSession);
    setAuthError('');
  }, []);

  const signOut = useCallback(async () => {
    setSigningOut(true);
    setAuthError('');
    try {
      await endSession();
      setSession(null);
    } catch (error) {
      setAuthError(error.message || 'Could not sign out securely. Please retry.');
    } finally {
      setSigningOut(false);
    }
  }, []);

  const value = useMemo(() => ({
    user: session?.user ?? null,
    initializing,
    authError,
    signingOut,
    authenticate,
    signOut
  }), [session, initializing, authError, signingOut, authenticate, signOut]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
