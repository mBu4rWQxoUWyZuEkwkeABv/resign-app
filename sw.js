// 登録したフォルダごとに保存先を分ける。台の印を含む住所やアプリ本体は保存しない。
const scope = self.registration.scope;
const cacheName = 'resign-entry-2-' + scope;
const page = new URL('index.html', scope).href;
const files = ['index.html', '../entry.js', 'manifest.webmanifest',
  'icon-180.png', 'icon-192.png', 'icon-512.png', 'maskable-512.png']
  .map(file => new URL(file, scope).href);

self.addEventListener('install', event => {
  event.waitUntil(caches.open(cacheName).then(cache => cache.addAll(files)));
});

self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  url.search = '';
  const key = url.href === scope ? page : url.href;
  if (!files.includes(key)) return;

  // 前回の入口を先に出し、次に開く時のために更新する。
  const cache = caches.open(cacheName);
  const update = fetch(key, { cache: 'no-cache' });
  event.waitUntil(update.then(async response => {
    if (response.ok && !response.redirected) await (await cache).put(key, response.clone());
  }).catch(() => {}));
  event.respondWith(cache.then(async store => (await store.match(key)) || update));
});
