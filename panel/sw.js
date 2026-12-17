/* لوحة الدولي — خدمة الحفظ للأوفلاين.
   اللوحة نفسها بتقرا من المتجر على طول، فالكاش هنا غرضه إن التطبيق يفتح بسرعة ولو النت قطع
   يبان صفحة واضحة بتقول كده، مش صفحة خطأ من المتصفح. */
const CACHE = "aldawly-panel-v31";
const SHELL = ["/panel/offline", "/panel/offline.html", "/panel/icons/panel-192.png", "/panel/icons/panel-512.png", "/panel/icons/panel-maskable-512.png"];

/* One file at a time, so a single miss cannot empty the offline copy. */
self.addEventListener("install", event => {
  event.waitUntil(
    caches.open(CACHE)
      .then(cache => Promise.all(SHELL.map(url =>
        fetch(new Request(url, { cache: "reload" }))
          .then(response => (response && response.ok ? cache.put(url, response) : null))
          .catch(() => null)
      )))
      .then(() => self.skipWaiting())
  );
});
self.addEventListener("activate", event => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(key => key !== CACHE).map(key => caches.delete(key))))
      .then(() => self.clients.claim())
  );
});
self.addEventListener("message", event => {
  if (event.data && event.data.type === "skipWaiting") self.skipWaiting();
});

self.addEventListener("fetch", event => {
  const request = event.request;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  /* Anything that talks to the shop is live data: never from the cache. */
  if (url.pathname.startsWith("/api/")) return;

  if (request.mode === "navigate") {
    event.respondWith(
      fetch(new Request(request, { cache: "no-store" }))
        .then(response => response)
        .catch(async () => {
          const cached = await caches.match(request);
          if (cached) return cached;
          return (await caches.match("/panel/offline")) || (await caches.match("/panel/offline.html")) ||
            new Response("اللوحة محتاجة اتصال بالإنترنت.", { status: 503, headers: { "content-type": "text/plain; charset=utf-8" } });
        })
    );
    return;
  }

  /* Styles, scripts and icons: من الشبكة الأول وبعدين الكاش.
     الأول كان كاش الأول، وده معناه إن نسخة قديمة من app.js تفضل على الفون للأبد لأن
     اسم الملف ما بيتغيرش — وده اللي خلّى تعديلات اللوحة ماتوصلش له. الكاش بقى
     احتياطي للأوفلاين بس. */
  event.respondWith(
    fetch(request)
      .then(response => {
        if (response && response.ok) {
          const copy = response.clone();
          caches.open(CACHE).then(cache => cache.put(request, copy)).catch(() => {});
        }
        return response;
      })
      .catch(() => caches.match(request).then(cached => cached || new Response("", { status: 504 })))
  );
});
