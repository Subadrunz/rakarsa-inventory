import { supabase } from '../../lib/supabase';
import type { ItemDetail, ItemListRow } from '../../lib/database.types';
import { parseAppError } from '../../lib/errors';

export type ItemSortField = 'name' | 'sku' | 'category' | 'balance' | 'min_stock' | 'status' | 'updated_at';
export type SortDir = 'asc' | 'desc';

export async function listItems(params: {
  search?: string;
  categoryId?: string;
  status?: string;
  sort?: ItemSortField;
  dir?: SortDir;
  page?: number;
  pageSize?: number;
}): Promise<{ rows: ItemListRow[]; totalCount: number }> {
  const { data, error } = await supabase.rpc('list_items', {
    p_search: params.search?.trim() || null,
    p_category_id: params.categoryId || null,
    p_status: params.status || null,
    p_sort: params.sort ?? 'name',
    p_dir: params.dir ?? 'asc',
    p_page: Math.max(1, params.page ?? 1),
    p_page_size: Math.min(25, Math.max(1, params.pageSize ?? 25)),
  });

  if (error) throw parseAppError(error, 'item');

  const rows = ((data ?? []) as Array<Record<string, unknown>>).map((r) => ({
    id: String(r.id),
    sku: String(r.sku),
    name: String(r.name),
    category_id: String(r.category_id),
    category_name: String(r.category_name),
    unit: String(r.unit),
    min_stock: Number(r.min_stock),
    balance: Number(r.balance),
    status: r.status as ItemListRow['status'],
    has_movements: Boolean(r.has_movements),
    created_at: String(r.created_at),
    updated_at: String(r.updated_at),
    total_count: Number(r.total_count ?? 0),
  }));

  return {
    rows,
    totalCount: rows.length > 0 ? rows[0].total_count : 0,
  };
}

export async function getItem(id: string): Promise<ItemDetail | null> {
  const { data, error } = await supabase.rpc('get_item', {
    p_item_id: id,
  });

  if (error) throw parseAppError(error, 'item');
  const list = (data ?? []) as Array<Record<string, unknown>>;
  if (list.length === 0) return null;

  const r = list[0];
  return {
    id: String(r.id),
    sku: String(r.sku),
    name: String(r.name),
    category_id: String(r.category_id),
    category_name: String(r.category_name),
    unit: String(r.unit),
    min_stock: Number(r.min_stock),
    balance: Number(r.balance),
    status: r.status as ItemDetail['status'],
    has_movements: Boolean(r.has_movements),
    created_at: String(r.created_at),
    updated_at: String(r.updated_at),
  };
}

export async function createItem(input: {
  sku: string;
  name: string;
  categoryId: string;
  unit: string;
  minStock: number;
}): Promise<{ id: string }> {
  const { data, error } = await supabase
    .from('items')
    .insert({
      sku: input.sku.trim().toUpperCase(),
      name: input.name.trim(),
      category_id: input.categoryId,
      unit: input.unit.trim(),
      min_stock: input.minStock,
    })
    .select('id')
    .single();

  if (error) throw parseAppError(error, 'item');
  return data as { id: string };
}

export async function updateItem(input: {
  id: string;
  expectedUpdatedAt: string;
  sku: string;
  name: string;
  categoryId: string;
  unit: string;
  minStock: number;
}): Promise<void> {
  const { data, error } = await supabase
    .from('items')
    .update({
      sku: input.sku.trim().toUpperCase(),
      name: input.name.trim(),
      category_id: input.categoryId,
      unit: input.unit.trim(),
      min_stock: input.minStock,
    })
    .eq('id', input.id)
    .eq('updated_at', input.expectedUpdatedAt)
    .select('id');

  if (error) throw parseAppError(error, 'item');
  if (!data || data.length === 0) {
    const current = await getItem(input.id);
    if (!current) {
      throw { message: 'Barang tidak ditemukan atau sudah dihapus.' };
    }
    if (current.updated_at !== input.expectedUpdatedAt) {
      throw {
        message: 'Data barang telah diubah oleh pengguna lain. Muat ulang untuk melihat versi terbaru.',
        isConflict: true,
      };
    }
    throw {
      message: 'Akses ditolak. Anda tidak memiliki izin mengubah barang.',
      isPermissionDenied: true,
    };
  }
}

export async function deleteItem(input: {
  id: string;
  expectedUpdatedAt: string;
}): Promise<void> {
  const { data, error } = await supabase
    .from('items')
    .delete()
    .eq('id', input.id)
    .eq('updated_at', input.expectedUpdatedAt)
    .select('id');

  if (error) throw parseAppError(error, 'item');
  if (!data || data.length === 0) {
    const current = await getItem(input.id);
    if (!current) {
      throw { message: 'Barang tidak ditemukan atau sudah dihapus.' };
    }
    if (current.updated_at !== input.expectedUpdatedAt) {
      throw {
        message: 'Data barang telah diubah oleh pengguna lain. Muat ulang sebelum menghapus.',
        isConflict: true,
      };
    }
    throw {
      message: 'Akses ditolak. Anda tidak memiliki izin menghapus barang.',
      isPermissionDenied: true,
    };
  }
}
