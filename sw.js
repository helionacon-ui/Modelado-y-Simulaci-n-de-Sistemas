/* ===== Service worker de los Apuntes cifrados =====
   Cada archivo de la guía está publicado solo como «archivo.cif» (12 bytes de IV + AES-256-GCM).
   Con la llave guardada por cerradura.js (IndexedDB «helionacon-apuntes»), este worker pide el
   .cif, lo descifra y lo entrega con su tipo correcto, así que las páginas funcionan igual que
   antes. Sin llave, o si la contraseña ha rotado, se sirve la página-puerta.
   Guarda copia de los .cif (cifrados) para poder leer sin conexión. */
"use strict";
const VERSION = "fa6b253f0405";
const CACHE = "apuntes-cif-" + VERSION;
const BASE = self.registration.scope;
const BASE_PATH = new URL(BASE).pathname;
const GATE_URL = "/jeralab/gate.json";
const PLANO = new Set(["sw.js", "cerradura.js", "manifest.webmanifest", "icon-192.png", "icon-512.png", "icon-maskable-512.png", "apple-touch-icon.png", "favicon.ico", "favicon.png", "favicon.svg", ".nojekyll", "CNAME", "robots.txt"]);          // por nombre de archivo, en cualquier carpeta
const DB = "helionacon-apuntes", ST = "llave";
const TIPOS = {
  html: "text/html; charset=utf-8", js: "text/javascript; charset=utf-8", mjs: "text/javascript; charset=utf-8",
  css: "text/css; charset=utf-8", json: "application/json; charset=utf-8", txt: "text/plain; charset=utf-8",
  md: "text/plain; charset=utf-8", svg: "image/svg+xml", webp: "image/webp", png: "image/png",
  jpg: "image/jpeg", jpeg: "image/jpeg", gif: "image/gif", ico: "image/x-icon", pdf: "application/pdf",
  woff: "font/woff", woff2: "font/woff2", ttf: "font/ttf", mp4: "video/mp4", webm: "video/webm",
  mp3: "audio/mpeg", webmanifest: "application/manifest+json", m: "text/plain; charset=utf-8"
};

function abrir() {
  return new Promise((ok, mal) => {
    const r = indexedDB.open(DB, 1);
    r.onupgradeneeded = () => r.result.createObjectStore(ST);
    r.onsuccess = () => ok(r.result);
    r.onerror = () => mal(r.error);
  });
}
async function leerLlave() {
  try {
    const db = await abrir();
    return await new Promise((ok) => {
      const q = db.transaction(ST).objectStore(ST).get("k");
      q.onsuccess = () => ok(q.result || null);
      q.onerror = () => ok(null);
    });
  } catch (_) { return null; }
}
async function borrarLlave() {
  llave = null;
  try {
    const db = await abrir();
    await new Promise((ok) => { const t = db.transaction(ST, "readwrite"); t.objectStore(ST).delete("k"); t.oncomplete = ok; t.onerror = ok; });
  } catch (_) {}
}
function hexA(h) { const a = new Uint8Array(h.length / 2); for (let i = 0; i < a.length; i++) a[i] = parseInt(h.substr(i * 2, 2), 16); return a; }

let llave = null;          // { hex, key: CryptoKey, period }
async function cargarLlave() {
  const s = await leerLlave();
  if (!s || !s.k) { llave = null; return null; }
  if (llave && llave.hex === s.k) return llave;   // la otra pestaña pudo cambiarla
  llave = { hex: s.k, period: s.period, key: await crypto.subtle.importKey("raw", hexA(s.k), "AES-GCM", false, ["decrypt"]) };
  return llave;
}

let gate = { t: 0, period: null };
async function periodoActual() {
  if (Date.now() - gate.t < 10 * 60 * 1000) return gate.period;
  try {
    const r = await fetch(GATE_URL, { cache: "no-store" });
    if (r.ok) gate = { t: Date.now(), period: (await r.json()).period };
  } catch (_) { /* sin conexión: se conserva la llave */ }
  return gate.period;
}

self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (e) => {
  e.waitUntil(caches.keys()
    .then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k))))   // incluidas las cachés antiguas sin cifrar
    .then(() => self.clients.claim()));
});
self.addEventListener("message", (e) => { if (e.data === "saltar") self.skipWaiting(); });

async function pedirCif(url) {
  const c = await caches.open(CACHE);
  try {
    const r = await fetch(url, { cache: "no-cache" });
    if (r.ok) { c.put(url, r.clone()); return r; }
    if (r.status === 404) return null;
  } catch (_) {}
  return (await c.match(url)) || null;
}

async function servir(req, rel, esPagina) {
  const L = await cargarLlave();
  if (!L) return fetch(req);                                     // sin llave: página-puerta
  if (esPagina) {
    const p = await periodoActual();
    if (p !== null && p !== L.period) { await borrarLlave(); return fetch(req); }   // contraseña rotada
  }
  const r = await pedirCif(BASE + rel + ".cif");
  if (!r) return fetch(req);                                     // no está cifrado: tal cual
  const buf = await r.arrayBuffer();
  let claro;
  try {
    claro = await abrirCif(buf, L.key);
  } catch (_) {
    await borrarLlave();                                         // llave antigua: volver a pedir contraseña
    return fetch(req);
  }
  const ext = (rel.split(".").pop() || "").toLowerCase();
  return new Response(claro, { status: 200, headers: { "Content-Type": TIPOS[ext] || "application/octet-stream", "Cache-Control": "no-store" } });
}

// Descifra y, si venía comprimido (cabecera gzip 1f 8b), lo descomprime.
async function abrirCif(buf, key) {
  const claro = await crypto.subtle.decrypt({ name: "AES-GCM", iv: buf.slice(0, 12) }, key, buf.slice(12));
  const b = new Uint8Array(claro, 0, 2);
  if (b[0] === 0x1f && b[1] === 0x8b) {
    return await new Response(new Blob([claro]).stream().pipeThrough(new DecompressionStream("gzip"))).arrayBuffer();
  }
  return claro;
}

// Recursos de otra guía cifrada (p. ej. la barra común carga algo de otra asignatura):
// se piden tal cual y, si no existen en claro, se prueba su «.cif».
async function servirAjeno(req, url) {
  const r = await fetch(req);
  if (r.status !== 404) return r;
  const L = await cargarLlave();
  if (!L) return r;
  const c = await fetch(url.origin + url.pathname + ".cif", { cache: "no-cache" }).catch(() => null);
  if (!c || !c.ok) return r;
  const buf = await c.arrayBuffer();
  try {
    const claro = await abrirCif(buf, L.key);
    const ext = (url.pathname.split(".").pop() || "").toLowerCase();
    return new Response(claro, { status: 200, headers: { "Content-Type": TIPOS[ext] || "application/octet-stream" } });
  } catch (_) { return r; }
}

self.addEventListener("fetch", (e) => {
  const req = e.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin || url.pathname.endsWith(".cif") || url.pathname.startsWith("/jeralab/")) return;
  const nombre = url.pathname.split("/").pop();
  if (PLANO.has(nombre)) return;
  if (!url.pathname.startsWith(BASE_PATH)) {
    if (req.mode !== "navigate") e.respondWith(servirAjeno(req, url).catch(() => fetch(req)));
    return;
  }
  let rel = decodeURIComponent(url.pathname.slice(BASE_PATH.length));
  if (rel === "" || rel.endsWith("/")) rel += "index.html";
  const esPagina = req.mode === "navigate" || rel.endsWith(".html");
  e.respondWith(servir(req, rel, esPagina).catch(() => fetch(req)));
});
