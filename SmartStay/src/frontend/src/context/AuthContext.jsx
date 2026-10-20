import { useEffect, useState } from 'react';
import { AuthContext } from './useAuth';
import { IS_DEMO, normalizeUser, request } from '../services/api';
import { DEMO_OWNER } from '../services/demo';

export function AuthProvider({ children }) {
  const [session, setSession] = useState(() => ({
    token: null,
    user: IS_DEMO && sessionStorage.getItem('smartstay-demo-owner') ? DEMO_OWNER : null,
    ready: IS_DEMO || !localStorage.getItem('smartstay_token'),
  }));

  useEffect(() => {
    const token = localStorage.getItem('smartstay_token');
    if (IS_DEMO || !token) return;
    let active = true;
    // Verify the stored token before reopening protected pages.
    request('/auth/me', { token }).then(result => {
      if (active) setSession({ token, user: normalizeUser(result), ready: true });
    }).catch(() => {
      if (!active) return;
      localStorage.removeItem('smartstay_token');
      localStorage.removeItem('smartstay_user');
      setSession({ token: null, user: null, ready: true });
    });
    return () => { active = false; };
  }, []);

  function login(token, userData) {
    if (IS_DEMO) throw new Error('Demo mode uses Try owner view on the Home page. Switch to API mode for real sign-in.');
    const user = normalizeUser(userData);
    localStorage.setItem('smartstay_token', token);
    localStorage.setItem('smartstay_user', JSON.stringify(userData));
    setSession({ token, user, ready: true });
  }
  function logout() {
    localStorage.removeItem('smartstay_token');
    localStorage.removeItem('smartstay_user');
    sessionStorage.removeItem('smartstay-demo-owner');
    setSession({ token: null, user: null, ready: true });
  }
  function demoSignIn() {
    if (!IS_DEMO) return;
    sessionStorage.setItem('smartstay-demo-owner', 'true');
    setSession({ token: null, user: DEMO_OWNER, ready: true });
  }
  return <AuthContext.Provider value={{ ...session, isAuthenticated: Boolean(session.user), login, logout, signOut: logout, demoSignIn }}>
    {children}
  </AuthContext.Provider>;
}
