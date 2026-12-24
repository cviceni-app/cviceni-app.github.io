// Service worker – offline cache. Při každé nové verzi appky zvýšit CACHE.
const PREFIX = 'cviceni-';
const CACHE = PREFIX + 'v1-0-0';
const FILES = ['./', './index.html', './manifest.webmanifest', './icon-192.png', './icon-512.png', './icon-180.png'];
const NET_TIMEOUT_MS = 3000;   // slabý signál v posilovně: po 3 s otevřít uloženou verzi

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k.startsWith(PREFIX) && k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

// HTML: síť s limitem 3 s (nová verze se projeví hned, když je signál), jinak uložená verze.
// Síťová odpověď se uloží do cache i po vypršení limitu, takže příští start má novou verzi. Ostatní soubory: cache-first.
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  if (req.mode === 'navigate') {
    const net = fetch(req).then(res => {
      if (res && res.ok) { const copy = res.clone(); caches.open(CACHE).then(c => c.put('./index.html', copy)); }
      return res;
    });
    e.waitUntil(net.catch(() => {}));
    e.respondWith(new Promise(resolve => {
      let done = false;
      const fromCache = () => fromOwn('./index.html').then(hit => { if (hit && !done) { done = true; resolve(hit); } return hit; });
      const timer = setTimeout(fromCache, NET_TIMEOUT_MS);
      net.then(res => { clearTimeout(timer); if (!done) { done = true; resolve(res); } })
         .catch(() => { clearTimeout(timer); fromCache().then(hit => { if (!done) { done = true; resolve(hit || Response.error()); } }); });
    }));
  } else {
    e.respondWith(fromOwn(req).then(hit => hit || fetch(req)));
  }
});

// Číst jen z vlastní cache (na stejné adrese může běžet i jiná appka)
function fromOwn(req){ return caches.open(CACHE).then(c => c.match(req)); }
