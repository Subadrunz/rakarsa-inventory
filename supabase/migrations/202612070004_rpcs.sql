-- 202612070004_rpcs.sql
-- Seluruh RPC terkontrol untuk izin diri, agregasi katalog/detail, ringkasan,
-- riwayat mutasi, pencatatan mutasi transaksional idempoten, dan pengelolaan akses + audit.

-- 1. my_permissions: membaca profil & himpunan izin efektif pengguna saat ini
CREATE OR REPLACE FUNCTION public.my_permissions()
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_profile record;
  v_perms text[];
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Sesi autentikasi diperlukan' USING ERRCODE = '42501';
  END IF;

  SELECT p.id, p.display_name, p.role_code, r.name AS role_name
  INTO v_profile
  FROM public.profiles p
  JOIN public.roles r ON r.code = p.role_code
  WHERE p.id = v_uid;

  IF NOT FOUND THEN
    RETURN jsonb_build_object(
      'has_profile', false,
      'user_id', v_uid,
      'display_name', null,
      'role_code', null,
      'role_name', null,
      'permissions', '[]'::jsonb
    );
  END IF;

  SELECT COALESCE(array_agg(rp.permission_key ORDER BY rp.permission_key), ARRAY[]::text[])
  INTO v_perms
  FROM public.role_permissions rp
  WHERE rp.role_code = v_profile.role_code;

  RETURN jsonb_build_object(
    'has_profile', true,
    'user_id', v_profile.id,
    'display_name', v_profile.display_name,
    'role_code', v_profile.role_code,
    'role_name', v_profile.role_name,
    'permissions', to_jsonb(v_perms)
  );
END;
$$;

-- 2. list_items: katalog barang dengan agregasi saldo (tanpa membocorkan metadata mutasi)
CREATE OR REPLACE FUNCTION public.list_items(
  p_search text DEFAULT NULL,
  p_category_id uuid DEFAULT NULL,
  p_status text DEFAULT NULL,
  p_sort text DEFAULT 'name',
  p_dir text DEFAULT 'asc',
  p_page integer DEFAULT 1,
  p_page_size integer DEFAULT 25
)
RETURNS TABLE (
  id uuid,
  sku text,
  name text,
  category_id uuid,
  category_name text,
  unit text,
  min_stock integer,
  balance bigint,
  status text,
  has_movements boolean,
  created_at timestamptz,
  updated_at timestamptz,
  total_count bigint
)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_search text := NULLIF(btrim(COALESCE(p_search, '')), '');
  v_status text := NULLIF(lower(btrim(COALESCE(p_status, ''))), '');
  v_sort text := lower(btrim(COALESCE(p_sort, 'name')));
  v_dir text := CASE WHEN lower(btrim(COALESCE(p_dir, 'asc'))) = 'desc' THEN 'desc' ELSE 'asc' END;
  v_page integer := GREATEST(COALESCE(p_page, 1), 1);
  v_limit integer := LEAST(GREATEST(COALESCE(p_page_size, 25), 1), 25);
  v_offset integer := (v_page - 1) * v_limit;
