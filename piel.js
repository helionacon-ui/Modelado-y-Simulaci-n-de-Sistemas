/* Selector de aspecto: clásico o minimalista, tema y fondo oscuro.
   La elección se guarda en el navegador y vale para todas las asignaturas. */
(function () {
  'use strict';
  var D = document.documentElement;
  function leer(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function guardar(k, v) { try { v === null ? localStorage.removeItem(k) : localStorage.setItem(k, v); } catch (e) {} }

  var PIEL = { clasico: 'Clásico', min: 'Minimalista', cuaderno: 'Cuaderno', poster: 'Póster', parciales: 'Dos parciales' };
  /* Pieles con la temática original: siempre en oscuro. */
  var OSCURAS = { cuaderno: 1, poster: 1, parciales: 1 };
  var TEMA = { auto: 'Automático', light: 'Claro', dark: 'Oscuro' };
  var FONDO = [
    ['calido', 'Cálido'], ['grafito', 'Grafito'], ['elevado', 'Elevado'],
    ['oled', 'Negro OLED'], ['pizarra', 'Pizarra']
  ];

  var estado = {
    piel: (function () { var p = leer('apuntes-piel'); return p && PIEL[p] && p !== 'clasico' ? p : 'clasico'; })(),
    tema: (function () { var t = leer('apuntes-tema'); return t === 'dark' || t === 'light' ? t : 'auto'; })(),
    fondo: (function () { var f = leer('apuntes-fondo'); return FONDO.some(function (x) { return x[0] === f; }) ? f : 'calido'; })()
  };

  /* Instalada como aplicación, la barra de estado toma el color del fondo de la guía. */
  function barra() {
    try {
      var c = getComputedStyle(D).getPropertyValue('--bg').trim();
      if (!c) return;
      var m = document.querySelector('meta[name="theme-color"]');
      if (!m) { m = document.createElement('meta'); m.name = 'theme-color'; document.head.appendChild(m); }
      m.setAttribute('content', c);
    } catch (e) {}
  }

  function aplicar() {
    estado.piel === 'clasico' ? D.removeAttribute('data-piel') : D.setAttribute('data-piel', estado.piel);
    if (OSCURAS[estado.piel]) D.setAttribute('data-theme', 'dark');
    else estado.tema === 'auto' ? D.removeAttribute('data-theme') : D.setAttribute('data-theme', estado.tema);
    D.setAttribute('data-fondo', estado.fondo);
    barra();
    colores();
    guardar('apuntes-piel', estado.piel === 'clasico' ? null : estado.piel);
    guardar('apuntes-tema', estado.tema === 'auto' ? null : estado.tema);
    guardar('apuntes-fondo', estado.fondo);
    pintar();
  }

  /* ---------- armado ---------- */
  var btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'pl-b';
  btn.setAttribute('aria-label', 'Cambiar el aspecto de la guía');
  btn.setAttribute('aria-expanded', 'false');
  btn.innerHTML = '<svg viewBox="0 0 24 24" width="21" height="21" aria-hidden="true">' +
    '<circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" stroke-width="1.6"/>' +
    '<path d="M12 3a9 9 0 0 1 0 18z" fill="currentColor"/></svg>';

  var pan = document.createElement('div');
  pan.className = 'pl-p';
  pan.setAttribute('role', 'dialog');
  pan.setAttribute('aria-label', 'Aspecto de la guía');
  pan.hidden = true;

  function fila(titulo, nombre, pares, actual, cb) {
    var w = document.createElement('div');
    w.className = 'pl-f';
    var h = document.createElement('p');
    h.className = 'pl-t';
    h.textContent = titulo;
    w.appendChild(h);
    var g = document.createElement('div');
    g.className = 'pl-g';
    pares.forEach(function (par) {
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'pl-o' + (par[0] === actual ? ' on' : '');
      b.textContent = par[1];
      b.dataset.v = par[0];
      b.setAttribute('aria-pressed', par[0] === actual ? 'true' : 'false');
      b.addEventListener('click', function () { cb(par[0]); });
      g.appendChild(b);
    });
    w.appendChild(g);
    w.dataset.k = nombre;
    return w;
  }

  function pintar() {
    pan.textContent = '';
    var tit = document.createElement('p');
    tit.className = 'pl-h';
    tit.textContent = 'Aspecto';
    pan.appendChild(tit);
    pan.appendChild(fila('Estilo', 'piel', Object.keys(PIEL).map(function (k) { return [k, PIEL[k]]; }), estado.piel,
      function (v) { estado.piel = v; aplicar(); }));
    if (!OSCURAS[estado.piel]) {
      pan.appendChild(fila('Tema', 'tema', [['auto', TEMA.auto], ['light', TEMA.light], ['dark', TEMA.dark]], estado.tema,
        function (v) { estado.tema = v; aplicar(); }));
    }
    if (estado.piel === 'min') {
      pan.appendChild(fila('Fondo oscuro', 'fondo', FONDO, estado.fondo,
        function (v) { estado.fondo = v; aplicar(); }));
    }
    var n = document.createElement('p');
    n.className = 'pl-n';
    n.textContent = OSCURAS[estado.piel]
      ? 'Cuaderno, Póster y Dos parciales usan siempre la paleta oscura original de Control por Computador.'
      : estado.piel === 'min'
        ? 'El fondo oscuro se ve al usar el tema oscuro. Se guarda para todas las asignaturas.'
        : 'El clásico es el de siempre. El estilo elegido se queda guardado en este navegador.';
    pan.appendChild(n);
    var gal = document.createElement('a');
    gal.className = 'pl-gal';
    gal.href = 'estilos.html';
    gal.textContent = 'Ver la galería de estilos →';
    pan.appendChild(gal);
    var kf = document.createElement('a');
    kf.className = 'pl-gal'; kf.href = KOFI; kf.target = '_blank'; kf.rel = 'noopener';
    kf.textContent = '☕ Invítame a un café';
    pan.appendChild(kf);
  }

  function abrir(v) {
    pan.hidden = !v;
    btn.setAttribute('aria-expanded', v ? 'true' : 'false');
    if (v) { var p = pan.querySelector('.pl-o'); if (p) p.focus(); }
  }

  btn.addEventListener('click', function (e) { e.stopPropagation(); abrir(pan.hidden); });
  pan.addEventListener('click', function (e) { e.stopPropagation(); });
  document.addEventListener('click', function () { if (!pan.hidden) abrir(false); });
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && !pan.hidden) { abrir(false); btn.focus(); }
  });

  /* Varias guías ya tienen botones flotantes abajo a la derecha:
     el selector se coloca encima del más alto, nunca sobre ellos. */
  var caja = null, vecinos = [];

  function censar() {
    vecinos = [];
    var todos = document.body.getElementsByTagName('*');
    for (var i = 0; i < todos.length; i++) {
      var el = todos[i];
      if (caja && caja.contains(el)) continue;
      var s = window.getComputedStyle(el);
      if (s.position !== 'fixed') continue;
      var r = el.getBoundingClientRect();
      if (r.width > 20 && r.width < 130 && r.right > window.innerWidth - 150) vecinos.push(el);
    }
  }

  function colocar() {
    if (!caja) return;
    var suelo = window.innerHeight, alto = suelo;
    for (var i = 0; i < vecinos.length; i++) {
      var r = vecinos[i].getBoundingClientRect();
      if (r.height > 0 && r.bottom > suelo - 260 && r.top < alto) alto = r.top;
    }
    caja.style.bottom = alto < suelo
      ? 'calc(' + Math.round(suelo - alto + 10) + 'px + env(safe-area-inset-bottom,0px))'
      : '';
  }

  /* Marca los bloques de cada parcial (los usa la piel «Dos parciales»). */
  function etiquetar() {
    var cr = document.querySelector('.crumb');
    var m = cr && /Parcial\s*([12])/i.exec(cr.textContent);
    if (m) D.setAttribute('data-parcial', m[1]);
    var otro = 0;
    [].forEach.call(document.querySelectorAll('.an-ic > h3.an-grp'), function (h) {
      if (h.getAttribute('data-gr')) return;
      var tx = h.textContent, g = h.nextElementSibling, cl = [];
      var k = /parcial\s*1/i.test(tx) ? 1 : /parcial\s*2/i.test(tx) ? 2 : 0;
      if (k) { cl.push('pp' + k); h.setAttribute('data-pp', 'PARCIAL ' + k); }
      else if (/empezar/i.test(tx)) cl.push('ppe');
      else { cl.push('ppo', otro % 2 ? 'c2' : 'c1'); otro++; if (/examen/i.test(tx)) cl.push('ppx'); }
      h.setAttribute('data-gr', cl.join(' '));
      cl.forEach(function (c) { h.classList.add(c); if (g && g.classList.contains('an-cards')) g.classList.add(c); });
    });
    /* números sin la «T» para el póster */
    [].forEach.call(document.querySelectorAll('.an-card .ac'), function (c) {
      if (!c.getAttribute('data-n')) c.setAttribute('data-n', c.textContent.trim().replace(/^T(?=\d)/, ''));
    });
  }
  /* ---------- colores derivados del acento de cada guía ---------- */
  function rgb(c) {
    c = (c || '').trim();
    var m = /^#([0-9a-f]{6})$/i.exec(c);
    if (m) { var n = parseInt(m[1], 16); return [n >> 16, (n >> 8) & 255, n & 255]; }
    m = /rgba?\(\s*([\d.]+)[ ,]+([\d.]+)[ ,]+([\d.]+)/.exec(c);
    return m ? [+m[1], +m[2], +m[3]] : null;
  }
  function girar(c, g) {
    var x = rgb(c); if (!x) return c;
    var r = x[0] / 255, v = x[1] / 255, b = x[2] / 255, mx = Math.max(r, v, b), mn = Math.min(r, v, b), h = 0, s = 0, l = (mx + mn) / 2, d = mx - mn;
    if (d) { s = d / (1 - Math.abs(2 * l - 1)); h = mx === r ? ((v - b) / d) % 6 : mx === v ? (b - r) / d + 2 : (r - v) / d + 4; h *= 60; }
    h = ((h + g) % 360 + 360) % 360; s = Math.min(Math.max(s, .45), .8); l = Math.min(Math.max(l, .66), .76);
    var C = (1 - Math.abs(2 * l - 1)) * s, X = C * (1 - Math.abs((h / 60) % 2 - 1)), m0 = l - C / 2, q;
    q = h < 60 ? [C, X, 0] : h < 120 ? [X, C, 0] : h < 180 ? [0, C, X] : h < 240 ? [0, X, C] : h < 300 ? [X, 0, C] : [C, 0, X];
    return 'rgb(' + q.map(function (k) { return Math.round((k + m0) * 255); }).join(',') + ')';
  }
  function acento() { try { return getComputedStyle(D).getPropertyValue('--accent').trim() || '#4fd1ae'; } catch (e) { return '#4fd1ae'; } }
  var base = null;
  function acentoBase() {
    if (base) return base;
    var v = D.getAttribute('data-parcial'); if (v) D.removeAttribute('data-parcial');
    var a = acento(); if (v) D.setAttribute('data-parcial', v);
    if (OSCURAS[estado.piel]) base = a;
    return a;
  }
  function colores() { if (OSCURAS[estado.piel]) D.style.setProperty('--pt-p2', girar(acentoBase(), 38)); }

  /* ---------- pestañas de la libreta (solo se ven con «Cuaderno») ---------- */
  function pestanas() {
    var ac = acentoBase(), L = [], vistos = {}, nt = 0;
    var src = document.querySelectorAll('nav.toc a[href], nav.side a[href], #side a[href], .an-pn a[href]');
    function add(h, t, c) { if (vistos[h] || L.length > 13) return; vistos[h] = 1; L.push([h, t, c]); }
    add('index.html', 'Portada', ac);
    [].forEach.call(src, function (a) {
      var h = (a.getAttribute('href') || '').split('#')[0], t = a.textContent.replace(/\s+/g, ' ').trim();
      if (!h || /^https?:/.test(h) || h === 'index.html') return;
      var m = /^(?:T|Tema\s*)(\d+)(?:\s*[–—-]\s*T?(\d+))?\b/i.exec(t);
      if (m) { add(h, 'T' + m[1] + (m[2] ? '–' + m[2] : ''), girar(ac, nt * 20)); nt++; }
    });
    [].forEach.call(src, function (a) {
      var h = (a.getAttribute('href') || '').split('#')[0], t = a.textContent.trim();
      if (!h || /^https?:/.test(h)) return;
      if (/^ex[aá]menes/i.test(t) || /resueltos paso a paso/i.test(t)) add(h, 'Exámenes', '#f0b45a');
      else if (/^formulario/i.test(t)) add(h, 'Formulario', '#c9d6d2');
    });
    add('estilos.html', 'Estilos', '#e8d98a');
    var cod = {};
    L.forEach(function (x) { cod[x[1].replace(/–.*/, '')] = x[2]; });
    [].forEach.call(document.querySelectorAll('.an-card .ac'), function (c) {
      var k = c.textContent.trim(); if (cod[k]) c.parentNode.style.setProperty('--tcol', cod[k]);
    });
    if (document.querySelector('.cd-tabs') || L.length < 3) return;
    var aqui = (location.pathname.split('/').pop() || 'index.html');
    var n = document.createElement('nav');
    n.className = 'cd-tabs';
    n.setAttribute('aria-label', 'Pestañas de la libreta');
    L.forEach(function (x) {
      var a = document.createElement('a');
      a.href = x[0]; a.textContent = x[1]; a.style.setProperty('--c', x[2]);
      if (x[0] === aqui) { a.className = 'on'; a.setAttribute('aria-current', 'page'); }
      n.appendChild(a);
    });
    document.body.appendChild(n);
  }

  /* ---------- acceso al apartado «Estilos de la guía» ---------- */
  function enlaceEstilos() {
    var toc = document.querySelector('nav.toc, nav.side, #side');
    if (toc && !toc.querySelector('a[href="estilos.html"]')) {
      var a = document.createElement('a');
      a.href = 'estilos.html'; a.textContent = 'Estilos de la guía';
      var primero = toc.querySelector('.grp ~ .grp, h5 ~ h5');
      primero ? primero.parentNode.insertBefore(a, primero) : toc.appendChild(a);
    }
    var g = document.querySelector('.an-ic .an-cards');
    if (g && !document.querySelector('.an-ic a.an-card[href="estilos.html"]')) {
      var c = document.createElement('a');
      c.className = 'an-card'; c.href = 'estilos.html';
      c.style.setProperty('--k', 'var(--fg,#18232b)');
      c.innerHTML = '<span class="ac">EG</span><span class="al">Empezar</span><span class="at">Estilos de la guía</span><span class="ag">Abrir →</span>';
      var ref = g.querySelector('.an-card .ac'); var r0 = ref && getComputedStyle(ref.parentNode).getPropertyValue('--k');
      if (r0) c.style.setProperty('--k', r0.trim());
      g.appendChild(c);
    }
  }

  /* ---------- apoyo voluntario (Ko-fi) ---------- */
  var KOFI = 'https://ko-fi.com/jnse_01';
  function apoyo() {
    if (document.querySelector('.apoyo')) return;
    var p = document.createElement('p');
    p.className = 'apoyo';
    p.innerHTML = 'Estos apuntes son y seguirán siendo gratuitos. Si te han ayudado, puedes ' +
      '<a href="' + KOFI + '" target="_blank" rel="noopener">invitarme a un café ☕</a>.';
    var ini = document.querySelector('main p.inicio, p.inicio');
    var main = document.querySelector('main');
    if (ini && ini.parentNode) ini.parentNode.insertBefore(p, ini);
    else if (main) main.appendChild(p);
    else document.body.appendChild(p);
  }

  window.ApuntesPiel = {
    estilos: PIEL,
    actual: function () { return estado.piel; },
    poner: function (v) { if (PIEL[v]) { estado.piel = v; aplicar(); } }
  };

  function montar() {
    function todo() { [enlaceEstilos, etiquetar, colores, pestanas, apoyo].forEach(function (f) { try { f(); } catch (e) {} }); }
    todo();
    setTimeout(todo, 400);
    setTimeout(todo, 1500);
    caja = document.createElement('div');
    caja.className = 'pl-w';
    caja.appendChild(pan);
    caja.appendChild(btn);
    document.body.appendChild(caja);
    pintar();
    D.setAttribute('data-fondo', estado.fondo);
    barra();
    try {
      var mq = window.matchMedia('(prefers-color-scheme: dark)');
      mq.addEventListener ? mq.addEventListener('change', barra) : mq.addListener(barra);
    } catch (e) {}
    censar();
    colocar();
    setTimeout(function () { censar(); colocar(); }, 900);
    var t = null;
    function luego() { clearTimeout(t); t = setTimeout(colocar, 120); }
    window.addEventListener('resize', luego);
    window.addEventListener('scroll', luego, { passive: true });
  }
  document.readyState === 'loading'
    ? document.addEventListener('DOMContentLoaded', montar)
    : montar();
})();
