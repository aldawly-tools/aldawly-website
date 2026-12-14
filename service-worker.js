const CACHE_NAME = "aldawly-tools-v40-no-redirects";
const APP_SHELL = [
  "/",
  "/products",
  "/offline",
  "/assets/app-icon-192.png",
  "/assets/app-icon-512.png",
  "/assets/app-icon-maskable-512.png"
];
/* Each shell file is cached on its own: one bad URL must not take the whole offline copy down
   with it, which is exactly what addAll does. */
self.addEventListener("install", event => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then(cache => Promise.all(APP_SHELL.map(url =>
        fetch(new Request(url, { cache: "reload" }))
          .then(response => (response && response.ok ? cache.put(url, response) : null))
          .catch(() => null)
      )))
      .then(() => self.skipWaiting())
  );
});
self.addEventListener("message", event => {
  if (event.data && event.data.type === "skipWaiting") self.skipWaiting();
});
self.addEventListener("activate", event => {
  event.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(key => key !== CACHE_NAME).map(key => caches.delete(key)))).then(() => self.clients.claim()));
});
self.addEventListener("notificationclick", event => {
  event.notification.close();
  const target = new URL((event.notification.data && event.notification.data.url) || "/admin.html#inventoryPanel", self.location.origin).href;
  event.waitUntil(self.clients.matchAll({ type: "window", includeUncontrolled: true }).then(clientList => {
    for (const client of clientList) {
      if (client.url.startsWith(self.location.origin) && "focus" in client) {
        if ("navigate" in client) client.navigate(target);
        return client.focus();
      }
    }
    return self.clients.openWindow(target);
  }));
});
/* Shop closed? Ask the site itself, keep the answer for a few seconds only, and while it is
   closed never answer a page from the offline cache: the maintenance page has to come from the
   network. Nothing about the closed state is cached, so reopening restores normal caching. */
let storeStatusMemo = { closed: false, at: 0 };
async function storeIsClosedNow() {
  const now = Date.now();
  /* ثانيتين بس: الحالة بتتقرأ من الشبكة (من غير كاش، وباراميتر بيكسر أي كاش قديم)
     فمفيش موبايل بيتصرف على نسخة قديمة من حالة المتجر. */
  if (now - storeStatusMemo.at < 2500) return storeStatusMemo.closed;
  try {
    const response = await fetch(new Request("/api/store-status?t=" + now, { cache: "no-store" }));
    const payload = await response.json();
    storeStatusMemo = { closed: !!(payload && payload.closed), at: now };
  } catch (_) {
    storeStatusMemo = { closed: false, at: now };
  }
  return storeStatusMemo.closed;
}

self.addEventListener("fetch", event => {
  const request = event.request;
  const requestUrl = new URL(request.url);
  if (request.method !== "GET" || requestUrl.origin !== self.location.origin) return;
  // API responses are dynamic and must never enter the offline asset cache.
  if (requestUrl.pathname.startsWith("/api/")) return;
  // Admin pages are never cached: a stale admin.html keeps running old code after a
  // deploy, which is how a fixed activation button kept failing on the same phone.
  if (requestUrl.pathname === "/admin" || requestUrl.pathname === "/admin.html") return;
  // The push opt-in page must always be the live copy: a cached one would hide a fix.
  if (requestUrl.pathname === "/push-optin" || requestUrl.pathname === "/push-optin.html") return;
  // Respect the site's Cache-Control headers so versioned JS/CSS and images
  // can use the browser HTTP cache on repeat visits.
  /* redirect:"follow" مقصودة: نسخة طلب التنقّل بتاخد redirect:"manual" من المتصفح،
     والرد بيبقى opaqueredirect من غير أي محتوى، فالصفحة تطلع "مفيش استجابة". */
  const networkRequest = request.mode === "navigate" ? new Request(request, { cache: "no-store", redirect: "follow" }) : request;
  if (request.mode === "navigate") {
    event.respondWith((async () => {
      if (await storeIsClosedNow()) {
        /* المتجر مقفول: الصفحة بتتطلب من الشبكة (شاشة الصيانة) ومش بتتخزن ومش بتترجع من الكاش. */
        try { return await fetch(networkRequest); }
        catch (_) {
          return new Response("<!doctype html><meta charset=utf-8><title>المتجر تحت الصيانة</title><p style=\"font-family:system-ui;text-align:center;padding:40px\">المتجر تحت الصيانة دلوقتي. جرّب تحدّث الصفحة بعد شوية.</p>", {
            status: 503, headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-store" }
          });
        }
      }
      return fetch(networkRequest).then(async response => {
        /* A redirect must never reach the page: the browser hands a navigation response back
           as an empty opaqueredirect, and the customer sees «This site can't be reached».
           Follow it here, once, and hand back the real page. */
        if (response && response.status >= 300 && response.status < 400) {
          const location = response.headers.get("location");
          if (location) {
            try {
              const followed = await fetch(new Request(new URL(location, request.url).toString(), {cache:"no-store", redirect:"follow"}));
              if (followed && followed.status === 200) {
                const copy = followed.clone();
                caches.open(CACHE_NAME).then(cache => cache.put(request, copy)).catch(() => {});
                return followed;
              }
            } catch (_) { /* نكمّل ونرجّع اللي معانا */ }
          }
        }
        if (response && response.ok) {
          const copy = response.clone();
          caches.open(CACHE_NAME).then(cache => cache.put(request, copy)).catch(() => {});
        }
        return response;
      }).catch(async () => {
        const cached = await caches.match(request);
        if (cached) return cached;
        const offline = (await caches.match("/offline")) || (await caches.match("/offline.html"));
        if (offline) return offline;
        const home = await caches.match("/index.html");
        if (home) return home;
        return new Response("المحتوى غير متاح دون اتصال بالإنترنت.", {
          status: 503, headers: { "content-type": "text/plain; charset=utf-8", "cache-control": "no-store" }
        });
      });
    })());
    return;
  }
  event.respondWith(fetch(networkRequest).then(response => {
    if (response && response.ok) {
      const copy = response.clone();
      caches.open(CACHE_NAME).then(cache => cache.put(request, copy)).catch(() => {});
    }
    return response;
  }).catch(async () => {
    const cached = await caches.match(request);
    if (cached) return cached;
    // Only document navigations may fall back to the home page.
    // Returning index.html for a failed CSS/JS/image request causes MIME errors.
    /* A page the phone has never opened while online: show the shop's own offline page, not
       the browser's error. The home page it has already opened comes from the cache above. */
    if (request.mode === "navigate") {
      const offline = (await caches.match("/offline")) || (await caches.match("/offline.html"));
      if (offline) return offline;
      const home = await caches.match("/index.html");
      if (home) return home;
    }
    return new Response("المحتوى غير متاح دون اتصال بالإنترنت.", {
      status: 503,
      headers: { "content-type": "text/plain; charset=utf-8", "cache-control": "no-store" }
    });
  }));
});
