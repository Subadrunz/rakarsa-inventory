# Arsitektur dan kontrak data
React + TypeScript + Vite mengirim request ke Supabase Auth dan Data API. PostgreSQL menyimpan master, ledger mutasi dan aturan akses. Cloudflare Pages melayani berkas frontend. Satu transaksi menyimpan satu SKU. Bahasa UI Indonesia, tanggal ditampilkan dalam WIB. CSS biasa atau CSS Modules cukup untuk menerapkan spesifikasi tampilan.

## Kamus data untuk migrasi
Semua id entitas baru bertipe UUID dengan default database, kecuali auth.users yang dikelola Auth, profiles.id yang berasal dari Auth, dan kunci alami teks di tabel izin. Kolom di bawah wajib kecuali bertanda ?. Gunakan timestamptz dan default now() untuk waktu pencatatan.

| Tabel | Kolom | Kunci dan aturan |
|---|---|---|
| auth.users | id, email dan atribut bawaan Auth | Identitas terkelola. Password diproses Supabase Auth. |
| roles | code text, name text | PK code. Seed admin, petugas, auditor. |
| permissions | key text, label text | PK key. Isi sesuai RBAC.md. |
| role_permissions | role_code text, permission_key text | PK gabungan. FK ke roles.code dan permissions.key. |
| profiles | id uuid, display_name text, role_code text | PK sekaligus FK ke auth.users.id, role_code FK ke roles.code. Tidak ada profil berarti tidak punya akses inventaris. |
| categories | id, name text, description text?, created_at, updated_at | PK id. Nama unik setelah trim dan case folding. |
| suppliers | id, code text, name text, email text?, phone text?, created_at, updated_at | PK id. Kode disimpan huruf besar, unik. |
| items | id, sku text, name text, category_id uuid, unit text, min_stock integer, created_at, updated_at | PK id. SKU uppercase unik, FK ke categories, minimum ≥ 0. Satuan dikunci setelah ada mutasi. |
| movements | id, item_id uuid, direction text, qty integer, supplier_id uuid?, reference text, note text?, actor_id uuid, created_at, request_id uuid | PK id. FK ke items, suppliers, profiles. Unik (actor_id, request_id). Arah IN/OUT, qty > 0. Pemasok hanya untuk IN. |
| access_audit | id, actor_id uuid, action text, target text, before_value jsonb, after_value jsonb, created_at | PK id, pelaku FK ke profiles. Target berupa UUID pengguna atau kode role, sesuai action. Hanya-baca bagi Admin. |

Simpan id FK yang sudah dirujuk dengan ON DELETE RESTRICT pada master dan histori. Semua master memiliki detail dan bisa benar-benar dihapus jika tidak punya dependensi. Penolakan FK diterjemahkan menjadi “Kategori masih dipakai oleh barang” atau alasan sesuai relasi. Simpan nama barang/kategori sebagai teks yang sudah dirapikan. Target pencarian SKU dan kode pemasok cocok tepat tanpa membedakan kapitalisasi. Terapkan CHECK string wajib tidak kosong, min_stock ≤ 1.000.000.000, qty 1–1.000.000.000, panjang SKU/kode ≤ 40, nama ≤ 120, catatan ≤ 500, referensi 1–80. Email opsional dengan pemeriksaan format dasar. Validasi unit dan satuan tidak kosong. Server mengatur id, pelaku dan waktu.
 
## Model baca dan privasi ledger
Saldo = Σ IN − Σ OUT untuk sebuah barang. Barang tanpa mutasi memiliki saldo 0. Buat RPC baca katalog/detail dengan cek items.read dan query agregat yang hanya mengembalikan saldo, tanpa metadata mutasi bagi pengguna tanpa movements.read. Hindari mengekspos view yang bisa melompati RLS. Terapkan filter, urutan dan pagination di server, dengan pengurut kedua id. Index items(category_id), movements(item_id, created_at desc), movements(created_at desc) serta FK yang sering dicari. Status dievaluasi berurutan: 0 = Habis, 0 < saldo ≤ minimum = Menipis, lainnya = Tersedia. Filter “Perlu diisi” menyatukan Habis dan Menipis. Label daftar transaksi pakai nama tampil pelaku dari proyeksi terbatas, tanpa membuka seluruh profiles ke Petugas/Auditor.

