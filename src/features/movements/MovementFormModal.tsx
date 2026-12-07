import { useEffect, useRef, useState, type FormEvent } from 'react';
import { ArrowDownLeft, ArrowUpRight } from 'lucide-react';
import { Modal } from '../../components/Modal';
import { StockStatusBadge } from '../../components/StatusBadge';
import type { ItemDetail, ItemListRow, MovementDirection } from '../../lib/database.types';
import type { AppErrorInfo } from '../../lib/errors';
import { computeStockStatus, formatNumber } from '../../lib/format';
import { listAllSuppliersForSelect } from '../suppliers/suppliersApi';
import { listItems } from '../items/itemsApi';
import { postMovement } from './movementsApi';
import styles from './MovementFormModal.module.css';

interface MovementFormModalProps {
  open: boolean;
  lockedItem?: ItemDetail | null;
  onClose: () => void;
  onSuccess: () => void;
  onPermissionDenied?: () => void;
}

function generateRequestId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (ch) => {
    const r = (Math.random() * 16) | 0;
    const v = ch === 'x' ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

export function MovementFormModal({
  open,
  lockedItem,
  onClose,
  onSuccess,
  onPermissionDenied,
}: MovementFormModalProps) {
  const [items, setItems] = useState<ItemListRow[]>([]);
  const [suppliers, setSuppliers] = useState<Array<{ id: string; code: string; name: string }>>([]);
  const [loadingOptions, setLoadingOptions] = useState(false);

  const [selectedItemId, setSelectedItemId] = useState('');
  const [direction, setDirection] = useState<MovementDirection>('IN');
  const [qtyText, setQtyText] = useState('');
  const [supplierId, setSupplierId] = useState('');
  const [reference, setReference] = useState('');
  const [note, setNote] = useState('');
  const [liveBalanceOverride, setLiveBalanceOverride] = useState<number | null>(null);

  const [errors, setErrors] = useState<{
    itemId?: string;
    qty?: string;
    reference?: string;
    note?: string;
    root?: string;
  }>({});
  const [submitting, setSubmitting] = useState(false);

  // request_id tetap sama untuk retry pada payload yang identik (docs/TEKNIS.md)
  const requestIdRef = useRef<string>(generateRequestId());
  const qtyInputRef = useRef<HTMLInputElement>(null);

  const resetRequestId = () => {
    requestIdRef.current = generateRequestId();
  };

  useEffect(() => {
    if (!open) return;

    setDirection('IN');
    setQtyText('');
    setSupplierId('');
    setReference('');
    setNote('');
    setErrors({});
    setLiveBalanceOverride(null);
    resetRequestId();

    if (lockedItem) {
      setSelectedItemId(lockedItem.id);
    } else {
      setSelectedItemId('');
    }

    setLoadingOptions(true);
    const promises: Promise<unknown>[] = [
      listAllSuppliersForSelect()
        .then(setSuppliers)
        .catch(() => setSuppliers([])),
    ];

    if (!lockedItem) {
      promises.push(
        listItems({ page: 1, pageSize: 25, sort: 'name', dir: 'asc' })
          .then((res) => {
            setItems(res.rows);
            if (res.rows.length > 0) {
              setSelectedItemId((prev) => prev || res.rows[0].id);
            }
          })
          .catch(() => setItems([])),
      );
    }

    void Promise.all(promises).finally(() => setLoadingOptions(false));
  }, [open, lockedItem]);

  const activeItem = lockedItem ?? items.find((i) => i.id === selectedItemId) ?? null;
  const currentBalance = liveBalanceOverride ?? activeItem?.balance ?? 0;
  const minStock = activeItem?.min_stock ?? 0;
  const unit = activeItem?.unit ?? 'unit';

  const trimmedQty = qtyText.trim();
  const isStrictInt = /^\d+$/.test(trimmedQty);
  const parsedQty = isStrictInt ? Number(trimmedQty) : null;
  const previewBalance =
    parsedQty !== null && parsedQty > 0
      ? direction === 'IN'
        ? currentBalance + parsedQty
        : currentBalance - parsedQty
      : null;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const errs: typeof errors = {};

    const itemId = lockedItem ? lockedItem.id : selectedItemId;
    if (!itemId) errs.itemId = 'Barang wajib dipilih.';

    if (!trimmedQty) {
      errs.qty = 'Jumlah mutasi wajib diisi.';
    } else if (!/^\d+$/.test(trimmedQty)) {
      errs.qty = 'Jumlah harus berupa bilangan bulat positif tanpa desimal atau tanda negatif.';
    } else {
      const n = Number(trimmedQty);
      if (!Number.isSafeInteger(n) || n < 1 || n > 1_000_000_000) {
        errs.qty = 'Jumlah harus antara 1 hingga 1.000.000.000.';
      } else if (direction === 'OUT' && n > currentBalance) {
        errs.qty = `Stok tersedia ${formatNumber(currentBalance)} ${unit}, permintaan ${formatNumber(n)} ${unit}.`;
      }
    }

    const cleanRef = reference.trim();
    if (!cleanRef) errs.reference = 'Nomor referensi wajib diisi (mis. TER-001 atau PK-001).';
    else if (cleanRef.length > 80) errs.reference = 'Referensi maksimal 80 karakter.';

    if (note.trim().length > 500) {
      errs.note = 'Catatan maksimal 500 karakter.';
    }

    if (Object.keys(errs).length > 0) {
      setErrors(errs);
      if (errs.qty) qtyInputRef.current?.focus();
      return;
    }

    setSubmitting(true);
    setErrors({});
    try {
      await postMovement({
        itemId,
        direction,
        qty: Number(trimmedQty),
        supplierId: direction === 'IN' ? supplierId || null : null,
        reference: cleanRef,
        note: note.trim() || undefined,
        requestId: requestIdRef.current,
      });
      resetRequestId();
      onSuccess();
    } catch (err) {
      const info = err as AppErrorInfo;
      if (info.isPermissionDenied) onPermissionDenied?.();
      if (typeof info.latestBalance === 'number') {
        setLiveBalanceOverride(info.latestBalance);
        setErrors({
          qty: `${info.message}. Saldo terbaru saat ini ${formatNumber(info.latestBalance)} ${unit}.`,
        });
        window.setTimeout(() => qtyInputRef.current?.focus(), 0);
      } else {
        setErrors({ root: info.message ?? 'Gagal mencatat mutasi stok.' });
      }
      // Jangan reset requestId jika NETWORK_ERROR agar retry menggunakan request_id sama
      if (info.code !== 'NETWORK_ERROR') {
        resetRequestId();
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      open={open}
      title="Catat mutasi stok"
      description="Transaksi dicatat secara permanen ke buku mutasi dan langsung memperbarui saldo."
      onClose={onClose}
      closeDisabled={submitting}
      maxWidth={540}
    >
      <form onSubmit={handleSubmit} noValidate style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
        {errors.root && (
          <div className="alert alert-error" role="alert">
            <span>{errors.root}</span>
          </div>
        )}

        {/* Pilihan barang */}
        {lockedItem ? (
          <div className={styles.itemSummaryBox}>
            <div>
              <div style={{ fontWeight: 600 }}>{lockedItem.name}</div>
              <div className="mono" style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                {lockedItem.sku}
              </div>
            </div>
            <div style={{ textAlign: 'right' }}>
              <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>Saldo saat ini</div>
              <div className="tabular-nums" style={{ fontSize: 18, fontWeight: 700 }}>
                {formatNumber(currentBalance)} <span style={{ fontWeight: 400, fontSize: 14 }}>{unit}</span>
              </div>
            </div>
          </div>
        ) : (
          <div className="field-group">
            <label htmlFor="mov-item" className="field-label">
              Barang <span className="field-required">*</span>
            </label>
            <select
              id="mov-item"
              className="select"
              value={selectedItemId}
              onChange={(e) => {
                setSelectedItemId(e.target.value);
                setLiveBalanceOverride(null);
                resetRequestId();
              }}
              aria-invalid={Boolean(errors.itemId)}
              disabled={submitting || loadingOptions}
            >
              <option value="">{loadingOptions ? 'Memuat daftar barang…' : 'Pilih barang'}</option>
              {items.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.sku} — {item.name} (Saldo: {formatNumber(item.balance)} {item.unit})
                </option>
              ))}
            </select>
            {errors.itemId && (
              <span className="field-error" role="alert">
                {errors.itemId}
              </span>
            )}
          </div>
        )}

        {/* Arah mutasi */}
        <div className="field-group">
          <span className="field-label">
            Jenis transaksi <span className="field-required">*</span>
          </span>
          <div className={styles.directionGrid} role="radiogroup" aria-label="Jenis transaksi">
            <button
              type="button"
              role="radio"
              aria-checked={direction === 'IN'}
              className={`${styles.dirBtn} ${direction === 'IN' ? styles.dirBtnActiveIn : ''}`}
              onClick={() => {
                setDirection('IN');
                setErrors((prev) => ({ ...prev, qty: undefined }));
                resetRequestId();
              }}
              disabled={submitting}
            >
              <ArrowDownLeft size={16} aria-hidden="true" />
              <span>Masuk (Penerimaan)</span>
            </button>
            <button
              type="button"
              role="radio"
              aria-checked={direction === 'OUT'}
              className={`${styles.dirBtn} ${direction === 'OUT' ? styles.dirBtnActiveOut : ''}`}
              onClick={() => {
                setDirection('OUT');
                setSupplierId('');
                resetRequestId();
              }}
              disabled={submitting}
            >
              <ArrowUpRight size={16} aria-hidden="true" />
              <span>Keluar (Pemakaian)</span>
            </button>
          </div>
        </div>

        {/* Jumlah & pratinjau saldo */}
        <div className={styles.qtyRow}>
          <div className="field-group" style={{ flex: 1 }}>
            <label htmlFor="mov-qty" className="field-label">
              Jumlah ({unit}) <span className="field-required">*</span>
            </label>
            <input
              ref={qtyInputRef}
              id="mov-qty"
              type="text"
              inputMode="numeric"
              className="input tabular-nums"
              value={qtyText}
              onChange={(e) => {
                setQtyText(e.target.value);
                resetRequestId();
              }}
              aria-invalid={Boolean(errors.qty)}
              aria-describedby={errors.qty ? 'mov-qty-err' : 'mov-qty-hint'}
              disabled={submitting}
              placeholder="Contoh: 12"
            />
            {errors.qty ? (
              <span id="mov-qty-err" className="field-error" role="alert">
                {errors.qty}
              </span>
            ) : (
              <span id="mov-qty-hint" className="field-hint">
                Saldo saat ini: <strong>{formatNumber(currentBalance)} {unit}</strong> · Bilangan bulat positif.
              </span>
            )}
          </div>

          {activeItem && (
            <div className={styles.previewBox} aria-live="polite">
              <div className={styles.previewLabel}>Pratinjau saldo</div>
              {previewBalance === null ? (
                <div className={styles.previewValueMuted}>—</div>
              ) : previewBalance < 0 ? (
                <div className={styles.previewValueDanger}>
                  {formatNumber(previewBalance)} {unit}
                  <div style={{ fontSize: 11, fontWeight: 500 }}>Melebihi stok tersedia</div>
                </div>
              ) : (
                <div className={styles.previewValue}>
                  <span>
                    {formatNumber(previewBalance)} {unit}
                  </span>
                  <StockStatusBadge status={computeStockStatus(previewBalance, minStock)} />
                </div>
              )}
            </div>
          )}
        </div>

        {/* Referensi */}
        <div className="field-group">
          <label htmlFor="mov-ref" className="field-label">
            Nomor referensi <span className="field-required">*</span>
          </label>
          <input
            id="mov-ref"
            type="text"
            className="input mono"
            maxLength={80}
            value={reference}
            onChange={(e) => {
              setReference(e.target.value);
              resetRequestId();
            }}
            aria-invalid={Boolean(errors.reference)}
            aria-describedby={errors.reference ? 'mov-ref-err' : undefined}
            disabled={submitting}
            placeholder={direction === 'IN' ? 'Contoh: TER-001' : 'Contoh: PK-001'}
          />
          {errors.reference && (
            <span id="mov-ref-err" className="field-error" role="alert">
              {errors.reference}
            </span>
          )}
        </div>

        {/* Pemasok khusus IN */}
        {direction === 'IN' && (
          <div className="field-group">
            <label htmlFor="mov-supplier" className="field-label">
              Pemasok (opsional)
            </label>
            <select
              id="mov-supplier"
              className="select"
              value={supplierId}
              onChange={(e) => {
                setSupplierId(e.target.value);
                resetRequestId();
              }}
              disabled={submitting || loadingOptions}
            >
              <option value="">Tanpa pemasok</option>
              {suppliers.map((sup) => (
                <option key={sup.id} value={sup.id}>
                  {sup.code} — {sup.name}
                </option>
              ))}
            </select>
          </div>
        )}

        {/* Catatan */}
        <div className="field-group">
          <label htmlFor="mov-note" className="field-label">
            Catatan (opsional)
          </label>
          <textarea
            id="mov-note"
            className="textarea"
            maxLength={500}
            value={note}
            onChange={(e) => {
              setNote(e.target.value);
              resetRequestId();
            }}
            aria-invalid={Boolean(errors.note)}
            disabled={submitting}
            placeholder="Keterangan penerimaan, keperluan pemakaian, atau nomor referensi koreksi"
          />
          {errors.note && (
            <span className="field-error" role="alert">
              {errors.note}
            </span>
          )}
        </div>

        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 4 }}>
          <button type="button" className="btn" onClick={onClose} disabled={submitting}>
            Batal
          </button>
          <button type="submit" className="btn btn-primary" disabled={submitting || !activeItem}>
            {submitting ? 'Menyimpan mutasi…' : 'Simpan mutasi'}
          </button>
        </div>
      </form>
    </Modal>
  );
}
