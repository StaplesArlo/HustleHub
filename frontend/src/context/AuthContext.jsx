import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { api, setAuthToken, setUnauthorizedHandler } from '../api/client.js';

// Login state for the whole app: who is logged in, plus login, register and logout.
//
// Where the token lives: in memory, with a copy in sessionStorage so a page refresh keeps you
// logged in. sessionStorage is cleared when the tab is closed, which matters on shared lab PCs,
// and the token is never put in localStorage, which would keep it indefinitely.

export const TOKEN_STORAGE_KEY = 'hh_token';

const AuthContext = createContext(null);

function readStoredToken() {
  try {
    return sessionStorage.getItem(TOKEN_STORAGE_KEY);
  } catch {
    return null; // storage can be blocked by the browser; the app still works for this visit
  }
}

function storeToken(token) {
  try {
    if (token) sessionStorage.setItem(TOKEN_STORAGE_KEY, token);
    else sessionStorage.removeItem(TOKEN_STORAGE_KEY);
  } catch {
    // ignore: the token is still held in memory
  }
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [notice, setNotice] = useState('');

  // Forget the token and the user. A message is only shown when one is passed in.
  const clearSession = useCallback((message) => {
    setAuthToken(null);
    storeToken(null);
    setUser(null);
    if (message !== undefined) setNotice(message);
  }, []);

  // If any request comes back 401, the token has expired or been revoked: sign out locally.
  useEffect(() => {
    setUnauthorizedHandler(() => clearSession('Your session has expired. Please log in again.'));
    return () => setUnauthorizedHandler(null);
  }, [clearSession]);

  // On page load, restore the session from sessionStorage and ask the API who the token
  // belongs to. The role shown in the app always comes from the server, never from the browser.
  useEffect(() => {
    const token = readStoredToken();
    if (!token) {
      setLoading(false);
      return;
    }
    setAuthToken(token);
    api
      .get('/auth/me')
      .then((data) => setUser(data.user))
      .catch(() => clearSession())
      .finally(() => setLoading(false));
  }, [clearSession]);

  const login = useCallback(async (email, password) => {
    const data = await api.post('/auth/login', { email, password }, { skipAuthRedirect: true });
    setAuthToken(data.token);
    storeToken(data.token);
    setUser(data.user);
    setNotice('');
    return data.user;
  }, []);

  const register = useCallback(
    (details) => api.post('/auth/register', details, { skipAuthRedirect: true }),
    [],
  );

  const logout = useCallback(async () => {
    try {
      await api.post('/auth/logout');
    } catch {
      // sign out locally even if the request fails
    }
    clearSession('');
  }, [clearSession]);

  const value = useMemo(
    () => ({ user, loading, notice, login, register, logout }),
    [user, loading, notice, login, register, logout],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

// Any page or component can call useAuth() to find out who is logged in.
export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used inside <AuthProvider>.');
  return context;
}
