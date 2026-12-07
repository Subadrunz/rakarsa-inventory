import { useCallback, useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ArrowLeftRight, Search, X } from 'lucide-react';
import { useAuth } from '../../app/AuthContext';
import type { MovementDirection, MovementRow } from '../../lib/database.types';
import type { AppErrorInfo } from '../../lib/errors';
import { formatDateTimeWib, formatNumber } from '../../lib/format';
import { DirectionBadge } from '../../components/StatusBadge';
import { PaginationBar } from '../../components/PaginationBar';
import { EmptyTableState, ErrorPanel, TableSkeletonRows } from '../../components/DataStates';
import { listMovements } from './movementsApi';
import { MovementFormModal } from './MovementFormModal';

const PAGE_SIZE = 25;

export function MovementsPage() {
  const { hasPermission, refreshPermissions } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();

  const sku = searchParams.get('sku') ?? '';
  const direction = (searchParams.get('direction') as MovementDirection | '') ?? '';
  const startDate = searchParams.get('start') ?? '';
  const endDate = searchParams.get('end') ?? '';
  const page = Math.max(1, Number(searchParams.get('page') ?? '1') || 1);

  const [skuInput, setSkuInput] = useState(sku);
  const [rows, setRows] = useState<MovementRow[]>([]);
  const [totalCount, setTotalCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  const canPost = hasPermission('movements.post');

  useEffect(() => {
    setSkuInput(sku);
  }, [sku]);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await listMovements({
        sku,
        direction,
        startDateWib: startDate,
        endDateWib: endDate,
        page,
        pageSize: PAGE_SIZE,
      });
      setRows(res.rows);
      setTotalCount(res.totalCount);
    } catch (err) {
      const info = err as AppErrorInfo;
      if (info.isPermissionDenied) void refreshPermissions();
      setError(info.message ?? 'Gagal memuat riwayat mutasi stok.');
    } finally {
      setLoading(false);
    }
  }, [sku, direction, startDate, endDate, page, refreshPermissions]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  useEffect(() => {
    if (skuInput === sku) return;
    const t = window.setTimeout(() => {
      const next = new URLSearchParams(searchParams);
      if (skuInput.trim()) next.set('sku', skuInput.trim());
      else next.delete('sku');
      next.delete('page');
      setSearchParams(next, { replace: true });
    }, 250);
    return () => window.clearTimeout(t);
  }, [skuInput, sku, searchParams, setSearchParams]);

  const updateParam = (key: string, value: string) => {
    const next = new URLSearchParams(searchParams);
    if (value) next.set(key, value);
    else next.delete(key);
    next.delete('page');
    setSearchParams(next, { replace: true });
  };

  const resetFilters = () => {
    setSkuInput('');
    setSearchParams({}, { replace: true });
  };

  const hasFilter = Boolean(sku || direction || startDate || endDate);

  return (
    <div>
      <header className="page-header">
        <div>
          <h1 className="page-title">Mutasi stok</h1>
          <p className="page-subtitle">
            Riwayat permanen penerimaan dan pemakaian barang (zona waktu WIB)
          </p>
        </div>
        {canPost && (
          <div className="page-actions">
            <button type="button" className="btn btn-primary" onClick={() => setModalOpen(true)}>
              <ArrowLeftRight size={16} aria-hidden="true" />
              Catat mutasi
            </button>
          </div>
        )}
      </header>

      {notice && (
        <div className="alert alert-success" role="status" style={{ marginBottom: 16 }}>
          <span>{notice}</span>
        </div>
      )}

      {error && (
        <div style={{ marginBottom: 16 }}>
          <ErrorPanel message={error} onRetry={() => void loadData()} />
        </div>
      )}

      <section className="surface-panel" aria-label="Riwayat mutasi stok">
        <div className="toolbar">
          <div className="toolbar-search">
            <label htmlFor="mov-filter-sku" className="sr-only">
              Filter berdasarkan SKU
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
              id="mov-filter-sku"
              type="search"
              className="input mono"
              style={{ paddingLeft: 36 }}
              placeholder="Filter SKU (mis. NET-UTP-01)…"
              value={skuInput}
              onChange={(e) => setSkuInput(e.target.value)}
            />
          </div>

          <div className="toolbar-filters">
            <label htmlFor="mov-filter-dir" className="sr-only">
              Filter arah mutasi
            </label>
            <select
              id="mov-filter-dir"
              className="select"
              style={{ width: 'auto', minWidth: 136 }}
              value={direction}
              onChange={(e) => updateParam('direction', e.target.value)}
            >
              <option value="">Semua arah</option>
              <option value="IN">Masuk</option>
              <option value="OUT">Keluar</option>
            </select>

            <label htmlFor="mov-filter-start" className="sr-only">
              Tanggal mulai (WIB)
            </label>
            <input
              id="mov-filter-start"
              type="date"
              className="input"
              style={{ width: 'auto' }}
              value={startDate}
              onChange={(e) => updateParam('start', e.target.value)}
              title="Tanggal mulai (WIB)"
              aria-label="Tanggal mulai (WIB)"
            />

            <label htmlFor="mov-filter-end" className="sr-only">
              Tanggal akhir (WIB)
            </label>
            <input
              id="mov-filter-end"
              type="date"
              className="input"
              style={{ width: 'auto' }}
              value={endDate}
              onChange={(e) => updateParam('end', e.target.value)}
              title="Tanggal akhir inklusif (WIB)"
              aria-label="Tanggal akhir inklusif (WIB)"
            />

            {hasFilter && (
              <button type="button" className="btn btn-sm" onClick={resetFilters}>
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
                <th scope="col">Waktu (WIB)</th>
                <th scope="col">Barang / SKU</th>
                <th scope="col">Jenis</th>
                <th scope="col" className="col-num">
                  Jumlah
                </th>
                <th scope="col">Referensi</th>
                <th scope="col" className="hide-mobile">
                  Pemasok &amp; Catatan
                </th>
                <th scope="col" className="hide-mobile">
                  Pelaku
                </th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <TableSkeletonRows
                  columns={7}
                  columnClasses={['', '', '', 'col-num', '', 'hide-mobile', 'hide-mobile']}
                />
              ) : rows.length === 0 ? (
                <EmptyTableState
                  colSpan={7}
                  title={hasFilter ? 'Tidak ada mutasi yang sesuai filter' : 'Belum ada riwayat mutasi'}
                  description={
                    hasFilter
                      ? 'Periksa kembali filter SKU, arah transaksi, atau rentang tanggal WIB.'
                      : 'Mutasi penerimaan dan pemakaian yang dicatat akan tampil di sini.'
                  }
                  hasActiveFilter={hasFilter}
                  onResetFilter={resetFilters}
                  action={
                    !hasFilter && canPost ? (
                      <button
                        type="button"
                        className="btn btn-primary btn-sm"
                        onClick={() => setModalOpen(true)}
                      >
                        <ArrowLeftRight size={14} aria-hidden="true" />
                        Catat mutasi
                      </button>
                    ) : undefined
                  }
                />
              ) : (
                rows.map((mov) => (
                  <tr key={mov.id}>
                    <td style={{ whiteSpace: 'nowrap', fontSize: 13 }}>
                      {formatDateTimeWib(mov.created_at)}
                    </td>
                    <td>
                      <Link to={`/barang/${mov.item_id}`} className="item-title-link">
                        {mov.item_name}
                      </Link>
                      <span className="sku-sub">{mov.item_sku}</span>
                    </td>
                    <td>
                      <DirectionBadge direction={mov.direction} />
                    </td>
                    <td className="col-num">
                      <strong>
                        {mov.direction === 'IN' ? '+' : '−'}
                        {formatNumber(mov.qty)}
                      </strong>{' '}
                      <span style={{ color: 'var(--text-muted)' }}>{mov.item_unit}</span>
                    </td>
                    <td className="mono" style={{ fontSize: 13 }}>
                      {mov.reference}
                    </td>
                    <td className="hide-mobile" style={{ fontSize: 13, color: 'var(--text-secondary)' }}>
                      {mov.supplier_name && <div>{mov.supplier_name}</div>}
                      {mov.note && <div style={{ color: 'var(--text-muted)' }}>{mov.note}</div>}
                      {!mov.supplier_name && !mov.note && '—'}
                    </td>
                    <td className="hide-mobile" style={{ fontSize: 13 }}>
                      {mov.actor_name}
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
          noun="mutasi"
          onPageChange={(nextPage) => {
            const next = new URLSearchParams(searchParams);
            next.set('page', String(nextPage));
            setSearchParams(next);
          }}
        />
      </section>

      <MovementFormModal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        onPermissionDenied={() => void refreshPermissions()}
        onSuccess={() => {
          setModalOpen(false);
          setNotice('Mutasi stok berhasil dicatat.');
          void loadData();
        }}
      />
    </div>
  );
}
