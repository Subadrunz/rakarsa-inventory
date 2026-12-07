-- Jalankan skrip ini di Supabase Dashboard -> SQL Editor (proyek: rakarsa-inventory)
-- untuk mengaktifkan RPC set_role_permissions (satu-satunya RPC yang memuat DELETE FROM).

CREATE OR REPLACE FUNCTION public.set_role_permissions(
  p_role_code text,
  p_expected_permissions text[],
  p_new_permissions text[]
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_actor_id uuid := auth.uid();
  v_current_perms text[];
  v_expected_sorted text[];
  v_new_sorted text[];
  v_unknown text[];
BEGIN
  IF v_actor_id IS NULL OR NOT app_private.is_admin() THEN
    RAISE EXCEPTION 'Hanya Administrator yang dapat mengubah izin role' USING ERRCODE = '42501';
  END IF;

  PERFORM pg_advisory_xact_lock(hashtextextended('rakarsa:rbac:global', 0));

  IF NOT app_private.is_admin() THEN
    RAISE EXCEPTION 'Izin Administrator Anda telah berubah. Muat ulang halaman.' USING ERRCODE = '42501';
  END IF;

  IF p_role_code = 'admin' THEN
    RAISE EXCEPTION 'Izin role Administrator bersifat permanen dan tidak dapat diubah'
      USING ERRCODE = 'P0001', DETAIL = 'ADMIN_LOCKED';
  END IF;

  IF p_role_code NOT IN ('petugas', 'auditor') THEN
    RAISE EXCEPTION 'Role tidak valid untuk diubah izinnya' USING ERRCODE = '22023';
  END IF;

  SELECT COALESCE(array_agg(DISTINCT x ORDER BY x), ARRAY[]::text[])
  INTO v_expected_sorted
  FROM unnest(COALESCE(p_expected_permissions, ARRAY[]::text[])) AS x;

  SELECT COALESCE(array_agg(DISTINCT x ORDER BY x), ARRAY[]::text[])
  INTO v_new_sorted
  FROM unnest(COALESCE(p_new_permissions, ARRAY[]::text[])) AS x;

  IF 'access.manage' = ANY(v_new_sorted) THEN
    RAISE EXCEPTION 'Izin access.manage tidak dapat didelegasikan ke role non-Administrator'
      USING ERRCODE = 'P0001', DETAIL = 'ACCESS_MANAGE_LOCKED';
  END IF;

  SELECT COALESCE(array_agg(x), ARRAY[]::text[])
  INTO v_unknown
  FROM unnest(v_new_sorted) AS x
  WHERE NOT EXISTS (SELECT 1 FROM public.permissions p WHERE p.key = x);

  IF array_length(v_unknown, 1) IS NOT NULL THEN
    RAISE EXCEPTION 'Ditemukan izin tidak dikenal: %', array_to_string(v_unknown, ', ')
      USING ERRCODE = '22023';
  END IF;

  IF (v_new_sorted && ARRAY['categories.create', 'categories.update', 'categories.delete'])
     AND NOT ('categories.read' = ANY(v_new_sorted)) THEN
    RAISE EXCEPTION 'Izin tambah/ubah/hapus kategori memerlukan izin Lihat kategori (categories.read)'
      USING ERRCODE = 'P0001', DETAIL = 'DEPENDENCY_VIOLATION';
  END IF;

  IF (v_new_sorted && ARRAY['suppliers.create', 'suppliers.update', 'suppliers.delete'])
     AND NOT ('suppliers.read' = ANY(v_new_sorted)) THEN
    RAISE EXCEPTION 'Izin tambah/ubah/hapus pemasok memerlukan izin Lihat pemasok (suppliers.read)'
      USING ERRCODE = 'P0001', DETAIL = 'DEPENDENCY_VIOLATION';
  END IF;

  IF (v_new_sorted && ARRAY['items.create', 'items.update', 'items.delete'])
     AND NOT ('items.read' = ANY(v_new_sorted)) THEN
    RAISE EXCEPTION 'Izin tambah/ubah/hapus barang memerlukan izin Lihat barang (items.read)'
      USING ERRCODE = 'P0001', DETAIL = 'DEPENDENCY_VIOLATION';
  END IF;

  IF (v_new_sorted && ARRAY['items.create', 'items.update'])
     AND NOT ('categories.read' = ANY(v_new_sorted)) THEN
    RAISE EXCEPTION 'Izin tambah/ubah barang memerlukan izin Lihat kategori (categories.read)'
      USING ERRCODE = 'P0001', DETAIL = 'DEPENDENCY_VIOLATION';
  END IF;

  IF ('movements.read' = ANY(v_new_sorted))
     AND NOT ('items.read' = ANY(v_new_sorted)) THEN
    RAISE EXCEPTION 'Izin Lihat riwayat mutasi memerlukan izin Lihat barang (items.read)'
      USING ERRCODE = 'P0001', DETAIL = 'DEPENDENCY_VIOLATION';
  END IF;

  IF ('movements.post' = ANY(v_new_sorted))
     AND NOT (
       'movements.read' = ANY(v_new_sorted)
       AND 'items.read' = ANY(v_new_sorted)
       AND 'suppliers.read' = ANY(v_new_sorted)
     ) THEN
    RAISE EXCEPTION 'Izin Catat mutasi stok memerlukan movements.read, items.read, dan suppliers.read'
      USING ERRCODE = 'P0001', DETAIL = 'DEPENDENCY_VIOLATION';
  END IF;

  SELECT COALESCE(array_agg(rp.permission_key ORDER BY rp.permission_key), ARRAY[]::text[])
  INTO v_current_perms
  FROM public.role_permissions rp
  WHERE rp.role_code = p_role_code;

  IF v_current_perms IS DISTINCT FROM v_expected_sorted THEN
    RAISE EXCEPTION 'Matriks izin telah diubah oleh admin lain. Muat ulang untuk melihat versi terbaru.'
      USING ERRCODE = '40001', DETAIL = 'CONCURRENT_MODIFICATION';
  END IF;

  IF v_current_perms = v_new_sorted THEN
    RETURN jsonb_build_object(
      'role_code', p_role_code,
      'permissions', to_jsonb(v_current_perms),
      'changed', false
    );
  END IF;

  DELETE FROM public.role_permissions
  WHERE role_code = p_role_code
    AND NOT (permission_key = ANY(v_new_sorted));

  IF array_length(v_new_sorted, 1) IS NOT NULL THEN
    INSERT INTO public.role_permissions (role_code, permission_key)
    SELECT p_role_code, x FROM unnest(v_new_sorted) AS x
    ON CONFLICT DO NOTHING;
  END IF;

  INSERT INTO public.access_audit (
    actor_id,
    action,
    target,
    before_value,
    after_value
  ) VALUES (
    v_actor_id,
    'SET_ROLE_PERMISSIONS',
    p_role_code,
    jsonb_build_object('permissions', to_jsonb(v_current_perms)),
    jsonb_build_object('permissions', to_jsonb(v_new_sorted))
  );

  RETURN jsonb_build_object(
    'role_code', p_role_code,
    'permissions', to_jsonb(v_new_sorted),
    'changed', true
  );
END;
$$;

REVOKE ALL ON FUNCTION public.set_role_permissions(text, text[], text[]) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.set_role_permissions(text, text[], text[]) TO authenticated;
