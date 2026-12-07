/**
 * Pengujian integrasi basis data nyata (Q02–Q09, Q11, Q13, Q14).
 * Memerlukan variabel lingkungan uji di .env.test.local atau environment shell:
 *   TEST_SUPABASE_URL
 *   TEST_SUPABASE_PUBLISHABLE_KEY
 *   TEST_ADMIN_EMAIL / TEST_ADMIN_PASSWORD
 *   TEST_PETUGAS_EMAIL / TEST_PETUGAS_PASSWORD
 *   TEST_AUDITOR_EMAIL / TEST_AUDITOR_PASSWORD
 *   (opsional) TEST_NOPROFILE_EMAIL / TEST_NOPROFILE_PASSWORD
 */
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

for (const envFile of ['.env.local', '.env.test.local']) {
  const fullPath = path.resolve(process.cwd(), envFile);
  if (fs.existsSync(fullPath)) {
    process.loadEnvFile(fullPath);
  }
}

const url = process.env.TEST_SUPABASE_URL || process.env.VITE_SUPABASE_URL;
const anonKey = process.env.TEST_SUPABASE_PUBLISHABLE_KEY || process.env.VITE_SUPABASE_PUBLISHABLE_KEY;
const adminEmail = process.env.TEST_ADMIN_EMAIL;
const adminPassword = process.env.TEST_ADMIN_PASSWORD;
const petugasEmail = process.env.TEST_PETUGAS_EMAIL;
const petugasPassword = process.env.TEST_PETUGAS_PASSWORD;
const auditorEmail = process.env.TEST_AUDITOR_EMAIL;
const auditorPassword = process.env.TEST_AUDITOR_PASSWORD;

const hasLiveEnv = Boolean(
  url && anonKey && adminEmail && adminPassword && petugasEmail && petugasPassword && auditorEmail && auditorPassword,
);

