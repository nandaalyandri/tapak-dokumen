// Menyalin pustaka pihak ketiga ke www/vendor dan membuat halaman lisensi (dijalankan sebelum build).
import { cpSync, mkdirSync, rmSync, readFileSync, writeFileSync, readdirSync } from 'node:fs';
import { execSync } from 'node:child_process';
const nm = 'node_modules/', out = 'www/vendor/';
rmSync(out, { recursive: true, force: true });
mkdirSync(out, { recursive: true });
const copy = (from, to) => cpSync(nm + from, out + to, { recursive: true });
copy('pdfjs-dist/legacy/build/pdf.min.mjs', 'pdf.min.mjs');
copy('pdfjs-dist/legacy/build/pdf.worker.min.mjs', 'pdf.worker.min.mjs');
copy('pdfjs-dist/cmaps', 'cmaps');
copy('pdfjs-dist/standard_fonts', 'standard_fonts');
copy('jszip/dist/jszip.min.js', 'jszip.min.js');
copy('pdf-lib/dist/pdf-lib.min.js', 'pdf-lib.min.js');
copy('html2canvas/dist/html2canvas.min.js', 'html2canvas.min.js');
copy('page-flip/dist/js/page-flip.browser.js', 'page-flip.browser.js');
copy('docx-preview/dist/docx-preview.min.js', 'docx-preview.min.js');
copy('xlsx/dist/xlsx.full.min.js', 'xlsx.full.min.js');
copy('pptx-preview/dist/pptx-preview.umd.js', 'pptx-preview.umd.js');
// .doc (Word 97-2003): word-extractor dibundel untuk browser
execSync('npx esbuild src/doc-entry.js --bundle --minify --format=iife --platform=browser --alias:fs=./src/empty.js --alias:stream=readable-stream --inject:src/proc-shim.js --define:global=window --outfile=' + out + 'doctext.js', { stdio: 'inherit' });

const libs = ['pdfjs-dist', 'pdf-lib', 'html2canvas', 'page-flip', 'jszip', 'docx-preview', 'xlsx', 'pptx-preview', 'word-extractor', 'buffer', 'readable-stream', 'process',
  '@capacitor/core', '@capacitor/android', '@capacitor/app', '@capacitor/filesystem', '@capacitor/share', '@capacitor/camera'];
const esc = s => s.replace(/[<>&]/g, c => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;' }[c]));
let html = '<!doctype html><html lang="id"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Lisensi sumber terbuka – BacaPDF</title>' +
  '<style>body{font:15px/1.5 system-ui,sans-serif;margin:0;padding:16px;color:#1b1b1b;background:#fff}h1{font-size:20px}h2{font-size:16px;margin:24px 0 4px}pre{white-space:pre-wrap;font-size:12px;background:#f4f4f2;padding:10px;border-radius:8px}</style></head><body>' +
  '<p><a href="index.html">← Kembali</a></p><h1>Lisensi sumber terbuka</h1><p>BacaPDF dibuat dengan pustaka sumber terbuka berikut. Terima kasih kepada para pembuatnya.</p>';
for (const l of libs) {
  const dir = nm + l + '/', pkg = JSON.parse(readFileSync(dir + 'package.json', 'utf8'));
  const lf = readdirSync(dir).find(f => /^licen[cs]e/i.test(f));
  html += '<h2>' + esc(l) + ' ' + esc(pkg.version) + ' (' + esc(String(pkg.license)) + ')</h2>' + (lf ? '<pre>' + esc(readFileSync(dir + lf, 'utf8')) + '</pre>' : '<p>Lisensi: ' + esc(String(pkg.license)) + '.</p>');
}
for (const f of ['LICENSE_FOXIT', 'LICENSE_LIBERATION']) html += '<h2>pdf.js standard fonts: ' + f + '</h2><pre>' + esc(readFileSync(nm + 'pdfjs-dist/standard_fonts/' + f, 'utf8')) + '</pre>';
html += '<h2>AndroidX dan Capacitor Android (Apache-2.0)</h2><p>Komponen Android dari proyek AndroidX (Google) dan Capacitor dilisensikan di bawah Apache License 2.0.</p>';
html += '<h2>Kode BacaPDF</h2><p>Selain pustaka di atas, kode BacaPDF ditulis khusus untuk aplikasi ini. © RectiPDF.</p>';
writeFileSync('www/lisensi.html', html + '</body></html>');
console.log('vendor siap di ' + out);
