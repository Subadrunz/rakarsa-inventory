import { describe, expect, it } from 'vitest';
import { parseAppError } from '../../src/lib/errors';

describe('parseAppError', () => {
  it('menerjemahkan penolakan FK kategori dan pemasok ke pesan yang jelas', () => {
    const catErr = parseAppError({ code: '23503', message: 'violates foreign key items_category_id_fkey' }, 'category');
    expect(catErr.message).toContain('Kategori masih dipakai oleh barang');

    const supErr = parseAppError({ code: '23503', message: 'violates foreign key movements_supplier_id_fkey' }, 'supplier');
    expect(supErr.message).toContain('Pemasok masih dirujuk');
  });

  it('mengekstrak saldo terbaru saat stok tidak mencukupi', () => {
    const err = parseAppError({
      code: 'P0001',
      message: 'Stok tersedia 2, permintaan 5',
      details: 'INSUFFICIENT_STOCK:2',
    });
    expect(err.latestBalance).toBe(2);
    expect(err.message).toBe('Stok tersedia 2, permintaan 5');
  });

  it('menandai konflik idempotensi dan konflik versi bersamaan', () => {
    const reqConflict = parseAppError({ code: '23505', details: 'REQUEST_CONFLICT', message: 'conflict' });
    expect(reqConflict.isConflict).toBe(true);

    const concErr = parseAppError({ code: '40001', details: 'CONCURRENT_MODIFICATION', message: 'changed' });
    expect(concErr.isConflict).toBe(true);
  });

  it('menandai pelanggaran RLS sebagai permission denied', () => {
    const rls = parseAppError({ code: '42501', message: 'new row violates row-level security policy' });
    expect(rls.isPermissionDenied).toBe(true);
  });
});
