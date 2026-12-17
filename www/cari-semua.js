/* BacaPDF — cari-semua.js
   Cari kata di ISI semua dokumen yang tersimpan di BacaPDF (daftar "Terakhir dibuka").
   Teks tiap dokumen diambil sekali, disimpan di HP (IndexedDB, penyimpanan 'text'), lalu dipakai ulang.
   Semuanya offline; tidak ada yang dikirim ke mana pun. */
(function () {
  'use strict';
  const B = window.BP, $ = B.$, escH = B.escH, UI = window.ToolsUI;
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const MAXCH = 2500000, MAXBYTES = 60 * 1024 * 1024, VER = 1;
  const decodeText = buf => { try { return new TextDecoder('utf-8', { fatal: true }).decode(buf); } catch (e) { return new TextDecoder('windows-1252').decode(buf); } };
  const unent = s => s.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&#(\d+);/g, (m, n) => String.fromCharCode(+n)).replace(/&#x([0-9a-f]+);/gi, (m, h) => String.fromCharCode(parseInt(h, 16))).replace(/&amp;/g, '&');

  /* ---------- Penyimpanan indeks ---------- */
  const getIdx = id => B.tx('text', 'readonly', s => s.get(id));
  const putIdx = e => B.tx('text', 'readwrite', s => s.put(e));
  const allIdx = () => B.tx('text', 'readonly', s => s.getAll());

  /* ---------- Pengambil teks per jenis berkas: kembalikan [{ l: label, t: teks }] ---------- */
  async function extractPdf(blob, shouldStop) {
    const pdfjs = await B.loadPdfjs();
    const task = pdfjs.getDocument({ data: new Uint8Array(await blob.arrayBuffer()), cMapUrl: 'vendor/cmaps/', cMapPacked: true, isEvalSupported: false, enableXfa: false });
    const doc = await task.promise, units = []; let chars = 0, trunc = false;
    try {
      for (let i = 0; i < doc.numPages; i++) {
        if (shouldStop()) throw new Error('stop');
        const page = await doc.getPage(i + 1), tc = await page.getTextContent(); page.cleanup();
        const t = tc.items.map(it => it.str || '').join(''); // sama dengan yang dipakai pencarian di penampil PDF
        units.push({ l: 'hal. ' + (i + 1), t }); chars += t.length;
        if (chars > MAXCH) { trunc = true; break; }
        if (i % 8 === 7) await sleep(0);
      }
    } finally { doc.destroy(); }
    return { units, trunc };
  }
  async function extractDocx(blob) {
    await B.loadScript('vendor/jszip.min.js'); const z = await JSZip.loadAsync(blob), f = z.file('word/document.xml');
    if (!f) return { units: [] };
    const xml = await f.async('string'), paras = [];
    (xml.match(/<w:p[ >][\s\S]*?<\/w:p>/g) || []).forEach(p => {
      let t = ''; const re = /<w:t(?:\s[^>]*)?>([^<]*)<\/w:t>|<w:tab\/>|<w:br[^>]*\/>/g; let m;
      while ((m = re.exec(p))) t += m[1] != null ? m[1] : (m[0].startsWith('<w:tab') ? ' ' : '\n');
      if (t.trim()) paras.push(unent(t));
    });
    let text = paras.join('\n'); const trunc = text.length > MAXCH; if (trunc) text = text.slice(0, MAXCH);
    return { units: [{ l: '', t: text }], trunc };
  }
  async function extractPptx(blob) {
    await B.loadScript('vendor/jszip.min.js'); const z = await JSZip.loadAsync(blob);
    const names = Object.keys(z.files).map(n => /^ppt\/slides\/slide(\d+)\.xml$/.exec(n)).filter(Boolean).sort((a, b) => a[1] - b[1]);
    const units = []; let chars = 0;
    for (const m of names) {
      const xml = await z.file(m[0]).async('string'), parts = [];
      (xml.match(/<a:p>[\s\S]*?<\/a:p>|<a:p [\s\S]*?<\/a:p>/g) || []).forEach(p => { const t = (p.match(/<a:t>[^<]*<\/a:t>|<a:t [^>]*>[^<]*<\/a:t>/g) || []).map(x => unent(x.replace(/<[^>]+>/g, ''))).join(''); if (t.trim()) parts.push(t); });
      const t = parts.join('\n'); units.push({ l: 'slide ' + (+m[1]), t }); chars += t.length; if (chars > MAXCH) break;
    }
    return { units };
  }
  async function extractSheet(blob, ext) {
    await B.loadScript('vendor/xlsx.full.min.js'); const buf = await blob.arrayBuffer();
    const wb = ext === 'csv' ? XLSX.read(decodeText(buf), { type: 'string', raw: false }) : XLSX.read(buf, { type: 'array', cellStyles: false, cellDates: true });
    const units = []; let chars = 0, trunc = false;
    for (const n of wb.SheetNames) {
      const ws = wb.Sheets[n]; if (!ws || !ws['!ref']) continue; let t = '';
      const R = XLSX.utils.decode_range(ws['!ref']);
      outer: for (let r = R.s.r; r <= R.e.r; r++) { const row = []; for (let c = R.s.c; c <= Math.min(R.e.c, R.s.c + 199); c++) { const cell = ws[XLSX.utils.encode_cell({ r, c })]; if (cell && cell.v != null && cell.v !== '') row.push(cell.w != null ? cell.w : String(cell.v)); } if (row.length) t += row.join('\t') + '\n'; if (t.length > MAXCH / 2) { trunc = true; break outer; } }
      units.push({ l: n, t }); chars += t.length; if (chars > MAXCH) { trunc = true; break; }
    }
    return { units, trunc };
  }
  async function extractDoc(blob) { await B.loadScript('vendor/doctext.js'); const r = await DocText.extract(await blob.arrayBuffer()); return { units: [{ l: '', t: [r.headers, r.body, r.footnotes, r.endnotes].filter(Boolean).join('\n').replace(/\r/g, '\n').slice(0, MAXCH) }] }; }
  async function extractRtf(blob) {
    const raw = await blob.text();
    const t = raw.replace(/\{\\\*[^{}]*\}/g, '').replace(/\\par[d]?/g, '\n').replace(/\\'([0-9a-f]{2})/gi, (m, h) => String.fromCharCode(parseInt(h, 16))).replace(/\\u(-?\d+)\??/g, (m, n) => String.fromCharCode((+n + 65536) % 65536)).replace(/\\[a-z]+-?\d* ?/gi, '').replace(/[{}]/g, '');
    return { units: [{ l: '', t: t.trim().slice(0, MAXCH) }] };
  }
  async function extractFor(meta, blob, shouldStop) {
    const kind = B.kindOf(meta.ext);
    if (kind === 'pdf') return extractPdf(blob, shouldStop);
    if (kind === 'docx') return extractDocx(blob);
    if (kind === 'pptx') return extractPptx(blob);
    if (kind === 'sheet') return extractSheet(blob, meta.ext);
    if (kind === 'doc') return extractDoc(blob);
    if (kind === 'rtf') return extractRtf(blob);
    if (kind === 'txt') return { units: [{ l: '', t: decodeText(await blob.arrayBuffer()).slice(0, MAXCH) }] };
    return { units: [], skip: true };
  }
  async function indexOne(meta, shouldStop) {
    const blob = await B.getBlob(meta.id); let ent = { id: meta.id, v: VER, size: meta.size, units: [] };
    if (!blob) { ent.err = 'berkas tidak ada'; }
    else if (blob.size > MAXBYTES) { ent.err = 'terlalu besar untuk diindeks'; }
    else { try { const r = await extractFor(meta, blob, shouldStop); ent.units = r.units; ent.trunc = !!r.trunc; if (r.skip) ent.err = 'jenis berkas tidak punya teks'; } catch (e) { if (e && e.message === 'stop') return null; ent.err = /password/i.test(String(e && (e.name || e.message))) ? 'terkunci kata sandi' : 'tidak bisa dibaca'; } }
    await putIdx(ent); return ent;
  }

  /* ---------- Pencarian di indeks ---------- */
  const lcCache = new Map(); // id -> [teks huruf kecil per unit]
  const lcOf = ent => { let a = lcCache.get(ent.id); if (!a || a.length !== ent.units.length) { a = ent.units.map(u => u.t.toLowerCase()); lcCache.set(ent.id, a); } return a; };
  function searchEnt(ent, q) {
    const ql = q.toLowerCase(), lcs = lcOf(ent); let total = 0; const firsts = [], extras = [], seen = new Set();
    ent.units.forEach((u, ui) => {
      const lc = lcs[ui]; let i = lc.indexOf(ql);
      while (i >= 0) {
        const h = { ui, i, ord: total, label: u.l };
        if (!seen.has(ui)) { seen.add(ui); if (firsts.length < 3) firsts.push(h); } else if (extras.length < 3) extras.push(h); // utamakan halaman/lembar yang berbeda
        total++; i = lc.indexOf(ql, i + ql.length);
      }
    });
    const snips = firsts.concat(extras).slice(0, 3).sort((a, b) => a.ord - b.ord);
    return { total, snips };
  }
  function snippetHtml(ent, s, q) {
    const t = ent.units[s.ui].t, a = Math.max(0, s.i - 45), b = Math.min(t.length, s.i + q.length + 70);
    const pre = t.slice(a, s.i).replace(/\s+/g, ' '), hit = t.slice(s.i, s.i + q.length).replace(/\s+/g, ' '), post = t.slice(s.i + q.length, b).replace(/\s+/g, ' ');
    return (a > 0 ? '…' : '') + escH(pre) + '<mark>' + escH(hit) + '</mark>' + escH(post) + (b < t.length ? '…' : '');
  }

  /* ---------- Layar ---------- */
  function open(prefill) {
    let stopped = false, metas = [], ents = new Map(), q = (prefill || '').trim(), timer = null, indexing = true;
    const shouldStop = () => stopped;
    UI.push({ title: 'Cari di semua dokumen', sub: '', onClose: () => { stopped = true; }, render(body) {
      body.innerHTML = '<div class="t-pad"><label class="field" style="margin-bottom:6px"><span>Kata yang dicari di isi dokumen</span><input id="dq" type="search" autocomplete="off" enterkeyhint="search" value="' + escH(q) + '"></label>' +
        '<div id="dstat" class="t-note" style="margin:4px 0 10px"></div><div id="dres"></div></div>';
      const inp = body.querySelector('#dq'), stat = body.querySelector('#dstat'), res = body.querySelector('#dres');
      inp.oninput = () => { q = inp.value.trim(); clearTimeout(timer); timer = setTimeout(show, 250); };
      inp.onkeydown = e => { if (e.key === 'Enter') { inp.blur(); clearTimeout(timer); show(); } };
      setTimeout(() => { if (!q) inp.focus(); }, 80);
      function status(extra) {
        const done = metas.filter(m => ents.has(m.id)).length, bad = [...ents.values()].filter(e => e.err).length;
        UI.setSub(done + ' / ' + metas.length + ' dokumen siap');
        stat.innerHTML = (indexing ? 'Menyiapkan pencarian: ' + done + ' dari ' + metas.length + ' dokumen' + (extra ? ' — ' + escH(extra) : '') + '…' : 'Siap: ' + done + ' dokumen' + (bad ? ' (' + bad + ' tidak bisa dibaca)' : '') + '. Hanya dokumen di daftar "Terakhir dibuka" yang dicari.');
      }
      function show() {
        if (!q) { res.innerHTML = '<p class="t-note" style="margin:6px 0">Ketik kata yang dicari. Misalnya nama orang, nomor surat, atau istilah.</p>'; return; }
        if (q.length < 2) { res.innerHTML = '<p class="t-note" style="margin:6px 0">Ketik minimal 2 huruf.</p>'; return; }
        const ql = q.toLowerCase(), out = []; let totalHits = 0;
        metas.forEach(m => {
          const ent = ents.get(m.id), nameHit = m.name.toLowerCase().includes(ql), r = ent && !ent.err ? searchEnt(ent, q) : { total: 0, snips: [] };
          if (r.total || nameHit) { totalHits += r.total; out.push({ m, ent, r, nameHit }); }
        });
        out.sort((a, b) => b.r.total - a.r.total || b.m.opened - a.m.opened);
        res.innerHTML = (out.length ? '<p class="t-note" style="margin:2px 0 8px">' + totalHits + ' kecocokan di ' + out.length + ' dokumen' + (indexing ? ' (sementara; pengindeksan masih berjalan)' : '') + '</p>' : '<p class="t-note" style="margin:6px 0">' + (indexing ? 'Belum ada yang cocok; pengindeksan masih berjalan…' : 'Tidak ada dokumen yang memuat "' + escH(q) + '".') + '</p>') +
          out.map(({ m, ent, r, nameHit }) => '<div class="ds-doc"><div class="ds-h"><span class="ft ' + B.groupOf(m.ext) + ' sm">' + escH((m.ext || '?').toUpperCase().slice(0, 4)) + '</span><b>' + escH(m.name) + '</b><small>' + (r.total ? r.total + ' kali' : 'nama berkas cocok') + '</small></div>' +
            (r.snips.length ? r.snips.map((s, k) => '<button class="ds-hit" data-id="' + m.id + '" data-k="' + k + '">' + (s.label ? '<span class="ds-l">' + escH(s.label) + '</span>' : '') + '<span>' + snippetHtml(ent, s, q) + '</span></button>').join('') : '<button class="ds-hit" data-id="' + m.id + '" data-k="-1"><span>Buka dokumen</span></button>') +
            (r.total > r.snips.length ? '<div class="ds-more">+ ' + (r.total - r.snips.length) + ' kecocokan lain di dokumen ini (cari lagi di dalam dokumen)</div>' : '') + '</div>').join('');
        res.querySelectorAll('.ds-hit').forEach(el => el.onclick = () => {
          const m = metas.find(x => x.id === el.dataset.id), ent = ents.get(m.id), k = +el.dataset.k, r = ent && !ent.err ? searchEnt(ent, q) : { total: 0, snips: [] }, s = r.snips[k];
          const jump = s ? { q, ord: s.ord, total: r.total, page: /^(hal\.|slide) (\d+)$/.test(s.label) ? +/(\d+)$/.exec(s.label)[1] : 0 } : null;
          while (UI.depth) UI.pop();
          B.openJump(m.id, jump);
        });
      }
      (async () => {
        metas = (await B.allMeta()).sort((a, b) => b.opened - a.opened);
        const old = await allIdx(); old.forEach(e => { const m = metas.find(x => x.id === e.id); if (m && e.v === VER && e.size === m.size) ents.set(e.id, e); });
        status(); show();
        for (const m of metas) {
          if (stopped) return; if (ents.has(m.id)) continue;
          status(m.name); const e = await indexOne(m, shouldStop); if (!e) return; ents.set(m.id, e); status(); if (q) show(); await sleep(0);
        }
        indexing = false; status(); show();
      })().catch(e => { stat.textContent = 'Gagal menyiapkan pencarian: ' + (e.message || e); });
    } });
  }
  window.DeepSearch = { open };
  const btn = $('#btnDeep'); if (btn) btn.onclick = () => open($('#recentQ').value);
})();
