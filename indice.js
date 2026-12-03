/* Opción de ocultar el índice lateral para que la página ocupe todo el ancho.
   La elección se guarda en el navegador (apuntes-indice = "oculto"). */
(function () {
  'use strict';
  var D = document.documentElement, K = 'apuntes-indice';
  function leer() { try { return localStorage.getItem(K); } catch (e) { return null; } }
  function guardar(v) { try { v ? localStorage.setItem(K, v) : localStorage.removeItem(K); } catch (e) {} }
  if (leer() === 'oculto') D.setAttribute('data-sin-indice', '');

  var css = ''
    + 'html[data-sin-indice] nav.toc,html[data-sin-indice] nav.side,html[data-sin-indice] #side{display:none!important}'
    + 'html[data-sin-indice] .wrap,html[data-sin-indice] .shell,html[data-sin-indice] .layout{grid-template-columns:minmax(0,1fr)!important;max-width:min(1560px,calc(100% - 240px))!important;margin-left:auto!important;margin-right:auto!important}'
    + 'html[data-sin-indice] .wrap>main,html[data-sin-indice] .shell>main{max-width:none!important}'
    + '.ix-oc{display:flex;align-items:center;gap:6px;width:100%;margin:0 0 10px;padding:8px 12px;border:1px solid var(--line);border-radius:10px;'
    + 'background:var(--surface);color:var(--muted);font:600 13px/1.2 var(--display,system-ui),sans-serif;cursor:pointer;text-align:left}'
    + '.ix-oc:hover{color:var(--fg);border-color:var(--accent)}'
    + '.ix-ve{display:none;position:fixed;z-index:40;top:170px;left:0;padding:10px 16px 10px 14px;border:0;border-radius:12px 0 0 12px;'
    + 'background:color-mix(in srgb,var(--accent) 65%,#fff);color:#0a1212;font:700 14px/1.2 var(--display,system-ui),sans-serif;letter-spacing:.02em;'
    + 'cursor:pointer;box-shadow:-4px 4px 0 rgba(0,0,0,.3);white-space:nowrap;transition:transform .15s}'
    + '.ix-ve:hover{transform:translateX(-4px)}'
    /* sin índice: el texto ocupa todo el ancho y crece un poco en pantallas grandes */
    + 'html[data-sin-indice] :is(.wrap,.shell,.layout)>main>:is(.page,.content,article,section,div){max-width:none!important}'
    + 'html[data-sin-indice] :is(main,.page) :is(p,li,dd,dt,blockquote,figcaption,.lede,h1,h2,h3,h4,h5,ul,ol,dl,table,.tw,.box,.min1,details,.inner,.sec,.zero,.deep,.idea,.nota,.onthispage,.obj,.run,figure,.grid2,.cards){max-width:none!important}'
    + 'html[data-sin-indice] :is(main,.page) :is(p,li,dd){text-align:left!important}'
    + '@media (min-width:1200px){html[data-sin-indice] :is(main,.page){font-size:clamp(1em,.72em + .42vw,1.2em)}}'
    + 'html[data-piel="cuaderno"][data-sin-indice] :is(.wrap,.shell,.layout){--cd-w:min(1600px,calc(100vw - 210px));max-width:var(--cd-w)!important;width:var(--cd-w)!important}'
    + 'html[data-piel="poster"][data-sin-indice] .onthispage{width:min(360px,28%)}'
    /* el marcapáginas se adapta a cada estilo */
    + 'html:not([data-piel]) .ix-ve{background:var(--surface);color:var(--fg);border:1px solid var(--line);border-right:0;border-left:6px solid var(--accent);box-shadow:var(--shadow)}'
    + 'html[data-piel="min"] .ix-ve{background:var(--surface);color:var(--fg);border-radius:999px 0 0 999px;box-shadow:var(--shadow);padding-left:18px}'
    + 'html[data-piel="min"] .ix-oc{border:0;border-radius:999px;box-shadow:var(--shadow)}'
    + 'html[data-piel="poster"] .ix-ve{border-radius:0;background:var(--accent);color:#0a1212;border:3px solid var(--fg);border-right:0;box-shadow:none;'
    + 'text-transform:uppercase;font-weight:800;letter-spacing:.06em}'
    + 'html[data-piel="poster"] .ix-oc{border-radius:0;border:3px solid var(--fg);text-transform:uppercase;letter-spacing:.06em;color:var(--fg)}'
    + 'html[data-piel="parciales"] .ix-ve{border-radius:16px 0 0 16px;background:var(--surface);color:var(--fg);border:1px solid var(--line);border-right:0;'
    + 'border-top:5px solid var(--accent);box-shadow:var(--shadow)}'
    + 'html[data-piel="parciales"] .ix-oc{border-radius:14px;border-top:4px solid var(--accent)}'
    + 'html[data-piel="cuaderno"] .ix-oc{border-radius:12px 0 0 12px;background:color-mix(in srgb,var(--accent) 65%,#fff);color:#0a1212;border:0;box-shadow:-3px 3px 0 rgba(0,0,0,.3)}'
    + 'html[data-sin-indice] .ix-ve{display:block}'
    + '@media (max-width:860px){.ix-oc,.ix-ve{display:none!important}}'
    + '@media print{.ix-oc,.ix-ve{display:none!important}}';
  var st = document.createElement('style'); st.id = 'indice-css'; st.textContent = css; document.head.appendChild(st);

  function poner(oculto) {
    oculto ? D.setAttribute('data-sin-indice', '') : D.removeAttribute('data-sin-indice');
    guardar(oculto ? 'oculto' : null);
    var v = document.querySelector('.ix-ve'); if (v && v._colocar) setTimeout(v._colocar, 30);
  }
  function montar() {
    var toc = document.querySelector('nav.toc, nav.side, #side');
    if (!toc || document.querySelector('.ix-oc')) return;
    var b = document.createElement('button');
    b.type = 'button'; b.className = 'ix-oc';
    b.setAttribute('aria-label', 'Ocultar el índice lateral y usar todo el ancho');
    b.textContent = '« Ocultar índice';
    b.addEventListener('click', function () { poner(true); });
    toc.insertBefore(b, toc.firstChild);
    var v = document.createElement('button');
    v.type = 'button'; v.className = 'ix-ve';
    v.setAttribute('aria-label', 'Mostrar el índice lateral');
    v.textContent = '☰ Índice';
    v.addEventListener('click', function () { poner(false); });
    document.body.appendChild(v);
    function colocar() {
      var hoja = document.querySelector('.wrap, .shell, .layout'); if (!hoja) return;
      var r = hoja.getBoundingClientRect(), w = v.offsetWidth || 110;
      v.style.left = Math.max(0, Math.round(r.left - w + 2)) + 'px';
    }
    v._colocar = colocar;
    window.addEventListener('resize', colocar);
    setTimeout(colocar, 50); setTimeout(colocar, 800);
  }
  document.readyState === 'loading' ? document.addEventListener('DOMContentLoaded', montar) : montar();
})();
