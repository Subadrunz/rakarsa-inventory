import { AlertCircle, RefreshCw, SearchX } from 'lucide-react';
import type { ReactNode } from 'react';

export function TableSkeletonRows({
  columns,
  rows = 6,
  columnClasses = [],
}: {
  columns: number;
  rows?: number;
  columnClasses?: string[];
}) {
  return (
    <>
      {Array.from({ length: rows }).map((_, rowIdx) => (
        <tr key={rowIdx} aria-hidden="true">
          {Array.from({ length: columns }).map((__, colIdx) => (
            <td key={colIdx} className={columnClasses[colIdx]}>
              <span
                className="skeleton-bar"
                style={{ width: colIdx === 0 ? '68%' : colIdx === columns - 1 ? '64px' : '52%' }}
              />
            </td>
          ))}
        </tr>
      ))}
    </>
  );
}

export function EmptyTableState({
  colSpan,
  title,
  description,
  hasActiveFilter = false,
  onResetFilter,
  action,
}: {
  colSpan: number;
  title: string;
  description?: string;
  hasActiveFilter?: boolean;
  onResetFilter?: () => void;
  action?: ReactNode;
}) {
  return (
    <tr>
      <td colSpan={colSpan} style={{ padding: '44px 20px', textAlign: 'center' }}>
        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            gap: 8,
            maxWidth: 420,
            margin: '0 auto',
          }}
        >
          <SearchX size={28} color="var(--text-muted)" aria-hidden="true" />
          <div style={{ fontWeight: 600, color: 'var(--text-primary)' }}>{title}</div>
          {description && (
            <div style={{ fontSize: 13, color: 'var(--text-muted)' }}>{description}</div>
          )}
          <div style={{ display: 'flex', gap: 8, marginTop: 8, flexWrap: 'wrap', justifyContent: 'center' }}>
            {hasActiveFilter && onResetFilter && (
              <button type="button" className="btn btn-sm" onClick={onResetFilter}>
                Hapus filter
              </button>
            )}
            {action}
          </div>
        </div>
      </td>
    </tr>
  );
}

export function ErrorPanel({
  message,
  onRetry,
}: {
  message: string;
  onRetry?: () => void;
}) {
  return (
    <div className="alert alert-error" role="alert" style={{ justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
        <AlertCircle size={18} style={{ flexShrink: 0 }} aria-hidden="true" />
        <span>{message}</span>
      </div>
      {onRetry && (
        <button type="button" className="btn btn-sm" onClick={onRetry}>
          <RefreshCw size={14} aria-hidden="true" />
          Coba lagi
        </button>
      )}
    </div>
  );
}
