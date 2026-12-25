/* دوري المملكة — service worker انتقالي.
   بيشيل الكاش القديم (v33) ويسجّل نفسه للخروج، عشان كل الأجهزة المركّبة
   تجيب الملفات الجديدة من الشبكة على طول من غير كاش قديم. */
self.addEventListener('install', function () {
  self.skipWaiting();
});

self.addEventListener('activate', function (event) {
  event.waitUntil((async function () {
    try {
      var keys = await caches.keys();
      await Promise.all(keys.map(function (k) { return caches.delete(k); }));
    } catch (e) { }
    try { await self.clients.claim(); } catch (e) { }
    try { await self.registration.unregister(); } catch (e) { }
  })());
});

/* من غير respondWith: كل الطلبات تروح الشبكة زي ما هي */
self.addEventListener('fetch', function () { });
