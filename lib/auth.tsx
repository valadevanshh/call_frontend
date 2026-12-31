'use client';

import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { apiFetchJson, setAuthToken } from '@/lib/http-client';

export type WorkspaceSummary = {
  id: string;
  slug: string;
  name: string;
  call_balance_paise: number | null;
  permissions: string[];
};

export type AuthUser = {
  id: string;
  email: string;
  name: string;
  role: 'SUPER_ADMIN' | 'USER';
  workspaces: WorkspaceSummary[];
};

type AuthContextValue = {
  user: AuthUser | null;
  loading: boolean;
  activeSlug: string;
  setActiveSlug: (slug: string) => void;
  refresh: () => Promise<void>;
  login: (email: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
};

const AuthContext = createContext<AuthContextValue | null>(null);
const SLUG_KEY = 'calling_active_workspace';

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [loading, setLoading] = useState(true);
  const [activeSlug, setActiveSlugState] = useState('');

  const setActiveSlug = useCallback((slug: string) => {
    setActiveSlugState(slug);
    if (typeof window !== 'undefined') window.localStorage.setItem(SLUG_KEY, slug);
  }, []);

  const applyUser = useCallback((me: AuthUser) => {
    setUser(me);
    const saved = typeof window !== 'undefined' ? window.localStorage.getItem(SLUG_KEY) || '' : '';
    const valid = me.workspaces.find((w) => w.slug === saved)?.slug || me.workspaces[0]?.slug || '';
    setActiveSlugState(valid);
  }, []);

  const refresh = useCallback(async () => {
    try {
      const me = await apiFetchJson<AuthUser>('/api/me');
      applyUser(me);
    } catch {
      setUser(null);
    } finally {
      setLoading(false);
    }
  }, [applyUser]);

  useEffect(() => {
    let cancelled = false;
    void apiFetchJson<AuthUser>('/api/me')
      .then((me) => {
        if (!cancelled) applyUser(me);
      })
      .catch(() => {
        if (!cancelled) setUser(null);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [applyUser]);

  const login = useCallback(async (email: string, password: string) => {
    const res = await apiFetchJson<{ access_token: string }>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    });
    setAuthToken(res.access_token);
    await refresh();
  }, [refresh]);

  const logout = useCallback(async () => {
    try {
      await apiFetchJson('/api/auth/logout', { method: 'POST' });
    } catch {
      // ignore
    }
    setAuthToken(null);
    setUser(null);
  }, []);

  return (
    <AuthContext.Provider value={{ user, loading, activeSlug, setActiveSlug, refresh, login, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
