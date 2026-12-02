// Hábitos em Família — service worker: abre na hora (cache) e atualiza em segundo plano.
const VERSAO = 'habitos-v1';
const SHELL = ['./', './index.html', './manifest.webmanifest', './icon-192.png', './icon-512.png', './apple-touch-icon.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(VERSAO).then(c => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(ks => Promise.all(ks.filter(k => k !== VERSAO).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.hostname.endsWith('script.google.com') || url.hostname.endsWith('googleusercontent.com')) return; // dados: sempre pela rede

  // fontes do Google: cache primeiro
  if (url.hostname === 'fonts.googleapis.com' || url.hostname === 'fonts.gstatic.com') {
    e.respondWith(caches.open(VERSAO).then(c => c.match(req).then(hit => hit || fetch(req).then(res => { c.put(req, res.clone()); return res; }))));
    return;
  }
  if (url.origin !== self.location.origin) return;

  // arquivos do app: responde do cache e atualiza por trás (stale-while-revalidate)
  const chave = req.mode === 'navigate' ? './index.html' : req;
  e.respondWith(caches.open(VERSAO).then(async c => {
    const hit = await c.match(chave, { ignoreSearch: true });
    const rede = fetch(req).then(res => {
      if (res && res.ok) c.put(chave, res.clone());
      return res;
    }).catch(() => hit);
    return hit || rede;
  }));
});
