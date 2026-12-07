import type { StockStatus } from './database.types';

const WIB_TIMEZONE = 'Asia/Jakarta';

const dateTimeFormatter = new Intl.DateTimeFormat('id-ID', {
  timeZone: WIB_TIMEZONE,
  day: '2-digit',
  month: 'short',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
  hour12: false,
});

const dateOnlyFormatter = new Intl.DateTimeFormat('id-ID', {
  timeZone: WIB_TIMEZONE,
  day: '2-digit',
  month: 'short',
  year: 'numeric',
});

const numberFormatter = new Intl.NumberFormat('id-ID');

export function formatDateTimeWib(isoString: string | null | undefined): string {
  if (!isoString) return '—';
  const d = new Date(isoString);
  if (Number.isNaN(d.getTime())) return '—';
  return `${dateTimeFormatter.format(d)} WIB`;
}

export function formatDateWib(isoString: string | null | undefined): string {
  if (!isoString) return '—';
  const d = new Date(isoString);
  if (Number.isNaN(d.getTime())) return '—';
  return dateOnlyFormatter.format(d);
}

export function formatNumber(value: number): string {
  return numberFormatter.format(value);
}

/**
 * Mengonversi tanggal input YYYY-MM-DD (WIB) menjadi awal hari UTC ISO.
 * Contoh: 2026-12-07 WIB -> 2026-12-06T17:00:00.000Z
 */
export function wibStartOfDayToUtcIso(dateYmd: string): string | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateYmd)) return null;
  const d = new Date(`${dateYmd}T00:00:00+07:00`);
  if (Number.isNaN(d.getTime())) return null;
  return d.toISOString();
}

/**
 * Mengonversi tanggal akhir inklusif YYYY-MM-DD (WIB) menjadi batas atas eksklusif UTC ISO
 * (awal hari berikutnya 00:00 WIB) sesuai docs/TEKNIS.md.
 */
export function wibEndOfDayExclusiveToUtcIso(dateYmd: string): string | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateYmd)) return null;
  const start = new Date(`${dateYmd}T00:00:00+07:00`);
  if (Number.isNaN(start.getTime())) return null;
  const nextDay = new Date(start.getTime() + 24 * 60 * 60 * 1000);
  return nextDay.toISOString();
}

export function computeStockStatus(balance: number, minStock: number): StockStatus {
  if (balance <= 0) return 'habis';
  if (balance <= minStock) return 'menipis';
  return 'tersedia';
}

export const STOCK_STATUS_LABELS: Record<StockStatus, string> = {
  habis: 'Habis',
  menipis: 'Menipis',
  tersedia: 'Tersedia',
};
