import type { StockStatus, MovementDirection } from '../lib/database.types';
import { STOCK_STATUS_LABELS } from '../lib/format';

export function StockStatusBadge({ status }: { status: StockStatus }) {
  return (
    <span className={`badge badge-${status}`} data-status={status}>
      {STOCK_STATUS_LABELS[status]}
    </span>
  );
}

export function DirectionBadge({ direction }: { direction: MovementDirection }) {
  const isIncoming = direction === 'IN';
  return (
    <span className={`badge ${isIncoming ? 'badge-in' : 'badge-out'}`}>
      {isIncoming ? 'Masuk' : 'Keluar'}
    </span>
  );
}
