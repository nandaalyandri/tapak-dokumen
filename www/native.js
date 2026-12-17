/* BacaPDF — jembatan ke Android (Capacitor). Di browser semua fungsi jatuh ke cara web. */
(function () {
  'use strict';
  const C = window.Capacitor;
  const isNative = !!(C && C.isNativePlatform && C.isNativePlatform());
  const P = (C && C.Plugins) || {};
  const App = P.App, FS = P.Filesystem, Share = P.Share, Doc = P.DocFile;

  /* ---------- Berkas dari aplikasi lain ("Buka dengan" / "Bagikan ke") ---------- */
  async function readIntent(info) {
    const res = await fetch(C.convertFileSrc(info.uri));
    if (!res.ok) throw new Error('Berkas tidak dapat dibaca (' + res.status + ')');
    const blob = await res.blob();
    return new File([blob], info.name || 'dokumen', { type: info.mime || blob.type || '' });
  }
  function onOpenFile(handler) {
    if (!isNative || !Doc) return;
    const go = info => { if (info && info.uri) readIntent(info).then(f => handler(f)).catch(e => handler(null, e)); };
    Doc.addListener('file', go);
    Doc.getPending().then(go).catch(() => {});
  }

  /* ---------- Bagikan ---------- */
  function b64(buf) {
    const u = new Uint8Array(buf); let s = ''; const CH = 0x8000;
    for (let i = 0; i < u.length; i += CH) s += String.fromCharCode.apply(null, u.subarray(i, i + CH));
    return btoa(s);
  }
  async function share(blob, name) {
    if (isNative && FS && Share) {
      const path = 'bagikan/' + name.replace(/[\\/:*?"<>|]+/g, '_');
      const buf = await blob.arrayBuffer(), CH = 3 * 1024 * 1024;
      for (let off = 0; off < buf.byteLength; off += CH) {
        const data = b64(buf.slice(off, off + CH));
        if (off === 0) await FS.writeFile({ path, data, directory: 'CACHE', recursive: true });
        else await FS.appendFile({ path, data, directory: 'CACHE' });
      }
      const { uri } = await FS.getUri({ path, directory: 'CACHE' });
      await Share.share({ title: name, files: [uri], dialogTitle: 'Bagikan ' + name });
      return 'shared';
    }
    const f = new File([blob], name, { type: blob.type });
    if (navigator.canShare && navigator.canShare({ files: [f] })) { try { await navigator.share({ files: [f], title: name }); return 'shared'; } catch (e) { if (e.name === 'AbortError') return 'cancel'; } }
    const u = URL.createObjectURL(blob), a = document.createElement('a'); a.href = u; a.download = name; document.body.appendChild(a); a.click();
    setTimeout(() => { URL.revokeObjectURL(u); a.remove(); }, 4000);
    return 'downloaded';
  }

  /* Bagikan beberapa berkas sekaligus: [{ blob, name }] */
  async function shareMany(files) {
    const clean = n => n.replace(/[\\/:*?"<>|]+/g, '_');
    if (isNative && FS && Share) {
      const uris = [], CH = 3 * 1024 * 1024, dir = 'bagikan/' + Date.now().toString(36) + '/';
      for (const f of files) {
        const path = dir + clean(f.name), buf = await f.blob.arrayBuffer();
        for (let off = 0; off < buf.byteLength; off += CH) {
          const data = b64(buf.slice(off, off + CH));
          if (off === 0) await FS.writeFile({ path, data, directory: 'CACHE', recursive: true });
          else await FS.appendFile({ path, data, directory: 'CACHE' });
        }
        uris.push((await FS.getUri({ path, directory: 'CACHE' })).uri);
      }
      try { await Share.share({ title: files[0].name, files: uris, dialogTitle: 'Bagikan ' + files.length + ' berkas' }); } catch (e) { if (!/cancel/i.test(String(e && (e.message || e)))) throw e; return 'cancel'; }
      return 'shared';
    }
    const fl = files.map(f => new File([f.blob], clean(f.name), { type: f.blob.type }));
    if (navigator.canShare && navigator.canShare({ files: fl })) { try { await navigator.share({ files: fl }); return 'shared'; } catch (e) { if (e.name === 'AbortError') return 'cancel'; } }
    for (const f of fl) { const u = URL.createObjectURL(f), a = document.createElement('a'); a.href = u; a.download = f.name; document.body.appendChild(a); a.click(); await new Promise(r => setTimeout(r, 400)); setTimeout(() => { URL.revokeObjectURL(u); a.remove(); }, 4000); }
    return 'downloaded';
  }

  function onBack(handler) { if (isNative && App) App.addListener('backButton', () => handler()); }
  function onPause(handler) { if (isNative && App) App.addListener('pause', handler); else document.addEventListener('visibilitychange', () => { if (document.hidden) handler(); }); }
  function exitApp() { if (isNative && App && App.exitApp) App.exitApp(); }
  async function appInfo() { try { return isNative && App ? await App.getInfo() : null; } catch (e) { return null; } }

  window.Native = { isNative, onOpenFile, share, shareMany, onBack, onPause, exitApp, appInfo };
})();
