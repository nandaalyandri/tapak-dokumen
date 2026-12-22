# BacaPDF (sebelumnya Tapak Dokumen)

ID aplikasi: `com.rectipdf.bacapdf`. Judul Play: "BacaPDF: PDF, Word, Excel, PPT".

Pembaca dokumen Android yang ringan, gratis, tanpa iklan, dan sepenuhnya offline.

- **PDF**: tampilan tajam, cari teks + sorotan, pilih/salin teks, daftar isi, ke halaman, kata sandi, zoom cubit, mode malam,
  mode baca teks (reflow), penanda halaman, stabilo (disimpan di `meta.marks`, PDF asli tidak diubah)
- **Word**: `.docx` (tata letak, tabel, gambar; gambar EMF/WMF diubah ke PNG oleh `www/emf.js`), `.doc` lama (teks), `.rtf` (teks)
- **Excel**: `.xlsx`, `.xls`, `.ods`, `.csv` — lembar kerja, sel gabungan, cari di semua lembar, angka format Indonesia,
  baris judul tetap terlihat (otomatis, bisa diubah per lembar)
- **PowerPoint**: `.pptx` (semua slide), `.ppt` lama belum didukung
- **Teks**: `.txt`, `.json`, `.xml`, `.log`
- **Pindai** (`www/tools.js`): kamera (@capacitor/camera) atau galeri → deteksi tepi kertas (Otsu + wilayah terang terbesar,
  sudut bisa digeser) → homografi → filter (hilangkan bayangan; Dokumen/Abu-abu/Hitam-putih) → PDF (pdf-lib).
  Sejak 17 Des 2026: foto asli disimpan sebagai berkas (bukan kanvas 20 MB), salinan kecil 900 px untuk edit/pratinjau,
  pelurusan+filter ukuran penuh (maks 2000 px) hanya sekali saat Simpan PDF; kamera beruntun; tombol Pratinjau
- **Alat PDF** (`www/tools.js`, pdf-lib + pdf.js): gabung, atur halaman (ambil/hapus/putar/urutkan), kecilkan (render ulang
  JPEG 150/110/80 dpi), tanda tangan gambar (disimpan di localStorage, bukan TTE), nomor halaman, gambar → PDF.
  Penempatan memperhitungkan /Rotate halaman (`visToPdf`). Hasil selalu PDF baru; berkas asli tidak diubah.
  17 Des 2026: **PDF ke gambar (JPG)** (rentang halaman, 3 kualitas, dibagikan lewat `Native.shareMany`), **Ekstrak teks (.txt)**,
  **Simpan PDF dengan stabilo** (stabilo `meta.marks.hl` digambar ke PDF baru, blend Multiply, memperhitungkan /Rotate).
  Batch 2 (17 Des 2026): **Isi formulir** (kolom AcroForm teks/centang/pilihan lewat pdf-lib, opsi kunci isian, kolom banyak baris berukuran otomatis dipaksa 11 pt)
  dan **Tulis di halaman** (teks, tanggal hari ini, centang, silang; warna/ukuran; memperhitungkan /Rotate; karakter di luar WinAnsi jadi "?").
  `addAndOpen` kini membandingkan isi berkas (bukan hanya nama+ukuran) sebelum menganggapnya duplikat.
  Batch 3 (17 Des 2026): **Cari di isi semua dokumen** (`www/cari-semua.js`, tombol di beranda): teks tiap dokumen di "Terakhir dibuka" diambil sekali
  (PDF per halaman, DOCX/DOC/RTF/TXT, PPTX per slide, Excel per lembar), disimpan di IndexedDB penyimpanan `text` (DB v2, sah naik dari v1),
  dihapus bersama dokumennya; hasil berupa cuplikan, ketuk untuk loncat ke halaman/kecocokan (`openDoc(id, jump)` + `applyJump`). Maks 60 MB per berkas, 2,5 juta karakter.
  Aplikasi tetap offline (tanpa CDN).
- Daftar "Terakhir dibuka" (salinan disimpan di HP, maks. 60 berkas / 600 MB), posisi baca diingat
- Buka langsung dari WhatsApp/Gmail/File Manager ("Buka dengan" dan "Bagikan ke")
- Privasi: CSP mengunci WebView agar tidak menghubungi server mana pun; data tidak dicadangkan ke cloud

## Struktur
- `www/` aplikasi web (index.html, app.js, native.js, style.css), `www/vendor/` dibuat oleh `npm run vendor`
- `src/doc-entry.js` pembaca `.doc` (word-extractor) yang dibundel esbuild
- `android/` proyek Capacitor 8; plugin `DocFilePlugin` (berkas dari aplikasi lain)
- `scripts/icons.py` ikon & splash, `scripts/vendor.mjs` salin pustaka + halaman lisensi
- `play-store/` teks listing dan aset

