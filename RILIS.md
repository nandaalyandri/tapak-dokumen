# Daftar periksa rilis BacaPDF

## Membuat versi baru
1. Ubah kode, uji di browser (`npm ci && npm run vendor`, lalu `python3 -m http.server` di `www/`).
2. `git commit` lalu `git push origin main` (perlu personal access token klasik berscope `repo`; berkas workflow tidak diubah).
   CI (`Build Android`) jalan sendiri; nomor run = kode versi, nama versi = `1.0.<run>` (atau isi saat jalankan manual).
   Hanya perubahan di `www/ android/ src/ scripts/ package*.json capacitor.config.json` yang memicu build; perubahan README tidak.
3. Unduh APK debug dari halaman Releases, pasang di HP (copot versi lama kalau tanda tangannya beda), uji fitur baru.
4. AAB: sementara rahasia `TD_KEYSTORE_*` belum diisi, CI hanya membuat `*-unsigned.aab`. Tandatangani dengan:
   `jarsigner -keystore tapak-dokumen-upload.jks -storepass:env KSP -keypass:env KP -sigalg SHA256withRSA -digestalg SHA-256 <aab> tapakdokumen`
   (kunci & sandi di `03_Kunci_Rahasia/KUNCI-BacaPDF.zip`; JDK: `brew install openjdk@21`; hapus salinan kunci sesudahnya).
   Lebih baik: isi 4 rahasia GitHub (TD_KEYSTORE_BASE64, TD_KEYSTORE_PASSWORD, TD_KEY_ALIAS, TD_KEY_PASSWORD) agar AAB langsung bertanda tangan.

## Play Console (pertama kali merilis)
- Kunci unggah: cocokkan SHA-256 di atas dengan Setup → App signing. Aktifkan Play App Signing.
- Unggah ke **Uji internal** dulu, baru Produksi. Akun pribadi baru biasanya wajib uji tertutup (12 penguji, 14 hari) sebelum produksi.
- Isi listing dari `play-store/LISTING.md`; aset dari `play-store/aset/` (ikon 512, gambar fitur 1024x500, tangkapan layar ponsel). Tangkapan layar Pindai/Alat PDF terbaru bisa ditambahkan untuk fitur baru.
- Kebijakan privasi: `PRIVASI.md` di GitHub (URL ada di LISTING.md). Data safety: tidak mengumpulkan/membagikan data.
- Pernyataan izin: kamera hanya untuk Pindai. Izin INTERNET masih tercantum (bawaan Capacitor, tak dipakai; CSP memblokir jaringan); boleh dihapus dari manifest agar lebih meyakinkan, uji dulu bahwa semuanya tetap jalan.
- Rating konten, target audiens (dewasa/umum), kategori Produktivitas.
- Catatan rilis: lihat bagian "Catatan rilis" di LISTING.md.

## Pantau setelah rilis
- Kerusakan (Android vitals), ulasan. Pencarian di semua dokumen dengan banyak PDF tebal bisa lambat di HP lama: perhatikan masukan.
- Cadangkan folder BacaPDF dan kunci unggah di tempat aman kedua. Jangan bagikan KUNCI-BacaPDF.zip.

## Belum dikerjakan / ide
- Ubah Doc/Xls/Ppt ke PDF (perkiraan lewat cetak Android), OCR untuk PDF hasil pindai, lup untuk menggeser sudut Pindai, Web Worker untuk pemrosesan Pindai.

## Gratis + Pro (rencana)
- Versi peluncuran: semua fitur terbuka, label PRO + keterangan masa perkenalan. Tanpa tanggal kedaluwarsa.
- Aplikasi tetap "gratis" di Play (aplikasi gratis tidak bisa diubah jadi berbayar); Pro lewat produk dalam aplikasi sekali beli.
- Sebelum menjual: akun penjual (nama & alamat bisa tampil publik), jadikan repo privat dan pindahkan PRIVASI.md ke halaman publik lain (URL di Play ikut diganti), cek tarif Play Indonesia.
