import { supabase } from '../../lib/supabase';
import type {
  AccessAuditRow,
  PermissionKey,
  RoleCode,
  RoleMatrixData,
  UserWithRole,
} from '../../lib/database.types';
import { parseAppError } from '../../lib/errors';

export async function listUsersWithRoles(): Promise<UserWithRole[]> {
  const { data, error } = await supabase.rpc('list_users_with_roles');
  if (error) throw parseAppError(error, 'access');
  return ((data ?? []) as Array<Record<string, unknown>>).map((r) => ({
    id: String(r.id),
    email: String(r.email ?? ''),
    display_name: String(r.display_name),
    role_code: r.role_code as RoleCode,
    role_name: String(r.role_name),
    updated_at: String(r.updated_at),
  }));
}

export async function listRoleMatrix(): Promise<RoleMatrixData> {
  const { data, error } = await supabase.rpc('list_role_matrix');
  if (error) throw parseAppError(error, 'access');
  return data as RoleMatrixData;
}

export async function setUserRole(input: {
  targetUserId: string;
  expectedRole: RoleCode;
  newRole: RoleCode;
}): Promise<{ user_id: string; role_code: RoleCode; changed: boolean }> {
  const { data, error } = await supabase.rpc('set_user_role', {
    p_target_user_id: input.targetUserId,
    p_expected_role: input.expectedRole,
    p_new_role: input.newRole,
  });
  if (error) throw parseAppError(error, 'access');
  return data as { user_id: string; role_code: RoleCode; changed: boolean };
}

export async function setRolePermissions(input: {
  roleCode: 'petugas' | 'auditor';
  expectedPermissions: PermissionKey[];
  newPermissions: PermissionKey[];
}): Promise<{ role_code: RoleCode; permissions: PermissionKey[]; changed: boolean }> {
  const { data, error } = await supabase.rpc('set_role_permissions', {
    p_role_code: input.roleCode,
    p_expected_permissions: input.expectedPermissions,
    p_new_permissions: input.newPermissions,
  });
  if (error) throw parseAppError(error, 'access');
  return data as { role_code: RoleCode; permissions: PermissionKey[]; changed: boolean };
}

export async function listAccessAudit(params: {
  page?: number;
  pageSize?: number;
}): Promise<{ rows: AccessAuditRow[]; totalCount: number }> {
  const { data, error } = await supabase.rpc('list_access_audit', {
    p_page: Math.max(1, params.page ?? 1),
    p_page_size: Math.min(25, Math.max(1, params.pageSize ?? 25)),
  });
  if (error) throw parseAppError(error, 'access');

  const rows = ((data ?? []) as Array<Record<string, unknown>>).map((r) => ({
    id: String(r.id),
    actor_id: String(r.actor_id),
    actor_name: String(r.actor_name),
    action: r.action as AccessAuditRow['action'],
    target: String(r.target),
    before_value: (r.before_value ?? {}) as Record<string, unknown>,
    after_value: (r.after_value ?? {}) as Record<string, unknown>,
    created_at: String(r.created_at),
    total_count: Number(r.total_count ?? 0),
  }));

  return {
    rows,
    totalCount: rows.length > 0 ? rows[0].total_count : 0,
  };
}
