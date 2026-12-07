import { expect, test } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';

for (const envFile of ['.env.local', '.env.test.local']) {
  const fullPath = path.resolve(process.cwd(), envFile);
  if (fs.existsSync(fullPath)) {
    process.loadEnvFile(fullPath);
  }
}

const prodUrl = process.env.PROD_URL || 'https://rakarsa-inventory.pages.dev';
const adminEmail = process.env.TEST_ADMIN_EMAIL;
const adminPassword = process.env.TEST_ADMIN_PASSWORD;
const petugasEmail = process.env.TEST_PETUGAS_EMAIL;
const petugasPassword = process.env.TEST_PETUGAS_PASSWORD;
const auditorEmail = process.env.TEST_AUDITOR_EMAIL;
const auditorPassword = process.env.TEST_AUDITOR_PASSWORD;

const hasCreds = Boolean(
  adminEmail && adminPassword && petugasEmail && petugasPassword && auditorEmail && auditorPassword,
);

test.describe('Q12 — Verifikasi Produksi HTTPS (Browser Privat)', () => {
  test.skip(!hasCreds, 'Memerlukan kredensial uji di .env.test.local');

  test('Login 3 role bergantian, refresh langsung rute detail /barang/:id, dan logout pada HTTPS produksi', async ({ browser }, testInfo) => {
    test.skip(testInfo.project.name !== 'desktop', 'Dijalankan satu kali pada konteks privat');
    test.setTimeout(120000);

    const ctx = await browser.newContext({
      viewport: { width: 1440, height: 900 },
      locale: 'id-ID',
      timezoneId: 'Asia/Jakarta',
    });
    const page = await ctx.newPage();

    // 1. Buka URL produksi HTTPS tanpa sesi -> arahkan ke /login
    await page.goto(prodUrl);
    await expect(page).toHaveURL(/https:\/\/rakarsa-inventory\.pages\.dev\/login$/);
    await expect(page.getByRole('heading', { name: 'Masuk ke akun Anda' })).toBeVisible();

    // Perbarui S01 dengan tangkapan layar aktual dari URL produksi HTTPS
    const shotDir = path.resolve(process.cwd(), 'laporan', 'screenshots');
    fs.mkdirSync(shotDir, { recursive: true });
    await page.screenshot({ path: path.join(shotDir, 'S01_login.png'), fullPage: false });

    // 2. Login Admin -> cek Ringkasan & Hak Akses -> Logout
    await page.getByLabel(/Email/i).fill(adminEmail!);
    await page.getByLabel(/Kata sandi/i).fill(adminPassword!);
    await page.getByRole('button', { name: 'Masuk' }).click();
    await expect(page.getByRole('heading', { name: 'Ringkasan' })).toBeVisible({ timeout: 20000 });
    await page.goto(`${prodUrl}/akses`);
    await expect(page.getByRole('heading', { name: 'Hak akses' })).toBeVisible();
    await page.getByRole('button', { name: 'Keluar' }).click();
    await expect(page).toHaveURL(/\/login$/);

    // 3. Login Petugas -> buka detail /barang/:id -> refresh langsung URL detail (cek SPA fallback tanpa 404) -> Logout
    await page.getByLabel(/Email/i).fill(petugasEmail!);
    await page.getByLabel(/Kata sandi/i).fill(petugasPassword!);
    await page.getByRole('button', { name: 'Masuk' }).click();
    await expect(page.getByRole('heading', { name: 'Ringkasan' })).toBeVisible({ timeout: 20000 });

    await page.goto(`${prodUrl}/barang`);
    await expect(page.locator('.skeleton-bar')).toHaveCount(0, { timeout: 15000 });
    await page.getByRole('link', { name: 'Kabel UTP Cat6' }).click();
    await expect(page.getByRole('heading', { name: 'Kabel UTP Cat6' })).toBeVisible();
    const detailUrl = page.url();
    expect(detailUrl).toMatch(/\/barang\/[0-9a-f-]+$/);

    // Refresh langsung pada URL detail (wajib pulih tanpa 404 host)
    await page.reload();
    await expect(page.getByRole('heading', { name: 'Kabel UTP Cat6' })).toBeVisible({ timeout: 15000 });
    await expect(page.getByText('TER-001', { exact: true })).toBeVisible();

    await page.getByRole('button', { name: 'Keluar' }).click();
    await expect(page).toHaveURL(/\/login$/);

    // 4. Login Auditor -> cek Barang & penolakan /akses -> Logout
    await page.getByLabel(/Email/i).fill(auditorEmail!);
    await page.getByLabel(/Kata sandi/i).fill(auditorPassword!);
    await page.getByRole('button', { name: 'Masuk' }).click();
    await expect(page.getByRole('heading', { name: 'Ringkasan' })).toBeVisible({ timeout: 20000 });

    await page.goto(`${prodUrl}/akses`);
    await expect(page.getByRole('heading', { name: 'Akses dibatasi' })).toBeVisible();

    await page.getByRole('button', { name: 'Keluar' }).click();
    await expect(page).toHaveURL(/\/login$/);

    // Tekan Back setelah logout tidak boleh menampilkan data privat
    await page.goBack();
    await expect(page).toHaveURL(/\/login$/);

    await ctx.close();
  });
});
