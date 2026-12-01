/* Reels verticales (9:16) de Control por Computador.
   Cada reel es una lista de escenas declarativas (window.REELS, en reels-data.js).
   El feed (#reels) reproduce cada reel al verlo, se pausa al tocarlo y se descarga en vídeo. */
(function () {
'use strict';
var W = 540, H = 960, SC = 2;
var C = {};
function theme(el) {
  var cs = getComputedStyle(el), v = function (n, d) { return (cs.getPropertyValue(n) || '').trim() || d; };
  C = { bg: v('--surface', '#151d22'), bg2: v('--bg', '#0f1519'), fg: v('--fg', '#e2e9ed'), mut: v('--muted', '#94a3ab'),
    line: v('--line', '#2b373e'), acc: v('--tc', v('--accent', '#4fc3d6')), c2: v('--c2', '#4fc3d6'), c3: v('--c3', '#b48cff'),
    c4: v('--c4', '#f0a24a'), c5: v('--c5', '#ff7da0'), c6: v('--c6', '#4cc38a'), bad: v('--warn', '#ff7d6c') };
  C.font = getComputedStyle(document.body).fontFamily || 'Georgia,serif';
}
function col(k) { return C[k] || k; }
function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
function ease(u) { return u < .5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2; }
function seg(u, a, b) { return clamp((u - a) / (b - a), 0, 1); }
function nf(v, d) { var s = v.toFixed(d === undefined ? 2 : d); return s.replace('-', '−').replace('.', ','); }

/* ---------- dibujo ---------- */
function Draw(ctx) {
  var o = { ctx: ctx };
  o.text = function (s, x, y, op) {
    op = op || {}; var sz = op.s || 26, fam = op.mono ? 'ui-monospace,Menlo,monospace' : C.font, st = (op.it ? 'italic ' : '') + (op.bold ? '700 ' : '');
    ctx.save(); ctx.globalAlpha *= op.al === undefined ? 1 : op.al; ctx.fillStyle = col(op.c || 'fg'); ctx.textBaseline = 'alphabetic';
    var parts = [], re = /([\^_])\{([^}]*)\}/g, m, i = 0; s = String(s);
    while ((m = re.exec(s))) { if (m.index > i) parts.push([s.slice(i, m.index), 0]); parts.push([m[2], m[1] === '^' ? 1 : -1]); i = re.lastIndex; }
    if (i < s.length) parts.push([s.slice(i), 0]);
    function meas() { var w = 0; parts.forEach(function (q) { ctx.font = st + (q[1] ? Math.round(sz * .66) : sz) + 'px ' + fam; q[2] = ctx.measureText(q[0]).width; w += q[2]; }); return w; }
    var w = meas(), mw = op.maxw || (W - 40); if (w > mw) { sz *= mw / w; w = meas(); }
    var a = op.a || 'left', xx = a === 'center' ? x - w / 2 : (a === 'right' ? x - w : x);
    parts.forEach(function (q) { ctx.font = st + (q[1] ? Math.round(sz * .66) : sz) + 'px ' + fam; ctx.fillText(q[0], xx, y + (q[1] === 1 ? -sz * .42 : (q[1] === -1 ? sz * .22 : 0))); xx += q[2]; });
    ctx.restore(); return w;
  };
  o.wrap = function (s, x, y, maxw, lh, op) {
    op = op || {}; var sz = op.s || 24; ctx.save(); ctx.font = (op.bold ? '700 ' : '') + sz + 'px ' + C.font;
    var words = String(s).split(' '), line = '', lines = [];
    words.forEach(function (wd) { var t = line ? line + ' ' + wd : wd; if (ctx.measureText(t.replace(/[\^_]\{([^}]*)\}/g, '$1')).width > maxw && line) { lines.push(line); line = wd; } else line = t; });
    if (line) lines.push(line); ctx.restore();
    lines.forEach(function (l, i) { o.text(l, op.a === 'center' ? x : x, y + i * lh, { s: sz, c: op.c, a: op.a, al: op.al, bold: op.bold, maxw: maxw + 40 }); });
    return lines.length;
  };
  o.line = function (x1, y1, x2, y2, c, w, dash, al) { ctx.save(); ctx.globalAlpha *= al === undefined ? 1 : al; ctx.strokeStyle = col(c || 'mut'); ctx.lineWidth = w || 2; if (dash) ctx.setLineDash(dash); ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke(); ctx.restore(); };
  o.dot = function (x, y, r, c, al) { ctx.save(); ctx.globalAlpha *= al === undefined ? 1 : al; ctx.fillStyle = col(c); ctx.beginPath(); ctx.arc(x, y, r, 0, 6.2832); ctx.fill(); ctx.restore(); };
  o.ring = function (x, y, r, c, w, fill) { ctx.save(); if (fill) { ctx.fillStyle = fill; ctx.beginPath(); ctx.arc(x, y, r, 0, 6.2832); ctx.fill(); } ctx.strokeStyle = col(c); ctx.lineWidth = w || 2; ctx.beginPath(); ctx.arc(x, y, r, 0, 6.2832); ctx.stroke(); ctx.restore(); };
  o.rrect = function (x, y, w, h, r, stroke, fill, lw, al) { ctx.save(); ctx.globalAlpha *= al === undefined ? 1 : al; ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath(); if (fill) { ctx.fillStyle = fill; ctx.fill(); } if (stroke) { ctx.strokeStyle = col(stroke); ctx.lineWidth = lw || 2; ctx.stroke(); } ctx.restore(); };
  o.path = function (pts, c, w, dash, al) { if (pts.length < 2) return; ctx.save(); ctx.globalAlpha *= al === undefined ? 1 : al; ctx.strokeStyle = col(c); ctx.lineWidth = w || 3; ctx.lineJoin = 'round'; if (dash) ctx.setLineDash(dash); ctx.beginPath(); ctx.moveTo(pts[0][0], pts[0][1]); for (var i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]); ctx.stroke(); ctx.restore(); };
  o.arrow = function (x1, y1, x2, y2, c) { o.line(x1, y1, x2, y2, c, 2.5); var a = Math.atan2(y2 - y1, x2 - x1); ctx.save(); ctx.fillStyle = col(c); ctx.translate(x2, y2); ctx.rotate(a); ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(-12, -6); ctx.lineTo(-12, 6); ctx.closePath(); ctx.fill(); ctx.restore(); };
  return o;
}
function mixA(c, a) { c = col(c); if (c[0] === '#') { var n = c.length === 4 ? c.replace(/#(.)(.)(.)/, '#$1$1$2$2$3$3') : c; return 'rgba(' + parseInt(n.substr(1, 2), 16) + ',' + parseInt(n.substr(3, 2), 16) + ',' + parseInt(n.substr(5, 2), 16) + ',' + a + ')'; } return c; }

/* ---------- escenas ---------- */
var Y0 = 150, Y1 = 760;   /* zona útil entre la cabecera y el subtítulo */
var S = {
  title: function (D, sc, u) {
    var a = ease(seg(u, 0, .25));
    D.text(sc.kick || '', W / 2, 330, { s: 22, c: 'acc', a: 'center', al: a, bold: true, mono: true });
    var ts = sc.ts || 52; D.wrap(sc.text, W / 2, 400 + (1 - a) * 30, W - 70, ts * 1.2, { s: ts, bold: true, a: 'center', al: a });
    if (sc.sub) D.wrap(sc.sub, W / 2, 560, W - 90, 36, { s: 26, c: 'mut', a: 'center', al: ease(seg(u, .2, .5)) });
  },
  formula: function (D, sc, u) {
    var a = ease(seg(u, 0, .25));
    if (sc.label) D.text(sc.label, W / 2, 230, { s: 24, c: 'acc', a: 'center', bold: true, al: a });
    D.rrect(24, 300, W - 48, 170, 22, 'acc', mixA('acc', .1), 2.5, a);
    D.text(sc.f, W / 2, 400, { s: sc.fs || 40, a: 'center', al: a, maxw: W - 80, bold: true });
    if (sc.note) D.wrap(sc.note, W / 2, 540, W - 70, 36, { s: 26, a: 'center', c: 'fg', al: ease(seg(u, .25, .5)) });
    if (sc.f2) { var b = ease(seg(u, .45, .7)); D.text(sc.f2, W / 2, 680, { s: sc.fs2 || 32, a: 'center', c: 'c4', al: b, maxw: W - 70, bold: true }); }
  },
  steps: function (D, sc, u) {
    if (sc.head) D.text(sc.head, W / 2, 210, { s: 28, a: 'center', bold: true, c: 'acc' });
    var n = sc.items.length, y = 270, gap = Math.min(118, (Y1 - 280) / n);
    sc.items.forEach(function (it, i) {
      var a = ease(seg(u, i / (n + .6), (i + .7) / (n + .6)));
      if (a <= 0) return;
      D.ring(54, y + gap * i, 22, 'acc', 2.5, mixA('acc', .16));
      D.text(String(i + 1), 54, y + gap * i + 9, { s: 24, a: 'center', bold: true, c: 'acc', al: a });
      D.wrap(it, 92, y + gap * i + 8, W - 120, 32, { s: 25, al: a });
    });
  },
  table: function (D, sc, u) {
    if (sc.head) D.text(sc.head, W / 2, 210, { s: 28, a: 'center', bold: true, c: 'acc' });
    var n = sc.rows.length, y = 260, rh = Math.min(96, (Y1 - 270) / n);
    sc.rows.forEach(function (r, i) {
      var a = ease(seg(u, i / (n + .5), (i + .6) / (n + .5)));
      D.rrect(24, y + rh * i, W - 48, rh - 10, 14, 'line', mixA(r[2] || 'acc', .08), 1.5, a);
      D.text(r[0], 42, y + rh * i + rh / 2 + 4, { s: 25, al: a, maxw: (W - 80) * .52 });
      D.text(r[1], W - 42, y + rh * i + rh / 2 + 4, { s: 25, a: 'right', bold: true, c: r[2] || 'acc', al: a, maxw: (W - 80) * .46 });
    });
  },
  stems: function (D, sc, u) {
    if (sc.head) D.text(sc.head, W / 2, 210, { s: 28, a: 'center', bold: true, c: 'acc' });
    var rows = sc.rows, rh = (Y1 - 250) / rows.length;
    rows.forEach(function (r, k) {
      var top = 250 + k * rh, base = top + rh * (r.neg ? .55 : .8), mx = r.max || Math.max.apply(null, r.v.map(Math.abs)) || 1, n = r.v.length;
      D.text(r.label, 30, top + 22, { s: 22, bold: true, c: r.c || 'acc' });
      D.line(30, base, W - 30, base, 'mut', 1.5);
      r.v.forEach(function (v, i) {
        var g = ease(seg(u, i / (n + 2), (i + 2) / (n + 2))); if (g <= 0) return;
        var x = 50 + i * (W - 100) / Math.max(1, n - 1), y = base - v / mx * (rh * (r.neg ? .38 : .58)) * g;
        D.line(x, base, x, y, r.c || 'acc', 3); D.dot(x, y, 6, r.c || 'acc');
        if (r.vals && g > .9) D.text(r.vals[i] !== undefined ? r.vals[i] : nf(v, 2), x, v >= 0 ? y - 12 : y + 26, { s: 18, a: 'center', c: 'fg' });
      });
      if (r.curve) { var pts = []; for (var j = 0; j <= 200 * u; j++) { var t = j / 200 * (n - 1); pts.push([50 + t * (W - 100) / Math.max(1, n - 1), base - r.curve(t) / mx * (rh * (r.neg ? .38 : .58))]); } D.path(pts, r.cc || 'mut', 2.2, [7, 6]); }
    });
  },
  curve: function (D, sc, u) {
    if (sc.head) D.text(sc.head, W / 2, 210, { s: 28, a: 'center', bold: true, c: 'acc' });
    var top = 260, bot = Y1 - 40, mid = (top + bot) / 2, amp = (bot - top) / 2 * .8, x0 = 34, x1 = W - 30, ym = sc.ymax || 1.2;
    D.line(x0, mid, x1, mid, 'mut', 1.5);
    (sc.fns || []).forEach(function (f, k) {
      var pts = [], N = 300, upto = f.delay ? seg(u, f.delay, 1) : u; if (upto <= 0) return;
      for (var i = 0; i <= N * upto; i++) { var t = i / N; pts.push([x0 + t * (x1 - x0), mid - clamp(f.fn(t), -ym * 1.1, ym * 1.1) / ym * amp]); }
      D.path(pts, f.c || 'acc', f.w || 3, f.dash);
      if (f.label && upto > .95) D.text(f.label, x1, top + 28 * k - 6, { s: 22, a: 'right', c: f.c || 'acc', bold: true });
      if (f.samples) { for (var s = 0; s <= f.samples; s++) { var tt = s / f.samples; if (tt > upto) break; var yy = mid - f.fn(tt) / ym * amp, xx = x0 + tt * (x1 - x0); D.line(xx, mid, xx, yy, f.sc || 'c5', 2); D.dot(xx, yy, 6, f.sc || 'c5'); } }
    });
  },
  spectrum: function (D, sc, u) {
    if (sc.head) D.text(sc.head, W / 2, 210, { s: 28, a: 'center', bold: true, c: 'acc' });
    var ws = sc.ws0 + (sc.ws1 - sc.ws0) * ease(u), w1 = 60, base = 520, cx = W / 2, ovl = ws < 2 * w1;
    D.line(10, base, W - 10, base, 'mut', 1.5);
    for (var k = -4; k <= 4; k++) { var x = cx + k * ws; if (x < -80 || x > W + 80) continue; var c = ovl ? 'bad' : 'c6';
      D.ctx.save(); D.ctx.globalAlpha = k === 0 ? 1 : .6; D.ctx.fillStyle = mixA(c, .25); D.ctx.strokeStyle = col(c); D.ctx.lineWidth = 2.5;
      D.ctx.beginPath(); D.ctx.moveTo(x - w1, base); D.ctx.lineTo(x, base - 170); D.ctx.lineTo(x + w1, base); D.ctx.closePath(); D.ctx.fill(); D.ctx.stroke(); D.ctx.restore(); }
    D.text('0', cx, base + 30, { s: 20, a: 'center', c: 'mut' }); D.text('ω_{s}', cx + ws, base + 30, { s: 20, a: 'center', c: 'mut' });
    D.text(ovl ? 'ω_{s} < 2ω_{1}: se solapan → aliasing' : 'ω_{s} > 2ω_{1}: copias separadas', W / 2, 630, { s: 26, a: 'center', bold: true, c: ovl ? 'bad' : 'c6' });
  },
  circle: function (D, sc, u) {
    if (sc.head) D.text(sc.head, W / 2, 210, { s: 28, a: 'center', bold: true, c: 'acc' });
    var cx = W / 2, cy = 470, R = 165;
    if (sc.roc) { var ctx = D.ctx; ctx.save(); ctx.fillStyle = mixA('c2', .22);
      if (sc.roc === 'out') { ctx.beginPath(); ctx.rect(30, cy - 230, W - 60, 460); ctx.arc(cx, cy, sc.r1 * R, 0, 6.2832); ctx.fill('evenodd'); }
      else if (sc.roc === 'in') { ctx.beginPath(); ctx.arc(cx, cy, sc.r1 * R, 0, 6.2832); ctx.fill(); }
      else { ctx.beginPath(); ctx.arc(cx, cy, sc.r2 * R, 0, 6.2832); ctx.arc(cx, cy, sc.r1 * R, 0, 6.2832, true); ctx.fill('evenodd'); }
      ctx.restore(); }
    else D.ring(cx, cy, R, 'c6', 0, mixA('c6', .1));
    D.ring(cx, cy, R, 'c6', 3);
    D.line(cx - R - 40, cy, cx + R + 40, cy, 'mut', 1.5); D.line(cx, cy - R - 40, cx, cy + R + 40, 'mut', 1.5);
    D.text('1', cx + R + 6, cy + 24, { s: 20, c: 'mut' }); D.text('−1', cx - R - 34, cy + 24, { s: 20, c: 'mut' });
    if (sc.trail) { var tr = []; for (var j = 0; j <= 80; j++) { var pp = sc.poles(j / 80 * u); pp.forEach(function (p, k) { (tr[k] = tr[k] || []).push([cx + p[0] * R, cy - p[1] * R]); }); } tr.forEach(function (t) { D.path(t, 'c3', 2.5, [5, 5], .8); }); }
    var ps = typeof sc.poles === 'function' ? sc.poles(u) : sc.poles;
    ps.forEach(function (p) { var x = cx + clamp(p[0], -1.45, 1.45) * R, y = cy - clamp(p[1], -1.45, 1.45) * R, bad = Math.hypot(p[0], p[1]) >= 1 - 1e-6;
      D.line(x - 11, y - 11, x + 11, y + 11, bad ? 'bad' : 'c6', 5); D.line(x - 11, y + 11, x + 11, y - 11, bad ? 'bad' : 'c6', 5); });
    if (sc.readout) D.text(sc.readout(u), W / 2, cy + R + 80, { s: 28, a: 'center', bold: true, c: 'fg' });
  },
  blocks: function (D, sc, u) {
    if (sc.head) D.text(sc.head, W / 2, 205, { s: 26, a: 'center', bold: true, c: 'acc' });
    var cols = sc.cols || [sc.items], cw = W / cols.length;
    cols.forEach(function (items, ci) {
      var cx = cw * ci + cw / 2, n = items.length, gy = (Y1 - 330) / Math.max(1, n - 1), y = 270;
      if (sc.titles) D.text(sc.titles[ci], cx, 250, { s: 21, a: 'center', bold: true, c: ci ? 'c4' : 'c2' });
      items.forEach(function (it, i) {
        var a = ease(seg(u, i / (n + 1), (i + 1) / (n + 1))), yy = y + 30 + i * gy * .92; if (a <= 0) return;
        if (i) D.arrow(cx, yy - gy * .92 + 30, cx, yy - 28, 'fg');
        if (it === 'T') { D.line(cx, yy - 20, cx, yy - 6, 'fg', 2.5); D.line(cx, yy - 6, cx + 18, yy + 14, 'c5', 4); D.dot(cx, yy - 6, 4, 'c5'); D.dot(cx, yy + 18, 4, 'c5'); D.text('T', cx + 26, yy + 8, { s: 22, bold: true, c: 'c5' }); return; }
        var bw = Math.min(cw - 30, 210); D.rrect(cx - bw / 2, yy - 26, bw, 52, 12, it.c || 'fg', col('bg'), 2.5, a);
        D.text(it.t || it, cx, yy + 8, { s: 22, a: 'center', al: a, maxw: bw - 14 });
      });
      if (sc.results) D.text(sc.results[ci], cx, Y1 - 10, { s: 23, a: 'center', bold: true, c: ci ? 'c4' : 'c2', al: ease(seg(u, .7, .95)), maxw: cw - 10 });
    });
  },
  tex: function (D, sc, u) {
    var a = ease(seg(u, 0, .25));
    if (sc.label) D.wrap(sc.label, W / 2, 220, W - 70, 34, { s: 27, c: 'acc', a: 'center', bold: true, al: a });
    var imgs = sc.__img || [], y = 300, maxw = W - 70;
    D.rrect(20, 280, W - 40, Math.min(420, 40 + imgs.reduce(function (s, im) { return s + Math.min(im.h * Math.min(1, maxw / im.w), 150) + 24; }, 0)), 22, 'acc', mixA('acc', .08), 2.5, a);
    imgs.forEach(function (im, i) {
      var b = ease(seg(u, .08 + i * .18, .3 + i * .18)); if (b <= 0) return;
      var k = Math.min(1.6, maxw / im.w, 150 / im.h), w = im.w * k, h = im.h * k;
      D.ctx.save(); D.ctx.globalAlpha *= b; D.ctx.drawImage(im.img, W / 2 - w / 2, y + 10, w, h); D.ctx.restore(); y += h + 24;
    });
    if (!imgs.length && sc.alt) D.text(sc.alt, W / 2, 400, { s: 30, a: 'center', bold: true, al: a, maxw: W - 80 });
    if (sc.note) D.wrap(sc.note, W / 2, Math.max(y + 60, 560), W - 70, 34, { s: 25, a: 'center', al: ease(seg(u, .35, .6)) });
  },
  text: function (D, sc, u) {
    if (sc.head) D.wrap(sc.head, W / 2, 220, W - 70, 36, { s: 29, a: 'center', bold: true, c: 'acc' });
    D.wrap(sc.body, W / 2, 330, W - 80, 42, { s: 30, a: 'center', al: ease(seg(u, .05, .35)) });
  },
  end: function (D, sc, u) {
    D.text('Lo esencial', W / 2, 230, { s: 34, a: 'center', bold: true, c: 'acc', al: ease(seg(u, 0, .2)) });
    sc.items.forEach(function (it, i) { var a = ease(seg(u, .1 + i * .15, .3 + i * .15)); D.text('✓', 40, 320 + i * 100, { s: 30, c: 'c6', bold: true, al: a }); D.wrap(it, 82, 320 + i * 100, W - 110, 32, { s: 26, al: a }); });
  }
};


/* ---------- fórmulas TeX con MathJax (fontCache local en la página de reels) ---------- */
function prepTex(R, done) {
  var list = []; R.scenes.forEach(function (sc) { if (sc.t === 'tex' && sc.tex && !sc.__img) list.push(sc); });
  if (!list.length) return;
  function go() {
    var MJ = window.MathJax; if (!MJ || !MJ.tex2svgPromise) return;
    var jobs = [];
    list.forEach(function (sc) { sc.__img = []; sc.tex.forEach(function (tx, i) {
      jobs.push(MJ.tex2svgPromise(tx, { display: true }).then(function (node) {
        var svg = node.querySelector('svg'); if (!svg) return;
        var ex = 9.5, wa = parseFloat(svg.getAttribute('width')) * ex, ha = parseFloat(svg.getAttribute('height')) * ex;
        svg.setAttribute('width', wa); svg.setAttribute('height', ha); svg.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
        svg.setAttribute('style', 'color:' + col('fg'));
        var src = new XMLSerializer().serializeToString(svg).replace(/currentColor/g, col('fg'));
        return new Promise(function (res) { var img = new Image(); img.onload = function () { sc.__img[i] = { img: img, w: wa, h: ha }; res(); }; img.onerror = function () { res(); };
          img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(src); });
      }).catch(function () {}));
    }); });
    Promise.all(jobs).then(function () { list.forEach(function (sc) { sc.__img = sc.__img.filter(Boolean); }); done(); });
  }
  if (window.MathJax && MathJax.startup && MathJax.startup.promise) MathJax.startup.promise.then(go); else setTimeout(function () { prepTex(R, done); }, 400);
}

/* ---------- reproductor de un reel ---------- */
function Reel(el, R) {
  theme(el);
  var total = R.scenes.reduce(function (s, x) { return s + (x.d || 7); }, 0), t = 0, playing = false, last = 0;
  el.innerHTML = '<div class="reel-frame"><canvas width="' + W * SC + '" height="' + H * SC + '" role="img" aria-label="' + R.title.replace(/"/g, '') + '"></canvas>' +
    '<button type="button" class="reel-play" aria-label="Reproducir">▶</button></div>' +
    '<div class="reel-bar"><a class="reel-go" href="' + R.link + '">Ir al tema →</a><button type="button" class="reel-dl">⬇ Vídeo</button></div>';
  var cv = el.querySelector('canvas'), ctx = cv.getContext('2d'), D = Draw(ctx), bp = el.querySelector('.reel-play'), bd = el.querySelector('.reel-dl');
  function at(tt) { var acc = 0; for (var i = 0; i < R.scenes.length; i++) { var d = R.scenes[i].d || 7; if (tt < acc + d || i === R.scenes.length - 1) return { i: i, u: clamp((tt - acc) / d, 0, 1), acc: acc }; acc += d; } }
  function render() {
    var p = at(t), sc = R.scenes[p.i];
    ctx.setTransform(SC, 0, 0, SC, 0, 0);
    var g = ctx.createLinearGradient(0, 0, 0, H); g.addColorStop(0, col('bg')); g.addColorStop(1, mixA('acc', .12)); ctx.fillStyle = col('bg2'); ctx.fillRect(0, 0, W, H); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    /* barras de historia */
    var n = R.scenes.length, bw = (W - 40 - (n - 1) * 6) / n;
    R.scenes.forEach(function (s, i) { var f = i < p.i ? 1 : (i === p.i ? p.u : 0); D.rrect(20 + i * (bw + 6), 18, bw, 5, 2.5, null, mixA('fg', .22)); if (f > 0) D.rrect(20 + i * (bw + 6), 18, bw * f, 5, 2.5, null, col('fg')); });
    D.text(R.tema, 22, 66, { s: 20, bold: true, mono: true, c: 'acc', maxw: W - 44 });
    D.text(R.title, 22, 108, { s: 32, bold: true, maxw: W - 44 });
    var fade = ease(seg(p.u * (sc.d || 7), 0, .35));
    ctx.save(); ctx.globalAlpha = fade; S[sc.t](D, sc, p.u); ctx.restore();
    /* subtítulo */
    if (sc.cap) { D.rrect(16, 790, W - 32, 150, 20, null, mixA('bg2', .82)); D.wrap(sc.cap, W / 2, 840, W - 70, 34, { s: 26, a: 'center', al: fade }); }
  }
  function frame(ts) { if (!playing) return; var dt = last ? Math.min(.05, (ts - last) / 1000) : 0; last = ts; t += dt; if (t >= total) { t = total - 0.001; render(); pause(); t = 0; return; } render(); requestAnimationFrame(frame); }
  function play() { if (playing) return; playing = true; last = 0; bp.hidden = true; requestAnimationFrame(frame); }
  function pause() { playing = false; bp.hidden = false; }
  el.querySelector('.reel-frame').addEventListener('click', function () { playing ? pause() : play(); });
  el.__play = play; el.__pause = pause; el.__seek = function (tt) { t = tt; render(); }; el.__dur = total; el.__playing = function () { return playing; };
  if (!(window.MediaRecorder && cv.captureStream)) bd.style.display = 'none';
  bd.addEventListener('click', function () {
    if (bd.disabled) return; pause();
    var types = ['video/mp4;codecs=avc1', 'video/mp4', 'video/webm;codecs=vp9', 'video/webm'], mt = '';
    for (var i = 0; i < types.length; i++) if (MediaRecorder.isTypeSupported && MediaRecorder.isTypeSupported(types[i])) { mt = types[i]; break; }
    var rec; try { rec = new MediaRecorder(cv.captureStream(30), mt ? { mimeType: mt, videoBitsPerSecond: 6e6 } : undefined); } catch (e) { return; }
    var chunks = [], t0 = null; rec.ondataavailable = function (e) { if (e.data && e.data.size) chunks.push(e.data); };
    rec.onstop = function () { var ext = /mp4/.test(rec.mimeType || mt) ? 'mp4' : 'webm', a = document.createElement('a'); a.href = URL.createObjectURL(new Blob(chunks, { type: rec.mimeType || mt })); a.download = R.id + '.' + ext; document.body.appendChild(a); a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 4000); bd.disabled = false; bd.textContent = '⬇ Vídeo'; t = 0; render(); };
    bd.disabled = true; t = 0; rec.start(250);
    function step(ts) { if (t0 === null) t0 = ts; t = Math.min(total - .001, (ts - t0) / 1000); render(); bd.textContent = 'Grabando… ' + Math.ceil(total - t) + ' s'; if ((ts - t0) / 1000 < total) requestAnimationFrame(step); else setTimeout(function () { rec.stop(); }, 300); }
    requestAnimationFrame(step);
  });
  t = R.poster !== undefined ? R.poster : Math.min(total * .45, (R.scenes[0].d || 7) + 2); render(); t = 0;
  prepTex(R, function () { if (!playing) { var tt = t; t = R.poster !== undefined ? R.poster : Math.min(total * .45, (R.scenes[0].d || 7) + 2); render(); t = tt; } });
  try { new MutationObserver(function () { theme(el); if (!playing) render(); }).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme', 'class'] }); } catch (e) {}
}

/* ---------- feed ---------- */
function boot() {
  var feed = document.getElementById('reels'); if (!feed || !window.REELS) return;
  var filtro = document.getElementById('reels-f');
  var temas = []; window.REELS.forEach(function (r) { if (temas.indexOf(r.tema) < 0) temas.push(r.tema); });
  if (filtro) { filtro.innerHTML = '<button type="button" class="reel-chip on" data-t="">Todos (' + window.REELS.length + ')</button>' + temas.map(function (t) { return '<button type="button" class="reel-chip" data-t="' + t + '">' + t + '</button>'; }).join('');
    filtro.addEventListener('click', function (e) { var b = e.target.closest('.reel-chip'); if (!b) return; [].forEach.call(filtro.children, function (x) { x.classList.toggle('on', x === b); }); var tt = b.getAttribute('data-t');
      [].forEach.call(feed.children, function (x) { x.hidden = !!tt && x.getAttribute('data-tema') !== tt; }); }); }
  feed.innerHTML = window.REELS.map(function (r) { return '<article class="reel" id="r-' + r.id + '" data-tema="' + r.tema + '" data-id="' + r.id + '"></article>'; }).join('');
  var map = {}; window.REELS.forEach(function (r) { map[r.id] = r; });
  var io = 'IntersectionObserver' in window ? new IntersectionObserver(function (es) {
    es.forEach(function (e) { var el = e.target; if (!el.__built) { if (e.isIntersecting) { el.__built = 1; Reel(el, map[el.getAttribute('data-id')]); } else return; }
      if (e.intersectionRatio > .7) { if (!el.__auto) { el.__auto = 1; el.__play(); } } else if (el.__playing && el.__playing()) el.__pause(); });
  }, { threshold: [0, .7] }) : null;
  [].forEach.call(feed.children, function (el) { if (io) io.observe(el); else { el.__built = 1; Reel(el, map[el.getAttribute('data-id')]); } });
  var h = location.hash.slice(1); if (h) { var tg = document.getElementById(h); if (tg) setTimeout(function () { tg.scrollIntoView(); }, 300); }
}
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
})();
