# Hosting gratis untuk demo tugas
**Rekomendasi:** Cloudflare Pages Free untuk berkas React hasil build, Supabase Free untuk login dan PostgreSQL. Kamu mendapat subdomain Pages sehingga tidak perlu membeli domain. Pilihan ini cocok untuk satu gudang kelas dengan volume rendah. Pada 3 Desember 2026, dokumentasi mencantumkan 500 build Pages/bulan di paket Free dan 500 MB database per proyek Supabase Free. Proyek Supabase dengan aktivitas rendah selama tujuh hari dapat dijeda. Cek dashboard dan login sebelum hari presentasi. [Cloudflare limits](https://developers.cloudflare.com/pages/platform/limits/) · [Supabase pricing](https://supabase.com/pricing) · [Project pausing](https://supabase.com/docs/guides/platform/free-project-pausing)

## 1. Siapkan backend demo
1. Siapkan repo GitHub berisi hasil implementasi dan package-lock.json, akun Cloudflare, serta akun Supabase. Pilih paket Free di kedua layanan. Siapkan proyek Supabase **khusus demo**, pilih region terdekat yang tersedia, dan simpan password database secara privat.
2. Di Authentication, aktifkan email/password dan matikan pendaftaran publik. Di pengaturan Data API, pastikan schema dan tabel/RPC yang memang diperlukan tersedia dengan grants/RLS sesuai rancangan. Migrasi harus telah lolos pengujian lokal.
3. Dari root repo yang memiliki supabase/migrations, jalankan berikut. Ganti YOUR_PROJECT_REF dengan ref proyek demo di dashboard. Saat diminta, gunakan kredensial proyek milikmu. Tinjau target dan daftar migrasi sebelum menerapkan.

~~~bash
npx supabase login
npx supabase link --project-ref YOUR_PROJECT_REF
npx supabase db push --dry-run
npx supabase db push
~~~

4. Di Dashboard → Authentication → Users, buat tiga akun demo email/password yang terkonfirmasi. Catat UUID, tambahkan profil seperti contoh TEKNIS dan siapkan master contoh. Pisahkan admin aplikasi demo dari pemilik dashboard hosting. Untuk uji lokal dengan backend demo, gunakan .env.local lalu jalankan npm ci dan npm run dev.
5. Salin Project URL dan **publishable key** dari dialog Connect atau pengaturan API Keys. Dua nilai ini boleh dibundel ke frontend. Simpan password database, token CLI, secret key/service_role dan password demo di luar repo dan di luar semua variabel VITE_. [Database migrations](https://supabase.com/docs/guides/deployment/database-migrations) · [API keys](https://supabase.com/docs/guides/getting-started/api-keys)

## 2. Terbitkan frontend
1. Di Cloudflare Dashboard pilih Workers & Pages → Create application → Pages → koneksi Git. Pilih GitHub, beri akses ke repo proyek, lalu pilih branch produksi (contoh main). Pastikan yang dibuat proyek Pages.
2. Pilih preset React (Vite). Jika app di root, biarkan root directory default. Jika di subfolder, arahkan root ke folder berisi package.json. Build command: `npm run build`. Build output: `dist`. Samakan versi Node dengan lokal.
3. Isi environment **Production**: VITE_SUPABASE_URL dan VITE_SUPABASE_PUBLISHABLE_KEY. Untuk preview yang membutuhkan data, gunakan proyek uji terpisah. Pilih Save and Deploy. Tunggu build sukses dan salin **URL produksi aktual** dari halaman deployment. Bentuk URL: https://NAMA-PROYEK.pages.dev (contoh pola).
4. Di Supabase Authentication → URL Configuration, set Site URL ke origin HTTPS produksi. Tambahkan redirect URL yang benar-benar dipakai aplikasi. Refresh halaman detail secara langsung. Untuk routing SPA default Pages, hindari berkas 404.html di root output; tangani halaman tidak ditemukan melalui router React.
5. Jalankan Q12 di jendela privat. Catat URL final, commit, waktu WIB, dan tiga akun yang terbukti dapat login pada salinan Word privat. Kirim salinan tersebut ke dosen lewat kanal pengumpulan tugas. Jangan unggah dokumen berisi kata sandi ke Pages atau repo publik. [Panduan Vite](https://vite.dev/guide/static-deploy.html#cloudflare-pages) · [Cloudflare build settings](https://developers.cloudflare.com/pages/configuration/build-configuration/) · [SPA routing](https://developers.cloudflare.com/pages/configuration/serving-pages/) · [Auth redirects](https://supabase.com/docs/guides/auth/redirect-urls)

## 3. Jika demo bermasalah
| Gejala | Periksa | Pemulihan |
|---|---|---|
| Build gagal | Log error pertama, versi Node, root dan lockfile | Ulang npm ci dan npm run build lokal; push perbaikan, lalu deploy ulang. |
| Layar tampil, data gagal dimuat | URL/key untuk environment Production, status proyek dan jaringan | Betulkan variabel lalu rebuild. Pulihkan proyek paused dari dashboard Supabase, tunggu siap lalu ulang login. |
| Login sukses tapi daftar kosong untuk Admin | UUID profiles, role, seed, grants dan kebijakan SELECT | Cocokkan UUID dengan Authentication dan jalankan migrasi yang tertinggal. Pertahankan RLS. |
| Refresh detail menampilkan 404 dari host | Root dist, 404.html dan router | Pastikan index.html berada di root dist dan fallback SPA aktif. |
| Rilis baru bermasalah | Commit terakhir yang lulus dan kompatibilitas skema | Pilih deployment frontend sebelumnya yang kompatibel. Perbaiki skema melalui migrasi maju yang ditinjau. Hindari reset database demo. |

Setelah penilaian, rotasi password demo atau nonaktifkan akun. Untuk presentasi, simpan gambar bukti di Word sebagai cadangan saat jaringan kampus tidak stabil.
