const CACHE_NAME = "aldawly-tools-v68-analytics-exclude";
/* A cached page may stand in for a failed load for five minutes only. A stale page next to a new
   stylesheet is what turns a bad connection into a broken shop, so an old copy is never served. */
const PAGE_FRESH_MS = 5 * 60 * 1000;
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
      .then(cache => Promise.all(APP_SHELL.map(async url => {
        try {
          const response = await fetch(new Request(url, { cache: "reload" }));
          if (response && response.ok) await cache.put(url, await stamped(response));
        } catch (_) { /* one bad shell URL must not take the rest down */ }
      })))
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

/* Stamp every cached response with the moment it was stored, so a fallback can tell a fresh copy
   from a stale one instead of handing back whatever was cached weeks ago. */
async function stamped(response) {
  try {
    const headers = new Headers(response.headers);
    headers.set("x-sw-cached-at", String(Date.now()));
    const body = await response.blob();
    return new Response(body, { status: response.status, statusText: response.statusText, headers });
  } catch (_) {
    return response;
  }
}
function cacheStamped(request, response) {
  stamped(response)
    .then(copy => caches.open(CACHE_NAME).then(cache => cache.put(request, copy)))
    .catch(() => {});
}
function pageIsFresh(response) {
  const at = Number((response && response.headers.get("x-sw-cached-at")) || 0);
  return at > 0 && Date.now() - at <= PAGE_FRESH_MS;
}
/* No old page: a plain notice with a retry, built here so it never depends on any cache. */
function offlineNotice() {
  const html = '<!doctype html><html lang="ar" dir="rtl"><meta charset="utf-8">'
    + '<meta name="viewport" content="width=device-width,initial-scale=1">'
    + '<title>الصفحة مش متاحة دلوقتي</title>'
    + '<body style="margin:0;min-height:100vh;display:grid;place-items:center;background:#0b0f14;color:#e9eef4;font-family:Cairo,system-ui,Tahoma,Arial,sans-serif;text-align:center;padding:24px">'
    + '<div><h1 style="font-size:20px;margin:0 0 10px;font-weight:900">الصفحة مش متاحة دلوقتي</h1>'
    + '<p style="font-size:14px;line-height:1.8;margin:0 0 18px;color:#9fb0c2">النت فصل أو الصفحة مخدتش تحمّل. جرّب تاني.</p>'
    + '<button onclick="location.reload()" style="font:900 15px Cairo,Tahoma,Arial,sans-serif;color:#fff;background:#c8101e;border:0;border-radius:10px;padding:12px 26px">جرّب تاني</button>'
    + '<p style="margin:16px 0 0"><a href="/" style="color:#9fb0c2;font-size:13px">الرئيسية</a></p></div></body></html>';
  return new Response(html, { status: 503, headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-store" } });
}

self.addEventListener("fetch", event => {
  const request = event.request;
  const requestUrl = new URL(request.url);
  if (request.method !== "GET" || requestUrl.origin !== self.location.origin) return;
  // API responses are dynamic and must never enter the offline asset cache.
  if (requestUrl.pathname.startsWith("/api/")) return;
  // فيديو الرئيسية: الكاش بتاع المتصفح بيحفظه، ونقله للكاش الأوفلاين بياخد مساحة على الفونس بدون فايدة.
  if (requestUrl.pathname.startsWith("/video/")) return;
  // Admin pages are never cached: a stale admin.html keeps running old code after a
  // deploy, which is how a fixed activation button kept failing on the same phone.
  if (requestUrl.pathname === "/admin" || requestUrl.pathname === "/admin.html") return;
  // The push opt-in page must always be the live copy: a cached one would hide a fix.
  if (requestUrl.pathname === "/push-optin" || requestUrl.pathname === "/push-optin.html") return;
  // روابط الـQR القصيرة (/go/<id>) تحويل على السيرفر. الـSW مايمسكهاش: طلب التنقّل
  // بيرجع redirect:"manual" ورد التحويل بيبقى فاضي، فالصفحة كانت بتقفل بـERR_FAILED.
  if (requestUrl.pathname.startsWith("/go/")) return;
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
      try {
        const response = await fetch(networkRequest);
        /* A redirect must never reach the page: the browser hands a navigation response back
           as an empty opaqueredirect, and the customer sees «This site can't be reached».
           Follow it here, once, and hand back the real page. */
        if (response && response.status >= 300 && response.status < 400) {
          const location = response.headers.get("location");
          if (location) {
            try {
              const followed = await fetch(new Request(new URL(location, request.url).toString(), { cache: "no-store", redirect: "follow" }));
              if (followed && followed.status === 200) {
                cacheStamped(request, followed.clone());
                return followed;
              }
            } catch (_) { /* نكمّل ونرجّع اللي معانا */ }
          }
        }
        if (response && response.ok) cacheStamped(request, response.clone());
        return response;
      } catch (_) {
        /* The network failed. A cached page stands in only while it is fresh; anything older is a
           page whose markup may no longer match the current stylesheet, so it stays out. */
        const cached = await caches.match(request);
        if (cached && pageIsFresh(cached)) return cached;
        return offlineNotice();
      }
    })());
    return;
  }
  /* JS/CSS were once served immutable for a year, so phones kept running old code
     next to new pages. Revalidate them on every load; an unchanged file answers 304. */
  const subRequest = /\.(js|css)$/i.test(requestUrl.pathname)
    ? new Request(request, { cache: "no-cache" }) : networkRequest;
  event.respondWith(fetch(subRequest).then(response => {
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
