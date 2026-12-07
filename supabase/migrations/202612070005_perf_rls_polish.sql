-- 202612070005_perf_rls_polish.sql
-- Perbaikan temuan Supabase Performance Advisor: index FK role_permissions dan initplan auth.uid().

CREATE INDEX IF NOT EXISTS role_permissions_permission_key_idx
  ON public.role_permissions (permission_key);

ALTER POLICY profiles_select_own_or_admin ON public.profiles
  USING (id = (SELECT auth.uid()) OR app_private.is_admin());