## Operasi yang dikonsumsi frontend
| Operasi | Masukan / hasil | Validasi di server |
|---|---|---|
| Auth signInWithPassword / signOut | Email, password / sesi atau error | Sesi dan profil aktif pada setiap akses bisnis |
| CRUD categories, suppliers, items | Field yang diizinkan / record hasil, penghapusan sukses | RLS per aksi dan column grants. Gunakan updated_at lama sebagai syarat update/hapus agar perubahan bersamaan tidak hilang. Nol baris terdampak perlu diperiksa sebelum menampilkan sukses. |
| list_items / get_item | Cari, kategori, status, page atau id / master dan saldo | items.read, batas halaman 25, sort whitelist |
| list_movements | SKU, arah, awal/akhir dan page / riwayat disertai display_name | movements.read. Hari akhir inklusif di UI, query hingga awal hari berikutnya secara eksklusif di WIB. |
| post_movement | item_id, direction, qty, supplier_id?, reference, note?, request_id / id mutasi | Cek movements.post, sesi, profil, referensi valid. Pengambilan saldo terbaru melalui pembacaan ulang detail. |
| my_permissions | Tanpa argumen / kode role dan himpunan izin diri | Sesi wajib. Abaikan identitas kiriman klien. |
| set_user_role / set_role_permissions | Target, nilai diharapkan, nilai baru / konfigurasi efektif | access.manage terproteksi, dependensi, admin terakhir, audit atomik |
| list_access_audit | Page / pelaku, waktu, aksi, nilai lama dan baru | Hanya Admin |
 
### Transaksi mutasi yang tahan retry
1. Pakai satu RPC database dan satu transaksi READ COMMITTED. Ambil pelaku dari auth.uid(), cek izin dari tabel saat ini dan validasi payload. Klien membuat request_id sekali per submit logis serta mempertahankannya saat koneksi putus.
2. Serialisasi pasangan (actor_id, request_id) sebelum pemeriksaan duplikat, misalnya dengan transaction advisory lock. Jika baris lama ditemukan dan payload kanonik ekuivalen, kembalikan id lama. Jika isinya berbeda, kembalikan konflik.
3. Kunci baris items memakai SELECT FOR UPDATE, lalu dalam statement terpisah baca saldo terkomit terbaru. Untuk OUT dengan qty > saldo, batalkan dengan pesan “Stok tersedia X, permintaan Y”. Insert satu baris movements dan commit. Grant penulisan ledger hanya melalui RPC. Guard perubahan satuan memakai kunci item yang sama.
4. Timeout sebelum balasan diterima: izinkan retry dengan request_id sama. Setelah sukses, refetch saldo dan riwayat. Koreksi kesalahan dilakukan dengan transaksi kebalikan yang mencantumkan referensi lama dan alasan. Aturan stok tetap berlaku.
5. Pemindahan akses data melalui SECURITY DEFINER harus terbatas ke RPC yang memang memerlukan hak tersebut. Gunakan owner terkontrol, search_path kosong, nama tabel berkualifikasi, pemeriksaan izin eksplisit, revoke EXECUTE dari PUBLIC/anon, grant ke authenticated sesuai kebutuhan. Helper internal diletakkan di schema privat, periksa akses tanpa rekursi policy. Pada tabel master, policy INSERT memakai WITH CHECK dan UPDATE memakai USING serta WITH CHECK.

## Bootstrap yang dapat direproduksi
Migrasi terurut membuat skema, constraint, role, permission keys, default mapping, RLS dan RPC. Lindungi seed role dengan versi migrasi agar redeploy tidak menimpa perubahan admin. Buat tiga pengguna terkonfirmasi di Supabase Authentication → Users dengan email uji milik proyek dan password unik. Dari SQL Editor yang hanya diakses pemilik proyek, salin UUID yang benar dan buat profil. Contoh berikut sengaja memerlukan penggantian UUID.

~~~sql
insert into public.profiles (id, display_name, role_code) values
  ('<UUID_AUTH_ADMIN>'::uuid, 'Admin Demo', 'admin'),
  ('<UUID_AUTH_PETUGAS>'::uuid, 'Petugas Demo', 'petugas'),
  ('<UUID_AUTH_AUDITOR>'::uuid, 'Auditor Demo', 'auditor');
~~~

Buat master lewat aplikasi: kategori Jaringan dan Alat Tulis, pemasok demo Sinar Kabel, NET-UTP-01 (Kabel UTP Cat6, rol, minimum 3) dan ATK-A4-01 (Kertas A4, rim, minimum 2). Mulai dari stok 0. Login Petugas untuk mencatat penerimaan dan pemakaian melalui RPC, sehingga saldo selalu dapat dilacak. Buat fixture uji yang terpisah dari data presentasi dan gunakan SKU unik untuk pengujian berulang. Simpan rahasia dan akun final di salinan Word privat.

Referensi: [Database functions](https://supabase.com/docs/guides/database/functions), [API keys](https://supabase.com/docs/guides/getting-started/api-keys), [database migrations](https://supabase.com/docs/guides/deployment/database-migrations).
