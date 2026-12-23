/* دوري المملكة — app shell cache. Live data (Google Sheets, raw.githubusercontent) is never intercepted.
   v5: بيضيف fast-app.js لصفحة التطبيق وقت التحميل، عشان التطبيق يقرا النقط من الجسر على طول.
   v6: كاش v26 + ملفات الصفحة بقت network-first عشان تحديثات المحتوى توصل للتطبيق المركّب على طول. */
const CACHE = 'dawri-preview-v5';
const SHELL = ['./', './index.html', './app.css?v=5', './app.js?v=67', './app-menu.js?v=2', './stable-rank.js?v=2', './pull-refresh.js?v=2', './app-update.js?v=3', './app-version.json', './manifest.webmanifest', './icon-192.png', './icon-512.png', './icon-maskable-512.png', './apple-touch-icon.png'];
const FAST = '<script src="fast-app.js?v=17"></script>';

self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    try {
      const cache = await caches.open(CACHE);
      await cache.addAll(SHELL);
    } catch (err) {
      /* Do not activate a partial shell or remove the previous working cache. */
      await caches.delete(CACHE).catch(() => {});
      throw err;
    }
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

/* بنحط سكربت القراءة السريعة جوه الصفحة وقت التحميل. لو أي حاجة غلط، الصفحة بترجع زي ما هي. */
async function withFastScript(res) {
  try {
    const type = (res.headers.get('content-type') || '').toLowerCase();
    if (res.status !== 200 || type.indexOf('text/html') < 0) return res;
    let html = await res.clone().text();
    if (html.indexOf('fast-app.js') >= 0) return res;
    const bodyAt = html.indexOf('<body');
    if (bodyAt < 0) return res;
    const bodyEnd = html.indexOf('>', bodyAt);
    if (bodyEnd < 0) return res;
    html = html.slice(0, bodyEnd + 1) + FAST + html.slice(bodyEnd + 1);
    const headers = new Headers(res.headers);
    headers.delete('content-length');
    headers.delete('content-encoding');
    return new Response(html, { status: res.status, statusText: res.statusText, headers: headers });
  } catch (err) {
    return res;
  }
}

function isFreshAsset(url) {
  const p = url.pathname;
  if (p.endsWith('/')) return true;
  return /\.(?:html|js|css|webmanifest|json)$/.test(p);
}

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return; /* live standings/CSV stay online */

  if (url.pathname.endsWith('.apk')) {
    event.respondWith(fetch(req).catch(() => caches.match(req)));
    return;
  }

  if (req.mode === 'navigate') {
    event.respondWith(
      fetch(new Request(req, { cache: 'no-store' }))
        .then((res) => withFastScript(res))
        .then((out) => {
          const copy = out.clone();
          caches.open(CACHE).then((c) => c.put('./index.html', copy)).catch(() => {});
          return out;
        })
        .catch(() => caches.match('./index.html').then((hit) => hit || caches.match('./')))
    );
    return;
  }

  /* ملفات الصفحة (js/css/html/manifest): بنجيبها من الشبكة الأول عشان أي تحديث يوصل
     للتطبيق على طول، والكاش احتياطي لو النت قطع. الصور والخطوط تفضل من الكاش. */
  if (isFreshAsset(url)) {
    event.respondWith(
      fetch(new Request(req, { cache: 'no-store' }))
        .then((res) => {
          if (res && res.ok) {
            const copy = res.clone();
            caches.open(CACHE).then((c) => c.put(req, copy)).catch(() => {});
          }
          return res;
        })
        .catch(() => caches.match(req).then((hit) => hit || caches.match('./index.html')))
    );
    return;
  }

  event.respondWith(
    caches.match(req).then((hit) => {
      if (hit) return hit;
      return fetch(req).then((res) => {
        if (res && res.ok) {
          const copy = res.clone();
          caches.open(CACHE).then((c) => c.put(req, copy)).catch(() => {});
        }
        return res;
      });
    })
  );
});