BEGIN
  IF auth.uid() IS NULL OR NOT app_private.has_permission('items.read') THEN
    RAISE EXCEPTION 'Anda tidak memiliki izin melihat daftar barang' USING ERRCODE = '42501';
  END IF;

  IF v_sort NOT IN ('name', 'sku', 'category', 'balance', 'min_stock', 'status', 'updated_at') THEN
    v_sort := 'name';
  END IF;

  RETURN QUERY
  WITH balances AS (
    SELECT
      m.item_id,
      COALESCE(SUM(CASE WHEN m.direction = 'IN' THEN m.qty ELSE -m.qty END), 0)::bigint AS bal,
      count(*) > 0 AS has_mov
    FROM public.movements m
    GROUP BY m.item_id
  ),
  enriched AS (
    SELECT
      i.id,
      i.sku,
      i.name,
      i.category_id,
      c.name AS category_name,
      i.unit,
      i.min_stock,
      COALESCE(b.bal, 0)::bigint AS balance,
      CASE
        WHEN COALESCE(b.bal, 0) = 0 THEN 'habis'
        WHEN COALESCE(b.bal, 0) <= i.min_stock THEN 'menipis'
        ELSE 'tersedia'
      END AS status,
      COALESCE(b.has_mov, false) AS has_movements,
      i.created_at,
      i.updated_at
    FROM public.items i
    JOIN public.categories c ON c.id = i.category_id
    LEFT JOIN balances b ON b.item_id = i.id
    WHERE (p_category_id IS NULL OR i.category_id = p_category_id)
      AND (
        v_search IS NULL
        OR upper(i.sku) = upper(v_search)
        OR i.sku ILIKE '%' || v_search || '%'
        OR i.name ILIKE '%' || v_search || '%'
      )
  ),
  filtered AS (
    SELECT e.*
    FROM enriched e
    WHERE v_status IS NULL
      OR (v_status = 'perlu_diisi' AND e.status IN ('habis', 'menipis'))
      OR (v_status IN ('habis', 'menipis', 'tersedia') AND e.status = v_status)
  ),
  counted AS (
    SELECT f.*, count(*) OVER() AS total_count
    FROM filtered f
  )
  SELECT
    c.id,
    c.sku,
    c.name,
    c.category_id,
    c.category_name,
    c.unit,
    c.min_stock,
    c.balance,
    c.status,
    c.has_movements,
    c.created_at,
    c.updated_at,
    c.total_count
  FROM counted c
  ORDER BY
    CASE WHEN v_sort = 'name' AND v_dir = 'asc' THEN lower(c.name) END ASC,
    CASE WHEN v_sort = 'name' AND v_dir = 'desc' THEN lower(c.name) END DESC,
    CASE WHEN v_sort = 'sku' AND v_dir = 'asc' THEN c.sku END ASC,
    CASE WHEN v_sort = 'sku' AND v_dir = 'desc' THEN c.sku END DESC,
    CASE WHEN v_sort = 'category' AND v_dir = 'asc' THEN lower(c.category_name) END ASC,
    CASE WHEN v_sort = 'category' AND v_dir = 'desc' THEN lower(c.category_name) END DESC,
    CASE WHEN v_sort = 'balance' AND v_dir = 'asc' THEN c.balance END ASC,
    CASE WHEN v_sort = 'balance' AND v_dir = 'desc' THEN c.balance END DESC,
    CASE WHEN v_sort = 'min_stock' AND v_dir = 'asc' THEN c.min_stock END ASC,
    CASE WHEN v_sort = 'min_stock' AND v_dir = 'desc' THEN c.min_stock END DESC,
    CASE WHEN v_sort = 'status' AND v_dir = 'asc' THEN
      CASE c.status WHEN 'habis' THEN 1 WHEN 'menipis' THEN 2 ELSE 3 END
    END ASC,
    CASE WHEN v_sort = 'status' AND v_dir = 'desc' THEN
      CASE c.status WHEN 'habis' THEN 1 WHEN 'menipis' THEN 2 ELSE 3 END
    END DESC,
    CASE WHEN v_sort = 'updated_at' AND v_dir = 'asc' THEN c.updated_at END ASC,
    CASE WHEN v_sort = 'updated_at' AND v_dir = 'desc' THEN c.updated_at END DESC,
    c.id ASC
  LIMIT v_limit OFFSET v_offset;
END;
$$;

-- 3. get_item: detail satu barang dengan saldo terhitung
CREATE OR REPLACE FUNCTION public.get_item(p_item_id uuid)
RETURNS TABLE (
  id uuid,
  sku text,
  name text,
  category_id uuid,
  category_name text,
  unit text,
  min_stock integer,
  balance bigint,
  status text,
  has_movements boolean,
  created_at timestamptz,
  updated_at timestamptz
)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  IF auth.uid() IS NULL OR NOT app_private.has_permission('items.read') THEN
    RAISE EXCEPTION 'Anda tidak memiliki izin melihat detail barang' USING ERRCODE = '42501';
  END IF;

  RETURN QUERY
  WITH bal AS (
    SELECT
      COALESCE(SUM(CASE WHEN m.direction = 'IN' THEN m.qty ELSE -m.qty END), 0)::bigint AS balance,
      count(*) > 0 AS has_movements
    FROM public.movements m
    WHERE m.item_id = p_item_id
  )
  SELECT
    i.id,
    i.sku,
    i.name,
    i.category_id,
    c.name AS category_name,
    i.unit,
    i.min_stock,
    b.balance,
    CASE
      WHEN b.balance = 0 THEN 'habis'
      WHEN b.balance <= i.min_stock THEN 'menipis'
      ELSE 'tersedia'
    END AS status,
    b.has_movements,
    i.created_at,
    i.updated_at
  FROM public.items i
  JOIN public.categories c ON c.id = i.category_id
  CROSS JOIN bal b
  WHERE i.id = p_item_id;
