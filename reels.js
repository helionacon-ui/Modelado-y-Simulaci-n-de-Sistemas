/* Reels verticales (9:16) de Control por Computador.
   Cada reel es una lista de escenas declarativas (window.REELS, en reels-data.js).
   El feed (#reels) reproduce cada reel al verlo, se pausa al tocarlo . */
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


/* ---------- motion graphics: utilidades ---------- */
function back(u) { var c1 = 1.70158, c3 = c1 + 1; return 1 + c3 * Math.pow(u - 1, 3) + c1 * Math.pow(u - 1, 2); }
function elastic(u) { if (u <= 0 || u >= 1) return clamp(u, 0, 1); return Math.pow(2, -10 * u) * Math.sin((u * 10 - .75) * 2.0944) + 1; }
function words(D, s, sz, maxw, bold) {
  var ctx = D.ctx; ctx.save(); ctx.font = (bold ? '700 ' : '') + sz + 'px ' + C.font;
  var ws = String(s).split(' '), lines = [[]], lw = 0, sp = ctx.measureText(' ').width;
  ws.forEach(function (w) { var ww = ctx.measureText(w.replace(/[\^_]\{([^}]*)\}/g, '$1')).width; if (lw + ww > maxw && lines[lines.length - 1].length) { lines.push([]); lw = 0; } lines[lines.length - 1].push([w, ww]); lw += ww + sp; });
  ctx.restore(); return { lines: lines, sp: sp };
}
/* texto cinético: cada palabra entra con un pequeño salto */
function kin(D, s, x, y, maxw, lh, op, prog, stagger) {
  op = op || {}; var sz = op.s || 26, L = words(D, s, sz, maxw, op.bold), tot = 0, k = 0;
  L.lines.forEach(function (l) { tot += l.length; });
  stagger = stagger || .6;
  L.lines.forEach(function (l, li) {
    var lw = l.reduce(function (a, w) { return a + w[1]; }, 0) + L.sp * (l.length - 1);
    var xx = op.a === 'center' ? x - lw / 2 : x;
    l.forEach(function (w) {
      var a0 = (k / Math.max(1, tot)) * stagger, g = clamp((prog - a0) / (1 - stagger + .0001), 0, 1); k++;
      if (g > 0) { var e = back(Math.min(1, g)); D.text(w[0], xx, y + li * lh + (1 - e) * 26, { s: sz, c: op.c, bold: op.bold, al: (op.al === undefined ? 1 : op.al) * Math.min(1, g * 1.6), maxw: 9999 }); }
      xx += w[1] + L.sp;
    });
  });
  return L.lines.length;
}
/* fondo animado: manchas de color que derivan, puntos en paralaje y líneas diagonales */
function motionBg(D, tt) {
  var ctx = D.ctx;
  ctx.fillStyle = col('bg2'); ctx.fillRect(0, 0, W, H);
  [[.2, .25, 260, 'acc', .9], [.85, .6, 300, 'c3', .7], [.3, .9, 240, 'c2', 1.1]].forEach(function (b, i) {
    var x = W * b[0] + Math.sin(tt * .35 * b[4] + i) * 60, y = H * b[1] + Math.cos(tt * .28 * b[4] + i * 2) * 70;
    var g = ctx.createRadialGradient(x, y, 0, x, y, b[2]); g.addColorStop(0, mixA(b[3], .28)); g.addColorStop(1, mixA(b[3], 0));
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  });
  ctx.save(); ctx.fillStyle = mixA('fg', .07);
  var off = (tt * 12) % 36;
  for (var y = -36 + off; y < H; y += 36) for (var x = 18; x < W; x += 36) { ctx.beginPath(); ctx.arc(x, y, 1.4, 0, 6.2832); ctx.fill(); }
  ctx.strokeStyle = mixA('acc', .07); ctx.lineWidth = 1;
  for (var i = -2; i < 8; i++) { var o = ((tt * 20) % 160) + i * 160; ctx.beginPath(); ctx.moveTo(o - 300, H); ctx.lineTo(o + 300, 0); ctx.stroke(); }
  ctx.restore();
}
/* cortinilla entre escenas */
function wipe(D, v) {
  if (v <= 0 || v >= 1) return; var ctx = D.ctx, x = -W * .6 + v * W * 2.2;
  ctx.save(); ctx.fillStyle = col('acc'); ctx.globalAlpha = .9;
  ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x + 140, 0); ctx.lineTo(x - 120, H); ctx.lineTo(x - 260, H); ctx.closePath(); ctx.fill();
  ctx.globalAlpha = .45; ctx.fillStyle = col('c3'); ctx.beginPath(); ctx.moveTo(x - 60, 0); ctx.lineTo(x - 20, 0); ctx.lineTo(x - 280, H); ctx.lineTo(x - 320, H); ctx.closePath(); ctx.fill();
  ctx.restore();
}
/* contorno que se dibuja solo */
function drawRect(D, x, y, w, h, r, c, lw, prog, fill) {
  var ctx = D.ctx, per = 2 * (w + h);
  if (fill && prog > 0) { ctx.save(); ctx.globalAlpha *= Math.min(1, prog * 1.5); D.rrect(x, y, w, h, r, null, fill); ctx.restore(); }
  ctx.save(); ctx.strokeStyle = col(c); ctx.lineWidth = lw || 3; ctx.setLineDash([per * prog, per]);
  ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath(); ctx.stroke(); ctx.restore();
}
function check(D, x, y, s, prog, c) {
  var ctx = D.ctx; if (prog <= 0) return;
  D.dot(x, y, s * elastic(Math.min(1, prog * 1.4)), mixA(c || 'c6', .22));
  var pts = [[x - s * .45, y], [x - s * .1, y + s * .35], [x + s * .5, y - s * .35]], L1 = .4;
  ctx.save(); ctx.strokeStyle = col(c || 'c6'); ctx.lineWidth = 4; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(pts[0][0], pts[0][1]);
  var p1 = clamp(prog / L1, 0, 1), p2 = clamp((prog - L1) / (1 - L1), 0, 1);
  ctx.lineTo(pts[0][0] + (pts[1][0] - pts[0][0]) * p1, pts[0][1] + (pts[1][1] - pts[0][1]) * p1);
  if (p2 > 0) ctx.lineTo(pts[1][0] + (pts[2][0] - pts[1][0]) * p2, pts[1][1] + (pts[2][1] - pts[1][1]) * p2);
  ctx.stroke(); ctx.restore();
}
function pill(D, s, x, y, prog, c) {
  if (prog <= 0 || !s) return; var ctx = D.ctx; ctx.save(); ctx.font = '700 19px ui-monospace,Menlo,monospace'; var w = ctx.measureText(s).width + 28; ctx.restore();
  var ww = w * back(Math.min(1, prog));
  D.rrect(x - ww / 2, y - 24, ww, 36, 18, null, col(c || 'acc'));
  if (prog > .5) D.text(s, x, y, { s: 19, mono: true, bold: true, a: 'center', c: 'bg', al: clamp((prog - .5) * 2, 0, 1) });
}

