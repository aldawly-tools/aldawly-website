import { initializeApp, getApps } from "https://www.gstatic.com/firebasejs/13.2.0/firebase-app.js";
import { doc, getDoc, getFirestore } from "https://www.gstatic.com/firebasejs/13.2.0/firebase-firestore.js";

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
    const db = getFirestore(app);
    const imageCache = new Map();
    let imageDbPromise = null;
    function openImageCache() {
      if (!("indexedDB" in window)) return Promise.resolve(null);
      if (!imageDbPromise) imageDbPromise = new Promise(function(resolve) {
        const request = indexedDB.open("dawly-product-images-v1", 1);
        request.onupgradeneeded = function() {
          const database = request.result;
          if (!database.objectStoreNames.contains("images")) database.createObjectStore("images", {keyPath:"id"});
        };
        request.onsuccess = function() { resolve(request.result); };
        request.onerror = function() { resolve(null); };
      });
      return imageDbPromise;
    }
    async function readSavedImage(key) {
      const database = await openImageCache();
      if (!database) return null;
      return new Promise(function(resolve) {
        try {
          const request = database.transaction("images", "readonly").objectStore("images").get(key);
          request.onsuccess = function() {
            const row = request.result;
            if (!row || Date.now() - Number(row.savedAt || 0) >= (row.missing ? 60 * 60 * 1000 : 7 * 24 * 60 * 60 * 1000)) {
              resolve(null);
              return;
            }
            resolve({url:String(row.url || ""), missing:!!row.missing});
          };
          request.onerror = function() { resolve(null); };
        } catch (_) { resolve(null); }
      });
    }
    async function saveImage(key, url, missing) {
      const database = await openImageCache();
      if (!database) return;
      try {
        database.transaction("images", "readwrite").objectStore("images").put({
          id:key, url:url || "", missing:!!missing, savedAt:Date.now()
        });
      } catch (_) {}
    }

    window.DAWLY_LOAD_PRODUCT_IMAGE = function (id) {
      const key = String(id);
      if (imageCache.has(key)) return imageCache.get(key);
      const pending = (async function() {
        const saved = await readSavedImage(key);
        if (saved) return saved.url;
        const snapshot = await getDoc(doc(db, "productImages", key));
        const url = snapshot.exists() ? String(snapshot.data().data || "") : "";
        // Cache successful images for seven days and missing/empty image records for one hour.
        // This prevents repeated Firestore reads for products without an uploaded image.
        saveImage(key, url, !url).catch(function() {});
        return url;
      })().catch(function(error) {
        imageCache.delete(key);
        throw error;
      });
      imageCache.set(key, pending);
      return pending;
    };
    const brandLogoMetaCache = new Map();
    window.DAWLY_LOAD_BRAND_LOGO_META = function(id) {
      const key = String(id);
      if (brandLogoMetaCache.has(key)) return brandLogoMetaCache.get(key);
      const pending = getDoc(doc(db, "productImages", key)).then(function(snapshot) {
        if (!snapshot.exists()) return null;
        const data = snapshot.data() || {};
        return {url:String(data.data || ""),scale:Math.max(16,Math.min(100,Number(data.scale) || 34))};
      }).catch(function(error) {
        brandLogoMetaCache.delete(key);
        throw error;
      });
      brandLogoMetaCache.set(key, pending);
      return pending;
    };
    // Notify product pages that the asynchronous image loader is now available.
    window.dispatchEvent(new Event("dawly-product-image-loader-ready"));

    // Reuse a recent catalog between page visits instead of opening a full
    // real-time listener (which rereads every product on every page load).
    const cached = readCatalogCache();
    if (cached && cached.products.length) publishProducts(cached.products);

    let catalogVersion = null;
    async function refreshCatalog() {
      try {
        const response = await fetch("/api/catalog", {
          cache:"no-store",
          headers:{"accept":"application/json"}
        });
        if (!response.ok) throw new Error("Catalog API returned " + response.status);
        const payload = await response.json();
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
    if (!cached || !cached.products.length || cacheAge > 5 * 60 * 1000) {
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
