import { useEffect, useState, type FormEvent } from 'react';
import { Lock } from 'lucide-react';
import { Modal } from '../../components/Modal';
import type { ItemDetail } from '../../lib/database.types';
import type { AppErrorInfo } from '../../lib/errors';
import { listAllCategoriesForSelect } from '../categories/categoriesApi';
import { createItem, updateItem } from './itemsApi';

interface ItemFormModalProps {
  open: boolean;
  mode: 'create' | 'edit';
  initialItem?: ItemDetail | null;
  onClose: () => void;
  onSaved: (itemId?: string) => void;
  onPermissionDenied?: () => void;
}

export function ItemFormModal({
  open,
  mode,
  initialItem,
  onClose,
  onSaved,
  onPermissionDenied,
}: ItemFormModalProps) {
  const [categories, setCategories] = useState<Array<{ id: string; name: string }>>([]);
  const [loadingCats, setLoadingCats] = useState(false);

  const [sku, setSku] = useState('');
  const [name, setName] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [unit, setUnit] = useState('');
  const [minStock, setMinStock] = useState('0');
  const [errors, setErrors] = useState<{
    sku?: string;
    name?: string;
    categoryId?: string;
    unit?: string;
    minStock?: string;
    root?: string;
  }>({});
  const [submitting, setSubmitting] = useState(false);

  const unitLocked = mode === 'edit' && Boolean(initialItem?.has_movements);

  useEffect(() => {
    if (!open) return;

    setErrors({});
    if (mode === 'edit' && initialItem) {
      setSku(initialItem.sku);
      setName(initialItem.name);
      setCategoryId(initialItem.category_id);
      setUnit(initialItem.unit);
      setMinStock(String(initialItem.min_stock));
    } else {
      setSku('');
      setName('');
      setCategoryId('');
      setUnit('');
      setMinStock('0');
    }

    setLoadingCats(true);
    void listAllCategoriesForSelect()
      .then((list) => {
        setCategories(list);
        if (mode === 'create' && list.length > 0) {
          setCategoryId((prev) => prev || list[0].id);
        }
      })
      .catch((err) => {
        const info = err as AppErrorInfo;
        setErrors({ root: info.message ?? 'Gagal memuat daftar kategori.' });
      })
      .finally(() => setLoadingCats(false));
  }, [open, mode, initialItem]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();

    const errs: typeof errors = {};
    const cleanSku = sku.trim().toUpperCase();
    const cleanName = name.trim();
    const cleanUnit = unit.trim();

    if (!cleanSku) errs.sku = 'SKU wajib diisi.';
    else if (cleanSku.length > 40) errs.sku = 'SKU maksimal 40 karakter.';

    if (!cleanName) errs.name = 'Nama barang wajib diisi.';
    else if (cleanName.length > 120) errs.name = 'Nama barang maksimal 120 karakter.';

    if (!categoryId) errs.categoryId = 'Kategori wajib dipilih.';

    if (!cleanUnit) errs.unit = 'Satuan wajib diisi.';
    else if (cleanUnit.length > 40) errs.unit = 'Satuan maksimal 40 karakter.';

    if (!/^\d+$/.test(minStock.trim())) {
      errs.minStock = 'Stok minimum harus bilangan bulat 0 atau lebih.';
    } else {
      const parsedMin = Number(minStock.trim());
      if (!Number.isSafeInteger(parsedMin) || parsedMin < 0 || parsedMin > 1_000_000_000) {
        errs.minStock = 'Stok minimum harus antara 0 hingga 1.000.000.000.';
      }
    }

    if (Object.keys(errs).length > 0) {
      setErrors(errs);
      return;
    }

    setSubmitting(true);
    setErrors({});
    try {
      const parsedMin = Number(minStock.trim());
      if (mode === 'create') {
        const created = await createItem({
          sku: cleanSku,
          name: cleanName,
          categoryId,
          unit: cleanUnit,
          minStock: parsedMin,
        });
        onSaved(created.id);
      } else if (initialItem) {
        await updateItem({
          id: initialItem.id,
          expectedUpdatedAt: initialItem.updated_at,
          sku: cleanSku,
          name: cleanName,
          categoryId,
          unit: unitLocked ? initialItem.unit : cleanUnit,
          minStock: parsedMin,
        });
        onSaved(initialItem.id);
      }
    } catch (err) {
      const info = err as AppErrorInfo;
      if (info.isPermissionDenied) onPermissionDenied?.();
      setErrors({ root: info.message ?? 'Gagal menyimpan data barang.' });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      open={open}
      title={mode === 'create' ? 'Tambah barang baru' : 'Ubah data barang'}
      description={
        mode === 'create'
          ? 'Barang baru dimulai dengan saldo 0. Gunakan menu Catat mutasi untuk mengisi stok awal.'
          : 'SKU disimpan huruf besar. Perubahan disimpan dengan pemeriksaan versi terbaru.'
      }
      onClose={onClose}
      closeDisabled={submitting}
    >
      <form onSubmit={handleSubmit} noValidate style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
        {errors.root && (
          <div className="alert alert-error" role="alert">
            <span>{errors.root}</span>
          </div>
        )}

        <div className="field-group">
          <label htmlFor="item-sku" className="field-label">
            SKU <span className="field-required">*</span>
          </label>
          <input
            id="item-sku"
            type="text"
            className="input mono"
            maxLength={40}
            value={sku}
            onChange={(e) => setSku(e.target.value)}
            aria-invalid={Boolean(errors.sku)}
            aria-describedby={errors.sku ? 'item-sku-err' : undefined}
            disabled={submitting}
            placeholder="Contoh: NET-UTP-01"
          />
          {errors.sku && (
            <span id="item-sku-err" className="field-error" role="alert">
              {errors.sku}
            </span>
          )}
        </div>

        <div className="field-group">
          <label htmlFor="item-name" className="field-label">
            Nama barang <span className="field-required">*</span>
          </label>
          <input
            id="item-name"
            type="text"
            className="input"
            maxLength={120}
            value={name}
            onChange={(e) => setName(e.target.value)}
            aria-invalid={Boolean(errors.name)}
            aria-describedby={errors.name ? 'item-name-err' : undefined}
            disabled={submitting}
            placeholder="Contoh: Kabel UTP Cat6"
          />
          {errors.name && (
            <span id="item-name-err" className="field-error" role="alert">
              {errors.name}
            </span>
          )}
        </div>

        <div className="field-group">
          <label htmlFor="item-category" className="field-label">
            Kategori <span className="field-required">*</span>
          </label>
          <select
            id="item-category"
            className="select"
            value={categoryId}
            onChange={(e) => setCategoryId(e.target.value)}
            aria-invalid={Boolean(errors.categoryId)}
            aria-describedby={errors.categoryId ? 'item-cat-err' : undefined}
            disabled={submitting || loadingCats}
          >
            <option value="">{loadingCats ? 'Memuat kategori…' : 'Pilih kategori'}</option>
            {categories.map((cat) => (
              <option key={cat.id} value={cat.id}>
                {cat.name}
              </option>
            ))}
          </select>
          {errors.categoryId && (
            <span id="item-cat-err" className="field-error" role="alert">
              {errors.categoryId}
            </span>
          )}
          {!loadingCats && categories.length === 0 && (
            <span className="field-hint">
              Belum ada kategori tersedia. Buat kategori terlebih dahulu di menu Kategori.
            </span>
          )}
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))', gap: 12 }}>
          <div className="field-group">
            <label htmlFor="item-unit" className="field-label">
              Satuan <span className="field-required">*</span>
            </label>
            <input
              id="item-unit"
              type="text"
              className="input"
              maxLength={40}
              value={unit}
              onChange={(e) => setUnit(e.target.value)}
              aria-invalid={Boolean(errors.unit)}
              aria-describedby={errors.unit ? 'item-unit-err' : unitLocked ? 'item-unit-lock' : undefined}
              disabled={submitting || unitLocked}
              placeholder="Contoh: rol, rim, kotak"
            />
            {unitLocked && (
              <span id="item-unit-lock" className="field-hint" style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                <Lock size={12} aria-hidden="true" />
                Satuan terkunci karena barang sudah memiliki mutasi.
              </span>
            )}
            {errors.unit && (
              <span id="item-unit-err" className="field-error" role="alert">
                {errors.unit}
              </span>
            )}
          </div>

          <div className="field-group">
            <label htmlFor="item-min-stock" className="field-label">
              Stok minimum <span className="field-required">*</span>
            </label>
            <input
              id="item-min-stock"
              type="text"
              inputMode="numeric"
              className="input tabular-nums"
              value={minStock}
              onChange={(e) => setMinStock(e.target.value)}
              aria-invalid={Boolean(errors.minStock)}
              aria-describedby={errors.minStock ? 'item-min-err' : undefined}
              disabled={submitting}
            />
            {errors.minStock && (
              <span id="item-min-err" className="field-error" role="alert">
                {errors.minStock}
              </span>
            )}
          </div>
        </div>

        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 4 }}>
          <button type="button" className="btn" onClick={onClose} disabled={submitting}>
            Batal
          </button>
          <button
            type="submit"
            className="btn btn-primary"
            disabled={submitting || (mode === 'create' && categories.length === 0)}
          >
            {submitting ? 'Menyimpan…' : mode === 'create' ? 'Simpan barang' : 'Simpan perubahan'}
          </button>
        </div>
      </form>
    </Modal>
  );
}