/* ---------- escenas ---------- */
var Y0 = 150, Y1 = 760;   /* zona útil entre la cabecera y el subtítulo */
var S = {
  title: function (D, sc, u, tt) {
    var big = String(sc.kick || '').replace(/[^0-9–-]/g, '');
    if (big) { D.ctx.save(); D.ctx.globalAlpha *= .08 + .03 * Math.sin(tt * 2); D.text(big, W / 2 + Math.sin(tt * .6) * 12, 600, { s: 300, a: 'center', bold: true, c: 'acc', maxw: W * 1.4 }); D.ctx.restore(); }
    pill(D, sc.kick || '', W / 2, 330, seg(u, 0, .12) * 1.2, 'acc');
    var ts = sc.ts || 52, n = kin(D, sc.text, W / 2, 420, W - 70, ts * 1.18, { s: ts, bold: true, a: 'center' }, seg(u, .04, .38), .55);
    var yl = 420 + (n - 1) * ts * 1.18 + 26, lw = (W - 160) * ease(seg(u, .3, .5));
    if (lw > 0) D.rrect(W / 2 - lw / 2, yl, lw, 6, 3, null, col('acc'));
    if (sc.sub) kin(D, sc.sub, W / 2, yl + 64, W - 90, 36, { s: 26, c: 'mut', a: 'center' }, seg(u, .38, .75), .7);
  },
  formula: function (D, sc, u) {
    var a = ease(seg(u, 0, .25));
    if (sc.label) D.text(sc.label, W / 2, 230, { s: 24, c: 'acc', a: 'center', bold: true, al: a });
    D.rrect(24, 300, W - 48, 170, 22, 'acc', mixA('acc', .1), 2.5, a);
    D.text(sc.f, W / 2, 400, { s: sc.fs || 40, a: 'center', al: a, maxw: W - 80, bold: true });
    if (sc.note) D.wrap(sc.note, W / 2, 540, W - 70, 36, { s: 26, a: 'center', c: 'fg', al: ease(seg(u, .25, .5)) });
    if (sc.f2) { var b = ease(seg(u, .45, .7)); D.text(sc.f2, W / 2, 680, { s: sc.fs2 || 32, a: 'center', c: 'c4', al: b, maxw: W - 70, bold: true }); }
  },
  steps: function (D, sc, u, tt) {
    if (sc.head) kin(D, sc.head, W / 2, 210, W - 60, 34, { s: 30, a: 'center', bold: true, c: 'acc' }, seg(u, 0, .15), .5);
    var n = sc.items.length, y = 270, gap = Math.min(122, (Y1 - 280) / n);
    D.line(54, y, 54, y + gap * (n - 1) * ease(seg(u, .05, .9)), 'acc', 3, null, .5);
    sc.items.forEach(function (it, i) {
      var a0 = .06 + i / (n + .8) * .8, g = seg(u, a0, a0 + .12); if (g <= 0) return;
      var e = back(g), yy = y + gap * i;
      D.rrect(80 + (1 - e) * 220, yy - 34, W - 104, gap - 14, 16, null, mixA('acc', .09 * g));
      var r = 22 * elastic(Math.min(1, g * 1.2)); if (r > 1) D.ring(54, yy, r, 'acc', 3, col('bg2'));
      D.text(String(i + 1), 54, yy + 9, { s: 24, a: 'center', bold: true, c: 'acc', al: g });
      D.ctx.save(); D.ctx.globalAlpha *= Math.min(1, g * 1.5); D.wrap(it, 96 + (1 - e) * 220, yy + 8, W - 130, 31, { s: 25 }); D.ctx.restore();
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
      var pts = [], N = 300, upto = sc.full ? 1 : (f.delay ? seg(u, f.delay, 1) : u); if (upto <= 0) return;
      for (var i = 0; i <= N * upto; i++) { var t = i / N; pts.push([x0 + t * (x1 - x0), mid - clamp(f.fn(t, u), -ym * 1.1, ym * 1.1) / ym * amp]); }
      D.path(pts, f.c || 'acc', f.w || 3, f.dash);
      if (f.label && upto > .95) D.text(f.label, x1, top + 28 * k - 6, { s: 22, a: 'right', c: f.c || 'acc', bold: true });
      if (f.samples) { for (var s = 0; s <= f.samples; s++) { var tt = s / f.samples; if (tt > upto) break; var yy = mid - f.fn(tt, u) / ym * amp, xx = x0 + tt * (x1 - x0); D.line(xx, mid, xx, yy, f.sc || 'c5', 2); D.dot(xx, yy, 6, f.sc || 'c5'); } }
    });
    if (sc.readout) D.text(sc.readout(u), W / 2, top - 8, { s: 24, a: 'center', bold: true, c: 'fg' });
  },
  /* Bode: sc.L(w, u) → [re, im]; módulo en dB arriba y fase abajo, con ωc y MF si sc.margins */
  bode: function (D, sc, u) {
    if (sc.head) D.text(sc.head, W / 2, 205, { s: 26, a: 'center', bold: true, c: 'acc' });
    var wr = sc.wr || [0.01, 100], x0 = 70, x1 = W - 24, lw0 = Math.log10(wr[0]), lw1 = Math.log10(wr[1]);
    var db = sc.db || [-60, 40], ph = sc.ph || [-270, 0], m0 = 240, m1 = 470, p0 = 505, p1 = 740, up = sc.full ? 1 : ease(seg(u, 0, .7));
    function X(w) { return x0 + (Math.log10(w) - lw0) / (lw1 - lw0) * (x1 - x0); }
    function YM(v) { return m1 - (clamp(v, db[0], db[1]) - db[0]) / (db[1] - db[0]) * (m1 - m0); }
    function YP(v) { return p1 - (clamp(v, ph[0], ph[1]) - ph[0]) / (ph[1] - ph[0]) * (p1 - p0); }
    D.rrect(x0, m0, x1 - x0, m1 - m0, 8, 'line', null, 1); D.rrect(x0, p0, x1 - x0, p1 - p0, 8, 'line', null, 1);
    for (var e = Math.ceil(lw0); e <= lw1; e++) { var xx = X(Math.pow(10, e)); D.line(xx, m0, xx, m1, 'line', 1, [3, 4]); D.line(xx, p0, xx, p1, 'line', 1, [3, 4]); D.text(e === 0 ? '1' : e === 1 ? '10' : e === -1 ? '0,1' : '10^{' + e + '}', xx, p1 + 22, { s: 16, a: 'center', c: 'mut' }); }
    if (0 >= db[0] && 0 <= db[1]) { D.line(x0, YM(0), x1, YM(0), 'mut', 1.5); D.text('0 dB', x0 - 6, YM(0) + 6, { s: 15, a: 'right', c: 'mut' }); }
    if (-180 >= ph[0] && -180 <= ph[1]) { D.line(x0, YP(-180), x1, YP(-180), 'mut', 1.5); D.text('−180°', x0 - 6, YP(-180) + 6, { s: 15, a: 'right', c: 'mut' }); }
    D.text('|L| dB', x0 + 8, m0 + 22, { s: 16, c: 'mut' }); D.text('fase', x0 + 8, p0 + 22, { s: 16, c: 'mut' });
    var N = 260, pm = [], pp = [], prev = null, wc = null, phc = null, w180 = null, g180 = null, last = null;
    for (var i = 0; i <= N; i++) { var w = Math.pow(10, lw0 + (lw1 - lw0) * i / N), z = sc.L(w, u), mag = 20 * Math.log10(Math.hypot(z[0], z[1]) || 1e-12), a = Math.atan2(z[1], z[0]) * 180 / Math.PI;
      if (prev !== null) { while (a - prev > 180) a -= 360; while (a - prev < -180) a += 360; } else if (sc.ph0 !== undefined) { while (a - sc.ph0 > 180) a -= 360; while (a - sc.ph0 < -180) a += 360; } prev = a;
      if (last && last[1] > 0 && mag <= 0 && wc === null) { var fr = last[1] / (last[1] - mag); wc = Math.pow(10, Math.log10(last[0]) + fr * (Math.log10(w) - Math.log10(last[0]))); phc = last[2] + fr * (a - last[2]); }
      if (last && last[2] > -180 && a <= -180 && w180 === null) { var f2 = (last[2] + 180) / (last[2] - a); w180 = Math.pow(10, Math.log10(last[0]) + f2 * (Math.log10(w) - Math.log10(last[0]))); g180 = last[1] + f2 * (mag - last[1]); }
      last = [w, mag, a];
      if (i / N <= up) { pm.push([X(w), YM(mag)]); pp.push([X(w), YP(a)]); } }
    D.path(pm, sc.c || 'c2', 3); D.path(pp, sc.c || 'c3', 3);
    if (sc.margins && up >= 1) {
      if (wc) { var xc = X(wc); D.line(xc, m0, xc, p1, 'c6', 1.5, [6, 5]); D.dot(xc, YM(0), 6, 'c6'); D.line(xc, YP(phc), xc, YP(-180), 'c6', 5); D.text('MF = ' + nf(180 + phc, 0) + '°', clamp(xc + 10, x0 + 60, x1 - 120), (YP(phc) + YP(-180)) / 2 + 8, { s: 20, bold: true, c: 'c6' }); }
      if (w180) { var x8 = X(w180); D.line(x8, YM(g180), x8, YM(0), 'c4', 5); D.text('MG = ' + nf(-g180, 1) + ' dB', clamp(x8 + 10, x0 + 60, x1 - 150), (YM(g180) + YM(0)) / 2 + 8, { s: 20, bold: true, c: 'c4' }); }
      else D.text('MG = ∞', x1 - 10, YM(0) - 10, { s: 20, a: 'right', bold: true, c: 'c4' }); }
    if (sc.readout) D.text(sc.readout(u), W / 2, 232, { s: 21, a: 'center', bold: true, c: 'fg' });
  },
  /* Nyquist: sc.L(w, u) → [re, im]; sc.c = centro y sc.R = semiancho en unidades */
  nyquist: function (D, sc, u) {
    if (sc.head) D.text(sc.head, W / 2, 205, { s: 26, a: 'center', bold: true, c: 'acc' });
    var cx = W / 2, cy = 480, Rp = 230, c = sc.c || [0, 0], RR = sc.R || 2, k = Rp / RR, wr = sc.wr || [0.01, 100], lw0 = Math.log10(wr[0]), lw1 = Math.log10(wr[1]), up = sc.full ? 1 : ease(seg(u, 0, .75));
    function P(z) { return [cx + (z[0] - c[0]) * k, cy - (z[1] - c[1]) * k]; }
    D.ctx.save(); D.ctx.beginPath(); D.ctx.rect(cx - Rp - 20, cy - Rp - 20, 2 * Rp + 40, 2 * Rp + 40); D.ctx.clip();
    var o = P([0, 0]); D.line(cx - Rp - 20, o[1], cx + Rp + 20, o[1], 'mut', 1.5); D.line(o[0], cy - Rp - 20, o[0], cy + Rp + 20, 'mut', 1.5);
    if (sc.unit) { D.ctx.save(); D.ctx.setLineDash([5, 5]); D.ring(o[0], o[1], k, 'line', 1.5); D.ctx.restore(); }
    var N = 400, a = [], b = [];
    for (var i = 0; i <= N; i++) { var w = Math.pow(10, lw0 + (lw1 - lw0) * i / N), z = sc.L(w, u); if (!isFinite(z[0]) || !isFinite(z[1])) continue; if (i / N <= up) a.push(P(z)); if (sc.mirror && up >= 1) b.push(P([z[0], -z[1]])); }
    if (b.length) D.path(b, sc.c2 || 'c3', 2, [6, 6], .7);
    D.path(a, sc.col || 'c2', 3.5);
    var m1 = P([-1, 0]); D.dot(m1[0], m1[1], 8, 'bad'); D.text('−1', m1[0] - 6, m1[1] + 28, { s: 18, a: 'center', bold: true, c: 'bad' });
    D.ctx.restore();
    if (sc.readout) D.text(sc.readout(u), W / 2, cy + Rp + 52, { s: 24, a: 'center', bold: true, c: 'fg' });
  },
  /* plano s: sc.poles(u) → [[re, im]…], sc.R = semiancho */
  splane: function (D, sc, u) {
    if (sc.head) D.text(sc.head, W / 2, 210, { s: 26, a: 'center', bold: true, c: 'acc' });
    var cx = W / 2 + 60, cy = 470, Rp = 200, k = Rp / (sc.R || 2), ctx = D.ctx;
    ctx.save(); ctx.fillStyle = mixA('c6', .1); ctx.fillRect(cx - Rp - 60, cy - Rp, Rp + 60, 2 * Rp); ctx.fillStyle = mixA('bad', .08); ctx.fillRect(cx, cy - Rp, Rp - 40, 2 * Rp); ctx.restore();
    D.line(cx - Rp - 60, cy, cx + Rp - 40, cy, 'mut', 1.5); D.line(cx, cy - Rp, cx, cy + Rp, 'mut', 1.5);
    D.text('estable', cx - Rp - 50, cy - Rp + 24, { s: 18, c: 'c6', bold: true }); D.text('inestable', cx + 10, cy - Rp + 24, { s: 18, c: 'bad', bold: true });
    D.text('σ', cx + Rp - 52, cy - 10, { s: 20, c: 'mut' }); D.text('jω', cx + 8, cy - Rp + 50, { s: 20, c: 'mut' });
    var ps = typeof sc.poles === 'function' ? sc.poles(u) : sc.poles;
    if (sc.trail && typeof sc.poles === 'function') { var tr = []; for (var j = 0; j <= 60; j++) { sc.poles(j / 60 * u).forEach(function (p, q) { (tr[q] = tr[q] || []).push([cx + clamp(p[0] * k, -Rp - 50, Rp - 50), cy - clamp(p[1] * k, -Rp, Rp)]); }); } tr.forEach(function (t) { D.path(t, 'c3', 2.5, [5, 5], .8); }); }
    ps.forEach(function (p) { var x = cx + clamp(p[0] * k, -Rp - 50, Rp - 50), y = cy - clamp(p[1] * k, -Rp, Rp), bad = p[0] > 1e-6; D.line(x - 11, y - 11, x + 11, y + 11, bad ? 'bad' : 'c6', 5); D.line(x - 11, y + 11, x + 11, y - 11, bad ? 'bad' : 'c6', 5); });
    if (sc.readout) D.text(sc.readout(u), W / 2, cy + Rp + 50, { s: 24, a: 'center', bold: true, c: 'fg' });
  },
  /* figura del tema (imagen pregenerada) en una tarjeta, con un zoom lento */
  img: function (D, sc, u) {
    if (sc.head) D.text(sc.head, W / 2, 205, { s: 26, a: 'center', bold: true, c: 'acc', maxw: W - 60 });
    var im = sc.__im, bx = 24, by = 232, bw = W - 48, bh = 540, g = ease(seg(u, 0, .25));
    D.rrect(bx, by + (1 - g) * 30, bw, bh, 18, 'line', '#ffffff', 1.5, g);
    if (!im || !im.complete || !im.naturalWidth) { D.text('…', W / 2, by + bh / 2, { s: 40, a: 'center', c: 'mut' }); return; }
    var k = Math.min((bw - 24) / im.naturalWidth, (bh - 24) / im.naturalHeight), z = 1 + .06 * ease(u), w = im.naturalWidth * k * z, h = im.naturalHeight * k * z;
    var ctx = D.ctx; ctx.save(); ctx.globalAlpha *= g; ctx.beginPath(); ctx.rect(bx + 4, by + 4, bw - 8, bh - 8); ctx.clip();
    ctx.drawImage(im, W / 2 - w / 2, by + bh / 2 - h / 2 + (1 - g) * 30, w, h); ctx.restore();
    if (sc.pts) sc.pts.forEach(function (pt, i) { var a = seg(u, .3 + i * .18, .45 + i * .18); if (a <= 0) return; var x = bx + bw * pt[0], y = by + bh * pt[1]; D.ring(x, y, 26 * back(a), 'c5', 4); });
  },
  /* mapa de ideas: el título en el centro y cada idea en una burbuja */
  mapa: function (D, sc, u) {
    var it = sc.items || [], n = it.length, cols = ['c2', 'c3', 'c4', 'c6', 'c5'], LY = { 2: [[270, 290], [140, 540], [400, 540]], 3: [[270, 470], [270, 300], [140, 640], [400, 640]], 4: [[270, 485], [140, 330], [400, 330], [140, 645], [400, 645]] }[n] || [[270, 470]], cx = LY[0][0], cy = LY[0][1];
    var g0 = back(seg(u, 0, .15));
    it.forEach(function (t, i) { var pq = LY[i + 1] || [270, 470], x = pq[0], y = pq[1], g = seg(u, .12 + i * .7 / n, .22 + i * .7 / n);
      if (g <= 0) return; var e = back(g);
      D.line(cx, cy, cx + (x - cx) * Math.min(1, g * 1.4), cy + (y - cy) * Math.min(1, g * 1.4), cols[i % 5], 3, null, .7);
      var bw = 236, bh = 150; D.rrect(x - bw / 2 * e, y - bh / 2 * e, bw * e, bh * e, 20, cols[i % 5], mixA(cols[i % 5], .16), 2.5);
      D.dot(x - bw / 2 * e + 4, y - bh / 2 * e + 4, 16 * e, cols[i % 5]); D.text(String(i + 1), x - bw / 2 * e + 4, y - bh / 2 * e + 11, { s: 18, a: 'center', bold: true, c: 'bg', al: g });
      if (g > .6) { D.ctx.save(); D.ctx.globalAlpha *= (g - .6) / .4; D.wrap(t, x, y - bh / 2 + 34, bw - 26, 24, { s: 19, a: 'center' }); D.ctx.restore(); } });
    D.rrect(cx - 105 * g0, cy - 52 * g0, 210 * g0, 104 * g0, 52 * g0, 'acc', col('bg2'), 3);
    if (g0 > .5) D.wrap(sc.head || '', cx, cy - 6, 180, 22, { s: 19, a: 'center', bold: true, c: 'acc' });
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
  tex: function (D, sc, u, tt) {
    if (sc.label) kin(D, sc.label, W / 2, 220, W - 70, 34, { s: 28, c: 'acc', a: 'center', bold: true }, seg(u, 0, .15), .5);
    var imgs = sc.__img || [], y = 300, maxw = W - 80, hs = imgs.map(function (im) { var k = Math.min(1.6, maxw / im.w, 150 / im.h); return [im.w * k, im.h * k]; });
    var bh = Math.max(150, Math.min(460, 46 + hs.reduce(function (a, h) { return a + h[1] + 24; }, 0)));
    var sc2 = 1 + .025 * Math.sin(tt * 1.4);
    drawRect(D, 20, 280, W - 40, bh, 24, 'acc', 3, ease(seg(u, .05, .3)), mixA('acc', .08));
    imgs.forEach(function (im, i) {
      var g = seg(u, .14 + i * .16, .4 + i * .16); if (g <= 0) return;
      var w = hs[i][0] * sc2, h = hs[i][1] * sc2, x0 = W / 2 - w / 2, ctx = D.ctx;
      ctx.save(); ctx.beginPath(); ctx.rect(x0 - 4, y, (w + 8) * ease(g), h + 30); ctx.clip(); ctx.drawImage(im.img, x0, y + 10, w, h); ctx.restore();
      if (g < 1) D.rrect(x0 + w * ease(g) - 3, y + 4, 6, h + 14, 3, null, col('c4'));
      y += hs[i][1] + 24;
    });
    var sh = seg(u, .55, .8);
    if (sh > 0 && sh < 1) { var ctx = D.ctx, gx = 20 + (W - 40) * sh; ctx.save(); var gr = ctx.createLinearGradient(gx - 80, 0, gx + 80, 0); gr.addColorStop(0, 'rgba(255,255,255,0)'); gr.addColorStop(.5, 'rgba(255,255,255,.16)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); ctx.fillStyle = gr; ctx.fillRect(20, 280, W - 40, bh); ctx.restore(); }
    if (!imgs.length && sc.alt) kin(D, sc.alt, W / 2, 370, W - 90, 40, { s: 30, a: 'center', bold: true }, seg(u, .1, .45), .6);
    if (sc.note) kin(D, sc.note, W / 2, 280 + bh + 64, W - 70, 34, { s: 25, a: 'center' }, seg(u, .4, .75), .7);
  },
  text: function (D, sc, u, tt) {
    var warn = /cuidado|ojo|trampa/i.test(sc.head || ''), c = warn ? 'bad' : 'acc';
    if (warn) { var cx = W / 2, cy = 255, r = 34 * (1 + .08 * Math.sin(tt * 6)) * elastic(Math.min(1, seg(u, 0, .12) * 1.2)), ctx = D.ctx;
      if (r > 1) { ctx.save(); ctx.fillStyle = mixA('bad', .2); ctx.beginPath(); ctx.arc(cx, cy, r + 12, 0, 6.2832); ctx.fill(); ctx.fillStyle = col('bad'); ctx.beginPath(); ctx.moveTo(cx, cy - r); ctx.lineTo(cx + r * .95, cy + r * .7); ctx.lineTo(cx - r * .95, cy + r * .7); ctx.closePath(); ctx.fill(); ctx.restore(); D.text('!', cx, cy + r * .45, { s: 34, a: 'center', bold: true, c: 'bg' }); } }
    if (sc.head) kin(D, sc.head, W / 2, warn ? 340 : 230, W - 70, 36, { s: 30, a: 'center', bold: true, c: c }, seg(u, .05, .2), .5);
    var top = warn ? 390 : 300, L = words(D, sc.body, 30, W - 100), hgt = L.lines.length * 44 + 40;
    drawRect(D, 30, top, W - 60, hgt + 20, 22, c, 2.5, ease(seg(u, .12, .35)), mixA(c, .07));
    kin(D, sc.body, W / 2, top + 54, W - 100, 44, { s: 30, a: 'center' }, seg(u, .18, .7), .75);
  },
  end: function (D, sc, u, tt) {
    var e = back(Math.min(1, seg(u, 0, .14)));
    if (e > 0) { D.ctx.save(); D.ctx.translate(W / 2, 228); D.ctx.scale(e, e); D.text('Lo esencial', 0, 0, { s: 38, a: 'center', bold: true, c: 'acc' }); D.ctx.restore(); }
    sc.items.forEach(function (it, i) {
      var a0 = .12 + i * .17, g = seg(u, a0, a0 + .14); if (g <= 0) return; var yy = 330 + i * 120, ee = back(g);
      D.rrect(24 - (1 - ee) * 260, yy - 44, W - 48, 100, 18, null, mixA('c6', .08 * g));
      check(D, 56, yy - 4, 22, seg(u, a0 + .02, a0 + .12));
      D.ctx.save(); D.ctx.globalAlpha *= Math.min(1, g * 1.4); D.wrap(it, 92 - (1 - ee) * 200, yy, W - 130, 32, { s: 26 }); D.ctx.restore();
    });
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


/* ---------- voz: narración con la síntesis de voz del navegador ---------- */
var VOZ = { on: false, v: null };
try { VOZ.on = localStorage.getItem('reels-voz') === '1'; } catch (e) {}
function pickVoice() {
  if (!window.speechSynthesis) return null;
  var vs = speechSynthesis.getVoices().filter(function (v) { return /^es/i.test(v.lang); });
  if (!vs.length) return null;
  var elegida = ''; try { elegida = localStorage.getItem('reels-voz-nombre') || ''; } catch (e) {}
  if (elegida) { var vv = vs.filter(function (v) { return v.name === elegida; })[0]; if (vv) return vv; }
  function sc(v) { var n = v.name.toLowerCase(), s = 0;
    if (/es-es/i.test(v.lang)) s += 4; if (/natural|neural|online|google|premium|enhanced/.test(n)) s += 6;
    if (/elvira|alvaro|dalia|helena|laura|monica|paulina|lucia|jorge/.test(n)) s += 2; if (v.localService === false) s += 1;
    /* voz de chico, como al principio */
    if (/jorge|alvaro|álvaro|pablo|diego|juan|carlos|enrique|raul|raúl|jose|josé|andres|andrés|gonzalo|tomas|tomás|male|hombre/.test(n)) s += 20;
    if (/monica|mónica|paulina|elvira|dalia|helena|laura|lucia|lucía|elena|marisol|conchita|female|mujer/.test(n)) s -= 5; return s; }
  return vs.sort(function (a, b) { return sc(b) - sc(a); })[0];
}
if (window.speechSynthesis) { VOZ.v = pickVoice(); try { speechSynthesis.addEventListener('voiceschanged', function () { VOZ.v = pickVoice(); }); } catch (e) {} }
var LEE = [[/\|([^|\s]{1,14})\|/g, ' módulo de $1 '], [/①/g, 'uno: '], [/②/g, 'dos: '], [/③/g, 'tres: '], [/✓/g, ' sí'], [/✗|✕/g, ' no'], [/A\/D/g, 'A D'], [/D\/A/g, 'D A'], [/Z\{/g, ' zeta de {'], [/\^\{2\}/g, ' al cuadrado'], [/\^\{3\}/g, ' al cubo'], [/\^\{−1\}|\^\{-1\}/g, ' a la menos uno'], [/\^\{([^}]*)\}/g, ' elevado a $1'], [/_\{([^}]*)\}/g, ' sub $1'], [/[{}^]/g, ' '],
  [/²/g, ' al cuadrado'], [/³/g, ' al cubo'], [/⁻¹/g, ' a la menos uno'], [/[₀₁₂₃₄₅₆₇₈₉]/g, function (c) { return ' sub ' + '₀₁₂₃₄₅₆₇₈₉'.indexOf(c); }],
  [/≥/g, ' mayor o igual que '], [/≤/g, ' menor o igual que '], [/≠/g, ' distinto de '], [/≈/g, ' aproximadamente '], [/</g, ' menor que '], [/>/g, ' mayor que '],
  [/⇔/g, ', si y solo si, '], [/⇒|→/g, ', entonces, '], [/∗/g, ' convolución con '], [/·|×/g, ' por '], [/−/g, ' menos '], [/±/g, ' más menos '], [/√/g, ' raíz de '],
  [/∞/g, ' infinito'], [/Σ/g, ' suma de '], [/∫/g, ' integral de '], [/∂/g, ' derivada parcial de '], [/π/g, ' pi '], [/ω/g, ' omega '], [/Ω/g, ' omega mayúscula '], [/σ/g, ' sigma '],
  [/θ/g, ' theta '], [/τ/g, ' tau '], [/α/g, ' alfa '], [/β/g, ' beta '], [/γ/g, ' gamma '], [/δ/g, ' delta '], [/Δ/g, ' incremento de '], [/λ/g, ' lambda '], [/μ/g, ' mu '], [/ρ/g, ' ro '], [/φ/g, ' fi '], [/ξ|ζ/g, ' seta '],
  [/\//g, ' entre '], [/=/g, ' igual a '], [/\+/g, ' más '], [/[«»"“”]/g, ''], [/…/g, '.'], [/\s+/g, ' ']];
function hablable(s) { s = String(s || '').replace(/<\/?[a-z][^>]*>/gi, ' ').replace(/\b([A-ZÁÉÍÓÚÑ]{5,})\b/g, function (w) { return w.toLowerCase(); }); LEE.forEach(function (r) { s = s.replace(r[0], r[1]); }); return s.trim(); }
function narra(sc) {
  if (sc.say) return sc.say;
  var p = [];
  function add(x) { x = String(x || '').trim(); if (x && p.join(' ').indexOf(x.slice(0, 40)) < 0) p.push(x.replace(/[.:]?$/, '.')); }
  switch (sc.t) {
    case 'title': add(sc.text); add(sc.sub); add(sc.cap); break;
    case 'formula': add(sc.label); add(sc.f); add(sc.note); add(sc.f2); add(sc.cap); break;
    case 'tex': add(sc.label); add(sc.alt); add(sc.note); add(sc.cap); break;
    case 'steps': add(sc.head); sc.items.forEach(function (it, i) { add((i + 1) + ': ' + it); }); break;
    case 'table': add(sc.head); sc.rows.forEach(function (r) { add(r[0] + ': ' + r[1]); }); add(sc.cap); break;
    case 'end': add('Lo esencial'); sc.items.forEach(add); break;
    case 'text': add(sc.head); add(sc.body); add(sc.cap); break;
    default: add(sc.head); add(sc.cap);
  }
  return p.join(' ');
}
/* hash del texto hablado: nombre del audio pregenerado (audio/<hash>.mp3) */
function hashTxt(s) { var h = 0x811c9dc5; for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; } return ('0000000' + h.toString(16)).slice(-8); }
var VEL = 1; try { VEL = +localStorage.getItem('reels-vel') || 1; } catch (e) {}
var AU = null;
function vozPara() { vzCancel(); if (AU) { AU.onended = AU.onerror = null; AU.pause(); AU = null; } }
function voz(texto, fin) {
  var txt = hablable(texto), h = hashTxt(txt); vozPara();
  if (window.REELS_AUDIO && window.REELS_AUDIO[h]) {
    var a = new Audio((window.REELS_AUDIO_BASE || 'audio/') + h + '.mp3'); a.playbackRate = VEL; AU = a;
    var done = false, f = function () { if (done) return; done = true; if (AU === a) AU = null; fin && fin(); };
    a.onended = f; a.onerror = function () { if (AU !== a) return; AU = null; vozSint(txt, fin); };
    var pr = a.play(); if (pr && pr.catch) pr.catch(function () { if (AU === a) { AU = null; vozSint(txt, fin); } });
    return a;
  }
  return vozSint(txt, fin);
}
/* voz robusta (iPhone/Safari): se desbloquea con el primer toque, trocea frases largas y no habla justo después de cancelar */
var VZ_OK = false, VZ_GEN = 0;
var VZ_DUM = false;
function vzUnlock() { if (VZ_OK || !window.speechSynthesis) return; VZ_OK = true; try { var u = new SpeechSynthesisUtterance('.'); u.volume = 0; u.rate = 2; u.lang = 'es-ES'; VZ_DUM = true; u.onend = u.onerror = function () { VZ_DUM = false; }; setTimeout(function () { VZ_DUM = false; }, 1500); speechSynthesis.speak(u); } catch (e) {} }
['touchend', 'click', 'keydown'].forEach(function (ev) { document.addEventListener(ev, vzUnlock, true); });
function vzCancel() { VZ_GEN++; if (window.speechSynthesis && (speechSynthesis.speaking || speechSynthesis.pending)) speechSynthesis.cancel(); }
function vzHabla(txt, mk, fin) {
  var gen = ++VZ_GEN, ps = String(txt).match(/[^.!?;:]+[.!?;:]*\s*/g) || [String(txt)], P = [];
  ps.forEach(function (p) { if (P.length && (P[P.length - 1] + p).length < 170) P[P.length - 1] += p; else P.push(p); });
  /* si solo suena el «desbloqueo» del primer toque, no se cancela: se habla ya, dentro del toque (Safari lo exige) */
  var ocupado = (speechSynthesis.speaking || speechSynthesis.pending) && !VZ_DUM; if (ocupado) speechSynthesis.cancel();
  function go() { if (gen !== VZ_GEN) return; var i = 0;
    function next() { if (gen !== VZ_GEN) return; if (i >= P.length) { fin && fin(); return; } var u = mk(P[i++].trim() || ' '); u.onend = next; u.onerror = function () { if (gen === VZ_GEN) next(); }; speechSynthesis.speak(u); try { speechSynthesis.resume(); } catch (e) {} }
    next(); }
  if (ocupado) setTimeout(go, 90); else go();
}
function vozSint(txt, fin) {
  if (!window.speechSynthesis) { fin && fin(); return null; }
  vzHabla(txt, function (t) { var u = new SpeechSynthesisUtterance(t); u.lang = 'es-ES'; if (VOZ.v) u.voice = VOZ.v; u.rate = Math.min(2, 1.04 * VEL); u.pitch = 1; return u; }, fin); return true;
}
var PUEDE_VOZ = !!(window.speechSynthesis || window.REELS_AUDIO);

/* ---------- progreso guardado en este navegador ---------- */
var PK = 'reels-prog:' + location.pathname.replace(/[^/]*$/, '');
function prog() { try { return JSON.parse(localStorage.getItem(PK)) || {}; } catch (e) { return {}; } }
function progSet(f) { var o = prog(); o.seen = o.seen || {}; o.pos = o.pos || {}; o.ans = o.ans || {}; o.fails = o.fails || {}; f(o); try { localStorage.setItem(PK, JSON.stringify(o)); } catch (e) {} pintaProg(); return o; }
function pintaProg() { var o = prog(), s = o.seen || {};
  [].forEach.call(document.querySelectorAll('.reel[data-id]'), function (el) { var v = el.querySelector('.reel-visto'); if (v) v.hidden = !s[el.getAttribute('data-id')]; });
  var c = document.getElementById('reels-cnt'); if (c && window.REELS) { var n = window.REELS.filter(function (r) { return s[r.id]; }).length; c.textContent = 'Vistos: ' + n + ' / ' + window.REELS.length; }
  var lc = document.getElementById('lecciones-cnt'); if (lc && window.LECCIONES) { var m = window.LECCIONES.filter(function (r) { return s[r.id]; }).length; lc.textContent = 'Lecciones terminadas: ' + m + ' / ' + window.LECCIONES.length; }
  if (window.__fallos) window.__fallos(); }

/* ---------- botón de silencio y velocidad: comunes a todos los reels ---------- */
function pintaVoz() {
  [].forEach.call(document.querySelectorAll('.reel-mute'), function (b) { b.textContent = VOZ.on ? '🔊' : '🔇'; b.setAttribute('aria-pressed', VOZ.on ? 'false' : 'true'); b.setAttribute('aria-label', VOZ.on ? 'Silenciar la voz' : 'Activar la voz'); b.title = b.getAttribute('aria-label'); });
  [].forEach.call(document.querySelectorAll('.reel-voz'), function (b) { b.textContent = VOZ.on ? '🔊 Voz activada' : '🔇 Activar la voz'; b.setAttribute('aria-pressed', VOZ.on ? 'true' : 'false'); });
  [].forEach.call(document.querySelectorAll('.reel-vel'), function (b) { b.textContent = String(VEL).replace('.', ',') + '×'; });
}
function setVoz(on) { VOZ.on = on; try { localStorage.setItem('reels-voz', on ? '1' : '0'); } catch (e) {}
  if (!on) vozPara(); else if (window.speechSynthesis) VOZ.v = VOZ.v || pickVoice(); pintaVoz(); }
function setVel(v) { VEL = v; try { localStorage.setItem('reels-vel', String(v)); } catch (e) {} if (AU) AU.playbackRate = v; pintaVoz(); }
var ACTIVO = null;
document.addEventListener('keydown', function (e) {
  if (!ACTIVO || e.ctrlKey || e.metaKey || e.altKey || /input|select|textarea|button/i.test((e.target.tagName || '')) && e.key === ' ') return;
  if (/input|select|textarea/i.test(e.target.tagName || '')) return;
  var r = ACTIVO.getBoundingClientRect(); if (r.bottom < 0 || r.top > innerHeight) return;
  if (e.key === ' ' || e.key === 'k') { e.preventDefault(); ACTIVO.__toggle(); }
  else if (e.key === 'ArrowRight') { e.preventDefault(); ACTIVO.__salta(1); }
  else if (e.key === 'ArrowLeft') { e.preventDefault(); ACTIVO.__salta(-1); }
  else if (e.key === 'm') { setVoz(!VOZ.on); }
  else if (e.key === 'f') { e.preventDefault(); if (ACTIVO.__fs) ACTIVO.__fs(); }
});

/* ---------- reproductor de un reel ---------- */
function Reel(el, R) {
  theme(el);
  var total = R.scenes.reduce(function (s, x) { return s + (x.d || 7); }, 0), t = 0, playing = false, last = 0, ovU = null;
  el.innerHTML = '<div class="reel-frame"><canvas width="' + W * SC + '" height="' + H * SC + '" role="img" aria-label="' + R.title.replace(/"/g, '') + '"></canvas>' +
    '<button type="button" class="reel-play" aria-label="Reproducir">▶</button>' + (PUEDE_VOZ ? '<button type="button" class="reel-mute"></button>' : '') + '<button type="button" class="reel-fsb" aria-label="Pantalla completa" title="Pantalla completa">⛶</button>' +
    '<div class="reel-try" hidden></div><div class="reel-sl" hidden><label><span></span><input type="range" min="0" max="1000" value="0"></label></div></div>' +
    '<div class="reel-bar"><a class="reel-go" href="' + R.link + '">Ir al tema →</a><span class="reel-visto" hidden>✓ Visto</span><button type="button" class="reel-vel" title="Velocidad"></button></div>' +
    '<details class="reel-tx"><summary>Texto del vídeo</summary><div></div></details>';
  var cv = el.querySelector('canvas'), ctx = cv.getContext('2d'), D = Draw(ctx), bp = el.querySelector('.reel-play'), fr = el.querySelector('.reel-frame');
  var tryBox = el.querySelector('.reel-try'), sl = el.querySelector('.reel-sl'), slIn = sl.querySelector('input');
  function acc0(i) { var a = 0; for (var k = 0; k < i; k++) a += R.scenes[k].d || 7; return a; }
  function at(tt) { var acc = 0; for (var i = 0; i < R.scenes.length; i++) { var d = R.scenes[i].d || 7; if (tt < acc + d || i === R.scenes.length - 1) return { i: i, u: clamp((tt - acc) / d, 0, 1), acc: acc }; acc += d; } }
  function render() {
    var p = at(t), sc = R.scenes[p.i], uu = ovU !== null && sc.interactive ? ovU : p.u;
    ctx.setTransform(SC, 0, 0, SC, 0, 0);
    motionBg(D, t);
    var n = R.scenes.length, bw = (W - 40 - (n - 1) * 6) / n;
    R.scenes.forEach(function (s, i) { var f = i < p.i ? 1 : (i === p.i ? p.u : 0); D.rrect(20 + i * (bw + 6), 18, bw, 5, 2.5, null, mixA('fg', .22)); if (f > 0) D.rrect(20 + i * (bw + 6), 18, bw * f, 5, 2.5, null, col('fg')); });
    D.text(R.tema, 22, 66, { s: 20, bold: true, mono: true, c: 'acc', maxw: W - 90 });
    D.text(R.title, 22, 108, { s: 32, bold: true, maxw: W - 44 });
    var dd = sc.d || 7, ts = p.u * dd, fade = ease(seg(ts, 0, .35)), out = p.i === R.scenes.length - 1 || ovU !== null ? 1 : 1 - ease(seg(ts, dd - .35, dd));
    var zoom = 1 + .025 * (1 - ease(seg(ts, 0, 1.2))) + .012 * p.u;
    ctx.save(); ctx.globalAlpha = fade * out; ctx.translate(W / 2, 470); ctx.scale(zoom, zoom); ctx.translate(-W / 2, -470); S[sc.t](D, sc, uu, t); ctx.restore();
    if (sc.cap && !(sc.interactive && !playing) && !trying && !asking) {
      var cg = ease(seg(ts, .15, .6));
      if (cg > 0) {
        D.rrect(16, 790 + (1 - cg) * 40, W - 32, 150, 20, null, mixA('bg2', .86 * cg));
        var L = words(D, sc.cap, 26, W - 70), tot = 0, k = 0; L.lines.forEach(function (l) { tot += l.length; });
        var hi = clamp((ts - .4) / Math.max(1, dd - 1.2), 0, 1) * tot;
        L.lines.forEach(function (l, li) { var lw = l.reduce(function (a, w) { return a + w[1]; }, 0) + L.sp * (l.length - 1), xx = W / 2 - lw / 2;
          l.forEach(function (w) { D.text(w[0], xx, 840 + li * 34 + (1 - cg) * 40, { s: 26, c: k < hi ? 'fg' : 'mut', al: cg, maxw: 9999 }); xx += w[1] + L.sp; k++; }); });
      }
    }
    if (p.i > 0) wipe(D, seg(ts, 0, .5));
    /* deslizador de las escenas interactivas: visible en pausa */
    var showSl = !!sc.interactive && !playing && !asking && !trying;
    if (sl.hidden === showSl) { sl.hidden = !showSl; if (showSl) { sl.querySelector('span').textContent = '👆 ' + (sc.interactive === true ? 'Muévelo tú' : sc.interactive); slIn.value = Math.round((ovU !== null ? ovU : p.u) * 1000); } }
  }
  slIn.addEventListener('input', function (e) { ovU = slIn.value / 1000; render(); });
  slIn.addEventListener('click', function (e) { e.stopPropagation(); }); sl.addEventListener('click', function (e) { e.stopPropagation(); });
  var spk = { i: -1, busy: false };
  function sceneEnd(i) { return acc0(i) + (R.scenes[i].d || 7); }
  function hablaEscena(i) { spk.i = i; if (!VOZ.on || !PUEDE_VOZ) { spk.busy = false; return; } spk.busy = true;
    var txt = narra(R.scenes[i]), est = 2 + hablable(txt).split(' ').length * .5 / VEL;
    voz(txt, function () { if (spk.i === i) spk.busy = false; });
    setTimeout(function () { if (spk.i === i) spk.busy = false; }, est * 1000 + 2500); }
  /* «inténtalo tú»: antes de mostrar el paso sc.try, se para y te deja pensar */
  var tried = {}, trying = false, tryT = null;
  function tryU(sc) { var n = sc.items.length; return .06 + sc.try / (n + .8) * .8 - .01; }
  function tryStart(i) { var sc = R.scenes[i]; tried[i] = true; trying = true; playing = false; vozPara(); spk.busy = false; spk.i = -1;
    t = acc0(i) + tryU(sc) * (sc.d || 7); render(); bp.hidden = true;
    var n = 6; tryBox.hidden = false;
    tryBox.innerHTML = '<p><b>✍ Inténtalo tú</b>' + (sc.tryq || '¿Cuál es el siguiente paso? Hazlo en un papel antes de seguir.') + '</p><div><span class="reel-cd">' + n + '</span><button type="button">Ver la solución ▶</button></div>';
    if (VOZ.on) voz('Inténtalo tú. ' + (sc.tryq || 'Piensa el siguiente paso antes de seguir.'));
    function go() { clearInterval(tryT); tryT = null; tryBox.hidden = true; trying = false; play(); }
    tryBox.querySelector('button').addEventListener('click', function (e) { e.stopPropagation(); go(); });
    tryBox.addEventListener('click', function (e) { e.stopPropagation(); });
    var cdn = tryBox.querySelector('.reel-cd'), wait = VOZ.on ? 4 : 0;
    tryT = setInterval(function () { if (wait > 0) { wait--; return; } n--; cdn.textContent = n; if (n <= 0) go(); }, 1000); }
  function frame(ts) { if (!playing) return; var dt = last ? Math.min(.05, (ts - last) / 1000) * VEL : 0; last = ts;
    var p = at(t), i = p.i, sc = R.scenes[i];
    if (sc.try !== undefined && !tried[i] && sc.items && p.u < tryU(sc) + .02) { tryStart(i); return; }
    if (i !== spk.i) hablaEscena(i);
    var nt = t + dt, end = sceneEnd(i);
    if (spk.busy && nt >= end - .25) nt = Math.max(t, end - .25);
    else if (VOZ.on && !spk.busy && i < R.scenes.length - 1 && nt < end - .6 && p.u > .5 && spk.i === i) nt = Math.min(end - .3, nt + dt * 1.5);
    for (var si = 0; si < stops.length; si++) { var st = stops[si], se = sceneEnd(st.after); if (!st.done && t < se && nt >= se - .02) { st.done = true; t = se - .45; playing = false; vozPara(); spk.busy = false; ask(st); render(); return; } }
    t = nt;
    if (t >= total || (VOZ.on && !spk.busy && i === R.scenes.length - 1 && t >= total - .3)) { t = total - 0.001; render(); fin(); return; }
    render(); requestAnimationFrame(frame); }
  function fin() { pause(); progSet(function (o) { o.seen[R.id] = 1; delete o.pos[R.id]; }); t = 0; spk.i = -1; tried = {}; }
  function play() { if (playing) return; if (trying) return; if (asking) { qz.hidden = true; asking = false; } ovU = null; sl.hidden = true;
    if (t <= 0.001) { stops.forEach(function (x) { x.done = false; }); tried = {}; }
    if (ACTIVO && ACTIVO !== el && ACTIVO.__playing && ACTIVO.__playing()) ACTIVO.__pause(); ACTIVO = el;
    playing = true; last = 0; bp.hidden = true; spk.i = -1; if (VOZ.on) { var p0 = at(t); if (!(R.scenes[p0.i].try !== undefined && !tried[p0.i] && R.scenes[p0.i].items && p0.u < tryU(R.scenes[p0.i]) + .02)) hablaEscena(p0.i); } requestAnimationFrame(frame); }
  function pause() { playing = false; bp.hidden = false; vozPara(); spk.busy = false; spk.i = -1;
    if (R.lesson && t > 1 && t < total - 1) progSet(function (o) { o.pos[R.id] = t; o.last = R.id; }); render(); }
  function salta(dir) { if (asking || trying) return; var p = at(t), i = p.i;
    var j = dir < 0 ? (p.u * (R.scenes[i].d || 7) > 1.2 ? i : Math.max(0, i - 1)) : Math.min(R.scenes.length - 1, i + 1);
    stops.forEach(function (x) { if (x.after < j) x.done = true; else x.done = false; });
    t = acc0(j) + .01; spk.i = -1; vozPara(); spk.busy = false; ovU = null; render(); }
  fr.addEventListener('click', function (e) { if (asking || trying) return; ACTIVO = el;
    var r = fr.getBoundingClientRect(), x = (e.clientX - r.left) / r.width;
    if (e.target === bp || (x > .3 && x < .7) || !e.clientX) { playing ? pause() : play(); return; }
    salta(x < .3 ? -1 : 1); });
  /* lección: preguntas al terminar ciertas escenas */
  var stops = R.stops || [], asking = false, qz = null, qp = null;
  if (stops.length) { qz = document.createElement('div'); qz.className = 'reel-q'; qz.hidden = true; qz.setAttribute('aria-live', 'polite'); fr.appendChild(qz);
    qz.addEventListener('click', function (e) { e.stopPropagation(); });
    qp = document.createElement('span'); qp.className = 'reel-qp'; el.querySelector('.reel-bar').insertBefore(qp, el.querySelector('.reel-vel')); }
  function qprog() { if (!qp) return; qp.textContent = 'Aciertos: ' + stops.filter(function (x) { return x.ok; }).length + ' / ' + stops.length; }
  qprog();
  function fmt(x) { return String(x).replace(/\^\{([^}]*)\}/g, '<sup>$1</sup>').replace(/_\{([^}]*)\}/g, '<sub>$1</sub>'); }
  function mezcla(st) { var g = st.gen ? st.gen() : { q: st.q, o: st.o.slice(), a: st.a, why: st.why }, ix = g.o.map(function (_, i) { return i; });
    for (var i = ix.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)), x = ix[i]; ix[i] = ix[j]; ix[j] = x; }
    return { q: g.q, o: ix.map(function (i) { return g.o[i]; }), a: ix.indexOf(g.a), why: g.why }; }
  function ask(st) { asking = true; qz.hidden = false; bp.hidden = true; sl.hidden = true;
    var Q = mezcla(st);
    if (VOZ.on) voz('Pregunta. ' + Q.q + ' Elige una opción.');
    qz.innerHTML = '<p class="reel-qq"><b>Pregunta' + (st.gen ? ' · cambia cada vez' : '') + '</b>' + fmt(Q.q) + '</p><div class="reel-qo">' + Q.o.map(function (o, i) { return '<button type="button" data-i="' + i + '">' + fmt(o) + '</button>'; }).join('') + '</div><p class="reel-qf"></p>';
    var f = qz.querySelector('.reel-qf');
    [].forEach.call(qz.querySelectorAll('.reel-qo button'), function (b) { b.addEventListener('click', function () { var i = +b.getAttribute('data-i'), ok = i === Q.a;
      [].forEach.call(qz.querySelectorAll('.reel-qo button'), function (x, j) { x.disabled = true; if (j === Q.a) x.classList.add('ok'); else if (j === i) x.classList.add('ko'); });
      if (st.ok === undefined) st.ok = ok; qprog(); registra(st, ok);
      f.innerHTML = '<span>' + (ok ? '<b>¡Bien!</b> ' : '<b>No exactamente.</b> ') + fmt(Q.why || '') + '</span><button type="button" class="reel-qc">Continuar ▶</button>';
      if (VOZ.on) voz((ok ? 'Bien. ' : 'No exactamente. ') + (Q.why || ''));
      var c = f.querySelector('.reel-qc'); c.addEventListener('click', function () { qz.hidden = true; asking = false; play(); }); c.focus(); }); });
    var b0 = qz.querySelector('.reel-qo button'); if (b0) b0.focus({ preventScroll: true }); }
  /* fallos: se guardan hasta acertarlos dos veces seguidas */
  function registra(st, ok) { if (!st.key) return; progSet(function (o) { var f = o.fails[st.key];
    if (!ok) o.fails[st.key] = { n: 0, l: R.id };
    else if (f) { f.n++; if (f.n >= 2) delete o.fails[st.key]; } }); }
  /* pantalla completa: API nativa si existe; si no (iPhone), un modo a pantalla completa con CSS */
  var bfs = el.querySelector('.reel-fsb');
  function enFs() { return document.fullscreenElement === fr || document.webkitFullscreenElement === fr || fr.classList.contains('reel-fs'); }
  function pintaFs() { var on = enFs(); bfs.textContent = on ? '✕' : '⛶'; bfs.setAttribute('aria-label', on ? 'Salir de pantalla completa' : 'Pantalla completa'); bfs.title = bfs.getAttribute('aria-label'); }
  function salFs() { if (document.fullscreenElement || document.webkitFullscreenElement) { (document.exitFullscreen || document.webkitExitFullscreen).call(document); } fr.classList.remove('reel-fs'); document.documentElement.classList.remove('reel-fs-on'); pintaFs(); }
  bfs.addEventListener('click', function (e) { e.stopPropagation(); ACTIVO = el;
    if (enFs()) { salFs(); return; }
    var rq = fr.requestFullscreen || fr.webkitRequestFullscreen, ok = false;
    if (rq) { try { var pr = rq.call(fr); ok = true; if (pr && pr.catch) pr.catch(function () { fr.classList.add('reel-fs'); document.documentElement.classList.add('reel-fs-on'); pintaFs(); }); } catch (er) { ok = false; } }
    if (!ok) { fr.classList.add('reel-fs'); document.documentElement.classList.add('reel-fs-on'); }
    pintaFs(); if (!playing && !asking && !trying) play(); });
  document.addEventListener('fullscreenchange', pintaFs); document.addEventListener('webkitfullscreenchange', pintaFs);
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && fr.classList.contains('reel-fs')) salFs(); });
  el.__fs = function () { bfs.click(); };
  var bm = el.querySelector('.reel-mute');
  if (bm) bm.addEventListener('click', function (e) { e.stopPropagation(); setVoz(!VOZ.on); if (VOZ.on && playing) hablaEscena(at(t).i); });
  el.querySelector('.reel-vel').addEventListener('click', function () { setVel(VEL === 1 ? 1.5 : VEL === 1.5 ? 2 : 1); });
  /* transcripción */
  el.querySelector('.reel-tx div').innerHTML = R.scenes.map(function (sc) { return '<p>' + narra(sc).replace(/</g, '&lt;') + '</p>'; }).join('');
  pintaVoz(); pintaProg();
  el.__play = play; el.__pause = pause; el.__seek = function (tt) { t = tt; render(); }; el.__dur = total; el.__playing = function () { return playing; };
  el.__ocupado = function () { return playing || asking || trying; };
  el.__toggle = function () { if (asking || trying) return; playing ? pause() : play(); }; el.__salta = salta;
  if (R.lesson) { bp.textContent = '▶'; bp.setAttribute('aria-label', 'Empezar la lección'); }
  var poster = R.poster !== undefined ? R.poster : Math.min(total * .45, (R.scenes[0].d || 7) + 2);
  t = poster; render(); t = 0;
  var pos = R.lesson && prog().pos ? prog().pos[R.id] : 0; if (pos) { t = pos; render(); }
  R.scenes.forEach(function (sc) { if (sc.t === 'img' && sc.src && !sc.__im) { var im = new Image(); im.onload = function () { if (!playing) render(); }; im.src = sc.src; sc.__im = im; } });
  prepTex(R, function () { if (!playing) { var tt = t; if (!tt) { t = poster; render(); t = 0; } else render(); } });
  try { new MutationObserver(function () { theme(el); if (!playing) render(); }).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme', 'class'] }); } catch (e) {}
}