## Build
CI (`.github/workflows/build-android.yml`) jalan setiap push ke `main`. Kode versi = nomor run.
Tanpa rahasia keystore, AAB dibuat tanpa tanda tangan lalu ditandatangani terpisah dengan `jarsigner`.

Lokal: `npm ci && npm run vendor && npx cap sync android && cd android && ./gradlew bundleRelease`.
Uji di browser: `npx http-server www`.

## Masukan yang belum dikerjakan
- (27 Nov 2026) Word: saat membuka dokumen (kemungkinan .docx), isi sel tabel menjadi rata tengah semua; seharusnya
  mengikuti perataan asli (kiri/kanan/tengah per paragraf). Periksa CSS docx-preview (perataan tabel `jc=center`
  kemungkinan menurun ke isi sel) dan uji dengan dokumen asli dari pengguna.
  Tangkapan layar pengguna (dokumen verifikasi PBPH .docx): kolom label & nilai pada tabel tanpa garis (Nama Perusahaan : ...)
  dan sel tabel bergaris (Ringkasan, Keterangan) semuanya rata tengah, padahal aslinya rata kiri. Juga baris tabel terlihat
  rapat (jarak antarbaris & padding sel kecil). Judul dokumen memang rata tengah (benar).
  Contoh dari pengguna: Verifikasi_PT_AGUNG_SULTRA_LESTARI-2.docx (tabel w:jc=center, sel tanpa jc). Di Chromium desktop
  tampil BENAR (rata kiri), dan pengguna mengonfirmasi di HP juga rapi.
  RALAT (berkas BUMI CARBON diterima): ini BUG docx-preview. Word menyimpan posisi baris tabel `<w:trPr><w:jc w:val="center"/>`
  (posisi baris di halaman), tetapi docx-preview menerjemahkannya menjadi `text-align:center` pada <tr> sehingga semua teks
  sel ikut rata tengah. Perbaikan: abaikan text-align pada <tr> (CSS `section.docx tr{text-align:start!important}`);
  paragraf yang memang rata tengah tetap benar karena perataannya ada di <p>. SUDAH DIPERBAIKI di 1.0.3.
- (27 Nov 2026) KEPUTUSAN: ganti nama menjadi **BacaPDF** (judul Play "BacaPDF: PDF, Word, Excel, PPT" DISETUJUI); belum diunggah ke
  Play Console, jadi ID aplikasi ikut diganti ke `com.rectipdf.bacapdf`. Ikon baru: 4 usulan (A halaman PDF + kaca pembesar,
  B kipas 4 format, C huruf "b" halaman, D buku terbuka + PDF). DIPILIH: A (hanya label PDF, tanpa W/X/P).
- Disetujui (kenyamanan membaca): mode baca teks PDF (reflow), penanda halaman & stabilo PDF, baris judul Excel tetap terlihat.
- Usulan lain (belum diputuskan): .doc lebih rapi (paragraf & tabel), cari di semua dokumen, buka isi ZIP, ubah ke PDF,
  ajakan jadi pembuka bawaan, ajakan ulasan, tautan GeoPDF → TapakPDF.
- (27 Nov 2026) Word: gambar lampiran (di akhir dokumen Verifikasi BUMI CARBON, 2,3 MB) tampil sebagai ikon gambar rusak.
  PENYEBAB (dari berkas): gambar peta disimpan sebagai EMF (image1.emf, 6,2 MB) berisi rekaman EMF+ EmfPlusObject Image
  bertipe Bitmap tanpa kompresi (1192x842, 32bpp BGRA, stride positif). Browser/WebView tidak bisa menampilkan EMF.
  Perbaikan: sebelum docx-preview, ubah media .emf/.wmf di zip: (a) EMF+ bitmap mentah → PNG lewat canvas, (b) EMF+ bitmap
  terkompresi → ambil PNG/JPEG langsung, (c) EMR_STRETCHDIBITS/EMR_BITBLT (DIB) → PNG, (d) selain itu tampilkan kotak
  "format gambar EMF/WMF belum didukung". SUDAH DIPERBAIKI di 1.0.3 (`www/emf.js`, juga untuk PPTX).
  Dugaan: format gambar yang tidak didukung WebView (EMF/WMF/TIFF), gambar tertaut (r:link/URL luar, terblokir CSP & offline),
  atau SVG tanpa cadangan PNG. Perlu berkas contoh. Rencana: deteksi format, ubah EMF/WMF → tampilkan pesan "format gambar
  belum didukung" + tombol buka di aplikasi lain; dukung SVG/PNG cadangan.

