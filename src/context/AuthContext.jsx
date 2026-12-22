import { createContext, useContext, useState, useCallback } from 'react';

// Your backend has no authentication yet, so a "session" is just
// { role: 'customer' | 'vendor' | 'admin', id, name }.
//
// It is kept in sessionStorage, which belongs to ONE browser tab.
// (localStorage is shared by every tab, so logging in as admin in one tab
//  used to turn the customer and vendor tabs into admin too.)
// When you add JWT later, only this file and src/api/client.js need to change.
const AuthContext = createContext(null);
const KEY = 'marketsphere.session';

function load() {
  try {
    return JSON.parse(sessionStorage.getItem(KEY)) || null;
  } catch {
    return null;
  }
}

export function AuthProvider({ children }) {
  const [session, setSession] = useState(load);

  const login = useCallback((s) => {
    sessionStorage.setItem(KEY, JSON.stringify(s));
    setSession(s);
  }, []);

  const logout = useCallback(() => {
    sessionStorage.removeItem(KEY);
    setSession(null);
  }, []);

  return <AuthContext.Provider value={{ session, login, logout }}>{children}</AuthContext.Provider>;
}

export const useAuth = () => useContext(AuthContext);