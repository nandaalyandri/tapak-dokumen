/* BacaPDF — emf.js
   Browser/WebView tidak bisa menampilkan gambar EMF/WMF (format gambar Windows) yang sering ada di dokumen Word/PowerPoint,
   misalnya peta yang ditempel dari aplikasi GIS. Modul ini mengambil gambar raster di dalamnya:
     - EMF+ : EmfPlusObject Image (bitmap mentah 24/32 bit, atau PNG/JPEG/GIF terkompresi)
     - EMF  : EMR_STRETCHDIBITS, EMR_SETDIBITSTODEVICE, EMR_BITBLT, EMR_STRETCHBLT (DIB, digabung sesuai posisinya)
     - WMF  : META_STRETCHDIB, META_DIBSTRETCHBLT, META_DIBBITBLT
   Hasilnya PNG. Bila tidak ada gambar raster (EMF berisi garis/teks saja), dibuat gambar keterangan. */
(function (global) {
  'use strict';
  const u32 = (dv, o) => dv.getUint32(o, true), i32 = (dv, o) => dv.getInt32(o, true), u16 = (dv, o) => dv.getUint16(o, true), i16 = (dv, o) => dv.getInt16(o, true);

  function canvas(w, h) { const c = document.createElement('canvas'); c.width = Math.max(1, w); c.height = Math.max(1, h); return c; }
  const toPng = c => new Promise(res => c.toBlob(b => res(b), 'image/png'));
  function loadImg(blob) {
    return new Promise((res, rej) => { const u = URL.createObjectURL(blob), im = new Image(); im.onload = () => { URL.revokeObjectURL(u); res(im); }; im.onerror = () => { URL.revokeObjectURL(u); rej(new Error('gambar rusak')); }; im.src = u; });
  }
  function sniff(u8) {
    if (u8[0] === 0x89 && u8[1] === 0x50) return 'image/png';
    if (u8[0] === 0xff && u8[1] === 0xd8) return 'image/jpeg';
    if (u8[0] === 0x47 && u8[1] === 0x49) return 'image/gif';
    if (u8[0] === 0x42 && u8[1] === 0x4d) return 'image/bmp';
    return '';
  }
  // DIB (BITMAPINFO + piksel) → Blob BMP yang bisa dibaca browser
  function dibBlob(bmi, bits) {
    const dv = new DataView(bmi.buffer, bmi.byteOffset, bmi.byteLength);
    const comp = bmi.byteLength >= 20 ? u32(dv, 16) : 0;
    if (comp === 4 || comp === 5) return new Blob([bits], { type: comp === 4 ? 'image/jpeg' : 'image/png' }); // BI_JPEG / BI_PNG
    const head = new Uint8Array(14), hv = new DataView(head.buffer);
    head[0] = 0x42; head[1] = 0x4d; hv.setUint32(2, 14 + bmi.byteLength + bits.byteLength, true); hv.setUint32(10, 14 + bmi.byteLength, true);
    return new Blob([head, bmi, bits], { type: 'image/bmp' });
  }
  function bmiSize(u8, off) { // ukuran header + tabel warna dari DIB yang menyatu (WMF)
    const dv = new DataView(u8.buffer, u8.byteOffset + off);
    const hs = u32(dv, 0); if (hs === 12) { const bc = u16(dv, 10); return 12 + (bc <= 8 ? (1 << bc) * 3 : 0); }
    const bc = u16(dv, 14), comp = u32(dv, 16), used = u32(dv, 32);
    let n = used || (bc <= 8 ? 1 << bc : 0); let extra = (comp === 3 && hs === 40) ? 12 : (comp === 6 && hs === 40) ? 16 : 0;
    return hs + extra + n * 4;
  }
  // Bitmap EMF+ tanpa kompresi → canvas
  function plusBitmap(u8, off, w, h, stride, pf) {
    const c = canvas(w, h), ctx = c.getContext('2d'), img = ctx.createImageData(w, h), d = img.data;
    const bpp = (pf >> 8) & 0xff, alpha = (pf & 0x40000) !== 0, pre = (pf & 0x80000) !== 0;
    if (bpp !== 32 && bpp !== 24) return null;
    const top = stride > 0, st = Math.abs(stride);
    for (let y = 0; y < h; y++) {
      const row = off + (top ? y : h - 1 - y) * st;
      for (let x = 0; x < w; x++) {
        const s = row + x * (bpp / 8), t = (y * w + x) * 4;
        let b = u8[s], g = u8[s + 1], r = u8[s + 2], a = bpp === 32 && alpha ? u8[s + 3] : 255;
        if (pre && a && a < 255) { r = Math.min(255, r * 255 / a); g = Math.min(255, g * 255 / a); b = Math.min(255, b * 255 / a); }
        d[t] = r; d[t + 1] = g; d[t + 2] = b; d[t + 3] = a;
      }
    }
    ctx.putImageData(img, 0, 0); return c;
  }

  async function fromEmf(u8) {
    const dv = new DataView(u8.buffer, u8.byteOffset, u8.byteLength);
    if (u32(dv, 0) !== 1 || u32(dv, 40) !== 0x464d4520) return null;
    const plus = [], dibs = []; let pend = null;
    let o = 0;
    while (o + 8 <= u8.byteLength) {
      const t = u32(dv, o), sz = u32(dv, o + 4); if (sz < 8 || o + sz > u8.byteLength) break;
      if (t === 70 && sz >= 16 && u32(dv, o + 12) === 0x2b464d45) { // EMR_COMMENT "EMF+"
        let p = o + 16; const end = o + 12 + u32(dv, o + 8);
        while (p + 12 <= end) {
          const rt = u16(dv, p), fl = u16(dv, p + 2), rs = u32(dv, p + 4), ds = u32(dv, p + 8); if (rs < 12) break;
          if (rt === 0x4008 && ((fl >> 8) & 0x7f) === 5) { // EmfPlusObject: Image
            const cont = (fl & 0x8000) !== 0, id = fl & 0xff;
            if (cont) {
              const total = u32(dv, p + 12), chunk = u8.subarray(p + 16, p + 12 + ds);
              if (!pend || pend.id !== id) pend = { id, total, parts: [], got: 0 };
              pend.parts.push(chunk); pend.got += chunk.byteLength;
              if (pend.got >= pend.total) { const all = new Uint8Array(pend.got); let k = 0; pend.parts.forEach(x => { all.set(x, k); k += x.byteLength; }); plus.push(all); pend = null; }
            } else plus.push(u8.subarray(p + 12, p + 12 + ds));
          }
          p += rs;
        }
      } else if (t === 81 || t === 80) { // EMR_STRETCHDIBITS / EMR_SETDIBITSTODEVICE
        const ob = u32(dv, o + 48), cb = u32(dv, o + 52), oB = u32(dv, o + 56), cB = u32(dv, o + 60);
        const xd = i32(dv, o + 24), yd = i32(dv, o + 28), cw = t === 81 ? i32(dv, o + 72) : i32(dv, o + 40), ch = t === 81 ? i32(dv, o + 76) : i32(dv, o + 44);
        if (cb && cB) dibs.push({ bmi: u8.subarray(o + ob, o + ob + cb), bits: u8.subarray(o + oB, o + oB + cB), x: xd, y: yd, w: cw, h: ch });
      } else if (t === 76 || t === 77) { // EMR_BITBLT / EMR_STRETCHBLT
        const ob = u32(dv, o + 84), cb = u32(dv, o + 88), oB = u32(dv, o + 92), cB = u32(dv, o + 96);
        if (cb && cB) dibs.push({ bmi: u8.subarray(o + ob, o + ob + cb), bits: u8.subarray(o + oB, o + oB + cB), x: i32(dv, o + 24), y: i32(dv, o + 28), w: i32(dv, o + 32), h: i32(dv, o + 36) });
      }
      if (t === 14) break; // EMR_EOF
      o += sz;
    }
    // 1) EMF+ : ambil gambar terbesar
    let best = null, bestA = 0;
    for (const b of plus) {
      const bv = new DataView(b.buffer, b.byteOffset, b.byteLength); if (b.byteLength < 8 || u32(bv, 4) !== 1) continue; // bukan bitmap
      const w = i32(bv, 8), h = i32(bv, 12), stride = i32(bv, 16), pf = u32(bv, 20), typ = u32(bv, 24);
      if (w * h <= bestA) continue;
      try {
        if (typ === 1) { const raw = b.subarray(28); const mt = sniff(raw); if (!mt) continue; const im = await loadImg(new Blob([raw], { type: mt })); const c = canvas(im.naturalWidth, im.naturalHeight); c.getContext('2d').drawImage(im, 0, 0); best = c; bestA = w * h; }
        else { const c = plusBitmap(b, 28, w, h, stride, pf); if (c) { best = c; bestA = w * h; } }
      } catch (e) {}
    }
    if (best) return toPng(best);
    // 2) DIB GDI: gabungkan semua potongan sesuai posisi tujuan
    return composeDibs(dibs);
  }
  async function composeDibs(dibs) {
    if (!dibs.length) return null;
    const ims = [];
    for (const d of dibs) { try { ims.push({ d, im: await loadImg(dibBlob(d.bmi, d.bits)) }); } catch (e) {} }
    if (!ims.length) return null;
    if (ims.length === 1) { const im = ims[0].im, c = canvas(im.naturalWidth, im.naturalHeight); c.getContext('2d').drawImage(im, 0, 0); return toPng(c); }
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    ims.forEach(({ d, im }) => { const w = Math.abs(d.w) || im.naturalWidth, h = Math.abs(d.h) || im.naturalHeight; x0 = Math.min(x0, d.x); y0 = Math.min(y0, d.y); x1 = Math.max(x1, d.x + w); y1 = Math.max(y1, d.y + h); });
    const W = x1 - x0, H = y1 - y0;
    // skala: resolusi asli potongan gambar (bukan satuan logis EMF yang bisa sangat besar), maksimal 4096 px
    const nat = Math.max(...ims.map(({ d, im }) => im.naturalWidth / (Math.abs(d.w) || im.naturalWidth)));
    const k = Math.min(4096 / Math.max(W, H), nat || 1);
    const c = canvas(Math.round(W * k), Math.round(H * k)), ctx = c.getContext('2d'); ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, c.width, c.height);
    ims.forEach(({ d, im }) => ctx.drawImage(im, (d.x - x0) * k, (d.y - y0) * k, (Math.abs(d.w) || im.naturalWidth) * k, (Math.abs(d.h) || im.naturalHeight) * k));
    return toPng(c);
  }
  async function fromWmf(u8) {
    const dv = new DataView(u8.buffer, u8.byteOffset, u8.byteLength);
    let o = 0; if (u32(dv, 0) === 0x9ac6cdd7) o = 22;
    if (o + 18 > u8.byteLength) return null;
    o += u16(dv, o + 2) * 2; // ukuran header (word)
    const dibs = [];
    while (o + 6 <= u8.byteLength) {
      const sz = u32(dv, o) * 2, fn = u16(dv, o + 4); if (sz < 6 || o + sz > u8.byteLength) break;
      if (fn === 0 || fn === 0x0000) break;
      let at = -1, x = 0, y = 0, w = 0, h = 0;
      if (fn === 0x0f43) { at = o + 28; h = i16(dv, o + 20); w = i16(dv, o + 22); y = i16(dv, o + 24); x = i16(dv, o + 26); }
      else if (fn === 0x0b41 && sz > 28) { at = o + 26; h = i16(dv, o + 18); w = i16(dv, o + 20); y = i16(dv, o + 22); x = i16(dv, o + 24); }
      else if (fn === 0x0940 && sz > 24) { at = o + 22; h = i16(dv, o + 14); w = i16(dv, o + 16); y = i16(dv, o + 18); x = i16(dv, o + 20); }
      if (at > 0 && at < o + sz) { const bs = bmiSize(u8, at); dibs.push({ bmi: u8.subarray(at, at + bs), bits: u8.subarray(at + bs, o + sz), x, y, w, h }); }
      o += sz;
    }
    return composeDibs(dibs);
  }
  function placeholder(kind) {
    const c = canvas(900, 260), x = c.getContext('2d');
    x.fillStyle = '#f4f5f2'; x.fillRect(0, 0, 900, 260); x.strokeStyle = '#c8cdc9'; x.lineWidth = 4; x.setLineDash([16, 10]); x.strokeRect(8, 8, 884, 244);
    x.fillStyle = '#4e5a54'; x.font = 'bold 34px sans-serif'; x.textAlign = 'center'; x.fillText('Gambar ' + kind + ' belum bisa ditampilkan', 450, 115);
    x.font = '26px sans-serif'; x.fillStyle = '#76817b'; x.fillText('Buka di Word/PowerPoint untuk melihat gambar ini', 450, 165);
    return toPng(c);
  }
  // Ubah semua gambar EMF/WMF di dalam zip (docx/pptx) menjadi PNG; kembalikan jumlah yang diubah
  async function convertZip(zip, dir) {
    const files = Object.keys(zip.files).filter(n => n.startsWith(dir) && /\.(emf|wmf)$/i.test(n));
    for (const n of files) {
      const u8 = await zip.file(n).async('uint8array');
      let png = null; const isEmf = /\.emf$/i.test(n);
      try { png = isEmf ? await fromEmf(u8) : await fromWmf(u8); if (!png && isEmf) png = await fromWmf(u8); } catch (e) { console.warn('emf', n, e); }
      if (!png) png = await placeholder(isEmf ? 'EMF' : 'WMF');
      zip.file(n, png);
    }
    return files.length;
  }
  global.EmfImg = { fromEmf, fromWmf, convertZip };
})(typeof window !== 'undefined' ? window : globalThis);
