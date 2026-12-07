import { Fragment, useCallback, useEffect, useMemo, useState } from 'react';
import { AlertCircle, Check, Lock, RefreshCw, Shield, Users } from 'lucide-react';
import { useAuth } from '../../app/AuthContext';
import type {
  AccessAuditRow,
  PermissionKey,
  RoleCode,
  RoleMatrixData,
  UserWithRole,
} from '../../lib/database.types';
import type { AppErrorInfo } from '../../lib/errors';
import { formatDateTimeWib } from '../../lib/format';
import {
  diffPermissions,
  PERMISSION_GROUPS,
  PERMISSION_LABEL_MAP,
  ROLE_LABELS,
  validatePermissionDependencies,
} from '../../lib/rbac';
import { Modal } from '../../components/Modal';
import { PaginationBar } from '../../components/PaginationBar';
import { ErrorPanel, TableSkeletonRows } from '../../components/DataStates';
import {
  listAccessAudit,
  listRoleMatrix,
  listUsersWithRoles,
  setRolePermissions,
  setUserRole,
} from './accessApi';
import styles from './AccessPage.module.css';

type ActiveTab = 'users' | 'matrix';
type EditableRole = 'petugas' | 'auditor';

const AUDIT_PAGE_SIZE = 25;

function formatAuditValue(
  action: AccessAuditRow['action'],
  value: Record<string, unknown>,
): string {
  if (action === 'SET_USER_ROLE') {
    const code = value.role_code as RoleCode | undefined;
    return code ? ROLE_LABELS[code] ?? code : '—';
  }
  const perms = Array.isArray(value.permissions) ? (value.permissions as PermissionKey[]) : [];
  if (perms.length === 0) return 'Tidak ada izin';
  return `${perms.length} izin: ${perms.join(', ')}`;
}

