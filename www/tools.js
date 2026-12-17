/* BacaPDF — tools.js
   1) Pindai: foto dokumen → deteksi tepi kertas (bisa digeser) → diluruskan → filter → beberapa halaman → PDF.
   2) Alat PDF: gabung, atur halaman (ambil/hapus/putar/urutkan), kompres, tanda tangan, nomor halaman, gambar → PDF.
   Semuanya diproses di HP (pdf-lib + pdf.js + canvas); tidak ada berkas yang dikirim ke internet. */
(function () {
  'use strict';
  const B = window.BP, $ = B.$, escH = B.escH;
  const C = window.Capacitor, isNative = !!(C && C.isNativePlatform && C.isNativePlatform());
  const Cam = C && C.Plugins && C.Plugins.Camera;
  const ic = n => '<span class="ic" data-ic="' + n + '"></span>';
  const stamp = () => { const d = new Date(), p = n => String(n).padStart(2, '0'); return p(d.getDate()) + '-' + p(d.getMonth() + 1) + '-' + d.getFullYear() + ' ' + p(d.getHours()) + '.' + p(d.getMinutes()); };
  const baseName = n => String(n || 'dokumen').replace(/\.[a-z0-9]{2,5}$/i, '');
  const sleep = ms => new Promise(r => setTimeout(r, ms));

  /* ---------- Tumpukan layar alat ---------- */
  const stack = []; // { title, sub, render(body, foot, right), onClose }
  function showTop() {
    const t = stack[stack.length - 1];
    $('#tool').hidden = !t; if (!t) { if (!B.cur) $('#home').hidden = false; return; }
    $('#home').hidden = true; $('#tTitle').textContent = t.title; $('#tSub').textContent = t.sub || '';
    const body = $('#tBody'), foot = $('#tFoot'), right = $('#tRight');
    body.innerHTML = ''; foot.innerHTML = ''; right.innerHTML = ''; foot.hidden = true; body.scrollTop = 0;
    t.render(body, foot, right); B.paintIcons($('#tool'));
  }
  function push(t) { stack.push(t); if (!history.state || history.state.v !== 1) history.pushState({ v: 1 }, ''); showTop(); }
  function pop() { const t = stack.pop(); if (t && t.onClose) t.onClose(); showTop(); return !!t; }
  function rerender() { showTop(); }
  function setSub(s) { const t = stack[stack.length - 1]; if (t) t.sub = s; $('#tSub').textContent = s || ''; }
  $('#tBack').onclick = () => history.back();
  function footButtons(foot, btns) {
    foot.hidden = false;
    foot.innerHTML = btns.map((b, i) => '<button class="btn' + (b.primary ? '' : ' ghost') + '" data-i="' + i + '"' + (b.disabled ? ' disabled' : '') + '>' + (b.icon ? ic(b.icon) : '') + escH(b.label) + '</button>').join('');
    foot.querySelectorAll('button').forEach(el => el.onclick = () => btns[+el.dataset.i].fn());
    B.paintIcons(foot);
  }

  /* ---------- Pustaka ---------- */
  async function lib() { await B.loadScript('vendor/pdf-lib.min.js'); return window.PDFLib; }
  async function saveOut(bytes, name, type) {
    const file = new File([bytes], name.replace(/[\\/:*?"<>|]+/g, '_'), { type: type || 'application/pdf' });
    while (stack.length) { const t = stack.pop(); if (t.onClose) t.onClose(); }
    $('#tool').hidden = true;
    await B.addAndOpen(file);
  }
  async function loadPdf(PDFLib, blob) {
    try { return await PDFLib.PDFDocument.load(await blob.arrayBuffer(), { updateMetadata: false }); }
    catch (e) { if (/encrypt/i.test(String(e))) throw new Error('PDF ini terkunci kata sandi. Buka kuncinya dulu di aplikasi pembuatnya.'); throw e; }
  }

  /* ---------- Memilih PDF: dari daftar terakhir atau penyimpanan HP ---------- */
  function pickPdfs(multi, title) {
    return new Promise(async res => {
      const list = (await B.allMeta()).filter(m => m.ext === 'pdf').sort((a, b) => b.opened - a.opened);
      let done = false; const sel = [];
      const b = B.openSheet(title || (multi ? 'Pilih PDF' : 'Pilih satu PDF'),
        '<button class="menu-i" id="ppDev">' + ic('folder') + '<span>Dari penyimpanan HP…<small>File Manager, Unduhan, Drive</small></span></button>' +
        (list.length ? '<h4 class="mk-h">Terakhir dibuka</h4>' + list.map(m => '<button class="menu-i pp-i" data-id="' + m.id + '"><span class="ft pdf sm">PDF</span><span>' + escH(m.name) + '<small>' + B.fmtSize(m.size) + '</small></span>' + (multi ? '<span class="pp-ck"></span>' : '') + '</button>').join('') : '') +
        (multi ? '<button class="btn" id="ppOk" disabled style="width:100%;margin-top:10px">Lanjut</button>' : ''),
        () => { if (!done) { done = true; res(null); } });
      b.querySelector('#ppDev').onclick = () => {
        const inp = $('#pdfPick'); inp.multiple = !!multi;
        inp.onchange = e => { const fs = [...e.target.files]; e.target.value = ''; if (!fs.length) return; done = true; B.closeSheet(); res(fs.map(f => ({ name: f.name, blob: f }))); };
        inp.click();
      };
      b.querySelectorAll('.pp-i').forEach(el => el.onclick = async () => {
        const m = list.find(x => x.id === el.dataset.id);
        if (!multi) { done = true; B.closeSheet(); res([{ name: m.name, blob: await B.getBlob(m.id) }]); return; }
        const k = sel.indexOf(m); if (k >= 0) sel.splice(k, 1); else sel.push(m);
        b.querySelectorAll('.pp-i').forEach(x => { const i = sel.findIndex(s => s.id === x.dataset.id); x.classList.toggle('on', i >= 0); const c = x.querySelector('.pp-ck'); if (c) c.textContent = i >= 0 ? i + 1 : ''; });
        b.querySelector('#ppOk').disabled = !sel.length; b.querySelector('#ppOk').textContent = sel.length ? 'Lanjut (' + sel.length + ')' : 'Lanjut';
      });
      const ok = b.querySelector('#ppOk');
      if (ok) ok.onclick = async () => { done = true; B.closeSheet(); res(await Promise.all(sel.map(async m => ({ name: m.name, blob: await B.getBlob(m.id) })))); };
    });
  }

  /* ---------- Memilih dokumen apa pun untuk flipbook: PDF, Word, PowerPoint, atau gambar ---------- */
  function pickDoc() {
    return new Promise(async res => {
      const ok = m => /^(pdf|docx|docm|pptx|ppsx)$/.test(m.ext);
      const list = (await B.allMeta()).filter(ok).sort((a, b) => b.opened - a.opened); let done = false;
      const b = B.openSheet('Pilih dokumen untuk flipbook',
        '<button class="menu-i" id="pdDev">' + ic('folder') + '<span>Dari penyimpanan HP…<small>PDF, DOCX, PPTX, atau beberapa gambar sekaligus</small></span></button>' +
        (list.length ? '<h4 class="mk-h">Terakhir dibuka</h4>' + list.map(m => '<button class="menu-i pp-i" data-id="' + m.id + '"><span class="ft ' + (m.ext === 'pdf' ? 'pdf' : /doc/.test(m.ext) ? 'word' : 'ppt') + ' sm">' + escH(m.ext.toUpperCase()) + '</span><span>' + escH(m.name) + '<small>' + B.fmtSize(m.size) + '</small></span></button>').join('') : ''),
        () => { if (!done) { done = true; res(null); } });
      b.querySelector('#pdDev').onclick = () => {
        const inp = $('#docPick');
        inp.onchange = e => { const fs = [...e.target.files]; e.target.value = ''; if (!fs.length) return; done = true; B.closeSheet(); res(fs.map(f => ({ name: f.name, blob: f }))); };
        inp.click();
      };
      b.querySelectorAll('.pp-i').forEach(el => el.onclick = async () => { const m = list.find(x => x.id === el.dataset.id); done = true; B.closeSheet(); res([{ name: m.name, blob: await B.getBlob(m.id) }]); });
    });
  }

  /* ---------- Gambar halaman PDF kecil-kecil (pdf.js) ---------- */
  async function renderPage(pdf, i, width, rot) {
    const page = await pdf.getPage(i + 1);
    const v1 = page.getViewport({ scale: 1, rotation: (page.rotate + (rot || 0)) % 360 });
    const vp = page.getViewport({ scale: width / v1.width, rotation: (page.rotate + (rot || 0)) % 360 });
    const c = document.createElement('canvas'); c.width = Math.round(vp.width); c.height = Math.round(vp.height);
    await page.render({ canvasContext: c.getContext('2d', { alpha: false }), viewport: vp }).promise;
    return { canvas: c, page, viewport: vp };
  }
  async function openPdfjs(blob) { const pdfjs = await B.loadPdfjs(); return pdfjs.getDocument({ data: new Uint8Array(await blob.arrayBuffer()), isEvalSupported: false }).promise; }

  /* =====================================================================
     ALAT PDF
     ===================================================================== */
  function toolsMenu() {
    const items = [
      ['merge', 'merge', 'Gabung PDF', 'Satukan beberapa PDF menjadi satu berkas'],
      ['pages', 'pages', 'Atur halaman', 'Ambil, hapus, putar, atau urutkan halaman'],
      ['compress', 'compress', 'Kecilkan ukuran PDF', 'Untuk unggahan yang dibatasi ukurannya'],
      ['sign', 'sign', 'Tanda tangan', 'Bubuhkan tanda tangan atau paraf'],
      ['toimg', 'image', 'PDF ke gambar (JPG)', 'Halaman PDF jadi foto JPG untuk dibagikan'],
      ['totxt', 'text', 'Ekstrak teks (.txt)', 'Ambil teks PDF jadi berkas teks'],
      ['form', 'list', 'Isi formulir', 'Isi kolom formulir PDF (teks, centang, pilihan)'],
      ['write', 'text', 'Tulis di halaman', 'Tambah teks, tanggal, centang, atau silang'],
      ['numbers', 'numbers', 'Nomor halaman', 'Tambahkan nomor di setiap halaman'],
      ['img', 'image', 'Gambar ke PDF', 'Foto/gambar dari galeri jadi PDF'],
      ['flip', 'book', 'Buat flipbook', 'PDF, Word, PowerPoint, atau gambar jadi buku digital HTML'],
      ['scan', 'camera', 'Pindai dokumen', 'Foto kertas, diluruskan otomatis']
    ];
    const b = B.openSheet('Alat PDF', items.map(([k, i, t, d]) => '<button class="menu-i" data-k="' + k + '">' + ic(i) + '<span>' + escH(t) + '<small>' + escH(d) + '</small></span></button>').join('') +
      '<p class="about-p" style="font-size:12.5px;margin-top:10px">Semua diproses di HP. Berkas asli tidak diubah; hasilnya disimpan sebagai PDF baru.</p>');
    b.onclick = e => { const k = (e.target.closest('[data-k]') || {}).dataset; if (!k) return; B.closeSheet(); run(k.k); };
  }
  async function run(k, preset) {
    try {
      if (k === 'scan') return scanner();
      if (k === 'img') return scanner({ gallery: true });
      if (k === 'flip') { const src = preset || await pickDoc(); if (!src || !src.length) return; await B.loadScript('flip-make.js'); await B.loadScript('flipbook.js'); return Flipbook.open(src); }
      const files = preset || await pickPdfs(k === 'merge', k === 'merge' ? 'Pilih PDF yang digabung (urut sesuai ketukan)' : null);
      if (!files || !files.length) return;
      if (k === 'merge') return mergeTool(files);
      if (k === 'pages') return pagesTool(files[0]);
      if (k === 'compress') return compressTool(files[0]);
      if (k === 'sign') return signTool(files[0]);
      if (k === 'numbers') return numbersTool(files[0]);
      if (k === 'toimg') return toImgTool(files[0]);
      if (k === 'totxt') return toTxtTool(files[0]);
      if (k === 'hlsave') return hlSaveTool(files[0]);
      if (k === 'form') return formTool(files[0]);
      if (k === 'write') return writeTool(files[0]);
    } catch (e) { B.busy(false); console.error(e); B.toast('Gagal: ' + (e.message || e), 4000); }
  }

  /* ---------- Gabung ---------- */
  function mergeTool(files) {
    const list = files.slice();
    push({ title: 'Gabung PDF', sub: list.length + ' berkas', render(body, foot) {
      const draw = () => {
        body.innerHTML = '<p class="t-note">Urutan berkas di bawah menjadi urutan di PDF gabungan.</p><div class="mg-list">' + list.map((f, i) => '<div class="mg-row"><span class="ft pdf sm">PDF</span><span class="mg-n">' + (i + 1) + '. ' + escH(f.name) + '<small>' + B.fmtSize(f.blob.size) + '</small></span>' +
          '<button class="ib" data-up="' + i + '"' + (i ? '' : ' disabled') + '>' + ic('up') + '</button><button class="ib" data-dn="' + i + '"' + (i < list.length - 1 ? '' : ' disabled') + '>' + ic('down') + '</button><button class="ib" data-rm="' + i + '">' + ic('close') + '</button></div>').join('') + '</div>' +
          '<button class="btn ghost" id="mgAdd" style="margin:12px 14px">' + ic('plus') + 'Tambah PDF</button>';
        B.paintIcons(body); setSub(list.length + ' berkas');
        body.querySelectorAll('[data-up]').forEach(x => x.onclick = () => { const i = +x.dataset.up; [list[i - 1], list[i]] = [list[i], list[i - 1]]; draw(); });
        body.querySelectorAll('[data-dn]').forEach(x => x.onclick = () => { const i = +x.dataset.dn; [list[i + 1], list[i]] = [list[i], list[i + 1]]; draw(); });
        body.querySelectorAll('[data-rm]').forEach(x => x.onclick = () => { list.splice(+x.dataset.rm, 1); draw(); });
        body.querySelector('#mgAdd').onclick = async () => { const more = await pickPdfs(true, 'Tambah PDF'); if (more) { list.push(...more); draw(); } };
        footButtons(foot, [{ label: 'Gabungkan', icon: 'merge', primary: true, disabled: list.length < 2, fn: go }]);
      };
      const go = async () => {
        try {
          B.busy(true, 'Menggabungkan…'); const PDFLib = await lib(); const out = await PDFLib.PDFDocument.create();
          for (const f of list) { const src = await loadPdf(PDFLib, f.blob); const pages = await out.copyPages(src, src.getPageIndices()); pages.forEach(p => out.addPage(p)); }
          const bytes = await out.save(); B.busy(false);
          await saveOut(bytes, 'Gabungan ' + baseName(list[0].name) + (list.length > 1 ? ' dkk' : '') + '.pdf');
        } catch (e) { B.busy(false); B.toast('Gagal menggabungkan: ' + (e.message || e), 4500); }
      };
      draw();
    } });
  }

  /* ---------- Atur halaman: ambil, hapus, putar, urutkan ---------- */
  async function pagesTool(f) {
    B.busy(true, 'Membaca halaman…');
    const pdf = await openPdfjs(f.blob); const N = pdf.numPages; B.busy(false);
    const pages = Array.from({ length: N }, (_, i) => ({ i, rot: 0, sel: false }));
    const thumbs = new Map();
    push({ title: 'Atur halaman', sub: f.name, onClose: () => pdf.destroy(), render(body, foot) {
      const grid = document.createElement('div'); grid.className = 'pg-grid'; body.innerHTML = '<p class="t-note">Ketuk halaman untuk memilih. Lalu putar, geser, hapus, atau simpan halaman terpilih saja.</p>'; body.appendChild(grid);
      const io = new IntersectionObserver(es => es.forEach(async en => {
        if (!en.isIntersecting) return; const el = en.target, p = pages[+el.dataset.k]; io.unobserve(el);
        if (!thumbs.has(p.i)) { try { const r = await renderPage(pdf, p.i, 220); thumbs.set(p.i, r.canvas.toDataURL('image/jpeg', 0.7)); } catch (e) {} }
        const im = el.querySelector('img'); if (im && thumbs.get(p.i)) im.src = thumbs.get(p.i);
      }), { root: body, rootMargin: '300px' });
      const draw = () => {
        io.disconnect();
        grid.innerHTML = pages.map((p, k) => '<button class="pg-t' + (p.sel ? ' on' : '') + '" data-k="' + k + '"><span class="pg-img" style="transform:rotate(' + p.rot + 'deg)"><img alt="" src="' + (thumbs.get(p.i) || '') + '"></span><span class="pg-n">' + (p.i + 1) + (p.rot ? ' ↻' + p.rot + '°' : '') + '</span>' + (p.sel ? '<span class="pg-ck">' + ic('check') + '</span>' : '') + '</button>').join('');
        B.paintIcons(grid);
        grid.querySelectorAll('.pg-t').forEach(el => { io.observe(el); el.onclick = () => { const p = pages[+el.dataset.k]; p.sel = !p.sel; draw(); }; });
        const ns = pages.filter(p => p.sel).length;
        setSub(pages.length + ' halaman' + (ns ? ' · ' + ns + ' dipilih' : ''));
        footButtons(foot, [
          { label: ns ? 'Putar' : 'Putar semua', icon: 'rotate', fn: () => { pages.forEach(p => { if (p.sel || !ns) p.rot = (p.rot + 90) % 360; }); draw(); } },
          { label: 'Geser', icon: 'left', disabled: !ns, fn: () => { for (let k = 1; k < pages.length; k++) if (pages[k].sel && !pages[k - 1].sel) [pages[k - 1], pages[k]] = [pages[k], pages[k - 1]]; draw(); } },
          { label: 'Hapus', icon: 'trash', disabled: !ns || ns === pages.length, fn: () => { for (let k = pages.length - 1; k >= 0; k--) if (pages[k].sel) pages.splice(k, 1); draw(); } },
          { label: 'Simpan', icon: 'check', primary: true, fn: () => save(ns ? pages.filter(p => p.sel) : pages, ns) }
        ]);
      };
      const save = async (list, onlySel) => {
        try {
          B.busy(true, 'Menyimpan…'); const PDFLib = await lib(); const src = await loadPdf(PDFLib, f.blob), out = await PDFLib.PDFDocument.create();
          const cp = await out.copyPages(src, list.map(p => p.i));
          cp.forEach((pg, k) => { const r = list[k].rot; if (r) pg.setRotation(PDFLib.degrees((pg.getRotation().angle + r) % 360)); out.addPage(pg); });
          const bytes = await out.save(); B.busy(false);
          const nums = list.map(p => p.i + 1);
          await saveOut(bytes, baseName(f.name) + (onlySel ? ' (hal ' + rangeText(nums) + ')' : ' (diatur)') + '.pdf');
        } catch (e) { B.busy(false); B.toast('Gagal menyimpan: ' + (e.message || e), 4500); }
      };
      draw();
    } });
  }
  function rangeText(nums) {
    const out = []; let a = nums[0], b = a;
    for (let k = 1; k <= nums.length; k++) { if (nums[k] === b + 1) b = nums[k]; else { out.push(a === b ? a : a + '-' + b); a = b = nums[k]; } }
    const t = out.join(','); return t.length > 30 ? nums.length + ' halaman' : t;
  }

  /* ---------- Kecilkan ukuran: halaman dirender ulang sebagai JPEG ---------- */
  function compressTool(f) {
    const levels = [
      { k: 'ringan', t: 'Ringan', d: 'Tajam, cocok untuk dicetak (±150 dpi)', dpi: 150, q: 0.75 },
      { k: 'sedang', t: 'Sedang', d: 'Seimbang untuk unggahan (±110 dpi)', dpi: 110, q: 0.62 },
      { k: 'kuat', t: 'Kuat', d: 'Sekecil mungkin, teks masih terbaca (±80 dpi)', dpi: 80, q: 0.5 }
    ];
    let lv = levels[1], gray = false;
    push({ title: 'Kecilkan ukuran PDF', sub: f.name + ' · ' + B.fmtSize(f.blob.size), render(body, foot) {
      body.innerHTML = '<div class="t-pad"><div class="radio-l">' + levels.map(l => '<label><input type="radio" name="cl" value="' + l.k + '"' + (l === lv ? ' checked' : '') + '><span><b>' + l.t + '</b><small>' + l.d + '</small></span></label>').join('') + '</div>' +
        '<label class="ck-l"><input type="checkbox" id="cGray"> Hitam-putih (abu-abu), lebih kecil lagi</label>' +
        '<p class="t-note">Halaman disimpan ulang sebagai gambar: teksnya tidak bisa dipilih/dicari lagi di PDF hasil. Berkas asli tetap ada.</p><div id="cRes"></div></div>';
      body.querySelectorAll('input[name=cl]').forEach(r => r.onchange = () => { lv = levels.find(l => l.k === r.value); });
      body.querySelector('#cGray').onchange = e => { gray = e.target.checked; };
      footButtons(foot, [{ label: 'Kecilkan', icon: 'compress', primary: true, fn: go }]);
      async function go() {
        let pdf;
        try {
          B.busy(true, 'Mengecilkan…'); const PDFLib = await lib(); pdf = await openPdfjs(f.blob); const out = await PDFLib.PDFDocument.create();
          for (let i = 0; i < pdf.numPages; i++) {
            $('#busyT').textContent = 'Mengecilkan halaman ' + (i + 1) + ' / ' + pdf.numPages + '…';
            const page = await pdf.getPage(i + 1), v1 = page.getViewport({ scale: 1 });
            const r = await renderPage(pdf, i, Math.min(3000, v1.width * lv.dpi / 72));
            if (gray) toGray(r.canvas);
            const jpg = await new Promise(res => r.canvas.toBlob(res, 'image/jpeg', lv.q));
            const img = await out.embedJpg(new Uint8Array(await jpg.arrayBuffer()));
            const pg = out.addPage([v1.width, v1.height]); pg.drawImage(img, { x: 0, y: 0, width: v1.width, height: v1.height });
            r.canvas.width = 0;
          }
          const bytes = await out.save(); B.busy(false); pdf.destroy();
          if (bytes.byteLength >= f.blob.size * 0.95) { body.querySelector('#cRes').innerHTML = '<div class="notice">Hasilnya (' + B.fmtSize(bytes.byteLength) + ') tidak lebih kecil dari aslinya (' + B.fmtSize(f.blob.size) + '). PDF ini sudah ringkas; coba tingkat <b>Kuat</b> atau hitam-putih.</div>'; return; }
          B.toast(B.fmtSize(f.blob.size) + ' → ' + B.fmtSize(bytes.byteLength) + ' (' + Math.round(100 - bytes.byteLength / f.blob.size * 100) + '% lebih kecil)', 4000);
          await saveOut(bytes, baseName(f.name) + ' (kecil).pdf');
        } catch (e) { B.busy(false); if (pdf) pdf.destroy(); B.toast('Gagal: ' + (e.message || e), 4500); }
      }
    } });
  }
  function toGray(c) { const x = c.getContext('2d'), d = x.getImageData(0, 0, c.width, c.height), a = d.data; for (let i = 0; i < a.length; i += 4) { const g = a[i] * 0.299 + a[i + 1] * 0.587 + a[i + 2] * 0.114; a[i] = a[i + 1] = a[i + 2] = g; } x.putImageData(d, 0, 0); }

  /* ---------- Penempatan di halaman PDF, memperhitungkan /Rotate ----------
     (vx, vy) = titik pada halaman seperti terlihat (pt, dari kiri-atas) → koordinat PDF + sudut gambar/tulisan */
  function visToPdf(page, vx, vy) {
    const b = page.getCropBox(), r = ((page.getRotation().angle % 360) + 360) % 360;
    if (r === 90) return { x: b.x + vy, y: b.y + vx, rot: 90 };
    if (r === 180) return { x: b.x + b.width - vx, y: b.y + vy, rot: 180 };
    if (r === 270) return { x: b.x + b.width - vy, y: b.y + b.height - vx, rot: 270 };
    return { x: b.x + vx, y: b.y + b.height - vy, rot: 0 };
  }
  function visSize(page) { const b = page.getCropBox(), r = ((page.getRotation().angle % 360) + 360) % 360; return r === 90 || r === 270 ? [b.height, b.width] : [b.width, b.height]; }

  /* ---------- Nomor halaman ---------- */
  function numbersTool(f) {
    const st = { pos: 'bc', fmt: 'n', start: 1, from: 1, size: 11 };
    push({ title: 'Nomor halaman', sub: f.name, render(body, foot) {
      const opt = (name, v, t) => '<label><input type="radio" name="' + name + '" value="' + v + '"' + (st[name] === v ? ' checked' : '') + '><span><b>' + t + '</b></span></label>';
      body.innerHTML = '<div class="t-pad"><h4 class="mk-h">Letak</h4><div class="radio-l row3">' + opt('pos', 'bc', 'Bawah tengah') + opt('pos', 'br', 'Bawah kanan') + opt('pos', 'tr', 'Atas kanan') + '</div>' +
        '<h4 class="mk-h">Bentuk</h4><div class="radio-l row3">' + opt('fmt', 'n', '1') + opt('fmt', 'dash', '- 1 -') + opt('fmt', 'of', 'Halaman 1 dari N') + '</div>' +
        '<div class="row2"><label class="field"><span>Mulai dari angka</span><input id="nStart" type="number" inputmode="numeric" value="1" min="0"></label><label class="field"><span>Mulai di halaman</span><input id="nFrom" type="number" inputmode="numeric" value="1" min="1"></label></div>' +
        '<label class="field"><span>Ukuran huruf</span><input id="nSize" type="number" inputmode="numeric" value="11" min="6" max="30"></label>' +
        '<p class="t-note">Contoh: mulai di halaman 2 dengan angka 1 bila halaman pertama adalah sampul.</p></div>';
      body.querySelectorAll('input[type=radio]').forEach(r => r.onchange = () => { st[r.name] = r.value; });
      footButtons(foot, [{ label: 'Tambahkan nomor', icon: 'numbers', primary: true, fn: go }]);
      async function go() {
        try {
          st.start = parseInt(body.querySelector('#nStart').value, 10) || 0; st.from = Math.max(1, parseInt(body.querySelector('#nFrom').value, 10) || 1); st.size = Math.min(30, Math.max(6, parseInt(body.querySelector('#nSize').value, 10) || 11));
          B.busy(true, 'Menambahkan nomor…'); const PDFLib = await lib(); const doc = await loadPdf(PDFLib, f.blob);
          const font = await doc.embedFont(PDFLib.StandardFonts.Helvetica), pages = doc.getPages(), total = pages.length - st.from + st.start;
          pages.forEach((page, k) => {
            if (k + 1 < st.from) return;
            const n = k + 1 - st.from + st.start, txt = st.fmt === 'dash' ? '- ' + n + ' -' : st.fmt === 'of' ? 'Halaman ' + n + ' dari ' + total : String(n);
            const [W, H] = visSize(page), tw = font.widthOfTextAtSize(txt, st.size), m = 28;
            const vx = st.pos === 'bc' ? (W - tw) / 2 : W - m - tw, vy = st.pos === 'tr' ? m + st.size : H - m;
            const p = visToPdf(page, vx, vy);
            page.drawText(txt, { x: p.x, y: p.y, size: st.size, font, color: PDFLib.rgb(0.1, 0.1, 0.1), rotate: PDFLib.degrees(p.rot) });
          });
          const bytes = await doc.save(); B.busy(false);
          await saveOut(bytes, baseName(f.name) + ' (bernomor).pdf');
        } catch (e) { B.busy(false); B.toast('Gagal: ' + (e.message || e), 4500); }
      }
    } });
  }

  /* ---------- Pilihan halaman: "1-3, 5" → [0,1,2,4]; kosong/"semua" → semua ---------- */
  function parseRange(str, N) {
    const s = String(str || '').trim().toLowerCase(); if (!s || s === 'semua') return Array.from({ length: N }, (_, i) => i);
    const set = new Set();
    for (const part of s.split(/[,;\s]+/)) {
      const m = /^(\d+)(?:\s*[-–]\s*(\d+))?$/.exec(part); if (!m) throw new Error('Format halaman tidak dikenali: "' + part + '". Contoh: 1-3, 5');
      let a = +m[1], b = m[2] ? +m[2] : a; if (a > b) [a, b] = [b, a];
      for (let i = Math.max(1, a); i <= Math.min(N, b); i++) set.add(i - 1);
    }
    if (!set.size) throw new Error('Tidak ada halaman yang cocok (dokumen ini ' + N + ' halaman)');
    return [...set].sort((x, y) => x - y);
  }
  const jpegOf = (c, q) => new Promise(res => c.toBlob(res, 'image/jpeg', q));

  /* ---------- PDF ke gambar (JPG) ---------- */
  async function toImgTool(f) {
    B.busy(true, 'Membaca halaman…'); const pdf = await openPdfjs(f.blob); const N = pdf.numPages; B.busy(false);
    const levels = [
      { k: 'hemat', t: 'Hemat', d: 'Ringan untuk dikirim (±100 dpi)', dpi: 100, q: 0.75 },
      { k: 'standar', t: 'Standar', d: 'Jelas dibaca di layar (±150 dpi)', dpi: 150, q: 0.85 },
      { k: 'tajam', t: 'Tajam', d: 'Untuk dicetak (±200 dpi)', dpi: 200, q: 0.9 }
    ];
    let lv = levels[1]; const MAXP = 40;
    push({ title: 'PDF ke gambar (JPG)', sub: f.name + ' · ' + N + ' halaman', onClose: () => pdf.destroy(), render(body, foot) {
      body.innerHTML = '<div class="t-pad"><label class="field"><span>Halaman (kosongkan = semua)</span><input id="iRng" type="text" inputmode="text" placeholder="mis. 1-3, 5" value="' + (N > MAXP ? '1-' + MAXP : '') + '"></label>' +
        '<div class="radio-l">' + levels.map(l => '<label><input type="radio" name="il" value="' + l.k + '"' + (l === lv ? ' checked' : '') + '><span><b>' + l.t + '</b><small>' + l.d + '</small></span></label>').join('') + '</div>' +
        '<p class="t-note">Setiap halaman menjadi satu gambar JPG, lalu dibuka lembar Bagikan (simpan ke galeri/File Manager atau kirim lewat WhatsApp). Paling banyak ' + MAXP + ' halaman sekali proses. Berkas PDF asli tidak diubah.</p></div>';
      body.querySelectorAll('input[name=il]').forEach(r => r.onchange = () => { lv = levels.find(l => l.k === r.value); });
      footButtons(foot, [{ label: 'Buat gambar', icon: 'image', primary: true, fn: go }]);
      async function go() {
        try {
          const idx = parseRange(body.querySelector('#iRng').value, N);
          if (idx.length > MAXP) { B.toast('Paling banyak ' + MAXP + ' halaman sekali proses. Pilih rentang lebih kecil.', 4000); return; }
          const files = [], pad = String(N).length;
          B.busy(true, 'Membuat gambar…');
          for (let k = 0; k < idx.length; k++) {
            B.busy(true, 'Membuat gambar ' + (k + 1) + ' / ' + idx.length + '…'); await sleep(16);
            const page = await pdf.getPage(idx[k] + 1), v1 = page.getViewport({ scale: 1 });
            const r = await renderPage(pdf, idx[k], Math.min(3600, v1.width * lv.dpi / 72));
            const blob = await jpegOf(r.canvas, lv.q); r.canvas.width = 0;
            files.push({ blob, name: baseName(f.name).replace(/[\\/:*?"<>|]+/g, '_') + '-hal' + String(idx[k] + 1).padStart(pad, '0') + '.jpg' });
          }
          B.busy(false);
          const res = await window.Native.shareMany(files);
          if (res === 'downloaded') B.toast(files.length + ' gambar diunduh', 3500);
        } catch (e) { B.busy(false); B.toast('Gagal: ' + (e.message || e), 4500); }
      }
    } });
  }

  /* ---------- Ekstrak teks ke berkas .txt ---------- */
  function textOfItems(items) {
    let out = '', lastY = null;
    for (const it of items) {
      if (it.str === undefined) continue;
      if (it.str === '') { if (it.hasEOL && out && !out.endsWith('\n')) out += '\n'; lastY = null; continue; } // penanda akhir baris
      const y = it.transform[5], h = Math.abs(it.transform[3]) || it.height || 8;
      if (lastY !== null && Math.abs(y - lastY) > h * 0.5 && out && !out.endsWith('\n')) out += '\n';
      out += it.str; lastY = y;
      if (it.hasEOL) { out += '\n'; lastY = null; }
    }
    return out.replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim();
  }
  async function toTxtTool(f) {
    B.busy(true, 'Membaca…'); const pdf = await openPdfjs(f.blob); const N = pdf.numPages; B.busy(false);
    push({ title: 'Ekstrak teks (.txt)', sub: f.name + ' · ' + N + ' halaman', onClose: () => pdf.destroy(), render(body, foot) {
      body.innerHTML = '<div class="t-pad"><label class="field"><span>Halaman (kosongkan = semua)</span><input id="tRng" type="text" placeholder="mis. 1-3, 5"></label>' +
        '<label class="ck-l"><input type="checkbox" id="tMark" checked> Beri penanda "— Halaman N —"</label>' +
        '<p class="t-note">Teks diambil dari lapisan teks PDF dan dibuka sebagai berkas .txt di BacaPDF (bisa dibagikan atau disalin). PDF hasil pindaian berupa gambar tidak punya teks. Berkas PDF asli tidak diubah.</p></div>';
      footButtons(foot, [{ label: 'Ekstrak teks', icon: 'text', primary: true, fn: go }]);
      async function go() {
        try {
          const idx = parseRange(body.querySelector('#tRng').value, N), mark = body.querySelector('#tMark').checked;
          B.busy(true, 'Mengambil teks…'); const parts = []; let chars = 0;
          for (let k = 0; k < idx.length; k++) {
            if (k % 5 === 0) { B.busy(true, 'Mengambil teks halaman ' + (idx[k] + 1) + '…'); await sleep(8); }
            const page = await pdf.getPage(idx[k] + 1), tc = await page.getTextContent(), t = textOfItems(tc.items); chars += t.length;
            parts.push((mark ? '— Halaman ' + (idx[k] + 1) + ' —\n\n' : '') + (t || (mark ? '(tidak ada teks)' : '')));
          }
          B.busy(false);
          if (chars < 10) { body.querySelector('.t-pad').insertAdjacentHTML('beforeend', '<div class="notice">Tidak ada teks yang bisa diambil: PDF ini kemungkinan hasil pindaian (gambar).</div>'); return; }
          await saveOut(parts.join('\n\n') + '\n', baseName(f.name) + ' (teks).txt', 'text/plain');
        } catch (e) { B.busy(false); B.toast('Gagal: ' + (e.message || e), 4500); }
      }
    } });
  }

  /* ---------- Simpan stabilo ke dalam PDF (PDF baru; asli tidak diubah) ---------- */
  async function hlSaveTool(f) {
    const hl = (f.marks && f.marks.hl) || [];
    if (!hl.length) { B.toast('Belum ada stabilo di dokumen ini'); return; }
    try {
      B.busy(true, 'Menyimpan stabilo…'); const PDFLib = await lib(); const doc = await loadPdf(PDFLib, f.blob), pages = doc.getPages(); let n = 0;
      hl.forEach(h => {
        const page = pages[h.p]; if (!page) return; const [W, H] = visSize(page);
        h.rects.forEach(r => {
          const a = visToPdf(page, r[0] * W, r[1] * H), b = visToPdf(page, (r[0] + r[2]) * W, (r[1] + r[3]) * H);
          page.drawRectangle({ x: Math.min(a.x, b.x), y: Math.min(a.y, b.y), width: Math.abs(a.x - b.x), height: Math.abs(a.y - b.y), color: PDFLib.rgb(1, 0.84, 0), blendMode: PDFLib.BlendMode.Multiply, opacity: 0.9 });
          n++;
        });
      });
      const bytes = await doc.save(); B.busy(false);
      B.toast(hl.length + ' stabilo disimpan ke PDF baru', 3000);
      await saveOut(bytes, baseName(f.name) + ' (stabilo).pdf');
    } catch (e) { B.busy(false); B.toast('Gagal: ' + (e.message || e), 4500); }
  }

  /* ---------- Isi formulir PDF (kolom AcroForm: teks, kotak centang, pilihan) ---------- */
  async function formTool(f) {
    B.busy(true, 'Membaca formulir…'); let PDFLib, doc, form, items;
    try {
      PDFLib = await lib(); doc = await loadPdf(PDFLib, f.blob); form = doc.getForm();
      items = form.getFields().map(fl => {
        if (fl.isReadOnly && fl.isReadOnly()) return null;
        if (fl instanceof PDFLib.PDFTextField) return { fl, name: fl.getName(), kind: 'text', multi: fl.isMultiline(), value: fl.getText() || '' };
        if (fl instanceof PDFLib.PDFCheckBox) return { fl, name: fl.getName(), kind: 'check', value: fl.isChecked() };
        if (fl instanceof PDFLib.PDFRadioGroup) return { fl, name: fl.getName(), kind: 'choice', options: fl.getOptions(), value: fl.getSelected() || '' };
        if (fl instanceof PDFLib.PDFDropdown) return { fl, name: fl.getName(), kind: 'choice', options: fl.getOptions(), value: (fl.getSelected() || [])[0] || '' };
        return null;
      }).filter(Boolean);
    } catch (e) { B.busy(false); throw e; }
    B.busy(false);
    if (!items.length) { B.toast('PDF ini tidak punya kolom formulir yang bisa diisi. Pakai "Tulis di halaman" untuk menambah teks atau centang.', 5500); return; }
    items.forEach(it => { it.orig = it.value; });
    push({ title: 'Isi formulir', sub: f.name + ' · ' + items.length + ' kolom', render(body, foot) {
      const row = (it, i) => it.kind === 'check'
        ? '<label class="ck-l fm-row" data-n="' + escH(it.name.toLowerCase()) + '"><input type="checkbox" data-i="' + i + '"' + (it.value ? ' checked' : '') + '> ' + escH(it.name) + '</label>'
        : it.kind === 'choice'
          ? '<label class="field fm-row" data-n="' + escH(it.name.toLowerCase()) + '"><span>' + escH(it.name) + '</span><select data-i="' + i + '"><option value="">(kosong)</option>' + it.options.map(o => '<option' + (o === it.value ? ' selected' : '') + '>' + escH(o) + '</option>').join('') + '</select></label>'
          : '<label class="field fm-row" data-n="' + escH(it.name.toLowerCase()) + '"><span>' + escH(it.name) + '</span>' + (it.multi ? '<textarea rows="3" data-i="' + i + '">' + escH(it.value) + '</textarea>' : '<input type="text" data-i="' + i + '" value="' + escH(it.value) + '">') + '</label>';
      body.innerHTML = '<div class="t-pad">' + (items.length > 8 ? '<label class="field"><span>Cari kolom</span><input id="fmQ" type="search" placeholder="nama kolom"></label>' : '') + items.map(row).join('') +
        '<label class="ck-l"><input type="checkbox" id="fmFlat"> Kunci isian (tidak bisa diubah lagi, tampil sama di semua aplikasi)</label>' +
        '<p class="t-note">Berkas asli tidak diubah; hasilnya disimpan sebagai PDF baru. Formulir jenis XFA tidak didukung.</p></div>';
      body.addEventListener('input', e => { const el = e.target.closest('[data-i]'); if (!el) return; const it = items[+el.dataset.i]; it.value = it.kind === 'check' ? el.checked : el.value; });
      body.addEventListener('change', e => { const el = e.target.closest('[data-i]'); if (!el) return; const it = items[+el.dataset.i]; it.value = it.kind === 'check' ? el.checked : el.value; });
      const q = body.querySelector('#fmQ'); if (q) q.oninput = () => { const s = q.value.trim().toLowerCase(); body.querySelectorAll('.fm-row').forEach(r => { r.hidden = !!s && !r.dataset.n.includes(s); }); };
      footButtons(foot, [{ label: 'Simpan PDF', icon: 'check', primary: true, fn: go }]);
      async function go() {
        const bad = [];
        try {
          B.busy(true, 'Menyimpan…');
          items.forEach(it => {
            if (it.value === it.orig) return;
            try {
              if (it.kind === 'text') {
                if (it.multi) { // ukuran huruf "otomatis" (0) di kolom banyak baris dihitung terlalu besar: pakai 11
                  try { const da = it.fl.acroField.getDefaultAppearance() || '', m = /([\d.]+)\s+Tf/.exec(da); if (!m || parseFloat(m[1]) === 0) it.fl.setFontSize(11); } catch (e) { /* biarkan */ }
                }
                it.fl.setText(it.value || undefined);
              }
              else if (it.kind === 'check') { if (it.value) it.fl.check(); else it.fl.uncheck(); }
              else if (it.value) it.fl.select(it.value); else it.fl.clear();
            } catch (e) { bad.push(it.name); }
          });
          try { form.updateFieldAppearances(); } catch (e) { /* tetap simpan */ }
          if (body.querySelector('#fmFlat').checked) form.flatten();
          const bytes = await doc.save(); B.busy(false);
          if (bad.length) B.toast('Kolom ini tidak bisa diisi (karakter tidak didukung): ' + bad.slice(0, 3).join(', '), 5000);
          await saveOut(bytes, baseName(f.name) + ' (terisi).pdf');
        } catch (e) { B.busy(false); B.toast('Gagal: ' + (e.message || e), 4500); }
      }
    } });
  }

  /* ---------- Tulis di halaman: teks, tanggal, centang, silang ---------- */
  async function writeTool(f) {
    B.busy(true, 'Membuka…'); const pdf = await openPdfjs(f.blob); B.busy(false);
    const N = pdf.numPages; let pi = 0;
    const items = [], dims = {}; let mode = 'text', color = '#111111', active = null, lastText = '';
    const defSize = { text: 14, date: 14, check: 18, cross: 18 };
    const COLORS = ['#111111', '#0b3d91', '#c00000'];
    const MODES = [['text', 'Teks'], ['date', 'Tanggal'], ['check', '✓'], ['cross', '✗']];
    const SVG = { check: '<svg viewBox="0 0 100 100" preserveAspectRatio="none"><path d="M15 55 L40 80 L85 20" fill="none" stroke="currentColor" stroke-width="12" stroke-linecap="round" stroke-linejoin="round"/></svg>', cross: '<svg viewBox="0 0 100 100" preserveAspectRatio="none"><path d="M20 20 L80 80 M80 20 L20 80" fill="none" stroke="currentColor" stroke-width="12" stroke-linecap="round"/></svg>' };
    const today = () => new Date().toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' });
    push({ title: 'Tulis di halaman', sub: f.name, onClose: () => pdf.destroy(), render(body, foot) {
      body.innerHTML = '<p class="t-note">Pilih jenis di bawah, lalu ketuk tempatnya di halaman. Geser untuk memindah; ketuk dua kali teks untuk mengubahnya.</p><div class="sg-stage" id="sgStage"><canvas id="sgPage"></canvas></div>' +
        '<div class="sg-bar"><button class="ib" id="sgPrev">' + ic('left') + '</button><span id="sgPn"></span><button class="ib" id="sgNext">' + ic('right') + '</button></div>' +
        '<div class="cr-filters" id="wrModes">' + MODES.map(([k, t]) => '<button data-m="' + k + '" class="' + (k === mode ? 'on' : '') + '">' + t + '</button>').join('') + '</div>' +
        '<div class="sg-tools" style="padding:0 14px"><span>Warna</span>' + COLORS.map(c => '<button class="sg-c' + (c === color ? ' on' : '') + '" data-c="' + c + '" style="background:' + c + '"></button>').join('') + '<label class="sg-sz">Ukuran <input type="range" id="wrSize" min="8" max="60" value="' + defSize[mode] + '"></label></div>';
      const stage = body.querySelector('#sgStage'), cvs = body.querySelector('#sgPage');
      const pxPerPt = () => cvs.getBoundingClientRect().width / dims[pi][0];
      const showPage = async () => {
        body.querySelector('#sgPn').textContent = 'Halaman ' + (pi + 1) + ' / ' + N;
        const page = await pdf.getPage(pi + 1), v1 = page.getViewport({ scale: 1 }); dims[pi] = [v1.width, v1.height];
        const w = Math.min(900, stage.clientWidth || 360), r = await renderPage(pdf, pi, w * Math.min(2, window.devicePixelRatio || 1));
        cvs.width = r.canvas.width; cvs.height = r.canvas.height; cvs.getContext('2d').drawImage(r.canvas, 0, 0); cvs.style.width = w + 'px'; cvs.style.height = (w * r.canvas.height / r.canvas.width) + 'px';
        drawMarks();
      };
      const sizeSlider = body.querySelector('#wrSize');
      const upd = () => footButtons(foot, [{ label: 'Hapus semua', icon: 'trash', disabled: !items.length, fn: () => { items.length = 0; active = null; drawMarks(); upd(); } },
        { label: 'Simpan PDF' + (items.length ? ' (' + items.length + ')' : ''), icon: 'check', primary: true, disabled: !items.length, fn: save }]);
      const editText = async m => { const t = await B.ask('Ubah teks', 'Teks', { value: m.text, ok: 'Simpan' }); if (t != null && t.trim()) { m.text = t; lastText = t; drawMarks(); } };
      function drawMarks() {
        stage.querySelectorAll('.sg-mark').forEach(x => x.remove()); if (!dims[pi]) return;
        const [Wp, Hp] = dims[pi], k = pxPerPt();
        items.filter(m => m.p === pi).forEach(m => {
          const el = document.createElement('div'); el.className = 'sg-mark wr-it' + (m === active ? ' on' : '');
          el.style.left = (m.x * 100) + '%'; el.style.top = (m.y * 100) + '%'; el.style.color = m.color;
          if (m.k === 'text') { el.classList.add('wr-txt'); el.style.fontSize = (m.size * k) + 'px'; el.textContent = m.text; }
          else { el.style.width = (m.size / Wp * 100) + '%'; el.style.height = (m.size / Hp * 100) + '%'; el.innerHTML = SVG[m.k]; }
          const x = document.createElement('button'); x.className = 'sg-x'; x.textContent = '×'; x.setAttribute('aria-label', 'Hapus');
          x.onclick = ev => { ev.stopPropagation(); items.splice(items.indexOf(m), 1); active = null; drawMarks(); upd(); };
          el.appendChild(x);
          let st0 = null, lastTap = 0;
          el.onpointerdown = ev => {
            if (ev.target.closest('.sg-x')) return; ev.stopPropagation(); active = m; el.setPointerCapture(ev.pointerId);
            const r = stage.getBoundingClientRect(); st0 = { x: ev.clientX, y: ev.clientY, mx: m.x, my: m.y, W: r.width, H: cvs.getBoundingClientRect().height };
            stage.querySelectorAll('.sg-mark').forEach(y => y.classList.toggle('on', y === el)); sizeSlider.value = m.size;
            const now = Date.now(); if (m.k === 'text' && now - lastTap < 350) { st0 = null; editText(m); } lastTap = now;
          };
          el.onpointermove = ev => { if (!st0) return; const ww = el.offsetWidth / st0.W, hh = el.offsetHeight / st0.H; m.x = Math.min(1 - ww, Math.max(0, st0.mx + (ev.clientX - st0.x) / st0.W)); m.y = Math.min(1 - hh, Math.max(0, st0.my + (ev.clientY - st0.y) / st0.H)); el.style.left = (m.x * 100) + '%'; el.style.top = (m.y * 100) + '%'; };
          el.onpointerup = () => { st0 = null; };
          stage.appendChild(el);
        });
      }
      stage.onclick = async ev => {
        if (ev.target !== cvs) { return; }
        const r = cvs.getBoundingClientRect(), [Wp, Hp] = dims[pi], size = +sizeSlider.value || defSize[mode];
        let text = '';
        if (mode === 'text') { const t = await B.ask('Tulis teks', 'Teks', { value: lastText, ok: 'Tambah' }); if (t == null || !t.trim()) return; text = t; lastText = t; }
        else if (mode === 'date') text = today();
        const isTxt = mode === 'text' || mode === 'date', cx = (ev.clientX - r.left) / r.width, cy = (ev.clientY - r.top) / r.height;
        const m = { p: pi, k: isTxt ? 'text' : mode, text, size, color, x: Math.min(0.98, Math.max(0, isTxt ? cx : cx - size / Wp / 2)), y: Math.min(0.98, Math.max(0, isTxt ? cy - size * 0.5 / Hp : cy - size / Hp / 2)) };
        items.push(m); active = m; drawMarks(); upd();
      };
      body.querySelectorAll('[data-m]').forEach(b => b.onclick = () => { mode = b.dataset.m; body.querySelectorAll('[data-m]').forEach(x => x.classList.toggle('on', x === b)); if (!active) sizeSlider.value = defSize[mode]; });
      body.querySelectorAll('.sg-c').forEach(b => b.onclick = () => { color = b.dataset.c; body.querySelectorAll('.sg-c').forEach(x => x.classList.toggle('on', x === b)); if (active) { active.color = color; drawMarks(); } });
      sizeSlider.oninput = () => { if (active) { active.size = +sizeSlider.value; drawMarks(); } else defSize[mode] = +sizeSlider.value; };
      body.querySelector('#sgPrev').onclick = () => { if (pi > 0) { pi--; active = null; showPage(); } };
      body.querySelector('#sgNext').onclick = () => { if (pi < N - 1) { pi++; active = null; showPage(); } };
      async function save() {
        try {
          B.busy(true, 'Menyimpan…'); const PDFLib = await lib(); const doc = await loadPdf(PDFLib, f.blob), pages = doc.getPages();
          const font = await doc.embedFont(PDFLib.StandardFonts.Helvetica); let replaced = 0;
          const clean = s => [...s].map(ch => { try { font.encodeText(ch); return ch; } catch (e) { replaced++; return '?'; } }).join('');
          const hex = h => PDFLib.rgb(parseInt(h.slice(1, 3), 16) / 255, parseInt(h.slice(3, 5), 16) / 255, parseInt(h.slice(5, 7), 16) / 255);
          items.forEach(m => {
            const page = pages[m.p], [W, H] = visSize(page), col = hex(m.color);
            if (m.k === 'text') {
              m.text.split('\n').forEach((ln, i) => { const p = visToPdf(page, m.x * W, m.y * H + m.size * 0.8 + i * m.size * 1.2); page.drawText(clean(ln), { x: p.x, y: p.y, size: m.size, font, color: col, rotate: PDFLib.degrees(p.rot) }); });
            } else {
              const s = m.size, bx = m.x * W, by = m.y * H, P = (u, v) => visToPdf(page, bx + u * s, by + v * s), th = Math.max(1, s * 0.12);
              const seg = (a, b) => { const A = P(a[0], a[1]), Bp = P(b[0], b[1]); page.drawLine({ start: { x: A.x, y: A.y }, end: { x: Bp.x, y: Bp.y }, thickness: th, color: col, lineCap: PDFLib.LineCapStyle.Round }); };
              if (m.k === 'check') { seg([0.15, 0.55], [0.4, 0.8]); seg([0.4, 0.8], [0.85, 0.2]); } else { seg([0.2, 0.2], [0.8, 0.8]); seg([0.8, 0.2], [0.2, 0.8]); }
            }
          });
          const bytes = await doc.save(); B.busy(false);
          if (replaced) B.toast(replaced + ' karakter tidak didukung diganti "?"', 4000);
          await saveOut(bytes, baseName(f.name) + ' (ditulis).pdf');
        } catch (e) { B.busy(false); B.toast('Gagal: ' + (e.message || e), 4500); }
      }
      upd(); setTimeout(showPage, 30);
    } });
  }

  /* ---------- Tanda tangan ---------- */
  const SIG_KEY = 'bacapdf.sigs';
  const loadSigs = () => { try { return JSON.parse(localStorage.getItem(SIG_KEY) || '[]'); } catch (e) { return []; } };
  const saveSigs = a => { try { localStorage.setItem(SIG_KEY, JSON.stringify(a.slice(0, 6))); } catch (e) {} };
  function drawSignature() {
    return new Promise(res => {
      let done = false;
      const b = B.openSheet('Buat tanda tangan', '<p class="about-p">Tanda tangani di kotak dengan jari.</p><canvas id="sgPad" class="sg-pad"></canvas>' +
        '<div class="sg-tools"><span>Warna</span><button class="sg-c on" data-c="#111111" style="background:#111"></button><button class="sg-c" data-c="#0b3d91" style="background:#0b3d91"></button><button class="sg-c" data-c="#1a6b2f" style="background:#1a6b2f"></button><button class="btn ghost sm" id="sgClr">Hapus</button></div>' +
        '<div class="row"><button class="btn" id="sgOk">Simpan tanda tangan</button></div>', () => { if (!done) { done = true; res(null); } });
      const cv = b.querySelector('#sgPad'), dpr = Math.min(3, window.devicePixelRatio || 1);
      const W = cv.clientWidth || 320, H = Math.round(W * 0.45); cv.style.height = H + 'px'; cv.width = W * dpr; cv.height = H * dpr;
      const x = cv.getContext('2d'); x.scale(dpr, dpr); x.lineCap = x.lineJoin = 'round'; x.lineWidth = 2.6; let color = '#111111', drawn = false, last = null;
      const pt = e => { const r = cv.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
      cv.onpointerdown = e => { cv.setPointerCapture(e.pointerId); last = pt(e); drawn = true; };
      cv.onpointermove = e => { if (!last) return; const p = pt(e); x.strokeStyle = color; x.beginPath(); x.moveTo(last[0], last[1]); x.lineTo(p[0], p[1]); x.stroke(); last = p; };
      cv.onpointerup = cv.onpointercancel = () => { last = null; };
      b.querySelectorAll('.sg-c').forEach(el => el.onclick = () => { color = el.dataset.c; b.querySelectorAll('.sg-c').forEach(y => y.classList.toggle('on', y === el)); });
      b.querySelector('#sgClr').onclick = () => { x.clearRect(0, 0, W, H); drawn = false; };
      b.querySelector('#sgOk').onclick = () => {
        if (!drawn) { B.toast('Tanda tangan masih kosong'); return; }
        // potong ke bagian yang berisi coretan
        const d = x.getImageData(0, 0, cv.width, cv.height).data; let x0 = cv.width, y0 = cv.height, x1 = 0, y1 = 0;
        for (let yy = 0; yy < cv.height; yy++) for (let xx = 0; xx < cv.width; xx++) if (d[(yy * cv.width + xx) * 4 + 3] > 10) { if (xx < x0) x0 = xx; if (xx > x1) x1 = xx; if (yy < y0) y0 = yy; if (yy > y1) y1 = yy; }
        const pad = 6, w = x1 - x0 + 1 + pad * 2, h = y1 - y0 + 1 + pad * 2, o = document.createElement('canvas'); o.width = w; o.height = h;
        o.getContext('2d').drawImage(cv, x0 - pad, y0 - pad, w, h, 0, 0, w, h);
        const url = o.toDataURL('image/png'), sigs = loadSigs(); sigs.unshift({ url, w, h, t: Date.now() }); saveSigs(sigs);
        done = true; B.closeSheet(); res(sigs[0]);
      };
    });
  }
  function chooseSignature() {
    return new Promise(res => {
      const sigs = loadSigs(); let done = false;
      if (!sigs.length) { drawSignature().then(res); return; }
      const b = B.openSheet('Pilih tanda tangan', '<div class="sg-list">' + sigs.map((s, i) => '<div class="sg-item"><button class="sg-use" data-i="' + i + '"><img src="' + s.url + '" alt="Tanda tangan"></button><button class="ib" data-del="' + i + '" aria-label="Hapus">' + ic('trash') + '</button></div>').join('') + '</div>' +
        '<button class="menu-i" id="sgNew">' + ic('plus') + '<span>Buat tanda tangan baru</span></button><p class="about-p" style="font-size:12.5px">Tanda tangan tersimpan hanya di HP ini. Ini tanda tangan gambar, bukan tanda tangan elektronik tersertifikasi (TTE).</p>', () => { if (!done) { done = true; res(null); } });
      b.querySelectorAll('.sg-use').forEach(el => el.onclick = () => { done = true; B.closeSheet(); res(sigs[+el.dataset.i]); });
      b.querySelectorAll('[data-del]').forEach(el => el.onclick = () => { sigs.splice(+el.dataset.del, 1); saveSigs(sigs); done = true; B.closeSheet(); chooseSignature().then(res); });
      b.querySelector('#sgNew').onclick = () => { done = true; B.closeSheet(); setTimeout(() => drawSignature().then(res), 50); };
    });
  }
  async function signTool(f) {
    const sig = await chooseSignature(); if (!sig) return;
    B.busy(true, 'Membuka…'); const pdf = await openPdfjs(f.blob); B.busy(false);
    const N = pdf.numPages; let pi = N - 1; // biasanya di halaman terakhir
    const placed = []; // { p, x, y, w, h } dalam pecahan lebar/tinggi halaman terlihat
    let sigImg = new Image(); sigImg.src = sig.url;
    push({ title: 'Tanda tangan', sub: f.name, onClose: () => pdf.destroy(), render(body, foot) {
      body.innerHTML = '<p class="t-note">Ketuk tempat tanda tangan di halaman, geser untuk memindah, atur ukurannya dengan penggeser.</p><div class="sg-stage" id="sgStage"><canvas id="sgPage"></canvas></div>' +
        '<div class="sg-bar"><button class="ib" id="sgPrev">' + ic('left') + '</button><span id="sgPn"></span><button class="ib" id="sgNext">' + ic('right') + '</button><label class="sg-sz">Ukuran <input type="range" id="sgSize" min="8" max="60" value="26"></label></div>';
      const stage = body.querySelector('#sgStage'), cvs = body.querySelector('#sgPage');
      let sizePct = 26, active = null;
      const showPage = async () => {
        body.querySelector('#sgPn').textContent = 'Halaman ' + (pi + 1) + ' / ' + N;
        const w = Math.min(900, stage.clientWidth || 360), r = await renderPage(pdf, pi, w * Math.min(2, window.devicePixelRatio || 1));
        cvs.width = r.canvas.width; cvs.height = r.canvas.height; cvs.getContext('2d').drawImage(r.canvas, 0, 0); cvs.style.width = w + 'px'; cvs.style.height = (w * r.canvas.height / r.canvas.width) + 'px';
        drawMarks();
      };
      const drawMarks = () => {
        stage.querySelectorAll('.sg-mark').forEach(x => x.remove());
        placed.filter(m => m.p === pi).forEach(m => {
          const el = document.createElement('div'); el.className = 'sg-mark' + (m === active ? ' on' : '');
          el.style.cssText = 'left:' + (m.x * 100) + '%;top:' + (m.y * 100) + '%;width:' + (m.w * 100) + '%;height:' + (m.h * 100) + '%';
          el.innerHTML = '<img src="' + sig.url + '" alt=""><button class="sg-x" aria-label="Hapus">×</button>';
          el.querySelector('.sg-x').onclick = ev => { ev.stopPropagation(); placed.splice(placed.indexOf(m), 1); active = null; drawMarks(); upd(); };
          let st0 = null;
          el.onpointerdown = ev => { if (ev.target.closest('.sg-x')) return; ev.stopPropagation(); active = m; el.setPointerCapture(ev.pointerId); const r = stage.getBoundingClientRect(); st0 = { x: ev.clientX, y: ev.clientY, mx: m.x, my: m.y, W: r.width, H: cvs.getBoundingClientRect().height }; stage.querySelectorAll('.sg-mark').forEach(y => y.classList.toggle('on', y === el)); body.querySelector('#sgSize').value = Math.round(m.w * 100); };
          el.onpointermove = ev => { if (!st0) return; m.x = Math.min(1 - m.w, Math.max(0, st0.mx + (ev.clientX - st0.x) / st0.W)); m.y = Math.min(1 - m.h, Math.max(0, st0.my + (ev.clientY - st0.y) / st0.H)); el.style.left = (m.x * 100) + '%'; el.style.top = (m.y * 100) + '%'; };
          el.onpointerup = () => { st0 = null; };
          stage.appendChild(el);
        });
      };
      stage.onclick = ev => {
        if (ev.target !== cvs) return;
        const r = cvs.getBoundingClientRect(), ratio = r.width / r.height;
        const w = sizePct / 100, h = w * sig.h / sig.w * ratio;
        const m = { p: pi, w, h, x: Math.min(1 - w, Math.max(0, (ev.clientX - r.left) / r.width - w / 2)), y: Math.min(1 - h, Math.max(0, (ev.clientY - r.top) / r.height - h / 2)) };
        placed.push(m); active = m; drawMarks(); upd();
      };
      body.querySelector('#sgSize').oninput = e => {
        sizePct = +e.target.value; if (!active) return; const r = cvs.getBoundingClientRect(), ratio = r.width / r.height;
        const cx = active.x + active.w / 2, cy = active.y + active.h / 2; active.w = sizePct / 100; active.h = active.w * sig.h / sig.w * ratio;
        active.x = Math.min(1 - active.w, Math.max(0, cx - active.w / 2)); active.y = Math.min(1 - active.h, Math.max(0, cy - active.h / 2)); drawMarks();
      };
      body.querySelector('#sgPrev').onclick = () => { if (pi > 0) { pi--; active = null; showPage(); } };
      body.querySelector('#sgNext').onclick = () => { if (pi < N - 1) { pi++; active = null; showPage(); } };
      const upd = () => footButtons(foot, [{ label: 'Ganti tanda tangan', icon: 'sign', fn: async () => { const s = await chooseSignature(); if (s) { Object.assign(sig, s); drawMarks(); } } },
        { label: 'Simpan PDF' + (placed.length ? ' (' + placed.length + ')' : ''), icon: 'check', primary: true, disabled: !placed.length, fn: save }]);
      const save = async () => {
        try {
          B.busy(true, 'Menyimpan…'); const PDFLib = await lib(); const doc = await loadPdf(PDFLib, f.blob);
          const png = await doc.embedPng(sig.url); const pages = doc.getPages();
          placed.forEach(m => {
            const page = pages[m.p], [W, H] = visSize(page), w = m.w * W, h = m.h * H;
            const p = visToPdf(page, m.x * W, m.y * H + h); // sudut kiri-bawah gambar seperti terlihat
            page.drawImage(png, { x: p.x, y: p.y, width: w, height: h, rotate: PDFLib.degrees(p.rot) });
          });
          const bytes = await doc.save(); B.busy(false);
          await saveOut(bytes, baseName(f.name) + ' (ditandatangani).pdf');
        } catch (e) { B.busy(false); B.toast('Gagal: ' + (e.message || e), 4500); }
      };
      upd(); setTimeout(showPage, 30);
    } });
  }

  /* =====================================================================
     PINDAI DOKUMEN
     ===================================================================== */
  const MAXSRC = 2400, OUTMAX = 2000, PREVMAX = 900, THUMBMAX = 360; // sisi terpanjang: foto diolah, PDF hasil, layar edit/pratinjau, gambar mini
  async function blobToCanvas(blob) {
    const bmp = await createImageBitmap(blob, { imageOrientation: 'from-image' }).catch(() => null);
    const src = bmp || await new Promise((res, rej) => { const u = URL.createObjectURL(blob), im = new Image(); im.onload = () => { URL.revokeObjectURL(u); res(im); }; im.onerror = rej; im.src = u; });
    const w0 = src.width || src.naturalWidth, h0 = src.height || src.naturalHeight, k = Math.min(1, MAXSRC / Math.max(w0, h0));
    const c = document.createElement('canvas'); c.width = Math.round(w0 * k); c.height = Math.round(h0 * k); c.getContext('2d').drawImage(src, 0, 0, c.width, c.height);
    if (bmp && bmp.close) bmp.close(); return c;
  }
  // Tebakan tepi kertas: ambang Otsu pada versi kecil → wilayah terang terbesar → 4 sudut ekstrem
  function detectQuad(c) {
    const S = 360, k = S / Math.max(c.width, c.height), w = Math.max(8, Math.round(c.width * k)), h = Math.max(8, Math.round(c.height * k));
    const t = document.createElement('canvas'); t.width = w; t.height = h; const x = t.getContext('2d'); x.filter = 'blur(2px)'; x.drawImage(c, 0, 0, w, h);
    const d = x.getImageData(0, 0, w, h).data, g = new Uint8Array(w * h), hist = new Array(256).fill(0);
    for (let i = 0; i < w * h; i++) { const v = (d[i * 4] * 0.299 + d[i * 4 + 1] * 0.587 + d[i * 4 + 2] * 0.114) | 0; g[i] = v; hist[v]++; }
    let sum = 0, sumB = 0, wB = 0, best = 0, thr = 128; for (let i = 0; i < 256; i++) sum += i * hist[i];
    for (let i = 0; i < 256; i++) { wB += hist[i]; if (!wB) continue; const wF = w * h - wB; if (!wF) break; sumB += i * hist[i]; const mB = sumB / wB, mF = (sum - sumB) / wF, v = wB * wF * (mB - mF) * (mB - mF); if (v > best) { best = v; thr = i; } }
    const lab = new Int32Array(w * h).fill(-1); let bestN = 0, bestId = -1; const stackA = new Int32Array(w * h);
    for (let s = 0; s < w * h; s++) {
      if (lab[s] >= 0 || g[s] <= thr) continue; let n = 0, sp = 0; stackA[sp++] = s; lab[s] = s;
      while (sp) { const p = stackA[--sp]; n++; const px = p % w, py = (p / w) | 0;
        if (px > 0 && lab[p - 1] < 0 && g[p - 1] > thr) { lab[p - 1] = s; stackA[sp++] = p - 1; }
        if (px < w - 1 && lab[p + 1] < 0 && g[p + 1] > thr) { lab[p + 1] = s; stackA[sp++] = p + 1; }
        if (py > 0 && lab[p - w] < 0 && g[p - w] > thr) { lab[p - w] = s; stackA[sp++] = p - w; }
        if (py < h - 1 && lab[p + w] < 0 && g[p + w] > thr) { lab[p + w] = s; stackA[sp++] = p + w; } }
      if (n > bestN) { bestN = n; bestId = s; }
    }
    const fallback = [[0.06, 0.06], [0.94, 0.06], [0.94, 0.94], [0.06, 0.94]].map(p => [p[0] * c.width, p[1] * c.height]);
    if (bestId < 0 || bestN < w * h * 0.15 || bestN > w * h * 0.985) return fallback;
    let tl = null, tr = null, br = null, bl = null, a = Infinity, b2 = -Infinity, c2 = -Infinity, d2 = Infinity;
    for (let p = 0; p < w * h; p++) { if (lab[p] !== bestId) continue; const px = p % w, py = (p / w) | 0;
      if (px + py < a) { a = px + py; tl = [px, py]; } if (px + py > b2) { b2 = px + py; br = [px, py]; } if (px - py > c2) { c2 = px - py; tr = [px, py]; } if (px - py < d2) { d2 = px - py; bl = [px, py]; } }
    const q = [tl, tr, br, bl].map(p => [p[0] / k, p[1] / k]);
    const area = Math.abs(((q[0][0] * q[1][1] - q[1][0] * q[0][1]) + (q[1][0] * q[2][1] - q[2][0] * q[1][1]) + (q[2][0] * q[3][1] - q[3][0] * q[2][1]) + (q[3][0] * q[0][1] - q[0][0] * q[3][1])) / 2);
    return area < c.width * c.height * 0.15 ? fallback : q;
  }
  // Homografi: persegi panjang hasil (0..W, 0..H) → segi empat sumber
  function homography(W, H, q) {
    const src = [[0, 0], [W, 0], [W, H], [0, H]], A = [], bb = [];
    for (let i = 0; i < 4; i++) { const [x, y] = src[i], [u, v] = q[i]; A.push([x, y, 1, 0, 0, 0, -u * x, -u * y]); bb.push(u); A.push([0, 0, 0, x, y, 1, -v * x, -v * y]); bb.push(v); }
    for (let c = 0; c < 8; c++) { let p = c; for (let r = c + 1; r < 8; r++) if (Math.abs(A[r][c]) > Math.abs(A[p][c])) p = r; [A[c], A[p]] = [A[p], A[c]]; [bb[c], bb[p]] = [bb[p], bb[c]];
      for (let r = 0; r < 8; r++) { if (r === c) continue; const f = A[r][c] / A[c][c]; for (let k = c; k < 8; k++) A[r][k] -= f * A[c][k]; bb[r] -= f * bb[c]; } }
    return bb.map((v, i) => v / A[i][i]);
  }
  function warp(src, q, maxSide) {
    const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
    let W = Math.max(dist(q[0], q[1]), dist(q[3], q[2])), H = Math.max(dist(q[0], q[3]), dist(q[1], q[2]));
    const k = Math.min(1, (maxSide || OUTMAX) / Math.max(W, H)); W = Math.max(16, Math.round(W * k)); H = Math.max(16, Math.round(H * k));
    const out = document.createElement('canvas'); out.width = W; out.height = H;
    // jalur cepat: potongan lurus (tanpa miring) cukup digambar langsung oleh GPU
    const e = 0.75;
    if (Math.abs(q[0][0] - q[3][0]) < e && Math.abs(q[1][0] - q[2][0]) < e && Math.abs(q[0][1] - q[1][1]) < e && Math.abs(q[3][1] - q[2][1]) < e) {
      const x0 = Math.max(0, Math.min(q[0][0], q[3][0])), y0 = Math.max(0, Math.min(q[0][1], q[1][1])), x1 = Math.min(src.width, Math.max(q[1][0], q[2][0])), y1 = Math.min(src.height, Math.max(q[2][1], q[3][1]));
      const ox = out.getContext('2d'); ox.imageSmoothingQuality = 'high'; ox.drawImage(src, x0, y0, Math.max(1, x1 - x0), Math.max(1, y1 - y0), 0, 0, W, H); return out;
    }
    const h = homography(W, H, q), sw = src.width, sh = src.height;
    const h0 = h[0], h1 = h[1], h2 = h[2], h3 = h[3], h4 = h[4], h5 = h[5], h6 = h[6], h7 = h[7];
    const sd = src.getContext('2d').getImageData(0, 0, sw, sh).data;
    const ox = out.getContext('2d'), od = ox.createImageData(W, H), o = od.data;
    const mx = sw - 2, my = sh - 2, rs = sw * 4;
    for (let y = 0; y < H; y++) {
      let t = y * W * 4;
      for (let x = 0; x < W; x++, t += 4) {
        const z = 1 / (h6 * x + h7 * y + 1), u = (h0 * x + h1 * y + h2) * z, v = (h3 * x + h4 * y + h5) * z;
        let x0 = u | 0, y0 = v | 0; if (x0 < 0) x0 = 0; else if (x0 > mx) x0 = mx; if (y0 < 0) y0 = 0; else if (y0 > my) y0 = my;
        let fx = u - x0, fy = v - y0; fx = fx < 0 ? 0 : fx > 1 ? 1 : fx; fy = fy < 0 ? 0 : fy > 1 ? 1 : fy;
        const i = y0 * rs + x0 * 4, a = (1 - fx) * (1 - fy), b = fx * (1 - fy), c = (1 - fx) * fy, d = fx * fy;
        o[t] = sd[i] * a + sd[i + 4] * b + sd[i + rs] * c + sd[i + rs + 4] * d;
        o[t + 1] = sd[i + 1] * a + sd[i + 5] * b + sd[i + rs + 1] * c + sd[i + rs + 5] * d;
        o[t + 2] = sd[i + 2] * a + sd[i + 6] * b + sd[i + rs + 2] * c + sd[i + rs + 6] * d;
        o[t + 3] = 255;
      }
    }
    ox.putImageData(od, 0, 0); return out;
  }
  // Filter: hilangkan bayangan (bagi dengan perkiraan latar kertas), lalu warna/abu-abu/hitam-putih.
  // Perkiraan latar dihitung per blok (rata-rata 1/8 piksel paling terang lewat histogram, tanpa sortir),
  // dihaluskan, lalu diinterpolasi per piksel — tanpa blur kanvas penuh.
  function applyFilter(c, mode) {
    if (mode === 'asli') return c;
    const W = c.width, H = c.height, x = c.getContext('2d'), img = x.getImageData(0, 0, W, H), d = img.data;
    const bw = Math.max(8, Math.round(W / 24)), bh = Math.max(8, Math.round(H / 24)), cw = W / bw, chh = H / bh;
    let g = new Float32Array(bw * bh * 3); const hist = new Uint16Array(766);
    for (let by = 0; by < bh; by++) for (let bx = 0; bx < bw; bx++) {
      const xa = Math.floor(bx * cw), xb = Math.max(xa + 1, Math.min(W, Math.floor((bx + 1) * cw))), ya = Math.floor(by * chh), yb = Math.max(ya + 1, Math.min(H, Math.floor((by + 1) * chh)));
      hist.fill(0); let n = 0;
      for (let yy = ya; yy < yb; yy += 2) for (let xx = xa; xx < xb; xx += 2) { const i = (yy * W + xx) * 4; hist[d[i] + d[i + 1] + d[i + 2]]++; n++; }
      const want = Math.max(1, n >> 3); let acc = 0, th = 765; while (th > 0 && (acc += hist[th]) < want) th--;
      let r = 0, gg = 0, b = 0, m = 0;
      for (let yy = ya; yy < yb; yy += 2) for (let xx = xa; xx < xb; xx += 2) { const i = (yy * W + xx) * 4; if (d[i] + d[i + 1] + d[i + 2] >= th) { r += d[i]; gg += d[i + 1]; b += d[i + 2]; m++; } }
      const t = (by * bw + bx) * 3; g[t] = m ? r / m : 255; g[t + 1] = m ? gg / m : 255; g[t + 2] = m ? b / m : 255;
    }
    for (let pass = 0; pass < 2; pass++) { // haluskan 3×3
      const g2 = new Float32Array(g.length);
      for (let by = 0; by < bh; by++) for (let bx = 0; bx < bw; bx++) for (let ch = 0; ch < 3; ch++) {
        let s = 0, n = 0; for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const yy = by + dy, xx = bx + dx; if (yy < 0 || xx < 0 || yy >= bh || xx >= bw) continue; s += g[(yy * bw + xx) * 3 + ch]; n++; }
        g2[(by * bw + bx) * 3 + ch] = s / n;
      }
      g = g2;
    }
    const cx0 = new Int32Array(W), cfx = new Float32Array(W);
    for (let px = 0; px < W; px++) { let gx = (px + 0.5) / cw - 0.5; if (gx < 0) gx = 0; if (gx > bw - 1) gx = bw - 1; const x0 = Math.min(bw - 2, gx | 0); cx0[px] = x0; cfx[px] = gx - x0; }
    const bwMode = mode === 'bw', docMode = mode === 'dokumen';
    for (let py = 0; py < H; py++) {
      let gy = (py + 0.5) / chh - 0.5; if (gy < 0) gy = 0; if (gy > bh - 1) gy = bh - 1; const y0 = Math.min(bh - 2, gy | 0), fy = gy - y0, r0 = y0 * bw * 3, r1 = r0 + bw * 3;
      for (let px = 0; px < W; px++) {
        const i = (py * W + px) * 4, k0 = cx0[px] * 3, f = cfx[px], f0 = (1 - f) * (1 - fy), f1 = f * (1 - fy), f2 = (1 - f) * fy, f3 = f * fy;
        const br = g[r0 + k0] * f0 + g[r0 + k0 + 3] * f1 + g[r1 + k0] * f2 + g[r1 + k0 + 3] * f3;
        const bg = g[r0 + k0 + 1] * f0 + g[r0 + k0 + 4] * f1 + g[r1 + k0 + 1] * f2 + g[r1 + k0 + 4] * f3;
        const bb = g[r0 + k0 + 2] * f0 + g[r0 + k0 + 5] * f1 + g[r1 + k0 + 2] * f2 + g[r1 + k0 + 5] * f3;
        const r = d[i] / (br > 40 ? br : 40) * 245, gr = d[i + 1] / (bg > 40 ? bg : 40) * 245, bl = d[i + 2] / (bb > 40 ? bb : 40) * 245;
        if (docMode) { d[i] = (r - 30) * 1.18; d[i + 1] = (gr - 30) * 1.18; d[i + 2] = (bl - 30) * 1.18; }
        else { const l = r * 0.299 + gr * 0.587 + bl * 0.114; const v = bwMode ? (l > 165 ? 255 : l < 110 ? 0 : (l - 110) / 55 * 255) : (l - 25) * 1.15; d[i] = d[i + 1] = d[i + 2] = v; }
      }
    }
    x.putImageData(img, 0, 0); return c;
  }
  function rotateCanvas(c, deg) {
    if (!deg) return c; const o = document.createElement('canvas'), s = deg % 180 !== 0;
    o.width = s ? c.height : c.width; o.height = s ? c.width : c.height; const x = o.getContext('2d');
    x.translate(o.width / 2, o.height / 2); x.rotate(deg * Math.PI / 180); x.drawImage(c, -c.width / 2, -c.height / 2); return o;
  }
  /* Halaman pindaian disimpan hemat memori: berkas foto asli (big), salinan kecil untuk layar edit (small).
     Pelurusan + filter ukuran penuh hanya dijalankan SEKALI, saat "Simpan PDF". Gambar mini & pratinjau memakai salinan kecil. */
  const toBlob = (c, type, q) => new Promise(res => c.toBlob(res, type, q));
  function shrink(c, max) {
    const k = Math.min(1, max / Math.max(c.width, c.height)), o = document.createElement('canvas'); o.width = Math.max(1, Math.round(c.width * k)); o.height = Math.max(1, Math.round(c.height * k));
    o.getContext('2d').drawImage(c, 0, 0, o.width, o.height); return o;
  }
  const fullQuad = p => [[0, 0], [p.sw, 0], [p.sw, p.sh], [0, p.sh]];
  function autoQuad(p) { const q = detectQuad(p.small), k = p.sw / p.small.width; return q.map(v => [v[0] * k, v[1] * k]); }
  function scanRender(p, srcCanvas, maxSide) {
    const k = srcCanvas.width / p.sw, q = p.quad.map(v => [v[0] * k, v[1] * k]);
    return applyFilter(rotateCanvas(warp(srcCanvas, q, maxSide), p.rot), p.filter);
  }
  async function makePage(blob, gallery) {
    const src = await blobToCanvas(blob);
    const p = { sw: src.width, sh: src.height, small: shrink(src, PREVMAX), rot: 0, filter: gallery ? 'asli' : 'dokumen', thumbUrl: null };
    p.big = blob; src.width = 0; // simpan berkas asli (sudah JPEG); jangan dikodekan ulang, itu lambat
    p.quad = gallery ? fullQuad(p) : autoQuad(p);
    if (gallery) { const q = autoQuad(p); if ((q[1][0] - q[0][0]) * (q[3][1] - q[0][1]) < p.sw * p.sh * 0.9) p.quad = q; }
    return p;
  }
  async function updateThumb(p) {
    const c = scanRender(p, p.small, THUMBMAX); p.thumbUrl = c.toDataURL('image/jpeg', 0.75); c.width = 0; // sinkron: lebih cepat daripada toBlob untuk gambar mini
  }
  async function finalizePage(p) { // ukuran penuh, hanya saat menyimpan
    const src = await blobToCanvas(p.big), c = scanRender(p, src, OUTMAX); src.width = 0;
    const blob = await toBlob(c, 'image/jpeg', p.filter === 'bw' ? 0.8 : 0.85), r = { blob, w: c.width, h: c.height }; c.width = 0; return r;
  }

  async function capture(gallery) {
    if (!gallery && isNative && Cam) {
      try { const ph = await Cam.getPhoto({ source: 'CAMERA', resultType: 'uri', quality: 92, correctOrientation: true, saveToGallery: false });
        return [await (await fetch(ph.webPath)).blob()]; }
      catch (e) { if (/cancel/i.test(String(e && (e.message || e)))) return []; B.toast('Kamera tidak bisa dibuka: ' + (e.message || e), 4000); return []; }
    }
    return new Promise(res => { const inp = $('#imgPick'); inp.multiple = !!gallery; if (!gallery) inp.setAttribute('capture', 'environment'); else inp.removeAttribute('capture');
      inp.onchange = e => { const fs = [...e.target.files]; e.target.value = ''; res(fs); }; inp.click(); });
  }
  function scanner(opt) {
    const pages = []; let batchOn = true;
    const addFrom = async (gallery, more) => {
      const blobs = await capture(gallery);
      if (!blobs.length) { if (more) rerender(); return; }
      let added = 0;
      try {
        for (let i = 0; i < blobs.length; i++) {
          B.busy(true, blobs.length > 1 ? 'Mengolah foto ' + (i + 1) + ' / ' + blobs.length + '…' : 'Mengolah foto…'); await sleep(16);
          const p = await makePage(blobs[i], gallery); await updateThumb(p); pages.push(p); added++;
        }
      } catch (e) { B.toast('Foto tidak bisa diolah: ' + (e.message || e), 4000); }
      B.busy(false);
      if (!gallery && batchOn && added) return addFrom(false, true); // kamera beruntun: langsung foto berikutnya
      if (blobs.length === 1 && added && !more) editPage(pages[pages.length - 1]); else rerender();
    };
    const save = async () => {
      try {
        B.busy(true, 'Membuat PDF…'); const PDFLib = await lib(); const doc = await PDFLib.PDFDocument.create();
        doc.setTitle('Pindaian ' + stamp()); doc.setCreator('BacaPDF'); doc.setProducer('BacaPDF');
        for (let i = 0; i < pages.length; i++) {
          B.busy(true, 'Memproses halaman ' + (i + 1) + ' / ' + pages.length + '…'); await sleep(30);
          const r = await finalizePage(pages[i]);
          const img = await doc.embedJpg(new Uint8Array(await r.blob.arrayBuffer()));
          // lebar A4 (595 pt); tinggi mengikuti foto. Mendekati A4 → tepat A4
          let W = 595.28, H = W * r.h / r.w; if (Math.abs(H / W - 1.4142) < 0.08) H = 841.89; if (r.w > r.h) { W = 841.89; H = W * r.h / r.w; if (Math.abs(W / H - 1.4142) < 0.08) H = 595.28; }
          const pg = doc.addPage([W, H]); pg.drawImage(img, { x: 0, y: 0, width: W, height: H });
        }
        B.busy(true, 'Menyimpan PDF…'); const bytes = await doc.save(); B.busy(false);
        await saveOut(bytes, (opt && opt.gallery ? 'Gambar ' : 'Pindaian ') + stamp() + '.pdf');
      } catch (e) { B.busy(false); B.toast('Gagal membuat PDF: ' + (e.message || e), 4500); }
    };
    const editPage = p => {
      const q0 = p.quad.map(v => v.slice()), rot0 = p.rot, f0 = p.filter;
      push({ title: 'Atur halaman ' + (pages.indexOf(p) + 1), sub: '', render(body, foot) {
        body.innerHTML = '<div class="cr-stage"><div class="cr-box"><canvas id="crImg"></canvas><svg id="crSvg"></svg></div></div>' +
          '<div class="cr-filters">' + [['asli', 'Asli'], ['dokumen', 'Dokumen'], ['abu', 'Abu-abu'], ['bw', 'Hitam-putih']].map(([k, t]) => '<button data-f="' + k + '" class="' + (p.filter === k ? 'on' : '') + '">' + t + '</button>').join('') + '</div>' +
          '<div class="cr-tools"><button class="btn ghost sm" id="crView">' + ic('eye') + 'Pratinjau</button><button class="btn ghost sm" id="crAll">Seluruh foto</button><button class="btn ghost sm" id="crAuto">Deteksi ulang</button><button class="btn ghost sm" id="crRot">' + ic('rotate') + 'Putar</button>' +
          '<button class="btn ghost sm" id="crUp"' + (pages.indexOf(p) ? '' : ' disabled') + '>' + ic('left') + 'Maju</button><button class="btn ghost sm" id="crDel">' + ic('trash') + 'Hapus</button></div>';
        B.paintIcons(body);
        const box = body.querySelector('.cr-box'), cv = body.querySelector('#crImg'), svg = body.querySelector('#crSvg');
        const maxW = Math.min(body.clientWidth - 24, 900), maxH = Math.max(240, window.innerHeight - 330), k = Math.min(maxW / p.sw, maxH / p.sh);
        cv.width = Math.round(p.sw * k); cv.height = Math.round(p.sh * k); cv.getContext('2d').drawImage(p.small, 0, 0, cv.width, cv.height);
        box.style.width = cv.width + 'px'; box.style.height = cv.height + 'px'; svg.setAttribute('viewBox', '0 0 ' + cv.width + ' ' + cv.height);
        const draw = () => {
          const pts = p.quad.map(v => [v[0] * k, v[1] * k]);
          svg.innerHTML = '<polygon points="' + pts.map(v => v.join(',')).join(' ') + '" class="cr-poly"/>' + pts.map((v, i) => '<circle cx="' + v[0] + '" cy="' + v[1] + '" r="15" class="cr-h" data-i="' + i + '"/>').join('');
          svg.querySelectorAll('.cr-h').forEach(h => {
            h.onpointerdown = e => { e.preventDefault(); h.setPointerCapture(e.pointerId); const i = +h.dataset.i;
              h.onpointermove = ev => { const r = svg.getBoundingClientRect(); p.quad[i] = [Math.max(0, Math.min(p.sw, (ev.clientX - r.left) / k)), Math.max(0, Math.min(p.sh, (ev.clientY - r.top) / k))]; draw(); };
              h.onpointerup = () => { h.onpointermove = null; }; };
          });
        };
        draw();
        body.querySelectorAll('[data-f]').forEach(b => b.onclick = () => { p.filter = b.dataset.f; body.querySelectorAll('[data-f]').forEach(x => x.classList.toggle('on', x === b)); });
        body.querySelector('#crView').onclick = async () => {
          B.busy(true, 'Menyiapkan pratinjau…'); await sleep(16);
          let c; try { c = scanRender(p, p.small, PREVMAX); } catch (e) { B.busy(false); B.toast('Gagal: ' + e.message); return; }
          B.busy(false); const sb = B.openSheet('Pratinjau hasil', '<canvas id="pvC" style="width:100%;height:auto;border:1px solid var(--line,#ddd);border-radius:8px;background:#fff"></canvas>');
          const t = sb.querySelector('#pvC'); t.width = c.width; t.height = c.height; t.getContext('2d').drawImage(c, 0, 0);
        };
        body.querySelector('#crAll').onclick = () => { p.quad = fullQuad(p); draw(); };
        body.querySelector('#crAuto').onclick = () => { p.quad = autoQuad(p); draw(); };
        body.querySelector('#crRot').onclick = () => { p.rot = (p.rot + 90) % 360; B.toast('Hasil diputar ' + p.rot + '° (lihat di Pratinjau)', 1400); };
        body.querySelector('#crUp').onclick = () => { const i = pages.indexOf(p); if (i > 0) { [pages[i - 1], pages[i]] = [pages[i], pages[i - 1]]; B.toast('Dipindah ke halaman ' + i, 1200); } };
        body.querySelector('#crDel').onclick = () => { pages.splice(pages.indexOf(p), 1); history.back(); };
        footButtons(foot, [
          { label: 'Batal', fn: () => { p.quad = q0; p.rot = rot0; p.filter = f0; history.back(); } },
          { label: 'Pakai', icon: 'check', primary: true, fn: async () => { B.busy(true, 'Memperbarui…'); await sleep(16); try { await updateThumb(p); } catch (e) { B.toast('Gagal: ' + e.message); } B.busy(false); history.back(); } }
        ]);
      } });
    };
    push({ title: opt && opt.gallery ? 'Gambar ke PDF' : 'Pindai dokumen', sub: '', onClose: () => pages.forEach(p => p.thumbUrl && URL.revokeObjectURL(p.thumbUrl)), render(body, foot) {
      setSub(pages.length ? pages.length + ' halaman' : '');
      body.innerHTML = (pages.length ? '<div class="pg-grid">' + pages.map((p, k) => '<button class="pg-t" data-k="' + k + '"><span class="pg-img"><img src="' + p.thumbUrl + '" alt=""></span><span class="pg-n">' + (k + 1) + '</span></button>').join('') + '</div><p class="t-note">Ketuk halaman untuk mengatur tepi, filter, putar, urutan, atau menghapus.</p>'
        : '<div class="empty">' + ic(opt && opt.gallery ? 'image' : 'camera') + '<p><b>' + (opt && opt.gallery ? 'Pilih gambar dari galeri' : 'Foto dokumen') + '</b><br>Letakkan kertas di permukaan gelap dengan cahaya merata. Tepi kertas dikenali otomatis dan bisa digeser.</p></div>') +
        (opt && opt.gallery ? '' : '<label class="ck-l" style="margin:8px 14px"><input type="checkbox" id="btOn"' + (batchOn ? ' checked' : '') + '> Kamera beruntun (setelah foto, langsung ke halaman berikutnya)</label>');
      const bt = body.querySelector('#btOn'); if (bt) bt.onchange = () => { batchOn = bt.checked; };
      body.querySelectorAll('.pg-t').forEach(el => el.onclick = () => editPage(pages[+el.dataset.k]));
      footButtons(foot, [
        { label: 'Kamera', icon: 'camera', fn: () => addFrom(false) },
        { label: 'Galeri', icon: 'image', fn: () => addFrom(true) },
        { label: 'Simpan PDF', icon: 'check', primary: true, disabled: !pages.length, fn: save }
      ]);
    } });
    if (opt && opt.gallery) setTimeout(() => addFrom(true), 50);
  }

  /* ---------- Sambungan ke beranda & penampil ---------- */
  $('#btnScan').onclick = () => scanner();
  $('#btnTools').onclick = toolsMenu;
  window.ToolsUI = { push, pop, rerender, setSub, footButtons, ic, saveOut, get depth() { return stack.length; } };
  window.Tools = {
    open: () => stack.length > 0,
    back: () => (stack.length ? pop() : false),
    run, toolsMenu,
    // dipanggil dari menu penampil PDF: alat untuk dokumen yang sedang dibuka
    forCurrent: async (k, meta) => { const blob = await B.getBlob(meta.id); if (!blob) { B.toast('Dokumen tidak tersimpan di BacaPDF; buka lewat daftar Terakhir dibuka'); return; } return run(k, [{ name: meta.name, blob, marks: meta.marks }]); }
  };
})();
