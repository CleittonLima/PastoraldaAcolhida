/* Service Worker: guarda a "casca" do app para abrir rápido e funcionar sem internet.
   Sempre que mudar algum arquivo, aumente a VERSAO para os celulares atualizarem. */
const VERSAO = "acolhida-v23";
const ARQUIVOS = [
  "./", "index.html", "manifest.json", "css/app.css",
  "vendor/supabase.js", "js/config.js", "js/ui.js", "js/api.js", "js/app.js", "js/guia.js", "js/gerador.js", "js/pdf.js", "js/brasao64.js", "vendor/html2canvas.min.js", "vendor/jspdf.umd.min.js",
  "icons/brasao.png", "icons/icon-192.png", "icons/icon-512.png", "icons/favicon.png"
];

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(VERSAO).then((c) => c.addAll(ARQUIVOS)).then(() => self.skipWaiting()));
});
self.addEventListener("activate", (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== VERSAO).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
// Arquivos do app: tenta a internet primeiro (pega versão nova) e cai no cache se estiver offline.
// Dados do Supabase nunca são guardados aqui.
self.addEventListener("fetch", (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== "GET" || url.origin !== location.origin) return;
  e.respondWith(
    fetch(e.request).then((r) => {
      const copia = r.clone();
      caches.open(VERSAO).then((c) => c.put(e.request, copia));
      return r;
    }).catch(() => caches.match(e.request).then((r) => r || caches.match("index.html")))
  );
});
