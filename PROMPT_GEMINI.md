# Prompt siap tempel
Salin blok berikut ke agent Gemini di folder hasil ekstrak.

~~~text
Bangun aplikasi web Rakarsa Inventory yang berfungsi dari login sampai laporan penilaian. Kerjakan langsung di workspace ini. Mulai dengan membaca GEMINI.md, PRD.md, README.md, docs/TEKNIS.md, docs/RBAC.md, docs/DESAIN.md, docs/QA.md dan docs/HOSTING.md. Tinjau desain/Barang.html serta templat laporan/Dokumentasi_Inventory.docx. Inventarisasi repo sebelum scaffold agar dokumen dan pekerjaan sebelumnya tetap aman.

Gunakan React, TypeScript, Vite dan Supabase/PostgreSQL. Implementasikan tiga CRUD lengkap untuk Barang, Kategori, Pemasok. Buat role Admin, Petugas dan Auditor serta menu pengelolaan penugasan role dan izin. Tegakkan izin di database. Sediakan stok masuk/keluar transaksional, ringkasan stok minimum dan riwayat. Terapkan tabel dan form yang nyaman bagi petugas gudang dengan acuan desain yang disertakan.

Tuliskan rencana pendek berisi file dan tes pertama, lalu langsung kerjakan tahap A–E di GEMINI.md. Prioritaskan vertical slice login → tambah barang → Auditor melihat barang, lalu tuntaskan fitur lain. Jalankan aplikasi, buka layarnya di browser dan periksa perilaku desktop/ponsel. Uji jalur sukses dan gagal, retry transaksi, akses database per role dan persistensi sesudah refresh. Gunakan tes otomatis untuk aturan akses dan integritas stok. Simpan progres dan hasil aktual di docs/PROGRES.md agar sesi berikutnya bisa lanjut.

Saat deploy, ikuti docs/HOSTING.md dan gunakan hanya akun/proyek yang disediakan pemilik. Jika akses eksternal belum tersedia, selesaikan semua yang dapat diverifikasi lokal, tulis tindakan pemilik secara konkret, dan tandai verifikasi hosting sebagai tertunda. Setelah rilis, uji URL HTTPS serta tiga akun di browser privat. Isi salinan Word untuk dosen dengan deskripsi aktual, screenshot build berjalan, ERD dan tabel sesuai migrasi final, URL aktual, dan akun demo yang lolos login. Simpan salinan berkredensial di luar repo. Jangan menyebut rancangan layar sebagai bukti implementasi atau membuat URL, password dan hasil uji fiktif.

Pada akhir pekerjaan, laporkan lokasi file, cara menjalankan, commit atau versi, hasil pengujian yang sudah dijalankan, lokasi laporan dan hambatan yang masih ada. Mulai sekarang.
~~~

## Jika melanjutkan sesi
~~~text
Baca GEMINI.md dan docs/PROGRES.md. Bandingkan catatan dengan file dan hasil tes terbaru, lanjutkan gerbang pertama yang belum terpenuhi dan simpan bukti aktual. Pertahankan pilihan desain dan kontrak database kecuali ada konflik yang dapat ditunjukkan.
~~~
