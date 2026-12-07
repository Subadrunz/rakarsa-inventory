import { useCallback, useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ArrowUpDown, Plus, Search, SlidersHorizontal, X } from 'lucide-react';
import { useAuth } from '../../app/AuthContext';
import type { ItemListRow } from '../../lib/database.types';
import type { AppErrorInfo } from '../../lib/errors';
import { formatNumber } from '../../lib/format';
import { StockStatusBadge } from '../../components/StatusBadge';
import { PaginationBar } from '../../components/PaginationBar';
import { EmptyTableState, ErrorPanel, TableSkeletonRows } from '../../components/DataStates';
import { listAllCategoriesForSelect } from '../categories/categoriesApi';
import { listItems, type ItemSortField, type SortDir } from './itemsApi';
import { ItemFormModal } from './ItemFormModal';
import styles from './ItemsPage.module.css';

const PAGE_SIZE = 25;

export function ItemsPage() {
  const { hasPermission, refreshPermissions } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();

  const search = searchParams.get('q') ?? '';
  const categoryId = searchParams.get('category') ?? '';
  const status = searchParams.get('status') ?? '';
  const sort = (searchParams.get('sort') as ItemSortField) || 'name';
  const dir = (searchParams.get('dir') as SortDir) || 'asc';
  const page = Math.max(1, Number(searchParams.get('page') ?? '1') || 1);

  const [searchInput, setSearchInput] = useState(search);
  const [categories, setCategories] = useState<Array<{ id: string; name: string }>>([]);
  const [rows, setRows] = useState<ItemListRow[]>([]);
  const [totalCount, setTotalCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [mobileFilterOpen, setMobileFilterOpen] = useState(false);
  const [createOpen, setCreateOpen] = useState(false);

  const canCreate = hasPermission('items.create') && hasPermission('categories.read');
  const canReadCategories = hasPermission('categories.read');

  useEffect(() => {
    setSearchInput(search);
  }, [search]);

  useEffect(() => {
    if (!canReadCategories) return;
    void listAllCategoriesForSelect()
      .then(setCategories)
      .catch(() => {
        // Daftar filter kategori opsional jika sedang offline
      });
  }, [canReadCategories]);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await listItems({
        search,
        categoryId,
        status,
        sort,
        dir,
        page,
        pageSize: PAGE_SIZE,
      });
      setRows(res.rows);
      setTotalCount(res.totalCount);
    } catch (err) {
      const info = err as AppErrorInfo;
      if (info.isPermissionDenied) void refreshPermissions();
      setError(info.message ?? 'Gagal memuat daftar barang.');
    } finally {
      setLoading(false);
    }
  }, [search, categoryId, status, sort, dir, page, refreshPermissions]);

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
    }, 220);
    return () => window.clearTimeout(t);
  }, [searchInput, search, searchParams, setSearchParams]);

  const updateParam = (key: string, value: string) => {
    const next = new URLSearchParams(searchParams);
    if (value) next.set(key, value);
    else next.delete(key);
    next.delete('page');
    setSearchParams(next, { replace: true });
  };

  const toggleSort = (field: ItemSortField) => {
    const next = new URLSearchParams(searchParams);
    if (sort === field) {
      next.set('dir', dir === 'asc' ? 'desc' : 'asc');
    } else {
      next.set('sort', field);
      next.set('dir', 'asc');
    }
    next.delete('page');
    setSearchParams(next, { replace: true });
  };

  const handleResetFilters = () => {
    setSearchInput('');
    setSearchParams({}, { replace: true });
  };

  const hasActiveFilter = Boolean(search || categoryId || status);
  const activeFilterCount = (categoryId ? 1 : 0) + (status ? 1 : 0);
  const currentQueryString = searchParams.toString();

  return (
    <div>
      <header className="page-header">
        <div>
          <h1 className="page-title">Barang</h1>
          <p className="page-subtitle">
            Gudang kampus · {formatNumber(totalCount)} SKU {hasActiveFilter ? 'sesuai filter' : 'terdaftar'}
          </p>
        </div>
        {canCreate && (
          <div className="page-actions">
            <button type="button" className="btn btn-primary" onClick={() => setCreateOpen(true)}>
              <Plus size={16} aria-hidden="true" />
              Tambah barang
            </button>
          </div>
        )}
      </header>

      {error && (
        <div style={{ marginBottom: 16 }}>
          <ErrorPanel message={error} onRetry={() => void loadData()} />
        </div>
      )}

      <section className="surface-panel" aria-label="Katalog barang">
        <div className={styles.toolbar}>
          <div className={styles.searchWrap}>
            <label htmlFor="items-search" className="sr-only">
              Cari nama barang atau SKU
            </label>
            <Search size={16} className={styles.searchIcon} aria-hidden="true" />
            <input
              id="items-search"
              type="search"
              className={`input ${styles.searchInput}`}
              placeholder="Cari nama atau SKU…"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
            />
          </div>

          <button
            type="button"
            className={`btn ${styles.mobileFilterBtn}`}
            onClick={() => setMobileFilterOpen((v) => !v)}
            aria-expanded={mobileFilterOpen}
            aria-controls="items-filter-controls"
          >
            <SlidersHorizontal size={16} aria-hidden="true" />
            <span>Filter{activeFilterCount > 0 ? ` (${activeFilterCount})` : ''}</span>
          </button>

          <div
            id="items-filter-controls"
            className={`${styles.filterGroup} ${mobileFilterOpen ? styles.filterGroupOpen : ''}`}
          >
            {canReadCategories && (
              <div className={styles.filterItem}>
                <label htmlFor="items-filter-category" className="sr-only">
                  Filter kategori
                </label>
                <select
                  id="items-filter-category"
                  className="select"
                  value={categoryId}
                  onChange={(e) => updateParam('category', e.target.value)}
                >
                  <option value="">Semua kategori</option>
                  {categories.map((cat) => (
                    <option key={cat.id} value={cat.id}>
                      {cat.name}
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div className={styles.filterItem}>
              <label htmlFor="items-filter-status" className="sr-only">
                Filter status stok
              </label>
              <select
                id="items-filter-status"
                className="select"
                value={status}
                onChange={(e) => updateParam('status', e.target.value)}
              >
                <option value="">Semua status</option>
                <option value="perlu_diisi">Perlu diisi (Habis &amp; Menipis)</option>
                <option value="habis">Habis</option>
                <option value="menipis">Menipis</option>
                <option value="tersedia">Tersedia</option>
              </select>
            </div>

            {hasActiveFilter && (
              <button type="button" className="btn btn-sm" onClick={handleResetFilters}>
                <X size={14} aria-hidden="true" />
                Hapus filter
              </button>
            )}
          </div>
        </div>

        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th scope="col">
                  <button
                    type="button"
                    className={styles.sortBtn}
                    onClick={() => toggleSort('name')}
                    aria-label="Urutkan berdasarkan nama barang"
                  >
                    <span>Nama barang / SKU</span>
                    <ArrowUpDown size={13} aria-hidden="true" />
                  </button>
                </th>
                <th scope="col" className="hide-mobile">
                  <button
                    type="button"
                    className={styles.sortBtn}
                    onClick={() => toggleSort('category')}
                    aria-label="Urutkan berdasarkan kategori"
                  >
                    <span>Kategori</span>
                    <ArrowUpDown size={13} aria-hidden="true" />
                  </button>
                </th>
                <th scope="col" className="col-num">
                  <button
                    type="button"
                    className={`${styles.sortBtn} ${styles.sortBtnRight}`}
                    onClick={() => toggleSort('balance')}
                    aria-label="Urutkan berdasarkan saldo"
                  >
                    <span>Saldo</span>
                    <ArrowUpDown size={13} aria-hidden="true" />
                  </button>
                </th>
                <th scope="col" className="col-num hide-mobile">
                  <button
                    type="button"
                    className={`${styles.sortBtn} ${styles.sortBtnRight}`}
                    onClick={() => toggleSort('min_stock')}
                    aria-label="Urutkan berdasarkan stok minimum"
                  >
                    <span>Minimum</span>
                    <ArrowUpDown size={13} aria-hidden="true" />
                  </button>
                </th>
                <th scope="col">
                  <button
                    type="button"
                    className={styles.sortBtn}
                    onClick={() => toggleSort('status')}
                    aria-label="Urutkan berdasarkan status"
                  >
                    <span>Status</span>
                    <ArrowUpDown size={13} aria-hidden="true" />
                  </button>
                </th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <TableSkeletonRows
                  columns={5}
                  columnClasses={['', 'hide-mobile', 'col-num', 'col-num hide-mobile', '']}
                />
              ) : rows.length === 0 ? (
                <EmptyTableState
                  colSpan={5}
                  title={hasActiveFilter ? 'Tidak ada barang yang cocok' : 'Belum ada barang terdaftar'}
                  description={
                    hasActiveFilter
                      ? 'Ubah kata kunci pencarian atau hapus filter yang aktif.'
                      : 'Tambahkan SKU barang pertama untuk mulai mencatat persediaan gudang.'
                  }
                  hasActiveFilter={hasActiveFilter}
                  onResetFilter={handleResetFilters}
                  action={
                    !hasActiveFilter && canCreate ? (
                      <button type="button" className="btn btn-primary btn-sm" onClick={() => setCreateOpen(true)}>
                        <Plus size={15} aria-hidden="true" />
                        Tambah barang
                      </button>
                    ) : undefined
                  }
                />
              ) : (
                rows.map((item) => (
                  <tr key={item.id}>
                    <td>
                      <Link
                        to={`/barang/${item.id}`}
                        state={{ fromSearch: currentQueryString }}
                        className="item-title-link"
                      >
                        {item.name}
                      </Link>
                      <span className="sku-sub">{item.sku}</span>
                    </td>
                    <td className="hide-mobile" style={{ color: 'var(--text-secondary)' }}>
                      {item.category_name}
                    </td>
                    <td className="col-num">
                      <strong>{formatNumber(item.balance)}</strong>{' '}
                      <span style={{ color: 'var(--text-muted)' }}>{item.unit}</span>
                    </td>
                    <td className="col-num hide-mobile" style={{ color: 'var(--text-secondary)' }}>
                      {formatNumber(item.min_stock)} {item.unit}
                    </td>
                    <td>
                      <StockStatusBadge status={item.status} />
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
          noun="barang"
          onPageChange={(nextPage) => {
            const next = new URLSearchParams(searchParams);
            next.set('page', String(nextPage));
            setSearchParams(next);
          }}
        />
      </section>

      <ItemFormModal
        open={createOpen}
        mode="create"
        onClose={() => setCreateOpen(false)}
        onPermissionDenied={() => void refreshPermissions()}
        onSaved={() => {
          setCreateOpen(false);
          void loadData();
        }}
      />
    </div>
  );
}