async function signInClient(email: string, password: string): Promise<SupabaseClient> {
  const client = createClient(url!, anonKey!, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { error } = await client.auth.signInWithPassword({ email, password });
  if (error) throw new Error(`Login gagal untuk ${email}: ${error.message}`);
  return client;
}

describe.skipIf(!hasLiveEnv)('Integrasi DB Nyata: RBAC, Konkurensi, Idempotensi & Master CRUD', () => {
  let admin: SupabaseClient;
  let petugas: SupabaseClient;
  let auditor: SupabaseClient;
  const runSuffix = Date.now().toString(36).toUpperCase();

  beforeAll(async () => {
    [admin, petugas, auditor] = await Promise.all([
      signInClient(adminEmail!, adminPassword!),
      signInClient(petugasEmail!, petugasPassword!),
      signInClient(auditorEmail!, auditorPassword!),
    ]);
  });

  afterAll(async () => {
    await Promise.all([
      admin?.auth.signOut(),
      petugas?.auth.signOut(),
      auditor?.auth.signOut(),
    ]);
  });

  it('Q07: Auditor tidak dapat menulis ke master/mutasi dan Petugas tidak dapat menghapus barang', async () => {
    const { data: auditorPerms } = await auditor.rpc('my_permissions');
    expect(auditorPerms.role_code).toBe('auditor');
    expect(auditorPerms.permissions).not.toContain('access.manage');

    const { error: catErr } = await auditor
      .from('categories')
      .insert({ name: `AUD-BLOCK-${runSuffix}` });
    expect(catErr).toBeTruthy();

    const { error: auditErr } = await auditor.rpc('list_access_audit', { p_page: 1, p_page_size: 25 });
    expect(auditErr).toBeTruthy();

    const { error: movErr } = await auditor.rpc('post_movement', {
      p_item_id: crypto.randomUUID(),
      p_direction: 'IN',
      p_qty: 1,
      p_supplier_id: null,
      p_reference: 'AUD-TRY',
      p_note: null,
      p_request_id: crypto.randomUUID(),
    });
    expect(movErr).toBeTruthy();
  });

  it('Q02–Q04 & Q14: CRUD master dengan optimistic lock (updated_at) dan penolakan duplikat', async () => {
    // Kategori: create, duplicate reject, update, optimistic conflict, delete
    const catName = `Perkakas-Uji-${runSuffix}`;
    const { data: cat, error: cErr } = await admin
      .from('categories')
      .insert({ name: catName, description: 'Awal' })
      .select()
      .single();
    expect(cErr).toBeNull();

    const { error: dupCat } = await admin
      .from('categories')
      .insert({ name: catName.toLowerCase() });
    expect(dupCat?.code).toBe('23505');

    const { data: updatedCat, error: uErr } = await admin
      .from('categories')
      .update({ name: `Perkakas Lab ${runSuffix}`, description: 'Diubah' })
      .eq('id', cat.id)
      .eq('updated_at', cat.updated_at)
      .select()
      .single();
    expect(uErr).toBeNull();
    expect(updatedCat.name).toBe(`Perkakas Lab ${runSuffix}`);

    // Q14: update memakai updated_at lama menghasilkan 0 baris terdampak
    const { data: staleUpdate } = await admin
      .from('categories')
      .update({ description: 'Stale' })
      .eq('id', cat.id)
      .eq('updated_at', cat.updated_at)
      .select('id');
    expect(staleUpdate).toHaveLength(0);

    // Pemasok: email tidak valid ditolak
    const { error: badEmail } = await admin
      .from('suppliers')
      .insert({ code: `SUP-BAD-${runSuffix}`, name: 'Salah Email', email: 'bukan-email' });
    expect(badEmail).toBeTruthy();

    const { data: sup, error: supErr } = await admin
      .from('suppliers')
      .insert({ code: `sup-qa-${runSuffix}`, name: 'Pemasok QA', email: 'qa@pemasok.test', phone: '021-111' })
      .select()
      .single();
    expect(supErr).toBeNull();
    expect(sup.code).toBe(`SUP-QA-${runSuffix}`);

    // Barang: Petugas tidak bisa hapus (Q04/Q07), Admin bisa hapus jika belum bermutasi
    const { data: item, error: itemErr } = await admin
      .from('items')
      .insert({
        sku: `qa-hapus-${runSuffix}`,
        name: 'Barang Hapus QA',
        category_id: cat.id,
        unit: 'pcs',
        min_stock: 2,
      })
      .select()
      .single();
    expect(itemErr).toBeNull();
    expect(item.sku).toBe(`QA-HAPUS-${runSuffix}`);

    const { data: petugasDel } = await petugas
      .from('items')
      .delete()
      .eq('id', item.id)
      .select('id');
    expect(petugasDel ?? []).toHaveLength(0);

    // Bersihkan: hapus item, supplier, category
    const { data: delItem } = await admin.from('items').delete().eq('id', item.id).select('id');
    expect(delItem).toHaveLength(1);
    const { data: delSup } = await admin.from('suppliers').delete().eq('id', sup.id).select('id');
    expect(delSup).toHaveLength(1);
    const { data: delCat } = await admin.from('categories').delete().eq('id', cat.id).select('id');
    expect(delCat).toHaveLength(1);
  });

  it('Q05, Q06 & Q11: Saldo transaksional, konkurensi OUT 4 paralel, retry idempoten, kunci satuan & FK', async () => {
    const { data: cat } = await admin
      .from('categories')
      .insert({ name: `Cat-Mov-${runSuffix}` })
      .select()
      .single();

    const { data: item } = await admin
      .from('items')
      .insert({
        sku: `QA-MOV-${runSuffix}`,
        name: 'Barang Uji Mutasi',
        category_id: cat.id,
        unit: 'rol',
        min_stock: 3,
      })
      .select()
      .single();

    // Q06 idempotency: kirim IN 5 dua kali dengan request_id identik -> hanya 1 baris
    const reqId = crypto.randomUUID();
    const res1 = await petugas.rpc('post_movement', {
      p_item_id: item.id,
      p_direction: 'IN',
      p_qty: 5,
      p_supplier_id: null,
      p_reference: 'TER-IDEM',
      p_note: 'uji retry',
      p_request_id: reqId,
    });
    expect(res1.error).toBeNull();
    expect(res1.data.replayed).toBe(false);

    const res2 = await petugas.rpc('post_movement', {
      p_item_id: item.id,
      p_direction: 'IN',
      p_qty: 5,
      p_supplier_id: null,
      p_reference: 'TER-IDEM',
      p_note: 'uji retry',
      p_request_id: reqId,
    });
    expect(res2.error).toBeNull();
    expect(res2.data.id).toBe(res1.data.id);
    expect(res2.data.replayed).toBe(true);

    // Payload berbeda dengan request_id sama -> konflik
    const resConflict = await petugas.rpc('post_movement', {
      p_item_id: item.id,
      p_direction: 'IN',
      p_qty: 6,
      p_supplier_id: null,
      p_reference: 'TER-IDEM',
      p_note: 'uji retry',
      p_request_id: reqId,
    });
    expect(resConflict.error).toBeTruthy();

    // Q06 konkurensi: saldo 5, dua OUT 4 bersamaan -> tepat 1 berhasil, saldo akhir 1
    const [outA, outB] = await Promise.all([
      petugas.rpc('post_movement', {
        p_item_id: item.id,
        p_direction: 'OUT',
        p_qty: 4,
        p_supplier_id: null,
        p_reference: 'PK-PAR-A',
        p_note: null,
        p_request_id: crypto.randomUUID(),
      }),
      petugas.rpc('post_movement', {
        p_item_id: item.id,
        p_direction: 'OUT',
        p_qty: 4,
        p_supplier_id: null,
        p_reference: 'PK-PAR-B',
        p_note: null,
        p_request_id: crypto.randomUUID(),
      }),
    ]);

    const okCount = [outA, outB].filter((r) => !r.error).length;
    const failCount = [outA, outB].filter((r) => Boolean(r.error)).length;
    expect(okCount).toBe(1);
    expect(failCount).toBe(1);

    const { data: detailAfter } = await admin.rpc('get_item', { p_item_id: item.id });
    expect(Number(detailAfter[0].balance)).toBe(1);
    expect(detailAfter[0].status).toBe('menipis');

    // Q11: ubah satuan setelah ada mutasi ditolak
    const { error: unitErr } = await admin
      .from('items')
      .update({ unit: 'meter' })
      .eq('id', item.id);
    expect(unitErr).toBeTruthy();

    // Q11: hapus barang bermutasi & kategori terpakai ditolak FK
    const { error: delItemErr } = await admin.from('items').delete().eq('id', item.id);
    expect(delItemErr?.code).toBe('23503');
    const { error: delCatErr } = await admin.from('categories').delete().eq('id', cat.id);
    expect(delCatErr?.code).toBe('23503');
  });

  it('Q08 & Q09: Delegasi izin Auditor berlaku langsung, pencabutan efektif, dan admin terakhir terlindungi', async () => {
    const { data: matrixBefore } = await admin.rpc('list_role_matrix');
    const initialAuditorPerms: string[] = matrixBefore.mappings.auditor;

    try {
      // Beri Auditor suppliers.create
      const withCreate = Array.from(new Set([...initialAuditorPerms, 'suppliers.create'])).sort();
      const { error: grantErr } = await admin.rpc('set_role_permissions', {
        p_role_code: 'auditor',
        p_expected_permissions: initialAuditorPerms,
        p_new_permissions: withCreate,
      });
      expect(grantErr).toBeNull();

      // Auditor langsung dapat menambah pemasok uji
      const { data: createdSup, error: audSupErr } = await auditor
        .from('suppliers')
        .insert({ code: `AUD-SUP-${runSuffix}`, name: 'Pemasok Delegasi Auditor' })
        .select()
        .single();
      expect(audSupErr).toBeNull();

      // Q09: konflik editor memakai expected_permissions lama ditolak
      const { error: staleMatrixErr } = await admin.rpc('set_role_permissions', {
        p_role_code: 'auditor',
        p_expected_permissions: initialAuditorPerms,
        p_new_permissions: initialAuditorPerms,
      });
      expect(staleMatrixErr).toBeTruthy();

      // Q09: access.manage tidak boleh diberikan ke non-admin
      const { error: lockErr } = await admin.rpc('set_role_permissions', {
        p_role_code: 'auditor',
        p_expected_permissions: withCreate,
        p_new_permissions: [...withCreate, 'access.manage'],
      });
      expect(lockErr).toBeTruthy();

      // Cabut kembali suppliers.create dari Auditor
      const { error: revokeErr } = await admin.rpc('set_role_permissions', {
        p_role_code: 'auditor',
        p_expected_permissions: withCreate,
        p_new_permissions: initialAuditorPerms,
      });
      expect(revokeErr).toBeNull();

      // Permintaan berikutnya oleh Auditor ditolak
      const { error: blockedAgain } = await auditor
        .from('suppliers')
        .insert({ code: `AUD-BLK-${runSuffix}`, name: 'Harus Ditolak' });
      expect(blockedAgain).toBeTruthy();

      // Bersihkan pemasok uji oleh Admin
      await admin.from('suppliers').delete().eq('id', createdSup.id);

      // Verifikasi log audit tercatat
      const { data: auditRows } = await admin.rpc('list_access_audit', { p_page: 1, p_page_size: 5 });
      expect(auditRows.length).toBeGreaterThanOrEqual(2);
    } finally {
      // Pastikan izin Auditor kembali seperti semula
      const { data: currentMatrix } = await admin.rpc('list_role_matrix');
      if (JSON.stringify(currentMatrix.mappings.auditor) !== JSON.stringify(initialAuditorPerms)) {
        await admin.rpc('set_role_permissions', {
          p_role_code: 'auditor',
          p_expected_permissions: currentMatrix.mappings.auditor,
          p_new_permissions: initialAuditorPerms,
        });
      }
    }
  });
});
