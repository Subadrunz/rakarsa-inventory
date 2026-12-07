import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Plus, Search } from 'lucide-react';
import { useAuth } from '../../app/AuthContext';
import type { SupplierRecord } from '../../lib/database.types';
import type { AppErrorInfo } from '../../lib/errors';
import { Modal } from '../../components/Modal';
import { PaginationBar } from '../../components/PaginationBar';
import { EmptyTableState, ErrorPanel, TableSkeletonRows } from '../../components/DataStates';
import { createSupplier, listSuppliers } from './suppliersApi';

const PAGE_SIZE = 25;
const EMAIL_REGEX = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;

export function SuppliersPage() {
  const { hasPermission, refreshPermissions } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();

  const search = searchParams.get('q') ?? '';
  const page = Math.max(1, Number(searchParams.get('page') ?? '1') || 1);

  const [searchInput, setSearchInput] = useState(search);
  const [rows, setRows] = useState<SupplierRecord[]>([]);
  const [totalCount, setTotalCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [createOpen, setCreateOpen] = useState(false);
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
  const [submitting, setSubmitting] = useState(false);

  const canCreate = hasPermission('suppliers.create');

  useEffect(() => {
    setSearchInput(search);
  }, [search]);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await listSuppliers({ search, page, pageSize: PAGE_SIZE });
      setRows(res.rows);
      setTotalCount(res.totalCount);
    } catch (err) {
      const info = err as AppErrorInfo;
      if (info.isPermissionDenied) void refreshPermissions();
      setError(info.message ?? 'Gagal memuat daftar pemasok.');
    } finally {
      setLoading(false);
    }
  }, [search, page, refreshPermissions]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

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

  const openCreate = () => {
    setCode('');
    setName('');
    setEmail('');
    setPhone('');
    setFormErrors({});
    setCreateOpen(true);
  };

  const handleCreateSubmit = async (e: FormEvent) => {
    e.preventDefault();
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
      errs.email = 'Format email tidak valid (contoh: kontak@pemasok.id).';
    }

    if (ph && ph.length > 40) errs.phone = 'Nomor telepon maksimal 40 karakter.';

    if (Object.keys(errs).length > 0) {
      setFormErrors(errs);
      return;
    }

    setSubmitting(true);
    setFormErrors({});
    try {
      await createSupplier({ code: c, name: n, email: em, phone: ph });
      setCreateOpen(false);
      await loadData();
    } catch (err) {
      const info = err as AppErrorInfo;
      if (info.isPermissionDenied) void refreshPermissions();
      setFormErrors({ root: info.message ?? 'Gagal menambah pemasok.' });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div>
      <header className="page-header">
        <div>
          <h1 className="page-title">Pemasok</h1>
          <p className="page-subtitle">
            Daftar mitra pengadaan barang · {totalCount} pemasok terdaftar
          </p>
        </div>
        {canCreate && (
          <div className="page-actions">
            <button type="button" className="btn btn-primary" onClick={openCreate}>
              <Plus size={16} aria-hidden="true" />
              Tambah pemasok
            </button>
          </div>
        )}
      </header>

      {error && (
        <div style={{ marginBottom: 16 }}>
          <ErrorPanel message={error} onRetry={() => void loadData()} />
        </div>
      )}

      <section className="surface-panel" aria-label="Daftar pemasok">
        <div className="toolbar">
          <div className="toolbar-search">
            <label htmlFor="supplier-search" className="sr-only">
              Cari pemasok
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
              id="supplier-search"
              type="search"
              className="input"
              style={{ paddingLeft: 36 }}
              placeholder="Cari kode atau nama pemasok…"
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
                <th scope="col">Nama pemasok / Kode</th>
                <th scope="col" className="hide-mobile">
                  Email
                </th>
                <th scope="col" className="hide-mobile">
                  Telepon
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
                  title={search ? 'Pemasok tidak ditemukan' : 'Belum ada pemasok'}
                  description={
                    search
                      ? 'Coba kata kunci lain atau hapus filter.'
                      : 'Tambahkan pemasok agar penerimaan stok dapat ditelusuri sumbernya.'
                  }
                  hasActiveFilter={Boolean(search)}
                  onResetFilter={handleResetFilters}
                  action={
                    !search && canCreate ? (
                      <button type="button" className="btn btn-primary btn-sm" onClick={openCreate}>
                        <Plus size={15} aria-hidden="true" />
                        Tambah pemasok
                      </button>
                    ) : undefined
                  }
                />
              ) : (
                rows.map((sup) => (
                  <tr key={sup.id}>
                    <td>
                      <Link to={`/pemasok/${sup.id}`} className="item-title-link">
                        {sup.name}
                      </Link>
                      <span className="sku-sub">{sup.code}</span>
                    </td>
                    <td className="hide-mobile" style={{ color: 'var(--text-secondary)' }}>
                      {sup.email ?? '—'}
                    </td>
                    <td className="hide-mobile mono" style={{ fontSize: 13, color: 'var(--text-secondary)' }}>
                      {sup.phone ?? '—'}
                    </td>
                    <td className="col-actions">
                      <Link to={`/pemasok/${sup.id}`} className="btn btn-sm">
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
          noun="pemasok"
          onPageChange={(nextPage) => {
            const next = new URLSearchParams(searchParams);
            next.set('page', String(nextPage));
            setSearchParams(next);
          }}
        />
      </section>

      <Modal
        open={createOpen}
        title="Tambah pemasok"
        description="Kode pemasok akan disimpan otomatis dalam huruf besar dan harus unik."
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
            <label htmlFor="sup-code" className="field-label">
              Kode pemasok <span className="field-required">*</span>
            </label>
            <input
              id="sup-code"
              type="text"
              className="input mono"
              maxLength={40}
              value={code}
              onChange={(e) => setCode(e.target.value)}
              aria-invalid={Boolean(formErrors.code)}
              disabled={submitting}
              placeholder="Contoh: SUP-SINAR"
            />
            {formErrors.code && (
              <span className="field-error" role="alert">
                {formErrors.code}
              </span>
            )}
          </div>

          <div className="field-group">
            <label htmlFor="sup-name" className="field-label">
              Nama pemasok <span className="field-required">*</span>
            </label>
            <input
              id="sup-name"
              type="text"
              className="input"
              maxLength={120}
              value={name}
              onChange={(e) => setName(e.target.value)}
              aria-invalid={Boolean(formErrors.name)}
              disabled={submitting}
              placeholder="Contoh: CV Sinar Kabel"
            />
            {formErrors.name && (
              <span className="field-error" role="alert">
                {formErrors.name}
              </span>
            )}
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: 12 }}>
            <div className="field-group">
              <label htmlFor="sup-email" className="field-label">
                Email (opsional)
              </label>
              <input
                id="sup-email"
                type="email"
                className="input"
                maxLength={120}
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                aria-invalid={Boolean(formErrors.email)}
                disabled={submitting}
                placeholder="kontak@pemasok.id"
              />
              {formErrors.email && (
                <span className="field-error" role="alert">
                  {formErrors.email}
                </span>
              )}
            </div>

            <div className="field-group">
              <label htmlFor="sup-phone" className="field-label">
                Telepon (opsional)
              </label>
              <input
                id="sup-phone"
                type="text"
                className="input"
                maxLength={40}
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                aria-invalid={Boolean(formErrors.phone)}
                disabled={submitting}
                placeholder="021-5550192"
              />
              {formErrors.phone && (
                <span className="field-error" role="alert">
                  {formErrors.phone}
                </span>
              )}
            </div>
          </div>

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 4 }}>
            <button type="button" className="btn" onClick={() => setCreateOpen(false)} disabled={submitting}>
              Batal
            </button>
            <button type="submit" className="btn btn-primary" disabled={submitting}>
              {submitting ? 'Menyimpan…' : 'Simpan pemasok'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