/* ---------- estilos ---------- */
function css() { if (document.getElementById('reel-q-css')) return; var st = document.createElement('style'); st.id = 'reel-q-css';
  st.textContent = '.reel-q{position:absolute;left:0;right:0;bottom:0;z-index:4;max-height:100%;overflow:auto;background:rgba(10,16,22,.97);color:#fff;padding:16px 16px 18px;border-radius:18px 18px 0 0;font:16px/1.4 var(--body,inherit)}.reel-q[hidden]{display:none}.reel-qq{margin:0 0 12px}.reel-qq b{display:block;font:700 12px/1 var(--mono,monospace);letter-spacing:.08em;text-transform:uppercase;color:#7fd3c4;margin-bottom:6px}.reel-qo{display:flex;flex-direction:column;gap:8px}.reel-qo button,.reel-qc{font:600 15px/1.3 var(--body,inherit);text-align:left;border:1px solid rgba(255,255,255,.3);background:rgba(255,255,255,.08);color:#fff;border-radius:12px;padding:10px 12px;min-height:44px;cursor:pointer}.reel-qo button.ok{background:#1f7a5a;border-color:#3fd19c}.reel-qo button.ko{background:#7a2730;border-color:#f07b86}.reel-qf{margin:10px 0 0;display:flex;flex-direction:column;gap:10px}.reel-qf:empty{display:none}.reel-qc{text-align:center;background:#7fd3c4;color:#08201b;border:0}.reel-qp,.reel-visto{font:600 13px var(--mono,monospace);color:var(--muted)}.reel-visto{color:var(--c6,#4cc38a)}' +
  '.reel-voz{position:sticky;top:70px;z-index:5;display:block;margin:0 auto 14px;font:700 15px/1 var(--body,inherit);border:2px solid var(--tc,var(--accent));background:var(--surface);color:var(--fg);border-radius:999px;padding:11px 18px;cursor:pointer;min-height:44px;box-shadow:0 4px 14px rgba(0,0,0,.15)}.reel-voz[aria-pressed="true"]{background:var(--tc,var(--accent));color:var(--surface)}.reel-vsel{display:block;margin:0 auto 14px;max-width:100%;font:600 15px var(--body,inherit);border:1px solid var(--line);background:var(--surface);color:var(--fg);border-radius:12px;padding:10px 12px;min-height:44px}.reel-vsel[hidden]{display:none}' +
  '.reel-fsb{position:absolute;top:30px;right:68px;z-index:3;width:46px;height:46px;border-radius:50%;border:0;background:rgba(0,0,0,.5);color:#fff;font-size:22px;line-height:1;cursor:pointer;display:flex;align-items:center;justify-content:center}' +
  '.reel-frame:fullscreen,.reel-frame:-webkit-full-screen,.reel-frame.reel-fs{width:100%;height:100%;max-width:none;border-radius:0;background:#000;display:flex;align-items:center;justify-content:center}' +
  '.reel-frame.reel-fs{position:fixed;inset:0;z-index:99999;height:100vh;height:100dvh}' +
  '.reel-frame:fullscreen canvas,.reel-frame:-webkit-full-screen canvas,.reel-frame.reel-fs canvas{width:auto!important;height:100%!important;max-width:100%;max-height:100%;aspect-ratio:9/16;object-fit:contain}' +
  'html.reel-fs-on,html.reel-fs-on body{overflow:hidden}' +
  '.reel-frame:fullscreen .reel-q,.reel-frame:fullscreen .reel-try,.reel-frame:fullscreen .reel-sl,.reel-frame.reel-fs .reel-q,.reel-frame.reel-fs .reel-try,.reel-frame.reel-fs .reel-sl{left:50%;right:auto;transform:translateX(-50%);width:min(100%,56.25vh)}' +
  '.reel-mute{position:absolute;top:30px;right:14px;z-index:3;width:46px;height:46px;border-radius:50%;border:0;background:rgba(0,0,0,.5);color:#fff;font-size:21px;line-height:1;cursor:pointer;display:flex;align-items:center;justify-content:center}.reel-mute:focus-visible{outline:3px solid #fff;outline-offset:2px}' +
  '.reel-bar .reel-vel{font:700 14px/1 var(--mono,monospace);border:1px solid var(--line);background:var(--surface);color:var(--fg);border-radius:999px;padding:9px 12px;min-height:40px;min-width:52px;cursor:pointer}' +
  '.reel-try{position:absolute;left:12px;right:12px;bottom:14px;z-index:4;background:rgba(10,16,22,.93);color:#fff;border-radius:16px;padding:14px 16px;font:16px/1.4 var(--body,inherit)}.reel-try[hidden]{display:none}.reel-try p{margin:0 0 10px}.reel-try b{display:block;color:#f0c35a;font-size:17px;margin-bottom:4px}.reel-try div{display:flex;align-items:center;gap:12px}.reel-cd{display:inline-flex;align-items:center;justify-content:center;width:40px;height:40px;border-radius:50%;border:3px solid #f0c35a;font:700 18px var(--mono,monospace)}.reel-try button{flex:1;font:700 15px var(--body,inherit);border:0;border-radius:12px;padding:11px;background:#f0c35a;color:#2a1d00;cursor:pointer;min-height:44px}' +
  '.reel-sl{position:absolute;left:12px;right:12px;bottom:14px;z-index:3;background:rgba(10,16,22,.88);color:#fff;border-radius:16px;padding:12px 16px}.reel-sl[hidden]{display:none}.reel-sl label{display:flex;flex-direction:column;gap:8px;font:700 15px var(--body,inherit)}.reel-sl input{width:100%;accent-color:#7fd3c4;min-height:32px}' +
  '.reel:empty::before{content:"";display:block;padding-top:177.78%;border-radius:18px;background:rgba(127,127,127,.08)}.reel:empty::after{content:"";display:block;height:98px}.reel-tx{margin:6px 4px 0;font-size:15px}.reel-tx summary{cursor:pointer;color:var(--muted);font-weight:600;padding:6px 0}.reel-tx p{margin:0 0 8px;line-height:1.5}' +
  '.reel-tools{display:flex;flex-wrap:wrap;gap:8px 14px;align-items:center;justify-content:center;margin:0 0 14px;font:600 14px var(--body,inherit);color:var(--muted)}.reel-tools button{font:600 14px/1 var(--body,inherit);border:1px solid var(--line);background:var(--surface);color:var(--fg);border-radius:999px;padding:9px 14px;min-height:40px;cursor:pointer}.reel-help{font-size:13px;color:var(--muted);text-align:center;margin:-6px 0 14px}';
  document.head.appendChild(st); }
