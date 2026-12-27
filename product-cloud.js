import { initializeApp, getApps } from "https://www.gstatic.com/firebasejs/13.2.0/firebase-app.js";

const config = window.DAWLY_FIREBASE_CONFIG || {};
const CACHE_KEY = "aldawly_catalog_cache_v1";

function publishProducts(products) {
  window.DAWLY_PRODUCTS = products;
  window.dispatchEvent(new CustomEvent("dawly-products-updated", {detail:products}));
  window.dispatchEvent(new CustomEvent("dawly-catalog-sync-status", {
    detail:{ok:true, count:products.length, updatedAt:Date.now(), cached:true}
  }));
}

function readCatalogCache() {
  try {
    const saved = JSON.parse(localStorage.getItem(CACHE_KEY) || "null");
    if (!saved || !Array.isArray(saved.products) || !Number.isFinite(Number(saved.savedAt))) return null;
    return saved;
  } catch (_) { return null; }
}

function writeCatalogCache(products, catalogVersion) {
  try {
    localStorage.setItem(CACHE_KEY, JSON.stringify({savedAt:Date.now(), catalogVersion:Number(catalogVersion)||0, products:products}));
  } catch (error) {
    console.warn("Catalog cache could not be saved:", error);
  }
}

if (!config.apiKey || !config.projectId) {
  window.dispatchEvent(new Event("dawly-catalog-ready"));
} else {
  try {
    const app = getApps().length ? getApps()[0] : initializeApp(config);
    const imageCache = new Map();
    // Product images are served by this site's own image route (/fb-product-image).
    // It returns the same JPEG as one small cacheable binary response, so the browser
    // and Cloudflare keep it, instead of a ~73 KB base64 document read from Firestore
    // for every card on every page view.
    // Product images and brand logos ship as static files under /assets/products/<id>.webp,
    // so a catalogue view costs no Pages Function invocation for them. The proxy call this
    // replaces was one invocation per image per view (about 193 per view) and that is what
    // exhausted the free daily allowance on 11 Dec. assets/products/index.json lists the ids
    // that really have a static file: it is read once per session and cached, so an image is
    // one URL with no probing and no wasted requests, and anything not listed (a newly
    // uploaded image) still goes through the proxy.
    const STATIC_IMAGE_BASE = "/assets/products/";
    const STATIC_IMAGE_INDEX = "/assets/products/index.json";
    let staticImageIds = null;
    let staticLogoScales = null;
    let staticImageIndexPromise = null;
    function loadStaticImageIndex() {
      if (staticImageIndexPromise) return staticImageIndexPromise;
      staticImageIndexPromise = fetch(STATIC_IMAGE_INDEX, {cache:"force-cache", headers:{"accept":"application/json"}})
        .then(function (response) { return response.ok ? response.json() : null; })
        .then(function (payload) {
          const list = payload && (Array.isArray(payload) ? payload : payload.images);
          staticImageIds = Array.isArray(list) ? new Set(list.map(String)) : null;
          /* Published for store.js and index.html, which build some image URLs themselves. */
          if (staticImageIds) { window.DAWLY_STATIC_IMAGES = staticImageIds; adoptStaticImages(); }
          const logos = payload && payload.logos;
          staticLogoScales = logos && typeof logos === "object" ? logos : null;
          return staticImageIds;
        })
        .catch(function (error) {
          console.warn("static image index unavailable, using the image proxy:", error);
          staticImageIds = null;
          return null;
        });
      return staticImageIndexPromise;
    }
    /* Any <img> that a page script already pointed at the proxy for an image we do have a
       static file for is repointed here. That covers the home page's own tiles and anything
       else that builds URLs itself, without touching those scripts' render order. */
    function adoptStaticImages() {
      if (!staticImageIds || typeof document === "undefined") return;
      const nodes = document.querySelectorAll('img[src*="/fb-product-image?id="]');
      for (let index = 0; index < nodes.length; index++) {
        const node = nodes[index];
        let imageId = "";
        try { imageId = new URL(node.src, location.href).searchParams.get("id") || ""; } catch (_) { imageId = ""; }
        if (imageId && staticImageIds.has(imageId)) {
          node.src = STATIC_IMAGE_BASE + encodeURIComponent(imageId) + ".webp";
        }
      }
    }
    /* Late renders: the home page's strips insert their tiles after the index has arrived, so
       an <img> can appear still pointing at the proxy. Watching for inserted nodes repoints
       them as they land, which covers every script that builds its own URLs. Setting src only
       touches an attribute, so it cannot retrigger this observer. */
    let adoptScheduled = false;
    function scheduleAdopt() {
      if (adoptScheduled) return;
      adoptScheduled = true;
      setTimeout(function () { adoptScheduled = false; adoptStaticImages(); }, 150);
    }
    function watchForLateImages() {
      if (typeof MutationObserver !== "function" || typeof document === "undefined" || !document.body) return;
      try {
        new MutationObserver(scheduleAdopt).observe(document.body, {childList: true, subtree: true});
      } catch (error) {
        console.warn("static image watcher unavailable:", error);
      }
    }
    window.DAWLY_LOAD_PRODUCT_IMAGE = function (id) {
      const key = String(id == null ? "" : id).trim();
      if (!key) return Promise.resolve("");
      const cached = imageCache.get(key);
      if (cached) return cached;
      const pending = loadStaticImageIndex().then(function (ids) {
        /* الكروت بتاخد المصغّر (320 بكسل، ~9 كيلو بدل 32) عشان الشبكة البطيئة تفتح
           بسرعة. صفحة المنتج بتحمّل الأصل من مسارها لوحدها. */
        /* في صور ليها ملف ثابت ومش مذكورة في الفهرس اللي اللوحة بتكتبه، فبنجرّب
           الملف الثابت الأول: الـ404 بتاعه ملف ساكن مش استدعاء Function، وهاندلر
           الخطأ في store.js بينقل الصورة للبروكسي لو الملف مش موجود. */
        if (!ids || ids.has(key)) return location.origin + "/assets/products/thumbs/" + encodeURIComponent(key) + ".webp";
        /* صورة اتضافت من الإدارة بعد آخر تصدير: مفيش مصغّر ولا ذكر في الفهرس،
           فالكارت ياخد الأصل على طول بدل مصغّر بيرجع 404. */
        return location.origin + "/assets/products/" + encodeURIComponent(key) + ".webp";
      });
      imageCache.set(key, pending);
      return pending;
    };
    // The old per-image IndexedDB cache stored base64 copies of every card image.
    // It is no longer used; drop it once so returning visitors get their storage back.
    try {
      if ("indexedDB" in window) indexedDB.deleteDatabase("dawly-product-images-v1");
    } catch (_) {}
    // Brand logos live in the site's own D1 store. One batched request per page
    // view replaces one Firestore document read per brand, which was the biggest
    // remaining per-visitor Firestore cost.
    const brandLogoMetaCache = new Map();
    let brandLogoBatch = null;
    function flushBrandLogoBatch() {
      const batch = brandLogoBatch;
      brandLogoBatch = null;
      if (!batch || !batch.size) return;
      const ids = Array.from(batch.keys());
      function settle(logos) {
        ids.forEach(function(id) {
          const resolve = batch.get(id);
          if (!resolve) return;
          const meta = logos && logos[id];
          if (meta && meta.url) resolve({url:String(meta.url), scale:Math.max(16, Math.min(100, Number(meta.scale) || 34))});
          else { brandLogoMetaCache.delete(id); resolve(null); }
        });
      }
      /* brand logos never change mid-visit: one request per hour per session */
      const logoKey = "dawly_brand_logos_v1";
      const logoIds = ids.slice().sort().join(",");
      let stored = null;
      try {
        const raw = sessionStorage.getItem(logoKey);
        if (raw) {
          const parsed = JSON.parse(raw);
          if (parsed && Date.now() - Number(parsed.at || 0) < 60 * 60 * 1000) stored = parsed;
        }
      } catch (e) {}
      const known = stored && stored.logos ? stored.logos : {};
      const missing = ids.filter(function(id) { return !known[id]; });
      if (!missing.length) { settle(known); return; }
      fetch("/api/brand-logos?ids=" + encodeURIComponent(missing.join(",")), {headers:{accept:"application/json"}})
        .then(function(response) { return response.ok ? response.json() : null; })
        .then(function(payload) {
          const logos = Object.assign({}, known, (payload && payload.logos) || {});
          try { sessionStorage.setItem(logoKey, JSON.stringify({at: Date.now(), ids: logoIds, logos: logos})); } catch (e) {}
          settle(logos);
        })
        .catch(function() { settle(known); });
    }
    window.DAWLY_LOAD_BRAND_LOGO_META = function(id) {
      const key = String(id == null ? "" : id).trim();
      if (!key) return Promise.resolve(null);
      const cached = brandLogoMetaCache.get(key);
      if (cached) return cached;
      /* A logo that has a static file needs no request at all: the manifest already carries
         its scale, so the batched /api/brand-logos call is only for a logo added since the
         last export. That batch was one Pages Function invocation per page view. */
      const pending = loadStaticImageIndex().then(function(ids) {
        if (ids && ids.has(key)) {
          const scale = staticLogoScales && staticLogoScales[key];
          return {url: location.origin + STATIC_IMAGE_BASE + encodeURIComponent(key) + ".webp",
                  scale: Math.max(16, Math.min(100, Number(scale) || 34))};
        }
        return new Promise(function(resolve) {
          if (!brandLogoBatch) {
            brandLogoBatch = new Map();
            setTimeout(flushBrandLogoBatch, 0);
          }
          brandLogoBatch.set(key, resolve);
        });
      });
      brandLogoMetaCache.set(key, pending);
      return pending;
    };
    // Notify product pages that the asynchronous image loader is now available.
    window.dispatchEvent(new Event("dawly-product-image-loader-ready"));
    /* Start the index immediately rather than on the first image: the home page and store.js
       build URLs of their own, and they can only use the static paths once it is here. */
    loadStaticImageIndex().then(function () { adoptStaticImages(); watchForLateImages(); });

    // Reuse a recent catalog between page visits instead of opening a full
    // real-time listener (which rereads every product on every page load).
    const cached = readCatalogCache();
    if (cached && cached.products.length) publishProducts(cached.products);

    let catalogVersion = null;
    async function refreshCatalog() {
      try {
        /* products.json is a static file committed with the site: reading it costs no Pages
           Function invocation and does not depend on the worker running at all. /api/catalog
           stays as the fallback for the case where the file is missing or unreadable. */
        let payload = null;
        /* /api/catalog first: it is the worker's copy of the catalogue, rewritten the moment
           the owner saves a price. products.json is the deployed file, up to a minute behind a
           save, so it is the fallback for when the API cannot be reached, not the first read. */
        try {
          const response = await fetch("/api/catalog", {
            cache:"no-store",
            headers:{"accept":"application/json"}
          });
          if (response.ok) {
            const parsed = await response.json();
            if (parsed && Array.isArray(parsed.products) && parsed.products.length) payload = parsed;
          }
        } catch (apiError) {
          console.warn("Catalog API unreadable, falling back to products.json:", apiError);
        }
        if (!payload) {
          const staticResponse = await fetch("/products.json", {
            cache:"no-store",
            headers:{"accept":"application/json"}
          });
          if (!staticResponse.ok) throw new Error("products.json returned " + staticResponse.status);
          const parsed = await staticResponse.json();
          const list = Array.isArray(parsed) ? parsed : (parsed && Array.isArray(parsed.products) ? parsed.products : null);
          if (!list || !list.length) throw new Error("products.json holds no products");
          payload = {products:list, version:0};
        }
        if (!payload || !Array.isArray(payload.products)) throw new Error("Catalog API returned invalid data");
        const products = payload.products.map(function (item) {
          return Object.assign({}, item, {_docId:item._docId || String(item.id)});
        }).sort(function (a, b) {
          const aNumber = Number(a.id), bNumber = Number(b.id);
          if (Number.isFinite(aNumber) && Number.isFinite(bNumber)) return aNumber - bNumber;
          return String(a.id).localeCompare(String(b.id), "en");
        });
        writeCatalogCache(products, Number(payload.version) || 0);
        publishProducts(products);
        window.dispatchEvent(new Event("dawly-catalog-ready"));
      } catch (error) {
        console.error("Catalog refresh failed:", error);
        window.dispatchEvent(new CustomEvent("dawly-catalog-sync-status", {
          detail:{ok:false, error:error && (error.code || error.message) || "unknown"}
        }));
        window.dispatchEvent(new Event("dawly-catalog-ready"));
      }
    }

    window.DAWLY_REFRESH_CATALOG = refreshCatalog;
    const cacheAge = cached ? Date.now() - Number(cached.savedAt || 0) : Infinity;
    if (cached && cached.products.length) {
      publishProducts(cached.products);
      window.dispatchEvent(new Event("dawly-catalog-ready"));
    }
    // Refresh a local copy at most once every five minutes. Cloudflare serves the
    // shared catalog cache, so customer browsers no longer read every product
    // document directly from Firestore.
    if (true) { /* always revalidate: products.json is max-age=0, must-revalidate with an ETag,
                      so this costs a 304 and the listing never keeps an old price */
      refreshCatalog();
    }

    // Same-browser admin tabs can still publish their cache immediately.
    window.addEventListener("storage", function (event) {
      if (event.key !== CACHE_KEY || !event.newValue) return;
      try {
        const updated = JSON.parse(event.newValue);
        if (Array.isArray(updated.products)) publishProducts(updated.products);
      } catch (_) {}
    });
  } catch (error) {
    console.warn("تعذر تهيئة كتالوج المنتجات. سيتم عرض النسخة المنشورة.", error);
    window.dispatchEvent(new Event("dawly-catalog-ready"));
  }
}
