import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import type { AuthUser, LoginResponse, Office, PageTreeNode } from '../types/api';
import { api, registerAuthCallbacks, setAccessToken, setSelectedOfficeId } from '../lib/api';

interface AuthContextValue {
  user: AuthUser | null;
  authorizedPages: PageTreeNode[];
  offices: Office[];
  activeOfficeId: number;
  isLoading: boolean;
  login: (email: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
  switchOffice: (officeId: number) => Promise<void>;
  refreshOffices: () => Promise<void>;
  refreshPageTree: () => Promise<void>;
  markPasswordChanged: () => void;
  getPermission: (pageKey: string) => PageTreeNode | undefined;
}

const AuthContext = createContext<AuthContextValue | null>(null);

function findNode(nodes: PageTreeNode[], key: string): PageTreeNode | undefined {
  for (const n of nodes) {
    if (n.pageKey === key) return n;
    const found = findNode(n.children, key);
    if (found) return found;
  }
  return undefined;
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [authorizedPages, setAuthorizedPages] = useState<PageTreeNode[]>([]);
  const [offices, setOffices] = useState<Office[]>([]);
  const [activeOfficeId, setActiveOfficeId] = useState<number>(0);
  const [isLoading, setIsLoading] = useState(true);

  const loadOffices = useCallback(async () => {
    try {
      const res = await api.get<Office[]>('/offices');
      setOffices(res.data);
    } catch {
      setOffices([]);
    }
  }, []);

  const refreshPageTree = useCallback(async () => {
    const res = await api.get<PageTreeNode[]>('/pages/authorized-tree');
    setAuthorizedPages(res.data);
  }, []);

  const applyLoginData = useCallback((data: LoginResponse) => {
    setAccessToken(data.accessToken);
    setUser(data.user);
    setAuthorizedPages(data.authorizedPages);
    const defaultOffice = data.user.roleId === 1 ? 0 : data.user.officeId;
    setActiveOfficeId(defaultOffice);
    setSelectedOfficeId(defaultOffice);
  }, []);

  useEffect(() => {
    registerAuthCallbacks(
      (data) => applyLoginData(data),
      () => {
        setAccessToken(null);
        setUser(null);
        setAuthorizedPages([]);
        setOffices([]);
      }
    );

    // Attempt silent session restore via HttpOnly refresh cookie
    api
      .post<LoginResponse>('/auth/refresh')
      .then(async (res) => {
        applyLoginData(res.data);
        await loadOffices();
      })
      .catch(() => {
        setAccessToken(null);
      })
      .finally(() => setIsLoading(false));
  }, [applyLoginData, loadOffices]);

  const login = async (email: string, password: string) => {
    const res = await api.post<LoginResponse>('/auth/login', { email, password });
    applyLoginData(res.data);
    await loadOffices();
  };

  const logout = useCallback(async () => {
    try {
      await api.post('/auth/logout');
    } catch {
      // Ignore network/401 errors during forced/idle logout
    } finally {
      setAccessToken(null);
      setUser(null);
      setAuthorizedPages([]);
      setOffices([]);
      setSelectedOfficeId(0);
    }
  }, []);

  // Automatic 15-minute inactivity session logout
  useEffect(() => {
    if (!user) return;
    const IDLE_TIMEOUT_MS = 15 * 60 * 1000;
    let timer: ReturnType<typeof setTimeout>;

    const resetTimer = () => {
      clearTimeout(timer);
      timer = setTimeout(() => {
        void logout();
      }, IDLE_TIMEOUT_MS);
    };

    const events: (keyof WindowEventMap)[] = [
      'mousemove',
      'mousedown',
      'keydown',
      'scroll',
      'touchstart',
      'click',
    ];
    events.forEach((ev) => window.addEventListener(ev, resetTimer, { passive: true }));
    resetTimer();

    return () => {
      clearTimeout(timer);
      events.forEach((ev) => window.removeEventListener(ev, resetTimer));
    };
  }, [user, logout]);

  const switchOffice = async (officeId: number) => {
    if (user?.roleId !== 1) return;
    setActiveOfficeId(officeId);
    setSelectedOfficeId(officeId);
    await refreshPageTree();
  };

  const getPermission = useCallback(
    (pageKey: string) => findNode(authorizedPages, pageKey),
    [authorizedPages]
  );

  const markPasswordChanged = useCallback(() => {
    setUser((prev) => (prev ? { ...prev, mustChangePassword: false } : prev));
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        authorizedPages,
        offices,
        activeOfficeId,
        isLoading,
        login,
        logout,
        switchOffice,
        refreshOffices: loadOffices,
        refreshPageTree,
        markPasswordChanged,
        getPermission,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
