// Guarda as telas do app no celular para abrir rápido e com internet fraca.
const CACHE = 'famchat-v4';
const FILES = ['./', 'index.html', 'style.css?v=4', 'app.js?v=4', 'api.js?v=4', 'config.js?v=4', 'vendor/supabase.js', 'icon.svg', 'icon-192.png', 'manifest.webmanifest'];
self.addEventListener('install', e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES))); self.skipWaiting(); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k))))); self.clients.claim(); });
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return; // banco e fotos sempre direto da internet
  e.respondWith(fetch(e.request).then(r => { const c = r.clone(); caches.open(CACHE).then(x => x.put(e.request, c)); return r; }).catch(() => caches.match(e.request)));
});

self.addEventListener('push', e => {
  let d = {}; try { d = e.data.json(); } catch (x) { d = { title: 'FamChat', body: e.data ? e.data.text() : '' }; }
  e.waitUntil(self.registration.showNotification(d.title || 'FamChat', { body: d.body || '', tag: d.tag, renotify: true, requireInteraction: !!d.urgent, icon: 'icon-192.png', badge: 'icon-192.png', vibrate: d.urgent ? [400, 150, 400, 150, 800] : [200] }));
});
self.addEventListener('notificationclick', e => {
  e.notification.close();
  e.waitUntil(clients.matchAll({ type: 'window' }).then(l => l.length ? l[0].focus() : clients.openWindow('./')));
});
