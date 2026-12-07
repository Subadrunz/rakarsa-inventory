import { describe, expect, it } from 'vitest';
import {
  computeStockStatus,
  formatDateTimeWib,
  wibEndOfDayExclusiveToUtcIso,
  wibStartOfDayToUtcIso,
} from '../../src/lib/format';

describe('format & status helpers', () => {
  it('mengevaluasi status stok sesuai urutan: 0 = habis, <= minimum = menipis, lainnya = tersedia', () => {
    expect(computeStockStatus(0, 0)).toBe('habis');
    expect(computeStockStatus(0, 3)).toBe('habis');
    expect(computeStockStatus(2, 3)).toBe('menipis');
    expect(computeStockStatus(3, 3)).toBe('menipis');
    expect(computeStockStatus(4, 3)).toBe('tersedia');
  });

  it('mengonversi batas tanggal WIB di sekitar tengah malam ke UTC ISO secara tepat (Q13)', () => {
    // 2026-12-07 00:00 WIB = 2026-12-06T17:00:00.000Z
    expect(wibStartOfDayToUtcIso('2026-12-07')).toBe('2026-12-06T17:00:00.000Z');
    // Akhir inklusif 2026-12-07 WIB -> eksklusif 2026-12-08 00:00 WIB = 2026-12-07T17:00:00.000Z
    expect(wibEndOfDayExclusiveToUtcIso('2026-12-07')).toBe('2026-12-07T17:00:00.000Z');

    // Transaksi pukul 00:15 WIB tanggal 7 Des 2026 = 2026-12-06T17:15:00Z harus berada dalam rentang 7 Des WIB
    const txUtc = new Date('2026-12-06T17:15:00.000Z').getTime();
    const startUtc = new Date(wibStartOfDayToUtcIso('2026-12-07')!).getTime();
    const endUtc = new Date(wibEndOfDayExclusiveToUtcIso('2026-12-07')!).getTime();
    expect(txUtc >= startUtc && txUtc < endUtc).toBe(true);
  });

  it('menampilkan label WIB untuk timestamp valid', () => {
    const formatted = formatDateTimeWib('2026-12-06T17:15:00.000Z');
    expect(formatted).toContain('WIB');
    expect(formatted).toContain('2026');
  });
});
