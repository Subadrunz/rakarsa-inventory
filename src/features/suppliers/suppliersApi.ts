import { supabase } from '../../lib/supabase';
import type { SupplierRecord } from '../../lib/database.types';
import { parseAppError } from '../../lib/errors';

const PAGE_SIZE = 25;

export async function listSuppliers(params: {
  search?: string;
  page?: number;
  pageSize?: number;
}): Promise<{ rows: SupplierRecord[]; totalCount: number }> {
  const page = Math.max(1, params.page ?? 1);
  const pageSize = Math.min(25, Math.max(1, params.pageSize ?? PAGE_SIZE));
  const from = (page - 1) * pageSize;
  const to = from + pageSize - 1;

  let query = supabase
    .from('suppliers')
    .select('id, code, name, email, phone, created_at, updated_at', { count: 'exact' })
    .order('name', { ascending: true })
    .order('id', { ascending: true })
    .range(from, to);

  const search = params.search?.trim();
  if (search) {
    query = query.or(`code.ilike.%${search}%,name.ilike.%${search}%,email.ilike.%${search}%`);
  }

  const { data, count, error } = await query;
  if (error) throw parseAppError(error, 'supplier');

  return {
    rows: (data ?? []) as SupplierRecord[],
    totalCount: count ?? 0,
  };
}

export async function listAllSuppliersForSelect(): Promise<Array<{ id: string; code: string; name: string }>> {
  const { data, error } = await supabase
    .from('suppliers')
    .select('id, code, name')
    .order('name', { ascending: true })
    .order('id', { ascending: true })
    .limit(500);

  if (error) throw parseAppError(error, 'supplier');
  return (data ?? []) as Array<{ id: string; code: string; name: string }>;
}

export async function getSupplier(id: string): Promise<SupplierRecord | null> {
  const { data, error } = await supabase
    .from('suppliers')
    .select('id, code, name, email, phone, created_at, updated_at')
    .eq('id', id)
    .maybeSingle();

  if (error) throw parseAppError(error, 'supplier');
  return (data as SupplierRecord | null) ?? null;
}

export async function createSupplier(input: {
  code: string;
  name: string;
  email?: string;
  phone?: string;
}): Promise<SupplierRecord> {
  const { data, error } = await supabase
    .from('suppliers')
    .insert({
      code: input.code.trim().toUpperCase(),
      name: input.name.trim(),
      email: input.email?.trim() || null,
      phone: input.phone?.trim() || null,
    })
    .select('id, code, name, email, phone, created_at, updated_at')
    .single();

  if (error) throw parseAppError(error, 'supplier');
  return data as SupplierRecord;
}

export async function updateSupplier(input: {
  id: string;
  expectedUpdatedAt: string;
  code: string;
  name: string;
  email?: string;
  phone?: string;
}): Promise<SupplierRecord> {
  const { data, error } = await supabase
    .from('suppliers')
    .update({
      code: input.code.trim().toUpperCase(),
      name: input.name.trim(),
      email: input.email?.trim() || null,
      phone: input.phone?.trim() || null,
    })
    .eq('id', input.id)
    .eq('updated_at', input.expectedUpdatedAt)
    .select('id, code, name, email, phone, created_at, updated_at');

  if (error) throw parseAppError(error, 'supplier');
  if (!data || data.length === 0) {
    const current = await getSupplier(input.id);
    if (!current) {
      throw { message: 'Pemasok tidak ditemukan atau sudah dihapus.' };
    }
    if (current.updated_at !== input.expectedUpdatedAt) {
      throw {
        message: 'Data pemasok telah diubah oleh pengguna lain. Muat ulang untuk melihat versi terbaru.',
        isConflict: true,
      };
    }
    throw {
      message: 'Akses ditolak. Anda tidak memiliki izin mengubah pemasok.',
      isPermissionDenied: true,
    };
  }

  return data[0] as SupplierRecord;
}

export async function deleteSupplier(input: {
  id: string;
  expectedUpdatedAt: string;
}): Promise<void> {
  const { data, error } = await supabase
    .from('suppliers')
    .delete()
    .eq('id', input.id)
    .eq('updated_at', input.expectedUpdatedAt)
    .select('id');

  if (error) throw parseAppError(error, 'supplier');
  if (!data || data.length === 0) {
    const current = await getSupplier(input.id);
    if (!current) {
      throw { message: 'Pemasok tidak ditemukan atau sudah dihapus.' };
    }
    if (current.updated_at !== input.expectedUpdatedAt) {
      throw {
        message: 'Data pemasok telah diubah oleh pengguna lain. Muat ulang sebelum menghapus.',
        isConflict: true,
      };
    }
    throw {
      message: 'Akses ditolak. Anda tidak memiliki izin menghapus pemasok.',
      isPermissionDenied: true,
    };
  }
}