END;
$$;

-- 4. list_movements: riwayat mutasi dengan proyeksi terbatas nama pelaku
CREATE OR REPLACE FUNCTION public.list_movements(
  p_sku text DEFAULT NULL,
  p_item_id uuid DEFAULT NULL,
  p_direction text DEFAULT NULL,
  p_start_utc timestamptz DEFAULT NULL,
  p_end_utc timestamptz DEFAULT NULL,
  p_page integer DEFAULT 1,
  p_page_size integer DEFAULT 25
)
RETURNS TABLE (
  id uuid,
  item_id uuid,
  item_sku text,
  item_name text,
  item_unit text,
  direction text,
  qty integer,
  supplier_id uuid,
  supplier_code text,
  supplier_name text,
  reference text,
  note text,
  actor_id uuid,
  actor_name text,
  created_at timestamptz,
  total_count bigint
)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_sku text := NULLIF(upper(btrim(COALESCE(p_sku, ''))), '');
  v_dir text := NULLIF(upper(btrim(COALESCE(p_direction, ''))), '');
  v_page integer := GREATEST(COALESCE(p_page, 1), 1);
  v_limit integer := LEAST(GREATEST(COALESCE(p_page_size, 25), 1), 25);
  v_offset integer := (v_page - 1) * v_limit;
BEGIN
  IF auth.uid() IS NULL OR NOT app_private.has_permission('movements.read') THEN
    RAISE EXCEPTION 'Anda tidak memiliki izin melihat riwayat mutasi' USING ERRCODE = '42501';
  END IF;

  IF v_dir IS NOT NULL AND v_dir NOT IN ('IN', 'OUT') THEN
    v_dir := NULL;
  END IF;

  RETURN QUERY
  WITH filtered AS (
    SELECT
      m.id,
      m.item_id,
      i.sku AS item_sku,
      i.name AS item_name,
      i.unit AS item_unit,
      m.direction,
      m.qty,
      m.supplier_id,
      s.code AS supplier_code,
      s.name AS supplier_name,
      m.reference,
      m.note,
      m.actor_id,
      p.display_name AS actor_name,
      m.created_at
    FROM public.movements m
    JOIN public.items i ON i.id = m.item_id
    JOIN public.profiles p ON p.id = m.actor_id
    LEFT JOIN public.suppliers s ON s.id = m.supplier_id
    WHERE (p_item_id IS NULL OR m.item_id = p_item_id)
      AND (v_sku IS NULL OR i.sku = v_sku OR i.sku ILIKE '%' || v_sku || '%')
      AND (v_dir IS NULL OR m.direction = v_dir)
      AND (p_start_utc IS NULL OR m.created_at >= p_start_utc)
      AND (p_end_utc IS NULL OR m.created_at < p_end_utc)
  ),
  counted AS (
    SELECT f.*, count(*) OVER() AS total_count
    FROM filtered f
  )
  SELECT
    c.id,
    c.item_id,
    c.item_sku,
    c.item_name,
    c.item_unit,
    c.direction,
    c.qty,
    c.supplier_id,
    c.supplier_code,
    c.supplier_name,
    c.reference,
    c.note,
    c.actor_id,
    c.actor_name,
    c.created_at,
    c.total_count
  FROM counted c
  ORDER BY c.created_at DESC, c.id DESC
  LIMIT v_limit OFFSET v_offset;
END;
$$;

