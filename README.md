# FPK Nasional Lokal

Aplikasi database Forum Pembauran Kebangsaan, dengan frontend Next.js yang sudah diekspor dan server Python/SQLite lokal.

## Menjalankan

1. Pasang Python 3.12 (tambahkan ke PATH).
2. Jalankan `Jalankan.bat` atau `python -I app.py`.
3. Buka http://localhost:3000 dan buat akun admin lokal.

Jika belum ada `data/fpk.db`, aplikasi membuatnya dari `data/fpk.example.db`.
Database contoh hanya berisi wilayah dan status awal Belum; bukan data laporan yang sesungguhnya.
Untuk melanjutkan data lama, salin database pribadi ke `data/fpk.db` secara lokal sebelum menjalankan aplikasi. Jangan unggah database tersebut ke GitHub.

## Frontend

Sumber ada di `frontend/`, hasil build statis di `web/`.
Jika perlu membangun ulang, jalankan `npm ci` lalu `npm run build` dari `frontend/`.
Salin isi `frontend/out/` ke `web/`.

Lihat `Petunjuk.txt` untuk panduan tambahan.
