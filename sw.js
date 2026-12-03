// Ao mudar qualquer arquivo do app, aumente a versão para o iPhone baixar a atualização.
const VERSAO = 'goodcoin-v12';
const ARQUIVOS = ['./', 'index.html', 'style.css', 'app.js', 'db.js', 'manifest.webmanifest', 'icons/sprite.svg', 'icons/icon-180.png', 'icons/icon-512.png', 'icons/abertura/1170x2532.png', 'icons/abertura/1179x2556.png', 'icons/abertura/1206x2622.png', 'icons/abertura/1260x2736.png', 'icons/abertura/1284x2778.png', 'icons/abertura/1290x2796.png', 'icons/abertura/1320x2868.png'];

self.addEventListener('install', (e) => {
  // cache: 'reload' ignora o cache do navegador (o GitHub guarda arquivos por até 10 min):
  // assim a versão nova nunca mistura arquivos novos com antigos.
  e.waitUntil(caches.open(VERSAO).then((c) => c.addAll(ARQUIVOS.map((u) => new Request(u, { cache: 'reload' })))).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== VERSAO).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});

// Offline primeiro: responde do cache; só vai à rede se o arquivo não estiver lá.
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET') return;
  e.respondWith(caches.match(e.request, { ignoreSearch: true }).then((r) => r || fetch(e.request)));
});
