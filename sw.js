/* ATLAS Learn service worker — يخزّن واجهة التطبيق فقط. لا يخزّن YouTube ولا بيانات API ولا الوسائط
   (الوسائط المصرح بها تُنزَّل إلى IndexedDB عبر مدير التنزيل). */
const CACHE = 'atlas-shell-v4';
const BASE = ['./', './index.html', './manifest.webmanifest', './icons/icon-192.png', './icons/icon-512.png', './brand/sorano-mark.png', './brand/sorano-lockup.png'];

self.addEventListener('install', e => {
  e.waitUntil((async () => {
    const c = await caches.open(CACHE);
    let files = [];
    try { files = (await (await fetch('./precache.json', { cache: 'no-store' })).json()).files.map(f => './' + f); } catch { /* تطوير */ }
    await c.addAll([...BASE, ...files.filter(f => !f.includes('/demo/'))]);
    await self.skipWaiting();
  })());
});
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== self.location.origin) return;
  if (url.pathname.includes('/api/') || url.pathname.includes('/demo/')) return;
  if (e.request.mode === 'navigate') {
    e.respondWith(fetch(e.request).then(r => { const copy = r.clone(); caches.open(CACHE).then(c => c.put('./index.html', copy)); return r; }).catch(() => caches.match('./index.html', { ignoreVary: true })));
    return;
  }
  // الملفات ذات البصمة (hash) ثابتة: من الذاكرة أولاً
  e.respondWith(caches.match(e.request, { ignoreVary: true }).then(hit => hit || fetch(e.request).then(r => {
    if (r.ok && url.pathname.includes('/assets/')) { const copy = r.clone(); caches.open(CACHE).then(c => c.put(e.request, copy)); }
    return r;
  })));
});
