import { supabase } from '../../lib/supabase';
import type { CategoryRecord } from '../../lib/database.types';
import { parseAppError } from '../../lib/errors';

const PAGE_SIZE = 25;

export async function listCategories(params: {
  search?: string;
  page?: number;
  pageSize?: number;
}): Promise<{ rows: CategoryRecord[]; totalCount: number }> {
  const page = Math.max(1, params.page ?? 1);
  const pageSize = Math.min(25, Math.max(1, params.pageSize ?? PAGE_SIZE));
  const from = (page - 1) * pageSize;
  const to = from + pageSize - 1;

  let query = supabase
    .from('categories')
    .select('id, name, description, created_at, updated_at', { count: 'exact' })
    .order('name', { ascending: true })
    .order('id', { ascending: true })
    .range(from, to);

  const search = params.search?.trim();
  if (search) {
    query = query.or(`name.ilike.%${search}%,description.ilike.%${search}%`);
  }

  const { data, count, error } = await query;
  if (error) throw parseAppError(error, 'category');

  return {
    rows: (data ?? []) as CategoryRecord[],
    totalCount: count ?? 0,
  };
}

export async function listAllCategoriesForSelect(): Promise<Array<{ id: string; name: string }>> {
  const { data, error } = await supabase
    .from('categories')
    .select('id, name')
    .order('name', { ascending: true })
    .order('id', { ascending: true })
    .limit(500);

  if (error) throw parseAppError(error, 'category');
  return (data ?? []) as Array<{ id: string; name: string }>;
}

export async function getCategory(id: string): Promise<CategoryRecord | null> {
  const { data, error } = await supabase
    .from('categories')
    .select('id, name, description, created_at, updated_at')
    .eq('id', id)
    .maybeSingle();

  if (error) throw parseAppError(error, 'category');
  return (data as CategoryRecord | null) ?? null;
}

export async function createCategory(input: {
  name: string;
  description?: string;
}): Promise<CategoryRecord> {
  const { data, error } = await supabase
    .from('categories')
    .insert({
      name: input.name.trim(),
      description: input.description?.trim() || null,
    })
    .select('id, name, description, created_at, updated_at')
    .single();

  if (error) throw parseAppError(error, 'category');
  return data as CategoryRecord;
}

export async function updateCategory(input: {
  id: string;
  expectedUpdatedAt: string;
  name: string;
  description?: string;
}): Promise<CategoryRecord> {
  const { data, error } = await supabase
    .from('categories')
    .update({
      name: input.name.trim(),
      description: input.description?.trim() || null,
    })
    .eq('id', input.id)
    .eq('updated_at', input.expectedUpdatedAt)
    .select('id, name, description, created_at, updated_at');

  if (error) throw parseAppError(error, 'category');
  if (!data || data.length === 0) {
    // Periksa apakah data masih ada (konflik versi vs izin ditolak vs sudah dihapus)
    const current = await getCategory(input.id);
    if (!current) {
      throw { message: 'Kategori tidak ditemukan atau sudah dihapus.' };
    }
    if (current.updated_at !== input.expectedUpdatedAt) {
      throw {
        message: 'Kategori telah diubah oleh pengguna lain. Muat ulang untuk melihat versi terbaru.',
        isConflict: true,
      };
    }
    throw {
      message: 'Akses ditolak. Anda tidak memiliki izin mengubah kategori.',
      isPermissionDenied: true,
    };
  }

  return data[0] as CategoryRecord;
}

export async function deleteCategory(input: {
  id: string;
  expectedUpdatedAt: string;
}): Promise<void> {
  const { data, error } = await supabase
    .from('categories')
    .delete()
    .eq('id', input.id)
    .eq('updated_at', input.expectedUpdatedAt)
    .select('id');

  if (error) throw parseAppError(error, 'category');
  if (!data || data.length === 0) {
    const current = await getCategory(input.id);
    if (!current) {
      throw { message: 'Kategori tidak ditemukan atau sudah dihapus.' };
    }
    if (current.updated_at !== input.expectedUpdatedAt) {
      throw {
        message: 'Kategori telah diubah oleh pengguna lain. Muat ulang sebelum menghapus.',
        isConflict: true,
      };
    }
    throw {
      message: 'Akses ditolak. Anda tidak memiliki izin menghapus kategori.',
      isPermissionDenied: true,
    };
  }
}
