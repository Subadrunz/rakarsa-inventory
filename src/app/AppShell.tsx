import { useEffect, useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
  ArrowLeftRight,
  FolderTree,
  LayoutDashboard,
  LogOut,
  Menu,
  Package,
  ShieldCheck,
  Truck,
  X,
} from 'lucide-react';
import { useAuth } from './AuthContext';
import type { PermissionKey } from '../lib/database.types';
import { ROLE_LABELS } from '../lib/rbac';
import styles from './AppShell.module.css';

interface NavItem {
  to: string;
  label: string;
  icon: typeof Package;
  requiredPermission?: PermissionKey;
  end?: boolean;
}

const NAV_ITEMS: NavItem[] = [
  { to: '/', label: 'Ringkasan', icon: LayoutDashboard, end: true },
  { to: '/barang', label: 'Barang', icon: Package, requiredPermission: 'items.read' },
  { to: '/kategori', label: 'Kategori', icon: FolderTree, requiredPermission: 'categories.read' },
  { to: '/pemasok', label: 'Pemasok', icon: Truck, requiredPermission: 'suppliers.read' },
  { to: '/mutasi', label: 'Mutasi stok', icon: ArrowLeftRight, requiredPermission: 'movements.read' },
  { to: '/akses', label: 'Hak akses', icon: ShieldCheck, requiredPermission: 'access.manage' },
];

function getBreadcrumbLabel(pathname: string): string {
  if (pathname === '/') return 'Ringkasan';
  if (pathname.startsWith('/barang/')) return 'Barang / Detail';
  if (pathname.startsWith('/barang')) return 'Barang';
  if (pathname.startsWith('/kategori/')) return 'Kategori / Detail';
  if (pathname.startsWith('/kategori')) return 'Kategori';
  if (pathname.startsWith('/pemasok/')) return 'Pemasok / Detail';
  if (pathname.startsWith('/pemasok')) return 'Pemasok';
  if (pathname.startsWith('/mutasi')) return 'Mutasi stok';
  if (pathname.startsWith('/akses')) return 'Hak akses';
  return 'Rakarsa';
}

function BrandMark() {
  return (
    <svg
      width="24"
      height="24"
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
      className={styles.brandMark}
    >
      <rect x="2.5" y="3" width="19" height="18" rx="2.5" stroke="currentColor" strokeWidth="2" />
      <line x1="7.5" y1="3.5" x2="7.5" y2="20.5" stroke="currentColor" strokeWidth="1.8" />
      <line x1="12" y1="3.5" x2="12" y2="20.5" stroke="currentColor" strokeWidth="1.8" />
      <line x1="16.5" y1="3.5" x2="16.5" y2="20.5" stroke="currentColor" strokeWidth="1.8" />
    </svg>
  );
}

export function AppShell() {
  const { access, hasPermission, signOut } = useAuth();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const location = useLocation();
  const navigate = useNavigate();

  // Tutup drawer mobile saat pindah halaman
  useEffect(() => {
    setDrawerOpen(false);
  }, [location.pathname, location.search]);

  // Escape menutup drawer mobile
  useEffect(() => {
    if (!drawerOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setDrawerOpen(false);
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [drawerOpen]);

  const visibleNav = NAV_ITEMS.filter(
    (item) => !item.requiredPermission || hasPermission(item.requiredPermission),
  );

  const handleSignOut = async () => {
    setSigningOut(true);
    try {
      await signOut();
      navigate('/login', { replace: true });
    } finally {
      setSigningOut(false);
    }
  };

  const roleLabel = access?.role_code ? ROLE_LABELS[access.role_code] : 'Tanpa role';
  const crumb = getBreadcrumbLabel(location.pathname);

  const sidebarContent = (
    <>
      <div className={styles.brandRow}>
        <Link to="/" className={styles.brandLink}>
          <BrandMark />
          <div>
            <span className={styles.brandName}>Rakarsa</span>
            <span className={styles.brandTag}>Inventaris gudang</span>
          </div>
        </Link>
        <button
          type="button"
          className={styles.mobileCloseBtn}
          onClick={() => setDrawerOpen(false)}
          aria-label="Tutup menu navigasi"
        >
          <X size={20} aria-hidden="true" />
        </button>
      </div>

      <nav className={styles.nav} aria-label="Navigasi utama">
        {visibleNav.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              className={({ isActive }) =>
                isActive ? `${styles.navLink} ${styles.navLinkActive}` : styles.navLink
              }
            >
              <Icon size={17} aria-hidden="true" />
              <span>{item.label}</span>
            </NavLink>
          );
        })}
      </nav>

      <div className={styles.accountBox}>
        <div className={styles.accountName} title={access?.display_name ?? ''}>
          {access?.display_name ?? 'Pengguna'}
        </div>
        <div className={styles.accountRole}>{roleLabel}</div>
        <button
          type="button"
          className={styles.logoutBtn}
          onClick={handleSignOut}
          disabled={signingOut}
        >
          <LogOut size={15} aria-hidden="true" />
          <span>{signingOut ? 'Keluar…' : 'Keluar'}</span>
        </button>
      </div>
    </>
  );

  return (
    <div className={styles.layout}>
      <a href="#konten-utama" className="skip-link">
        Lewati ke konten utama
      </a>

      {/* Sidebar desktop */}
      <aside className={styles.sidebar} aria-label="Menu samping">
        {sidebarContent}
      </aside>

      {/* Drawer mobile */}
      {drawerOpen && (
        <div
          className={styles.drawerOverlay}
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setDrawerOpen(false);
          }}
        >
          <aside className={styles.drawer} aria-label="Menu navigasi ponsel">
            {sidebarContent}
          </aside>
        </div>
      )}

      <main id="konten-utama" className={styles.main} tabIndex={-1}>
        <div className={styles.topBar}>
          <div className={styles.breadcrumb}>
            <button
              type="button"
              className={styles.mobileMenuBtn}
              onClick={() => setDrawerOpen(true)}
              aria-label="Buka menu navigasi"
              aria-expanded={drawerOpen}
            >
              <Menu size={20} aria-hidden="true" />
            </button>
            <span className={styles.mobileBrand}>Rakarsa</span>
            <span className={styles.desktopLocation}>Gudang kampus</span>
            <span className={styles.crumbSep} aria-hidden="true">
              /
            </span>
            <span className={styles.crumbCurrent}>{crumb}</span>
          </div>

          <div className={styles.rolePill} title={`Masuk sebagai ${access?.display_name ?? ''}`}>
            <span className={styles.rolePillLabel}>{roleLabel}</span>
          </div>
        </div>

        <Outlet />
      </main>
    </div>
  );
}
