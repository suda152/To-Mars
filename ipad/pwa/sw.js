const base = self.registration.scope;
const prefix = 'tomars-pwa:' + base + ':';
const cacheName = prefix + '__REVISION__';
const files = __FILES__.map(file => new URL(file === 'index.html' ? './' : file, base).href);
const home = new URL('index.html', base).href;

self.addEventListener('install', event => {
  // The old worker keeps serving open practice sessions until all tabs close.
  event.waitUntil(caches.open(cacheName).then(cache =>
    cache.addAll(files.map(url => new Request(url, {cache:'reload', redirect:'error'})))));
});
self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    for (const key of await caches.keys()) {
      if (key.startsWith(prefix) && key !== cacheName) await caches.delete(key);
    }
    await self.clients.claim();
  })());
});
self.addEventListener('fetch', event => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  url.search = url.hash = '';
  const key = url.href === home ? base : url.href;
  if (!files.includes(key)) return;
  event.respondWith((async () => {
    const cache = await caches.open(cacheName);
    const cached = await cache.match(key);
    if (cached) return cached;
    const response = await fetch(key,{redirect:'error'});
    if (response.ok) await cache.put(key,response.clone()).catch(()=>{});
    return response;
  })());
});

const release = __RELEASE__;
self.addEventListener('message', event => {
  const port = event.ports[0];
  if (!port) return;
  if (event.data === 'info') port.postMessage(release);
  if (event.data !== 'apply') return;
  event.waitUntil((async()=>{
    const tabs = (await self.clients.matchAll({type:'window',includeUncontrolled:true}))
      .filter(tab=>tab.url.startsWith(base));
    if (tabs.length !== 1 || tabs[0].id !== event.source.id) {
      port.postMessage('请先保存并关闭其他 To Mars 窗口。');
      return;
    }
    if (!await (await caches.open(cacheName)).match(base)) {
      port.postMessage('新版缓存不完整，请联网重试。');
      return;
    }
    port.postMessage('ok');
    await self.skipWaiting();
  })());
});
