/* تخزين التطبيق على الجهاز — يشتغل أوفلاين، وبيجيب أي نسخة جديدة أول ما النت يبقى موجود */
const CACHE = 'sesco-ship-stmt-v14';
const FILES = ['./', './index.html', './manifest.json', './icon-192.png', './icon-512.png', './apple-touch-icon.png'];

self.addEventListener('install', e => {
  e.waitUntil(
    caches.open(CACHE)
      .then(c => c.addAll(FILES).catch(() => { }))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', e => {
  e.waitUntil((async () => {
    const keys = await caches.keys();
    const isUpdate = keys.some(k => k.indexOf('sesco-ship-stmt-') === 0 && k !== CACHE);
    await Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k)));
    await self.clients.claim();
    const cs = await self.clients.matchAll({ type: 'window' });
    cs.forEach(c => { try { c.postMessage({ type: 'sw-activated', cache: CACHE }); } catch (err) { } });
    /* لو كانت دي نسخة جديدة فوق نسخة قديمة: الصفحة المفتوحة ماسكة كود قديم، نعيد تحميلها مرة واحدة */
    if (isUpdate) {
      cs.forEach(c => { try { c.navigate(c.url); } catch (err) { } });
    }
  })());
});

self.addEventListener('message', e => {
  if (e.data === 'skip-waiting' || (e.data && e.data.type === 'skip-waiting')) self.skipWaiting();
});

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  /* طلبات السيرفر (API) مالهاش كاش خالص — لازم تروح للنت كل مرة */
  let sameOrigin = false;
  try { sameOrigin = new URL(req.url).origin === self.location.origin; } catch (err) { sameOrigin = false; }
  if (!sameOrigin || req.url.indexOf('/api/') > -1) return;
  const isDoc = req.mode === 'navigate' || ((req.headers.get('accept') || '').indexOf('text/html') !== -1);

  if (isDoc) {
    /* الصفحة نفسها: من النت الأول عشان أي تحديث يبان فورًا، والكاش بس لما النت يقطع */
    e.respondWith(
      fetch(req, { cache: 'no-store' })
        .then(res => {
          if (res && res.ok) {
            const copy = res.clone();
            caches.open(CACHE).then(c => c.put('./index.html', copy)).catch(() => { });
          }
          return res;
        })
        .catch(() => caches.match('./index.html').then(r => r || caches.match('./')))
    );
    return;
  }

  e.respondWith(
    caches.match(req).then(r => r || fetch(req).then(res => {
      const copy = res.clone();
      caches.open(CACHE).then(c => c.put(req, copy)).catch(() => { });
      return res;
    }).catch(() => undefined))
  );
});
