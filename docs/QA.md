# Rencana pengujian dan bukti demo
Status awal seluruh kasus: **belum dijalankan**. Pakai tiga akun terkonfirmasi pada proyek data uji, izin awal RBAC.md, satu browser per role atau profil browser terpisah. Catat build/commit, waktu WIB, akun role, hasil aktual, lulus/gagal dan berkas bukti. Kembalikan izin awal setelah setiap kasus yang mengubah akses. Gunakan akun petugas cadangan untuk uji penugasan jika tersedia.

| ID | Langkah yang diuji | Hasil yang harus diamati |
|---|---|---|
| Q01 | Login tiap role, refresh, logout, Back, buka /barang tanpa sesi. Coba password salah. | Sesi valid bertahan saat refresh, login gagal bersifat umum, data hilang setelah logout. Tanpa sesi diarahkan ke login. |
| Q02 | Admin tambah kategori “Perkakas-Uji”, buka detail, ubah jadi “Perkakas Lab”, refresh, lalu hapus. Buat duplikat nama dengan beda kapital. | Keempat aksi persisten. Duplikat ditolak sebelum menghapus data uji. |
| Q03 | Admin tambah pemasok SUP-QA, baca, ubah telepon, muat ulang, hapus. Ulang dengan email tidak valid. | Empat aksi berhasil untuk data valid, email salah ditolak dan tidak tersimpan. |
| Q04 | Admin buat barang QA-HAPUS, saldo nol, baca detail, ubah minimum, refresh lalu hapus. Ulang dengan SKU duplikat saat SKU asli masih ada. | Empat aksi berhasil, duplikat ditolak. Petugas awal tidak dapat menghapus. |
| Q05 | Barang uji baru minimum 3. Masuk 12, keluar 9, keluar 3. Ulangi keluar 1 lalu coba 0, −1, 1,5. | Saldo 12/Tersedia, 3/Menipis, 0/Habis. Percobaan berikut ditolak. Riwayat tetap tiga baris. |
| Q06 | Pada barang bersaldo 5, dua petugas mengirim OUT 4 secara bersamaan dengan id berbeda. Pada fixture terpisah, kirim IN 3 dua kali dengan id request sama. Ulang id tersebut dengan qty berbeda. | Satu OUT berhasil dan saldo akhir 1. Retry IN identik hanya membuat satu baris. Payload berbeda menghasilkan konflik. |
| Q07 | Auditor buka /akses dan coba operasi tulis biasa memakai sesi Auditor di integration test. Petugas coba hapus barang lewat jalur data. Periksa isi DB sebelum/sesudah. | Hak efektif sesuai matriks. Respons ditolak atau tanpa baris terdampak; tidak ada perubahan data. Tidak ada flash data privat. |
| Q08 | Admin beri Auditor suppliers.create, Auditor buka tab lama dan buat pemasok uji. Admin cabut izin, Auditor coba membuat lagi. Admin ubah role akun uji dan kembalikan. | Izin baru berlaku saat request berikutnya, pencabutan efektif, dua jenis perubahan tercatat dengan nilai lama/baru. |
| Q09 | Dengan satu admin, coba turunkan role sendiri. Pada fixture dua admin, lakukan dua penurunan serentak. Simulasikan dua editor matriks dengan versi awal sama. | Selalu ada minimal satu admin. Konflik editor disajikan untuk muat ulang. access.manage terkunci. |
| Q10 | Buka daftar, detail, form dan akses pada desktop 1440 px serta ponsel 390 px. Uji Tab, Enter, Escape, teks panjang, keadaan kosong, gagal dan loading. | Aksi penting terjangkau, tidak ada overflow halaman, fokus terlihat/kembali, error di field, angka terbaca dan status punya label. |
| Q11 | Hapus kategori terpakai, pemasok terpakai dan barang bermutasinya. Ubah satuan setelah mutasi. Bandingkan ringkasan dengan filter perlu diisi. | Penghapusan dan perubahan satuan ditolak pada data terpakai. Histori utuh dan jumlah SKU minimum konsisten. |
| Q12 | Browser privat pada URL hosting: buka, login ketiga akun bergantian, refresh detail via URL langsung, jalankan satu siklus transaksi dan logout. | HTTPS aktif, rute pulih, tiga akun dan data berfungsi pada build yang akan dinilai. |
| Q13 | Dengan 500 SKU, cari kata yang sama lima kali setelah sesi hangat. Catat kelima durasi dan median. Uji filter tanggal di sekitar tengah malam WIB. | Median ≤ 2 detik pada kondisi yang dicatat. Mutasi masuk pada tanggal WIB yang benar. |
| Q14 | Dua sesi buka master yang sama. Sesi A mengubah record lalu sesi B menyimpan nilai lama. Uji juga profil yang belum diberi role. | Sesi B menerima konflik dan data A terjaga. Pengguna tanpa profil tidak dapat mengakses inventaris. |

## Urutan demo 5–7 menit
1. Admin mendemokan CRUD kategori, pemasok dan barang pakai entitas sementara. Saat membuat contoh yang saling terhubung, hapus barang lebih dahulu. Gunakan SKU berbeda untuk demonstrasi histori.
2. Petugas mencatat Masuk 12 lalu Keluar 10 pada SKU dengan stok awal 0 dan minimum 3. Tunjukkan dua baris riwayat dan status Menipis.
3. Auditor memeriksa detail. Admin mengaktifkan izin tambah pemasok, Auditor mencoba, kemudian Admin mencabut dan menunjukkan log perubahan.
4. Buka ulang URL hosting di ponsel, perlihatkan saldo. Catat waktu verifikasi dan nomor versi di Word.

## Bukti dalam Word
Ambil screenshot aktual S01 Login, S02 Ringkasan, S03 Barang desktop, S04 Kategori dan hasil edit, S05 Pemasok dan hasil edit, S06 Detail barang serta riwayat, S07 Form mutasi, S08 Matriks sebelum/sesudah dan audit, S09 Barang ponsel, S10 hasil penolakan/Akses dibatasi. Untuk S08 gunakan beberapa gambar berurutan. Tulis role, tindakan dan hasil pada setiap caption. Tampilkan hasil hapus pada ringkasan pengujian 12 aksi; lampirkan foto sebelum/sesudah bila diperlukan. Jangan sertakan token atau kata sandi di screenshot.

| Build / waktu | Kasus / role | Hasil aktual dan id data | Status | Nama berkas |
|---|---|---|---|---|
| [isi saat eksekusi] | Q… / … | [pengamatan] | Belum diuji | [bukti] |
