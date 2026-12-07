export type RoleCode = 'admin' | 'petugas' | 'auditor';

export type PermissionKey =
  | 'items.read'
  | 'items.create'
  | 'items.update'
  | 'items.delete'
  | 'categories.read'
  | 'categories.create'
  | 'categories.update'
  | 'categories.delete'
  | 'suppliers.read'
  | 'suppliers.create'
  | 'suppliers.update'
  | 'suppliers.delete'
  | 'movements.read'
  | 'movements.post'
  | 'access.manage';

export type StockStatus = 'habis' | 'menipis' | 'tersedia';
export type MovementDirection = 'IN' | 'OUT';

export interface MyPermissionsResult {
  has_profile: boolean;
  user_id: string;
  display_name: string | null;
  role_code: RoleCode | null;
  role_name: string | null;
  permissions: PermissionKey[];
}

export interface CategoryRecord {
  id: string;
  name: string;
  description: string | null;
  created_at: string;
  updated_at: string;
}

export interface SupplierRecord {
  id: string;
  code: string;
  name: string;
  email: string | null;
  phone: string | null;
  created_at: string;
  updated_at: string;
}

export interface ItemListRow {
  id: string;
  sku: string;
  name: string;
  category_id: string;
  category_name: string;
  unit: string;
  min_stock: number;
  balance: number;
  status: StockStatus;
  has_movements: boolean;
  created_at: string;
  updated_at: string;
  total_count: number;
}

export interface ItemDetail {
  id: string;
  sku: string;
  name: string;
  category_id: string;
  category_name: string;
  unit: string;
  min_stock: number;
  balance: number;
  status: StockStatus;
  has_movements: boolean;
  created_at: string;
  updated_at: string;
}

export interface MovementRow {
  id: string;
  item_id: string;
  item_sku: string;
  item_name: string;
  item_unit: string;
  direction: MovementDirection;
  qty: number;
  supplier_id: string | null;
  supplier_code: string | null;
  supplier_name: string | null;
  reference: string;
  note: string | null;
  actor_id: string;
  actor_name: string;
  created_at: string;
  total_count: number;
}

export interface DashboardAttentionItem {
  id: string;
  sku: string;
  name: string;
  category_name: string;
  unit: string;
  min_stock: number;
  balance: number;
  status: StockStatus;
}

export interface DashboardRecentMovement {
  id: string;
  item_id: string;
  item_sku: string;
  item_name: string;
  item_unit: string;
  direction: MovementDirection;
  qty: number;
  reference: string;
  actor_name: string;
  supplier_name: string | null;
  created_at: string;
}

export interface DashboardSummary {
  can_read_items: boolean;
  can_read_movements: boolean;
  total_sku: number;
  attention_count: number;
  out_of_stock_count: number;
  low_stock_count: number;
  attention_items: DashboardAttentionItem[];
  recent_movements: DashboardRecentMovement[];
}

export interface UserWithRole {
  id: string;
  email: string;
  display_name: string;
  role_code: RoleCode;
  role_name: string;
  updated_at: string;
}

export interface RoleMatrixData {
  roles: Array<{ code: RoleCode; name: string }>;
  permissions: Array<{ key: PermissionKey; label: string }>;
  mappings: Record<RoleCode, PermissionKey[]>;
}

export interface AccessAuditRow {
  id: string;
  actor_id: string;
  actor_name: string;
  action: 'SET_USER_ROLE' | 'SET_ROLE_PERMISSIONS';
  target: string;
  before_value: Record<string, unknown>;
  after_value: Record<string, unknown>;
  created_at: string;
  total_count: number;
}
