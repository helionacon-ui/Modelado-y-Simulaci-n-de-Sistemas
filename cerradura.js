/* ===== Cerradura de los Apuntes (helionacon-ui.github.io) =====
   Esta página es solo una puerta: el contenido real está cifrado (AES-256-GCM) en archivos
   .cif que nadie puede leer sin la llave. Al escribir la contraseña del periodo (la de
   JeraMath, que cambia cada 30 días) se desenvuelve la llave del contenido, se guarda en el
   navegador (IndexedDB, compartida por todo helionacon-ui.github.io) y el service worker
   (sw.js) descifra cada página al vuelo. Entrar una vez vale para todas las guías cifradas. */
(function () {
  "use strict";
  var BASE = new URL(".", document.currentScript.src).href;
  var GATE_URL = "/jeralab/gate.json";
  var DB = "helionacon-apuntes", ST = "llave";

  /* ---------- IndexedDB (la misma base la lee el service worker) ---------- */
  function abrir() {
    return new Promise(function (ok, mal) {
      var r = indexedDB.open(DB, 1);
      r.onupgradeneeded = function () { r.result.createObjectStore(ST); };
      r.onsuccess = function () { ok(r.result); };
      r.onerror = function () { mal(r.error); };
    });
  }
  function leer() {
    return abrir().then(function (db) {
      return new Promise(function (ok) {
        var q = db.transaction(ST).objectStore(ST).get("k");
        q.onsuccess = function () { ok(q.result || null); };
        q.onerror = function () { ok(null); };
      });
    }).catch(function () { return null; });
  }
  function guardar(v) {
    return abrir().then(function (db) {
      return new Promise(function (ok, mal) {
        var t = db.transaction(ST, "readwrite");
        t.objectStore(ST).put(v, "k");
        t.oncomplete = function () { ok(); };
        t.onerror = function () { mal(t.error); };
      });
    });
  }

  /* ---------- utilidades criptográficas ---------- */
  function hexA(h) { var a = new Uint8Array(h.length / 2); for (var i = 0; i < a.length; i++) a[i] = parseInt(h.substr(i * 2, 2), 16); return a; }
  function aHex(b) { return Array.prototype.map.call(new Uint8Array(b), function (x) { return ("0" + x.toString(16)).slice(-2); }).join(""); }
  function pbkdf2(pw, salHex, it) {
    return crypto.subtle.importKey("raw", new TextEncoder().encode(pw), "PBKDF2", false, ["deriveBits"])
      .then(function (k) { return crypto.subtle.deriveBits({ name: "PBKDF2", salt: hexA(salHex), iterations: it, hash: "SHA-256" }, k, 256); });
  }
  function sha256(bytes) { return crypto.subtle.digest("SHA-256", bytes); }
  function unir(a, b) { var r = new Uint8Array(a.length + b.length); r.set(a, 0); r.set(b, a.length); return r; }
  var TXT = new TextEncoder();

  /* ---------- pantalla ---------- */
  document.title = "Apuntes";
  var css =
    "html,body{margin:0;height:100%;background:#0c2340}" +
    "#cer{position:fixed;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:14px;" +
    "color:#cfe0f2;font-family:system-ui,-apple-system,sans-serif;text-align:center;padding:24px}" +
    "#cer .runa{font-size:3rem;font-weight:700;color:#2f6fb0;line-height:1}" +
    "#cer form{display:flex;flex-direction:column;gap:10px;width:min(320px,90vw)}" +
    "#cer input{font-size:1.1rem;padding:10px 12px;border-radius:8px;border:1px solid #2f6fb0;background:#0a1b31;color:#eaf2fb;text-align:center;letter-spacing:.15em}" +
    "#cer button{font-size:1rem;padding:10px 12px;border-radius:8px;border:none;background:#2f6fb0;color:#fff;cursor:pointer}" +
    "#cer button:disabled{opacity:.6}#cer .msg{min-height:1.2em;font-size:.85rem;color:#ff9a9a}" +
    "#cer .sub{font-size:.9rem;opacity:.8}";
  var st = document.createElement("style"); st.textContent = css; document.head.appendChild(st);
  var cer = document.createElement("div"); cer.id = "cer";
  cer.innerHTML =
    '<div class="runa">ᛃ</div><div style="font-size:1.1rem;letter-spacing:.08em">Apuntes</div>' +
    '<div class="sub" id="cer-sub">Abriendo…</div>' +
    '<form id="cer-f" hidden><input id="cer-i" type="password" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" placeholder="Contraseña">' +
    '<button id="cer-b" type="submit">Entrar</button></form><div class="msg" id="cer-m"></div>';
  document.body.appendChild(cer);
  var $ = function (id) { return document.getElementById(id); };
  function aviso(t) { $("cer-m").textContent = t; }

  /* ---------- arranque del descifrado ---------- */
  function arrancar() {
    if (!("serviceWorker" in navigator)) {
      $("cer-f").hidden = true;
      $("cer-sub").textContent = "Este navegador no permite abrir los apuntes cifrados (¿modo privado?). Prueba con una ventana normal.";
      return;
    }
    // Evita bucles: si en 20 s ya hemos recargado 3 veces, algo va mal.
    var n = 0, t0 = 0;
    try { var g = JSON.parse(sessionStorage.getItem("cer-recargas") || "[0,0]"); n = g[0]; t0 = g[1]; } catch (_) {}
    if (Date.now() - t0 > 20000) { n = 0; t0 = Date.now(); }
    if (n >= 3) {
      sessionStorage.removeItem("cer-recargas");
      $("cer-sub").textContent = "No se pudo abrir la página. Recarga dentro de un momento.";
      return;
    }
    $("cer-sub").textContent = "Descifrando…"; $("cer-f").hidden = true;
    // Service workers antiguos de subcarpetas (copias en claro) taparían a este: fuera.
    navigator.serviceWorker.getRegistrations()
      .then(function (rs) { return Promise.all(rs.filter(function (r) { return r.scope !== BASE && r.scope.indexOf(BASE) === 0; }).map(function (r) { return r.unregister(); })); })
      .catch(function () {})
      .then(function () { return navigator.serviceWorker.register(BASE + "sw.js", { scope: BASE }); })
      .then(function (reg) { try { if (reg && reg.update) reg.update(); } catch (_) {} return navigator.serviceWorker.ready; })
      .then(function () {
        var recargar = function () {
          try { sessionStorage.setItem("cer-recargas", JSON.stringify([n + 1, t0])); } catch (_) {}
          location.reload();
        };
        if (navigator.serviceWorker.controller) recargar();
        else {
          navigator.serviceWorker.addEventListener("controllerchange", recargar);
          setTimeout(recargar, 2500);
        }
      })
      .catch(function () { $("cer-sub").textContent = "No se pudo preparar el descifrado en este navegador."; });
  }

  function pedir(cfg) {
    $("cer-sub").textContent = "Introduce la contraseña para entrar";
    $("cer-f").hidden = false;
    setTimeout(function () { $("cer-i").focus(); }, 100);
    $("cer-f").addEventListener("submit", function (e) {
      e.preventDefault(); aviso("");
      var pw = $("cer-i").value.toLowerCase().replace(/[^a-z0-9]/g, "");
      if (!pw) return;
      if (!cfg || !cfg.llave) { aviso("No se pudo cargar la verificación. Reintenta."); return; }
      var b = $("cer-b"); b.disabled = true; b.textContent = "Comprobando…";
      pbkdf2(pw, cfg.salt, cfg.iterations).then(function (h) {
        var i = cfg.hashes.indexOf(aHex(h));
        if (i < 0) throw new Error("mal");
        return pbkdf2(pw, cfg.llave.salt, cfg.iterations).then(function (w) {
          return sha256(unir(TXT.encode("wrap"), new Uint8Array(w)));
        }).then(function (pad) {
          var env = hexA(cfg.llave.envueltas[i]), p = new Uint8Array(pad), k = new Uint8Array(32);
          for (var j = 0; j < 32; j++) k[j] = env[j] ^ p[j];
          return sha256(unir(k, TXT.encode("check"))).then(function (c) {
            if (aHex(c).slice(0, 16) !== cfg.llave.check) throw new Error("llave");
            return guardar({ k: aHex(k), period: cfg.period });
          });
        });
      }).then(function () {
        try { localStorage.setItem("helionacon_gate", String(cfg.period)); } catch (_) {} // JeraMath también
        arrancar();
      }).catch(function (err) {
        aviso(err && err.message === "mal" ? "Contraseña incorrecta." : "No se pudo abrir con esa contraseña.");
        $("cer-i").select();
      }).then(function () { b.disabled = false; b.textContent = "Entrar"; });
    });
  }

  Promise.all([
    fetch(GATE_URL, { cache: "no-store" }).then(function (r) { return r.ok ? r.json() : null; }).catch(function () { return null; }),
    leer()
  ]).then(function (r) {
    var cfg = r[0], s = r[1];
    // Llave guardada y vigente (o sin conexión para comprobarlo): directo al contenido.
    if (s && s.k && (!cfg || s.period === cfg.period)) arrancar();
    else if (cfg) pedir(cfg);
    else $("cer-sub").textContent = "Sin conexión: hace falta internet la primera vez.";
  });
})();
