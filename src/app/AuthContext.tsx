import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import type { Session } from '@supabase/supabase-js';
import { isSupabaseConfigured, supabase } from '../lib/supabase';
import type { MyPermissionsResult, PermissionKey, RoleCode } from '../lib/database.types';

interface AuthContextValue {
  session: Session | null;
  access: MyPermissionsResult | null;
  loading: boolean;
  accessError: string | null;
  isConfigured: boolean;
  hasPermission: (key: PermissionKey) => boolean;
  hasAnyPermission: (keys: PermissionKey[]) => boolean;
  isRole: (role: RoleCode) => boolean;
  refreshPermissions: () => Promise<MyPermissionsResult | null>;
  signIn: (email: string, password: string) => Promise<{ error: string | null }>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [access, setAccess] = useState<MyPermissionsResult | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [accessError, setAccessError] = useState<string | null>(null);
  const activeUserIdRef = useRef<string | null>(null);
  const lastRefreshRef = useRef<number>(0);

  const fetchMyPermissions = useCallback(async (expectedUserId?: string): Promise<MyPermissionsResult | null> => {
    if (!isSupabaseConfigured) {
      setAccess(null);
      setAccessError(null);
      return null;
    }

    const { data, error } = await supabase.rpc('my_permissions');
    // Hindari race condition saat user sudah logout/berganti akun
    if (expectedUserId && activeUserIdRef.current !== expectedUserId) {
      return null;
    }

    if (error) {
      setAccessError('Gagal memuat hak akses pengguna. Coba muat ulang halaman.');
      return null;
    }

    const parsed = data as MyPermissionsResult;
    setAccess(parsed);
    setAccessError(null);
    lastRefreshRef.current = Date.now();
    return parsed;
  }, []);

  useEffect(() => {
    if (!isSupabaseConfigured) {
      setLoading(false);
      return;
    }

    let mounted = true;

    const bootstrap = async () => {
      try {
        const { data } = await supabase.auth.getSession();
        if (!mounted) return;
        const currentSession = data.session;
        setSession(currentSession);
        activeUserIdRef.current = currentSession?.user.id ?? null;

        if (currentSession) {
          await fetchMyPermissions(currentSession.user.id);
        } else {
          setAccess(null);
        }
      } finally {
        if (mounted) setLoading(false);
      }
    };

    void bootstrap();

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      if (!mounted) return;
      const prevUserId = activeUserIdRef.current;
      const nextUserId = nextSession?.user.id ?? null;
      activeUserIdRef.current = nextUserId;
      setSession(nextSession);

      if (!nextSession) {
        setAccess(null);
        setAccessError(null);
        setLoading(false);
        return;
      }

      if (prevUserId !== nextUserId) {
        setAccess(null);
        setLoading(true);
      }

      void fetchMyPermissions(nextSession.user.id).finally(() => {
        if (mounted) setLoading(false);
      });
    });

    // Proteksi BFCache (F01/Q01): jika halaman dipulihkan dari Back-Forward Cache setelah logout,
    // verifikasi ulang sesi aktual dari Supabase agar data privat tidak pernah tampil kembali.
    const handlePageShow = (event: PageTransitionEvent) => {
      if (!event.persisted) return;
      void supabase.auth.getSession().then(({ data }) => {
        if (!mounted) return;
        const freshSession = data.session;
        activeUserIdRef.current = freshSession?.user.id ?? null;
        setSession(freshSession);
        if (!freshSession) {
          setAccess(null);
          setAccessError(null);
          if (window.location.pathname !== '/login') {
            window.location.replace('/login');
          }
        } else {
          void fetchMyPermissions(freshSession.user.id);
        }
      });
    };

    window.addEventListener('pageshow', handlePageShow);

    return () => {
      mounted = false;
      window.removeEventListener('pageshow', handlePageShow);
      subscription.unsubscribe();
    };
  }, [fetchMyPermissions]);

  // Muat ulang izin saat tab kembali fokus (sesuai docs/RBAC.md)
  useEffect(() => {
    if (!session || !isSupabaseConfigured) return;

    const handleFocus = () => {
      if (document.visibilityState && document.visibilityState !== 'visible') return;
      if (Date.now() - lastRefreshRef.current < 1500) return;
      void fetchMyPermissions(session.user.id);
    };

    window.addEventListener('focus', handleFocus);
    document.addEventListener('visibilitychange', handleFocus);
    return () => {
      window.removeEventListener('focus', handleFocus);
      document.removeEventListener('visibilitychange', handleFocus);
    };
  }, [session, fetchMyPermissions]);

  const signIn = useCallback(async (email: string, password: string) => {
    if (!isSupabaseConfigured) {
      return { error: 'Konfigurasi Supabase belum diisi pada file .env.local.' };
    }
    const { data, error } = await supabase.auth.signInWithPassword({
      email: email.trim(),
      password,
    });
    if (error || !data.session) {
      // Pesan gagal umum sesuai PRD F01 (tidak membocorkan apakah email terdaftar)
      return { error: 'Email atau kata sandi tidak valid. Periksa kembali kredensial Anda.' };
    }
    activeUserIdRef.current = data.session.user.id;
    setSession(data.session);
    await fetchMyPermissions(data.session.user.id);
    return { error: null };
  }, [fetchMyPermissions]);

  const signOut = useCallback(async () => {
    activeUserIdRef.current = null;
    setAccess(null);
    setAccessError(null);
    setSession(null);
    try {
      sessionStorage.clear();
    } catch {
      // Abaikan jika sessionStorage tidak tersedia
    }
    if (isSupabaseConfigured) {
      await supabase.auth.signOut();
    }
  }, []);

  const permissionSet = useMemo(
    () => new Set<PermissionKey>(access?.has_profile ? access.permissions : []),
    [access],
  );

  const hasPermission = useCallback(
    (key: PermissionKey) => permissionSet.has(key),
    [permissionSet],
  );

  const hasAnyPermission = useCallback(
    (keys: PermissionKey[]) => keys.some((k) => permissionSet.has(k)),
    [permissionSet],
  );

  const isRole = useCallback(
    (role: RoleCode) => Boolean(access?.has_profile && access.role_code === role),
    [access],
  );

  const refreshPermissions = useCallback(async () => {
    if (!session) return null;
    return fetchMyPermissions(session.user.id);
  }, [session, fetchMyPermissions]);

  const value = useMemo<AuthContextValue>(
    () => ({
      session,
      access,
      loading,
      accessError,
      isConfigured: isSupabaseConfigured,
      hasPermission,
      hasAnyPermission,
      isRole,
      refreshPermissions,
      signIn,
      signOut,
    }),
    [
      session,
      access,
      loading,
      accessError,
      hasPermission,
      hasAnyPermission,
      isRole,
      refreshPermissions,
      signIn,
      signOut,
    ],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

// eslint-disable-next-line react-refresh/only-export-components
export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth harus digunakan di dalam AuthProvider');
  }
  return ctx;
}
