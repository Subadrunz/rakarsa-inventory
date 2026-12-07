# Hak akses dan pengelolaan role
Tiga role bawaan: admin, petugas, auditor. Setiap akun aktif memiliki tepat satu role. Admin melakukan pengelolaan melalui dua tab di /akses: **Pengguna** (ubah role akun yang ada) dan **Izin role** (ubah izin operasional). Akun Auth dibuat pemilik proyek lebih dahulu. Role baru dan registrasi mandiri di luar MVP.

| Permission key | Admin | Petugas | Auditor |
|---|:---:|:---:|:---:|
| items.read | ✓ | ✓ | ✓ |
| items.create | ✓ | ✓ | — |
| items.update | ✓ | ✓ | — |
| items.delete | ✓ | — | — |
| categories.read | ✓ | ✓ | ✓ |
| categories.create | ✓ | — | — |
| categories.update | ✓ | — | — |
| categories.delete | ✓ | — | — |
| suppliers.read | ✓ | ✓ | ✓ |
| suppliers.create | ✓ | — | — |
| suppliers.update | ✓ | — | — |
| suppliers.delete | ✓ | — | — |
| movements.read | ✓ | ✓ | ✓ |
| movements.post | ✓ | ✓ | — |
| access.manage | ✓ | — | — |

## Aturan perubahan
- Admin adalah role sistem dengan semua izin, termasuk access.manage yang tidak dapat didelegasikan melalui matriks. Cek role Admin di server untuk seluruh RPC pengelolaan akses. Petugas dan Auditor dapat memperoleh atau kehilangan izin operasional. Matriks di atas adalah konfigurasi awal yang juga dipakai untuk demo.
- Tampilkan matriks dengan label bahasa Indonesia dan kelompok per fitur. Ringkas perubahan sebelum Simpan. Hanya kirim perubahan saat pengguna mengonfirmasi. Batalkan mengembalikan nilai tersimpan. Penugasan role mengubah profil pengguna, independen dari pengubahan isi role.
- Untuk setiap fitur master, C/U/D memerlukan read atas fitur yang sama. items.create/update juga memerlukan categories.read. movements.post memerlukan movements.read, items.read, suppliers.read. movements.read memerlukan items.read. Tampilkan pesan jika pilihan melanggar dependensi. Validasi himpunan akhir di database. Ringkasan hanya menampilkan bagian yang sumber datanya boleh dibaca. Saldo ditampilkan bila items.read diberikan.
- Seluruh operasi admin atas role/izin memakai satu kunci transaksi untuk serialisasi, sehingga dua permintaan serentak tidak bisa menghapus admin terakhir. Tolak penurunan role admin terakhir. Perubahan role sendiri yang diizinkan baru tampak setelah komit. Hanya pemilik proyek boleh mengelola akun Auth melalui konsol.
- Simpan izin dan audit dalam satu transaksi. Pada request baru database mengevaluasi tabel role/izin berdasarkan auth.uid(). UI memuat ulang kemampuan saat fokus kembali dan sesudah penolakan. Segarkan/musnahkan cache sensitif saat logout atau pergantian akun.
- Cegah dua admin menimpa edit yang sama: kirim himpunan izin atau role lama yang diharapkan bersama perubahan, bandingkan saat terkunci. Jika berbeda, kembalikan konflik lalu minta muat ulang.

## Pemisahan lapisan
Router mengatur navigasi, tombol mengikuti izin efektif, dan database menjadi penentu akhir. Aktifkan RLS pada setiap tabel yang diekspos. Gunakan GRANT minimal. Profil sendiri dapat dibaca, daftar profil dan audit akses hanya untuk Admin. Baca izin efektif sendiri melalui RPC khusus. Larang perubahan langsung profiles/role_permissions/access_audit dari klien biasa. Role tidak dibaca dari properti profil yang dapat diubah pengguna, input form atau localStorage.

Referensi teknis: [Supabase Row Level Security](https://supabase.com/docs/guides/database/postgres/row-level-security).