function cabecera(box, tipo) {
  css();
  if (PUEDE_VOZ) { var bv = document.createElement('button'); bv.type = 'button'; bv.className = 'reel-voz';
    bv.addEventListener('click', function () { setVoz(!VOZ.on); if (VOZ.on) voz('Voz activada.'); }); box.parentNode.insertBefore(bv, box);
    /* selector de voz: solo voces en español del dispositivo */
    var sel = document.createElement('select'); sel.className = 'reel-vsel'; sel.setAttribute('aria-label', 'Elegir la voz');
    var CH = /jorge|alvaro|álvaro|pablo|diego|juan|carlos|enrique|raul|raúl|jose|josé|andres|andrés|gonzalo|tomas|tomás|male|hombre/, CA = /monica|mónica|paulina|elvira|dalia|helena|laura|lucia|lucía|elena|marisol|conchita|female|mujer|google/;
    var PA = { 'es-ES': 'España', 'es-MX': 'México', 'es-US': 'EE. UU.', 'es-AR': 'Argentina', 'es-CO': 'Colombia', 'es-CL': 'Chile' };
    function llena() { var vs = speechSynthesis.getVoices().filter(function (v) { return /^es/i.test(v.lang); }); if (!vs.length) { sel.hidden = true; return; }
      vs.sort(function (a, b) { return (/es-ES/i.test(b.lang) - /es-ES/i.test(a.lang)) || a.name.localeCompare(b.name); });
      var cur = VOZ.v ? VOZ.v.name : ''; sel.hidden = false;
      sel.innerHTML = '<option value="">Voz automática (chico si hay)</option>' + vs.map(function (v) { var n = v.name.toLowerCase(), g = CH.test(n) ? ' · chico' : CA.test(n) ? ' · chica' : '';
        return '<option value="' + v.name.replace(/"/g, '&quot;') + '"' + (v.name === cur ? ' selected' : '') + '>' + v.name.replace(/\s*\(.*\)\s*$/, '').replace(/^Microsoft\s+/, '') + ' · ' + (PA[v.lang.replace('_', '-')] || v.lang) + g + '</option>'; }).join('');
      try { if (!localStorage.getItem('reels-voz-nombre')) sel.value = ''; } catch (e) {} }
    llena(); if (speechSynthesis.addEventListener) speechSynthesis.addEventListener('voiceschanged', llena); else speechSynthesis.onvoiceschanged = llena;
    sel.addEventListener('change', function () { try { localStorage.setItem('reels-voz-nombre', sel.value); } catch (e) {} VOZ.v = pickVoice(); if (!VOZ.on) setVoz(true); voz('Hola, esta es la voz que explicará los vídeos.'); });
    box.parentNode.insertBefore(sel, box);
    document.addEventListener('visibilitychange', function () { if (document.hidden) vozPara(); }); }
  var tl = document.createElement('div'); tl.className = 'reel-tools';
  tl.innerHTML = '<span id="' + tipo + '-cnt"></span>' + (tipo === 'lecciones' ? '<button type="button" class="reel-seguir" hidden>▶ Seguir donde lo dejé</button>' : '<button type="button" class="reel-seguir">▶ Primer reel sin ver</button>');
  box.parentNode.insertBefore(tl, box);
  var h = document.createElement('p'); h.className = 'reel-help'; h.textContent = (/iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1) ? 'En iPhone: quita el modo silencio y toca 🔇 para activar la voz. ' : '') + 'Toca el centro para pausar, la izquierda o la derecha para ir a la escena anterior o siguiente. En el ordenador: espacio, ← → , M para la voz y F o ⛶ para pantalla completa.';
  box.parentNode.insertBefore(h, box);
  return tl.querySelector('.reel-seguir'); }
function irA(el, t) { if (!el) return; el.scrollIntoView({ block: 'center', behavior: 'smooth' }); setTimeout(function () { if (el.__seek && t) el.__seek(t); }, 700); }

/* ---------- feed ---------- */
function boot() { bootLecciones();
  var feed = document.getElementById('reels'); if (!feed || !window.REELS) return;
  var filtro = document.getElementById('reels-f');
  var temas = []; window.REELS.forEach(function (r) { if (temas.indexOf(r.tema) < 0) temas.push(r.tema); });
  if (filtro) { filtro.innerHTML = '<button type="button" class="reel-chip on" data-t="">Todos (' + window.REELS.length + ')</button>' + temas.map(function (t) { return '<button type="button" class="reel-chip" data-t="' + t + '">' + t + '</button>'; }).join('') + '<button type="button" class="reel-chip" data-t="__nv">Sin ver</button>';
    filtro.addEventListener('click', function (e) { var b = e.target.closest('.reel-chip'); if (!b) return; [].forEach.call(filtro.children, function (x) { x.classList.toggle('on', x === b); }); var tt = b.getAttribute('data-t'), s = prog().seen || {};
      [].forEach.call(feed.children, function (x) { x.hidden = tt === '__nv' ? !!s[x.getAttribute('data-id')] : (!!tt && x.getAttribute('data-tema') !== tt); }); }); }
  var seg1 = cabecera(filtro || feed, 'reels');
  seg1.addEventListener('click', function () { var s = prog().seen || {}, r = window.REELS.filter(function (x) { return !s[x.id]; })[0]; if (r) irA(document.getElementById('r-' + r.id)); });
  feed.innerHTML = window.REELS.map(function (r) { return '<article class="reel" id="r-' + r.id + '" data-tema="' + r.tema + '" data-id="' + r.id + '"></article>'; }).join('');
  var map = {}; window.REELS.forEach(function (r) { map[r.id] = r; });
  var io = 'IntersectionObserver' in window ? new IntersectionObserver(function (es) {
    es.forEach(function (e) { var el = e.target; if (!el.__built) { if (e.isIntersecting) { el.__built = 1; Reel(el, map[el.getAttribute('data-id')]); } else return; }
      if (document.fullscreenElement || document.webkitFullscreenElement || document.documentElement.classList.contains('reel-fs-on')) return;
      if (e.intersectionRatio > .7) { if (!el.__auto) { el.__auto = 1; el.__play(); } } else if (el.__playing && el.__playing()) el.__pause(); });
  }, { threshold: [0, .7] }) : null;
  [].forEach.call(feed.children, function (el) { if (io) io.observe(el); else { el.__built = 1; Reel(el, map[el.getAttribute('data-id')]); } });
  pintaProg();
  var h = location.hash.slice(1); if (h) { var tg = document.getElementById(h); if (tg) setTimeout(function () { tg.scrollIntoView(); }, 300); }
}
/* ---------- lecciones largas: sin autoplay, con preguntas ---------- */
function bootLecciones() {
  var box = document.getElementById('lecciones-r'); if (!box || !window.LECCIONES) return;
  var seg1 = cabecera(box, 'lecciones');
  var all = window.LECCIONES.slice(), QK = {};
  all.forEach(function (l) { (l.stops || []).forEach(function (s, k) { s.key = s.key || (l.id + ':' + k); QK[s.key] = s; }); });
  box.innerHTML = '<article class="reel" id="l-fallos" data-id="l-fallos" hidden></article>' + all.map(function (r) { return '<article class="reel" id="' + r.id + '" data-id="' + r.id + '"></article>'; }).join('');
  var map = {}; all.forEach(function (r) { r.lesson = true; map[r.id] = r; });
  /* lección «Mis fallos»: se rehace con las preguntas falladas */
  var fel = document.getElementById('l-fallos'), firma = '';
  window.__fallos = function () { var f = prog().fails || {}, ks = Object.keys(f).filter(function (k) { return QK[k]; }), s = ks.join('|');
    if (s === firma) return; if (fel.__ocupado && fel.__ocupado()) return; firma = s; fel.hidden = !ks.length; if (!ks.length) { fel.innerHTML = ''; return; }
    var sc = [{ t: 'title', kick: 'REPASO', text: 'Mis fallos', sub: ks.length + ' preguntas por repasar', d: 4, say: 'Repaso de fallos. Vamos con las ' + ks.length + ' preguntas que fallaste. Cada una desaparece de aquí cuando la aciertes dos veces seguidas.' }], st = [];
    ks.forEach(function (k, j) { var q = QK[k]; sc.push({ t: 'text', head: 'Pregunta ' + (j + 1) + ' de ' + ks.length, body: (map[f[k].l] || {}).title || '', cap: 'Piensa la respuesta antes de ver las opciones.', d: 3, say: 'Pregunta ' + (j + 1) + '.' });
      st.push({ after: sc.length - 1, q: q.q, o: q.o, a: q.a, why: q.why, gen: q.gen, key: k }); });
    sc.push({ t: 'end', items: ['Lo que falles vuelve aquí', 'Dos aciertos seguidos y sale', 'Repasa también la parte del vídeo'], d: 5, say: 'Fin del repaso. Lo que hayas vuelto a fallar seguirá aquí la próxima vez.' });
    var R = { id: 'l-fallos', tema: 'Repaso', title: 'Mis fallos', link: '#lecciones-r', scenes: sc, stops: st, lesson: true, poster: 1.5 };
    fel.__built = 1; Reel(fel, R); };
  var io = 'IntersectionObserver' in window ? new IntersectionObserver(function (es) { es.forEach(function (e) { var el = e.target;
      if (!el.__built) { if (e.isIntersecting) { el.__built = 1; Reel(el, map[el.getAttribute('data-id')]); } return; }
      if (!e.isIntersecting && el.__playing && el.__playing() && !document.fullscreenElement && !document.documentElement.classList.contains('reel-fs-on')) el.__pause(); }); }, { rootMargin: '300px 0px' }) : null;
  [].forEach.call(box.children, function (el) { if (el.id === 'l-fallos') return; if (io) io.observe(el); else { el.__built = 1; Reel(el, map[el.getAttribute('data-id')]); } });
  var o = prog(); if (o.last && map[o.last] && o.pos && o.pos[o.last]) { seg1.hidden = false; seg1.addEventListener('click', function () { var el = document.getElementById(o.last); if (!el.__built) { el.__built = 1; Reel(el, map[o.last]); } irA(el, o.pos[o.last]); }); }
  window.__fallos(); pintaProg();
}
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
})();
