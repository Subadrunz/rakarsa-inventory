-- 202612070002_seed_rbac.sql
-- Seed idempoten untuk role, permission keys, dan pemetaan awal RBAC.md.
-- Dilindungi oleh app_private.seed_history agar redeploy tidak menimpa perubahan Admin.

CREATE TABLE IF NOT EXISTS app_private.seed_history (
  version text PRIMARY KEY,
  applied_at timestamptz NOT NULL DEFAULT now()
);

-- Seed 3 role bawaan
INSERT INTO public.roles (code, name) VALUES
  ('admin', 'Administrator'),
  ('petugas', 'Petugas Gudang'),
  ('auditor', 'Auditor')
ON CONFLICT (code) DO NOTHING;

-- Seed 15 permission key sesuai docs/RBAC.md
INSERT INTO public.permissions (key, label) VALUES
  ('items.read', 'Lihat barang dan saldo'),
  ('items.create', 'Tambah barang'),
  ('items.update', 'Ubah barang'),
  ('items.delete', 'Hapus barang'),
  ('categories.read', 'Lihat kategori'),
  ('categories.create', 'Tambah kategori'),
  ('categories.update', 'Ubah kategori'),
  ('categories.delete', 'Hapus kategori'),
  ('suppliers.read', 'Lihat pemasok'),
  ('suppliers.create', 'Tambah pemasok'),
  ('suppliers.update', 'Ubah pemasok'),
  ('suppliers.delete', 'Hapus pemasok'),
  ('movements.read', 'Lihat riwayat mutasi'),
  ('movements.post', 'Catat mutasi stok'),
  ('access.manage', 'Kelola role dan hak akses')
ON CONFLICT (key) DO NOTHING;

-- Seed pemetaan awal hanya jika versi seed belum pernah diterapkan
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM app_private.seed_history WHERE version = 'rbac_initial_v1') THEN
    -- Admin: seluruh 15 izin
    INSERT INTO public.role_permissions (role_code, permission_key)
    SELECT 'admin', p.key FROM public.permissions p
    ON CONFLICT DO NOTHING;

    -- Petugas: baca semua master, tambah/ubah barang, baca & catat mutasi
    INSERT INTO public.role_permissions (role_code, permission_key) VALUES
      ('petugas', 'items.read'),
      ('petugas', 'items.create'),
      ('petugas', 'items.update'),
      ('petugas', 'categories.read'),
      ('petugas', 'suppliers.read'),
      ('petugas', 'movements.read'),
      ('petugas', 'movements.post')
    ON CONFLICT DO NOTHING;

    -- Auditor: baca semua master dan riwayat mutasi
    INSERT INTO public.role_permissions (role_code, permission_key) VALUES
      ('auditor', 'items.read'),
      ('auditor', 'categories.read'),
      ('auditor', 'suppliers.read'),
      ('auditor', 'movements.read')
    ON CONFLICT DO NOTHING;

    INSERT INTO app_private.seed_history (version) VALUES ('rbac_initial_v1');
  END IF;
END;
$$;
