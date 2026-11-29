(function(){
  var F = window.__fb, L = F.L;
  var zoom = document.getElementById('zoom'), zs = document.getElementById('zs'), zw = document.getElementById('zw');
  var zl = document.getElementById('zl'), zr = document.getElementById('zr');
  var MIN = 0.5, MAX = 6, z = 1, shown = [], stack = !!F.stack;
  function n(){ return shown.length || 1; }
  function baseW(){
    if (stack) return Math.max(120, zs.clientWidth - 48);
    var avail = zs.clientWidth - 48 - 12 * (n() - 1);
    return Math.max(120, avail / n());
  }
  function fitHeightZ(){
    var r = F.ratio, availH = zs.clientHeight - 48;
    if (stack) availH = (availH - 12 * (n() - 1)) / n();
    return Math.max(MIN, Math.min(MAX, (availH / r) / baseW()));
  }
  function apply(nz, cx, cy){
    nz = Math.max(MIN, Math.min(MAX, nz));
    if (cx == null) { cx = zs.clientWidth / 2; cy = zs.clientHeight / 2; }
    var px = (zs.scrollLeft + cx) / Math.max(1, zw.scrollWidth), py = (zs.scrollTop + cy) / Math.max(1, zw.scrollHeight);
    z = nz;
    var w = Math.round(baseW() * z);
    Array.prototype.forEach.call(zw.querySelectorAll('img'), function(im){ im.style.width = w + 'px'; });
    zs.scrollLeft = px * zw.scrollWidth - cx;
    zs.scrollTop = py * zw.scrollHeight - cy;
    zr.value = Math.round(z * 100);
    zl.textContent = Math.round(z * 100) + '%';
    var nat = 0; Array.prototype.forEach.call(zw.querySelectorAll('img'), function(im){ nat = Math.max(nat, im.naturalWidth || 0); });
    zoom.classList.toggle('soft', nat > 0 && w > nat * 1.6);
  }
  function fill(){
    var v = F.vis(); shown = v; zw.innerHTML = ''; zw.classList.toggle('stack', stack);
    v.forEach(function(i){ var im = new Image(); im.src = F.imgs[i].src; im.alt = L.pg + ' ' + (i + 1); im.draggable = false; zw.appendChild(im); });
    document.getElementById('zp').textContent = (v.length > 1 ? (v[0] + 1) + '\u2013' + (v[1] + 1) : (v[0] + 1)) + ' / ' + F.N;
  }
  function open(){
    fill(); zoom.classList.add('open'); zoom.setAttribute('aria-hidden', 'false');
    requestAnimationFrame(function(){ apply(z); zs.scrollTop = 0; zs.focus(); });
  }
  function close(){ zoom.classList.remove('open'); zoom.setAttribute('aria-hidden', 'true'); }
  function turn(dir){
    if (dir > 0) F.pf.flipNext(); else F.pf.flipPrev();
    setTimeout(function(){ fill(); apply(z); zs.scrollTop = 0; }, 950);
  }
  F.openZoom = open; F.closeZoom = close; F.zoomOpen = function(){ return zoom.classList.contains('open'); };
  document.getElementById('zin').onclick = function(){ apply(z * 1.25); };
  document.getElementById('zout').onclick = function(){ apply(z / 1.25); };
  document.getElementById('zfw').onclick = function(){ apply(1); };
  document.getElementById('zfh').onclick = function(){ apply(fitHeightZ()); };
  document.getElementById('zx').onclick = close;
  document.getElementById('zpv').onclick = function(){ turn(-1); };
  document.getElementById('znx').onclick = function(){ turn(1); };
  zr.addEventListener('input', function(){ apply(zr.value / 100); });
  // ctrl + wheel and trackpad pinch
  zs.addEventListener('wheel', function(e){
    if (!e.ctrlKey && !e.metaKey) return;
    e.preventDefault();
    var r = zs.getBoundingClientRect();
    apply(z * Math.exp(-e.deltaY * 0.0025), e.clientX - r.left, e.clientY - r.top);
  }, { passive: false });
  // double click toggles a close-up at the pointer
  zw.addEventListener('dblclick', function(e){
    var r = zs.getBoundingClientRect();
    apply(z < 1.9 ? 2.5 : 1, e.clientX - r.left, e.clientY - r.top);
  });
  // drag to pan with the mouse
  var drag = null;
  zs.addEventListener('pointerdown', function(e){
    if (e.pointerType !== 'mouse' || e.button !== 0) return;
    drag = { x: e.clientX, y: e.clientY, l: zs.scrollLeft, t: zs.scrollTop }; zs.classList.add('drag');
  });
  window.addEventListener('pointermove', function(e){ if (!drag) return; zs.scrollLeft = drag.l - (e.clientX - drag.x); zs.scrollTop = drag.t - (e.clientY - drag.y); });
  window.addEventListener('pointerup', function(){ drag = null; zs.classList.remove('drag'); });
  // two-finger pinch on touch screens
  var pinch = null;
  function dist(t){ var dx = t[0].clientX - t[1].clientX, dy = t[0].clientY - t[1].clientY; return Math.sqrt(dx * dx + dy * dy); }
  zs.addEventListener('touchstart', function(e){ if (e.touches.length === 2) { var r = zs.getBoundingClientRect(); pinch = { d: dist(e.touches), z: z, cx: (e.touches[0].clientX + e.touches[1].clientX) / 2 - r.left, cy: (e.touches[0].clientY + e.touches[1].clientY) / 2 - r.top }; } }, { passive: true });
  zs.addEventListener('touchmove', function(e){ if (pinch && e.touches.length === 2) { e.preventDefault(); apply(pinch.z * dist(e.touches) / pinch.d, pinch.cx, pinch.cy); } }, { passive: false });
  zs.addEventListener('touchend', function(e){ if (e.touches.length < 2) pinch = null; });
  window.addEventListener('resize', function(){ if (F.zoomOpen()) apply(z); });
  document.addEventListener('keydown', function(e){
    if (!F.zoomOpen()) return;
    if (e.target && e.target.id === 'zr') return;
    if (e.key === 'Escape') { close(); e.stopImmediatePropagation(); }
    else if (e.key === '+' || e.key === '=') { apply(z * 1.25); e.preventDefault(); }
    else if (e.key === '-' || e.key === '_') { apply(z / 1.25); e.preventDefault(); }
    else if (e.key === '0') { apply(1); e.preventDefault(); }
    else if (e.key === 'PageDown' || (e.key === 'ArrowRight' && zs.scrollWidth <= zs.clientWidth + 2)) { turn(1); e.preventDefault(); }
    else if (e.key === 'PageUp' || (e.key === 'ArrowLeft' && zs.scrollWidth <= zs.clientWidth + 2)) { turn(-1); e.preventDefault(); }
  }, true);
})();
