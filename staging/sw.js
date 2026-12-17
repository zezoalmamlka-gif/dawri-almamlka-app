/* دوري المملكة — app shell cache. Live data (Google Sheets, raw.githubusercontent) is never intercepted.
   v5: بيضيف fast-app.js لصفحة التطبيق وقت التحميل، عشان التطبيق يقرا النقط من الجسر على طول. */
const CACHE = 'dawri-almamlka-staging-v1';
const SHELL = ['./', './index.html', './app.css', './app.js', './manifest.webmanifest', './icon-192.png', './icon-512.png', './icon-maskable-512.png', './apple-touch-icon.png'];
const FAST = '<script src="fast-app.js?v=12"></script>';

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE)
      .then((cache) => cache.addAll(SHELL).catch(() => {}))
      .then(() => self.skipWaiting())
  );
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

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return; /* live standings/CSV stay online */

  if (req.mode === 'navigate') {
    event.respondWith(
      fetch(req)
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
