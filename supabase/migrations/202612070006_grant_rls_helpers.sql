-- 202612070006_grant_rls_helpers.sql
-- Evaluasi policy RLS dijalankan sebagai role authenticated, sehingga helper baca-saja
-- di schema app_private (tidak diekspos ke PostgREST) memerlukan USAGE & EXECUTE untuk authenticated.

GRANT USAGE ON SCHEMA app_private TO authenticated;
GRANT EXECUTE ON FUNCTION app_private.current_role_code() TO authenticated;
GRANT EXECUTE ON FUNCTION app_private.has_permission(text) TO authenticated;
GRANT EXECUTE ON FUNCTION app_private.is_admin() TO authenticated;
