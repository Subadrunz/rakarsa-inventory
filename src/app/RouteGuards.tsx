import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from './AuthContext';
import type { PermissionKey } from '../lib/database.types';
import { AccessDeniedPage, NoProfilePage } from '../features/auth/StatusPages';

export function RequireAuth() {
  const { session, access, loading, accessError, refreshPermissions } = useAuth();
  const location = useLocation();

  if (loading) {
    return (
      <div
        style={{
          minHeight: '100vh',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          background: 'var(--bg-canvas)',
          color: 'var(--text-muted)',
          fontSize: 14,
        }}
        role="status"
        aria-live="polite"
      >
        Memeriksa sesi dan hak akses…
      </div>
    );
  }

  if (!session) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  if (accessError) {
    return (
      <div
        style={{
          minHeight: '100vh',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          padding: 20,
          background: 'var(--bg-canvas)',
        }}
      >
        <div className="surface-section" style={{ maxWidth: 440, width: '100%' }}>
          <h1 style={{ margin: '0 0 8px', fontSize: 20 }}>Gagal memuat hak akses</h1>
          <p style={{ margin: '0 0 16px', color: 'var(--text-muted)', fontSize: 14 }}>
            {accessError}
          </p>
          <button type="button" className="btn btn-primary" onClick={() => void refreshPermissions()}>
            Coba lagi
          </button>
        </div>
      </div>
    );
  }

  if (!access || !access.has_profile) {
    return <NoProfilePage />;
  }

  return <Outlet />;
}

export function RequirePermission({
  permission,
  children,
}: {
  permission: PermissionKey;
  children: React.ReactNode;
}) {
  const { hasPermission } = useAuth();

  if (!hasPermission(permission)) {
    return <AccessDeniedPage requiredPermission={permission} />;
  }

  return <>{children}</>;
}
