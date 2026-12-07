import { useCallback, useEffect, useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, ArrowLeftRight, Pencil, Trash2 } from 'lucide-react';
import { useAuth } from '../../app/AuthContext';
import type { ItemDetail, MovementRow } from '../../lib/database.types';
import type { AppErrorInfo } from '../../lib/errors';
import { formatDateTimeWib, formatNumber } from '../../lib/format';
import { DirectionBadge, StockStatusBadge } from '../../components/StatusBadge';
import { ConfirmDeleteDialog } from '../../components/ConfirmDeleteDialog';
import { ErrorPanel, TableSkeletonRows } from '../../components/DataStates';
import { PaginationBar } from '../../components/PaginationBar';
import { deleteItem, getItem } from './itemsApi';
import { ItemFormModal } from './ItemFormModal';
import { listMovements } from '../movements/movementsApi';
import { MovementFormModal } from '../movements/MovementFormModal';

const HISTORY_PAGE_SIZE = 25;

export function ItemDetailPage() {
  const { id } = useParams<{ id: string }>();
  const location = useLocation();
  const navigate = useNavigate();
  const { hasPermission, refreshPermissions } = useAuth();

  const fromSearch = (location.state as { fromSearch?: string } | null)?.fromSearch ?? '';
  const backToCatalog = fromSearch ? `/barang?${fromSearch}` : '/barang';

  const [item, setItem] = useState<ItemDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [movements, setMovements] = useState<MovementRow[]>([]);
  const [movTotal, setMovTotal] = useState(0);
  const [movPage, setMovPage] = useState(1);
  const [movLoading, setMovLoading] = useState(false);
  const [movError, setMovError] = useState<string | null>(null);

  const [editOpen, setEditOpen] = useState(false);
  const [movementOpen, setMovementOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  const canUpdate = hasPermission('items.update') && hasPermission('categories.read');
  const canDelete = hasPermission('items.delete');
  const canReadMovements = hasPermission('movements.read');
  const canPostMovement = hasPermission('movements.post');

  const loadItem = useCallback(async () => {
    if (!id) return;
    setLoading(true);
    setError(null);
    try {
      const data = await getItem(id);
      setItem(data);
    } catch (err) {
      const info = err as AppErrorInfo;
      if (info.isPermissionDenied) void refreshPermissions();
      setError(info.message ?? 'Gagal memuat detail barang.');
    } finally {
      setLoading(false);
    }
  }, [id, refreshPermissions]);

  const loadHistory = useCallback(async () => {
    if (!id || !canReadMovements) return;
    setMovLoading(true);
    setMovError(null);
    try {
      const res = await listMovements({
        itemId: id,
        page: movPage,
        pageSize: HISTORY_PAGE_SIZE,
      });
      setMovements(res.rows);
      setMovTotal(res.totalCount);
    } catch (err) {
      const info = err as AppErrorInfo;
      if (info.isPermissionDenied) void refreshPermissions();
      setMovError(info.message ?? 'Gagal memuat riwayat mutasi barang.');
    } finally {
      setMovLoading(false);
    }
  }, [id, canReadMovements, movPage, refreshPermissions]);

  useEffect(() => {
    void loadItem();
  }, [loadItem]);

  useEffect(() => {
    void loadHistory();
  }, [loadHistory]);

  const handleDelete = async () => {
    if (!item) return;
    setDeleting(true);
    setDeleteError(null);
    try {
      await deleteItem({ id: item.id, expectedUpdatedAt: item.updated_at });
      navigate(backToCatalog, { replace: true });
    } catch (err) {
      const info = err as AppErrorInfo;
      if (info.isPermissionDenied) void refreshPermissions();
      setDeleteError(info.message ?? 'Gagal menghapus barang.');
    } finally {
      setDeleting(false);
    }
  };

  if (loading) {
    return (
      <div style={{ marginTop: 28 }} className="surface-section" aria-busy="true">
        <span className="skeleton-bar" style={{ width: '48%', height: 28, display: 'block' }} />
        <span className="skeleton-bar" style={{ width: '30%', marginTop: 12, display: 'block' }} />
      </div>
    );
  }

  if (error) {
    return (
      <div style={{ marginTop: 28 }}>
        <ErrorPanel message={error} onRetry={() => void loadItem()} />
      </div>
    );
  }

  if (!item) {
    return (
      <div style={{ marginTop: 28 }} className="surface-section">
        <h1 style={{ margin: '0 0 8px', fontSize: 22 }}>Barang tidak ditemukan</h1>
        <p style={{ margin: '0 0 16px', color: 'var(--text-muted)' }}>
          Data SKU yang diminta tidak tersedia atau sudah dihapus.
        </p>
        <Link to={backToCatalog} className="btn">
          <ArrowLeft size={15} aria-hidden="true" />
          Kembali ke Barang
        </Link>
      </div>
    );
  }

  return (
    <div>
      <div style={{ marginTop: 20 }}>
        <Link to={backToCatalog} className="btn btn-sm">
          <ArrowLeft size={15} aria-hidden="true" />
          Kembali ke Barang
        </Link>
      </div>

      <header className="page-header">
        <div>
          <h1 className="page-title">{item.name}</h1>
          <p className="page-subtitle">
            <span className="mono" style={{ fontWeight: 600, color: 'var(--text-primary)' }}>
              {item.sku}
            </span>{' '}
            · {item.category_name}
          </p>
        </div>
        <div className="page-actions">
          {canPostMovement && (
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => setMovementOpen(true)}
            >
              <ArrowLeftRight size={16} aria-hidden="true" />
              Catat mutasi
            </button>
          )}
          {canUpdate && (
            <button type="button" className="btn" onClick={() => setEditOpen(true)}>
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

      {notice && (
        <div className="alert alert-success" role="status" style={{ marginBottom: 16 }}>
          <span>{notice}</span>
        </div>
      )}

      {/* Ringkasan stok & atribut master */}
      <section className="surface-section" style={{ marginBottom: 20 }}>
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))',
            gap: 20,
            alignItems: 'center',
          }}
        >
          <div>
            <div style={{ fontSize: 12, fontWeight: 600, color: 'var(--text-muted)' }}>
              Saldo tersedia
            </div>
            <div
              className="tabular-nums"
              style={{ marginTop: 4, fontSize: 30, fontWeight: 700, letterSpacing: '-0.02em' }}
            >
              {formatNumber(item.balance)}{' '}
              <span style={{ fontSize: 15, fontWeight: 500, color: 'var(--text-muted)' }}>
                {item.unit}
              </span>
            </div>
          </div>

          <div>
            <div style={{ fontSize: 12, fontWeight: 600, color: 'var(--text-muted)' }}>
              Stok minimum
            </div>
            <div className="tabular-nums" style={{ marginTop: 6, fontSize: 18, fontWeight: 600 }}>
              {formatNumber(item.min_stock)} {item.unit}
            </div>
          </div>

          <div>
            <div style={{ fontSize: 12, fontWeight: 600, color: 'var(--text-muted)' }}>
              Status stok
            </div>
            <div style={{ marginTop: 8 }}>
              <StockStatusBadge status={item.status} />
            </div>
          </div>

          <div>
            <div style={{ fontSize: 12, fontWeight: 600, color: 'var(--text-muted)' }}>
              Kategori &amp; pembaruan
            </div>
            <div style={{ marginTop: 6, fontSize: 14, fontWeight: 500 }}>{item.category_name}</div>
            <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 2 }}>
              Diperbarui {formatDateTimeWib(item.updated_at)}
            </div>
          </div>
        </div>
      </section>

      {/* Riwayat mutasi barang */}
      {canReadMovements && (
        <section className="surface-panel" aria-label="Riwayat mutasi barang">
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              padding: '16px 18px',
              borderBottom: '1px solid var(--border-row)',
              gap: 12,
              flexWrap: 'wrap',
            }}
          >
            <div>
              <h2 style={{ margin: 0, fontSize: 16, fontWeight: 700 }}>Riwayat mutasi</h2>
              <div style={{ fontSize: 13, color: 'var(--text-muted)', marginTop: 2 }}>
                Catatan permanen seluruh penerimaan dan pemakaian SKU ini (waktu WIB)
              </div>
            </div>
            {canPostMovement && (
              <button
                type="button"
                className="btn btn-sm btn-primary"
                onClick={() => setMovementOpen(true)}
              >
                <ArrowLeftRight size={14} aria-hidden="true" />
                Catat mutasi
              </button>
            )}
          </div>

          {movError ? (
            <div style={{ padding: 16 }}>
              <ErrorPanel message={movError} onRetry={() => void loadHistory()} />
            </div>
          ) : (
            <>
              <div className="table-wrap">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th scope="col">Waktu (WIB)</th>
                      <th scope="col">Jenis</th>
                      <th scope="col" className="col-num">
                        Jumlah
                      </th>
                      <th scope="col">Referensi</th>
                      <th scope="col" className="hide-mobile">
                        Pemasok / Catatan
                      </th>
                      <th scope="col">Pelaku</th>
                    </tr>
                  </thead>
                  <tbody>
                    {movLoading ? (
                      <TableSkeletonRows
                        columns={6}
                        rows={4}
                        columnClasses={['', '', 'col-num', '', 'hide-mobile', '']}
                      />
                    ) : movements.length === 0 ? (
                      <tr>
                        <td colSpan={6} style={{ padding: '40px 20px', textAlign: 'center' }}>
                          <div style={{ fontWeight: 600, color: 'var(--text-primary)' }}>
                            Belum ada mutasi untuk barang ini
                          </div>
                          <div style={{ fontSize: 13, color: 'var(--text-muted)', marginTop: 4 }}>
                            Saldo saat ini 0 {item.unit}. Catat penerimaan pertama untuk menambah stok.
                          </div>
                          {canPostMovement && (
                            <div style={{ marginTop: 14 }}>
                              <button
                                type="button"
                                className="btn btn-primary btn-sm"
                                onClick={() => setMovementOpen(true)}
                              >
                                <ArrowLeftRight size={14} aria-hidden="true" />
                                Catat mutasi
                              </button>
                            </div>
                          )}
                        </td>
                      </tr>
                    ) : (
                      movements.map((mov) => (
                        <tr key={mov.id}>
                          <td style={{ whiteSpace: 'nowrap', fontSize: 13 }}>
                            {formatDateTimeWib(mov.created_at)}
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
                          <td className="hide-mobile" style={{ color: 'var(--text-secondary)', fontSize: 13 }}>
                            {mov.supplier_name && <div>Pemasok: {mov.supplier_name}</div>}
                            {mov.note && <div>{mov.note}</div>}
                            {!mov.supplier_name && !mov.note && '—'}
                          </td>
                          <td style={{ fontSize: 13 }}>{mov.actor_name}</td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>

              {movTotal > 0 && (
                <PaginationBar
                  page={movPage}
                  pageSize={HISTORY_PAGE_SIZE}
                  totalCount={movTotal}
                  noun="mutasi"
                  onPageChange={setMovPage}
                />
              )}
            </>
          )}
        </section>
      )}

      <ItemFormModal
        open={editOpen}
        mode="edit"
        initialItem={item}
        onClose={() => setEditOpen(false)}
        onPermissionDenied={() => void refreshPermissions()}
        onSaved={() => {
          setEditOpen(false);
          setNotice('Perubahan data barang berhasil disimpan.');
          void loadItem();
        }}
      />

      <MovementFormModal
        open={movementOpen}
        lockedItem={item}
        onClose={() => setMovementOpen(false)}
        onPermissionDenied={() => void refreshPermissions()}
        onSuccess={() => {
          setMovementOpen(false);
          setNotice('Mutasi stok berhasil dicatat dan saldo telah diperbarui.');
          setMovPage(1);
          void loadItem();
          void loadHistory();
        }}
      />

      <ConfirmDeleteDialog
        open={deleteOpen}
        entityLabel="barang"
        targetName={item.name}
        targetCode={item.sku}
        impactMessage="Barang yang sudah memiliki riwayat mutasi tidak dapat dihapus. Jika belum pernah dimutasi, penghapusan bersifat permanen."
        errorMessage={deleteError}
        submitting={deleting}
        onCancel={() => setDeleteOpen(false)}
        onConfirm={handleDelete}
      />
    </div>
  );
}
