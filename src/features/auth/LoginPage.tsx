import { useState, type FormEvent } from 'react';
import { Navigate, useLocation, useNavigate } from 'react-router-dom';
import { AlertCircle, Lock, Mail } from 'lucide-react';
import { useAuth } from '../../app/AuthContext';
import styles from './LoginPage.module.css';

export function LoginPage() {
  const { session, access, loading, isConfigured, signIn } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  if (!loading && session && access?.has_profile) {
    const from = (location.state as { from?: { pathname?: string; search?: string } } | null)?.from;
    const target = from?.pathname && from.pathname !== '/login'
      ? `${from.pathname}${from.search ?? ''}`
      : '/';
    return <Navigate to={target} replace />;
  }

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!email.trim() || !password) {
      setError('Email dan kata sandi wajib diisi.');
      return;
    }

    setSubmitting(true);
    try {
      const result = await signIn(email, password);
      if (result.error) {
        setError(result.error);
        return;
      }
      navigate('/', { replace: true });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className={styles.page}>
      <div className={styles.card}>
        <div className={styles.brand}>
          <svg width="28" height="28" viewBox="0 0 24 24" fill="none" aria-hidden="true">
            <rect x="2.5" y="3" width="19" height="18" rx="2.5" stroke="#215243" strokeWidth="2" />
            <line x1="7.5" y1="3.5" x2="7.5" y2="20.5" stroke="#215243" strokeWidth="1.8" />
            <line x1="12" y1="3.5" x2="12" y2="20.5" stroke="#215243" strokeWidth="1.8" />
            <line x1="16.5" y1="3.5" x2="16.5" y2="20.5" stroke="#215243" strokeWidth="1.8" />
          </svg>
          <div>
            <div className={styles.brandName}>Rakarsa Inventory</div>
            <div className={styles.brandSub}>Inventaris Gudang Kampus</div>
          </div>
        </div>

        <h1 className={styles.heading}>Masuk ke akun Anda</h1>
        <p className={styles.subtitle}>
          Gunakan email dan kata sandi yang terdaftar sesuai peran tugas Anda.
        </p>

        {!isConfigured && (
          <div className="alert alert-warning" role="alert" style={{ marginBottom: 16 }}>
            <AlertCircle size={18} style={{ flexShrink: 0, marginTop: 2 }} aria-hidden="true" />
            <div>
              Variabel <code>VITE_SUPABASE_URL</code> dan{' '}
              <code>VITE_SUPABASE_PUBLISHABLE_KEY</code> belum diatur di <code>.env.local</code>.
            </div>
          </div>
        )}

        {error && (
          <div className="alert alert-error" role="alert" style={{ marginBottom: 16 }}>
            <AlertCircle size={18} style={{ flexShrink: 0, marginTop: 2 }} aria-hidden="true" />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} noValidate className={styles.form}>
          <div className="field-group">
            <label htmlFor="login-email" className="field-label">
              Email <span className="field-required">*</span>
            </label>
            <div className={styles.inputIconWrap}>
              <Mail size={16} className={styles.inputIcon} aria-hidden="true" />
              <input
                id="login-email"
                name="email"
                type="email"
                autoComplete="username"
                required
                className={`input ${styles.inputWithIcon}`}
                placeholder="nama@rakarsa.test"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                disabled={submitting}
              />
            </div>
          </div>

          <div className="field-group">
            <label htmlFor="login-password" className="field-label">
              Kata sandi <span className="field-required">*</span>
            </label>
            <div className={styles.inputIconWrap}>
              <Lock size={16} className={styles.inputIcon} aria-hidden="true" />
              <input
                id="login-password"
                name="password"
                type="password"
                autoComplete="current-password"
                required
                className={`input ${styles.inputWithIcon}`}
                placeholder="Masukkan kata sandi"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                disabled={submitting}
              />
            </div>
          </div>

          <button
            type="submit"
            className="btn btn-primary"
            style={{ width: '100%', marginTop: 4 }}
            disabled={submitting}
          >
            {submitting ? 'Memeriksa kredensial…' : 'Masuk'}
          </button>
        </form>
      </div>
    </div>
  );
}
