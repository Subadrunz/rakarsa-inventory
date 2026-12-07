import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Pencil, Trash2 } from 'lucide-react';
import { useAuth } from '../../app/AuthContext';
import type { SupplierRecord } from '../../lib/database.types';
import type { AppErrorInfo } from '../../lib/errors';
import { formatDateTimeWib } from '../../lib/format';
import { Modal } from '../../components/Modal';
import { ConfirmDeleteDialog } from '../../components/ConfirmDeleteDialog';
import { ErrorPanel } from '../../components/DataStates';
import { deleteSupplier, getSupplier, updateSupplier } from './suppliersApi';

const EMAIL_REGEX = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;

export function SupplierDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { hasPermission, refreshPermissions } = useAuth();

  const [supplier, setSupplier] = useState<SupplierRecord | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [editOpen, setEditOpen] = useState(false);
  const [code, setCode] = useState('');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [formErrors, setFormErrors] = useState<{
    code?: string;
    name?: string;
    email?: string;
    phone?: string;
    root?: string;
  }>({});
  const [saving, setSaving] = useState(false);

  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const canUpdate = hasPermission('suppliers.update');
  const canDelete = hasPermission('suppliers.delete');

  const loadSupplier = useCallback(async () => {
    if (!id) return;
    setLoading(true);
    setError(null);
    try {
      const data = await getSupplier(id);
      setSupplier(data);
    } catch (err) {
      const info = err as AppErrorInfo;
      if (info.isPermissionDenied) void refreshPermissions();
      setError(info.message ?? 'Gagal memuat detail pemasok.');
    } finally {
      setLoading(false);
    }
  }, [id, refreshPermissions]);

  useEffect(() => {
    void loadSupplier();
  }, [loadSupplier]);

  const openEdit = () => {
    if (!supplier) return;
    setCode(supplier.code);
    setName(supplier.name);
    setEmail(supplier.email ?? '');
    setPhone(supplier.phone ?? '');
    setFormErrors({});
    setEditOpen(true);
  };

  const handleUpdate = async (e: FormEvent) => {
    e.preventDefault();
    if (!supplier) return;

    const errs: typeof formErrors = {};
    const c = code.trim().toUpperCase();
    const n = name.trim();
    const em = email.trim();
    const ph = phone.trim();

    if (!c) errs.code = 'Kode pemasok wajib diisi.';
    else if (c.length > 40) errs.code = 'Kode pemasok maksimal 40 karakter.';
    if (!n) errs.name = 'Nama pemasok wajib diisi.';
    else if (n.length > 120) errs.name = 'Nama pemasok maksimal 120 karakter.';
    if (em && (!EMAIL_REGEX.test(em) || em.length > 120)) {
      errs.email = 'Format email tidak valid.';
    }
    if (ph && ph.length > 40) errs.phone = 'Nomor telepon maksimal 40 karakter.';

    if (Object.keys(errs).length > 0) {
      setFormErrors(errs);
      return;
    }

    setSaving(true);
    setFormErrors({});
    try {
      const updated = await updateSupplier({
        id: supplier.id,
        expectedUpdatedAt: supplier.updated_at,
        code: c,
        name: n,
        email: em,
        phone: ph,
      });
      setSupplier(updated);
      setEditOpen(false);
      setSuccessMsg('Perubahan pemasok berhasil disimpan.');
    } catch (err) {
      const info = err as AppErrorInfo;
      if (info.isPermissionDenied) void refreshPermissions();
      setFormErrors({ root: info.message ?? 'Gagal menyimpan perubahan pemasok.' });
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!supplier) return;
    setDeleting(true);
    setDeleteError(null);
    try {
      await deleteSupplier({
        id: supplier.id,
        expectedUpdatedAt: supplier.updated_at,
      });
      navigate('/pemasok', { replace: true });
    } catch (err) {
      const info = err as AppErrorInfo;
      if (info.isPermissionDenied) void refreshPermissions();
      setDeleteError(info.message ?? 'Gagal menghapus pemasok.');
    } finally {
      setDeleting(false);
    }
  };

  if (loading) {
    return (
      <div style={{ marginTop: 28 }} className="surface-section" aria-busy="true">
        <span className="skeleton-bar" style={{ width: '40%', height: 26, display: 'block' }} />
        <span className="skeleton-bar" style={{ width: '60%', marginTop: 14, display: 'block' }} />
      </div>
    );
  }

  if (error) {
    return (
      <div style={{ marginTop: 28 }}>
        <ErrorPanel message={error} onRetry={() => void loadSupplier()} />
      </div>
    );
  }

  if (!supplier) {
    return (
      <div style={{ marginTop: 28 }} className="surface-section">
        <h1 style={{ margin: '0 0 8px', fontSize: 22 }}>Pemasok tidak ditemukan</h1>
        <p style={{ margin: '0 0 16px', color: 'var(--text-muted)' }}>
          Data pemasok tidak tersedia atau sudah dihapus.
        </p>
        <Link to="/pemasok" className="btn">
          <ArrowLeft size={15} aria-hidden="true" />
          Kembali ke Pemasok
        </Link>
      </div>
    );
  }

  return (
    <div>
      <div style={{ marginTop: 20 }}>
        <Link to="/pemasok" className="btn btn-sm">
          <ArrowLeft size={15} aria-hidden="true" />
          Kembali ke Pemasok
        </Link>
      </div>

      <header className="page-header">
        <div>
          <h1 className="page-title">{supplier.name}</h1>
          <p className="page-subtitle">
            Kode pemasok: <span className="mono">{supplier.code}</span>
          </p>
        </div>
        <div className="page-actions">
          {canUpdate && (
            <button type="button" className="btn" onClick={openEdit}>
              <Pencil size={15} aria-hidden="true" />
              Ubah
            </button>
          )}
          {canDelete && (
            <button
              type="button"
              className="btn btn-ghost-danger"
              onClick={() => {
                setDeleteError(null);
                setDeleteOpen(true);
              }}
            >
              <Trash2 size={15} aria-hidden="true" />
              Hapus
            </button>
          )}
        </div>
      </header>

      {successMsg && (
        <div className="alert alert-success" role="status" style={{ marginBottom: 16 }}>
          <span>{successMsg}</span>
        </div>
      )}

      <section className="surface-section">
        <dl
          style={{
            margin: 0,
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))',
            gap: 20,
          }}
        >
          <div>
            <dt style={{ fontSize: 12, color: 'var(--text-muted)', fontWeight: 600 }}>Kode</dt>
            <dd className="mono" style={{ margin: '6px 0 0', fontWeight: 600 }}>
              {supplier.code}
            </dd>
          </div>
          <div>
            <dt style={{ fontSize: 12, color: 'var(--text-muted)', fontWeight: 600 }}>Nama</dt>
            <dd style={{ margin: '6px 0 0', fontWeight: 600 }}>{supplier.name}</dd>
          </div>
          <div>
            <dt style={{ fontSize: 12, color: 'var(--text-muted)', fontWeight: 600 }}>Email</dt>
            <dd style={{ margin: '6px 0 0', color: 'var(--text-secondary)' }}>
              {supplier.email ?? '—'}
            </dd>
          </div>
          <div>
            <dt style={{ fontSize: 12, color: 'var(--text-muted)', fontWeight: 600 }}>Telepon</dt>
            <dd className="mono" style={{ margin: '6px 0 0', color: 'var(--text-secondary)' }}>
              {supplier.phone ?? '—'}
            </dd>
          </div>
          <div>
            <dt style={{ fontSize: 12, color: 'var(--text-muted)', fontWeight: 600 }}>Dibuat</dt>
            <dd style={{ margin: '6px 0 0', fontSize: 14 }}>{formatDateTimeWib(supplier.created_at)}</dd>
          </div>
          <div>
            <dt style={{ fontSize: 12, color: 'var(--text-muted)', fontWeight: 600 }}>Terakhir diperbarui</dt>
            <dd style={{ margin: '6px 0 0', fontSize: 14 }}>{formatDateTimeWib(supplier.updated_at)}</dd>
          </div>
        </dl>
      </section>

      <Modal open={editOpen} title="Ubah pemasok" onClose={() => setEditOpen(false)} closeDisabled={saving}>
        <form onSubmit={handleUpdate} noValidate style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          {formErrors.root && (
            <div className="alert alert-error" role="alert">
              <span>{formErrors.root}</span>
            </div>
          )}

          <div className="field-group">
            <label htmlFor="edit-sup-code" className="field-label">
              Kode pemasok <span className="field-required">*</span>
            </label>
            <input
              id="edit-sup-code"
              type="text"
              className="input mono"
              maxLength={40}
              value={code}
              onChange={(e) => setCode(e.target.value)}
              aria-invalid={Boolean(formErrors.code)}
              disabled={saving}
            />
            {formErrors.code && (
              <span className="field-error" role="alert">
                {formErrors.code}
              </span>
            )}
          </div>

          <div className="field-group">
            <label htmlFor="edit-sup-name" className="field-label">
              Nama pemasok <span className="field-required">*</span>
            </label>
            <input
              id="edit-sup-name"
              type="text"
              className="input"
              maxLength={120}
              value={name}
              onChange={(e) => setName(e.target.value)}
              aria-invalid={Boolean(formErrors.name)}
              disabled={saving}
            />
            {formErrors.name && (
              <span className="field-error" role="alert">
                {formErrors.name}
              </span>
            )}
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: 12 }}>
            <div className="field-group">
              <label htmlFor="edit-sup-email" className="field-label">
                Email
              </label>
              <input
                id="edit-sup-email"
                type="email"
                className="input"
                maxLength={120}
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                aria-invalid={Boolean(formErrors.email)}
                disabled={saving}
              />
              {formErrors.email && (
                <span className="field-error" role="alert">
                  {formErrors.email}
                </span>
              )}
            </div>

            <div className="field-group">
              <label htmlFor="edit-sup-phone" className="field-label">
                Telepon
              </label>
              <input
                id="edit-sup-phone"
                type="text"
                className="input"
                maxLength={40}
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                aria-invalid={Boolean(formErrors.phone)}
                disabled={saving}
              />
              {formErrors.phone && (
                <span className="field-error" role="alert">
                  {formErrors.phone}
                </span>
              )}
            </div>
          </div>

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
            <button type="button" className="btn" onClick={() => setEditOpen(false)} disabled={saving}>
              Batal
            </button>
            <button type="submit" className="btn btn-primary" disabled={saving}>
              {saving ? 'Menyimpan…' : 'Simpan perubahan'}
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmDeleteDialog
        open={deleteOpen}
        entityLabel="pemasok"
        targetName={supplier.name}
        targetCode={supplier.code}
        impactMessage="Pemasok yang dirujuk oleh riwayat penerimaan stok tidak dapat dihapus. Jika belum dipakai, penghapusan bersifat permanen."
        errorMessage={deleteError}
        submitting={deleting}
        onCancel={() => setDeleteOpen(false)}
        onConfirm={handleDelete}
      />
    </div>
  );
}
