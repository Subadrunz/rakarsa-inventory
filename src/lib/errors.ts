export interface AppErrorInfo {
  message: string;
  code?: string;
  detail?: string;
  isPermissionDenied?: boolean;
  isConflict?: boolean;
  latestBalance?: number;
}

interface RawDbError {
  code?: string;
  message?: string;
  details?: string;
  hint?: string;
  status?: number;
}

export function parseAppError(
  error: unknown,
  context?: 'category' | 'supplier' | 'item' | 'movement' | 'access',
): AppErrorInfo {
  if (!error) {
    return { message: 'Terjadi kesalahan yang tidak diketahui.' };
  }

  const err = error as RawDbError;
  const code = err.code ?? '';
  const msg = err.message ?? (error instanceof Error ? error.message : String(error));
  const detail = err.details ?? '';

  // Stok tidak mencukupi (dari post_movement RPC)
  if (detail.startsWith('INSUFFICIENT_STOCK:')) {
    const rawBal = Number(detail.split(':')[1]);
    return {
      message: msg,
      code,
      detail,
      latestBalance: Number.isFinite(rawBal) ? rawBal : undefined,
    };
  }

  if (detail === 'REQUEST_CONFLICT') {
    return {
      message: 'Permintaan ini bentrok dengan transaksi sebelumnya yang memiliki isi berbeda.',
      code,
      detail,
      isConflict: true,
    };
  }

  if (detail === 'UNIT_LOCKED') {
    return {
      message: 'Satuan tidak dapat diubah karena barang sudah memiliki riwayat mutasi.',
      code,
      detail,
    };
  }

  if (detail === 'CONCURRENT_MODIFICATION' || code === '40001') {
    return {
      message: msg || 'Data telah diubah oleh pengguna lain. Muat ulang halaman untuk melihat versi terbaru.',
      code,
      detail,
      isConflict: true,
    };
  }

  if (detail === 'LAST_ADMIN' || detail === 'ACCESS_MANAGE_LOCKED' || detail === 'ADMIN_LOCKED' || detail === 'DEPENDENCY_VIOLATION') {
    return {
      message: msg,
      code,
      detail,
    };
  }

  // Unique constraint violation
  if (code === '23505') {
    if (msg.includes('categories_name_unique_idx') || context === 'category') {
      return { message: 'Nama kategori sudah terdaftar. Gunakan nama lain.', code };
    }
    if (msg.includes('suppliers_code_unique_idx') || context === 'supplier') {
      return { message: 'Kode pemasok sudah terdaftar. Gunakan kode unik lain.', code };
    }
    if (msg.includes('items_sku_unique_idx') || context === 'item') {
      return { message: 'SKU barang sudah terdaftar. Gunakan SKU unik lain.', code };
    }
    return { message: 'Data duplikat terdeteksi. Periksa kembali isian unik.', code };
  }

  // Foreign key restriction
  if (code === '23503') {
    if (context === 'category' || msg.includes('items_category_id_fkey')) {
      return {
        message: 'Kategori masih dipakai oleh barang. Pindahkan atau hapus barang terkait terlebih dahulu sebelum menghapus kategori.',
        code,
      };
    }
    if (context === 'supplier' || msg.includes('movements_supplier_id_fkey')) {
      return {
        message: 'Pemasok masih dirujuk oleh riwayat penerimaan stok sehingga tidak dapat dihapus.',
        code,
      };
    }
    if (context === 'item' || msg.includes('movements_item_id_fkey')) {
      return {
        message: 'Barang sudah memiliki riwayat mutasi sehingga tidak dapat dihapus demi menjaga jejak stok.',
        code,
      };
    }
    return { message: 'Data masih digunakan oleh catatan lain sehingga tidak dapat dihapus.', code };
  }

  // Check constraint violation
  if (code === '23514') {
    if (msg.includes('suppliers_email_valid')) {
      return { message: 'Format email pemasok tidak valid.', code };
    }
    if (msg.includes('items_min_stock_range')) {
      return { message: 'Stok minimum harus berupa bilangan bulat antara 0 hingga 1.000.000.000.', code };
    }
    if (msg.includes('movements_qty_range')) {
      return { message: 'Jumlah mutasi harus bilangan bulat positif minimal 1.', code };
    }
    return { message: 'Data tidak memenuhi aturan validasi server. Periksa kembali seluruh isian.', code };
  }

  // Permission / RLS denied
  if (code === '42501' || msg.toLowerCase().includes('row-level security') || msg.toLowerCase().includes('permission denied')) {
    return {
      message:
        msg && !msg.toLowerCase().includes('row-level security') && !msg.toLowerCase().includes('permission denied')
          ? msg
          : 'Akses ditolak. Peran atau izin Anda saat ini tidak memungkinkan tindakan tersebut.',
      code,
      isPermissionDenied: true,
    };
  }

  // Network / fetch error
  if (msg.toLowerCase().includes('failed to fetch') || msg.toLowerCase().includes('networkerror')) {
    return {
      message: 'Gagal terhubung ke server. Periksa koneksi internet Anda lalu coba lagi.',
      code: 'NETWORK_ERROR',
    };
  }

  return { message: msg || 'Terjadi kesalahan saat memproses permintaan.', code, detail };
}
