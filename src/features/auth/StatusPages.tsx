import { Link, useNavigate } from 'react-router-dom';
import { FileQuestion, LogOut, ShieldAlert, UserX } from 'lucide-react';
import { useAuth } from '../../app/AuthContext';
import type { PermissionKey } from '../../lib/database.types';
import { PERMISSION_LABEL_MAP } from '../../lib/rbac';

export function AccessDeniedPage({
  requiredPermission,
}: {
  requiredPermission?: PermissionKey;
}) {
  return (
    <section
      className="surface-section"
      style={{ maxWidth: 540, margin: '48px auto 0', padding: 28 }}
      role="alert"
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 12 }}>
        <ShieldAlert size={24} color="var(--danger-text)" aria-hidden="true" />
        <h1 style={{ margin: 0, fontSize: 22 }}>Akses dibatasi</h1>
      </div>
      <p style={{ margin: '0 0 16px', color: 'var(--text-secondary)', fontSize: 14 }}>
        Peran Anda saat ini tidak memiliki izin untuk membuka halaman ini.
        {requiredPermission ? (
          <>
            {' '}
            Halaman ini memerlukan izin{' '}
            <strong>{PERMISSION_LABEL_MAP[requiredPermission] ?? requiredPermission}</strong> (
            <code>{requiredPermission}</code>).
          </>
        ) : null}
      </p>
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
        <Link to="/" className="btn btn-primary">
          Kembali ke Ringkasan
        </Link>
      </div>
    </section>
  );
}

export function NoProfilePage() {
  const { signOut, session } = useAuth();
  const navigate = useNavigate();

  const handleLogout = async () => {
    await signOut();
    navigate('/login', { replace: true });
  };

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
      <section className="surface-section" style={{ maxWidth: 480, width: '100%', padding: 28 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 12 }}>
          <UserX size={24} color="var(--danger-text)" aria-hidden="true" />
          <h1 style={{ margin: 0, fontSize: 22 }}>Akses dibatasi</h1>
        </div>
        <p style={{ margin: '0 0 12px', color: 'var(--text-secondary)', fontSize: 14 }}>
          Akun <strong>{session?.user.email ?? 'Anda'}</strong> berhasil masuk, namun belum memiliki
          profil atau role inventaris yang aktif. Hubungi Administrator untuk menetapkan profil
          terlebih dahulu.
        </p>
        <button type="button" className="btn" onClick={handleLogout}>
          <LogOut size={15} aria-hidden="true" />
          Keluar
        </button>
      </section>
    </div>
  );
}

export function NotFoundPage() {
  return (
    <section
      className="surface-section"
      style={{ maxWidth: 540, margin: '48px auto 0', padding: 28 }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 12 }}>
        <FileQuestion size={24} color="var(--text-muted)" aria-hidden="true" />
        <h1 style={{ margin: 0, fontSize: 22 }}>Halaman tidak ditemukan</h1>
      </div>
      <p style={{ margin: '0 0 16px', color: 'var(--text-secondary)', fontSize: 14 }}>
        Alamat yang Anda tuju tidak tersedia di Rakarsa Inventory. Periksa kembali tautan atau
        kembali ke Ringkasan.
      </p>
      <Link to="/" className="btn btn-primary">
        Kembali ke Ringkasan
      </Link>
    </section>
  );
}
