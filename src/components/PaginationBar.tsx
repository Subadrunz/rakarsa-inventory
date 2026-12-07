import { ChevronLeft, ChevronRight } from 'lucide-react';
import { formatNumber } from '../lib/format';

interface PaginationBarProps {
  page: number;
  pageSize: number;
  totalCount: number;
  noun: string;
  onPageChange: (nextPage: number) => void;
}

export function PaginationBar({
  page,
  pageSize,
  totalCount,
  noun,
  onPageChange,
}: PaginationBarProps) {
  const totalPages = Math.max(1, Math.ceil(totalCount / pageSize));
  const start = totalCount === 0 ? 0 : (page - 1) * pageSize + 1;
  const end = Math.min(totalCount, page * pageSize);

  return (
    <div
      style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: 12,
        padding: '12px 18px',
        borderTop: '1px solid var(--border-default)',
        color: 'var(--text-muted)',
        fontSize: 13,
        flexWrap: 'wrap',
      }}
    >
      <div className="tabular-nums">
        {totalCount === 0
          ? `Tidak ada ${noun}`
          : `Menampilkan ${formatNumber(start)}–${formatNumber(end)} dari ${formatNumber(totalCount)} ${noun}`}
      </div>

      {totalPages > 1 && (
        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          <button
            type="button"
            className="btn btn-sm"
            onClick={() => onPageChange(page - 1)}
            disabled={page <= 1}
            aria-label="Halaman sebelumnya"
          >
            <ChevronLeft size={15} aria-hidden="true" />
            Sebelumnya
          </button>
          <span className="tabular-nums" style={{ padding: '0 6px', fontWeight: 500 }}>
            Hal. {page} / {totalPages}
          </span>
          <button
            type="button"
            className="btn btn-sm"
            onClick={() => onPageChange(page + 1)}
            disabled={page >= totalPages}
            aria-label="Halaman berikutnya"
          >
            Berikutnya
            <ChevronRight size={15} aria-hidden="true" />
          </button>
        </div>
      )}
    </div>
  );
}