export function AccessPage() {
  const { access, refreshPermissions } = useAuth();
  const [activeTab, setActiveTab] = useState<ActiveTab>('users');

  // Data pengguna
  const [users, setUsers] = useState<UserWithRole[]>([]);
  const [draftRoles, setDraftRoles] = useState<Record<string, RoleCode>>({});
  const [usersLoading, setUsersLoading] = useState(true);
  const [usersError, setUsersError] = useState<string | null>(null);
  const [pendingRoleChange, setPendingRoleChange] = useState<{
    user: UserWithRole;
    newRole: RoleCode;
  } | null>(null);
  const [savingUserRole, setSavingUserRole] = useState(false);
  const [userRoleErr, setUserRoleErr] = useState<string | null>(null);

  // Data matriks izin
  const [matrix, setMatrix] = useState<RoleMatrixData | null>(null);
  const [draftMatrix, setDraftMatrix] = useState<Record<EditableRole, PermissionKey[]>>({
    petugas: [],
    auditor: [],
  });
  const [matrixLoading, setMatrixLoading] = useState(true);
  const [matrixError, setMatrixError] = useState<string | null>(null);
  const [confirmMatrixOpen, setConfirmMatrixOpen] = useState(false);
  const [savingMatrix, setSavingMatrix] = useState(false);
  const [matrixSaveErr, setMatrixSaveErr] = useState<string | null>(null);

  // Log audit
  const [auditRows, setAuditRows] = useState<AccessAuditRow[]>([]);
  const [auditTotal, setAuditTotal] = useState(0);
  const [auditPage, setAuditPage] = useState(1);
  const [auditLoading, setAuditLoading] = useState(true);
  const [auditError, setAuditError] = useState<string | null>(null);

  const [notice, setNotice] = useState<string | null>(null);

  const loadUsers = useCallback(async () => {
    setUsersLoading(true);
    setUsersError(null);
    try {
      const list = await listUsersWithRoles();
      setUsers(list);
      const nextDraft: Record<string, RoleCode> = {};
      for (const u of list) nextDraft[u.id] = u.role_code;
      setDraftRoles(nextDraft);
    } catch (err) {
      const info = err as AppErrorInfo;
      if (info.isPermissionDenied) void refreshPermissions();
      setUsersError(info.message ?? 'Gagal memuat daftar pengguna.');
    } finally {
      setUsersLoading(false);
    }
  }, [refreshPermissions]);

  const loadMatrix = useCallback(async () => {
    setMatrixLoading(true);
    setMatrixError(null);
    try {
      const data = await listRoleMatrix();
      setMatrix(data);
      setDraftMatrix({
        petugas: [...(data.mappings.petugas ?? [])].sort(),
        auditor: [...(data.mappings.auditor ?? [])].sort(),
      });
    } catch (err) {
      const info = err as AppErrorInfo;
      if (info.isPermissionDenied) void refreshPermissions();
      setMatrixError(info.message ?? 'Gagal memuat matriks izin role.');
    } finally {
      setMatrixLoading(false);
    }
  }, [refreshPermissions]);

  const loadAudit = useCallback(async () => {
    setAuditLoading(true);
    setAuditError(null);
    try {
      const res = await listAccessAudit({ page: auditPage, pageSize: AUDIT_PAGE_SIZE });
      setAuditRows(res.rows);
      setAuditTotal(res.totalCount);
    } catch (err) {
      const info = err as AppErrorInfo;
      if (info.isPermissionDenied) void refreshPermissions();
      setAuditError(info.message ?? 'Gagal memuat log audit akses.');
    } finally {
      setAuditLoading(false);
    }
  }, [auditPage, refreshPermissions]);

  useEffect(() => {
    void loadUsers();
    void loadMatrix();
  }, [loadUsers, loadMatrix]);

  useEffect(() => {
    void loadAudit();
  }, [loadAudit]);

  // Perubahan matriks yang belum disimpan
  const matrixChanges = useMemo(() => {
    if (!matrix) return [];
    const roles: EditableRole[] = ['petugas', 'auditor'];
    return roles
      .map((role) => {
        const before = [...(matrix.mappings[role] ?? [])].sort();
        const after = [...(draftMatrix[role] ?? [])].sort();
        const diff = diffPermissions(before, after);
        const totalChanged = diff.added.length + diff.removed.length;
        return { role, before, after, diff, totalChanged };
      })
      .filter((entry) => entry.totalChanged > 0);
  }, [matrix, draftMatrix]);

  const dependencyErrors = useMemo(() => {
    const errs: Array<{ role: EditableRole; messages: string[] }> = [];
    (['petugas', 'auditor'] as EditableRole[]).forEach((role) => {
      const msgs = validatePermissionDependencies(role, draftMatrix[role] ?? []);
      if (msgs.length > 0) errs.push({ role, messages: msgs });
    });
    return errs;
  }, [draftMatrix]);

  const toggleMatrixPermission = (role: EditableRole, permKey: PermissionKey) => {
    if (permKey === 'access.manage') return;
    setMatrixSaveErr(null);
    setDraftMatrix((prev) => {
      const current = new Set(prev[role]);
      if (current.has(permKey)) current.delete(permKey);
      else current.add(permKey);
      return {
        ...prev,
        [role]: Array.from(current).sort() as PermissionKey[],
      };
    });
  };

  const resetMatrixDraft = () => {
    if (!matrix) return;
    setDraftMatrix({
      petugas: [...(matrix.mappings.petugas ?? [])].sort(),
      auditor: [...(matrix.mappings.auditor ?? [])].sort(),
    });
    setMatrixSaveErr(null);
  };

  const handleConfirmSaveMatrix = async () => {
    if (matrixChanges.length === 0 || dependencyErrors.length > 0) return;

    setSavingMatrix(true);
    setMatrixSaveErr(null);
    try {
      for (const change of matrixChanges) {
        await setRolePermissions({
          roleCode: change.role,
          expectedPermissions: change.before,
          newPermissions: change.after,
        });
      }
      setConfirmMatrixOpen(false);
      setNotice('Perubahan matriks izin berhasil disimpan dan dicatat ke log audit.');
      await Promise.all([loadMatrix(), loadAudit()]);
      setAuditPage(1);
    } catch (err) {
      const info = err as AppErrorInfo;
      if (info.isPermissionDenied) void refreshPermissions();
      setMatrixSaveErr(info.message ?? 'Gagal menyimpan perubahan matriks izin.');
    } finally {
      setSavingMatrix(false);
    }
  };

  const handleConfirmUserRole = async () => {
    if (!pendingRoleChange) return;
    setSavingUserRole(true);
    setUserRoleErr(null);
    try {
      await setUserRole({
        targetUserId: pendingRoleChange.user.id,
        expectedRole: pendingRoleChange.user.role_code,
        newRole: pendingRoleChange.newRole,
      });
      const changedSelf = pendingRoleChange.user.id === access?.user_id;
      setPendingRoleChange(null);
      setNotice(
        `Role ${pendingRoleChange.user.display_name} berhasil diubah menjadi ${ROLE_LABELS[pendingRoleChange.newRole]}.`,
      );
      if (changedSelf) {
        await refreshPermissions();
      } else {
        await Promise.all([loadUsers(), loadAudit()]);
        setAuditPage(1);
      }
    } catch (err) {
      const info = err as AppErrorInfo;
      if (info.isPermissionDenied) void refreshPermissions();
      setUserRoleErr(info.message ?? 'Gagal mengubah role pengguna.');
    } finally {
      setSavingUserRole(false);
    }
  };

  const adminCount = users.filter((u) => u.role_code === 'admin').length;

  return (
    <div>
      <header className="page-header">
        <div>
          <h1 className="page-title">Hak akses</h1>
          <p className="page-subtitle">
            Kelola penugasan role pengguna, matriks izin operasional, dan audit perubahan
          </p>
        </div>
      </header>

      {notice && (
        <div className="alert alert-success" role="status" style={{ marginBottom: 16 }}>
          <span>{notice}</span>
        </div>
      )}

      {/* Dua tab utama sesuai docs/RBAC.md */}
      <div className={styles.tabBar} role="tablist" aria-label="Pengelolaan hak akses">
        <button
          type="button"
          role="tab"
          id="tab-users"
          aria-selected={activeTab === 'users'}
          aria-controls="panel-users"
          className={`${styles.tabBtn} ${activeTab === 'users' ? styles.tabBtnActive : ''}`}
          onClick={() => setActiveTab('users')}
        >
          <Users size={16} aria-hidden="true" />
          <span>Pengguna</span>
        </button>

        <button
          type="button"
          role="tab"
          id="tab-matrix"
          aria-selected={activeTab === 'matrix'}
          aria-controls="panel-matrix"
          className={`${styles.tabBtn} ${activeTab === 'matrix' ? styles.tabBtnActive : ''}`}
          onClick={() => setActiveTab('matrix')}
        >
          <Shield size={16} aria-hidden="true" />
          <span>Izin role</span>
          {matrixChanges.length > 0 && (
            <span className="badge badge-menipis" style={{ marginLeft: 4 }}>
              Belum disimpan
            </span>
          )}
        </button>
      </div>

      {/* Panel Tab 1: Pengguna */}
      {activeTab === 'users' && (
        <section
          id="panel-users"
          role="tabpanel"
          aria-labelledby="tab-users"
          className="surface-panel"
          style={{ marginBottom: 24 }}
        >
          <div className={styles.panelHeader}>
            <div>
              <h2 className={styles.panelTitle}>Penugasan role pengguna</h2>
              <p className={styles.panelDesc}>
                Akun autentikasi dikelola pemilik proyek. Minimal satu akun harus tetap berstatus
                Administrator ({adminCount} Administrator aktif).
              </p>
            </div>
            <button type="button" className="btn btn-sm" onClick={() => void loadUsers()}>
              <RefreshCw size={14} aria-hidden="true" />
              Muat ulang
            </button>
          </div>

          {usersError && (
            <div style={{ padding: 16 }}>
              <ErrorPanel message={usersError} onRetry={() => void loadUsers()} />
            </div>
          )}

          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th scope="col">Pengguna</th>
                  <th scope="col" className="hide-mobile">
                    Role saat ini
                  </th>
                  <th scope="col">Tetapkan role</th>
                  <th scope="col" className="col-actions">
                    Aksi
                  </th>
                </tr>
              </thead>
              <tbody>
                {usersLoading ? (
                  <TableSkeletonRows
                    columns={4}
                    rows={3}
                    columnClasses={['', 'hide-mobile', '', 'col-actions']}
                  />
                ) : (
                  users.map((user) => {
                    const selectedRole = draftRoles[user.id] ?? user.role_code;
                    const isDirty = selectedRole !== user.role_code;
                    const isSelf = user.id === access?.user_id;

                    return (
                      <tr key={user.id}>
                        <td>
                          <div style={{ fontWeight: 600 }}>
                            {user.display_name}{' '}
                            {isSelf && (
                              <span className="badge badge-neutral" style={{ marginLeft: 6 }}>
                                Anda
                              </span>
                            )}
                          </div>
                          <span className="sku-sub">{user.email || user.id}</span>
                        </td>
                        <td className="hide-mobile">
                          <span className="badge badge-neutral">{ROLE_LABELS[user.role_code]}</span>
                        </td>
                        <td>
                          <label htmlFor={`role-select-${user.id}`} className="sr-only">
                            Role untuk {user.display_name}
                          </label>
                          <select
                            id={`role-select-${user.id}`}
                            className="select"
                            style={{ maxWidth: 210 }}
                            value={selectedRole}
                            onChange={(e) =>
                              setDraftRoles((prev) => ({
                                ...prev,
                                [user.id]: e.target.value as RoleCode,
                              }))
                            }
                          >
                            <option value="admin">Administrator</option>
                            <option value="petugas">Petugas Gudang</option>
                            <option value="auditor">Auditor</option>
                          </select>
                        </td>
                        <td className="col-actions">
                          <button
                            type="button"
                            className="btn btn-sm btn-primary"
                            disabled={!isDirty}
                            onClick={() => {
                              setUserRoleErr(null);
                              setPendingRoleChange({ user, newRole: selectedRole });
                            }}
                          >
                            Simpan role
                          </button>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* Panel Tab 2: Izin role */}
      {activeTab === 'matrix' && (
        <section
          id="panel-matrix"
          role="tabpanel"
          aria-labelledby="tab-matrix"
          className="surface-panel"
          style={{ marginBottom: 24 }}
        >
          <div className={styles.panelHeader}>
            <div>
              <h2 className={styles.panelTitle}>Matriks izin operasional</h2>
              <p className={styles.panelDesc}>
                Administrator memiliki seluruh izin secara permanen. Perubahan pada Petugas Gudang
                dan Auditor langsung berlaku pada permintaan berikutnya.
              </p>
            </div>
            <button type="button" className="btn btn-sm" onClick={() => void loadMatrix()}>
              <RefreshCw size={14} aria-hidden="true" />
              Muat ulang
            </button>
          </div>

          {matrixError && (
            <div style={{ padding: 16 }}>
              <ErrorPanel message={matrixError} onRetry={() => void loadMatrix()} />
            </div>
          )}

          {dependencyErrors.length > 0 && (
            <div style={{ padding: '14px 18px 0' }}>
              <div className="alert alert-error" role="alert">
                <AlertCircle size={18} style={{ flexShrink: 0, marginTop: 2 }} aria-hidden="true" />
                <div>
                  <strong>Pilihan izin melanggar aturan dependensi:</strong>
                  <ul style={{ margin: '6px 0 0', paddingLeft: 18 }}>
                    {dependencyErrors.flatMap((entry) =>
                      entry.messages.map((msg, idx) => (
                        <li key={`${entry.role}-${idx}`}>
                          <strong>{ROLE_LABELS[entry.role]}:</strong> {msg}
                        </li>
                      )),
                    )}
                  </ul>
                </div>
              </div>
            </div>
          )}

          {matrixChanges.length > 0 && (
            <div className={styles.unsavedBar} role="status">
              <div style={{ fontSize: 13 }}>
                <strong>Perubahan belum disimpan:</strong>{' '}
                {matrixChanges
                  .map(
                    (c) =>
                      `${ROLE_LABELS[c.role]} (${c.totalChanged} izin berubah: +${c.diff.added.length} / −${c.diff.removed.length})`,
                  )
                  .join(' · ')}
              </div>
              <div style={{ display: 'flex', gap: 8 }}>
                <button type="button" className="btn btn-sm" onClick={resetMatrixDraft}>
                  Batalkan
                </button>
                <button
                  type="button"
                  className="btn btn-sm btn-primary"
                  disabled={dependencyErrors.length > 0}
                  onClick={() => {
                    setMatrixSaveErr(null);
                    setConfirmMatrixOpen(true);
                  }}
                >
                  Simpan perubahan
                </button>
              </div>
            </div>
          )}

          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th scope="col">Fitur &amp; izin</th>
                  <th scope="col" className={styles.matrixCol}>
                    Administrator
                  </th>
                  <th scope="col" className={styles.matrixCol}>
                    Petugas Gudang
                  </th>
                  <th scope="col" className={styles.matrixCol}>
                    Auditor
                  </th>
                </tr>
              </thead>
              <tbody>
                {matrixLoading ? (
                  <TableSkeletonRows columns={4} rows={8} />
                ) : (
                  PERMISSION_GROUPS.map((group) => (
                    <Fragment key={group.name}>
                      <tr className={styles.groupRow}>
                        <td colSpan={4}>{group.name}</td>
                      </tr>
                      {group.items.map((perm) => {
                        const isLocked = Boolean(perm.locked);
                        const petugasChecked = draftMatrix.petugas.includes(perm.key);
                        const auditorChecked = draftMatrix.auditor.includes(perm.key);

                        return (
                          <tr key={perm.key}>
                            <td>
                              <div style={{ fontWeight: 500 }}>{perm.label}</div>
                              <span className="sku-sub">{perm.key}</span>
                            </td>
                            <td className={styles.matrixCell}>
                              <span
                                className={styles.lockedCheck}
                                title="Administrator selalu memiliki seluruh izin"
                                aria-label={`Administrator memiliki izin ${perm.label} (terkunci)`}
                              >
                                <Check size={15} aria-hidden="true" />
                              </span>
                            </td>
                            <td className={styles.matrixCell}>
                              {isLocked ? (
                                <span
                                  className={styles.lockedDash}
                                  title="Izin ini tidak dapat didelegasikan ke Petugas"
                                >
                                  <Lock size={14} aria-hidden="true" />
                                </span>
                              ) : (
                                <label className={styles.checkLabel}>
                                  <input
                                    type="checkbox"
                                    className={styles.checkbox}
                                    checked={petugasChecked}
                                    onChange={() => toggleMatrixPermission('petugas', perm.key)}
                                    aria-label={`Petugas Gudang: ${perm.label}`}
                                  />
                                </label>
                              )}
                            </td>
                            <td className={styles.matrixCell}>
                              {isLocked ? (
                                <span
                                  className={styles.lockedDash}
                                  title="Izin ini tidak dapat didelegasikan ke Auditor"
                                >
                                  <Lock size={14} aria-hidden="true" />
                                </span>
                              ) : (
                                <label className={styles.checkLabel}>
                                  <input
                                    type="checkbox"
                                    className={styles.checkbox}
                                    checked={auditorChecked}
                                    onChange={() => toggleMatrixPermission('auditor', perm.key)}
                                    aria-label={`Auditor: ${perm.label}`}
                                  />
                                </label>
                              )}
                            </td>
                          </tr>
                        );
                      })}
                    </Fragment>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* Log audit perubahan akses */}
      <section className="surface-panel" aria-label="Log audit perubahan akses">
        <div className={styles.panelHeader}>
          <div>
            <h2 className={styles.panelTitle}>Log audit perubahan akses</h2>
            <p className={styles.panelDesc}>
              Rekaman permanen setiap perubahan penugasan role dan matriks izin (hanya-baca)
            </p>
          </div>
          <button type="button" className="btn btn-sm" onClick={() => void loadAudit()}>
            <RefreshCw size={14} aria-hidden="true" />
            Segarkan log
          </button>
        </div>

        {auditError && (
          <div style={{ padding: 16 }}>
            <ErrorPanel message={auditError} onRetry={() => void loadAudit()} />
          </div>
        )}

        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th scope="col">Waktu (WIB)</th>
                <th scope="col">Pelaku</th>
                <th scope="col">Aksi &amp; Target</th>
                <th scope="col">Sebelum</th>
                <th scope="col">Sesudah</th>
              </tr>
            </thead>
            <tbody>
              {auditLoading ? (
                <TableSkeletonRows columns={5} rows={4} />
              ) : auditRows.length === 0 ? (
                <tr>
                  <td colSpan={5} style={{ padding: '28px 18px', textAlign: 'center', color: 'var(--text-muted)' }}>
                    Belum ada perubahan hak akses yang tercatat.
                  </td>
                </tr>
              ) : (
                auditRows.map((row) => {
                  const targetDisplay =
                    row.action === 'SET_USER_ROLE'
                      ? String(row.after_value.display_name ?? row.target)
                      : ROLE_LABELS[row.target as RoleCode] ?? row.target;

                  return (
                    <tr key={row.id}>
                      <td style={{ whiteSpace: 'nowrap', fontSize: 13 }}>
                        {formatDateTimeWib(row.created_at)}
                      </td>
                      <td style={{ fontWeight: 500, fontSize: 13 }}>{row.actor_name}</td>
                      <td>
                        <div style={{ fontWeight: 600, fontSize: 13 }}>
                          {row.action === 'SET_USER_ROLE' ? 'Penugasan role' : 'Perubahan izin role'}
                        </div>
                        <span className="sku-sub">{targetDisplay}</span>
                      </td>
                      <td style={{ fontSize: 12, color: 'var(--text-secondary)', maxWidth: 260, wordBreak: 'break-word' }}>
                        {formatAuditValue(row.action, row.before_value)}
                      </td>
                      <td style={{ fontSize: 12, color: 'var(--text-primary)', maxWidth: 260, wordBreak: 'break-word' }}>
                        {formatAuditValue(row.action, row.after_value)}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        <PaginationBar
          page={auditPage}
          pageSize={AUDIT_PAGE_SIZE}
          totalCount={auditTotal}
          noun="entri audit"
          onPageChange={setAuditPage}
        />
      </section>

      {/* Dialog konfirmasi penugasan role */}
      <Modal
        open={Boolean(pendingRoleChange)}
        title="Konfirmasi perubahan role pengguna"
        onClose={() => setPendingRoleChange(null)}
        closeDisabled={savingUserRole}
        maxWidth={480}
      >
        {pendingRoleChange && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            <p style={{ margin: 0, fontSize: 14 }}>
              Anda akan mengubah role <strong>{pendingRoleChange.user.display_name}</strong> dari{' '}
              <strong>{ROLE_LABELS[pendingRoleChange.user.role_code]}</strong> menjadi{' '}
              <strong>{ROLE_LABELS[pendingRoleChange.newRole]}</strong>.
            </p>

            {pendingRoleChange.user.id === access?.user_id && pendingRoleChange.newRole !== 'admin' && (
              <div className="alert alert-warning" role="note">
                <span>
                  Perhatian: Anda sedang menurunkan role akun Anda sendiri. Anda akan kehilangan
                  akses ke halaman Hak akses setelah perubahan disimpan.
                </span>
              </div>
            )}

            {userRoleErr && (
              <div className="alert alert-error" role="alert">
                <span>{userRoleErr}</span>
              </div>
            )}

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
              <button
                type="button"
                className="btn"
                onClick={() => setPendingRoleChange(null)}
                disabled={savingUserRole}
              >
                Batal
              </button>
              <button
                type="button"
                className="btn btn-primary"
                onClick={handleConfirmUserRole}
                disabled={savingUserRole}
              >
                {savingUserRole ? 'Menyimpan…' : 'Konfirmasi & simpan'}
              </button>
            </div>
          </div>
        )}
      </Modal>

      {/* Dialog konfirmasi perubahan matriks izin */}
      <Modal
        open={confirmMatrixOpen}
        title="Konfirmasi perubahan matriks izin"
        description="Perubahan akan langsung berlaku pada permintaan berikutnya dan dicatat di log audit."
        onClose={() => setConfirmMatrixOpen(false)}
        closeDisabled={savingMatrix}
        maxWidth={540}
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          {matrixChanges.map((change) => (
            <div
              key={change.role}
              style={{
                padding: 12,
                border: '1px solid var(--border-default)',
                borderRadius: 'var(--radius-md)',
                background: 'var(--bg-subtle)',
                fontSize: 13,
              }}
            >
              <div style={{ fontWeight: 700, marginBottom: 6 }}>
                {ROLE_LABELS[change.role]} ({change.totalChanged} izin berubah)
              </div>
              {change.diff.added.length > 0 && (
                <div style={{ color: 'var(--success-text)', marginBottom: 4 }}>
                  <strong>Ditambahkan:</strong>{' '}
                  {change.diff.added.map((k) => `${PERMISSION_LABEL_MAP[k]} (${k})`).join(', ')}
                </div>
              )}
              {change.diff.removed.length > 0 && (
                <div style={{ color: 'var(--danger-text)' }}>
                  <strong>Dicabut:</strong>{' '}
                  {change.diff.removed.map((k) => `${PERMISSION_LABEL_MAP[k]} (${k})`).join(', ')}
                </div>
              )}
            </div>
          ))}

          {matrixSaveErr && (
            <div className="alert alert-error" role="alert">
              <span>{matrixSaveErr}</span>
            </div>
          )}

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
            <button
              type="button"
              className="btn"
              onClick={() => setConfirmMatrixOpen(false)}
              disabled={savingMatrix}
            >
              Batal
            </button>
            <button
              type="button"
              className="btn btn-primary"
              onClick={handleConfirmSaveMatrix}
              disabled={savingMatrix}
            >
              {savingMatrix ? 'Menyimpan…' : 'Simpan perubahan'}
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
