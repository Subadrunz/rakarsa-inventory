import { supabase } from '../../lib/supabase';
import type { MovementDirection, MovementRow } from '../../lib/database.types';
import { parseAppError } from '../../lib/errors';
import { wibEndOfDayExclusiveToUtcIso, wibStartOfDayToUtcIso } from '../../lib/format';

export async function listMovements(params: {
  sku?: string;
  itemId?: string;
  direction?: MovementDirection | '';
  startDateWib?: string;
  endDateWib?: string;
  page?: number;
  pageSize?: number;
}): Promise<{ rows: MovementRow[]; totalCount: number }> {
  const { data, error } = await supabase.rpc('list_movements', {
    p_sku: params.sku?.trim() || null,
    p_item_id: params.itemId || null,
    p_direction: params.direction || null,
    p_start_utc: params.startDateWib ? wibStartOfDayToUtcIso(params.startDateWib) : null,
    p_end_utc: params.endDateWib ? wibEndOfDayExclusiveToUtcIso(params.endDateWib) : null,
    p_page: Math.max(1, params.page ?? 1),
    p_page_size: Math.min(25, Math.max(1, params.pageSize ?? 25)),
  });

  if (error) throw parseAppError(error, 'movement');

  const rows = ((data ?? []) as Array<Record<string, unknown>>).map((r) => ({
    id: String(r.id),
    item_id: String(r.item_id),
    item_sku: String(r.item_sku),
    item_name: String(r.item_name),
    item_unit: String(r.item_unit),
    direction: r.direction as MovementDirection,
    qty: Number(r.qty),
    supplier_id: r.supplier_id ? String(r.supplier_id) : null,
    supplier_code: r.supplier_code ? String(r.supplier_code) : null,
    supplier_name: r.supplier_name ? String(r.supplier_name) : null,
    reference: String(r.reference),
    note: r.note ? String(r.note) : null,
    actor_id: String(r.actor_id),
    actor_name: String(r.actor_name),
    created_at: String(r.created_at),
    total_count: Number(r.total_count ?? 0),
  }));

  return {
    rows,
    totalCount: rows.length > 0 ? rows[0].total_count : 0,
  };
}

export async function postMovement(input: {
  itemId: string;
  direction: MovementDirection;
  qty: number;
  supplierId?: string | null;
  reference: string;
  note?: string;
  requestId: string;
}): Promise<{ id: string; replayed: boolean }> {
  const { data, error } = await supabase.rpc('post_movement', {
    p_item_id: input.itemId,
    p_direction: input.direction,
    p_qty: input.qty,
    p_supplier_id: input.direction === 'IN' ? input.supplierId || null : null,
    p_reference: input.reference.trim(),
    p_note: input.note?.trim() || null,
    p_request_id: input.requestId,
  });

  if (error) throw parseAppError(error, 'movement');
  const result = data as { id: string; replayed: boolean };
  return result;
}
