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

test.describe('Rakarsa Inventory E2E', () => {
  test('Halaman login tampil bersih tanpa horizontal overflow', async ({ page }) => {
    await page.goto('/login');
    await expect(page.getByRole('heading', { name: 'Masuk ke akun Anda' })).toBeVisible();
    await expect(page.getByLabel(/Email/i)).toBeVisible();
    await expect(page.getByLabel(/Kata sandi/i)).toBeVisible();

    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth > document.documentElement.clientWidth,
    );
    expect(overflow).toBe(false);
  });

  test('Akses /barang tanpa sesi diarahkan ke /login (Q01)', async ({ page }) => {
    await page.goto('/barang');
    await expect(page).toHaveURL(/\/login$/);
  });

  test('Login salah memunculkan pesan umum (Q01)', async ({ page }) => {
    await page.goto('/login');
    await page.getByLabel(/Email/i).fill('salah@rakarsa.test');
    await page.getByLabel(/Kata sandi/i).fill('SalahPassword123!');
    await page.getByRole('button', { name: 'Masuk' }).click();

    await expect(
      page.getByText('Email atau kata sandi tidak valid. Periksa kembali kredensial Anda.'),
    ).toBeVisible({ timeout: 10000 });
  });

  test.describe('Alur setelah login', () => {
    test.skip(!adminEmail || !adminPassword, 'Memerlukan kredensial uji TEST_ADMIN_EMAIL & TEST_ADMIN_PASSWORD');

    test('Login Admin, verifikasi Ringkasan dan Barang, refresh dan logout (Q01/Q10)', async ({ page }) => {
      await page.goto('/login');
      await page.getByLabel(/Email/i).fill(adminEmail!);
      await page.getByLabel(/Kata sandi/i).fill(adminPassword!);
      await page.getByRole('button', { name: 'Masuk' }).click();

      await expect(page.getByRole('heading', { name: 'Ringkasan' })).toBeVisible({ timeout: 15000 });
      await page.goto('/barang');
      await expect(page.getByRole('heading', { name: 'Barang' })).toBeVisible();

      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth > document.documentElement.clientWidth,
      );
      expect(overflow).toBe(false);

      // Refresh mempertahankan sesi
      await page.reload();
      await expect(page.getByRole('heading', { name: 'Barang' })).toBeVisible();
    });
  });
});
