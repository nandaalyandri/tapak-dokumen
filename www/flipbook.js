/* BacaPDF — flipbook.js
   PDF / Word / PowerPoint / gambar → satu berkas flipbook HTML yang bisa dibuka offline di browser mana pun.
   Halaman digambar di HP (pdf.js, docx-preview, pptx-preview + html2canvas), lalu disusun oleh flip-make.js.
   Tidak ada yang dikirim ke internet. */
(function () {
  'use strict';
  const B = window.BP, $ = B.$, escH = B.escH, UI = window.ToolsUI, ic = UI.ic;
  const LS = 'bacapdf.flip';
  const PRE = {
    hemat: { long: 1150, q: 0.55, t: 'Hemat', d: 'Paling kecil, pas untuk WhatsApp' },
    seimbang: { long: 1400, q: 0.68, t: 'Seimbang', d: 'Jernih dan tetap ringan' },
    tajam: { long: 2400, q: 0.8, t: 'Tajam', d: 'Tulisan kecil tetap jelas saat diperbesar, berkas paling besar' }
  };
  const LIB_BYTES = 75000; // StPageFlip + kode tampilan (perkiraan)
  const webpOK = (() => { try { const c = document.createElement('canvas'); c.width = c.height = 2; return c.toDataURL('image/webp').indexOf('data:image/webp') === 0; } catch (e) { return false; } })();
  const encode = (c, q) => webpOK ? c.toDataURL('image/webp', q) : c.toDataURL('image/jpeg', Math.min(0.9, q + 0.08));
  const tick = () => new Promise(r => setTimeout(r, 0));
  const say = t => { const e = $('#busyT'); if (e) e.textContent = t; };
  const baseName = n => String(n || 'flipbook').replace(/\.[a-z0-9]{2,5}$/i, '');
  const isImg = f => /^image\//.test(f.blob.type || '') || /\.(jpe?g|png|webp|gif|bmp)$/i.test(f.name);
  const extOf = n => (String(n).match(/\.([a-z0-9]+)$/i) || [, ''])[1].toLowerCase();
  const r2 = v => Math.round(v * 100) / 100;

  function fitCanvas(src, maxLong) {
    const w = src.width, h = src.height, s = Math.min(1, maxLong / Math.max(w, h));
    if (s >= 0.999 && src.getContext) return src;
    const c = document.createElement('canvas'); c.width = Math.round(w * s); c.height = Math.round(h * s);
    const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(src, 0, 0, c.width, c.height); return c;
  }

  /* ---------- PDF: gambar halaman + teks (untuk cari) + tautan ---------- */
  async function openPdf(blob) {
    const pdfjs = await B.loadPdfjs();
    try { return await pdfjs.getDocument({ data: new Uint8Array(await blob.arrayBuffer()), isEvalSupported: false }).promise; }
    catch (e) { if (e && e.name === 'PasswordException') throw new Error('PDF ini terkunci kata sandi.'); throw e; }
  }
  async function pdfLinks(doc, page, vp) {
    const out = [];
    let ann = []; try { ann = await page.getAnnotations({ intent: 'display' }); } catch (e) { return out; }
    for (const a of ann) {
      if (a.subtype !== 'Link' || !a.rect) continue;
      const r = vp.convertToViewportRectangle(a.rect);
      const x = Math.min(r[0], r[2]), y = Math.min(r[1], r[3]), w = Math.abs(r[2] - r[0]), h = Math.abs(r[3] - r[1]);
      if (w < 2 || h < 2) continue;
      const k = { x: r2(x / vp.width * 100), y: r2(y / vp.height * 100), w: r2(w / vp.width * 100), h: r2(h / vp.height * 100) };
      const url = a.url || a.unsafeUrl;
      if (url) { if (/^(https?:|mailto:|tel:)/i.test(url)) out.push(Object.assign(k, { u: url })); continue; }
      if (a.dest) {
        try {
          const d = typeof a.dest === 'string' ? await doc.getDestination(a.dest) : a.dest;
          if (Array.isArray(d) && d[0] != null) { const p = typeof d[0] === 'object' ? await doc.getPageIndex(d[0]) : d[0]; if (p >= 0) out.push(Object.assign(k, { p })); }
        } catch (e) { /* tujuan tidak terbaca: lewati */ }
      }
    }
    return out;
  }
  async function pdfPage(doc, i, pre) {
    const page = await doc.getPage(i + 1), v1 = page.getViewport({ scale: 1 });
    const vp = page.getViewport({ scale: pre.long / Math.max(v1.width, v1.height) });
    const c = document.createElement('canvas'); c.width = Math.round(vp.width); c.height = Math.round(vp.height);
    const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height);
    await page.render({ canvasContext: x, viewport: vp }).promise;
    let text = ''; try { const tc = await page.getTextContent(); text = tc.items.map(t => t.str).join(' ').replace(/\s+/g, ' ').trim(); } catch (e) {}
    const links = await pdfLinks(doc, page, vp);
    const out = { src: encode(c, pre.q), w: c.width, h: c.height, text, links };
    page.cleanup(); c.width = c.height = 0;
    return out;
  }
  async function fromPDF(blob, pre) {
    const doc = await openPdf(blob), out = [];
    try { for (let i = 0; i < doc.numPages; i++) { say('Menggambar halaman ' + (i + 1) + ' / ' + doc.numPages + '…'); out.push(await pdfPage(doc, i, pre)); } }
    finally { doc.destroy(); }
    return out;
  }

  /* ---------- Gambar ---------- */
  function loadImg(blob) {
    return new Promise((res, rej) => { const u = URL.createObjectURL(blob), im = new Image(); im.onload = () => { res(im); setTimeout(() => URL.revokeObjectURL(u), 1000); }; im.onerror = () => { URL.revokeObjectURL(u); rej(new Error('Gambar tidak bisa dibaca.')); }; im.src = u; });
  }
  async function imgPage(f, pre) {
    const im = await loadImg(f.blob);
    let c = document.createElement('canvas'); c.width = im.naturalWidth; c.height = im.naturalHeight;
    const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(im, 0, 0);
    c = fitCanvas(c, pre.long);
    return { src: encode(c, pre.q), w: c.width, h: c.height, text: '' };
  }
  async function fromImages(files, pre) {
    const out = [];
    for (let i = 0; i < files.length; i++) { say('Menyiapkan gambar ' + (i + 1) + ' / ' + files.length + '…'); out.push(await imgPage(files[i], pre)); await tick(); }
    return out;
  }

  /* ---------- Word & PowerPoint: dirender ke DOM tersembunyi, lalu difoto (html2canvas) ---------- */
  function workHost() { const w = $('#fbWork'); w.innerHTML = ''; const h = document.createElement('div'); w.appendChild(h); return h; }
  async function h2c() { await B.loadScript('vendor/html2canvas.min.js'); return window.html2canvas; }
  async function fromDOCX(blob, pre) {
    await B.loadScript('vendor/jszip.min.js'); await B.loadScript('vendor/docx-preview.min.js');
    try { blob = await B.fixOfficeImages(blob, 'word/media/'); } catch (e) { console.warn('gambar', e); }
    say('Membaca dokumen Word…');
    const host = workHost();
    await window.docx.renderAsync(blob, host, null, { className: 'docx', inWrapper: false, breakPages: true, ignoreLastRenderedPageBreak: true, renderHeaders: true, renderFooters: true, renderFootnotes: true, experimental: true, useBase64URL: true });
    await new Promise(r => setTimeout(r, 300));
    const secs = [...host.querySelectorAll('section.docx')];
    if (!secs.length) throw new Error('Isi dokumen Word tidak terbaca. Simpan sebagai PDF lalu coba lagi.');
    secs.forEach(s => { s.style.margin = '0'; s.style.boxShadow = 'none'; });
    const html2canvas = await h2c(), out = [];
    for (let si = 0; si < secs.length; si++) {
      const sec = secs[si], cs = getComputedStyle(sec), r0 = sec.getBoundingClientRect();
      const W = r0.width, secH = r0.height, pageH = parseFloat(cs.minHeight) || W * 1.4142;
      const padT = parseFloat(cs.paddingTop) || 0, padB = parseFloat(cs.paddingBottom) || 0;
      const contentH = Math.max(100, pageH - padT - padB), contentEnd = secH - padB;
      let blocks = [...sec.querySelectorAll('article p, article tr, article li, article img, article h1, article h2, article h3, article h4, article h5, article h6')]
        .filter(el => !(el.tagName === 'P' && el.closest('td')))
        .map(el => { const r = el.getBoundingClientRect(); return { top: r.top - r0.top, bottom: r.bottom - r0.top }; })
        .filter(b => b.bottom > b.top);
      const allBlocks = blocks.slice();
      if (!allBlocks.length && secs.length > 1 && !(sec.innerText || '').trim()) continue;
      let cuts = [], start = padT;
      while (start < contentEnd - 2) {
        const limit = start + contentH; let cut = 0;
        if (limit >= contentEnd) cut = contentEnd;
        else { blocks.forEach(b => { if (b.bottom <= limit + 0.5 && b.bottom > start + 20 && b.bottom > cut) cut = b.bottom; }); if (!cut) cut = limit; }
        cuts.push([start, cut]); start = cut;
        while (blocks.length && blocks[0].bottom <= start) blocks.shift();
      }
      if (!cuts.length) cuts.push([padT, Math.max(padT + 10, contentEnd)]);
      say('Memotret bagian ' + (si + 1) + ' / ' + secs.length + '…');
      const scale = Math.min(3, pre.long / Math.max(W, pageH));
      const full = await html2canvas(sec, { scale, backgroundColor: '#ffffff', useCORS: true, logging: false });
      const k = full.width / W, PW = full.width, PH = Math.round(pageH * k);
      const hasHead = !!sec.querySelector(':scope > header'), hasFoot = !!sec.querySelector(':scope > footer');
      const all = [...sec.querySelectorAll('article p, article tr, article h1, article h2, article h3, article h4, article li')];
      cuts = cuts.filter((c, ci) => ci === 0 || allBlocks.some(b => b.top < c[1] - 2 && b.bottom > c[0] + 2));
      cuts.forEach(c => {
        const p = document.createElement('canvas'); p.width = PW; p.height = PH;
        const x = p.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, PW, PH);
        const hT = Math.round(padT * k), hB = Math.round(padB * k);
        if (hasHead) x.drawImage(full, 0, 0, PW, hT, 0, 0, PW, hT);
        const sy = Math.round(c[0] * k), sh = Math.max(1, Math.round((c[1] - c[0]) * k));
        x.drawImage(full, 0, sy, PW, sh, 0, hT, PW, sh);
        if (hasFoot && hB > 0 && full.height - hB > 0) x.drawImage(full, 0, full.height - hB, PW, hB, 0, PH - hB, PW, hB);
        const txt = all.filter(el => { const t = el.getBoundingClientRect().top - r0.top; return t >= c[0] - 1 && t < c[1]; }).map(el => el.textContent).join(' ').replace(/\s+/g, ' ').trim();
        out.push({ src: encode(p, pre.q), w: PW, h: PH, text: txt });
        p.width = p.height = 0;
      });
      full.width = full.height = 0;
      await tick();
    }
    $('#fbWork').innerHTML = '';
    return out;
  }
  async function fromPPTX(blob, pre) {
    await B.loadScript('vendor/jszip.min.js'); await B.loadScript('vendor/pptx-preview.umd.js');
    const lib = window.pptxPreview || window['pptx-preview'];
    if (!lib || !lib.init) throw new Error('Pembaca PowerPoint tidak tersedia.');
    try { blob = await B.fixOfficeImages(blob, 'ppt/media/'); } catch (e) { console.warn('gambar', e); }
    say('Membaca presentasi…');
    const host = workHost();
    const pv = lib.init(host, { width: 1280, height: 720, mode: 'list' });
    await pv.preview(await blob.arrayBuffer());
    await new Promise(r => setTimeout(r, 600));
    host.querySelectorAll('.pptx-preview-wrapper').forEach(w => { w.style.height = 'auto'; w.style.overflow = 'visible'; w.style.background = 'transparent'; });
    const slides = [...host.querySelectorAll('.pptx-preview-slide-wrapper')];
    if (!slides.length) throw new Error('Slide tidak terbaca. Simpan presentasi sebagai PDF lalu coba lagi.');
    slides.forEach(s => { s.style.margin = '0'; s.style.boxShadow = 'none'; });
    const html2canvas = await h2c(), out = [];
    for (let i = 0; i < slides.length; i++) {
      say('Memotret slide ' + (i + 1) + ' / ' + slides.length + '…');
      const el = slides[i], r = el.getBoundingClientRect();
      const c = await html2canvas(el, { scale: Math.min(3, pre.long / Math.max(r.width, r.height)), backgroundColor: '#ffffff', useCORS: true, logging: false });
      out.push({ src: encode(c, pre.q), w: c.width, h: c.height, text: (el.innerText || '').replace(/\s+/g, ' ').trim() });
      c.width = c.height = 0; await tick();
    }
    $('#fbWork').innerHTML = '';
    return out;
  }

  /* Semua halaman harus berukuran sama: halaman yang beda bentuk diletakkan di tengah halaman putih. */
  async function normalise(pages, q) {
    if (!pages.length) return pages;
    const W = pages[0].w, H = pages[0].h, r0 = H / W;
    for (let i = 1; i < pages.length; i++) {
      const p = pages[i];
      if (Math.abs(p.h / p.w - r0) / r0 < 0.02) continue;
      const img = await new Promise(res => { const im = new Image(); im.onload = () => res(im); im.onerror = () => res(null); im.src = p.src; });
      if (!img) continue;
      const c = document.createElement('canvas'); c.width = W; c.height = H;
      const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, W, H);
      const s = Math.min(W / p.w, H / p.h), dw = p.w * s, dh = p.h * s, ox = (W - dw) / 2, oy = (H - dh) / 2;
      x.drawImage(img, ox, oy, dw, dh);
      const links = (p.links || []).map(k => Object.assign({}, k, { x: r2((ox + k.x / 100 * dw) / W * 100), y: r2((oy + k.y / 100 * dh) / H * 100), w: r2(k.w / 100 * dw / W * 100), h: r2(k.h / 100 * dh / H * 100) }));
      pages[i] = { src: encode(c, q), w: W, h: H, text: p.text, links };
      c.width = c.height = 0;
    }
    return pages;
  }

  /* ---------- Sumber: satu dokumen, atau beberapa gambar ---------- */
  function sourceOf(list) {
    const imgs = list.filter(isImg);
    if (imgs.length && imgs.length === list.length) return { kind: 'img', files: imgs, name: imgs.length > 1 ? 'Album foto' : baseName(imgs[0].name) };
    const f = list.find(x => !isImg(x)), e = extOf(f.name);
    const kind = e === 'pdf' || f.blob.type === 'application/pdf' ? 'pdf' : /^doc[xm]$/.test(e) ? 'docx' : /^pp[st]x$/.test(e) ? 'pptx' : null;
    if (!kind) throw new Error('Jenis berkas ini belum bisa dijadikan flipbook. Gunakan PDF, DOCX, PPTX, atau gambar.');
    if (list.length > 1) B.toast('Flipbook dibuat dari satu dokumen: ' + f.name, 3500);
    return { kind, files: [f], name: baseName(f.name) };
  }
  async function convert(src, pre) {
    let pages;
    if (src.kind === 'pdf') pages = await fromPDF(src.files[0].blob, pre);
    else if (src.kind === 'img') pages = await fromImages(src.files, pre);
    else if (src.kind === 'docx') pages = await fromDOCX(src.files[0].blob, pre);
    else pages = await fromPPTX(src.files[0].blob, pre);
    pages = pages.filter(p => p.w > 4 && p.h > 4 && p.src.length > 30);
    if (!pages.length) throw new Error('Tidak ada halaman yang bisa dibuat.');
    say('Merapikan ukuran halaman…');
    return normalise(pages, pre.q);
  }
  /* Ciri cepat tanpa mengubah seluruh dokumen: jumlah halaman, bentuk halaman, dan contoh ukuran per halaman. */
  async function probe(src) {
    if (src.kind === 'pdf') {
      const doc = await openPdf(src.files[0].blob);
      try { const p = await doc.getPage(1), v = p.getViewport({ scale: 1 }); return { n: doc.numPages, land: v.width > v.height * 1.02 }; }
      finally { doc.destroy(); }
    }
    if (src.kind === 'img') { const im = await loadImg(src.files[0].blob); return { n: src.files.length, land: im.naturalWidth > im.naturalHeight * 1.02 }; }
    return { n: 0, land: src.kind === 'pptx' };
  }
  async function sampleBytes(src, pre) {
    if (src.kind === 'pdf') {
      const doc = await openPdf(src.files[0].blob);
      try {
        const idx = [...new Set([0, Math.floor(doc.numPages / 2), doc.numPages - 1])].slice(0, 3);
        let sum = 0, txt = 0;
        for (const i of idx) { const p = await pdfPage(doc, i, pre); sum += p.src.length; txt += p.text.length; }
        return (sum + txt) / idx.length;
      } finally { doc.destroy(); }
    }
    if (src.kind === 'img') { const idx = [...new Set([0, src.files.length - 1])]; let s = 0; for (const i of idx) s += (await imgPage(src.files[i], pre)).src.length; return s / idx.length; }
    return 0;
  }

  /* ---------- Berkas pendukung yang ikut ditanam ke HTML ---------- */
  let libP = null;
  function libs() {
    if (!libP) libP = Promise.all(['vendor/page-flip.browser.js', 'flip-zoom.js', 'flip-spiral.js'].map(u => fetch(u).then(r => { if (!r.ok) throw new Error('Gagal memuat ' + u); return r.text(); })))
      .then(([pf, zoom, spiral]) => ({ pf, zoom, spiral })).catch(e => { libP = null; throw e; });
    return libP;
  }

  /* ---------- Layar pengaturan ---------- */
  function loadPrefs() { try { return JSON.parse(localStorage.getItem(LS) || '{}'); } catch (e) { return {}; } }
  function savePrefs(s) { try { localStorage.setItem(LS, JSON.stringify({ level: s.level, lang: s.lang, theme: s.theme, credit: s.credit, sound: s.sound })); } catch (e) {} }
  const fileName = s => (s.title || 'flipbook').replace(/[\\/:*?"<>|]+/g, ' ').replace(/\s+/g, '_').slice(0, 80) + (s.type === 'cal' ? '_kalender' : '_flipbook') + '.html';

  async function open(list) {
    let src;
    try { src = sourceOf(list); } catch (e) { B.toast(e.message, 4000); return; }
    let info;
    try { B.busy(true, 'Membaca dokumen…'); info = await probe(src); } catch (e) { B.busy(false); B.toast('Gagal membaca: ' + (e.message || e), 4000); return; }
    B.busy(false);
    const P = loadPrefs(), TH = FlipMake.THEMES;
    const s = {
      type: info.land ? 'cal' : 'book', suggested: info.land ? 'cal' : 'book',
      title: src.name, sub: '', level: PRE[P.level] ? P.level : 'seimbang', lang: P.lang === 'en' ? 'en' : 'id',
      theme: TH[P.theme] ? P.theme : 'forest', hard: !info.land, spiral: true,
      credit: P.credit !== false, sound: !!P.sound
    };
    const cache = {}, est = {};   // halaman jadi & perkiraan ukuran, per tingkat ukuran
    let built = null;             // { key, html }

    const getPages = async lv => cache[lv] || (cache[lv] = await convert(src, PRE[lv]));
    const optKey = () => JSON.stringify([s.type, s.title, s.sub, s.level, s.lang, s.theme, s.hard, s.spiral, s.credit, s.sound]);
    async function build() {
      if (built && built.key === optKey()) return built.html;
      B.busy(true, 'Menyiapkan…');
      try {
        const pages = await getPages(s.level), lib = await libs();
        say('Menyusun flipbook…'); await tick();
        const o = { title: s.title.trim() || 'Flipbook', sub: s.sub.trim(), lang: s.lang, theme: s.theme, hard: s.hard, spiral: s.type === 'cal' && s.spiral, credit: s.credit, sound: s.sound, pages, lib };
        const html = (s.type === 'cal' ? FlipMake.cal : FlipMake.book)(o);
        est[s.level] = { bytes: new Blob([html]).size, exact: true, n: pages.length };
        built = { key: optKey(), html };
        return html;
      } finally { B.busy(false); }
    }
    async function save() {
      try {
        const html = await build(); savePrefs(s);
        const r = await Native.share(new Blob([html], { type: 'text/html' }), fileName(s));
        if (r === 'downloaded') B.toast('Flipbook tersimpan: ' + fileName(s), 3500);
      } catch (e) { B.busy(false); console.error(e); B.toast('Gagal: ' + (e.message || e), 4500); }
    }
    async function preview() {
      let html; try { html = await build(); } catch (e) { console.error(e); B.toast('Gagal: ' + (e.message || e), 4500); return; }
      savePrefs(s);
      UI.push({ title: 'Pratinjau flipbook', sub: B.fmtSize(new Blob([html]).size) + ' · ' + est[s.level].n + ' halaman', render(body, foot) {
        body.classList.add('fb-pv-b');
        body.innerHTML = '<iframe class="fb-pv" src="flip-view.html" title="Pratinjau flipbook"></iframe>';
        const fr = body.querySelector('iframe');
        fr.onload = () => fr.contentWindow.postMessage({ flipHtml: html }, location.origin);
        footButtons(foot, [{ label: 'Simpan & bagikan', icon: 'share', primary: true, fn: save }]);
      }, onClose() { $('#tBody').classList.remove('fb-pv-b'); } });
    }
    function footButtons(foot, b) { UI.footButtons(foot, b); }

    let estSeq = 0;
    async function refreshEst(body) {
      const el = body.querySelector('#fbEst'); if (!el) return;
      const e = est[s.level];
      if (e) { el.innerHTML = 'Perkiraan ukuran berkas: <b>' + (e.exact ? '' : '± ') + B.fmtSize(e.bytes) + '</b>' + (e.n ? ' · ' + e.n + ' halaman' : ''); return; }
      if (src.kind === 'docx' || src.kind === 'pptx') { el.innerHTML = 'Ukuran berkas dihitung saat <b>Pratinjau</b> (halaman ' + (src.kind === 'pptx' ? 'slide' : 'Word') + ' perlu digambar dulu).'; return; }
      const my = ++estSeq; el.textContent = 'Menghitung perkiraan ukuran…';
      try {
        const per = await sampleBytes(src, PRE[s.level]);
        est[s.level] = { bytes: Math.round(per * info.n + LIB_BYTES + (s.type === 'cal' ? 12000 : 0)), exact: false, n: info.n };
      } catch (e) { if (my === estSeq) el.textContent = ''; return; }
      if (my === estSeq) refreshEst(body);
    }

    UI.push({ title: 'Buat flipbook', sub: src.kind === 'img' ? src.files.length + ' gambar' : src.files[0].name, render(body, foot) {
      const typeCard = (k, t, d) => '<label><input type="radio" name="fbT" value="' + k + '"' + (s.type === k ? ' checked' : '') + '><span><b>' + t + (s.suggested === k ? ' <em class="fb-sug">disarankan</em>' : '') + '</b><small>' + d + '</small></span></label>';
      body.innerHTML = '<div class="t-pad">' +
        '<h4 class="fb-h">Jenis</h4><div class="radio-l fb-two">' +
          typeCard('book', 'Buku', 'Halaman tegak, dibalik ke samping seperti majalah') +
          typeCard('cal', 'Kalender', 'Halaman mendatar, dibalik ke atas seperti kalender meja') + '</div>' +
        '<div class="field fb-f"><label for="fbTitle">Judul</label><input id="fbTitle" type="text" maxlength="120" value="' + escH(s.title) + '"></div>' +
        '<div class="field fb-f"><label for="fbSub">Label kecil di pojok atas <small>(boleh kosong)</small></label><input id="fbSub" type="text" maxlength="60" placeholder="mis. Edisi 2026" value="' + escH(s.sub) + '"></div>' +
        '<h4 class="fb-h">Ukuran berkas</h4><div class="radio-l">' + Object.keys(PRE).map(k => '<label><input type="radio" name="fbL" value="' + k + '"' + (s.level === k ? ' checked' : '') + '><span><b>' + PRE[k].t + '</b><small>' + PRE[k].d + '</small></span></label>').join('') + '</div>' +
        '<p class="fb-est" id="fbEst"></p>' +
        '<h4 class="fb-h">Warna tema <span id="fbThN" class="fb-thn"></span></h4><div class="fb-sw">' +
          Object.keys(TH).map(k => '<label title="' + escH(TH[k].name) + '"><input type="radio" name="fbC" value="' + k + '"' + (s.theme === k ? ' checked' : '') + '><i style="background:linear-gradient(135deg,' + TH[k].bg1 + ' 0 50%,' + TH[k].a + ' 50% 80%,' + TH[k].hi + ' 80%)"></i></label>').join('') + '</div>' +
        '<div class="field fb-f"><label for="fbLang">Bahasa tombol</label><select id="fbLang"><option value="id">Indonesia</option><option value="en"' + (s.lang === 'en' ? ' selected' : '') + '>English</option></select></div>' +
        '<label class="ck-l"><input type="checkbox" id="fbHard"' + (s.hard ? ' checked' : '') + '> Sampul depan tebal (hard cover)</label>' +
        '<label class="ck-l" id="fbSpL"' + (s.type === 'cal' ? '' : ' hidden') + '><input type="checkbox" id="fbSpiral"' + (s.spiral ? ' checked' : '') + '> Jilid spiral di tepi atas</label>' +
        '<label class="ck-l"><input type="checkbox" id="fbSound"' + (s.sound ? ' checked' : '') + '> Suara saat halaman dibalik</label>' +
        '<label class="ck-l"><input type="checkbox" id="fbCredit"' + (s.credit ? ' checked' : '') + '> Tulisan kecil “Created by BacaPDF”</label>' +
        '<p class="t-note">Hasilnya satu berkas .html yang bisa dibuka di browser HP atau laptop tanpa internet: bisa dibalik, diperbesar, dicari kata' + (src.kind === 'pdf' ? ', dan tautan di PDF tetap bisa diketuk' : '') + '. Semua diproses di HP ini.</p></div>';
      const thName = () => { body.querySelector('#fbThN').textContent = TH[s.theme].name; };
      thName(); refreshEst(body);
      body.querySelectorAll('input[name=fbT]').forEach(r => r.onchange = () => { s.type = r.value; body.querySelector('#fbSpL').hidden = s.type !== 'cal'; if (est[s.level] && !est[s.level].exact) delete est[s.level]; refreshEst(body); });
      body.querySelectorAll('input[name=fbL]').forEach(r => r.onchange = () => { s.level = r.value; refreshEst(body); });
      body.querySelectorAll('input[name=fbC]').forEach(r => r.onchange = () => { s.theme = r.value; thName(); });
      body.querySelector('#fbTitle').oninput = e => { s.title = e.target.value; };
      body.querySelector('#fbSub').oninput = e => { s.sub = e.target.value; };
      body.querySelector('#fbLang').onchange = e => { s.lang = e.target.value; };
      body.querySelector('#fbHard').onchange = e => { s.hard = e.target.checked; };
      body.querySelector('#fbSpiral').onchange = e => { s.spiral = e.target.checked; };
      body.querySelector('#fbSound').onchange = e => { s.sound = e.target.checked; };
      body.querySelector('#fbCredit').onchange = e => { s.credit = e.target.checked; };
      footButtons(foot, [{ label: 'Pratinjau', icon: 'eye', fn: preview }, { label: 'Simpan & bagikan', icon: 'share', primary: true, fn: save }]);
    } });
  }

  window.Flipbook = { open, _convert: convert, _sourceOf: sourceOf };
})();
