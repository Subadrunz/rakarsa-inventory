import { describe, expect, it } from 'vitest';
import { diffPermissions, validatePermissionDependencies } from '../../src/lib/rbac';
import type { PermissionKey } from '../../src/lib/database.types';

describe('validatePermissionDependencies', () => {
  it('menerima konfigurasi awal Petugas dan Auditor dari RBAC.md', () => {
    const petugasDefault: PermissionKey[] = [
      'items.read',
      'items.create',
      'items.update',
      'categories.read',
      'suppliers.read',
      'movements.read',
      'movements.post',
    ];
    const auditorDefault: PermissionKey[] = [
      'items.read',
      'categories.read',
      'suppliers.read',
      'movements.read',
    ];

    expect(validatePermissionDependencies('petugas', petugasDefault)).toEqual([]);
    expect(validatePermissionDependencies('auditor', auditorDefault)).toEqual([]);
  });

  it('menolak delegasi access.manage ke role non-admin', () => {
    const errs = validatePermissionDependencies('petugas', ['items.read', 'access.manage']);
    expect(errs.some((m) => m.includes('access.manage'))).toBe(true);
  });

  it('menolak C/U/D master tanpa izin read yang sesuai', () => {
    expect(validatePermissionDependencies('auditor', ['categories.create'])).toHaveLength(1);
    expect(validatePermissionDependencies('auditor', ['suppliers.delete'])).toHaveLength(1);
    expect(
      validatePermissionDependencies('auditor', ['items.update', 'categories.read']),
    ).toHaveLength(1);
  });

  it('mewajibkan categories.read untuk items.create dan items.update', () => {
    const errs = validatePermissionDependencies('petugas', ['items.read', 'items.create']);
    expect(errs.some((m) => m.includes('categories.read'))).toBe(true);
  });

  it('mewajibkan items.read untuk movements.read dan paket lengkap untuk movements.post', () => {
    const errRead = validatePermissionDependencies('auditor', ['movements.read']);
    expect(errRead.some((m) => m.includes('items.read'))).toBe(true);

    const errPost = validatePermissionDependencies('petugas', [
      'items.read',
      'movements.read',
      'movements.post',
    ]);
    expect(errPost.some((m) => m.includes('suppliers.read'))).toBe(true);
  });

  it('menghitung selisih izin ditambah dan dicabut secara akurat', () => {
    const diff = diffPermissions(
      ['items.read', 'suppliers.read'],
      ['items.read', 'suppliers.read', 'suppliers.create'],
    );
    expect(diff).toEqual({
      added: ['suppliers.create'],
      removed: [],
    });
  });
});
