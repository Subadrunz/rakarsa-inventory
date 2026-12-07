# Instruksi proyek Rakarsa Inventory
Bekerja sebagai engineer implementasi dan reviewer. Gunakan bahasa Indonesia untuk UI, dokumentasi dan ringkasan progres. Pertahankan nama field/izin teknis yang ditetapkan pada dokumen. Baca PRD.md, README.md serta docs/ sebelum mengubah source. Jika persyaratan bertabrakan, dahulukan tujuh syarat tugas di PRD, catat konflik dan keputusan sebelum menyentuh bagian terkait. Pada repo yang sudah berisi kode, inventarisasi modul yang ada, lalu integrasikan perubahan tanpa menghapus pekerjaan pengguna.

## Urutan dan gerbang penerimaan
| Tahap | Hasil kerja | Gerbang sebelum lanjut |
|---|---|---|
| A. Fondasi | Struktur aplikasi, script npm, contoh env, migrasi dan bootstrap | Instal bersih berhasil; migrasi dari DB lokal kosong berhasil; tiga akun dapat dibedakan. |
| B. Akses dan master | Auth, route guard, RLS, ketiga CRUD dan detail, tampilan Barang mengikuti referensi | Q01–Q04, Q07, Q14; review desktop dan ponsel. |
| C. Operasional | RPC transaksi, ringkasan dan riwayat | Q05, Q06, Q11 dan Q13 dengan data uji terpisah. |
| D. Pengelolaan role | Tab penugasan, matriks izin dan audit | Q08 dan Q09; pencabutan berlaku pada request berikutnya. |
| E. Rilis | Build, uji visual, deployment sesuai akses yang diberikan, laporan Word final | Q10 dan Q12, 3 akun aktual dan URL lolos login, bukti S01–S10. |

Gunakan database nyata untuk pengujian policy dan konkurensi. Jalankan tes integrasi dengan sesi role pengguna biasa. Simpan migrasi terurut di repo dan cek diff. Setelah perubahan, jalankan pemeriksaan relevan. Dilarang mengganti hasil dengan data hardcode atau mengklaim lulus tanpa hasil. Bila login penyedia, pembuatan akun hosting, atau akses proyek diperlukan, rangkum langkah pemilik secara spesifik dan lanjutkan pekerjaan independen. Jangan memasukkan rahasia ke prompt, log atau Git. Jika dokumen privat Word sudah terisi sandi, simpan di folder pengumpulan di luar repo.

Catat progres ringkas dalam docs/PROGRES.md saat implementasi dimulai: tahap, file, perintah dan hasil, keputusan, hambatan, tugas pertama untuk sesi berikut. Pada tahap E sesuaikan diagram, kamus data, langkah operasional dan screenshot Word dengan build aktual. Bedakan hasil uji lokal dari hasil uji hosting. Sebelum penyerahan, buka file Word dan cek seluruh caption, tabel, keterbacaan screenshot serta kredensial dalam salinan privat.
