# Arah desain — meja kerja gudang
Saat petugas memegang surat jalan dan mencari satu SKU, perhatian pertamanya harus jatuh ke pencarian dan saldo. Buka desain/Barang.html di browser dan bandingkan di lebar 1440 dan 390 px. Acuan ini menunjukkan komposisi daftar dan data contoh, sedangkan spesifikasi di bawah mengatur perilaku aplikasi yang akan dibangun.

## Layar Barang
- Desktop: navigasi kiri sekitar 210 px, konten utama fleksibel. Identitas gudang dan role terlihat. Judul “Barang” diikuti tombol “Tambah barang” untuk pengguna berizin. Pencarian SKU/nama dapat dicapai dengan satu Tab dari toolbar. Filter kategori dan status tersedia di sampingnya atau dalam panel filter.
- Kolom utama: barang dan SKU, kategori, saldo beserta satuan, minimum, status. Sejajarkan angka ke kanan memakai angka tabular. Klik nama membuka detail; detail menyediakan Ubah dan Hapus bila diizinkan. Simpan filter serta halaman ketika kembali dari detail.
- Ponsel: navigasi menjadi drawer, nama dan SKU ditumpuk. Prioritaskan saldo dan status, pindahkan kategori dan minimum ke detail. Header tetap terbaca pada nama panjang. Sediakan tombol filter dan tautan detail berlabel jelas. Area sentuh utama sedikitnya 44 × 44 px.
- Detail: judul memakai nama barang dan SKU. Dekat saldo ada “Catat mutasi”. Tabel riwayat memuat waktu, jenis, jumlah, pelaku dan referensi. Jika belum ada transaksi, tampilkan “Belum ada mutasi untuk barang ini” dengan aksi sesuai izin.

## Bahasa visual
| Elemen | Keputusan |
|---|---|
| Warna dasar | Kanvas #F5F6F3, permukaan putih, teks #182C27, navigasi #173C34, garis #D6DED8; aksen hijau tua untuk aksi utama. |
| Status | Habis memakai merah tua, Menipis kuning kecokelatan, Tersedia hijau tua. Sertakan teks agar arti tidak bergantung pada warna. |
| Tipografi | Gunakan Inter atau font sistem, ukuran isi 15–16 px. SKU dan angka memakai font monospace/tabular. Judul 30–34 px desktop dan 26–30 px ponsel. |
| Bentuk | Radius 6–8 px, grid jarak kelipatan 4 px. Satu permukaan tabel utama. Bayangan tipis untuk dialog yang bertumpuk saja. |
| Isi | Label mengikuti kegiatan nyata (Barang, Catat mutasi, Stok minimum). Hindari tagline, kartu promosi, gradien dekoratif, glassmorphism dan grafik tanpa pertanyaan operasional. |

## Form, akses dan kondisi layar
Login menampilkan email, kata sandi, tombol Masuk dan pesan gagal. Form master menempatkan label di atas isian dan menjelaskan kesalahan di dekat field. Saat menghapus, dialog menyebut nama/SKU, dampak dan pilihan Batal/Hapus. Kegagalan FK menampilkan cara lanjut yang sesuai. Saat simpan, tahan submit ganda dan pertahankan isi pada kegagalan.
 
Form mutasi menampilkan saldo dan satuan di dekat qty, pilihan Masuk/Keluar, referensi, pemasok khusus Masuk, dan pratinjau saldo sesudahnya. Pratinjau boleh berubah jika transaksi petugas lain lebih dulu masuk. Saat server menolak, tampilkan saldo terbaru dan kembalikan fokus ke jumlah. Matriks izin merangkum perubahan yang belum disimpan dengan nama role dan jumlah aksi berubah.

Loading menampilkan struktur tabel, hasil pencarian kosong menawarkan “Hapus filter”, koneksi gagal menawarkan “Coba lagi”. Dialog memindahkan fokus ke dalam, Escape menutup dan fokus kembali ke pemicu. Semua kolom punya header semantik, kontrol berlabel, kesalahan diumumkan untuk pembaca layar. Periksa kontras teks normal ≥ 4,5:1. Skenario review ada di Q10.