-- 5. get_dashboard_summary: ringkasan gudang mengikuti izin baca efektif per bagian
CREATE OR REPLACE FUNCTION public.get_dashboard_summary()
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_can_items boolean;
  v_can_movements boolean;
  v_total_sku integer := 0;
  v_attention_count integer := 0;
  v_out_of_stock_count integer := 0;
  v_low_stock_count integer := 0;
  v_attention_items jsonb := '[]'::jsonb;
  v_recent_movements jsonb := '[]'::jsonb;
BEGIN
  IF auth.uid() IS NULL OR app_private.current_role_code() IS NULL THEN
    RAISE EXCEPTION 'Sesi dan profil aktif diperlukan' USING ERRCODE = '42501';
  END IF;

  v_can_items := app_private.has_permission('items.read');
  v_can_movements := app_private.has_permission('movements.read');

  IF v_can_items THEN
    WITH balances AS (
      SELECT
        m.item_id,
        COALESCE(SUM(CASE WHEN m.direction = 'IN' THEN m.qty ELSE -m.qty END), 0)::bigint AS bal
      FROM public.movements m
      GROUP BY m.item_id
    ),
    scored AS (
      SELECT
        i.id,
        i.sku,
        i.name,
        c.name AS category_name,
        i.unit,
        i.min_stock,
        COALESCE(b.bal, 0)::bigint AS balance,
        CASE
          WHEN COALESCE(b.bal, 0) = 0 THEN 'habis'
          WHEN COALESCE(b.bal, 0) <= i.min_stock THEN 'menipis'
          ELSE 'tersedia'
        END AS status
      FROM public.items i
      JOIN public.categories c ON c.id = i.category_id
      LEFT JOIN balances b ON b.item_id = i.id
    )
    SELECT
      count(*)::integer,
      count(*) FILTER (WHERE status IN ('habis', 'menipis'))::integer,
      count(*) FILTER (WHERE status = 'habis')::integer,
      count(*) FILTER (WHERE status = 'menipis')::integer,
      COALESCE(
        (
          SELECT jsonb_agg(row_to_json(t))
          FROM (
            SELECT id, sku, name, category_name, unit, min_stock, balance, status
            FROM scored
            WHERE status IN ('habis', 'menipis')
            ORDER BY
              CASE status WHEN 'habis' THEN 1 ELSE 2 END ASC,
              balance ASC,
              lower(name) ASC,
              id ASC
            LIMIT 10
          ) t
        ),
        '[]'::jsonb
      )
    INTO v_total_sku, v_attention_count, v_out_of_stock_count, v_low_stock_count, v_attention_items
    FROM scored;
  END IF;

  IF v_can_movements THEN
    SELECT COALESCE(
      jsonb_agg(row_to_json(t)),
      '[]'::jsonb
    )
    INTO v_recent_movements
    FROM (
      SELECT
        m.id,
        m.item_id,
        i.sku AS item_sku,
        i.name AS item_name,
        i.unit AS item_unit,
        m.direction,
        m.qty,
        m.reference,
        p.display_name AS actor_name,
        s.name AS supplier_name,
        m.created_at
      FROM public.movements m
      JOIN public.items i ON i.id = m.item_id
      JOIN public.profiles p ON p.id = m.actor_id
      LEFT JOIN public.suppliers s ON s.id = m.supplier_id
      ORDER BY m.created_at DESC, m.id DESC
      LIMIT 5
    ) t;
  END IF;

  RETURN jsonb_build_object(
    'can_read_items', v_can_items,
    'can_read_movements', v_can_movements,
    'total_sku', v_total_sku,
    'attention_count', v_attention_count,
    'out_of_stock_count', v_out_of_stock_count,
    'low_stock_count', v_low_stock_count,
    'attention_items', v_attention_items,
    'recent_movements', v_recent_movements
  );
END;
$$;

