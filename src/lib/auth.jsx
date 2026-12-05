import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { api, tokenStore } from './api';

const AuthCtx = createContext(null);

export function AuthProvider({ children }) {
  const [state, setState] = useState({ loading: !!tokenStore.get(), user: null, flat: null });

  const refresh = useCallback(async () => {
    if (!tokenStore.get()) return setState({ loading: false, user: null, flat: null });
    try {
      const { user, flat } = await api('/me');
      setState({ loading: false, user, flat });
    } catch {
      tokenStore.set(null);
      setState({ loading: false, user: null, flat: null });
    }
  }, []);

  useEffect(() => {
    refresh();
    const out = () => setState({ loading: false, user: null, flat: null });
    window.addEventListener('hrms:logout', out);
    return () => window.removeEventListener('hrms:logout', out);
  }, [refresh]);

  const signIn = async (path, body) => {
    const { token } = await api(path, { method: 'POST', body });
    tokenStore.set(token);
    await refresh();
  };
  const signOut = () => { tokenStore.set(null); setState({ loading: false, user: null, flat: null }); };

  return <AuthCtx.Provider value={{ ...state, refresh, signIn, signOut, setUser: (user) => setState((s) => ({ ...s, user })) }}>{children}</AuthCtx.Provider>;
}

export const useAuth = () => useContext(AuthCtx);
