import type { PermissionKey, RoleCode } from './database.types';

export interface PermissionMeta {
  key: PermissionKey;
  label: string;
  group: 'Barang' | 'Kategori' | 'Pemasok' | 'Mutasi stok' | 'Pengelolaan akses';
  locked?: boolean;
}

export const ROLE_LABELS: Record<RoleCode, string> = {
  admin: 'Administrator',
  petugas: 'Petugas Gudang',
  auditor: 'Auditor',
};

export const PERMISSION_GROUPS: Array<{
  name: PermissionMeta['group'];
  items: PermissionMeta[];
}> = [
  {
    name: 'Barang',
    items: [
      { key: 'items.read', label: 'Lihat barang dan saldo', group: 'Barang' },
      { key: 'items.create', label: 'Tambah barang', group: 'Barang' },
      { key: 'items.update', label: 'Ubah barang', group: 'Barang' },
      { key: 'items.delete', label: 'Hapus barang', group: 'Barang' },
    ],
  },
  {
    name: 'Kategori',
    items: [
      { key: 'categories.read', label: 'Lihat kategori', group: 'Kategori' },
      { key: 'categories.create', label: 'Tambah kategori', group: 'Kategori' },
      { key: 'categories.update', label: 'Ubah kategori', group: 'Kategori' },
      { key: 'categories.delete', label: 'Hapus kategori', group: 'Kategori' },
    ],
  },
  {
    name: 'Pemasok',
    items: [
      { key: 'suppliers.read', label: 'Lihat pemasok', group: 'Pemasok' },
      { key: 'suppliers.create', label: 'Tambah pemasok', group: 'Pemasok' },
      { key: 'suppliers.update', label: 'Ubah pemasok', group: 'Pemasok' },
      { key: 'suppliers.delete', label: 'Hapus pemasok', group: 'Pemasok' },
    ],
  },
  {
    name: 'Mutasi stok',
    items: [
      { key: 'movements.read', label: 'Lihat riwayat mutasi', group: 'Mutasi stok' },
      { key: 'movements.post', label: 'Catat mutasi stok', group: 'Mutasi stok' },
    ],
  },
  {
    name: 'Pengelolaan akses',
    items: [
      { key: 'access.manage', label: 'Kelola role dan hak akses', group: 'Pengelolaan akses', locked: true },
    ],
  },
];

export const PERMISSION_LABEL_MAP: Record<PermissionKey, string> = PERMISSION_GROUPS.flatMap(
  (g) => g.items,
).reduce(
  (acc, item) => {
    acc[item.key] = item.label;
    return acc;
  },
  {} as Record<PermissionKey, string>,
);

/**
 * Validasi aturan dependensi izin persis seperti docs/RBAC.md dan RPC set_role_permissions.
 * Mengembalikan daftar pesan kesalahan dalam bahasa Indonesia (kosong jika valid).
 */
export function validatePermissionDependencies(
  roleCode: RoleCode,
  selected: PermissionKey[],
): string[] {
  const set = new Set<PermissionKey>(selected);
  const errors: string[] = [];

  if (roleCode !== 'admin' && set.has('access.manage')) {
    errors.push('Izin Kelola role dan hak akses (access.manage) tidak dapat didelegasikan ke role non-Administrator.');
  }

  if (
    (set.has('categories.create') || set.has('categories.update') || set.has('categories.delete')) &&
    !set.has('categories.read')
  ) {
    errors.push('Tambah, ubah, atau hapus kategori memerlukan izin Lihat kategori (categories.read).');
  }

  if (
    (set.has('suppliers.create') || set.has('suppliers.update') || set.has('suppliers.delete')) &&
    !set.has('suppliers.read')
  ) {
    errors.push('Tambah, ubah, atau hapus pemasok memerlukan izin Lihat pemasok (suppliers.read).');
  }

  if (
    (set.has('items.create') || set.has('items.update') || set.has('items.delete')) &&
    !set.has('items.read')
  ) {
    errors.push('Tambah, ubah, atau hapus barang memerlukan izin Lihat barang dan saldo (items.read).');
  }

  if ((set.has('items.create') || set.has('items.update')) && !set.has('categories.read')) {
    errors.push('Tambah atau ubah barang memerlukan izin Lihat kategori (categories.read).');
  }

  if (set.has('movements.read') && !set.has('items.read')) {
    errors.push('Lihat riwayat mutasi memerlukan izin Lihat barang dan saldo (items.read).');
  }

  if (
    set.has('movements.post') &&
    (!set.has('movements.read') || !set.has('items.read') || !set.has('suppliers.read'))
  ) {
    errors.push(
      'Catat mutasi stok memerlukan izin Lihat riwayat mutasi (movements.read), Lihat barang (items.read), dan Lihat pemasok (suppliers.read).',
    );
  }

  return errors;
}

export function diffPermissions(
  before: PermissionKey[],
  after: PermissionKey[],
): { added: PermissionKey[]; removed: PermissionKey[] } {
  const beforeSet = new Set(before);
  const afterSet = new Set(after);
  const added = after.filter((p) => !beforeSet.has(p)).sort();
  const removed = before.filter((p) => !afterSet.has(p)).sort();
  return { added, removed };
}
