const CACHE = 'verbum-v26';
const ASSETS = [
  './', 'index.html', 'styles.css', 'features.css', 'notes.css', 'share.css', 'reader.css', 'premium.css', 'notebook.css', 'lumen.css', 'preach.css', 'outlines2.css', 'bible2.css', 'devos2.css', 'sound.css', 'friends.css', 'follow.css', 'splash.css', 'bible3.css', 'pen.css', 'entry.css', 'launch.css',
  'config.js', 'content.js', 'bible.js', 'study.js', 'devos.js', 'app.js', 'views.js', 'notebook.js', 'social.js', 'demo.js', 'auth.js', 'cloud.js', 'friends.js', 'follow.js', 'splash.js', 'books_info.js', 'bible3.js', 'pen.js', 'versimg.js', 'plans2.js', 'church.js', 'admin.js', 'onboard.js', 'devos2.js', 'sound.js', 'bible2.js', 'outlines2.js', 'preach.js', 'lumen.js', 'share.js', 'push.js', 'manifest.json',
  'icon-180.png', 'icon-192.png', 'icon-512.png',
  'art/amanhecer.jpg', 'art/cruz.jpg', 'art/estrelas.jpg', 'art/lago.jpg', 'art/trigo.jpg', 'art/oliveira.jpg', 'art/mar.jpg', 'art/caminho.jpg',
];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(ASSETS)));
  self.skipWaiting();
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

// Rede primeiro (para receber atualizações), cache quando estiver offline
self.addEventListener('fetch', e => {
  const req = e.request;
  const url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== self.location.origin) return;
  // As Bíblias baixadas ficam no IndexedDB do app: não duplica no cache
  if (url.pathname.includes('/bible/')) return;
  e.respondWith(
    fetch(req)
      .then(res => {
        if (res.ok) {
          const copy = res.clone();
          caches.open(CACHE).then(c => c.put(req, copy));
        }
        return res;
      })
      .catch(() => caches.match(req).then(hit => hit || caches.match('index.html')))
  );
});

// ---------- Notificações ----------
self.addEventListener('push', e => {
  let d = {};
  try { d = e.data ? e.data.json() : {}; } catch { d = { title: 'Verbum', body: e.data ? e.data.text() : '' }; }
  e.waitUntil(
    self.registration.showNotification(d.title || 'Verbum', {
      body: d.body || '',
      icon: 'icon-192.png',
      badge: 'icon-192.png',
      tag: d.tag || undefined,
      data: { url: d.url || './index.html#avisos' },
    })
  );
});

self.addEventListener('notificationclick', e => {
  e.notification.close();
  const target = new URL(e.notification.data?.url || './index.html', self.registration.scope).href;
  e.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(list => {
      for (const c of list) {
        if (c.url.startsWith(self.registration.scope) && 'focus' in c) {
          c.navigate(target).catch(() => {});
          return c.focus();
        }
      }
      return self.clients.openWindow(target);
    })
  );
});
