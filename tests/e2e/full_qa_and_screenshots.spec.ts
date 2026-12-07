import { expect, test } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';

for (const envFile of ['.env.local', '.env.test.local']) {
  const fullPath = path.resolve(process.cwd(), envFile);
  if (fs.existsSync(fullPath)) {
    process.loadEnvFile(fullPath);
  }
}

const adminEmail = process.env.TEST_ADMIN_EMAIL;
const adminPassword = process.env.TEST_ADMIN_PASSWORD;
const petugasEmail = process.env.TEST_PETUGAS_EMAIL;
const petugasPassword = process.env.TEST_PETUGAS_PASSWORD;
const auditorEmail = process.env.TEST_AUDITOR_EMAIL;
const auditorPassword = process.env.TEST_AUDITOR_PASSWORD;

const hasCreds = Boolean(
  adminEmail && adminPassword && petugasEmail && petugasPassword && auditorEmail && auditorPassword,
);

const shotDir = path.resolve(process.cwd(), 'laporan', 'screenshots');

test.describe('Pengujian QA Lengkap & Pengambilan Bukti S01–S10', () => {
  test.skip(!hasCreds, 'Isi kredensial di .env.test.local terlebih dahulu');

  test('Skenario lengkap S01–S10 (desktop 1440px & ponsel 390px)', async ({ browser }, testInfo) => {
    test.skip(testInfo.project.name !== 'desktop', 'Berjalan satu kali dan mencakup viewport desktop + ponsel');
    test.setTimeout(180000);
    fs.mkdirSync(shotDir, { recursive: true });

    const deskCtx = await browser.newContext({
      viewport: { width: 1440, height: 900 },
      locale: 'id-ID',
      timezoneId: 'Asia/Jakarta',
    });
    const page = await deskCtx.newPage();

    // S01: Halaman Login
    await page.goto('/login');
    await expect(page.getByRole('heading', { name: 'Masuk ke akun Anda' })).toBeVisible();
    await page.screenshot({ path: path.join(shotDir, 'S01_login.png'), fullPage: false });

    // Login Admin
    await page.getByLabel(/Email/i).fill(adminEmail!);
    await page.getByLabel(/Kata sandi/i).fill(adminPassword!);
    await page.getByRole('button', { name: 'Masuk' }).click();
    await expect(page.getByRole('heading', { name: 'Ringkasan' })).toBeVisible({ timeout: 15000 });

    const waitTableLoaded = async () => {
      await expect(page.locator('.skeleton-bar')).toHaveCount(0, { timeout: 15000 });
    };

    // Pastikan kategori demo ada (Jaringan & Alat Tulis) + S04 Kategori edit
    await page.goto('/kategori');
    await expect(page.getByRole('heading', { name: 'Kategori' })).toBeVisible();
    await waitTableLoaded();
    const ensureCategory = async (name: string, desc: string) => {
      const link = page.getByRole('link', { name, exact: true });
      if ((await link.count()) === 0) {
        await page.getByRole('button', { name: 'Tambah kategori' }).click();
        const dlg = page.getByRole('dialog');
        await dlg.getByLabel(/Nama kategori/i).fill(name);
        await dlg.getByLabel(/Deskripsi/i).fill(desc);
        await dlg.getByRole('button', { name: 'Simpan kategori' }).click();
        await expect(page.getByRole('dialog')).toHaveCount(0, { timeout: 10000 });
        await expect(page.getByRole('link', { name, exact: true })).toBeVisible({ timeout: 10000 });
      }
    };
    await ensureCategory('Jaringan', 'Kabel UTP, konektor RJ45, dan perlengkapan jaringan lab');
    await ensureCategory('Alat Tulis', 'Kertas, pulpen, spidol, dan kebutuhan ATK kampus');

    // S04: Detail kategori + ubah deskripsi
    await page.getByRole('link', { name: 'Jaringan', exact: true }).click();
    await expect(page.getByRole('heading', { name: 'Jaringan' })).toBeVisible();
    await page.getByRole('button', { name: 'Ubah' }).click();
    await page.getByRole('dialog').getByLabel(/Deskripsi/i).fill('Kabel UTP Cat6, konektor RJ45, label kabel, dan perangkat jaringan kampus');
    await page.getByRole('dialog').getByRole('button', { name: 'Simpan perubahan' }).click();
    await expect(page.getByText('Perubahan kategori berhasil disimpan.')).toBeVisible({ timeout: 10000 });
    await page.screenshot({ path: path.join(shotDir, 'S04_kategori_edit.png'), fullPage: false });

    // Pemasok demo + S05 Pemasok edit
    await page.goto('/pemasok');
    await expect(page.getByRole('heading', { name: 'Pemasok' })).toBeVisible();
    await waitTableLoaded();
    if ((await page.getByRole('link', { name: 'CV Sinar Kabel', exact: true }).count()) === 0) {
      await page.getByRole('button', { name: 'Tambah pemasok' }).click();
      const dlg = page.getByRole('dialog');
      await dlg.getByLabel(/Kode pemasok/i).fill('SUP-SINAR');
      await dlg.getByLabel(/Nama pemasok/i).fill('CV Sinar Kabel');
      await dlg.getByLabel(/Email/i).fill('order@sinarkabel.test');
      await dlg.getByLabel(/Telepon/i).fill('021-5550192');
      await dlg.getByRole('button', { name: 'Simpan pemasok' }).click();
      await expect(page.getByRole('dialog')).toHaveCount(0, { timeout: 10000 });
      await expect(page.getByRole('link', { name: 'CV Sinar Kabel', exact: true })).toBeVisible({ timeout: 10000 });
    }
    await page.getByRole('link', { name: 'CV Sinar Kabel', exact: true }).click();
    await expect(page.getByRole('heading', { name: 'CV Sinar Kabel' })).toBeVisible();
    await page.getByRole('button', { name: 'Ubah' }).click();
    await page.getByRole('dialog').getByLabel(/Telepon/i).fill('021-5550199');
    await page.getByRole('dialog').getByRole('button', { name: 'Simpan perubahan' }).click();
    await expect(page.getByText('Perubahan pemasok berhasil disimpan.')).toBeVisible({ timeout: 10000 });
    await page.screenshot({ path: path.join(shotDir, 'S05_pemasok_edit.png'), fullPage: false });

    // Barang demo sesuai docs/TEKNIS.md & desain/Barang.html
    await page.goto('/barang');
    await expect(page.getByRole('heading', { name: 'Barang' })).toBeVisible();
    await waitTableLoaded();
    const ensureItem = async (sku: string, name: string, category: string, unit: string, min: string) => {
      if ((await page.getByText(sku, { exact: true }).count()) === 0) {
        await page.getByRole('button', { name: 'Tambah barang' }).click();
        const dlg = page.getByRole('dialog');
        await dlg.getByLabel(/^SKU/i).fill(sku);
        await dlg.getByLabel(/Nama barang/i).fill(name);
        await dlg.getByLabel(/Kategori/i).selectOption({ label: category });
        await dlg.getByLabel(/Satuan/i).fill(unit);
        await dlg.getByLabel(/Stok minimum/i).fill(min);
        await dlg.getByRole('button', { name: 'Simpan barang' }).click();
        await expect(page.getByRole('dialog')).toHaveCount(0, { timeout: 10000 });
        await expect(page.getByText(sku, { exact: true })).toBeVisible({ timeout: 10000 });
      }
    };
    await ensureItem('NET-UTP-01', 'Kabel UTP Cat6', 'Jaringan', 'rol', '3');
    await ensureItem('ATK-A4-01', 'Kertas A4 80 gsm', 'Alat Tulis', 'rim', '2');
    await ensureItem('NET-RJ-02', 'Konektor RJ45', 'Jaringan', 'pak', '4');
    await ensureItem('ATK-SP-03', 'Spidol papan tulis', 'Alat Tulis', 'kotak', '2');

    // S08a: Matriks izin sebelum perubahan
    await page.goto('/akses');
    await expect(page.getByRole('heading', { name: 'Hak akses' })).toBeVisible();
    await page.getByRole('tab', { name: /Izin role/i }).click();
    await expect(page.getByRole('heading', { name: 'Matriks izin operasional' })).toBeVisible();
    await waitTableLoaded();
    await page.screenshot({ path: path.join(shotDir, 'S08a_matriks_sebelum.png'), fullPage: true });

    // S08b: Beri Auditor izin Tambah pemasok (suppliers.create), simpan, lalu cabut kembali
    const auditorSupCreate = page.getByLabel('Auditor: Tambah pemasok');
    const wasChecked = await auditorSupCreate.isChecked();
    if (!wasChecked) {
      await auditorSupCreate.check();
      await page.getByRole('button', { name: 'Simpan perubahan' }).click();
      await page.getByRole('dialog').getByRole('button', { name: 'Simpan perubahan' }).click();
      await expect(page.getByRole('dialog')).toHaveCount(0, { timeout: 10000 });
      await waitTableLoaded();
      await expect(page.getByLabel('Auditor: Tambah pemasok')).toBeChecked();
      await page.screenshot({ path: path.join(shotDir, 'S08b_matriks_sesudah.png'), fullPage: true });

      // Kembalikan konfigurasi awal Auditor
      await page.getByLabel('Auditor: Tambah pemasok').uncheck();
      await page.getByRole('button', { name: 'Simpan perubahan' }).click();
      await page.getByRole('dialog').getByRole('button', { name: 'Simpan perubahan' }).click();
      await expect(page.getByRole('dialog')).toHaveCount(0, { timeout: 10000 });
      await waitTableLoaded();
      await expect(page.getByLabel('Auditor: Tambah pemasok')).not.toBeChecked();
    }

    // S08c: Log audit perubahan akses
    await page.getByRole('heading', { name: 'Log audit perubahan akses' }).scrollIntoViewIfNeeded();
    await waitTableLoaded();
    await page.screenshot({ path: path.join(shotDir, 'S08c_log_audit.png'), fullPage: false });

    // Logout Admin -> Login Petugas untuk mutasi stok (S06, S07, S02, S03)
    await page.getByRole('button', { name: 'Keluar' }).click();
    await expect(page).toHaveURL(/\/login$/);

    await page.getByLabel(/Email/i).fill(petugasEmail!);
    await page.getByLabel(/Kata sandi/i).fill(petugasPassword!);
    await page.getByRole('button', { name: 'Masuk' }).click();
    await expect(page.getByRole('heading', { name: 'Ringkasan' })).toBeVisible({ timeout: 15000 });

    // Buka detail NET-UTP-01
    await page.goto('/barang');
    await waitTableLoaded();
    await page.getByRole('link', { name: 'Kabel UTP Cat6' }).click();
    await expect(page.getByRole('heading', { name: 'Kabel UTP Cat6' })).toBeVisible();
    await waitTableLoaded();

    const hasTer001 = (await page.getByText('TER-001', { exact: true }).count()) > 0;
    if (!hasTer001) {
      // S07: Form mutasi Masuk 12 + pratinjau saldo
      await page.getByRole('button', { name: 'Catat mutasi' }).first().click();
      const dlgIn = page.getByRole('dialog');
      await dlgIn.getByLabel(/Jumlah/i).fill('12');
      await dlgIn.getByLabel(/Nomor referensi/i).fill('TER-001');
      await dlgIn.getByLabel(/Pemasok/i).selectOption({ index: 1 });
      await dlgIn.getByLabel(/Catatan/i).fill('Penerimaan awal kabel jaringan lab');
      await page.screenshot({ path: path.join(shotDir, 'S07_form_mutasi.png'), fullPage: false });
      await dlgIn.getByRole('button', { name: 'Simpan mutasi' }).click();
      await expect(page.getByRole('dialog')).toHaveCount(0, { timeout: 10000 });
      await expect(page.getByText('TER-001', { exact: true })).toBeVisible({ timeout: 10000 });

      // Catat Keluar 10 (PK-001) -> saldo menjadi 2 (Menipis)
      await page.getByRole('button', { name: 'Catat mutasi' }).first().click();
      const dlgOut = page.getByRole('dialog');
      await dlgOut.getByRole('radio', { name: /Keluar/i }).click();
      await dlgOut.getByLabel(/Jumlah/i).fill('10');
      await dlgOut.getByLabel(/Nomor referensi/i).fill('PK-001');
      await dlgOut.getByLabel(/Catatan/i).fill('Instalasi ruang lab jaringan');
      await dlgOut.getByRole('button', { name: 'Simpan mutasi' }).click();
      await expect(page.getByRole('dialog')).toHaveCount(0, { timeout: 10000 });
      await expect(page.getByText('PK-001', { exact: true })).toBeVisible({ timeout: 10000 });
    } else {
      await page.getByRole('button', { name: 'Catat mutasi' }).first().click();
      const dlg = page.getByRole('dialog');
      await dlg.getByLabel(/Jumlah/i).fill('5');
      await dlg.getByLabel(/Nomor referensi/i).fill('TER-PREVIEW');
      await page.screenshot({ path: path.join(shotDir, 'S07_form_mutasi.png'), fullPage: false });
      await page.keyboard.press('Escape');
    }

    // Isi stok ATK-A4-01 agar ada contoh status Tersedia
    await page.goto('/barang');
    await waitTableLoaded();
    await page.getByRole('link', { name: 'Kertas A4 80 gsm' }).click();
    await expect(page.getByRole('heading', { name: 'Kertas A4 80 gsm' })).toBeVisible();
    await waitTableLoaded();
    if ((await page.getByText('TER-ATK-01', { exact: true }).count()) === 0) {
      await page.getByRole('button', { name: 'Catat mutasi' }).first().click();
      const dlg = page.getByRole('dialog');
      await dlg.getByLabel(/Jumlah/i).fill('15');
      await dlg.getByLabel(/Nomor referensi/i).fill('TER-ATK-01');
      await dlg.getByRole('button', { name: 'Simpan mutasi' }).click();
      await expect(page.getByRole('dialog')).toHaveCount(0, { timeout: 10000 });
      await expect(page.getByText('TER-ATK-01', { exact: true })).toBeVisible({ timeout: 10000 });
    }

    // S06: Detail barang NET-UTP-01 dengan saldo 2 rol (Menipis) dan dua transaksi
    await page.goto('/barang');
    await page.getByRole('link', { name: 'Kabel UTP Cat6' }).click();
    await expect(page.getByText('TER-001', { exact: true })).toBeVisible();
    await page.screenshot({ path: path.join(shotDir, 'S06_detail_barang.png'), fullPage: false });

    // S02: Ringkasan setelah mutasi
    await page.goto('/');
    await expect(page.getByRole('heading', { name: 'Ringkasan' })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Barang perlu diisi' })).toBeVisible();
    await waitTableLoaded();
    await page.screenshot({ path: path.join(shotDir, 'S02_ringkasan.png'), fullPage: true });

    // S03: Barang desktop dengan pencarian SKU NET-UTP-01
    await page.goto('/barang');
    await expect(page.getByRole('heading', { name: 'Barang' })).toBeVisible();
    await page.getByPlaceholder('Cari nama atau SKU…').fill('NET-UTP-01');
    await expect(page.getByText('Menampilkan 1–1 dari 1 barang')).toBeVisible({ timeout: 10000 });
    await page.screenshot({ path: path.join(shotDir, 'S03_barang_desktop.png'), fullPage: false });

    // Logout Petugas -> Login Auditor untuk S10 (Akses dibatasi) & S09 (Ponsel 390px)
    await page.getByRole('button', { name: 'Keluar' }).click();
    await expect(page).toHaveURL(/\/login$/);

    await page.getByLabel(/Email/i).fill(auditorEmail!);
    await page.getByLabel(/Kata sandi/i).fill(auditorPassword!);
    await page.getByRole('button', { name: 'Masuk' }).click();
    await expect(page.getByRole('heading', { name: 'Ringkasan' })).toBeVisible({ timeout: 15000 });

    // S10: Auditor mengakses /akses secara langsung -> Akses dibatasi
    await page.goto('/akses');
    await expect(page.getByRole('heading', { name: 'Akses dibatasi' })).toBeVisible();
    await page.screenshot({ path: path.join(shotDir, 'S10_akses_dibatasi.png'), fullPage: false });

    // S09: Ponsel 390px pada halaman Barang
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/barang');
    await expect(page.getByRole('heading', { name: 'Barang' })).toBeVisible();
    await expect(page.getByText('Kabel UTP Cat6')).toBeVisible();
    const mobileOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > document.documentElement.clientWidth,
    );
    expect(mobileOverflow).toBe(false);
    await page.screenshot({ path: path.join(shotDir, 'S09_barang_ponsel.png'), fullPage: false });

    await deskCtx.close();
  });
});
