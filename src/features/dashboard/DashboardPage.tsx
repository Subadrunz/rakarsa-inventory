import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, ArrowLeftRight, Package } from 'lucide-react';
import { useAuth } from '../../app/AuthContext';
import { supabase } from '../../lib/supabase';
import type { DashboardSummary } from '../../lib/database.types';
import { parseAppError, type AppErrorInfo } from '../../lib/errors';
import { formatDateTimeWib, formatNumber } from '../../lib/format';
import { DirectionBadge, StockStatusBadge } from '../../components/StatusBadge';
import { ErrorPanel } from '../../components/DataStates';
import styles from './DashboardPage.module.css';

export function DashboardPage() {
  const { access, hasPermission, refreshPermissions } = useAuth();
  const [summary, setSummary] = useState<DashboardSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadSummary = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const { data, error: rpcError } = await supabase.rpc('get_dashboard_summary');
      if (rpcError) throw parseAppError(rpcError);
      setSummary(data as DashboardSummary);
    } catch (err) {
      const info = err as AppErrorInfo;
      if (info.isPermissionDenied) void refreshPermissions();
      setError(info.message ?? 'Gagal memuat ringkasan gudang.');
    } finally {
      setLoading(false);
    }
  }, [refreshPermissions]);

  useEffect(() => {
    void loadSummary();
  }, [loadSummary]);

  const canPostMovement = hasPermission('movements.post');

  return (
    <div>
      <header className="page-header">
        <div>
          <h1 className="page-title">Ringkasan</h1>
          <p className="page-subtitle">
            Gudang kampus · Selamat datang, {access?.display_name ?? 'Pengguna'}
          </p>
        </div>
        <div className="page-actions">
          {hasPermission('items.read') && (
            <Link to="/barang" className="btn">
              <Package size={16} aria-hidden="true" />
              Daftar barang
            </Link>
          )}
          {canPostMovement && (
            <Link to="/mutasi" className="btn btn-primary">
              <ArrowLeftRight size={16} aria-hidden="true" />
              Catat mutasi
            </Link>
          )}
        </div>
      </header>

      {error && (
        <div style={{ marginBottom: 16 }}>
          <ErrorPanel message={error} onRetry={() => void loadSummary()} />
        </div>
      )}

      {loading ? (
        <div className={styles.metricStrip} aria-busy="true">
          <div className={styles.metricCell}>
            <span className="skeleton-bar" style={{ width: '50%' }} />
            <span className="skeleton-bar" style={{ width: '35%', height: 28, marginTop: 10, display: 'block' }} />
          </div>
          <div className={styles.metricCell}>
            <span className="skeleton-bar" style={{ width: '55%' }} />
            <span className="skeleton-bar" style={{ width: '35%', height: 28, marginTop: 10, display: 'block' }} />
          </div>
          <div className={styles.metricCell}>
            <span className="skeleton-bar" style={{ width: '45%' }} />
            <span className="skeleton-bar" style={{ width: '35%', height: 28, marginTop: 10, display: 'block' }} />
          </div>
        </div>
      ) : summary ? (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
          {/* Indikator utama dalam satu permukaan terpadu */}
          {summary.can_read_items && (
            <section className={styles.metricStrip} aria-label="Ringkasan persediaan">
              <Link to="/barang" className={styles.metricCellLink}>
                <span className={styles.metricLabel}>Total SKU terdaftar</span>
                <span className={`${styles.metricValue} tabular-nums`}>
                  {formatNumber(summary.total_sku)}
                </span>
                <span className={styles.metricMeta}>Buka katalog barang</span>
              </Link>

              <Link to="/barang?status=perlu_diisi" className={styles.metricCellLink}>
                <span className={styles.metricLabel}>Perlu diisi (saldo ≤ minimum)</span>
                <span
                  className={`${styles.metricValue} tabular-nums ${
                    summary.attention_count > 0 ? styles.metricValueWarn : ''
                  }`}
                >
                  {formatNumber(summary.attention_count)}
                </span>
                <span className={styles.metricMeta}>
                  {formatNumber(summary.out_of_stock_count)} habis · {formatNumber(summary.low_stock_count)} menipis
                </span>
              </Link>

              <Link to="/barang?status=habis" className={styles.metricCellLink}>
                <span className={styles.metricLabel}>Stok habis (saldo 0)</span>
                <span
                  className={`${styles.metricValue} tabular-nums ${
                    summary.out_of_stock_count > 0 ? styles.metricValueDanger : ''
                  }`}
                >
                  {formatNumber(summary.out_of_stock_count)}
                </span>
                <span className={styles.metricMeta}>Lihat barang habis</span>
              </Link>
            </section>
          )}

          {/* Daftar barang yang perlu diisi */}
          {summary.can_read_items && (
            <section className="surface-panel" aria-label="Daftar barang perlu diisi">
              <div className={styles.sectionHeader}>
                <div>
                  <h2 className={styles.sectionTitle}>Barang perlu diisi</h2>
                  <p className={styles.sectionSub}>
                    SKU dengan saldo 0 (Habis) atau pada/di bawah stok minimum (Menipis)
                  </p>
                </div>
                <Link to="/barang?status=perlu_diisi" className="btn btn-sm">
                  Lihat semua ({formatNumber(summary.attention_count)})
                  <ArrowRight size={14} aria-hidden="true" />
                </Link>
              </div>

              <div className="table-wrap">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th scope="col">Nama barang / SKU</th>
                      <th scope="col" className="hide-mobile">
                        Kategori
                      </th>
                      <th scope="col" className="col-num">
                        Saldo
                      </th>
                      <th scope="col" className="col-num hide-mobile">
                        Minimum
                      </th>
                      <th scope="col">Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {summary.attention_items.length === 0 ? (
                      <tr>
                        <td colSpan={5} style={{ padding: '28px 18px', textAlign: 'center', color: 'var(--text-muted)' }}>
                          Semua barang saat ini berada di atas batas minimum.
                        </td>
                      </tr>
                    ) : (
                      summary.attention_items.map((item) => (
                        <tr key={item.id}>
                          <td>
                            <Link to={`/barang/${item.id}`} className="item-title-link">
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
            </section>
          )}

          {/* Lima mutasi terbaru */}
          {summary.can_read_movements && (
            <section className="surface-panel" aria-label="Lima mutasi terakhir">
              <div className={styles.sectionHeader}>
                <div>
                  <h2 className={styles.sectionTitle}>Lima mutasi terakhir</h2>
                  <p className={styles.sectionSub}>Transaksi terbaru pada buku mutasi gudang</p>
                </div>
                <Link to="/mutasi" className="btn btn-sm">
                  Buka riwayat lengkap
                  <ArrowRight size={14} aria-hidden="true" />
                </Link>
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
                      <th scope="col" className="hide-mobile">
                        Referensi
                      </th>
                      <th scope="col" className="hide-mobile">
                        Pelaku
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {summary.recent_movements.length === 0 ? (
                      <tr>
                        <td colSpan={6} style={{ padding: '28px 18px', textAlign: 'center', color: 'var(--text-muted)' }}>
                          Belum ada mutasi stok yang dicatat.
                        </td>
                      </tr>
                    ) : (
                      summary.recent_movements.map((mov) => (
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
                          <td className="mono hide-mobile" style={{ fontSize: 13 }}>
                            {mov.reference}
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
            </section>
          )}

          {!summary.can_read_items && !summary.can_read_movements && (
            <section className="surface-section">
              <p style={{ margin: 0, color: 'var(--text-secondary)' }}>
                Peran Anda saat ini tidak memiliki izin baca barang maupun mutasi. Gunakan menu di
                samping sesuai izin yang diberikan Administrator.
              </p>
            </section>
          )}
        </div>
      ) : null}
    </div>
  );
}