-- 6. post_movement: transaksi stok atomik, tahan retry, dan aman terhadap konkurensi
CREATE OR REPLACE FUNCTION public.post_movement(
  p_item_id uuid,
  p_direction text,
  p_qty integer,
  p_supplier_id uuid DEFAULT NULL,
  p_reference text DEFAULT NULL,
  p_note text DEFAULT NULL,
  p_request_id uuid DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_actor_id uuid := auth.uid();
  v_direction text := upper(btrim(COALESCE(p_direction, '')));
  v_reference text := btrim(COALESCE(p_reference, ''));
  v_note text := NULLIF(btrim(COALESCE(p_note, '')), '');
  v_existing public.movements%ROWTYPE;
  v_item_id uuid;
  v_balance bigint;
  v_movement_id uuid;
BEGIN
  -- 1. Cek sesi, profil, dan izin efektif saat ini
  IF v_actor_id IS NULL OR app_private.current_role_code() IS NULL THEN
    RAISE EXCEPTION 'Sesi dan profil aktif diperlukan' USING ERRCODE = '42501';
  END IF;

  IF NOT app_private.has_permission('movements.post') THEN
    RAISE EXCEPTION 'Anda tidak memiliki izin mencatat mutasi stok' USING ERRCODE = '42501';
  END IF;

  -- Validasi payload
  IF p_item_id IS NULL THEN
    RAISE EXCEPTION 'Barang wajib dipilih' USING ERRCODE = '22023';
  END IF;

  IF p_request_id IS NULL THEN
    RAISE EXCEPTION 'Pengenal permintaan (request_id) wajib disertakan' USING ERRCODE = '22023';
  END IF;

  IF v_direction NOT IN ('IN', 'OUT') THEN
    RAISE EXCEPTION 'Arah mutasi harus IN atau OUT' USING ERRCODE = '22023';
  END IF;

  IF p_qty IS NULL OR p_qty < 1 OR p_qty > 1000000000 THEN
    RAISE EXCEPTION 'Jumlah mutasi harus bilangan bulat antara 1 dan 1.000.000.000' USING ERRCODE = '22023';
  END IF;

  IF v_reference = '' OR char_length(v_reference) > 80 THEN
    RAISE EXCEPTION 'Referensi wajib diisi (maksimal 80 karakter)' USING ERRCODE = '22023';
  END IF;

  IF v_note IS NOT NULL AND char_length(v_note) > 500 THEN
    RAISE EXCEPTION 'Catatan maksimal 500 karakter' USING ERRCODE = '22023';
  END IF;

  IF v_direction = 'OUT' AND p_supplier_id IS NOT NULL THEN
    RAISE EXCEPTION 'Pemasok hanya diperbolehkan untuk transaksi masuk (IN)' USING ERRCODE = '22023';
  END IF;

  -- 2. Serialisasi pasangan (actor_id, request_id) sebelum pengecekan idempotensi
  PERFORM pg_advisory_xact_lock(
    hashtextextended(v_actor_id::text || ':' || p_request_id::text, 0)
  );

  SELECT *
  INTO v_existing
  FROM public.movements m
  WHERE m.actor_id = v_actor_id
    AND m.request_id = p_request_id;

  IF FOUND THEN
    IF v_existing.item_id = p_item_id
      AND v_existing.direction = v_direction
      AND v_existing.qty = p_qty
      AND v_existing.supplier_id IS NOT DISTINCT FROM p_supplier_id
      AND v_existing.reference = v_reference
      AND v_existing.note IS NOT DISTINCT FROM v_note
    THEN
      RETURN jsonb_build_object(
        'id', v_existing.id,
        'replayed', true
      );
    ELSE
      RAISE EXCEPTION 'Request ID sudah digunakan untuk transaksi dengan isi berbeda'
        USING ERRCODE = '23505', DETAIL = 'REQUEST_CONFLICT';
    END IF;
  END IF;

  -- 3. Kunci baris item dengan SELECT FOR UPDATE
  SELECT i.id
  INTO v_item_id
  FROM public.items i
  WHERE i.id = p_item_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Barang tidak ditemukan' USING ERRCODE = 'P0002';
  END IF;

  IF p_supplier_id IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM public.suppliers s WHERE s.id = p_supplier_id) THEN
      RAISE EXCEPTION 'Pemasok tidak ditemukan' USING ERRCODE = 'P0002';
    END IF;
  END IF;

  -- Dalam statement terpisah, baca saldo terkomit terbaru sesudah mengunci item
  SELECT COALESCE(SUM(CASE WHEN m.direction = 'IN' THEN m.qty ELSE -m.qty END), 0)::bigint
  INTO v_balance
  FROM public.movements m
  WHERE m.item_id = p_item_id;

  IF v_direction = 'OUT' AND p_qty > v_balance THEN
    RAISE EXCEPTION 'Stok tersedia %, permintaan %', v_balance, p_qty
      USING ERRCODE = 'P0001', DETAIL = format('INSUFFICIENT_STOCK:%s', v_balance);
  END IF;

  INSERT INTO public.movements (
    item_id,
    direction,
    qty,
    supplier_id,
    reference,
    note,
    actor_id,
    request_id
  ) VALUES (
    p_item_id,
    v_direction,
    p_qty,
    p_supplier_id,
    v_reference,
    v_note,
    v_actor_id,
    p_request_id
  )
  RETURNING id INTO v_movement_id;

  RETURN jsonb_build_object(
    'id', v_movement_id,
    'replayed', false
  );
