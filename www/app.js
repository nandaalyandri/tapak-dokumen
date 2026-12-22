/* BacaPDF — pembaca PDF, Word, Excel, PowerPoint offline.
   Semua dokumen dibaca dan disimpan di HP; tidak ada yang dikirim ke internet. */
(function () {
  'use strict';
  const APP_VERSION = '1.0.0';
  const $ = s => document.querySelector(s);
  const escH = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  /* ---------- Ikon ---------- */
  const IC = {
    info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8h.01"/>',
    folder: '<path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>',
    search: '<circle cx="11" cy="11" r="6.5"/><path d="m20 20-4.2-4.2"/>',
    doc: '<path d="M14 3H6a1 1 0 0 0-1 1v16a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V8z"/><path d="M14 3v5h5M8 13h8M8 17h6"/>',
    back: '<path d="M15 5l-7 7 7 7"/>',
    more: '<circle cx="12" cy="5" r="1.4" fill="currentColor"/><circle cx="12" cy="12" r="1.4" fill="currentColor"/><circle cx="12" cy="19" r="1.4" fill="currentColor"/>',
    up: '<path d="m6 15 6-6 6 6"/>', down: '<path d="m6 9 6 6 6-6"/>',
    close: '<path d="M6 6l12 12M18 6 6 18"/>',
    share: '<circle cx="18" cy="5" r="2.5"/><circle cx="6" cy="12" r="2.5"/><circle cx="18" cy="19" r="2.5"/><path d="m8.2 10.8 7.6-4.4M8.2 13.2l7.6 4.4"/>',
    trash: '<path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/>',
    moon: '<path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z"/>',
    list: '<path d="M9 6h11M9 12h11M9 18h11M4 6h.01M4 12h.01M4 18h.01"/>',
    hash: '<path d="M5 9h14M5 15h14M10 4 8 20M16 4l-2 16"/>',
    zoom: '<circle cx="11" cy="11" r="6.5"/><path d="m20 20-4.2-4.2M8 11h6M11 8v6"/>',
    bookmark: '<path d="M6 4h12v17l-6-4-6 4z"/>',
    text: '<path d="M4 6h16M4 10h16M4 14h12M4 18h9"/>',
    freeze: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M3 9h18M8 9v11"/>',
    camera: '<path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.5"/>',
    tools: '<path d="M14.7 6.3a4 4 0 0 0-5.4 5.4L4 17l3 3 5.3-5.3a4 4 0 0 0 5.4-5.4l-2.5 2.5-2.5-.5-.5-2.5z"/>',
    image: '<rect x="3" y="5" width="18" height="14" rx="2"/><circle cx="9" cy="10" r="1.8"/><path d="m21 16-5-5-8 8"/>',
    merge: '<path d="M6 4v5a4 4 0 0 0 4 4h8M6 20v-5a4 4 0 0 1 4-4M15 9l3 4-3 4"/>',
    pages: '<rect x="4" y="3" width="7" height="9" rx="1"/><rect x="13" y="3" width="7" height="9" rx="1"/><rect x="4" y="14" width="7" height="7" rx="1"/><rect x="13" y="14" width="7" height="7" rx="1"/>',
    compress: '<path d="M4 14h6v6M20 10h-6V4M14 10l7-7M3 21l7-7"/>',
    sign: '<path d="M3 17c3-1 4-8 7-8s1 7 4 7 3-4 4-4 1 3 3 3M3 21h18"/>',
    numbers: '<path d="M4 6h2v6M4 12h4M14 6h4l-4 6h4M4 18h16"/>',
    rotate: '<path d="M20 11a8 8 0 1 0-2.3 5.7M20 4v7h-7"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    check: '<path d="m5 12 5 5 9-10"/>',
    eye: '<path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
    book: '<path d="M12 6c-2-1.5-5-2-8-1.5V19c3-.5 6 0 8 1.5 2-1.5 5-2 8-1.5V4.5c-3-.5-6 0-8 1.5zM12 6v14.5"/>',
    left: '<path d="m15 6-6 6 6 6"/>', right: '<path d="m9 6 6 6-6 6"/>',
    lock: '<rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>'
  };
  const paintIcons = root => (root || document).querySelectorAll('.ic[data-ic]').forEach(el => { if (!el.firstChild && IC[el.dataset.ic]) el.innerHTML = '<svg viewBox="0 0 24 24">' + IC[el.dataset.ic] + '</svg>'; });
  paintIcons();

  /* ---------- Toast, sibuk, lembar bawah ---------- */
  let toastT;
  function toast(msg, ms) { const t = $('#toast'); t.textContent = msg; t.hidden = false; clearTimeout(toastT); toastT = setTimeout(() => { t.hidden = true; }, ms || 2600); }
  function busy(on, text) { $('#busy').hidden = !on; if (text) $('#busyT').textContent = text; }
  let sheetClose = null;
  // Fitur yang kelak menjadi Pro. Selama masa perkenalan semuanya tetap terbuka; ini hanya label.
  const PRO_KEYS = ['form', 'write', 'toimg', 'totxt', 'hlsave', 'compress', 'pages', 'flip'];
  function tagPro(box) {
    box.querySelectorAll('.menu-i[data-k]').forEach(b => {
      if (!PRO_KEYS.includes(b.dataset.k)) return;
      const t = b.querySelector('span:not(.ic)'); if (!t) return; const sm = t.querySelector('small'), tag = '<em class="pro">PRO</em>';
      if (sm) sm.insertAdjacentHTML('beforebegin', tag); else t.insertAdjacentHTML('beforeend', tag);
    });
  }
  function openSheet(title, html, onClose) {
    $('#sheetT').textContent = title; $('#sheetB').innerHTML = html; paintIcons($('#sheetB')); tagPro($('#sheetB'));
    $('#sheet').hidden = false; $('#scrim').hidden = false; sheetClose = onClose || null;
    return $('#sheetB');
  }
  function closeSheet() { if ($('#sheet').hidden) return false; $('#sheet').hidden = true; $('#scrim').hidden = true; const f = sheetClose; sheetClose = null; if (f) f(); return true; }
  $('#sheetX').onclick = closeSheet; $('#scrim').onclick = closeSheet;
  function ask(title, label, opts) {
    return new Promise(res => {
      let done = false;
      const b = openSheet(title, (opts && opts.note ? '<p class="about-p">' + escH(opts.note) + '</p>' : '') + '<label class="field"><span>' + escH(label) + '</span><input id="askI" type="' + ((opts && opts.type) || 'text') + '" ' + (opts && opts.attrs || '') + '></label><div class="row"><button class="btn ghost" id="askC">Batal</button><button class="btn" id="askO">' + escH((opts && opts.ok) || 'OK') + '</button></div>', () => { if (!done) { done = true; res(null); } });
      const i = b.querySelector('#askI'); if (opts && opts.value != null) i.value = opts.value; setTimeout(() => i.focus(), 50);
      const ok = () => { done = true; const v = i.value; closeSheet(); res(v); };
      b.querySelector('#askO').onclick = ok; i.onkeydown = e => { if (e.key === 'Enter') ok(); };
      b.querySelector('#askC').onclick = () => closeSheet();
    });
  }

  /* ---------- Pemuat pustaka (hanya saat dibutuhkan) ---------- */
  const loaded = {};
  function loadScript(src) {
    return loaded[src] || (loaded[src] = new Promise((res, rej) => { const s = document.createElement('script'); s.src = src; s.onload = res; s.onerror = () => { delete loaded[src]; rej(new Error('Gagal memuat ' + src)); }; document.head.appendChild(s); }));
  }
  let pdfjsP = null;
  function loadPdfjs() {
    if (!pdfjsP) pdfjsP = import('./vendor/pdf.min.mjs').then(m => { m.GlobalWorkerOptions.workerSrc = 'vendor/pdf.worker.min.mjs'; return m; });
    return pdfjsP;
  }

  /* ---------- Penyimpanan berkas (IndexedDB, hanya di HP) ---------- */
  const MAX_FILES = 60, MAX_BYTES = 600 * 1024 * 1024;
  let dbP = null;
  function db() {
    return dbP || (dbP = new Promise((res, rej) => {
      const q = indexedDB.open('bacapdf', 2);
      q.onupgradeneeded = () => { const d = q.result; if (!d.objectStoreNames.contains('meta')) d.createObjectStore('meta', { keyPath: 'id' }); if (!d.objectStoreNames.contains('blob')) d.createObjectStore('blob'); if (!d.objectStoreNames.contains('text')) d.createObjectStore('text', { keyPath: 'id' }); };
      q.onsuccess = () => res(q.result); q.onerror = () => rej(q.error);
    }));
  }
  async function tx(store, mode, fn) {
    const d = await db();
    return new Promise((res, rej) => { const t = d.transaction(store, mode); const r = fn(t.objectStore(store)); t.oncomplete = () => res(r && 'result' in r ? r.result : r); t.onerror = () => rej(t.error); t.onabort = () => rej(t.error || new Error('Penyimpanan penuh')); });
  }
  const allMeta = () => tx('meta', 'readonly', s => s.getAll());
  const putMeta = m => tx('meta', 'readwrite', s => s.put(m));
  const getMeta = id => tx('meta', 'readonly', s => s.get(id));
  const getBlob = id => tx('blob', 'readonly', s => s.get(id));
  async function removeFile(id) { await tx('meta', 'readwrite', s => s.delete(id)); await tx('blob', 'readwrite', s => s.delete(id)); try { await tx('text', 'readwrite', s => s.delete(id)); } catch (e) {} }
  async function prune(keep) {
    const list = (await allMeta()).sort((a, b) => b.opened - a.opened); let bytes = 0;
    for (let i = 0; i < list.length; i++) { bytes += list[i].size || 0; if (list[i].id !== keep && (i >= MAX_FILES || bytes > MAX_BYTES)) await removeFile(list[i].id); }
  }

  /* ---------- Jenis berkas ---------- */
  const EXT_KIND = { pdf: 'pdf', docx: 'docx', docm: 'docx', dotx: 'docx', doc: 'doc', xlsx: 'sheet', xlsm: 'sheet', xls: 'sheet', ods: 'sheet', csv: 'sheet', pptx: 'pptx', ppsx: 'pptx', ppt: 'ppt', pps: 'ppt', txt: 'txt', md: 'txt', json: 'txt', xml: 'txt', log: 'txt', rtf: 'rtf' };
  const MIME_EXT = { 'application/pdf': 'pdf', 'application/msword': 'doc', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document': 'docx', 'application/vnd.ms-excel': 'xls', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet': 'xlsx', 'application/vnd.ms-powerpoint': 'ppt', 'application/vnd.openxmlformats-officedocument.presentationml.presentation': 'pptx', 'text/csv': 'csv', 'text/comma-separated-values': 'csv', 'text/plain': 'txt', 'application/vnd.oasis.opendocument.spreadsheet': 'ods', 'application/rtf': 'rtf', 'text/rtf': 'rtf' };
  const extOf = n => { const m = /\.([a-z0-9]{1,5})$/i.exec(n || ''); return m ? m[1].toLowerCase() : ''; };
  async function sniff(blob, name, mime) {
    let ext = extOf(name);
    if (!EXT_KIND[ext]) ext = MIME_EXT[(mime || '').toLowerCase()] || '';
    const h = new Uint8Array(await blob.slice(0, 8).arrayBuffer());
    const s = String.fromCharCode.apply(null, h);
    if (s.startsWith('%PDF')) ext = 'pdf';
    else if (s.startsWith('PK') && !/^(docx|docm|dotx|xlsx|xlsm|ods|pptx|ppsx)$/.test(ext)) {
      // ZIP tanpa nama jelas: lihat isinya
      try { await loadScript('vendor/jszip.min.js'); const z = await JSZip.loadAsync(blob); ext = z.file('word/document.xml') ? 'docx' : z.file('xl/workbook.xml') ? 'xlsx' : z.file('ppt/presentation.xml') ? 'pptx' : ext; } catch (e) {}
    } else if (h[0] === 0xd0 && h[1] === 0xcf && !/^(doc|xls|ppt|pps)$/.test(ext)) ext = /excel/.test(mime) ? 'xls' : /powerpoint/.test(mime) ? 'ppt' : 'doc';
    else if (s.startsWith('{\\rtf')) ext = 'rtf';
    return ext;
  }
  const kindOf = ext => EXT_KIND[ext] || 'other';
  const groupOf = ext => ({ pdf: 'pdf', docx: 'word', doc: 'word', rtf: 'word', txt: 'word', sheet: 'excel', pptx: 'ppt', ppt: 'ppt' })[kindOf(ext)] || 'other';
  const LABEL = { pdf: 'PDF', word: 'DOC', excel: 'XLS', ppt: 'PPT', other: 'TXT' };
  const fmtSize = b => b < 1024 ? b + ' B' : b < 1048576 ? (b / 1024).toFixed(0) + ' KB' : (b / 1048576).toFixed(1).replace('.', ',') + ' MB';
  const fmtWhen = t => { const d = new Date(t), now = new Date(); const same = d.toDateString() === now.toDateString(); return same ? 'Hari ini ' + d.toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }) : d.toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: d.getFullYear() === now.getFullYear() ? undefined : 'numeric' }); };

  /* ---------- Beranda ---------- */
  let typeF = '';
  async function renderRecent() {
    const q = $('#recentQ').value.trim().toLowerCase();
    const all = (await allMeta()).sort((a, b) => b.opened - a.opened);
    const list = all.filter(m => (!typeF || groupOf(m.ext) === typeF) && (!q || m.name.toLowerCase().includes(q)));
    $('#emptyRecent').hidden = all.length > 0;
    $('#recent').innerHTML = list.map(m => { const g = groupOf(m.ext);
      return '<li data-id="' + m.id + '"><span class="ft ' + g + '">' + (m.ext ? escH(m.ext.toUpperCase().slice(0, 4)) : LABEL[g]) + '</span><div class="ri"><b>' + escH(m.name) + '</b><small>' + fmtSize(m.size) + ' · ' + fmtWhen(m.opened) + (m.pos && m.pos.label ? ' · ' + escH(m.pos.label) : '') + '</small></div><button class="ib" data-more aria-label="Pilihan"><span class="ic" data-ic="more"></span></button></li>'; }).join('') +
      (all.length && !list.length ? '<li class="none"><div class="ri"><small>Tidak ada yang cocok.</small></div></li>' : '');
    paintIcons($('#recent'));
  }
  $('#recent').onclick = e => {
    const li = e.target.closest('li[data-id]'); if (!li) return;
    if (e.target.closest('[data-more]')) fileMenu(li.dataset.id); else openDoc(li.dataset.id);
  };
  $('#recentQ').oninput = renderRecent;
  $('#typeFilter').onclick = e => { const b = e.target.closest('button'); if (!b) return; typeF = b.dataset.t; $('#typeFilter').querySelectorAll('button').forEach(x => x.classList.toggle('on', x === b)); renderRecent(); };
  async function fileMenu(id) {
    const m = await getMeta(id); if (!m) return;
    const b = openSheet(m.name, '<button class="menu-i" id="fmOpen"><span class="ic" data-ic="doc"></span><span>Buka</span></button><button class="menu-i" id="fmShare"><span class="ic" data-ic="share"></span><span>Bagikan</span></button><button class="menu-i" id="fmDel"><span class="ic" data-ic="trash"></span><span>Hapus dari daftar<small>Hanya salinan di BacaPDF; berkas asli tidak terhapus</small></span></button>');
    b.querySelector('#fmOpen').onclick = () => { closeSheet(); openDoc(id); };
    b.querySelector('#fmShare').onclick = async () => { closeSheet(); shareFile(m); };
    b.querySelector('#fmDel').onclick = async () => { closeSheet(); await removeFile(id); renderRecent(); toast('Dihapus dari daftar'); };
  }
  async function shareFile(m) {
    try { const blob = await getBlob(m.id); await Native.share(new Blob([blob], { type: m.mime || '' }), m.name); } catch (e) { toast('Gagal membagikan: ' + (e.message || e)); }
  }
  $('#btnOpen').onclick = () => $('#filePick').click();
  $('#filePick').onchange = e => { const f = e.target.files[0]; e.target.value = ''; if (f) addAndOpen(f); };
  $('#btnAbout').onclick = async () => {
    const info = await Native.appInfo();
    openSheet('Tentang BacaPDF', '<p class="about-p"><b>Versi ' + escH(info ? info.version : APP_VERSION) + '</b><br>Pembaca PDF, Word, Excel, dan PowerPoint yang ringan dan tanpa iklan.</p>' +
      '<p class="about-p"><b>Masa perkenalan:</b> fitur bertanda <em class="pro">PRO</em> gratis digunakan untuk sementara. Kelak fitur itu menjadi berbayar (sekali bayar) lewat pembaruan; membaca dokumen tetap gratis.</p>' +
      '<p class="about-p"><b>Privasi:</b> bekerja sepenuhnya offline dan dikunci agar tidak menghubungi server mana pun. Dokumen hanya dibaca dan disimpan di HP Anda, tanpa iklan, analitik, atau akun.</p>' +
      '<p class="about-p"><b>Format:</b> PDF · DOCX · DOC (teks) · XLSX · XLS · ODS · CSV · PPTX · TXT</p>' +
      '<a class="link" href="privasi.html">Kebijakan privasi</a><a class="link" href="lisensi.html">Lisensi sumber terbuka</a>');
  };

  /* ---------- Membuka berkas ---------- */
  const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  async function sameBytes(a, b) {
    if (a.size !== b.size) return false; const CH = 1 << 20;
    for (let o = 0; o < a.size; o += CH) { const x = new Uint8Array(await a.slice(o, o + CH).arrayBuffer()), y = new Uint8Array(await b.slice(o, o + CH).arrayBuffer()); for (let i = 0; i < x.length; i++) if (x[i] !== y[i]) return false; }
    return true;
  }
  async function addAndOpen(file) {
    try {
      busy(true, 'Menyiapkan…');
      const ext = await sniff(file, file.name, file.type);
      let name = file.name || 'dokumen'; if (!extOf(name) && ext) name += '.' + ext;
      let existing = null; // berkas yang sama persis (nama, ukuran, dan isi) tidak disalin dua kali
      for (const m of (await allMeta()).filter(m => m.name === name && m.size === file.size)) { const b = await getBlob(m.id); if (b && await sameBytes(b, file)) { existing = m; break; } }
      let id;
      if (existing) { id = existing.id; existing.opened = Date.now(); await putMeta(existing); }
      else {
        id = uid();
        const m = { id, name, ext, mime: file.type || '', size: file.size, added: Date.now(), opened: Date.now(), pos: null };
        try { await tx('blob', 'readwrite', s => s.put(file, id)); await putMeta(m); }
        catch (e) { // penyimpanan penuh: tetap buka tanpa menyimpan
          busy(false); return openData(m, file, true);
        }
        prune(id).catch(() => {});
      }
      busy(false); await openDoc(id);
    } catch (e) { busy(false); console.error(e); toast('Gagal membuka: ' + (e.message || e), 4000); }
  }
  async function openDoc(id, jump) {
    const m = await getMeta(id), blob = m && await getBlob(id);
    if (!m || !blob) { toast('Berkas tidak ditemukan'); renderRecent(); return; }
    m.opened = Date.now(); putMeta(m);
    return openData(m, blob, false, jump);
  }

  /* ---------- Penampil ---------- */
  let cur = null; // { meta, viewer, temp }
  const vBody = $('#vBody');
  let night = false; try { night = localStorage.getItem('bacapdf.night') === '1'; } catch (e) {}
  async function openData(m, blob, temp, jump) {
    closeViewer(true);
    $('#home').hidden = true; $('#viewer').hidden = false; $('#vName').textContent = m.name;
    $('#vSub').textContent = fmtSize(m.size); vBody.innerHTML = ''; vBody.scrollTop = 0; vBody.classList.toggle('night', night);
    $('#vFoot').hidden = true; $('#viewer').classList.remove('has-foot'); $('#pageBadge').hidden = true;
    if (!history.state || history.state.v !== 1) history.pushState({ v: 1 }, '');
    cur = { meta: m, viewer: null, temp };
    const kind = kindOf(m.ext);
    busy(true, 'Membuka ' + (LABEL[groupOf(m.ext)] === 'TXT' ? 'dokumen' : LABEL[groupOf(m.ext)]) + '…');
    try {
      const V = { pdf: PdfViewer, docx: DocxViewer, doc: DocViewer, sheet: SheetViewer, pptx: PptxViewer, txt: TextViewer, rtf: RtfViewer, ppt: OldPptViewer }[kind] || UnknownViewer;
      const v = await V(vBody, blob, m);
      if (!cur || cur.meta !== m) { v.destroy && v.destroy(); return; }
      cur.viewer = v;
      if (m.pos && v.restore && !jump) setTimeout(() => v.restore(m.pos), 60);
      if (jump) setTimeout(() => applyJump(jump), 250);
      if (v.sub) $('#vSub').textContent = fmtSize(m.size) + ' · ' + v.sub;
    } catch (e) {
      console.error(e);
      if (e && e.cancelled) { closeViewer(); busy(false); return; }
      vBody.innerHTML = '<div class="notice">Dokumen tidak dapat dibuka: ' + escH(e.message || e) + '<br>Berkas mungkin rusak atau formatnya belum didukung.</div>';
    }
    busy(false);
  }
  function savePos() {
    if (!cur || !cur.viewer || !cur.viewer.getPos || cur.temp) return;
    try { const p = cur.viewer.getPos(); if (p) { cur.meta.pos = p; putMeta(cur.meta); } } catch (e) {}
  }
  function closeViewer(silent) {
    if (cur) { savePos(); if (cur.viewer && cur.viewer.destroy) cur.viewer.destroy(); }
    cur = null; closeFind(); vBody.innerHTML = '';
    if (!silent) { $('#viewer').hidden = true; if (!(window.Tools && Tools.open())) $('#home').hidden = false; renderRecent(); }
  }
  $('#vBack').onclick = () => history.back();
  window.addEventListener('popstate', () => {
    if (closeSheet()) { if (cur || (window.Tools && Tools.open())) history.pushState({ v: 1 }, ''); return; }
    if (closeFind()) { history.pushState({ v: 1 }, ''); return; }
    if (cur) { closeViewer(); if (window.Tools && Tools.open()) history.pushState({ v: 1 }, ''); return; }
    if (window.Tools && Tools.back()) { if (Tools.open()) history.pushState({ v: 1 }, ''); }
  });
  Native.onBack(() => { if (closeSheet() || closeFind()) return; if (cur) { closeViewer(); return; } if (window.Tools && Tools.back()) return; Native.exitApp(); });
  Native.onPause(savePos);

  // Lencana halaman
  let badgeT;
  function badge(text) { const b = $('#pageBadge'); if (!text) { b.hidden = true; return; } b.textContent = text; b.hidden = false; b.classList.remove('fade'); clearTimeout(badgeT); badgeT = setTimeout(() => b.classList.add('fade'), 1800); }
  $('#pageBadge').onclick = async () => {
    const v = cur && cur.viewer; if (!v || !v.gotoPage) return;
    const n = await ask('Ke halaman', 'Nomor ' + (v.unit || 'halaman') + ' (1–' + v.pages + ')', { type: 'number', attrs: 'inputmode="numeric" min="1" max="' + v.pages + '"', ok: 'Buka' });
    const k = parseInt(n, 10); if (k >= 1 && k <= v.pages) v.gotoPage(k);
  };
  vBody.addEventListener('scroll', () => { if (cur && cur.viewer && cur.viewer.onScroll) cur.viewer.onScroll(); }, { passive: true });

  // Menu penampil
  $('#vMore').onclick = () => {
    if (!cur) return; const v = cur.viewer || {}, m = cur.meta;
    const items = [];
    const extra = v.menu ? v.menu() : [];
    extra.forEach(x => items.push([x[0], x[1], x[2], x[4]]));
    if (/^(pdf|docx|docm|pptx|ppsx)$/.test(m.ext) && window.Tools) items.push(['flip', 'book', 'Buat flipbook', 'Jadi buku digital (HTML) untuk dibagikan']);
    if (v.toc && v.toc.length) items.push(['toc', 'list', 'Daftar isi']);
    if (v.gotoPage) items.push(['go', 'hash', 'Ke ' + (v.unit || 'halaman') + '…']);
    if (v.setZoom) items.push(['fit', 'zoom', 'Pas selebar layar']);
    if (v.night !== false) items.push(['night', 'moon', night ? 'Matikan mode malam' : 'Mode malam (latar gelap)']);
    items.push(['share', 'share', 'Bagikan']); items.push(['info', 'info', 'Info dokumen']);
    const b = openSheet(m.name, items.map(([k, ic, t, sub]) => '<button class="menu-i" data-k="' + k + '"><span class="ic" data-ic="' + ic + '"></span><span>' + escH(t) + (sub ? '<small>' + escH(sub) + '</small>' : '') + '</span></button>').join(''));
    b.onclick = e => {
      const k = (e.target.closest('[data-k]') || {}).dataset; if (!k) return; const key = k.k; closeSheet();
      const ex = extra.find(x => x[0] === key); if (ex) { ex[3](); return; }
      if (key === 'flip') { closeViewer(); Tools.forCurrent('flip', m); }
      else if (key === 'toc') showToc(v);
      else if (key === 'go') $('#pageBadge').onclick();
      else if (key === 'fit') v.setZoom(v.fitZoom ? v.fitZoom() : 1);
      else if (key === 'night') { night = !night; try { localStorage.setItem('bacapdf.night', night ? '1' : '0'); } catch (er) {} vBody.classList.toggle('night', night); }
      else if (key === 'share') shareFile(m);
      else if (key === 'info') openSheet('Info dokumen', '<div class="kv"><span>Nama</span><b>' + escH(m.name) + '</b><span>Jenis</span><b>' + escH((m.ext || '?').toUpperCase()) + '</b><span>Ukuran</span><b>' + fmtSize(m.size) + '</b>' + (v.pages ? '<span>Jumlah ' + escH(v.unit || 'halaman') + '</span><b>' + v.pages + '</b>' : '') + (v.info || []).map(([a, c]) => '<span>' + escH(a) + '</span><b>' + escH(c) + '</b>').join('') + '<span>Ditambahkan</span><b>' + new Date(m.added).toLocaleString('id-ID') + '</b></div>');
    };
  };
  function pdfToolsForCurrent() {
    if (!cur || !window.Tools) return; const m = cur.meta;
    const items = [['sign', 'sign', 'Tanda tangan'], ['numbers', 'numbers', 'Nomor halaman'], ['pages', 'pages', 'Atur halaman (ambil, hapus, putar, urutkan)'], ['compress', 'compress', 'Kecilkan ukuran'], ['merge', 'merge', 'Gabung dengan PDF lain'], ['form', 'list', 'Isi formulir'], ['write', 'text', 'Tulis di halaman (teks, centang)'], ['toimg', 'image', 'PDF ke gambar (JPG)'], ['totxt', 'text', 'Ekstrak teks (.txt)'], ['flip', 'book', 'Buat flipbook']];
    const b = openSheet('Alat PDF', items.map(([k, i, t]) => '<button class="menu-i" data-k="' + k + '"><span class="ic" data-ic="' + i + '"></span><span>' + escH(t) + '</span></button>').join(''));
    b.onclick = e => { const k = (e.target.closest('[data-k]') || {}).dataset; if (!k) return; closeSheet(); const key = k.k; closeViewer(); Tools.forCurrent(key, m); };
  }
  function showToc(v) {
    const b = openSheet('Daftar isi', '<div class="toc">' + v.toc.map((t, i) => '<a href="#" data-i="' + i + '" style="padding-left:' + (4 + t.level * 16) + 'px">' + escH(t.title) + '</a>').join('') + '</div>');
    b.onclick = e => { const a = e.target.closest('[data-i]'); if (!a) return; e.preventDefault(); closeSheet(); v.gotoToc(v.toc[+a.dataset.i]); };
  }

  /* ---------- Cari ---------- */
  let find = { q: '', total: 0, i: -1, seq: 0 };
  $('#vFind').onclick = () => { $('#vBar').hidden = true; $('#fBar').hidden = false; const i = $('#fQ'); i.value = find.q; i.focus(); i.select(); };
  function closeFind() {
    if ($('#fBar').hidden) return false;
    $('#fBar').hidden = true; $('#vBar').hidden = false; $('#fCount').textContent = '';
    if (cur && cur.viewer && cur.viewer.clearSearch) cur.viewer.clearSearch();
    find = { q: '', total: 0, i: -1, seq: find.seq + 1 }; return true;
  }
  $('#fClose').onclick = closeFind;
  let findT;
  $('#fQ').oninput = () => { clearTimeout(findT); findT = setTimeout(runFind, 350); };
  $('#fQ').onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); if (find.q === $('#fQ').value.trim() && find.total) step(e.shiftKey ? -1 : 1); else { clearTimeout(findT); runFind(); } $('#fQ').blur(); } };
  $('#fNext').onclick = () => step(1); $('#fPrev').onclick = () => step(-1);
  // Dari "Cari di semua dokumen": buka pencarian di dokumen dengan kata itu dan loncat ke kecocokan yang diketuk
  async function applyJump(j) {
    const v = cur && cur.viewer; if (!v || !j) return;
    if (j.page && v.gotoPage) v.gotoPage(j.page);
    if (j.q && v.search) { $('#vFind').onclick(); $('#fQ').value = j.q; await runFind(j); }
  }
  async function runFind(jump) {
    const v = cur && cur.viewer, q = $('#fQ').value.trim(); if (!v || !v.search) return;
    const seq = ++find.seq; find.q = q;
    if (!q) { v.clearSearch(); find.total = 0; $('#fCount').textContent = ''; return; }
    $('#fCount').textContent = '…';
    const total = await v.search(q, (done, all) => { if (seq === find.seq) $('#fCount').textContent = Math.round(done / all * 100) + '%'; });
    if (seq !== find.seq) return;
    let k0 = 0;
    if (total && jump) { if (jump.page && v.firstHitOnPage) { const x = v.firstHitOnPage(jump.page - 1); if (x >= 0) k0 = x; } else if (jump.ord != null && jump.total === total && jump.ord < total) k0 = jump.ord; }
    find.total = total; find.i = total ? k0 : -1;
    $('#fCount').textContent = total ? (k0 + 1) + '/' + total : '0';
    if (total) v.show(k0); else toast('Tidak ditemukan: "' + q + '"');
  }
  function step(d) {
    const v = cur && cur.viewer; if (!v || !find.total) return;
    find.i = (find.i + d + find.total) % find.total; $('#fCount').textContent = (find.i + 1) + '/' + find.total; v.show(find.i);
  }

  /* ---------- Pencarian teks di DOM (Word, PowerPoint, teks) ---------- */
  const norm = s => s.toLowerCase();
  function findAll(text, q) { const out = [], t = norm(text), n = norm(q); if (!n) return out; let i = t.indexOf(n); while (i >= 0) { out.push([i, i + n.length]); i = t.indexOf(n, i + n.length); } return out; }
  const BLOCK = /^(P|DIV|LI|TD|TH|TR|TABLE|SECTION|ARTICLE|H[1-6]|BR|HEADER|FOOTER|LI)$/;
  function collectText(root, opts) {
    const nodes = [], starts = []; let text = '', lastBlock = null;
    const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, { acceptNode: n => { const p = n.parentNode; return p && /^(SCRIPT|STYLE|TITLE)$/.test(p.nodeName) ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT; } });
    let n;
    while ((n = w.nextNode())) {
      if (!(opts && opts.flat)) { let b = n.parentNode; while (b && b !== root && !BLOCK.test(b.nodeName) && getComputedStyleSafe(b)) b = b.parentNode; if (b !== lastBlock && text) text += '\n'; lastBlock = b; }
      starts.push(text.length); nodes.push(n); text += n.nodeValue;
    }
    return { nodes, starts, text };
  }
  function getComputedStyleSafe() { return true; }
  // Bungkus setiap kecocokan dengan <mark>; kembalikan daftar mark per kecocokan (urut dokumen)
  function wrapMatches(col, matches, cls) {
    const res = new Array(matches.length);
    for (let k = matches.length - 1; k >= 0; k--) {
      const [s, e] = matches[k], marks = [];
      for (let i = col.nodes.length - 1; i >= 0; i--) {
        const ns = col.starts[i], node = col.nodes[i], ne = ns + node.nodeValue.length;
        if (ne <= s || ns >= e) continue;
        const a = Math.max(0, s - ns), b = Math.min(node.nodeValue.length, e - ns);
        if (b <= a) continue;
        const r = document.createRange(); r.setStart(node, a); r.setEnd(node, b);
        const mk = document.createElement('mark'); mk.className = cls || 'hl';
        try { r.surroundContents(mk); marks.unshift(mk); } catch (er) {}
      }
      res[k] = marks;
    }
    return res;
  }
  function clearMarks(root) {
    const ms = root.querySelectorAll('mark.hl'); const parents = new Set();
    ms.forEach(m => { const p = m.parentNode; parents.add(p); while (m.firstChild) p.insertBefore(m.firstChild, m); p.removeChild(m); });
    parents.forEach(p => p.normalize());
  }
  function domSearchable(root, opts) {
    let groups = [], curI = -1;
    return {
      search(q) { clearMarks(root); curI = -1; const col = collectText(root, opts); const m = findAll(col.text, q); groups = wrapMatches(col, m, 'hl'); return Promise.resolve(groups.length); },
      show(i) { if (groups[curI]) groups[curI].forEach(x => x.classList.remove('cur')); curI = i; const g = groups[i]; if (!g || !g.length) return; g.forEach(x => x.classList.add('cur')); g[0].scrollIntoView({ block: 'center', inline: 'center' }); },
      clearSearch() { clearMarks(root); groups = []; curI = -1; }
    };
  }

  /* ---------- Zoom cubit (pinch) ---------- */
  (function pinch() {
    let st = null;
    const dist = t => Math.hypot(t[0].clientX - t[1].clientX, t[0].clientY - t[1].clientY);
    vBody.addEventListener('touchstart', e => {
      const v = cur && cur.viewer; if (!v || !v.setZoom || e.touches.length !== 2) return;
      const r = vBody.getBoundingClientRect();
      st = { d0: dist(e.touches), z0: v.zoom, mx: (e.touches[0].clientX + e.touches[1].clientX) / 2 - r.left, my: (e.touches[0].clientY + e.touches[1].clientY) / 2 - r.top, el: v.zoomEl(), z: v.zoom };
      st.el.style.transformOrigin = (vBody.scrollLeft + st.mx) + 'px ' + (vBody.scrollTop + st.my) + 'px';
    }, { passive: true });
    vBody.addEventListener('touchmove', e => {
      if (!st || e.touches.length !== 2) return; e.preventDefault();
      const v = cur.viewer; st.z = Math.min(v.maxZoom || 5, Math.max(v.minZoom || 0.3, st.z0 * dist(e.touches) / st.d0));
      st.el.style.transform = 'scale(' + (st.z / st.z0) + ')';
    }, { passive: false });
    const end = () => {
      if (!st) return; const s = st; st = null; s.el.style.transform = ''; s.el.style.transformOrigin = '';
      if (Math.abs(s.z - s.z0) < 0.01 || !cur || !cur.viewer) return;
      const f = s.z / s.z0, sl = (vBody.scrollLeft + s.mx) * f - s.mx, stp = (vBody.scrollTop + s.my) * f - s.my;
      cur.viewer.setZoom(s.z); vBody.scrollLeft = sl; vBody.scrollTop = stp;
    };
    vBody.addEventListener('touchend', end); vBody.addEventListener('touchcancel', end);
    // ketuk dua kali: perbesar/kembali pas layar
    let lastTap = 0;
    vBody.addEventListener('touchend', e => {
      const v = cur && cur.viewer; if (!v || !v.setZoom || e.touches.length || e.changedTouches.length !== 1) return;
      const now = Date.now(); if (now - lastTap < 280) { const fit = v.fitZoom ? v.fitZoom() : 1; const r = vBody.getBoundingClientRect(), t = e.changedTouches[0]; const mx = t.clientX - r.left, my = t.clientY - r.top; const z = v.zoom > fit * 1.3 ? fit : fit * 2.2; const f = z / v.zoom, sl = (vBody.scrollLeft + mx) * f - mx, stp = (vBody.scrollTop + my) * f - my; v.setZoom(z); vBody.scrollLeft = sl; vBody.scrollTop = stp; lastTap = 0; } else lastTap = now;
    });
  })();
  // Zoom untuk tampilan DOM (Word/PPT): CSS zoom pada pembungkus
  function domZoom(el, base) {
    return {
      zoom: 1, minZoom: 0.3, maxZoom: 4,
      zoomEl: () => el,
      fitZoom: () => base(),
      setZoom(z) { this.zoom = z; el.style.zoom = z; }
    };
  }

  /* ---------- PDF ---------- */
  async function PdfViewer(body, blob, meta) {
    const pdfjs = await loadPdfjs();
    const data = new Uint8Array(await blob.arrayBuffer());
    const task = pdfjs.getDocument({ data, cMapUrl: 'vendor/cmaps/', cMapPacked: true, standardFontDataUrl: 'vendor/standard_fonts/', isEvalSupported: false, enableXfa: false });
    task.onPassword = (cb, reason) => {
      busy(false);
      ask('Dokumen terkunci', 'Kata sandi PDF', { type: 'password', note: reason === 2 ? 'Kata sandi salah. Coba lagi.' : 'PDF ini dilindungi kata sandi.', ok: 'Buka' }).then(p => { if (p == null) { const e = new Error('Dibatalkan'); e.cancelled = true; task.destroy(); cancelErr = e; } else { busy(true, 'Membuka PDF…'); cb(p); } });
    };
    let cancelErr = null;
    let doc;
    try { doc = await task.promise; } catch (e) { if (cancelErr) throw cancelErr; throw e; }
    const N = doc.numPages;
    const wrap = document.createElement('div'); wrap.className = 'pdf-pages'; body.appendChild(wrap);
    const sizes = new Array(N); // ukuran pada skala 1 (pt)
    const p1 = await doc.getPage(1); const v1 = p1.getViewport({ scale: 1 }); sizes.fill([v1.width, v1.height]);
    const avail = () => Math.max(200, body.clientWidth - 16);
    const fitZoom = () => 1;
    let zoom = 1;
    const pageW = i => avail() * zoom, pageH = i => pageW(i) * sizes[i][1] / sizes[i][0];
    const els = [];
    for (let i = 0; i < N; i++) { const d = document.createElement('div'); d.className = 'pdf-page'; d.dataset.i = i; d.innerHTML = '<span class="pnum">' + (i + 1) + '</span>'; wrap.appendChild(d); els.push(d); }
    function layout() { for (let i = 0; i < N; i++) { els[i].style.width = pageW(i) + 'px'; els[i].style.height = pageH(i) + 'px'; } wrap.style.width = Math.max(body.clientWidth, pageW(0) + 16) + 'px'; }
    layout();
    let dead = false;
    // ukuran halaman lain (bisa berbeda), diambil bertahap
    (async () => { for (let i = 1; i < N && !dead; i++) { try { const p = await doc.getPage(i + 1); const v = p.getViewport({ scale: 1 }); if (v.width !== sizes[i][0] || v.height !== sizes[i][1]) { sizes[i] = [v.width, v.height]; els[i].style.width = pageW(i) + 'px'; els[i].style.height = pageH(i) + 'px'; } } catch (e) {} if (i % 20 === 0) await new Promise(r => setTimeout(r, 0)); } })();
    const state = new Map(); // i -> {scale, task, canvas, text}
    const texts = new Array(N); // isi teks per halaman (cache)
    async function pageText(i) {
      if (texts[i]) return texts[i];
      const p = await doc.getPage(i + 1); const tc = await p.getTextContent();
      texts[i] = { tc, str: tc.items.map(it => it.str || '').join('') }; return texts[i];
    }
    let search = { q: '', hits: [], perPage: new Map(), curI: -1 };
    async function render(i) {
      const st = state.get(i) || {}; state.set(i, st);
      const w = pageW(i); if (st.w === w && (st.canvas || st.busy)) return;
      st.w = w; st.busy = true;
      try {
        const page = await doc.getPage(i + 1); if (dead) return;
        const base = page.getViewport({ scale: 1 }), scale = w / base.width;
        const dpr = Math.min(window.devicePixelRatio || 1, 2.5);
        let out = dpr; const maxPx = 16e6; if (base.width * scale * out * base.height * scale * out > maxPx) out = Math.sqrt(maxPx / (base.width * scale * base.height * scale));
        const vp = page.getViewport({ scale });
        const c = document.createElement('canvas'); c.width = Math.floor(vp.width * out); c.height = Math.floor(vp.height * out);
        if (st.task) { try { st.task.cancel(); } catch (e) {} }
        st.task = page.render({ canvasContext: c.getContext('2d', { alpha: false }), viewport: vp, transform: out !== 1 ? [out, 0, 0, out, 0, 0] : null, annotationMode: pdfjs.AnnotationMode.ENABLE });
        await st.task.promise; if (dead || st.w !== w) return;
        const d = els[i]; const old = d.querySelector('canvas'); if (old) { old.width = 0; old.remove(); } d.querySelector('.pnum') && d.querySelector('.pnum').remove();
        d.insertBefore(c, d.firstChild); st.canvas = c;
        // lapisan teks: bisa dipilih/disalin + sorotan hasil cari
        const tl = d.querySelector('.textLayer'); if (tl) tl.remove();
        const t = await pageText(i); if (dead || st.w !== w) return;
        const div = document.createElement('div'); div.className = 'textLayer'; d.style.setProperty('--scale-factor', scale); d.appendChild(div);
        const layer = new pdfjs.TextLayer({ textContentSource: t.tc, container: div, viewport: vp });
        await layer.render(); st.text = div;
        if (search.q) markPage(i);
      } catch (e) { if (!(e && e.name === 'RenderingCancelledException')) console.warn('render', i, e); }
      finally { st.busy = false; }
    }
    function free(i) { const st = state.get(i); if (!st) return; if (st.task) try { st.task.cancel(); } catch (e) {} if (st.canvas) { st.canvas.width = 0; st.canvas.remove(); } const tl = els[i].querySelector('.textLayer'); if (tl) tl.remove(); state.delete(i); }
    const io = new IntersectionObserver(ents => { ents.forEach(en => { const i = +en.target.dataset.i; if (en.isIntersecting) render(i); else free(i); }); }, { root: body, rootMargin: '150% 0px' });
    els.forEach(e => io.observe(e));
    // render halaman yang terlihat (± satu layar) bila belum ada atau ukurannya berubah
    let ensT = null;
    function ensure() {
      if (ensT) return; ensT = requestAnimationFrame(() => { ensT = null; if (dead) return;
        const top = body.scrollTop - body.clientHeight, bot = body.scrollTop + body.clientHeight * 2;
        for (let i = 0; i < N; i++) { const e = els[i], y = e.offsetTop; if (y > bot) break; if (y + e.offsetHeight < top) continue; const st = state.get(i); if (!st || st.w !== pageW(i)) render(i); }
      });
    }
    function curPage() { const mid = body.scrollTop + body.clientHeight / 3; let lo = 0; for (let i = 0; i < N; i++) { if (els[i].offsetTop <= mid) lo = i; else break; } return lo; }
    function markPage(i) {
      const st = state.get(i); if (!st || !st.text) return;
      clearMarks(st.text);
      const first = search.perPage.get(i); if (first == null) return;
      const col = collectText(st.text, { flat: true });
      const m = findAll(col.text, search.q);
      const groups = wrapMatches(col, m, 'hl');
      groups.forEach((g, k) => { const gi = first + k; g.forEach(x => { x.dataset.k = gi; if (gi === search.curI) x.classList.add('cur'); }); });
    }
    const v = {
      pages: N, unit: 'halaman', sub: N + ' halaman', zoom: 1, minZoom: 0.5, maxZoom: 6, fitZoom,
      zoomEl: () => wrap,
      setZoom(z) { zoom = this.zoom = Math.max(this.minZoom, Math.min(this.maxZoom, z)); layout(); ensure(); },
      gotoPage(n) { els[n - 1].scrollIntoView({ block: 'start' }); body.scrollTop -= 6; },
      onScroll() { badge((curPage() + 1) + ' / ' + N); ensure(); },
      getPos() { const p = curPage(); return { page: p, off: body.scrollTop - els[p].offsetTop, zoom, label: 'hal. ' + (p + 1) }; },
      restore(pos) { if (pos.zoom && pos.zoom !== 1) this.setZoom(pos.zoom); const p = Math.min(N - 1, pos.page || 0); body.scrollTop = els[p].offsetTop + (pos.off || 0); badge((p + 1) + ' / ' + N); ensure(); },
      async search(q, progress) {
        search = { q, hits: [], perPage: new Map(), curI: -1 }; state.forEach((s, i) => s.text && clearMarks(s.text));
        const my = search;
        for (let i = 0; i < N; i++) {
          const t = await pageText(i); if (my !== search) return 0;
          const m = findAll(t.str, q); if (m.length) { my.perPage.set(i, my.hits.length); m.forEach(() => my.hits.push(i)); }
          if (progress && i % 10 === 9) progress(i + 1, N);
        }
        state.forEach((s, i) => markPage(i));
        return my.hits.length;
      },
      show(k) {
        const i = search.hits[k]; if (i == null) return; search.curI = k;
        wrap.querySelectorAll('mark.cur').forEach(x => x.classList.remove('cur'));
        const go = () => { const ms = els[i].querySelectorAll('mark[data-k="' + k + '"]'); if (ms.length) { ms.forEach(x => x.classList.add('cur')); const r = ms[0].getBoundingClientRect(), br = body.getBoundingClientRect(); body.scrollTop += r.top - br.top - br.height / 3; body.scrollLeft += r.left - br.left - br.width / 2; return true; } return false; };
        if (!go()) { els[i].scrollIntoView({ block: 'start' }); let n = 0; const t = setInterval(() => { if (go() || ++n > 40) clearInterval(t); }, 100); }
        badge((i + 1) + ' / ' + N);
      },
      firstHitOnPage(p) { return search.hits.indexOf(p); },
      clearSearch() { search = { q: '', hits: [], perPage: new Map(), curI: -1 }; state.forEach(s => s.text && clearMarks(s.text)); },
      toc: [], gotoToc: async t => { try { let dest = t.dest; if (typeof dest === 'string') dest = await doc.getDestination(dest); if (!dest) return; const idx = await doc.getPageIndex(dest[0]); v.gotoPage(idx + 1); } catch (e) {} },
      info: [],
      destroy() { dead = true; io.disconnect(); state.forEach((s, i) => free(i)); doc.destroy(); }
    };
    /* --- Penanda halaman & stabilo (disimpan di HP bersama info dokumen; berkas PDF asli tidak diubah) --- */
    const marks = meta.marks || (meta.marks = { pages: [], hl: [] });
    const saveMarks = () => { if (!(cur && cur.temp)) putMeta(meta); };
    function drawMarks(i) {
      const d = els[i]; d.querySelectorAll('.hlx,.bm').forEach(x => x.remove());
      marks.hl.forEach((h, k) => { if (h.p !== i) return; h.rects.forEach(r => { const x = document.createElement('div'); x.className = 'hlx'; x.dataset.k = k; x.style.cssText = 'left:' + (r[0] * 100) + '%;top:' + (r[1] * 100) + '%;width:' + (r[2] * 100) + '%;height:' + (r[3] * 100) + '%'; d.appendChild(x); }); });
      if (marks.pages.includes(i)) { const b = document.createElement('div'); b.className = 'bm'; d.appendChild(b); }
    }
    for (let i = 0; i < N; i++) drawMarks(i);
    function toggleBookmark() {
      const p = reflowOn ? rfPage() : curPage(), k = marks.pages.indexOf(p);
      if (k >= 0) { marks.pages.splice(k, 1); toast('Penanda halaman ' + (p + 1) + ' dihapus'); } else { marks.pages.push(p); marks.pages.sort((a, b) => a - b); toast('Halaman ' + (p + 1) + ' ditandai'); }
      drawMarks(p); saveMarks();
    }
    // Stabilo dari teks yang dipilih
    const hlBtn = document.createElement('button'); hlBtn.className = 'hl-btn'; hlBtn.innerHTML = '<span class="hl-sw"></span>Stabilo'; hlBtn.hidden = true; document.body.appendChild(hlBtn);
    function selInPdf() { const sel = getSelection(); if (!sel || sel.isCollapsed || !sel.rangeCount) return null; const n = sel.anchorNode; const el = n && (n.nodeType === 1 ? n : n.parentElement); return el && el.closest && el.closest('.textLayer') && wrap.contains(el) ? sel : null; }
    const onSel = () => { hlBtn.hidden = reflowOn || !selInPdf(); };
    document.addEventListener('selectionchange', onSel);
    hlBtn.addEventListener('pointerdown', e => e.preventDefault()); // jangan hilangkan pilihan teks
    hlBtn.onclick = () => {
      const sel = selInPdf(); if (!sel) { hlBtn.hidden = true; return; }
      const text = sel.toString().replace(/\s+/g, ' ').trim(); const byPage = new Map();
      for (let r = 0; r < sel.rangeCount; r++) for (const rc of sel.getRangeAt(r).getClientRects()) {
        if (rc.width < 2 || rc.height < 2) continue;
        const cx = rc.left + rc.width / 2, cy = rc.top + rc.height / 2;
        const i = els.findIndex(e => { const b = e.getBoundingClientRect(); return cx >= b.left && cx <= b.right && cy >= b.top && cy <= b.bottom; });
        if (i < 0) continue; const b = els[i].getBoundingClientRect();
        if (!byPage.has(i)) byPage.set(i, []);
        byPage.get(i).push([(rc.left - b.left) / b.width, (rc.top - b.top) / b.height, rc.width / b.width, rc.height / b.height]);
      }
      byPage.forEach((rects, p) => { marks.hl.push({ p, rects, text, t: Date.now() }); drawMarks(p); });
      sel.removeAllRanges(); hlBtn.hidden = true;
      if (byPage.size) { saveMarks(); toast('Distabilo. Lihat di menu ⋮ → Penanda & stabilo'); }
    };
    function marksSheet() {
      const pg = marks.pages.map(p => '<div class="mk-row"><button class="mk-go" data-p="' + p + '"><span class="ic" data-ic="bookmark"></span><span>Halaman ' + (p + 1) + '</span></button><button class="ib mk-del" data-dp="' + p + '" aria-label="Hapus"><span class="ic" data-ic="close"></span></button></div>').join('');
      const hl = marks.hl.map((h, k) => '<div class="mk-row"><button class="mk-go" data-p="' + h.p + '"><span class="hl-sw"></span><span><b>' + escH(h.text.slice(0, 140) || '(stabilo)') + (h.text.length > 140 ? '…' : '') + '</b><small>Halaman ' + (h.p + 1) + '</small></span></button><button class="ib mk-del" data-dh="' + k + '" aria-label="Hapus"><span class="ic" data-ic="close"></span></button></div>').join('');
      const b = openSheet('Penanda & stabilo', (pg ? '<h4 class="mk-h">Penanda halaman</h4>' + pg : '') + (hl ? '<h4 class="mk-h">Stabilo</h4>' + hl : '') + (!pg && !hl ? '<p class="about-p">Belum ada. Pilih <b>Tandai halaman ini</b> di menu, atau tekan lama teks lalu ketuk <b>Stabilo</b>.</p>' : '') + '<p class="about-p" style="font-size:12.5px">Penanda dan stabilo tersimpan di BacaPDF; berkas PDF aslinya tidak diubah.</p>');
      b.onclick = e => {
        const del = e.target.closest('.mk-del'), go = e.target.closest('.mk-go');
        if (del) { if (del.dataset.dp != null) { const p = +del.dataset.dp; marks.pages.splice(marks.pages.indexOf(p), 1); drawMarks(p); } else { const h = marks.hl.splice(+del.dataset.dh, 1)[0]; if (h) drawMarks(h.p); } saveMarks(); marksSheet(); return; }
        if (go) { closeSheet(); v.gotoPage(+go.dataset.p + 1); }
      };
    }

    /* --- Mode baca teks: teks PDF ditata ulang mengikuti lebar layar --- */
    let reflowOn = false, rfEl = null, rfSrch = null, pdfZoom = 1, rfZoom = 1;
    function toParas(items) {
      const lines = []; let cur = '', lastY = null, lastH = 10;
      for (const it of items) {
        if (it.str === undefined) continue;
        const y = it.transform[5], h = Math.abs(it.transform[3]) || it.height || lastH;
        if (lastY !== null && Math.abs(y - lastY) > h * 0.5 && cur.trim()) { lines.push({ t: cur, y: lastY, h: lastH }); cur = ''; }
        cur += it.str; lastY = y; lastH = h;
        if (it.hasEOL) { if (cur.trim()) lines.push({ t: cur, y, h }); cur = ''; lastY = null; }
      }
      if (cur.trim()) lines.push({ t: cur, y: lastY, h: lastH });
      const paras = []; let p = null, prev = null;
      const listStart = /^\s*(\d{1,3}[.)]|[a-zA-Z][.)]|[-•–·])\s/;
      for (const l of lines) {
        const t = l.t.replace(/\s+/g, ' ').trim(); if (!t) continue;
        const gap = prev ? Math.abs(prev.y - l.y) : 0;
        if (!p || gap > Math.max(l.h, prev.h) * 1.75 || listStart.test(t) || (prev && /[.:;]$/.test(prev.t.trim()) && prev.t.trim().length < 45)) { p = { t }; paras.push(p); }
        else if (/[A-Za-z]-$/.test(p.t)) p.t = p.t.slice(0, -1) + t;
        else p.t += ' ' + t;
        prev = l;
      }
      return paras.map(x => x.t);
    }
    async function buildReflow() {
      busy(true, 'Menyusun teks…');
      const el = document.createElement('div'); el.className = 'reflow'; let html = '', any = false;
      for (let i = 0; i < N; i++) {
        const t = await pageText(i); const ps = toParas(t.tc.items); if (ps.length) any = true;
        html += '<h6 class="rf-pg" data-p="' + i + '">Halaman ' + (i + 1) + ' / ' + N + '</h6>' + (ps.length ? ps.map(x => '<p>' + escH(x) + '</p>').join('') : '<p class="rf-empty">(tidak ada teks di halaman ini)</p>');
        if (i % 25 === 24) await new Promise(r => setTimeout(r, 0));
      }
      if (!any) html = '<div class="notice">PDF ini berupa gambar (hasil pindai), jadi tidak ada teks yang bisa ditata ulang. Gunakan tampilan halaman biasa.</div>';
      el.innerHTML = html; el.hidden = true; body.appendChild(el); busy(false);
      rfSrch = domSearchable(el, { flat: false }); return el;
    }
    const rfHeads = () => rfEl.querySelectorAll('.rf-pg');
    function rfPage() { const hs = rfHeads(), mid = body.scrollTop + body.clientHeight / 3; let k = 0; for (let i = 0; i < hs.length; i++) { if (hs[i].offsetTop * rfZoomFactor() <= mid) k = i; else break; } return k; }
    const rfZoomFactor = () => 1;
    async function setReflow(on) {
      if (on === reflowOn) return;
      const p = reflowOn ? rfPage() : curPage();
      if (on && !rfEl) rfEl = await buildReflow();
      if (find.q) closeFind();
      reflowOn = on; wrap.hidden = on; rfEl.hidden = !on; hlBtn.hidden = true;
      if (on) { pdfZoom = v.zoom; v.zoom = rfZoom; rfEl.style.fontSize = (17 * rfZoom) + 'px'; const h = rfHeads()[p]; body.scrollLeft = 0; body.scrollTop = h ? h.offsetTop - 4 : 0; }
      else { rfZoom = v.zoom; v.zoom = pdfZoom; layout(); body.scrollTop = els[p].offsetTop - 6; ensure(); }
      badge((p + 1) + ' / ' + N);
    }
    // bungkus fungsi tampilan halaman agar mengikuti mode baca teks
    const P0 = { setZoom: v.setZoom, gotoPage: v.gotoPage, onScroll: v.onScroll, getPos: v.getPos, restore: v.restore, search: v.search, show: v.show, clearSearch: v.clearSearch };
    Object.assign(v, {
      zoomEl: () => reflowOn ? rfEl : wrap,
      setZoom(z) { if (!reflowOn) return P0.setZoom.call(v, z); v.zoom = rfZoom = Math.max(0.6, Math.min(3, z)); rfEl.style.fontSize = (17 * v.zoom) + 'px'; },
      gotoPage(n) { if (!reflowOn) return P0.gotoPage.call(v, n); const h = rfHeads()[n - 1]; if (h) body.scrollTop = h.offsetTop - 4; badge(n + ' / ' + N); },
      onScroll() { if (!reflowOn) return P0.onScroll.call(v); badge((rfPage() + 1) + ' / ' + N); },
      getPos() { const p = reflowOn ? { page: rfPage(), off: 0, zoom: pdfZoom, label: 'hal. ' + (rfPage() + 1) } : P0.getPos.call(v); p.reflow = reflowOn; p.rfZoom = reflowOn ? v.zoom : rfZoom; return p; },
      async restore(pos) { if (pos.rfZoom) rfZoom = pos.rfZoom; if (pos.reflow) { pdfZoom = pos.zoom || 1; await setReflow(true); v.gotoPage((pos.page || 0) + 1); } else P0.restore.call(v, pos); },
      search(q, pr) { return reflowOn ? rfSrch.search(q) : P0.search.call(v, q, pr); },
      show(k) { return reflowOn ? rfSrch.show(k) : P0.show.call(v, k); },
      clearSearch() { if (rfSrch) rfSrch.clearSearch(); P0.clearSearch.call(v); },
      fitZoom: () => 1,
      menu() {
        const bm = marks.pages.includes(reflowOn ? rfPage() : curPage());
        return [
          ['reflow', 'text', reflowOn ? 'Tampilan halaman (asli)' : 'Mode baca teks', () => setReflow(!reflowOn), reflowOn ? '' : 'Teks mengikuti lebar layar, huruf bisa diperbesar'],
          ['bm', 'bookmark', bm ? 'Hapus penanda halaman ini' : 'Tandai halaman ini', toggleBookmark],
          ['marks', 'list', 'Penanda & stabilo' + (marks.pages.length + marks.hl.length ? ' (' + (marks.pages.length + marks.hl.length) + ')' : ''), marksSheet],
          ...(marks.hl.length ? [['hlsave', 'bookmark', 'Simpan PDF dengan stabilo', () => { const m = cur.meta; closeViewer(); Tools.forCurrent('hlsave', m); }, 'Stabilo ikut tertulis di PDF baru']] : []),
          ['ptools', 'tools', 'Alat PDF untuk dokumen ini', pdfToolsForCurrent, 'Tanda tangan, nomor halaman, atur halaman, kecilkan, gabung, ke JPG, ekstrak teks']
        ];
      }
    });
    const destroy0 = v.destroy; v.destroy = () => { document.removeEventListener('selectionchange', onSel); hlBtn.remove(); destroy0(); };

    doc.getOutline().then(o => { const flat = []; const walk = (items, l) => (items || []).forEach(it => { flat.push({ title: it.title, dest: it.dest, level: l }); if (l < 3) walk(it.items, l + 1); }); walk(o, 0); v.toc = flat; }).catch(() => {});
    doc.getMetadata().then(md => { const inf = md && md.info || {}; if (inf.Title) v.info.push(['Judul', inf.Title]); if (inf.Author) v.info.push(['Penulis', inf.Author]); if (inf.Creator) v.info.push(['Dibuat dengan', inf.Creator]); }).catch(() => {});
    badge('1 / ' + N);
    return v;
  }

  /* Gambar EMF/WMF (format Windows, mis. peta yang ditempel dari GIS) tidak bisa ditampilkan WebView:
     ubah dulu menjadi PNG di dalam berkas sebelum dirender. */
  async function fixOfficeImages(blob, dir) {
    await loadScript('vendor/jszip.min.js');
    const zip = await JSZip.loadAsync(blob);
    if (!Object.keys(zip.files).some(n => n.startsWith(dir) && /\.(emf|wmf)$/i.test(n))) return blob;
    busy(true, 'Menyiapkan gambar…');
    await loadScript('emf.js');
    await EmfImg.convertZip(zip, dir);
    return zip.generateAsync({ type: 'blob', compression: 'STORE' });
  }

  /* ---------- Word (.docx) ---------- */
  async function DocxViewer(body, blob) {
    await loadScript('vendor/jszip.min.js'); await loadScript('vendor/docx-preview.min.js');
    try { blob = await fixOfficeImages(blob, 'word/media/'); } catch (e) { console.warn('gambar', e); }
    const host = document.createElement('div'); host.className = 'dom-doc'; body.appendChild(host);
    const style = document.createElement('div'); body.appendChild(style);
    await docx.renderAsync(blob, host, style, { className: 'docx', inWrapper: true, ignoreWidth: false, ignoreHeight: false, breakPages: true, ignoreLastRenderedPageBreak: false, experimental: true, useBase64URL: true, renderHeaders: true, renderFooters: true, renderFootnotes: true, renderEndnotes: true });
    const pages = host.querySelectorAll('section.docx');
    const pw = () => { const p = pages[0]; return p ? p.offsetWidth : 800; };
    const z = domZoom(host, () => Math.min(1.5, (body.clientWidth - 12) / pw()));
    const v = Object.assign(z, domSearchable(host), {
      sub: pages.length > 1 ? pages.length + ' halaman' : '',
      getPos() { return { r: body.scrollTop / Math.max(1, body.scrollHeight), zoom: this.zoom, label: Math.round(body.scrollTop / Math.max(1, body.scrollHeight - body.clientHeight) * 100) + '%' }; },
      restore(p) { if (p.zoom) this.setZoom(p.zoom); body.scrollTop = p.r * body.scrollHeight; },
      destroy() {}
    });
    v.setZoom(v.fitZoom());
    return v;
  }

  /* ---------- Word lama (.doc): tampilan teks ---------- */
  async function DocViewer(body, blob) {
    await loadScript('vendor/doctext.js');
    const r = await DocText.extract(await blob.arrayBuffer());
    const parts = [r.headers, r.body, r.footnotes && '\n— Catatan kaki —\n' + r.footnotes, r.endnotes && '\n— Catatan akhir —\n' + r.endnotes].filter(x => x && x.trim());
    body.innerHTML = '<div class="notice">Format Word lama (.doc) ditampilkan sebagai teks saja. Tata letak, gambar, dan tabel tidak ditampilkan.</div>';
    const d = document.createElement('div'); d.className = 'textdoc'; d.textContent = parts.join('\n').replace(/\r/g, '\n').replace(/\n{3,}/g, '\n\n'); body.appendChild(d);
    return textLike(body, d);
  }
  function textLike(body, d) {
    const z = domZoom(d, () => 1);
    return Object.assign(z, domSearchable(d, { flat: true }), {
      getPos() { return { r: body.scrollTop / Math.max(1, body.scrollHeight), zoom: this.zoom, label: Math.round(body.scrollTop / Math.max(1, body.scrollHeight - body.clientHeight) * 100) + '%' }; },
      restore(p) { if (p.zoom) this.setZoom(p.zoom); body.scrollTop = p.r * body.scrollHeight; }
    });
  }
  async function TextViewer(body, blob, meta) {
    const buf = await blob.arrayBuffer(); let t;
    try { t = new TextDecoder('utf-8', { fatal: true }).decode(buf); } catch (e) { t = new TextDecoder('windows-1252').decode(buf); }
    if (meta.ext === 'json') { try { t = JSON.stringify(JSON.parse(t), null, 2); } catch (e) {} }
    const d = document.createElement('div'); d.className = 'textdoc' + (/^(json|xml|log|csv)$/.test(meta.ext) ? ' mono' : ''); d.textContent = t; body.appendChild(d);
    return textLike(body, d);
  }
  async function RtfViewer(body, blob) {
    const raw = await blob.text();
    // RTF sederhana → teks: buang grup kontrol dan perintah
    let t = raw.replace(/\{\\\*[^{}]*\}/g, '').replace(/\\par[d]?/g, '\n').replace(/\\'([0-9a-f]{2})/gi, (m, h) => String.fromCharCode(parseInt(h, 16))).replace(/\\u(-?\d+)\??/g, (m, n) => String.fromCharCode((+n + 65536) % 65536)).replace(/\\[a-z]+-?\d* ?/gi, '').replace(/[{}]/g, '');
    body.innerHTML = '<div class="notice">Dokumen RTF ditampilkan sebagai teks saja.</div>';
    const d = document.createElement('div'); d.className = 'textdoc'; d.textContent = t.trim(); body.appendChild(d);
    return textLike(body, d);
  }

  /* ---------- PowerPoint (.pptx) ---------- */
  async function PptxViewer(body, blob) {
    await loadScript('vendor/pptx-preview.umd.js');
    const host = document.createElement('div'); host.className = 'pptx-host dom-doc'; body.appendChild(host);
    const W = Math.min(1100, Math.max(280, body.clientWidth - 16));
    const lib = window.pptxPreview || window['pptx-preview'];
    const pv = lib.init(host, { width: W, height: Math.round(W * 9 / 16), mode: 'list' });
    try { blob = await fixOfficeImages(blob, 'ppt/media/'); } catch (e) { console.warn('gambar', e); }
    await pv.preview(await blob.arrayBuffer());
    const slides = () => host.querySelectorAll('.pptx-preview-slide-wrapper');
    const N = pv.slideCount || slides().length;
    const z = domZoom(host, () => 1);
    function curSlide() { const s = slides(), mid = body.scrollTop + body.clientHeight / 3; let k = 0; for (let i = 0; i < s.length; i++) { if (s[i].offsetTop * (z.zoom || 1) <= mid) k = i; else break; } return k; }
    const v = Object.assign(z, domSearchable(host), {
      pages: N, unit: 'slide', sub: N + ' slide',
      gotoPage(n) { const s = slides()[n - 1]; if (s) s.scrollIntoView({ block: 'start' }); },
      onScroll() { badge('Slide ' + (curSlide() + 1) + ' / ' + N); },
      getPos() { const k = curSlide(); return { r: body.scrollTop / Math.max(1, body.scrollHeight), zoom: this.zoom, label: 'slide ' + (k + 1) }; },
      restore(p) { if (p.zoom) this.setZoom(p.zoom); body.scrollTop = p.r * body.scrollHeight; },
      destroy() { try { pv.destroy(); } catch (e) {} }
    });
    badge('Slide 1 / ' + N);
    return v;
  }
  async function OldPptViewer(body) {
    body.innerHTML = '<div class="notice"><b>Format PowerPoint lama (.ppt) belum didukung.</b><br>Simpan ulang berkas sebagai <b>.pptx</b> atau <b>PDF</b> di komputer, lalu buka lagi di BacaPDF.</div>';
    return { night: false };
  }
  async function UnknownViewer(body, blob, meta) {
    body.innerHTML = '<div class="notice"><b>Format ini belum didukung' + (meta.ext ? ' (.' + escH(meta.ext) + ')' : '') + '.</b><br>BacaPDF membuka PDF, Word (.docx/.doc), Excel (.xlsx/.xls/.ods/.csv), PowerPoint (.pptx), dan teks (.txt).</div>';
    return { night: false };
  }

  /* ---------- Excel (.xlsx, .xls, .ods, .csv) ---------- */
  async function SheetViewer(body, blob, meta) {
    await loadScript('vendor/xlsx.full.min.js');
    const buf = await blob.arrayBuffer();
    let wb;
    if (meta.ext === 'csv') { let t; try { t = new TextDecoder('utf-8', { fatal: true }).decode(buf); } catch (e) { t = new TextDecoder('windows-1252').decode(buf); } wb = XLSX.read(t, { type: 'string', raw: false }); }
    else wb = XLSX.read(buf, { type: 'array', cellStyles: false, cellDates: true, dense: false });
    const names = wb.SheetNames.filter(n => !(wb.Workbook && wb.Workbook.Sheets && (wb.Workbook.Sheets.find(s => s.name === n) || {}).Hidden));
    const foot = $('#vFoot'); foot.innerHTML = names.map((n, i) => '<button data-s="' + i + '">' + escH(n) + '</button>').join(''); foot.hidden = names.length < 2 && false; $('#viewer').classList.add('has-foot');
    const wrap = document.createElement('div'); wrap.className = 'xl-wrap dom-doc'; body.appendChild(wrap);
    const STEP = 500, MAXC = 200;
    let si = 0, shown = 0, rng = null, ws = null, search = { q: '', hits: [], cur: -1 };
    const colName = c => XLSX.utils.encode_col(c);
    // angka ditampilkan dengan pemisah Indonesia (12,5 · 1.234,50), seperti Excel berbahasa Indonesia
    const idNum = w => /^[-+(]?[\d.,\s]*\d[\d.,\s]*%?\)?$/.test(w) ? w.replace(/[.,]/g, ch => ch === '.' ? ',' : '.') : w;
    function cellText(r, c) { const cell = ws[XLSX.utils.encode_cell({ r, c })]; if (!cell) return null; if (cell.t === 'n' && cell.w != null) return idNum(String(cell.w)); return cell.w != null ? cell.w : cell.v instanceof Date ? cell.v.toLocaleDateString('id-ID') : cell.v; }
    function open(i, keep) {
      si = i; ws = wb.Sheets[names[i]]; foot.querySelectorAll('button').forEach((b, k) => b.classList.toggle('on', k === i));
      const ref = ws['!ref']; rng = ref ? XLSX.utils.decode_range(ref) : { s: { r: 0, c: 0 }, e: { r: 0, c: 0 } };
      rng.e.c = Math.min(rng.e.c, rng.s.c + MAXC - 1);
      shown = 0; wrap.innerHTML = ''; if (!keep) { body.scrollTop = 0; body.scrollLeft = 0; }
      const cols = ws['!cols'] || [];
      let h = '<table class="xl"><colgroup><col style="width:44px">';
      for (let c = rng.s.c; c <= rng.e.c; c++) { const w = cols[c] && (cols[c].wpx || (cols[c].wch && cols[c].wch * 7.5)); h += '<col' + (w ? ' style="width:' + Math.round(Math.max(30, Math.min(400, w))) + 'px"' : '') + '>'; }
      h += '</colgroup><thead><tr><th></th>'; for (let c = rng.s.c; c <= rng.e.c; c++) h += '<th>' + colName(c) + '</th>'; h += '</tr></thead><tbody></tbody></table>';
      wrap.innerHTML = h; more(Math.min(rng.e.r, rng.s.r + 40)); applyFreeze();
      $('#vSub').textContent = fmtSize(meta.size) + ' · ' + names[i] + ' · ' + (rng.e.r - rng.s.r + 1) + ' baris';
    }
    function more(upto) {
      const tb = wrap.querySelector('tbody'); const merges = (ws['!merges'] || []);
      const skip = new Set(), span = new Map();
      merges.forEach(m => { span.set(m.s.r + ':' + m.s.c, [m.e.r - m.s.r + 1, m.e.c - m.s.c + 1]); for (let r = m.s.r; r <= m.e.r; r++) for (let c = m.s.c; c <= m.e.c; c++) if (r !== m.s.r || c !== m.s.c) skip.add(r + ':' + c); });
      const end = Math.min(rng.e.r, Math.max(upto || 0, rng.s.r + shown + STEP - 1));
      let h = '';
      for (let r = rng.s.r + shown; r <= end; r++) {
        h += '<tr><th>' + (r + 1) + '</th>';
        for (let c = rng.s.c; c <= rng.e.c; c++) {
          const k = r + ':' + c; if (skip.has(k)) continue;
          const cell = ws[XLSX.utils.encode_cell({ r, c })]; const t = cellText(r, c); const sp = span.get(k);
          const cls = [cell && cell.t === 'n' ? 'n' : '', t != null && /\n/.test(t) ? 'wrap' : ''].filter(Boolean).join(' ');
          h += '<td data-r="' + r + '" data-c="' + c + '"' + (cls ? ' class="' + cls + '"' : '') + (sp ? (sp[0] > 1 ? ' rowspan="' + sp[0] + '"' : '') + (sp[1] > 1 ? ' colspan="' + sp[1] + '"' : '') : '') + '>' + (t == null ? '' : escH(t)) + '</td>';
        }
        h += '</tr>';
      }
      tb.insertAdjacentHTML('beforeend', h); shown = end - rng.s.r + 1;
      const old = wrap.querySelector('.xl-more'); if (old) old.remove();
      if (end < rng.e.r) { const b = document.createElement('button'); b.className = 'xl-more'; b.textContent = 'Tampilkan baris berikutnya (' + (end + 2) + '–' + Math.min(rng.e.r + 1, end + 1 + STEP) + ' dari ' + (rng.e.r + 1) + ')'; b.onclick = () => more(); wrap.appendChild(b); }
      paintHits();
    }
    function paintHits() {
      if (!search.q) return;
      search.hits.forEach((h, k) => { if (h.s !== si) return; const td = wrap.querySelector('td[data-r="' + h.r + '"][data-c="' + h.c + '"]'); if (td) { td.classList.add('hl'); td.classList.toggle('cur', k === search.cur); } });
    }
    /* Baris judul tetap terlihat saat digulir. Otomatis: baris pertama (dari 15 teratas) yang terisi di sebagian besar
       kolom; bisa diubah lewat menu dan diingat per lembar. */
    const frz = meta.frz || (meta.frz = {});
    function autoHeader() {
      let best = -1, cnt = [];
      for (let r = rng.s.r; r <= Math.min(rng.e.r, rng.s.r + 14); r++) { let n = 0; for (let c = rng.s.c; c <= rng.e.c; c++) { const cell = ws[XLSX.utils.encode_cell({ r, c })]; if (cell && cell.v !== '' && cell.v != null) n++; } cnt.push([r, n]); }
      const mx = Math.max(0, ...cnt.map(x => x[1])); if (mx < 2) return -1;
      const hit = cnt.find(x => x[1] >= Math.max(2, mx * 0.6)); best = hit ? hit[0] : -1;
      return best;
    }
    function headerRow() { const k = names[si]; return frz[k] != null ? frz[k] : autoHeader(); }
    function applyFreeze() {
      wrap.querySelectorAll('tr.frz').forEach(t => t.classList.remove('frz'));
      const r = headerRow(); if (r < 0 || rng.e.r - rng.s.r < 3) return;
      if (r > rng.s.r + shown - 1) more(r + 20);
      const th = wrap.querySelector('thead tr'); wrap.style.setProperty('--hh', (th ? th.getBoundingClientRect().height / (parseFloat(wrap.style.zoom) || 1) : 25) + 'px');
      const tdx = wrap.querySelector('td[data-r="' + r + '"]'); if (tdx) tdx.parentElement.classList.add('frz');
    }
    async function askHeader() {
      const r = headerRow();
      const n = await ask('Baris judul', 'Nomor baris yang tetap terlihat (0 = tidak ada)', { type: 'number', attrs: 'inputmode="numeric" min="0"', value: r >= 0 ? r + 1 : 0, ok: 'Simpan', note: 'Baris ini tetap tampil di atas saat tabel digulir ke bawah. Saat ini: ' + (r >= 0 ? 'baris ' + (r + 1) : 'tidak ada') + '.' });
      if (n == null || n === '') return; const k = parseInt(n, 10); if (isNaN(k) || k < 0) return;
      frz[names[si]] = k === 0 ? -1 : k - 1; applyFreeze(); if (!(cur && cur.temp)) putMeta(meta);
    }
    foot.onclick = e => { const b = e.target.closest('[data-s]'); if (b) { open(+b.dataset.s); paintHits(); } };
    open(0);
    const z = domZoom(wrap, () => 1);
    return Object.assign(z, {
      pages: 0, sub: names.length + ' lembar',
      async search(q) {
        const n = norm(q); search = { q, hits: [], cur: -1 };
        names.forEach((nm, s) => { const w = wb.Sheets[nm]; if (!w['!ref']) return; const R = XLSX.utils.decode_range(w['!ref']);
          for (let r = R.s.r; r <= R.e.r; r++) for (let c = R.s.c; c <= Math.min(R.e.c, R.s.c + MAXC - 1); c++) { const cell = w[XLSX.utils.encode_cell({ r, c })]; if (!cell) continue; const t = cell.t === 'n' && cell.w != null ? idNum(String(cell.w)) : cell.w != null ? cell.w : String(cell.v); if (norm(String(t)).includes(n)) search.hits.push({ s, r, c }); } });
        wrap.querySelectorAll('td.hl').forEach(td => td.classList.remove('hl', 'cur')); paintHits();
        return search.hits.length;
      },
      show(k) {
        const h = search.hits[k]; if (!h) return; search.cur = k;
        if (h.s !== si) open(h.s);
        if (h.r > rng.s.r + shown - 1) more(h.r + 50);
        wrap.querySelectorAll('td.cur').forEach(td => td.classList.remove('cur')); paintHits();
        const td = wrap.querySelector('td[data-r="' + h.r + '"][data-c="' + h.c + '"]'); if (td) { td.classList.add('hl', 'cur'); td.scrollIntoView({ block: 'center', inline: 'center' }); }
        toast(names[h.s] + ' · ' + colName(h.c) + (h.r + 1), 1500);
      },
      clearSearch() { search = { q: '', hits: [], cur: -1 }; wrap.querySelectorAll('td.hl').forEach(td => td.classList.remove('hl', 'cur')); },
      getPos() { return { s: si, top: body.scrollTop, left: body.scrollLeft, zoom: this.zoom, label: names[si] }; },
      restore(p) { if (p.s && p.s < names.length) open(p.s, true); if (p.zoom) this.setZoom(p.zoom); if (p.top > body.scrollHeight - body.clientHeight) more(Math.round(p.top / 24) + 50); body.scrollTop = p.top || 0; body.scrollLeft = p.left || 0; },
      info: [['Lembar kerja', names.join(', ')]],
      menu: () => [['frz', 'freeze', 'Baris judul tetap terlihat…', askHeader, (headerRow() >= 0 ? 'Sekarang: baris ' + (headerRow() + 1) : 'Sekarang: tidak ada')]],
      night: false,
      destroy() { foot.innerHTML = ''; foot.hidden = true; $('#viewer').classList.remove('has-foot'); }
    });
  }

  /* ---------- Mulai ---------- */
  renderRecent();
  Native.onOpenFile((file, err) => { if (err) { toast('Berkas tidak dapat dibaca: ' + (err.message || err), 4000); return; } if (file) addAndOpen(file); });
  // seret-lepas di browser
  document.addEventListener('dragover', e => e.preventDefault());
  document.addEventListener('drop', e => { e.preventDefault(); const f = e.dataTransfer.files[0]; if (f) addAndOpen(f); });
  // Dipakai tools.js (Pindai & Alat PDF)
  window.BP = { tx, groupOf, openJump: openDoc, fixOfficeImages, kindOf, extOf, $, escH, toast, busy, openSheet, closeSheet, ask, loadScript, loadPdfjs, allMeta, getMeta, getBlob, addAndOpen, fmtSize, paintIcons, IC, renderRecent, get cur() { return cur; } };
  if (location.hostname === 'localhost' && !Native.isNative) window.__TD = { addAndOpen, openDoc, allMeta, get cur() { return cur; } };
})();
