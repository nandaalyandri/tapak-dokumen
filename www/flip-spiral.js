(function(){
  var F = window.__fb, rot = document.getElementById('rot'), el = document.getElementById('spiral');
  if (!F || !rot || !el) return;
  function draw(){
    var r = F.pf.getBoundsRect(); if (!r || !r.pageWidth) return;
    var b = rot.getBoundingClientRect(), w = r.height, h = r.pageWidth;
    var cx = b.left + b.width / 2, cy = b.top + b.height / 2, left = cx - w / 2, top = cy - h / 2;
    var s = Math.max(0.5, Math.min(1.3, w / 1100));
    var above = 18 * s, holeY = above + 13 * s, H = holeY + 9 * s;
    el.style.left = left + 'px'; el.style.top = (top - above) + 'px'; el.style.width = w + 'px'; el.style.height = H + 'px';
    var margin = Math.max(14 * s, w * 0.025), usable = w - margin * 2, pitch = 30 * s;
    var n = Math.max(6, Math.floor(usable / pitch)), step = usable / n;
    var o = ['<svg xmlns="http://www.w3.org/2000/svg" width="' + w + '" height="' + H + '" viewBox="0 0 ' + w + ' ' + H + '">',
      '<defs><linearGradient id="sv" x1="0" x2="1" y1="0" y2="0"><stop offset="0" stop-color="#6E7377"/><stop offset=".3" stop-color="#F4F6F7"/><stop offset=".55" stop-color="#C3C8CC"/><stop offset="1" stop-color="#5F6468"/></linearGradient>',
      '<linearGradient id="sh" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="#000" stop-opacity=".28"/><stop offset="1" stop-color="#000" stop-opacity="0"/></linearGradient></defs>',
      '<rect x="0" y="' + above + '" width="' + w + '" height="' + (9 * s) + '" fill="url(#sh)"/>'];
    for (var i = 0; i < n; i++) {
      var x = margin + step * (i + 0.5), hw = 6.6 * s, hh = 4.2 * s;
      o.push('<rect x="' + (x - hw) + '" y="' + (holeY - hh) + '" width="' + hw * 2 + '" height="' + hh * 2 + '" rx="' + 1.6 * s + '" fill="#141816" fill-opacity=".78"/>');
      o.push('<rect x="' + (x - hw) + '" y="' + (holeY + hh - 1.1 * s) + '" width="' + hw * 2 + '" height="' + 1.1 * s + '" fill="#fff" fill-opacity=".35"/>');
      o.push('<ellipse cx="' + x + '" cy="' + (holeY + hh + 1.6 * s) + '" rx="' + 6.5 * s + '" ry="' + 1.6 * s + '" fill="#000" fill-opacity=".16"/>');
      [-3.5, 3.5].forEach(function(d){
        var wx = x + d * s, ww = 2.7 * s;
        o.push('<rect x="' + (wx - ww / 2) + '" y="' + 1.2 * s + '" width="' + ww + '" height="' + (holeY - 0.4 * s) + '" rx="' + ww / 2 + '" fill="url(#sv)" stroke="#4A4F53" stroke-width="' + 0.45 * s + '"/>');
      });
      o.push('<path d="M' + (x - 3.5 * s) + ' ' + 2.2 * s + ' Q' + x + ' ' + (-1.2 * s) + ' ' + (x + 3.5 * s) + ' ' + 2.2 * s + '" fill="none" stroke="#C9CED1" stroke-width="' + 1.4 * s + '" stroke-linecap="round"/>');
    }
    o.push('</svg>');
    el.innerHTML = o.join('');
  }
  F.pf.on('init', function(){ setTimeout(draw, 30); });
  F.pf.on('changeOrientation', function(){ setTimeout(draw, 30); });
  window.addEventListener('resize', function(){ setTimeout(draw, 140); });
  setTimeout(draw, 450); setTimeout(draw, 1200);
})();