END;
$$;

-- 7. list_users_with_roles: daftar pengguna dan role untuk tab Pengguna di /akses (Admin saja)
CREATE OR REPLACE FUNCTION public.list_users_with_roles()
RETURNS TABLE (
  id uuid,
  email text,
  display_name text,
  role_code text,
  role_name text,
  updated_at timestamptz
)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  IF auth.uid() IS NULL OR NOT app_private.is_admin() THEN
    RAISE EXCEPTION 'Hanya Administrator yang dapat mengelola pengguna' USING ERRCODE = '42501';
  END IF;

  RETURN QUERY
  SELECT
    p.id,
    COALESCE(u.email::text, ''),
    p.display_name,
    p.role_code,
    r.name AS role_name,
    p.updated_at
  FROM public.profiles p
  JOIN public.roles r ON r.code = p.role_code
  LEFT JOIN auth.users u ON u.id = p.id
  ORDER BY
    CASE p.role_code WHEN 'admin' THEN 1 WHEN 'petugas' THEN 2 ELSE 3 END ASC,
    lower(p.display_name) ASC,
    p.id ASC;
END;
$$;

-- 8. list_role_matrix: seluruh role, permission, dan pemetaan aktif untuk tab Izin role (Admin saja)
CREATE OR REPLACE FUNCTION public.list_role_matrix()
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_roles jsonb;
  v_permissions jsonb;
  v_mappings jsonb;
BEGIN
  IF auth.uid() IS NULL OR NOT app_private.is_admin() THEN
    RAISE EXCEPTION 'Hanya Administrator yang dapat melihat matriks izin' USING ERRCODE = '42501';
  END IF;

  SELECT COALESCE(jsonb_agg(row_to_json(r) ORDER BY
    CASE r.code WHEN 'admin' THEN 1 WHEN 'petugas' THEN 2 ELSE 3 END), '[]'::jsonb)
  INTO v_roles
  FROM public.roles r;

  SELECT COALESCE(jsonb_agg(row_to_json(p) ORDER BY p.key), '[]'::jsonb)
  INTO v_permissions
  FROM public.permissions p;

  SELECT COALESCE(jsonb_object_agg(role_code, perms), '{}'::jsonb)
  INTO v_mappings
  FROM (
    SELECT
      r.code AS role_code,
      COALESCE(
        (
          SELECT jsonb_agg(rp.permission_key ORDER BY rp.permission_key)
          FROM public.role_permissions rp
          WHERE rp.role_code = r.code
        ),
        '[]'::jsonb
      ) AS perms
    FROM public.roles r
  ) sub;

  RETURN jsonb_build_object(
    'roles', v_roles,
    'permissions', v_permissions,
    'mappings', v_mappings
  );
END;
$$;

