import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Pencil, Trash2 } from 'lucide-react';
import { useAuth } from '../../app/AuthContext';
import type { CategoryRecord } from '../../lib/database.types';
import type { AppErrorInfo } from '../../lib/errors';
import { formatDateTimeWib } from '../../lib/format';
import { Modal } from '../../components/Modal';
import { ConfirmDeleteDialog } from '../../components/ConfirmDeleteDialog';
import { ErrorPanel } from '../../components/DataStates';
import { deleteCategory, getCategory, updateCategory } from './categoriesApi';

export function CategoryDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { hasPermission, refreshPermissions } = useAuth();

  const [category, setCategory] = useState<CategoryRecord | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [editOpen, setEditOpen] = useState(false);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [formErrors, setFormErrors] = useState<{ name?: string; description?: string; root?: string }>({});
  const [saving, setSaving] = useState(false);

  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const canUpdate = hasPermission('categories.update');
  const canDelete = hasPermission('categories.delete');

  const loadCategory = useCallback(async () => {
    if (!id) return;
    setLoading(true);
    setError(null);
    try {
      const data = await getCategory(id);
      setCategory(data);
    } catch (err) {
      const info = err as AppErrorInfo;
      if (info.isPermissionDenied) void refreshPermissions();
      setError(info.message ?? 'Gagal memuat detail kategori.');
    } finally {
      setLoading(false);
    }
  }, [id, refreshPermissions]);

  useEffect(() => {
    void loadCategory();
  }, [loadCategory]);

  const openEdit = () => {
    if (!category) return;
    setName(category.name);
    setDescription(category.description ?? '');
    setFormErrors({});
    setEditOpen(true);
  };

  const handleUpdate = async (e: FormEvent) => {
    e.preventDefault();
    if (!category) return;

    const errs: { name?: string; description?: string } = {};
    const trimmedName = name.trim();
    const trimmedDesc = description.trim();
    if (!trimmedName) errs.name = 'Nama kategori wajib diisi.';
    else if (trimmedName.length > 120) errs.name = 'Nama kategori maksimal 120 karakter.';
    if (trimmedDesc.length > 500) errs.description = 'Deskripsi maksimal 500 karakter.';

    if (Object.keys(errs).length > 0) {
      setFormErrors(errs);
      return;
    }

    setSaving(true);
    setFormErrors({});
    try {
      const updated = await updateCategory({
        id: category.id,
        expectedUpdatedAt: category.updated_at,
        name: trimmedName,
        description: trimmedDesc,
      });
      setCategory(updated);
      setEditOpen(false);
      setSuccessMsg('Perubahan kategori berhasil disimpan.');
    } catch (err) {
      const info = err as AppErrorInfo;
      if (info.isPermissionDenied) void refreshPermissions();
      setFormErrors({ root: info.message ?? 'Gagal menyimpan perubahan kategori.' });
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!category) return;
    setDeleting(true);
    setDeleteError(null);
    try {
      await deleteCategory({
        id: category.id,
        expectedUpdatedAt: category.updated_at,
      });
      navigate('/kategori', { replace: true });
    } catch (err) {
      const info = err as AppErrorInfo;
      if (info.isPermissionDenied) void refreshPermissions();
      setDeleteError(info.message ?? 'Gagal menghapus kategori.');
    } finally {
      setDeleting(false);
    }
  };

  if (loading) {
    return (
      <div style={{ marginTop: 28 }} className="surface-section" aria-busy="true">
        <span className="skeleton-bar" style={{ width: '40%', height: 26, display: 'block' }} />
        <span className="skeleton-bar" style={{ width: '65%', marginTop: 14, display: 'block' }} />
      </div>
    );
  }

  if (error) {
    return (
      <div style={{ marginTop: 28 }}>
        <ErrorPanel message={error} onRetry={() => void loadCategory()} />
      </div>
    );
  }

  if (!category) {
    return (
      <div style={{ marginTop: 28 }} className="surface-section">
        <h1 style={{ margin: '0 0 8px', fontSize: 22 }}>Kategori tidak ditemukan</h1>
        <p style={{ margin: '0 0 16px', color: 'var(--text-muted)' }}>
          Data kategori tidak tersedia atau sudah dihapus.
        </p>
        <Link to="/kategori" className="btn">
          <ArrowLeft size={15} aria-hidden="true" />
          Kembali ke Kategori
        </Link>
      </div>
    );
  }

  return (
    <div>
      <div style={{ marginTop: 20 }}>
        <Link to="/kategori" className="btn btn-sm">
          <ArrowLeft size={15} aria-hidden="true" />
          Kembali ke Kategori
        </Link>
      </div>

      <header className="page-header">
        <div>
          <h1 className="page-title">{category.name}</h1>
          <p className="page-subtitle">Detail master kategori barang</p>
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
            gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
            gap: 20,
          }}
        >
          <div>
            <dt style={{ fontSize: 12, color: 'var(--text-muted)', fontWeight: 600 }}>Nama kategori</dt>
            <dd style={{ margin: '6px 0 0', fontWeight: 600 }}>{category.name}</dd>
          </div>
          <div>
            <dt style={{ fontSize: 12, color: 'var(--text-muted)', fontWeight: 600 }}>Deskripsi</dt>
            <dd style={{ margin: '6px 0 0', color: 'var(--text-secondary)' }}>
              {category.description ?? 'Tidak ada deskripsi'}
            </dd>
          </div>
          <div>
            <dt style={{ fontSize: 12, color: 'var(--text-muted)', fontWeight: 600 }}>Dibuat</dt>
            <dd style={{ margin: '6px 0 0', fontSize: 14 }}>{formatDateTimeWib(category.created_at)}</dd>
          </div>
          <div>
            <dt style={{ fontSize: 12, color: 'var(--text-muted)', fontWeight: 600 }}>Terakhir diperbarui</dt>
            <dd style={{ margin: '6px 0 0', fontSize: 14 }}>{formatDateTimeWib(category.updated_at)}</dd>
          </div>
        </dl>

        <div style={{ marginTop: 20, paddingTop: 16, borderTop: '1px solid var(--border-row)' }}>
          <Link to={`/barang?category=${category.id}`} className="btn btn-sm">
            Lihat barang pada kategori ini
          </Link>
        </div>
      </section>

      <Modal
        open={editOpen}
        title="Ubah kategori"
        onClose={() => setEditOpen(false)}
        closeDisabled={saving}
      >
        <form onSubmit={handleUpdate} noValidate style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          {formErrors.root && (
            <div className="alert alert-error" role="alert">
              <span>{formErrors.root}</span>
            </div>
          )}

          <div className="field-group">
            <label htmlFor="edit-cat-name" className="field-label">
              Nama kategori <span className="field-required">*</span>
            </label>
            <input
              id="edit-cat-name"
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

          <div className="field-group">
            <label htmlFor="edit-cat-desc" className="field-label">
              Deskripsi
            </label>
            <textarea
              id="edit-cat-desc"
              className="textarea"
              maxLength={500}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              aria-invalid={Boolean(formErrors.description)}
              disabled={saving}
            />
            {formErrors.description && (
              <span className="field-error" role="alert">
                {formErrors.description}
              </span>
            )}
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
        entityLabel="kategori"
        targetName={category.name}
        impactMessage="Kategori yang masih dipakai oleh barang tidak dapat dihapus. Jika kosong, penghapusan bersifat permanen."
        errorMessage={deleteError}
        submitting={deleting}
        onCancel={() => setDeleteOpen(false)}
        onConfirm={handleDelete}
      />
    </div>
  );
}