## Flipbook (rencana 29 Nov 2026) — SELESAI 29 Nov 2026
Berkas: `www/flipbook.js` (layar & konversi), `www/flip-make.js` (penyusun HTML), `flip-zoom.js`/`flip-spiral.js` (ikut ditanam ke HTML),
`flip-view.html/.js` (pratinjau di bingkai sandbox). Pustaka: page-flip 2.0.7 (StPageFlip, MIT), html2canvas 1.4.1 (MIT).
Diuji Playwright: PDF bertautan (tautan internal & web), PPTX→kalender spiral, DOCX tanpa kredit, satu halaman di HP tegak.
Dasar: konverter milik pengguna `BUPH_Flipbook_Converter.html` (portrait, balik ke samping) dan `BUPH_Flipbook_Lanskap.html`
(kalender, balik ke atas, jilid spiral). Mesin balik: StPageFlip (MIT, sudah tertanam di berkas itu).
- Satu fitur "Buat flipbook" (Alat PDF + menu ⋮ penampil "Jadikan flipbook"), pilihan Buku (portrait) / Kalender (lanskap),
  saran otomatis dari orientasi halaman/PPTX.
- Pengaturan: judul, label, ukuran Hemat/Seimbang/Tajam (keduanya), bahasa tombol, warna tema, sampul tebal, spiral (kalender).
- KEPUTUSAN: TANPA logo sama sekali (aplikasi umum; tidak ada logo Kemenhut). Teks kredit: "Created by BacaPDF".
- Hasil: satu berkas .html offline → bagikan (WhatsApp) + pratinjau di aplikasi. Semua pustaka lokal (tanpa CDN).
- Tambahan perlu: StPageFlip ±45 KB, html2canvas ±200 KB, templat ±100 KB (±0,35 MB total).
- KEPUTUSAN: BacaPDF TIDAK membuka berkas flipbook .html kiriman orang (cukup browser).
- (29 Nov) Teks "Created by BacaPDF" bisa dimatikan (aktif secara bawaan).
- Disetujui: tautan di PDF tetap bisa diklik (getAnnotations → area tautan di atas gambar halaman); mode HP satu halaman
  (konverter pengguna sudah memakai StPageFlip usePortrait:true — dicek ulang di HP); suara membalik halaman (opsional,
  mati secara bawaan).
- Ditunda: daftar isi flipbook dari bookmark PDF; flipbook dari beberapa berkas sekaligus.
- Disetujui: pratinjau perkiraan ukuran sebelum disimpan (mis. "Perkiraan ukuran: 6,2 MB (Seimbang)"), bisa ganti ke Hemat.

Perbaikan 17 Des 2026: halaman PDF dengan /Rotate (90/180/270) — lapisan teks kini ikut diputar (`style.css`, `.textLayer[data-main-rotation]`), sehingga pilih teks, stabilo, dan sorotan pencarian tepat di tempatnya.

## Rilis (diperbarui 18 Des 2026)
Riwayat versi (kode versi = nomor run CI):
- 1.0.2–1.0.5: APK uji (28 Nov–29 Nov 2026), tanda tangan debug.
- **1.0.6 (17 Des 2026, run 6, commit 1bd040c)**: Pindai cepat, PDF ke JPG, ekstrak teks, stabilo ke PDF, isi formulir, tulis di halaman,
  cari di semua dokumen, perbaikan halaman berputar. APK debug SUDAH DIUJI di HP pengguna ("hasilnya bagus").
  AAB `BacaPDF-1.0.6.aab` ditandatangani dengan kunci unggah (alias `tapakdokumen`, SHA-256 85:DD:60:0C:…:FE:54:45), disimpan di `01_APK`.

Langkah rilis berikutnya: lihat `RILIS.md`.

Masa perkenalan (22 Des 2026): label **PRO** pada Cari di semua dokumen, Isi formulir, Tulis di halaman, Atur halaman, Kecilkan,
PDF ke JPG, Ekstrak teks, Simpan stabilo, Flipbook (`PRO_KEYS` di `app.js`; hanya label, belum ada penguncian). Keterangan di beranda dan Tentang.
Rencana ±3 bulan setelah rilis: pembaruan dengan Google Play Billing (sekali bayar, usulan Rp39.000); usulan: pemasang awal tetap Pro
(cek `firstInstallTime`), belum diputuskan.
