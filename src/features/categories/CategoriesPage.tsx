import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Plus, Search } from 'lucide-react';
import { useAuth } from '../../app/AuthContext';
import type { CategoryRecord } from '../../lib/database.types';
import type { AppErrorInfo } from '../../lib/errors';
import { formatDateTimeWib } from '../../lib/format';
import { Modal } from '../../components/Modal';
import { PaginationBar } from '../../components/PaginationBar';
import { EmptyTableState, ErrorPanel, TableSkeletonRows } from '../../components/DataStates';
import { createCategory, listCategories } from './categoriesApi';

const PAGE_SIZE = 25;

export function CategoriesPage() {
  const { hasPermission, refreshPermissions } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();

  const search = searchParams.get('q') ?? '';
  const page = Math.max(1, Number(searchParams.get('page') ?? '1') || 1);

  const [searchInput, setSearchInput] = useState(search);
  const [rows, setRows] = useState<CategoryRecord[]>([]);
  const [totalCount, setTotalCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Create modal
  const [createOpen, setCreateOpen] = useState(false);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [formErrors, setFormErrors] = useState<{ name?: string; description?: string; root?: string }>({});
  const [submitting, setSubmitting] = useState(false);

  const canCreate = hasPermission('categories.create');

  useEffect(() => {
    setSearchInput(search);
  }, [search]);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await listCategories({ search, page, pageSize: PAGE_SIZE });
      setRows(res.rows);
      setTotalCount(res.totalCount);
    } catch (err) {
      const info = err as AppErrorInfo;
      if (info.isPermissionDenied) void refreshPermissions();
      setError(info.message ?? 'Gagal memuat daftar kategori.');
    } finally {
      setLoading(false);
    }
  }, [search, page, refreshPermissions]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  // Debounce pencarian
  useEffect(() => {
    if (searchInput === search) return;
    const t = window.setTimeout(() => {
      const next = new URLSearchParams(searchParams);
      if (searchInput.trim()) next.set('q', searchInput.trim());
      else next.delete('q');
      next.delete('page');
      setSearchParams(next, { replace: true });
    }, 250);
    return () => window.clearTimeout(t);
  }, [searchInput, search, searchParams, setSearchParams]);

  const handleResetFilters = () => {
    setSearchInput('');
    setSearchParams({}, { replace: true });
  };

  const handleOpenCreate = () => {
    setName('');
    setDescription('');
    setFormErrors({});
    setCreateOpen(true);
  };

  const handleCreateSubmit = async (e: FormEvent) => {
    e.preventDefault();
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

    setSubmitting(true);
    setFormErrors({});
    try {
      await createCategory({ name: trimmedName, description: trimmedDesc });
      setCreateOpen(false);
      await loadData();
    } catch (err) {
      const info = err as AppErrorInfo;
      if (info.isPermissionDenied) void refreshPermissions();
      setFormErrors({ root: info.message ?? 'Gagal menambah kategori.' });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div>
      <header className="page-header">
        <div>
          <h1 className="page-title">Kategori</h1>
          <p className="page-subtitle">
            Pengelompokan barang gudang · {totalCount} kategori terdaftar
          </p>
        </div>
        {canCreate && (
          <div className="page-actions">
            <button type="button" className="btn btn-primary" onClick={handleOpenCreate}>
              <Plus size={16} aria-hidden="true" />
              Tambah kategori
            </button>
          </div>
        )}
      </header>

      {error && (
        <div style={{ marginBottom: 16 }}>
          <ErrorPanel message={error} onRetry={() => void loadData()} />
        </div>
      )}

      <section className="surface-panel" aria-label="Daftar kategori">
        <div className="toolbar">
          <div className="toolbar-search">
            <label htmlFor="category-search" className="sr-only">
              Cari kategori
            </label>
            <Search
              size={16}
              aria-hidden="true"
              style={{
                position: 'absolute',
                left: 12,
                top: '50%',
                transform: 'translateY(-50%)',
                color: 'var(--text-muted)',
                pointerEvents: 'none',
              }}
            />
            <input
              id="category-search"
              type="search"
              className="input"
              style={{ paddingLeft: 36 }}
              placeholder="Cari nama atau deskripsi kategori…"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
            />
          </div>

          {search && (
            <div className="toolbar-filters">
              <button type="button" className="btn btn-sm" onClick={handleResetFilters}>
                Hapus filter
              </button>
            </div>
          )}
        </div>

        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th scope="col">Nama kategori</th>
                <th scope="col" className="hide-mobile">
                  Deskripsi
                </th>
                <th scope="col" className="hide-mobile">
                  Diperbarui
                </th>
                <th scope="col" className="col-actions">
                  Aksi
                </th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <TableSkeletonRows
                  columns={4}
                  columnClasses={['', 'hide-mobile', 'hide-mobile', 'col-actions']}
                />
              ) : rows.length === 0 ? (
                <EmptyTableState
                  colSpan={4}
                  title={search ? 'Kategori tidak ditemukan' : 'Belum ada kategori'}
                  description={
                    search
                      ? 'Coba ubah kata kunci pencarian atau hapus filter.'
                      : 'Tambahkan kategori untuk mengelompokkan barang di gudang.'
                  }
                  hasActiveFilter={Boolean(search)}
                  onResetFilter={handleResetFilters}
                  action={
                    !search && canCreate ? (
                      <button type="button" className="btn btn-primary btn-sm" onClick={handleOpenCreate}>
                        <Plus size={15} aria-hidden="true" />
                        Tambah kategori
                      </button>
                    ) : undefined
                  }
                />
              ) : (
                rows.map((cat) => (
                  <tr key={cat.id}>
                    <td>
                      <Link to={`/kategori/${cat.id}`} className="item-title-link">
                        {cat.name}
                      </Link>
                    </td>
                    <td className="hide-mobile" style={{ color: 'var(--text-secondary)' }}>
                      {cat.description ?? '—'}
                    </td>
                    <td className="hide-mobile" style={{ color: 'var(--text-muted)', fontSize: 13 }}>
                      {formatDateTimeWib(cat.updated_at)}
                    </td>
                    <td className="col-actions">
                      <Link to={`/kategori/${cat.id}`} className="btn btn-sm">
                        Detail
                      </Link>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        <PaginationBar
          page={page}
          pageSize={PAGE_SIZE}
          totalCount={totalCount}
          noun="kategori"
          onPageChange={(nextPage) => {
            const next = new URLSearchParams(searchParams);
            next.set('page', String(nextPage));
            setSearchParams(next);
          }}
        />
      </section>

      <Modal
        open={createOpen}
        title="Tambah kategori"
        description="Nama kategori bersifat unik (tidak membedakan huruf besar/kecil)."
        onClose={() => setCreateOpen(false)}
        closeDisabled={submitting}
      >
        <form onSubmit={handleCreateSubmit} noValidate style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          {formErrors.root && (
            <div className="alert alert-error" role="alert">
              <span>{formErrors.root}</span>
            </div>
          )}

          <div className="field-group">
            <label htmlFor="cat-name" className="field-label">
              Nama kategori <span className="field-required">*</span>
            </label>
            <input
              id="cat-name"
              type="text"
              className="input"
              maxLength={120}
              value={name}
              onChange={(e) => setName(e.target.value)}
              aria-invalid={Boolean(formErrors.name)}
              aria-describedby={formErrors.name ? 'cat-name-err' : undefined}
              disabled={submitting}
              placeholder="Contoh: Jaringan"
            />
            {formErrors.name && (
              <span id="cat-name-err" className="field-error" role="alert">
                {formErrors.name}
              </span>
            )}
          </div>

          <div className="field-group">
            <label htmlFor="cat-desc" className="field-label">
              Deskripsi
            </label>
            <textarea
              id="cat-desc"
              className="textarea"
              maxLength={500}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              aria-invalid={Boolean(formErrors.description)}
              aria-describedby={formErrors.description ? 'cat-desc-err' : undefined}
              disabled={submitting}
              placeholder="Keterangan singkat cakupan kategori (opsional)"
            />
            {formErrors.description && (
              <span id="cat-desc-err" className="field-error" role="alert">
                {formErrors.description}
              </span>
            )}
          </div>

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 4 }}>
            <button type="button" className="btn" onClick={() => setCreateOpen(false)} disabled={submitting}>
              Batal
            </button>
            <button type="submit" className="btn btn-primary" disabled={submitting}>
              {submitting ? 'Menyimpan…' : 'Simpan kategori'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
