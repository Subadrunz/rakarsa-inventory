# PRD — Rakarsa Inventory
**Status:** spesifikasi implementasi v1.0. **Pengguna:** gudang kecil dengan satu lokasi dan satu tim. **Tujuan:** menjawab “berapa stok tersedia, barang apa yang perlu diisi, dan transaksi mana yang mengubah jumlahnya?”

## Scope dan ukuran keberhasilan
Rilis tugas mencakup login, ringkasan, tiga master data, mutasi masuk/keluar, riwayat dan pengelolaan akses. Satu barang memiliki satu satuan dan satu kategori. Pemasok bersifat opsional pada penerimaan. Jumlah berupa unit bulat. Harga, akuntansi, pesanan pembelian, multi-gudang dan pemindaian barcode di luar versi ini.

Demo diterima bila 12 operasi master (4 × 3) dapat diulang, tiga akun memiliki hak awal berbeda, perubahan izin terlihat pada sesi pengguna yang sedang aktif, dan saldo setiap SKU cocok dengan riwayatnya. Target tugas pengguna: petugas yang sudah login dapat mencatat satu penerimaan dari halaman Barang dalam paling banyak tiga perpindahan layar.

## Cerita pengguna dan persyaratan
| ID | Kebutuhan | Kriteria penerimaan yang dapat diamati |
|---|---|---|
| F01 | Sebagai pengguna, saya ingin masuk sesuai tugas saya. | Email dan kata sandi valid membuka ringkasan. Login salah memunculkan pesan umum. Refresh mempertahankan sesi valid. Logout menutup akses halaman privat, termasuk saat menekan Back. |
| F02 | Sebagai admin, saya ingin mengelola kategori. | Tambah, lihat daftar/detail, ubah nama/deskripsi, hapus kategori uji yang kosong. Nama kosong/duplikat ditolak. Kategori yang dipakai menampilkan alasan penolakan hapus. |
| F03 | Sebagai admin, saya ingin mengelola pemasok. | Tambah, lihat, ubah dan hapus pemasok uji. Kode unik, nama wajib, email opsional harus valid. Hapus pemasok yang dirujuk penerimaan ditolak. |
| F04 | Sebagai petugas, saya ingin menemukan dan memperbarui barang. | CRUD lengkap oleh Admin. Petugas awal dapat membuat, membaca dan mengubah barang. Cari SKU/nama, filter kategori/status, kosongkan filter dan buka detail. SKU unik, satuan wajib, stok awal nol. Barang tanpa mutasi dapat dihapus oleh role berizin. |
| F05 | Sebagai petugas, saya ingin mencatat transaksi yang memengaruhi saldo. | Masuk 12 lalu keluar 5 menghasilkan saldo 7. Jumlah nol, pecahan, negatif, serta keluar melebihi saldo ditolak. Pengiriman ulang identik mengembalikan transaksi lama. |
| F06 | Sebagai auditor, saya ingin menelusuri perubahan. | Riwayat terbaru di atas, filter SKU, arah, periode WIB. Detail berisi waktu, pelaku, jumlah, satuan, referensi, catatan dan pemasok bila ada. Riwayat transaksi bersifat permanen. |
| F07 | Sebagai admin, saya ingin mengubah hak tanpa mengedit kode. | Layar Akses memuat penugasan role per pengguna serta matriks izin Petugas dan Auditor yang dapat disimpan. Permintaan berikutnya memakai izin terbaru. Perubahan tercatat dengan pelaku dan nilai sebelum/sesudah. |
| F08 | Sebagai petugas, saya ingin melihat barang yang perlu diisi. | Ringkasan menampilkan jumlah SKU, jumlah SKU dengan saldo ≤ minimum dan lima mutasi terakhir. Klik daftar stok minimum membuka filter Barang yang sama. Tampilkan status Habis jika saldo 0. |
| F09 | Sebagai penilai, saya ingin menguji demo dari browser baru. | URL HTTPS aktif, tiga login berhasil, rute detail dapat di-refresh, akun dan langkah uji tersedia dalam Word privat. |
| F10 | Sebagai pengguna ponsel, saya ingin bekerja tanpa kehilangan konteks. | Pada lebar 390 px, nama, SKU, saldo dan aksi utama dapat dijangkau. Pada 1440 px tabel bisa dipindai. Uji keyboard, dialog, kesalahan form dan kontras menurut DESAIN. |
 
## Perjalanan utama
1. **Barang baru.** Admin membuat kategori Kabel dan pemasok fiktif. Petugas membuat SKU NET-UTP-01, satuan rol dan minimum 3. Detail menunjukkan saldo 0, status Habis, riwayat kosong.
2. **Penerimaan dan pemakaian.** Dari detail, petugas membuka Catat mutasi, memilih Masuk, mengisi 12 rol serta referensi TER-001 dan pemasok. Setelah simpan, saldo 12. Keluar 10 dengan referensi PK-001 membuat saldo 2 dan status Menipis. Auditor memfilter SKU dan mendapatkan dua baris tersebut.
3. **Delegasi.** Admin memberi Auditor izin tambah pemasok. Auditor yang telah login menyegarkan izin, menambah pemasok uji, lalu Admin mencabut izin. Perubahan berikutnya diperiksa lagi oleh database. Kembalikan konfigurasi awal sesudah demo.

## Navigasi
/login untuk masuk, / untuk Ringkasan, /barang dan /barang/:id untuk katalog/detail, /kategori, /pemasok, /mutasi untuk riwayat dan form transaksi, /akses untuk pengguna dan izin. Akses langsung ke rute terlarang memunculkan halaman Akses dibatasi, rute asing menampilkan Halaman tidak ditemukan.

## Kualitas dan definisi selesai
Semua akses data privat membutuhkan sesi aktif dan profil yang memiliki role. Master memakai pagination 25 baris dengan pengurutan stabil. Target pencarian di lingkungan demo: hasil tampil ≤ 2 detik pada 500 SKU, median 5 percobaan jaringan normal sesudah sesi hangat. Catat jumlah data, perangkat dan waktu saat mengukur. Tanggal disimpan UTC dan ditampilkan Asia/Jakarta. Validasi pada form dan database harus konsisten. Pekerjaan dinyatakan selesai sesudah uji QA, review visual, login demo di hosting dan dokumentasi aktual selesai.

| Syarat tugas | Implementasi | Bukti penilaian |
|---|---|---|
| 3 CRUD | F02–F04 | Q02–Q04, masing-masing empat aksi |
| 3 role dan pengelolaan RBAC | F01, F07 | Q01 dan Q07–Q09, matriks sebelum/sesudah |
| Dokumentasi detail Word | F02–F08 | Deskripsi fitur, screenshot aktual, ERD dan kamus data yang cocok dengan migrasi |
| Hosting dan akun demo | F09 | Q12, URL aktif dan tiga akun yang diuji di Word |
| UI profesional | F10 | Q10, tampilan desktop/ponsel, form gagal dan kosong |