-- 9. set_user_role: ubah role pengguna secara atomik, jaga admin terakhir, dan catat audit
CREATE OR REPLACE FUNCTION public.set_user_role(
  p_target_user_id uuid,
  p_expected_role text,
  p_new_role text
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_actor_id uuid := auth.uid();
  v_current_role text;
  v_target_name text;
  v_admin_count integer;
BEGIN
  IF v_actor_id IS NULL OR NOT app_private.is_admin() THEN
    RAISE EXCEPTION 'Hanya Administrator yang dapat mengubah role pengguna' USING ERRCODE = '42501';
  END IF;

  -- Serialisasi seluruh operasi pengelolaan akses dengan satu kunci transaksi
  PERFORM pg_advisory_xact_lock(hashtextextended('rakarsa:rbac:global', 0));

  -- Periksa ulang bahwa pelaku masih Admin sesudah kunci didapat
  IF NOT app_private.is_admin() THEN
    RAISE EXCEPTION 'Izin Administrator Anda telah berubah. Muat ulang halaman.' USING ERRCODE = '42501';
  END IF;

  IF NOT EXISTS (SELECT 1 FROM public.roles r WHERE r.code = p_new_role) THEN
    RAISE EXCEPTION 'Role tujuan tidak valid' USING ERRCODE = '22023';
  END IF;

  SELECT p.role_code, p.display_name
  INTO v_current_role, v_target_name
  FROM public.profiles p
  WHERE p.id = p_target_user_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Profil pengguna tidak ditemukan' USING ERRCODE = 'P0002';
  END IF;

  IF v_current_role IS DISTINCT FROM p_expected_role THEN
    RAISE EXCEPTION 'Role pengguna telah berubah oleh admin lain. Muat ulang untuk melihat kondisi terbaru.'
      USING ERRCODE = '40001', DETAIL = 'CONCURRENT_MODIFICATION';
  END IF;

  IF v_current_role = p_new_role THEN
    RETURN jsonb_build_object(
      'user_id', p_target_user_id,
      'role_code', v_current_role,
      'changed', false
    );
  END IF;

  -- Cegah penurunan admin terakhir
  IF v_current_role = 'admin' AND p_new_role <> 'admin' THEN
    SELECT count(*)::integer
    INTO v_admin_count
    FROM public.profiles p
    WHERE p.role_code = 'admin';

    IF v_admin_count <= 1 THEN
      RAISE EXCEPTION 'Tidak dapat menurunkan role Administrator terakhir. Minimal harus ada satu Administrator aktif.'
        USING ERRCODE = 'P0001', DETAIL = 'LAST_ADMIN';
    END IF;
  END IF;

  UPDATE public.profiles
  SET role_code = p_new_role
  WHERE id = p_target_user_id;

  INSERT INTO public.access_audit (
    actor_id,
    action,
    target,
    before_value,
    after_value
  ) VALUES (
    v_actor_id,
    'SET_USER_ROLE',
    p_target_user_id::text,
    jsonb_build_object('role_code', v_current_role, 'display_name', v_target_name),
    jsonb_build_object('role_code', p_new_role, 'display_name', v_target_name)
  );

  RETURN jsonb_build_object(
    'user_id', p_target_user_id,
    'role_code', p_new_role,
    'changed', true
  );
END;
$$;

-- 10. set_role_permissions: ubah izin role Petugas/Auditor dengan validasi dependensi & audit atomik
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

  -- Serialisasi seluruh operasi pengelolaan akses dengan satu kunci transaksi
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

  -- Normalisasi & urutkan array expected dan new (unik)
  SELECT COALESCE(array_agg(DISTINCT x ORDER BY x), ARRAY[]::text[])
  INTO v_expected_sorted
  FROM unnest(COALESCE(p_expected_permissions, ARRAY[]::text[])) AS x;

  SELECT COALESCE(array_agg(DISTINCT x ORDER BY x), ARRAY[]::text[])
  INTO v_new_sorted
  FROM unnest(COALESCE(p_new_permissions, ARRAY[]::text[])) AS x;

  -- Tolak access.manage untuk role non-admin
  IF 'access.manage' = ANY(v_new_sorted) THEN
    RAISE EXCEPTION 'Izin access.manage tidak dapat didelegasikan ke role non-Administrator'
      USING ERRCODE = 'P0001', DETAIL = 'ACCESS_MANAGE_LOCKED';
  END IF;

  -- Validasi semua key dikenal di tabel permissions
  SELECT COALESCE(array_agg(x), ARRAY[]::text[])
  INTO v_unknown
  FROM unnest(v_new_sorted) AS x
  WHERE NOT EXISTS (SELECT 1 FROM public.permissions p WHERE p.key = x);

  IF array_length(v_unknown, 1) IS NOT NULL THEN
    RAISE EXCEPTION 'Ditemukan izin tidak dikenal: %', array_to_string(v_unknown, ', ')
      USING ERRCODE = '22023';
  END IF;

  -- Validasi aturan dependensi sesuai docs/RBAC.md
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

  -- Baca konfigurasi tersimpan saat ini dan bandingkan dengan versi yang diharapkan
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

  -- Ganti pemetaan izin dalam transaksi yang sama dengan audit
  DELETE FROM public.role_permissions WHERE role_code = p_role_code;

  IF array_length(v_new_sorted, 1) IS NOT NULL THEN
    INSERT INTO public.role_permissions (role_code, permission_key)
    SELECT p_role_code, x FROM unnest(v_new_sorted) AS x;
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

-- 11. list_access_audit: daftar log perubahan akses berhalaman (Admin saja)
CREATE OR REPLACE FUNCTION public.list_access_audit(
  p_page integer DEFAULT 1,
  p_page_size integer DEFAULT 25
)
RETURNS TABLE (
  id uuid,
  actor_id uuid,
  actor_name text,
  action text,
  target text,
  before_value jsonb,
  after_value jsonb,
  created_at timestamptz,
  total_count bigint
)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_page integer := GREATEST(COALESCE(p_page, 1), 1);
  v_limit integer := LEAST(GREATEST(COALESCE(p_page_size, 25), 1), 25);
  v_offset integer := (v_page - 1) * v_limit;
BEGIN
  IF auth.uid() IS NULL OR NOT app_private.is_admin() THEN
    RAISE EXCEPTION 'Hanya Administrator yang dapat membaca log audit akses' USING ERRCODE = '42501';
  END IF;

  RETURN QUERY
  WITH counted AS (
    SELECT
      a.id,
      a.actor_id,
      p.display_name AS actor_name,
      a.action,
      a.target,
      a.before_value,
      a.after_value,
      a.created_at,
      count(*) OVER() AS total_count
    FROM public.access_audit a
    JOIN public.profiles p ON p.id = a.actor_id
  )
  SELECT
    c.id,
    c.actor_id,
    c.actor_name,
    c.action,
    c.target,
    c.before_value,
    c.after_value,
    c.created_at,
    c.total_count
  FROM counted c
  ORDER BY c.created_at DESC, c.id DESC
  LIMIT v_limit OFFSET v_offset;
END;
$$;

-- Revoke EXECUTE dari PUBLIC & anon, berikan hanya ke authenticated
REVOKE ALL ON FUNCTION public.my_permissions() FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.list_items(text, uuid, text, text, text, integer, integer) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.get_item(uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.list_movements(text, uuid, text, timestamptz, timestamptz, integer, integer) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.get_dashboard_summary() FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.post_movement(uuid, text, integer, uuid, text, text, uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.list_users_with_roles() FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.list_role_matrix() FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.set_user_role(uuid, text, text) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.set_role_permissions(text, text[], text[]) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.list_access_audit(integer, integer) FROM PUBLIC, anon;

GRANT EXECUTE ON FUNCTION public.my_permissions() TO authenticated;
GRANT EXECUTE ON FUNCTION public.list_items(text, uuid, text, text, text, integer, integer) TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_item(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.list_movements(text, uuid, text, timestamptz, timestamptz, integer, integer) TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_dashboard_summary() TO authenticated;
GRANT EXECUTE ON FUNCTION public.post_movement(uuid, text, integer, uuid, text, text, uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.list_users_with_roles() TO authenticated;
GRANT EXECUTE ON FUNCTION public.list_role_matrix() TO authenticated;
GRANT EXECUTE ON FUNCTION public.set_user_role(uuid, text, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.set_role_permissions(text, text[], text[]) TO authenticated;
GRANT EXECUTE ON FUNCTION public.list_access_audit(integer, integer) TO authenticated;
