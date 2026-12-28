// MYS Estampa — service worker: deixa a loja instalável como app e abre
// mais rápido. Mesmo padrão do TT Training.
// Estratégia: a loja em si (HTML/JS/CSS) SEMPRE vem da rede quando há
// internet, para ninguém ficar preso numa versão velha (preço, catálogo);
// só imagens e ícones usam cache. API sempre vai à rede, sem cache.
const CACHE = 'mys-estampa-v34';
const ASSETS = [
  '/',
  '/index.html',
  '/styles.css',
  '/app.js',
  '/estudio.js',
  '/logo-mys-simbolo.png?v=3',
  '/logo-mys-estampa.png?v=3',
  '/favicon.png?v=3',
  '/icon-192.png?v=3',
  '/icon-512.png?v=3',
  '/icon-512-maskable.png?v=3',
  '/manifest.webmanifest',
  '/og-compartilhar.png?v=3',
  '/img/mockup-careca-frente.jpg',
  '/img/mockup-careca-frente-mascara.png',
  '/img/mockup-careca-costas.jpg',
  '/img/mockup-careca-costas-mascara.png',
  '/img/mockup-polo-frente.jpg',
  '/img/mockup-polo-frente-mascara.png',
  '/img/mockup-polo-costas.jpg',
  '/img/mockup-polo-costas-mascara.png',
  '/img/mockup-regata-frente.jpg',
  '/img/mockup-regata-frente-mascara.png',
  '/img/mockup-regata-costas.jpg',
  '/img/mockup-regata-costas-mascara.png',
  '/img/mockup-manga-longa-frente.jpg',
  '/img/mockup-manga-longa-frente-mascara.png',
  '/img/mockup-manga-longa-costas.jpg',
  '/img/mockup-manga-longa-costas-mascara.png',
  '/img/mockup-gola-v-frente.jpg',
  '/img/mockup-gola-v-frente-mascara.png',
  '/img/mockup-gola-v-costas.jpg',
  '/img/mockup-gola-v-costas-mascara.png',
  '/img/mockup-oversized-frente.jpg',
  '/img/mockup-oversized-frente-mascara.png',
  '/img/mockup-oversized-costas.jpg',
  '/img/mockup-oversized-costas-mascara.png',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE).then((cache) => cache.addAll(ASSETS)).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))
    ).then(() => self.clients.claim())
  );
});

function isAppShell(url) {
  return url.pathname === '/' ||
    url.pathname === '/index.html' ||
    url.pathname.endsWith('.js') ||
    url.pathname.endsWith('.css') ||
    url.pathname.endsWith('.webmanifest');
}

self.addEventListener('fetch', (event) => {
  const url = new URL(event.request.url);
  if (event.request.method !== 'GET') return;
  // API: sempre rede (config/pedido frescos), sem cache.
  if (url.pathname.startsWith('/api/')) return;
  if (url.origin !== self.location.origin) return;
  event.respondWith(
    isAppShell(url)
      ? fetch(event.request).then((resp) => {
          if (resp && resp.status === 200) {
            const copy = resp.clone();
            caches.open(CACHE).then((cache) => cache.put(event.request, copy));
          }
          return resp;
        }).catch(() => caches.match(event.request))
      : caches.match(event.request).then((cached) => {
          const network = fetch(event.request).then((resp) => {
            if (resp && resp.status === 200) {
              const copy = resp.clone();
              caches.open(CACHE).then((cache) => cache.put(event.request, copy));
            }
            return resp;
          }).catch(() => cached);
          return cached || network;
        })
  );
});
