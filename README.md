# Rakarsa Inventory
Aplikasi web inventaris gudang kampus berbasis React, TypeScript, Vite, dan Supabase/PostgreSQL. Contoh pekerjaan hariannya sederhana: petugas menerima kabel jaringan, mencatat pemakaian, lalu auditor menelusuri mengapa jumlahnya berubah. Seluruh antarmuka dan laporan menggunakan bahasa Indonesia.

## Dokumen spesifikasi
| Berkas | Dipakai untuk |
|---|---|
| [PRD.md](PRD.md) | Scope, alur, syarat penerimaan dan pemetaan rubrik |
| [GEMINI.md](GEMINI.md) | Aturan proyek yang tetap berlaku antarsesi |
| [PROMPT_GEMINI.md](PROMPT_GEMINI.md) | Instruksi sekali tempel untuk memulai atau melanjutkan implementasi |
| [TEKNIS.md](docs/TEKNIS.md) | Skema, kontrak operasi, transaksi, seed dan penanganan akses |
| [RBAC.md](docs/RBAC.md) | Hak awal tiga role serta perubahan izin saat aplikasi berjalan |
| [DESAIN.md](docs/DESAIN.md) | Tata letak, perilaku form, komponen dan kriteria review |
| [QA.md](docs/QA.md) | Kasus uji, bukti dan urutan demo penilaian |
| [HOSTING.md](docs/HOSTING.md) | Deploy pertama, konfigurasi publik dan pengecekan demo |
| [PROGRES.md](docs/PROGRES.md) | Log progres implementasi, keputusan teknis, dan hasil pengujian |
| [Dokumentasi_Inventory.docx](laporan/Dokumentasi_Inventory.docx) | Laporan aplikasi, ERD, kamus data dan bukti tangkapan layar |
| [Barang.html](desain/Barang.html) | Referensi visual responsif yang dapat dibuka tanpa instalasi |

## Lingkungan & perintah yang diuji
- **Runtime terverifikasi:** Node.js `v22.19.0`, npm `10.9.3` (memenuhi syarat Node.js `22.12+` LTS).
- **Proyek Supabase:** `rakarsa-inventory` (`ap-southeast-1`, PostgreSQL 17).
- **URL produksi Cloudflare Pages:** `[menunggu deploy pertama Cloudflare Pages sesuai docs/HOSTING.md]`.

### Instalasi dan menjalankan lokal
Salin `.env.example` menjadi `.env.local` dan isi `VITE_SUPABASE_URL` serta `VITE_SUPABASE_PUBLISHABLE_KEY` dari proyek Supabase Anda.

~~~bash
npm ci
npm run dev
~~~

### Kontrak script npm (terverifikasi)
| Perintah | Fungsi |
|---|---|
| `npm run dev` | Menjalankan server pengembangan Vite lokal |
| `npm run typecheck` | Pemeriksaan tipe TypeScript (`tsc -b --noEmit`) |
| `npm run lint` | Pemeriksaan kualitas kode ESLint |
| `npm test` | Menjalankan unit & component test Vitest sekali jalan |
| `npm run test:integration` | Menjalankan tes integrasi RBAC & konkurensi pada database Supabase nyata |
| `npm run test:e2e` | Menjalankan pengujian E2E Playwright (desktop 1440 px & ponsel 390 px) |
| `npm run build` | Membangun bundel produksi ke folder `dist/` |

### Migrasi database (lokal atau Supabase remote)
Untuk database lokal (memerlukan Docker Desktop aktif):
~~~bash
npx supabase start
npx supabase db reset --local
~~~

Untuk proyek Supabase remote:
~~~bash
npx supabase login
npx supabase link --project-ref <PROJECT_REF>
npx supabase db push --dry-run
npx supabase db push
~~~

## Struktur repo
- `src/app/` — Router, `AuthContext`, `RouteGuards`, `AppShell` responsif.
- `src/components/` — Komponen UI reusable (`Modal` dengan focus trap, `ConfirmDeleteDialog`, `StatusBadge`, `PaginationBar`, `DataStates`).
- `src/features/auth/` — Halaman Login, `Akses dibatasi`, `Halaman tidak ditemukan`, dan status profil belum ditetapkan.
- `src/features/dashboard/` — Ringkasan gudang (total SKU, perlu diisi, 5 mutasi terakhir mengikuti izin baca).
- `src/features/items/` — CRUD Barang, pencarian/filter/urutan server-side, detail barang & riwayat mutasi.
- `src/features/categories/` — CRUD Kategori + halaman detail + optimistic lock.
- `src/features/suppliers/` — CRUD Pemasok + halaman detail + validasi email + optimistic lock.
- `src/features/movements/` — Riwayat mutasi berfilter WIB + form `Catat mutasi` transaksional tahan retry.
- `src/features/access/` — Pengelolaan Hak Akses Admin (tab Pengguna, tab Izin role dengan validasi dependensi, dan Log audit).
- `src/lib/` — Klien Supabase, tipe database, formatter WIB, aturan dependensi RBAC, penerjemah error database.
- `supabase/migrations/` — Migrasi SQL terurut (skema, seed RBAC terlindungi, RLS + column grants, RPC transaksional & audit, perbaikan advisor performa).
- `tests/unit/`, `tests/integration/`, `tests/e2e/` — Pengujian unit, integrasi DB nyata, dan E2E Playwright.
