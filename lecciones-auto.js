/* Lecciones largas generadas a partir de los reels de la guía: agrupa los reels de cada tema,
   pregunta al acabar cada parte y marca los pasos con cálculo para el «inténtalo tú». Necesita reels-data.js. */
(function () {
var R = window.REELS || []; if (!R.length) return;
/* «inténtalo tú» en pasos con cálculos */
R.forEach(function (r) { r.scenes.forEach(function (sc) { if (sc.t !== 'steps' || sc.try !== undefined || !sc.items || sc.items.length < 3) return;
  for (var k = 1; k < sc.items.length; k++) if (/=/.test(sc.items[k]) && /\d/.test(sc.items[k])) { sc.try = k; sc.tryq = 'Antes de verlo: ¿cómo sigue el cálculo? Piénsalo unos segundos.'; break; } }); });
function corta(s) { s = String(s).replace(/\s+/g, ' ').trim(); return s.length > 110 ? s.slice(0, 107).replace(/\s+\S*$/, '') + '…' : s; }
function ideas(r) { var e = r.scenes.filter(function (s) { return s.t === 'end'; })[0]; return e && e.items ? e.items.map(corta) : []; }
function pregunta(r, k) {
  var mias = ideas(r); if (!mias.length) return null;
  var otras = []; R.forEach(function (x) { if (x.tema !== r.tema) ideas(x).forEach(function (i) { if (mias.indexOf(i) < 0) otras.push(i); }); });
  if (otras.length < 2) R.forEach(function (x) { if (x.id !== r.id) ideas(x).forEach(function (i) { if (mias.indexOf(i) < 0 && otras.indexOf(i) < 0) otras.push(i); }); });
  if (otras.length < 2) return null;
  var ok = mias[k % mias.length], a = otras[(k * 7 + 3) % otras.length], b = otras[(k * 13 + 5) % otras.length]; if (a === b) b = otras[(k * 13 + 6) % otras.length];
  return { q: '¿Cuál de estas ideas es de «' + r.title + '»?', o: [ok, a, b], a: 0, why: 'Es la idea clave de esta parte: ' + ok,
    gen: function () { var o = otras.slice().sort(function () { return Math.random() - .5; }); var m = mias[Math.floor(Math.random() * mias.length)]; return { q: '¿Cuál de estas ideas es de «' + r.title + '»?', o: [m, o[0], o[1]], a: 0, why: 'Es la idea clave de esta parte: ' + m }; } };
}
var temas = [], porTema = {}; R.forEach(function (r) { if (!porTema[r.tema]) { porTema[r.tema] = []; temas.push(r.tema); } porTema[r.tema].push(r); });
function copia(s) { var o = {}; for (var k in s) o[k] = s[k]; return o; }
var L = [];
temas.forEach(function (tm) { var rs = porTema[tm], n = Math.ceil(rs.length / 5), per = Math.ceil(rs.length / n);
  for (var c = 0; c < n; c++) L.push({ tema: tm, rs: rs.slice(c * per, (c + 1) * per), parte: n > 1 ? (c + 1) + '/' + n : '' }); });
window.LECCIONES = L.map(function (l, li) {
  var nom = (/…$/.test(l.tema) ? l.rs[0].title : l.tema) + (l.parte ? ' (' + l.parte + ')' : ''), sc = [], stops = [], fin = [];
  sc.push({ t: 'title', kick: 'LECCIÓN', text: nom, sub: l.rs.length + ' partes · ' + l.rs.length + ' preguntas', d: 5,
    say: 'Lección: ' + nom + '. Son ' + l.rs.length + ' partes cortas, y al final de cada una te haré una pregunta para comprobar que lo has pillado. Vamos allá.' });
  l.rs.forEach(function (r, k) {
    var body = r.scenes.filter(function (s) { return s.t !== 'end'; }).map(copia);
    if (body[0] && body[0].t === 'title') body[0].kick = 'PARTE ' + (k + 1);
    else body.unshift({ t: 'title', kick: 'PARTE ' + (k + 1), text: r.title, d: 3, say: 'Parte ' + (k + 1) + ': ' + r.title.replace(/[¿?«»]/g, '') + '.' });
    sc = sc.concat(body);
    var id = ideas(r); if (id[0]) fin.push(id[0]);
    var q = pregunta(r, k + li); if (q) { q.after = sc.length - 1; stops.push(q); }
  });
  sc.push({ t: 'end', items: fin.slice(0, 5), d: 8, say: 'Repasemos lo más importante de la lección. ' + fin.slice(0, 5).join('. ') + '. Si has fallado alguna pregunta, vuelve a esa parte o mira el tema completo.' });
  return { id: 'l-' + (li + 1), tema: l.tema, title: nom, link: l.rs[0].link, scenes: sc, stops: stops, poster: 2 };
});
})();
