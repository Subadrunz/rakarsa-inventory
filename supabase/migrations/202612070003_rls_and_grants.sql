-- 202612070003_rls_and_grants.sql
-- Helper evaluasi akses di schema privat, GRANT minimal, dan Row Level Security di semua tabel.

CREATE OR REPLACE FUNCTION app_private.current_role_code()
RETURNS text
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT p.role_code
  FROM public.profiles p
  WHERE p.id = auth.uid();
$$;

CREATE OR REPLACE FUNCTION app_private.has_permission(p_key text)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.profiles p
    JOIN public.role_permissions rp ON rp.role_code = p.role_code
    WHERE p.id = auth.uid()
      AND rp.permission_key = p_key
  );
$$;

CREATE OR REPLACE FUNCTION app_private.is_admin()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.profiles p
    JOIN public.role_permissions rp ON rp.role_code = p.role_code
    WHERE p.id = auth.uid()
      AND p.role_code = 'admin'
      AND rp.permission_key = 'access.manage'
  );
$$;

REVOKE ALL ON FUNCTION app_private.current_role_code() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION app_private.has_permission(text) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION app_private.is_admin() FROM PUBLIC, anon, authenticated;

-- Cabut semua hak bawaan dari PUBLIC, anon, dan authenticated pada tabel publik
REVOKE ALL ON TABLE
  public.roles,
  public.permissions,
  public.role_permissions,
  public.profiles,
  public.categories,
  public.suppliers,
  public.items,
  public.movements,
  public.access_audit
FROM PUBLIC, anon, authenticated;

-- Berikan GRANT minimal ke authenticated
GRANT SELECT ON TABLE public.roles TO authenticated;
GRANT SELECT ON TABLE public.permissions TO authenticated;
GRANT SELECT ON TABLE public.role_permissions TO authenticated;
GRANT SELECT ON TABLE public.profiles TO authenticated;
GRANT SELECT ON TABLE public.movements TO authenticated;
GRANT SELECT ON TABLE public.access_audit TO authenticated;

-- Master CRUD: column-level GRANT untuk INSERT & UPDATE agar klien tidak bisa memalsukan id/timestamps
GRANT SELECT, DELETE ON TABLE public.categories TO authenticated;
GRANT INSERT (name, description), UPDATE (name, description) ON TABLE public.categories TO authenticated;

GRANT SELECT, DELETE ON TABLE public.suppliers TO authenticated;
GRANT INSERT (code, name, email, phone), UPDATE (code, name, email, phone) ON TABLE public.suppliers TO authenticated;

GRANT SELECT, DELETE ON TABLE public.items TO authenticated;
GRANT INSERT (sku, name, category_id, unit, min_stock), UPDATE (sku, name, category_id, unit, min_stock) ON TABLE public.items TO authenticated;

-- Aktifkan RLS di semua tabel publik
ALTER TABLE public.roles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.permissions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.role_permissions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.suppliers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.movements ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.access_audit ENABLE ROW LEVEL SECURITY;

-- Policies: roles & permissions (hanya pengguna yang punya profil aktif)
CREATE POLICY roles_select_authenticated ON public.roles
  FOR SELECT TO authenticated
  USING (app_private.current_role_code() IS NOT NULL);

CREATE POLICY permissions_select_authenticated ON public.permissions
  FOR SELECT TO authenticated
  USING (app_private.current_role_code() IS NOT NULL);

CREATE POLICY role_permissions_select_own_or_admin ON public.role_permissions
  FOR SELECT TO authenticated
  USING (role_code = app_private.current_role_code() OR app_private.is_admin());

-- Policies: profiles (sendiri atau Admin; perubahan hanya lewat RPC)
CREATE POLICY profiles_select_own_or_admin ON public.profiles
  FOR SELECT TO authenticated
  USING (id = auth.uid() OR app_private.is_admin());

-- Policies: categories
CREATE POLICY categories_select ON public.categories
  FOR SELECT TO authenticated
  USING (app_private.has_permission('categories.read'));

CREATE POLICY categories_insert ON public.categories
  FOR INSERT TO authenticated
  WITH CHECK (app_private.has_permission('categories.create'));

CREATE POLICY categories_update ON public.categories
  FOR UPDATE TO authenticated
  USING (app_private.has_permission('categories.update'))
  WITH CHECK (app_private.has_permission('categories.update'));

CREATE POLICY categories_delete ON public.categories
  FOR DELETE TO authenticated
  USING (app_private.has_permission('categories.delete'));

-- Policies: suppliers
CREATE POLICY suppliers_select ON public.suppliers
  FOR SELECT TO authenticated
  USING (app_private.has_permission('suppliers.read'));

CREATE POLICY suppliers_insert ON public.suppliers
  FOR INSERT TO authenticated
  WITH CHECK (app_private.has_permission('suppliers.create'));

CREATE POLICY suppliers_update ON public.suppliers
  FOR UPDATE TO authenticated
  USING (app_private.has_permission('suppliers.update'))
  WITH CHECK (app_private.has_permission('suppliers.update'));

CREATE POLICY suppliers_delete ON public.suppliers
  FOR DELETE TO authenticated
  USING (app_private.has_permission('suppliers.delete'));

-- Policies: items (create & update juga mensyaratkan categories.read sesuai RBAC.md)
CREATE POLICY items_select ON public.items
  FOR SELECT TO authenticated
  USING (app_private.has_permission('items.read'));

CREATE POLICY items_insert ON public.items
  FOR INSERT TO authenticated
  WITH CHECK (
    app_private.has_permission('items.create')
    AND app_private.has_permission('categories.read')
  );

CREATE POLICY items_update ON public.items
  FOR UPDATE TO authenticated
  USING (
    app_private.has_permission('items.update')
    AND app_private.has_permission('categories.read')
  )
  WITH CHECK (
    app_private.has_permission('items.update')
    AND app_private.has_permission('categories.read')
  );

CREATE POLICY items_delete ON public.items
  FOR DELETE TO authenticated
  USING (app_private.has_permission('items.delete'));

-- Policies: movements (hanya baca untuk yang punya movements.read; tulis hanya via RPC)
CREATE POLICY movements_select ON public.movements
  FOR SELECT TO authenticated
  USING (app_private.has_permission('movements.read'));

-- Policies: access_audit (hanya-baca untuk Admin)
CREATE POLICY access_audit_select_admin ON public.access_audit
  FOR SELECT TO authenticated
  USING (app_private.is_admin());
