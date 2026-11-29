/* BacaPDF — flip-make.js: menyusun berkas flipbook HTML (satu berkas, offline).
   Dua jenis: "book" (potret, dibalik ke samping) dan "cal" (kalender lanskap, dibalik ke atas, jilid spiral opsional).
   Halaman = gambar (webp/jpeg data URL); teks halaman disisipkan untuk pencarian; tautan PDF jadi area yang bisa diketuk.
   Diadaptasi dari Konverter Flipbook (StPageFlip, MIT). */
(function(){
'use strict';
var THEMES = {
  forest:{name:'Hijau hutan',a:'#1E5631',bg1:'#21342A',bg2:'#13201A',bg3:'#0C140F',hi:'#E2C46A'},
  emerald:{name:'Hijau zamrud',a:'#0F6B5C',bg1:'#173A34',bg2:'#0E2420',bg3:'#081512',hi:'#F0C987'},
  olive:{name:'Hijau zaitun',a:'#5B6B2A',bg1:'#323A1F',bg2:'#1F2513',bg3:'#13170B',hi:'#E9D48A'},
  teal:{name:'Toska',a:'#1B7A86',bg1:'#1A3B42',bg2:'#10252A',bg3:'#091719',hi:'#F4D58D'},
  ocean:{name:'Biru laut',a:'#1F6FB2',bg1:'#1C344D',bg2:'#122233',bg3:'#0A1520',hi:'#FFD27A'},
  navy:{name:'Biru tua',a:'#1D3557',bg1:'#22324A',bg2:'#141E2E',bg3:'#0B111B',hi:'#9EC5F0'},
  purple:{name:'Ungu',a:'#5B3F8C',bg1:'#2F2643',bg2:'#1D182B',bg3:'#110E1A',hi:'#E8C77A'},
  maroon:{name:'Marun',a:'#7D1F2E',bg1:'#3B2228',bg2:'#251519',bg3:'#160C0F',hi:'#F0C38A'},
  terracotta:{name:'Terakota',a:'#A3472A',bg1:'#43281F',bg2:'#2A1912',bg3:'#190F0B',hi:'#F5D08C'},
  bark:{name:'Cokelat kayu',a:'#7A4B28',bg1:'#3A2C22',bg2:'#221911',bg3:'#150F0A',hi:'#E7C27A'},
  gold:{name:'Emas',a:'#9A7413',bg1:'#3D331B',bg2:'#272010',bg3:'#171309',hi:'#F6DE9A'},
  slate:{name:'Abu baja',a:'#46596B',bg1:'#2B343D',bg2:'#1B2127',bg3:'#101418',hi:'#CFE3F2'},
  charcoal:{name:'Arang',a:'#3A3A3A',bg1:'#2E2E2E',bg2:'#1C1C1C',bg3:'#111111',hi:'#E6D3A3'}
};
function esc(s){ return String(s).replace(/[&<>"]/g, function(c){ return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
var book = (function(){
var L = {
  id: { open: 'Membuka buku…', hint: 'Tarik sudut halaman untuk membalik · klik dua kali untuk memperbesar', pages: 'Halaman', search: 'Cari', zoom: 'Perbesar', full: 'Layar penuh', ph: 'Cari kata di dokumen…', none: 'Tidak ditemukan.', match: 'temuan', pg: 'Hal.', first: 'Halaman pertama', last: 'Halaman terakhir', prev: 'Sebelumnya', next: 'Berikutnya', close: 'Tutup', go: 'Ke halaman' },
  en: { open: 'Opening the book…', hint: 'Drag a page corner to turn · double-click to zoom', pages: 'Pages', search: 'Search', zoom: 'Zoom', full: 'Fullscreen', ph: 'Search the document…', none: 'No matches.', match: 'matches', pg: 'Page', first: 'First page', last: 'Last page', prev: 'Previous', next: 'Next', close: 'Close', go: 'Go to page' }
};
function lk(p){ return (p.links || []).map(function(k){ var st = ' style="left:' + k.x + '%;top:' + k.y + '%;width:' + k.w + '%;height:' + k.h + '%"'; return k.u ? '<a class="lk" href="' + esc(k.u) + '" target="_blank" rel="noopener noreferrer" title="' + esc(k.u) + '"' + st + '></a>' : '<a class="lk" href="#" data-p="' + (k.p + 1) + '"' + st + '></a>'; }).join(''); }
function makeBook(o){
  var t = THEMES[o.theme] || THEMES.forest, l = L[o.lang] || L.id, N = o.pages.length;
  var W = o.pages[0].w, H = o.pages[0].h;
  var SC = '<' + 'script', SE = '<' + '/script>';
  var pagesHtml = o.pages.map(function(p, i){
    return '<div class="page" data-density="' + (o.hard && i === 0 ? 'hard' : 'soft') + '"><img alt="' + l.pg + ' ' + (i + 1) + '" src="' + p.src + '" draggable="false">' + lk(p) + '</div>';
  }).join('\n');
  var hasText = o.pages.some(function(p){ return p.text && p.text.length > 3; });
  var texts = JSON.stringify(o.pages.map(function(p){ return p.text || ''; })).replace(/<\//g, '<\\/');
  var css = [
    ':root{--a:' + t.a + ';--hi:' + t.hi + ';--ink:#F1EEE4;--muted:#AEB8B0;--line:rgba(255,255,255,.16)}',
    '*{box-sizing:border-box}html,body{margin:0;height:100%;color:var(--ink);font-family:"Segoe UI",system-ui,-apple-system,Roboto,Arial,sans-serif;overflow:hidden}',
    'body{background:radial-gradient(ellipse at 50% 40%,' + t.bg1 + ' 0%,' + t.bg2 + ' 60%,' + t.bg3 + ' 100%)}',
    '.top{position:fixed;top:0;left:0;right:0;height:54px;display:flex;align-items:center;justify-content:space-between;gap:14px;padding:0 18px;background:rgba(0,0,0,.35);border-bottom:1px solid var(--line);z-index:20}',
    '.top .t{display:flex;align-items:center;gap:10px;min-width:0;font-weight:700;font-size:15px;letter-spacing:.04em;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}',
    '.top .t img{width:34px;height:34px;border-radius:50%;background:#fff;flex:none}',
    '.top .t span{overflow:hidden;text-overflow:ellipsis}',
    '.top .k{font-size:12px;letter-spacing:.14em;text-transform:uppercase;color:var(--hi);white-space:nowrap}',
    '.stage{position:fixed;top:54px;bottom:66px;left:0;right:0;display:flex;align-items:center;justify-content:center;padding:18px 60px}',
    '#book{width:100%;height:100%}.page{background:#fff;overflow:hidden}',
    '.page img{display:block;width:100%;height:100%;object-fit:fill;user-select:none;-webkit-user-drag:none}',
    '.nav{position:fixed;top:50%;transform:translateY(-50%);width:44px;height:88px;border:1px solid var(--line);background:rgba(0,0,0,.3);color:var(--hi);font-size:26px;cursor:pointer;z-index:15;border-radius:4px}',
    '.nav:hover{background:var(--a)}.nav.prev{left:8px}.nav.next{right:8px}',
    '.bar{position:fixed;bottom:0;left:0;right:0;height:66px;display:flex;align-items:center;justify-content:center;gap:8px;background:rgba(0,0,0,.4);border-top:1px solid var(--line);z-index:20;padding:0 12px}',
    '.bar button{height:38px;min-width:42px;padding:0 12px;border:1px solid var(--line);background:transparent;color:var(--ink);font:600 13px inherit;font-family:inherit;letter-spacing:.06em;text-transform:uppercase;cursor:pointer;border-radius:4px;white-space:nowrap}',
    '.bar button:hover,.bar button[aria-expanded="true"]{background:var(--a);border-color:var(--a)}',
    '.bar button:focus-visible,.nav:focus-visible{outline:2px solid var(--hi);outline-offset:2px}',
    '.bar .pc{min-width:110px;text-align:center;font-weight:700;font-size:14px;letter-spacing:.08em;color:var(--hi);font-variant-numeric:tabular-nums}',
    '.bar input{width:58px;height:38px;border:1px solid var(--line);background:rgba(0,0,0,.35);color:var(--ink);font:600 14px inherit;font-family:inherit;text-align:center;border-radius:4px}',
    '.credit{position:fixed;left:16px;bottom:22px;font-size:11.5px;letter-spacing:.06em;color:var(--muted);z-index:21;white-space:nowrap}.credit b{color:var(--hi);font-weight:600}',
    '.i{display:none}',
    '.lk{position:absolute;display:block;z-index:3;border-radius:2px;-webkit-tap-highlight-color:rgba(255,220,0,.3)}.lk:hover,.lk:focus-visible{background:rgba(255,214,0,.22);outline:2px solid var(--hi)}#snd.off{opacity:.45}',
    '.panel{position:fixed;bottom:74px;left:50%;transform:translateX(-50%);width:min(520px,calc(100vw - 32px));max-height:min(580px,calc(100vh - 150px));overflow:auto;background:' + t.bg3 + ';border:1px solid var(--line);border-radius:6px;padding:12px;z-index:30;display:none;box-shadow:0 20px 60px rgba(0,0,0,.5)}',
    '.panel.open{display:block}.panel h3{margin:2px 4px 10px;font-size:12px;letter-spacing:.18em;text-transform:uppercase;color:var(--hi)}',
    '.thumbs{display:grid;grid-template-columns:repeat(auto-fill,minmax(88px,1fr));gap:10px}',
    '.thumbs button{border:1px solid var(--line);background:none;padding:4px 4px 6px;border-radius:4px;cursor:pointer;color:var(--muted);font-size:11px}',
    '.thumbs button:hover{border-color:var(--hi);color:var(--ink)}.thumbs img{display:block;width:100%;height:auto;background:#fff;margin-bottom:4px}',
    '.panel input{width:100%;height:40px;margin:0 0 8px;padding:0 12px;border:1px solid var(--line);background:rgba(0,0,0,.35);color:var(--ink);font-size:15px;font-family:inherit;border-radius:4px}',
    '.res button{display:block;width:100%;padding:8px;border:0;border-bottom:1px solid var(--line);background:none;color:var(--ink);font-size:14px;font-family:inherit;text-align:left;cursor:pointer}',
    '.res button:hover{background:var(--a)}.res small{display:block;color:var(--muted);font-size:12.5px;line-height:1.35;margin-top:2px}.res mark{background:var(--hi);color:#111;padding:0 2px}.res .e{padding:8px;color:var(--muted)}',
    '.zoom{position:fixed;inset:0;background:rgba(5,8,6,.96);z-index:50;display:none;overflow:auto;cursor:zoom-out}.zoom.open{display:block}',
    '.zoom .w{display:flex;justify-content:center;gap:12px;padding:24px;min-width:max-content}.zoom img{width:min(' + W + 'px,92vw);height:auto;background:#fff;box-shadow:0 10px 40px rgba(0,0,0,.6)}.zoom.two img{width:min(' + W + 'px,46vw)}',
    '.zoom .x{position:fixed;top:14px;right:18px;width:44px;height:44px;border:1px solid var(--line);background:' + t.bg3 + ';color:var(--hi);font-size:22px;cursor:pointer;border-radius:50%}',
    '.hint{position:fixed;left:50%;bottom:78px;transform:translateX(-50%);font-size:12px;letter-spacing:.12em;text-transform:uppercase;color:var(--muted);z-index:10;transition:opacity .6s;white-space:nowrap}',
    '.loading{position:fixed;inset:0;display:flex;align-items:center;justify-content:center;font-weight:700;font-size:14px;letter-spacing:.2em;text-transform:uppercase;color:var(--hi);z-index:60;background:' + t.bg2 + '}',
    '@media (max-width:1100px){.credit{bottom:auto;top:62px;left:50%;transform:translateX(-50%)}}',
    '@media (max-width:760px){.top .k{display:none}.stage{padding:30px 8px 10px}.nav,.hint{display:none}.bar{gap:6px}.bar .h{display:none}.bar .pc{min-width:72px}.bar button{padding:0 10px;font-size:18px}.bar .lb{display:none}.bar .i{display:inline}.zoom img,.zoom.two img{width:180vw}}'
  ].join('\n');
  var js = [
    '(function(){var N=' + N + ',T=' + (hasText ? 'JSON.parse(document.getElementById("txt").textContent)' : '[]') + ',L=' + JSON.stringify(l) + ';',
    'var book=document.getElementById("book");',
    'var bw=book.clientWidth,bh=book.clientHeight,mw=bw<bh*0.9?Math.ceil(bw/2)+2:150;',
    'var pf=new St.PageFlip(book,{width:' + W + ',height:' + H + ',size:"stretch",minWidth:mw,maxWidth:' + Math.max(W, 1600) + ',minHeight:150,maxHeight:' + Math.max(H, 2264) + ',showCover:true,usePortrait:true,maxShadowOpacity:0.45,flippingTime:850,mobileScrollSupport:false});',
    'pf.loadFromHTML(document.querySelectorAll("#book .page"));',
    'var pc=document.getElementById("pc");',
    'function vis(){var i=pf.getCurrentPageIndex();if(pf.getOrientation()==="portrait"||i===0)return[i];var a=i%2===1?i:i-1;return a+1<N?[a,a+1]:[a];}',
    'function lab(){var v=vis();pc.textContent=(v.length>1?(v[0]+1)+"–"+(v[1]+1):(v[0]+1))+" / "+N;}',
    'function done(){lab();var l=document.getElementById("ld");if(l)l.remove();}pf.on("init",done);setTimeout(done,2500);',
    'pf.on("flip",lab);pf.on("changeOrientation",lab);var hint=document.getElementById("hint");pf.on("flip",function(){hint.style.opacity=0;});',
    'function prev(){pf.flipPrev();}function next(){pf.flipNext();}function goTo(p){pf.flip(Math.max(0,Math.min(N-1,p-1)));}',
    '["prev","prev2"].forEach(function(id){document.getElementById(id).onclick=prev;});["next","next2"].forEach(function(id){document.getElementById(id).onclick=next;});',
    'document.getElementById("first").onclick=function(){pf.flip(0);};document.getElementById("last").onclick=function(){pf.flip(N-1);};',
    'var go=document.getElementById("go");go.addEventListener("change",function(){goTo(parseInt(go.value,10)||1);go.value="";});',
    'var imgs=document.querySelectorAll("#book .page img"),th=document.getElementById("th");',
    'var thumbsBuilt=false;function buildThumbs(){if(thumbsBuilt)return;thumbsBuilt=true;for(var i=0;i<N;i++){var b=document.createElement("button");b.type="button";b.dataset.p=i+1;var im=document.createElement("img");im.src=imgs[i].src;im.alt="";im.loading="lazy";b.appendChild(im);b.appendChild(document.createTextNode(L.pg+" "+(i+1)));th.appendChild(b);}}',
    'var P={pb:document.getElementById("pages"),sb:document.getElementById("srch")};',
    'function closeP(ex){Object.keys(P).forEach(function(k){if(k!==ex&&P[k]){P[k].classList.remove("open");var b=document.getElementById(k);if(b)b.setAttribute("aria-expanded",false);}});}',
    'Object.keys(P).forEach(function(k){var b=document.getElementById(k);if(!b||!P[k])return;b.onclick=function(){closeP(k);if(k==="pb")buildThumbs();var o=P[k].classList.toggle("open");b.setAttribute("aria-expanded",o);if(o&&k==="sb")document.getElementById("q").focus();};P[k].addEventListener("click",function(e){var t=e.target.closest("button[data-p]");if(!t)return;goTo(+t.dataset.p);closeP();});});',
    'var q=document.getElementById("q"),res=document.getElementById("res");',
    'function es(s){return s.replace(/[&<>]/g,function(c){return{"&":"&amp;","<":"&lt;",">":"&gt;"}[c];});}',
    'if(q)q.addEventListener("input",function(){var term=q.value.trim();res.innerHTML="";if(term.length<2)return;var lo=term.toLowerCase(),out=[];T.forEach(function(t,i){var tl=t.toLowerCase(),j=tl.indexOf(lo);if(j<0)return;var n=tl.split(lo).length-1,s=Math.max(0,j-50);out.push("<button type=\\"button\\" data-p=\\""+(i+1)+"\\">"+L.pg+" "+(i+1)+" · "+n+" "+L.match+"<small>"+(s>0?"…":"")+es(t.slice(s,j))+"<mark>"+es(t.slice(j,j+term.length))+"</mark>"+es(t.slice(j+term.length,j+term.length+70))+"…</small></button>");});res.innerHTML=out.length?out.join(""):"<div class=\\"e\\">"+L.none+"</div>";});',
    'var zoom=document.getElementById("zoom"),zw=document.getElementById("zw");',
    'function openZ(){var v=vis();zw.innerHTML="";v.forEach(function(i){var im=new Image();im.src=imgs[i].src;im.alt=L.pg+" "+(i+1);zw.appendChild(im);});zoom.classList.toggle("two",v.length>1);zoom.classList.add("open");zoom.scrollTop=0;}',
    'function closeZ(){zoom.classList.remove("open");}document.getElementById("zb").onclick=openZ;book.addEventListener("dblclick",openZ);',
    'zoom.addEventListener("click",function(e){if(e.target===zoom||e.target.id==="zx"||e.target.tagName==="IMG")closeZ();});',
    'document.getElementById("fs").onclick=function(){try{if(!document.fullscreenElement)document.documentElement.requestFullscreen();else document.exitFullscreen();}catch(e){}};',
    'document.addEventListener("keydown",function(e){if(e.target===go||e.target===q){if(e.key==="Escape")closeP();return;}if(e.key==="Escape"){closeZ();closeP();return;}if(zoom.classList.contains("open"))return;if(e.key==="ArrowRight"||e.key==="PageDown")next();else if(e.key==="ArrowLeft"||e.key==="PageUp")prev();else if(e.key==="Home")pf.flip(0);else if(e.key==="End")pf.flip(N-1);});',
    (o.sound ? 'var AC=null,SN=true,sb=document.getElementById("snd");sb.onclick=function(){SN=!SN;sb.classList.toggle("off",!SN);sb.setAttribute("aria-pressed",SN);};function snd(){if(!SN)return;try{AC=AC||new(window.AudioContext||window.webkitAudioContext)();var sr=AC.sampleRate,d=0.34,b=AC.createBuffer(1,Math.round(sr*d),sr),c=b.getChannelData(0);for(var i=0;i<c.length;i++){var t=i/c.length;c[i]=(Math.random()*2-1)*Math.pow(1-t,2.2)*Math.min(1,t*14)*0.55;}var s=AC.createBufferSource();s.buffer=b;var f=AC.createBiquadFilter();f.type="bandpass";f.frequency.value=2200;f.Q.value=0.6;s.connect(f);f.connect(AC.destination);s.start();}catch(e){}}pf.on("changeState",function(e){if(e.data==="flipping")snd();});' : ''),
    'document.addEventListener("click",function(e){var a=e.target.closest&&e.target.closest("a.lk[data-p]");if(!a)return;e.preventDefault();e.stopPropagation();goTo(+a.dataset.p);},true);',
    '})();'
  ].join('\n');
  var title = esc(o.title || 'Flipbook');
  return '<!doctype html>\n<html lang="' + (o.lang === 'en' ? 'en' : 'id') + '">\n<head>\n<meta charset="utf-8">\n<meta name="viewport" content="width=device-width, initial-scale=1">\n<meta name="generator" content="BacaPDF">\n<title>' + title + '</title>\n<style>\n' + css + '\n</style>\n</head>\n<body>\n' +
    '<div class="loading" id="ld">' + l.open + '</div>\n' +
    '<header class="top"><div class="t">' + '<span>' + title + '</span></div><div class="k">' + esc(o.sub || '') + '</div></header>\n' +
    '<main class="stage"><div id="book">\n' + pagesHtml + '\n</div></main>\n' +
    '<button class="nav prev" id="prev" aria-label="' + l.prev + '">‹</button><button class="nav next" id="next" aria-label="' + l.next + '">›</button>\n' +
    '<div class="hint" id="hint">' + l.hint + '</div>\n' +
    (o.credit ? '<div class="credit">Created by <b>BacaPDF</b></div>\n' : '') +
    '<div class="panel" id="pages" aria-label="' + l.pages + '"><h3>' + l.pages + '</h3><div class="thumbs" id="th"></div></div>\n' +
    (hasText ? '<div class="panel" id="srch" role="search"><h3>' + l.search + '</h3><input id="q" type="search" placeholder="' + l.ph + '" aria-label="' + l.search + '"><div class="res" id="res"></div></div>\n' : '') +
    '<div class="zoom" id="zoom"><button class="x" id="zx" aria-label="' + l.close + '">×</button><div class="w" id="zw"></div></div>\n' +
    '<footer class="bar">' +
    '<button type="button" id="first" class="h" aria-label="' + l.first + '">⏮</button>' +
    '<button type="button" id="prev2" aria-label="' + l.prev + '">◀</button><div class="pc" id="pc">1 / ' + N + '</div><button type="button" id="next2" aria-label="' + l.next + '">▶</button>' +
    '<button type="button" id="last" class="h" aria-label="' + l.last + '">⏭</button>' +
    '<input id="go" class="h" type="number" min="1" max="' + N + '" placeholder="#" aria-label="' + l.go + '">' +
    '<button type="button" id="pb" aria-expanded="false" aria-label="' + l.pages + '"><span class="lb">' + l.pages + '</span><span class="i">▦</span></button>' +
    (hasText ? '<button type="button" id="sb" aria-expanded="false" aria-label="' + l.search + '"><span class="lb">' + l.search + '</span><span class="i">⌕</span></button>' : '') +
    '<button type="button" id="zb" aria-label="' + l.zoom + '"><span class="lb">' + l.zoom + '</span><span class="i">⤢</span></button>' +
    (o.sound ? '<button type="button" id="snd" aria-pressed="true" aria-label="' + (o.lang === 'en' ? 'Sound' : 'Suara') + '" title="' + (o.lang === 'en' ? 'Sound' : 'Suara') + '">\u266a</button>' : '') +
    '<button type="button" id="fs" class="h">' + l.full + '</button></footer>\n' +
    (hasText ? SC + ' id="txt" type="application/json">' + texts + SE + '\n' : '') +
    SC + '>' + o.lib.pf + SE + '\n' + SC + '>' + js + SE + '\n</body>\n</html>\n';
}

return makeBook;
})();
var cal = (function(){
var L = {
  id: { open: 'Membuka buku\u2026', hint: 'Klik bagian bawah, geser ke atas, atau scroll untuk membalik halaman', rot: 'Putar ponsel ke posisi mendatar agar halaman tampil lebih besar', pages: 'Halaman', search: 'Cari', zoom: 'Perbesar', full: 'Layar penuh', ph: 'Cari kata di dokumen\u2026', none: 'Tidak ditemukan.', match: 'temuan', pg: 'Hal.', first: 'Halaman pertama', last: 'Halaman terakhir', prev: 'Sebelumnya', next: 'Berikutnya', close: 'Tutup', go: 'Ke halaman', zin: 'Perbesar', zout: 'Perkecil', fitw: 'Pas lebar', fith: 'Pas tinggi', zlev: 'Tingkat zoom' },
  en: { open: 'Opening the book\u2026', hint: 'Click the lower half, swipe up, or scroll to turn the page', rot: 'Turn your phone sideways for a larger page', pages: 'Pages', search: 'Search', zoom: 'Zoom', full: 'Fullscreen', ph: 'Search the document\u2026', none: 'No matches.', match: 'matches', pg: 'Page', first: 'First page', last: 'Last page', prev: 'Previous', next: 'Next', close: 'Close', go: 'Go to page', zin: 'Zoom in', zout: 'Zoom out', fitw: 'Fit width', fith: 'Fit height', zlev: 'Zoom level' }
};
function lk(p){ return (p.links || []).map(function(k){ var st = ' style="left:' + k.x + '%;top:' + k.y + '%;width:' + k.w + '%;height:' + k.h + '%"'; return k.u ? '<a class="lk" href="' + esc(k.u) + '" target="_blank" rel="noopener noreferrer" title="' + esc(k.u) + '"' + st + '></a>' : '<a class="lk" href="#" data-p="' + (k.p + 1) + '"' + st + '></a>'; }).join(''); }
function makeBook(o){
  var t = THEMES[o.theme] || THEMES.forest, l = L[o.lang] || L.id, N = o.pages.length;
  var W = o.pages[0].w, H = o.pages[0].h;
  var SC = '<' + 'script', SE = '<' + '/script>';
  var pagesHtml = o.pages.map(function(p, i){
    return '<div class="page" data-density="' + (o.hard && i === 0 ? 'hard' : 'soft') + '"><div class="pw"><img alt="' + l.pg + ' ' + (i + 1) + '" src="' + p.src + '" draggable="false">' + lk(p) + '</div></div>';
  }).join('\n');
  var hasText = o.pages.some(function(p){ return p.text && p.text.length > 3; });
  var texts = JSON.stringify(o.pages.map(function(p){ return p.text || ''; })).replace(/<\//g, '<\\/');
  var css = [
    ':root{--a:' + t.a + ';--hi:' + t.hi + ';--ink:#F1EEE4;--muted:#AEB8B0;--line:rgba(255,255,255,.16)}',
    '*{box-sizing:border-box}html,body{margin:0;height:100%;color:var(--ink);font-family:"Segoe UI",system-ui,-apple-system,Roboto,Arial,sans-serif;overflow:hidden}',
    'body{background:radial-gradient(ellipse at 50% 40%,' + t.bg1 + ' 0%,' + t.bg2 + ' 60%,' + t.bg3 + ' 100%)}',
    '.top{position:fixed;top:0;left:0;right:0;height:54px;display:flex;align-items:center;justify-content:space-between;gap:14px;padding:0 18px;background:rgba(0,0,0,.35);border-bottom:1px solid var(--line);z-index:20}',
    '.top .t{display:flex;align-items:center;gap:10px;min-width:0;font-weight:700;font-size:15px;letter-spacing:.04em;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}',
    '.top .t img{width:34px;height:34px;border-radius:50%;background:#fff;flex:none}',
    '.top .t span{overflow:hidden;text-overflow:ellipsis}',
    '.top .k{font-size:12px;letter-spacing:.14em;text-transform:uppercase;color:var(--hi);white-space:nowrap}',
    '.stage{position:fixed;top:54px;bottom:66px;left:0;right:0;overflow:hidden;touch-action:none;cursor:pointer}',
    '.stf__parent{background:transparent}.page{box-shadow:0 18px 50px rgba(0,0,0,.45)}',
    '#spiral{position:fixed;z-index:12;pointer-events:none}#spiral svg{display:block;overflow:visible}',
    '.rtip{display:none;position:fixed;left:16px;right:16px;top:86px;text-align:center;font-size:12.5px;line-height:1.4;color:var(--muted);z-index:10}',
    '@media (max-width:760px) and (orientation:portrait){.rtip{display:block}}',
    '@media (max-height:520px){.top{height:40px}.top .t img{width:26px;height:26px}.stage{top:40px;bottom:48px}.bar{height:48px}.bar button,.bar input{height:34px}.hint,.credit,.rtip{display:none}.nav{width:40px;height:40px}.nav.prev{top:calc(50% - 44px)}.panel{bottom:56px}}',
    '#rot{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%) rotate(90deg);transform-origin:50% 50%}#book{width:100%;height:100%}.page{background:#fff;overflow:hidden}',
    '.page .pw{position:absolute;left:50%;top:50%;width:var(--ph,10px);height:var(--pw,10px);transform:translate(-50%,-50%) rotate(-90deg)}.page img{display:block;width:100%;height:100%;max-width:none;user-select:none;-webkit-user-drag:none;pointer-events:none}',
    '.nav{position:fixed;right:12px;width:48px;height:48px;border:1px solid var(--line);background:rgba(0,0,0,.3);color:var(--hi);font-size:18px;cursor:pointer;z-index:15;border-radius:50%}',
    '.nav:hover{background:var(--a)}.nav.prev{top:calc(50% - 4px - 48px)}.nav.next{top:calc(50% + 4px)}',
    '.bar{position:fixed;bottom:0;left:0;right:0;height:66px;display:flex;align-items:center;justify-content:center;gap:8px;background:rgba(0,0,0,.4);border-top:1px solid var(--line);z-index:20;padding:0 12px}',
    '.bar button{height:38px;min-width:42px;padding:0 12px;border:1px solid var(--line);background:transparent;color:var(--ink);font:600 13px inherit;font-family:inherit;letter-spacing:.06em;text-transform:uppercase;cursor:pointer;border-radius:4px;white-space:nowrap}',
    '.bar button:hover,.bar button[aria-expanded="true"]{background:var(--a);border-color:var(--a)}',
    '.bar button:focus-visible,.nav:focus-visible{outline:2px solid var(--hi);outline-offset:2px}',
    '.bar .pc{min-width:110px;text-align:center;font-weight:700;font-size:14px;letter-spacing:.08em;color:var(--hi);font-variant-numeric:tabular-nums}',
    '.bar input{width:58px;height:38px;border:1px solid var(--line);background:rgba(0,0,0,.35);color:var(--ink);font:600 14px inherit;font-family:inherit;text-align:center;border-radius:4px}',
    '.credit{position:fixed;left:16px;bottom:22px;font-size:11.5px;letter-spacing:.06em;color:var(--muted);z-index:21;white-space:nowrap}.credit b{color:var(--hi);font-weight:600}',
    '.i{display:none}',
    '.lk{position:absolute;display:block;z-index:3;border-radius:2px;-webkit-tap-highlight-color:rgba(255,220,0,.3)}.lk:hover,.lk:focus-visible{background:rgba(255,214,0,.22);outline:2px solid var(--hi)}#snd.off{opacity:.45}',
    '.panel{position:fixed;bottom:74px;left:50%;transform:translateX(-50%);width:min(520px,calc(100vw - 32px));max-height:min(580px,calc(100vh - 150px));overflow:auto;background:' + t.bg3 + ';border:1px solid var(--line);border-radius:6px;padding:12px;z-index:30;display:none;box-shadow:0 20px 60px rgba(0,0,0,.5)}',
    '.panel.open{display:block}.panel h3{margin:2px 4px 10px;font-size:12px;letter-spacing:.18em;text-transform:uppercase;color:var(--hi)}',
    '.thumbs{display:grid;grid-template-columns:repeat(auto-fill,minmax(88px,1fr));gap:10px}',
    '.thumbs button{border:1px solid var(--line);background:none;padding:4px 4px 6px;border-radius:4px;cursor:pointer;color:var(--muted);font-size:11px}',
    '.thumbs button:hover{border-color:var(--hi);color:var(--ink)}.thumbs img{display:block;width:100%;height:auto;background:#fff;margin-bottom:4px}',
    '.panel input{width:100%;height:40px;margin:0 0 8px;padding:0 12px;border:1px solid var(--line);background:rgba(0,0,0,.35);color:var(--ink);font-size:15px;font-family:inherit;border-radius:4px}',
    '.res button{display:block;width:100%;padding:8px;border:0;border-bottom:1px solid var(--line);background:none;color:var(--ink);font-size:14px;font-family:inherit;text-align:left;cursor:pointer}',
    '.res button:hover{background:var(--a)}.res small{display:block;color:var(--muted);font-size:12.5px;line-height:1.35;margin-top:2px}.res mark{background:var(--hi);color:#111;padding:0 2px}.res .e{padding:8px;color:var(--muted)}',
    '.zoom{position:fixed;inset:0;background:' + t.bg3 + ';z-index:50;display:none;flex-direction:column}.zoom.open{display:flex}',
    '.zt{flex:none;display:flex;align-items:center;justify-content:center;gap:8px;flex-wrap:wrap;padding:10px 64px 10px 12px;border-bottom:1px solid var(--line);background:' + t.bg2 + '}',
    '.zt button{height:38px;min-width:40px;padding:0 12px;border:1px solid var(--line);background:transparent;color:var(--ink);font:600 13px inherit;font-family:inherit;letter-spacing:.04em;cursor:pointer;border-radius:4px}',
    '.zt button:hover{background:var(--a);border-color:var(--a)}.zt button:focus-visible,.zt input:focus-visible{outline:2px solid var(--hi);outline-offset:2px}',
    '.zt .big{font-size:20px;line-height:1;padding:0 10px}.zt input[type=range]{width:min(220px,40vw);accent-color:var(--hi)}',
    '.zt .zl{min-width:58px;text-align:center;font-weight:700;color:var(--hi);font-variant-numeric:tabular-nums}.zt .zp{min-width:64px;text-align:center;color:var(--muted);font-size:13px;font-variant-numeric:tabular-nums}',
    '.zt .sep{width:1px;height:26px;background:var(--line)}',
    '.zs{flex:1;overflow:auto;cursor:grab;outline:none;touch-action:pan-x pan-y}.zs.drag{cursor:grabbing;user-select:none}',
    '.zw.stack{flex-direction:column}.zw{display:flex;gap:12px;padding:24px;width:max-content;margin:0 auto}.zw img{display:block;height:auto;max-width:none;background:#fff;box-shadow:0 10px 40px rgba(0,0,0,.6)}',
    '.zoom .x{position:fixed;top:9px;right:14px;width:42px;height:42px;border:1px solid var(--line);background:' + t.bg3 + ';color:var(--hi);font-size:22px;cursor:pointer;border-radius:50%;z-index:2}',
    '.zoom .warn{display:none;position:fixed;left:50%;bottom:16px;transform:translateX(-50%);padding:6px 12px;border-radius:4px;background:rgba(0,0,0,.7);color:var(--muted);font-size:12px}.zoom.soft .warn{display:block}',
    '@media (max-width:760px){.zt{padding-right:60px;gap:6px}.zt .h2{display:none}.zt input[type=range]{width:34vw}}',
    '.hint{position:fixed;left:50%;bottom:84px;background:rgba(0,0,0,.6);padding:7px 14px;border-radius:999px;pointer-events:none;transform:translateX(-50%);font-size:12px;letter-spacing:.12em;text-transform:uppercase;color:var(--muted);z-index:10;transition:opacity .6s;white-space:nowrap}',
    '.loading{position:fixed;inset:0;display:flex;align-items:center;justify-content:center;font-weight:700;font-size:14px;letter-spacing:.2em;text-transform:uppercase;color:var(--hi);z-index:60;background:' + t.bg2 + '}',
    '@media (max-width:1100px){.credit{bottom:auto;top:62px;left:16px}}',
    '@media (max-width:760px){.top .k{display:none}.stage{padding:30px 8px 10px}.nav,.hint{display:none}.bar{gap:6px}.bar .h{display:none}.bar .pc{min-width:72px}.bar button{padding:0 10px;font-size:18px}.bar .lb{display:none}.bar .i{display:inline}.zoom img,.zoom.two img{width:180vw}}'
  ].join('\n');
  var js = [
    '(function(){var N=' + N + ',T=' + (hasText ? 'JSON.parse(document.getElementById("txt").textContent)' : '[]') + ',L=' + JSON.stringify(l) + ';',
    'var book=document.getElementById("book"),rot=document.getElementById("rot"),stage=document.querySelector(".stage");',
    'function fit(){var r=stage.getBoundingClientRect(),py=window.innerWidth<760?8:14,px=window.innerWidth<760?8:76,sp=' + (o.spiral ? 1 : 0) + '?Math.max(12,Math.min(30,r.width*0.022)):0;rot.style.top=(r.height/2+sp/2)+"px";rot.style.width=Math.max(150,r.height-py*2-sp)+"px";rot.style.height=Math.max(150,r.width-px*2)+"px";}fit();window.addEventListener("resize",fit);',
    'var pf=new St.PageFlip(book,{width:' + H + ',height:' + W + ',size:"stretch",minWidth:20000,maxWidth:20000,minHeight:100,maxHeight:20000,showCover:false,usePortrait:true,useMouseEvents:false,maxShadowOpacity:0.55,flippingTime:1300,mobileScrollSupport:false});',
    'pf.loadFromHTML(document.querySelectorAll("#book .page"));book.style.minWidth="0px";book.style.minHeight="0px";pf.update();',
    'function dims(){var r=pf.getBoundsRect();if(r&&r.pageWidth){book.style.setProperty("--pw",r.pageWidth+"px");book.style.setProperty("--ph",r.height+"px");}}',
    'pf.on("init",dims);pf.on("changeOrientation",dims);pf.on("update",dims);window.addEventListener("resize",function(){setTimeout(dims,80);});setTimeout(dims,400);',
    'var pc=document.getElementById("pc");',
    'function vis(){return[pf.getCurrentPageIndex()];}',
    'function lab(){var v=vis();pc.textContent=(v.length>1?(v[0]+1)+"\u2013"+(v[1]+1):(v[0]+1))+" / "+N;}',
    'function done(){lab();var l=document.getElementById("ld");if(l)l.remove();}pf.on("init",done);setTimeout(done,2500);',
    'pf.on("flip",lab);pf.on("changeOrientation",lab);var hint=document.getElementById("hint");pf.on("flip",function(){hint.style.opacity=0;});',
    'function prev(){pf.flipPrev("top");}function next(){pf.flipNext("top");}function goTo(p){pf.flip(Math.max(0,Math.min(N-1,p-1)),"top");}',
    'stage.addEventListener("click",function(e){if(e.target.closest&&e.target.closest(".lk"))return;if(window.__fb&&window.__fb.zoomOpen&&window.__fb.zoomOpen())return;var r=rot.getBoundingClientRect();if(e.clientY>r.top+r.height/2)next();else prev();});',
    'var ty=null;stage.addEventListener("touchstart",function(e){if(e.target.closest&&e.target.closest(".lk")){ty=null;return;}if(e.touches.length===1)ty=e.touches[0].clientY;},{passive:true});stage.addEventListener("touchend",function(e){if(ty===null)return;var dy=e.changedTouches[0].clientY-ty;ty=null;if(dy<-40)next();else if(dy>40)prev();});',
    'var wt=0;stage.addEventListener("wheel",function(e){e.preventDefault();var now=Date.now();if(now-wt<900||Math.abs(e.deltaY)<20)return;wt=now;if(e.deltaY>0)next();else prev();},{passive:false});',
    '["prev","prev2"].forEach(function(id){document.getElementById(id).onclick=prev;});["next","next2"].forEach(function(id){document.getElementById(id).onclick=next;});',
    'document.getElementById("first").onclick=function(){pf.flip(0);};document.getElementById("last").onclick=function(){pf.flip(N-1);};',
    'var go=document.getElementById("go");go.addEventListener("change",function(){goTo(parseInt(go.value,10)||1);go.value="";});',
    'var imgs=document.querySelectorAll("#book .page img"),th=document.getElementById("th");',
    'var thumbsBuilt=false;function buildThumbs(){if(thumbsBuilt)return;thumbsBuilt=true;for(var i=0;i<N;i++){var b=document.createElement("button");b.type="button";b.dataset.p=i+1;var im=document.createElement("img");im.src=imgs[i].src;im.alt="";im.loading="lazy";b.appendChild(im);b.appendChild(document.createTextNode(L.pg+" "+(i+1)));th.appendChild(b);}}',
    'var P={pb:document.getElementById("pages"),sb:document.getElementById("srch")};',
    'function closeP(ex){Object.keys(P).forEach(function(k){if(k!==ex&&P[k]){P[k].classList.remove("open");var b=document.getElementById(k);if(b)b.setAttribute("aria-expanded",false);}});}',
    'Object.keys(P).forEach(function(k){var b=document.getElementById(k);if(!b||!P[k])return;b.onclick=function(){closeP(k);if(k==="pb")buildThumbs();var o=P[k].classList.toggle("open");b.setAttribute("aria-expanded",o);if(o&&k==="sb")document.getElementById("q").focus();};P[k].addEventListener("click",function(e){var t=e.target.closest("button[data-p]");if(!t)return;goTo(+t.dataset.p);closeP();});});',
    'var q=document.getElementById("q"),res=document.getElementById("res");',
    'function es(s){return s.replace(/[&<>]/g,function(c){return{"&":"&amp;","<":"&lt;",">":"&gt;"}[c];});}',
    'if(q)q.addEventListener("input",function(){var term=q.value.trim();res.innerHTML="";if(term.length<2)return;var lo=term.toLowerCase(),out=[];T.forEach(function(t,i){var tl=t.toLowerCase(),j=tl.indexOf(lo);if(j<0)return;var n=tl.split(lo).length-1,s=Math.max(0,j-50);out.push("<button type=\\"button\\" data-p=\\""+(i+1)+"\\">"+L.pg+" "+(i+1)+" \u00b7 "+n+" "+L.match+"<small>"+(s>0?"\u2026":"")+es(t.slice(s,j))+"<mark>"+es(t.slice(j,j+term.length))+"</mark>"+es(t.slice(j+term.length,j+term.length+70))+"\u2026</small></button>");});res.innerHTML=out.length?out.join(""):"<div class=\\"e\\">"+L.none+"</div>";});',
    'window.__fb={vis:vis,imgs:imgs,L:L,pf:pf,N:N,stack:true,rot:rot,ratio:' + (H / W).toFixed(5) + '};',
    'document.getElementById("zb").onclick=function(){window.__fb.openZoom();};stage.addEventListener("dblclick",function(e){e.preventDefault();});',
    'document.getElementById("fs").onclick=function(){try{if(!document.fullscreenElement)document.documentElement.requestFullscreen();else document.exitFullscreen();}catch(e){}};',
    'document.addEventListener("keydown",function(e){if(e.target===go||e.target===q){if(e.key==="Escape")closeP();return;}if(window.__fb.zoomOpen&&window.__fb.zoomOpen())return;if(e.key==="Escape"){closeP();return;}if(e.key==="ArrowRight"||e.key==="ArrowDown"||e.key==="PageDown"||e.key===" "){e.preventDefault();next();}else if(e.key==="ArrowLeft"||e.key==="ArrowUp"||e.key==="PageUp"){e.preventDefault();prev();}else if(e.key==="Home")pf.flip(0);else if(e.key==="End")pf.flip(N-1);});',
    (o.sound ? 'var AC=null,SN=true,sb=document.getElementById("snd");sb.onclick=function(){SN=!SN;sb.classList.toggle("off",!SN);sb.setAttribute("aria-pressed",SN);};function snd(){if(!SN)return;try{AC=AC||new(window.AudioContext||window.webkitAudioContext)();var sr=AC.sampleRate,d=0.34,b=AC.createBuffer(1,Math.round(sr*d),sr),c=b.getChannelData(0);for(var i=0;i<c.length;i++){var t=i/c.length;c[i]=(Math.random()*2-1)*Math.pow(1-t,2.2)*Math.min(1,t*14)*0.55;}var s=AC.createBufferSource();s.buffer=b;var f=AC.createBiquadFilter();f.type="bandpass";f.frequency.value=2200;f.Q.value=0.6;s.connect(f);f.connect(AC.destination);s.start();}catch(e){}}pf.on("changeState",function(e){if(e.data==="flipping")snd();});' : ''),
    'document.addEventListener("click",function(e){var a=e.target.closest&&e.target.closest("a.lk[data-p]");if(!a)return;e.preventDefault();e.stopPropagation();goTo(+a.dataset.p);},true);',
    '})();'
  ].join('\n');
  var title = esc(o.title || 'Flipbook');
  return '<!doctype html>\n<html lang="' + (o.lang === 'en' ? 'en' : 'id') + '">\n<head>\n<meta charset="utf-8">\n<meta name="viewport" content="width=device-width, initial-scale=1">\n<meta name="generator" content="BacaPDF">\n<title>' + title + '</title>\n<style>\n' + css + '\n</style>\n</head>\n<body>\n' +
    '<div class="loading" id="ld">' + l.open + '</div>\n' +
    '<header class="top"><div class="t">' + '<span>' + title + '</span></div><div class="k">' + esc(o.sub || '') + '</div></header>\n' +
    '<main class="stage"><div id="rot"><div id="book">\n' + pagesHtml + '\n</div></div></main>\n' +
    '<button class="nav prev" id="prev" aria-label="' + l.prev + '">\u25b2</button><button class="nav next" id="next" aria-label="' + l.next + '">\u25bc</button>\n' +
    '<div class="hint" id="hint">' + l.hint + '</div><div class="rtip">' + l.rot + '</div>' + (o.spiral ? '<div id="spiral" aria-hidden="true"></div>' : '') + '\n' +
    (o.credit ? '<div class="credit">Created by <b>BacaPDF</b></div>\n' : '') +
    '<div class="panel" id="pages" aria-label="' + l.pages + '"><h3>' + l.pages + '</h3><div class="thumbs" id="th"></div></div>\n' +
    (hasText ? '<div class="panel" id="srch" role="search"><h3>' + l.search + '</h3><input id="q" type="search" placeholder="' + l.ph + '" aria-label="' + l.search + '"><div class="res" id="res"></div></div>\n' : '') +
    '<div class="zoom" id="zoom" aria-hidden="true" role="dialog" aria-label="' + l.zoom + '"><button class="x" id="zx" aria-label="' + l.close + '">\u00d7</button>' +
    '<div class="zt"><button type="button" id="zpv" class="big" aria-label="' + l.prev + '">\u2039</button><span class="zp" id="zp"></span><button type="button" id="znx" class="big" aria-label="' + l.next + '">\u203a</button><span class="sep h2"></span>' +
    '<button type="button" id="zout" class="big" aria-label="' + l.zout + '">\u2212</button><input id="zr" type="range" min="50" max="600" step="5" value="100" aria-label="' + l.zlev + '"><button type="button" id="zin" class="big" aria-label="' + l.zin + '">+</button><span class="zl" id="zl">100%</span>' +
    '<span class="sep h2"></span><button type="button" id="zfw">' + l.fitw + '</button><button type="button" id="zfh" class="h2">' + l.fith + '</button></div>' +
    '<div class="zs" id="zs" tabindex="0"><div class="zw" id="zw"></div></div><div class="warn">' + (o.lang === 'en' ? 'Beyond the page resolution: choose the Sharp file size for crisper text.' : 'Melebihi resolusi halaman: pilih ukuran file Tajam agar tulisan lebih jernih.') + '</div></div>\n' +
    '<footer class="bar">' +
    '<button type="button" id="first" class="h" aria-label="' + l.first + '">\u23ee</button>' +
    '<button type="button" id="prev2" aria-label="' + l.prev + '">\u25b2</button><div class="pc" id="pc">1 / ' + N + '</div><button type="button" id="next2" aria-label="' + l.next + '">\u25bc</button>' +
    '<button type="button" id="last" class="h" aria-label="' + l.last + '">\u23ed</button>' +
    '<input id="go" class="h" type="number" min="1" max="' + N + '" placeholder="#" aria-label="' + l.go + '">' +
    '<button type="button" id="pb" aria-expanded="false" aria-label="' + l.pages + '"><span class="lb">' + l.pages + '</span><span class="i">\u25a6</span></button>' +
    (hasText ? '<button type="button" id="sb" aria-expanded="false" aria-label="' + l.search + '"><span class="lb">' + l.search + '</span><span class="i">\u2315</span></button>' : '') +
    '<button type="button" id="zb" aria-label="' + l.zoom + '"><span class="lb">' + l.zoom + '</span><span class="i">\u2922</span></button>' +
    (o.sound ? '<button type="button" id="snd" aria-pressed="true" aria-label="' + (o.lang === 'en' ? 'Sound' : 'Suara') + '" title="' + (o.lang === 'en' ? 'Sound' : 'Suara') + '">\u266a</button>' : '') +
    '<button type="button" id="fs" class="h">' + l.full + '</button></footer>\n' +
    (hasText ? SC + ' id="txt" type="application/json">' + texts + SE + '\n' : '') +
    SC + '>' + o.lib.pf + SE + '\n' + SC + '>' + js + SE + '\n' + SC + '>' + o.lib.zoom + SE + '\n' + (o.spiral ? SC + '>' + o.lib.spiral + SE + '\n' : '') + '</body>\n</html>\n';
}

return makeBook;
})();
window.FlipMake = { THEMES: THEMES, book: book, cal: cal };
})();
