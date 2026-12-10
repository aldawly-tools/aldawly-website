const PROJECT_ID = "wurth-29a1b";
const SITE = "https://aldawly-website.pages.dev";
// This is the public Firebase Web API key already used by the storefront.
// It is not a secret; the Firestore Security Rules remain responsible for access.
const FIREBASE_WEB_API_KEY = "AIzaSyBRkIA7yD9kYm9BKCdMDExvKtVDjsCMVY8";

function safeErrorMessage(error) {
  return String(error && error.message ? error.message : error || "Unknown error")
    .replace(/([?&]key=)[^&\s]+/gi, "$1[REDACTED]")
    .slice(0, 300);
}

function value(field) {
  if (!field || typeof field !== "object") return field;
  if ("stringValue" in field) return field.stringValue;
  if ("integerValue" in field) return Number(field.integerValue);
  if ("doubleValue" in field) return Number(field.doubleValue);
  if ("booleanValue" in field) return field.booleanValue;
  if ("timestampValue" in field) return field.timestampValue;
  if ("nullValue" in field) return null;
  if ("arrayValue" in field) return (field.arrayValue.values || []).map(value);
  if ("mapValue" in field) return objectValue(field.mapValue.fields || {});
  return null;
}
function objectValue(fields) {
  const result = {};
  for (const [key, item] of Object.entries(fields || {})) result[key] = value(item);
  return result;
}
function esc(input) {
  return String(input == null ? "" : input).replace(/[&<>"']/g, c => ({
    "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;", "'":"&#39;"
  }[c]));
}
function parsePrice(input) {
  if (typeof input === "number") return Number.isFinite(input) && input > 0 ? input : null;
  let s = String(input ?? "").trim();
  if (!s || /استفسار|حسب الطلب/i.test(s)) return null;
  s = s.replace(/[٠-٩]/g, d => String("٠١٢٣٤٥٦٧٨٩".indexOf(d)))
    .replace(/[۰-۹]/g, d => String("۰۱۲۳۴۵۶۷۸۹".indexOf(d)))
    .replace(/(?:جنيه(?:\s*مصري)?|ج\.?م\.?|ج\.?|EGP|LE)/gi, "")
    .replace(/[\s,،٬]/g, "");
  if (!/^\d+(?:\.\d+)?$/.test(s)) return null;
  const n = Number(s);
  return Number.isFinite(n) && n > 0 ? n : null;
}
function money(n) {
  return "EGP " + new Intl.NumberFormat("en-US", {maximumFractionDigits:2}).format(n);
}
function pricing(p, now) {
  const base = parsePrice(p.price);
  const start = p.bulkDiscountStartsAt ? Date.parse(p.bulkDiscountStartsAt) : NaN;
  const end = p.bulkDiscountEndsAt ? Date.parse(p.bulkDiscountEndsAt) : NaN;
  const hasBulk = !!(p.bulkDiscountStartsAt && p.bulkDiscountEndsAt);
  const bulkInactive = hasBulk && (!Number.isFinite(start) || now < start || !Number.isFinite(end) || now >= end);
  const timer = p.offerTimerEnabled === true;
  const offerEnd = timer ? Date.parse(p.offerEndsAt || "") : NaN;
  const offerInactive = timer && (!Number.isFinite(offerEnd) || offerEnd <= now);
  const percent = (bulkInactive || offerInactive) ? 0 : Math.max(0, Math.min(90, Number(p.discountPercent) || 0));
  const activeBulk = hasBulk && !bulkInactive;
  const endsAt = activeBulk ? end : (Number.isFinite(offerEnd) && !offerInactive ? offerEnd : NaN);
  return {base, percent, current:base === null ? null : (percent ? Math.round(base * (1-percent/100) * 100)/100 : base), endsAt:Number.isFinite(endsAt) ? endsAt : 0};
}
function dateLabel(ms) {
  return new Intl.DateTimeFormat("ar-EG", {dateStyle:"medium", timeStyle:"short", timeZone:"Africa/Cairo"}).format(new Date(ms));
}
async function ensureD1Catalog(env) {
  if (!env || !env.DB) return false;
  await env.DB.exec("CREATE TABLE IF NOT EXISTS catalog_products (product_id TEXT NOT NULL, generation TEXT NOT NULL, data_json TEXT NOT NULL, PRIMARY KEY (product_id, generation)); CREATE INDEX IF NOT EXISTS idx_catalog_products_generation ON catalog_products(generation); CREATE TABLE IF NOT EXISTS catalog_sync_state (id TEXT PRIMARY KEY, generation TEXT NOT NULL, synced_at INTEGER NOT NULL, product_count INTEGER NOT NULL);");
  return true;
}
async function readD1Catalog(env) {
  if (!await ensureD1Catalog(env)) return null;
  const state = await env.DB.prepare("SELECT generation, synced_at, product_count FROM catalog_sync_state WHERE id = 'main'").first();
  if (!state) return null;
  const rows = await env.DB.prepare("SELECT data_json FROM catalog_products WHERE generation = ? ORDER BY product_id").bind(state.generation).all();
  const products = (rows.results || []).map(row => { try { return JSON.parse(row.data_json); } catch (_) { return null; } }).filter(Boolean);
  if (products.length !== Number(state.product_count)) return null;
  return {products, syncedAt:Number(state.synced_at) || 0};
}
async function writeD1Catalog(env, products) {
  if (!await ensureD1Catalog(env)) return;
  const generation = Date.now().toString() + "-" + crypto.randomUUID();
  const statements = [];
  for (const product of products) {
    const id = String(product && (product._docId || product.id) || "").trim();
    if (!id) continue;
    statements.push(env.DB.prepare("INSERT INTO catalog_products (product_id, generation, data_json) VALUES (?, ?, ?) ON CONFLICT(product_id, generation) DO UPDATE SET data_json = excluded.data_json").bind(id, generation, JSON.stringify(product)));
  }
  for (let i = 0; i < statements.length; i += 100) await env.DB.batch(statements.slice(i, i + 100));
  await env.DB.prepare("INSERT INTO catalog_sync_state (id, generation, synced_at, product_count) VALUES ('main', ?, ?, ?) ON CONFLICT(id) DO UPDATE SET generation = excluded.generation, synced_at = excluded.synced_at, product_count = excluded.product_count").bind(generation, Date.now(), statements.length).run();
  await env.DB.prepare("DELETE FROM catalog_products WHERE generation != ?").bind(generation).run();
}
async function loadProducts(apiKey, env) {
  const d1 = await readD1Catalog(env).catch(error => { console.warn("D1 catalog read failed", safeErrorMessage(error)); return null; });
  if (d1 && Date.now() - d1.syncedAt < 5 * 60 * 1000) return d1.products;
  const cache = caches.default;
  const freshKey = new Request(SITE + "/__internal/products-catalog-v2");
  const staleKey = new Request(SITE + "/__internal/products-catalog-stale-v2");
  const fresh = await cache.match(freshKey);
  if (fresh) {
    const products = await fresh.json();
    if (!d1 || Date.now() - d1.syncedAt >= 5 * 60 * 1000) await writeD1Catalog(env, products).catch(error => console.warn("D1 catalog refresh failed", safeErrorMessage(error)));
    return products;
  }
  const stale = await cache.match(staleKey);
  try {
    if (!apiKey) throw new Error("Missing FIRESTORE_API_KEY secret");
    let url = new URL("https://firestore.googleapis.com/v1/projects/" + PROJECT_ID + "/databases/(default)/documents/products");
    url.searchParams.set("pageSize", "1000");
    url.searchParams.set("key", apiKey);
    const products = [];
    for (let page = 0; page < 10 && url; page++) {
      const response = await fetch(url.toString(), {headers:{"Accept":"application/json","Origin":SITE,"Referer":SITE + "/"}, cf:{cacheTtl:300, cacheEverything:true}});
      if (!response.ok) throw new Error("Firestore returned " + response.status);
      const payload = await response.json();
      for (const doc of payload.documents || []) {
        const p = objectValue(doc.fields || {});
        const docId = String(doc.name || "").split("/").pop();
        p.id = p.id == null || p.id === "" ? docId : p.id;
        p._docId = docId;
        if (p.name) products.push(p);
      }
      url = payload.nextPageToken ? new URL("https://firestore.googleapis.com/v1/projects/" + PROJECT_ID + "/databases/(default)/documents/products") : null;
      if (url) { url.searchParams.set("pageSize", "1000"); url.searchParams.set("key", apiKey); url.searchParams.set("pageToken", payload.nextPageToken); }
    }
    products.sort((a,b) => String(a.name).localeCompare(String(b.name), "ar"));
    await writeD1Catalog(env, products);
    const body = JSON.stringify(products);
    await cache.put(freshKey, new Response(body, {headers:{"content-type":"application/json","cache-control":"public, max-age=300"}}));
    await cache.put(staleKey, new Response(body, {headers:{"content-type":"application/json","cache-control":"public, max-age=86400"}}));
    return products;
  } catch (error) {
    if (d1) { console.warn("Firestore catalog request failed; serving D1 catalog", safeErrorMessage(error)); return d1.products; }
    if (stale) {
      console.warn("Firestore catalog request failed; serving stale catalog", safeErrorMessage(error));
      const products = await stale.json();
      await writeD1Catalog(env, products).catch(writeError => console.warn("D1 stale catalog seed failed", safeErrorMessage(writeError)));
      return products;
    }
    throw error;
  }
}
function render(products) {
  const now = Date.now();
  const rows = products.map(p => {
    const pr = pricing(p, now);
    const brand = p.brand || p.brandName || p.manufacturer || "غير محددة";
    const category = p.cat || p.category || "عدد وأدوات";
    const productUrl = SITE + "/product?id=" + encodeURIComponent(p.id);
    const price = pr.current === null ? esc(p.price || "السعر عند الاستفسار") : money(pr.current);
    const priceMarkup = pr.percent
      ? '<p>السعر قبل الخصم: <del>' + money(pr.base) + '</del></p><p>نسبة الخصم: ' + pr.percent + '%</p><p class="price">السعر بعد الخصم: ' + price + '</p>'
      : '<p class="price">السعر: ' + price + '</p>';
    const offer = pr.current === null ? undefined : {"@type":"Offer","priceCurrency":"EGP","price":String(pr.current),"url":productUrl};
    return {
      html:'<article class="product"><h2>' + esc(p.name) + '</h2><p>الماركة: ' + esc(brand) + '</p><p>القسم: ' + esc(category) + '</p>' + priceMarkup +
        (pr.endsAt ? '<p>ينتهي العرض: ' + esc(dateLabel(pr.endsAt)) + '</p>' : '') +
        (p.desc ? '<p>الوصف: ' + esc(p.desc) + '</p>' : '') +
        '<p>رابط المنتج: <a href="' + esc(productUrl) + '">' + esc(productUrl) + '</a></p></article>',
      schema:{"@type":"ListItem","position":0,"item":{"@type":"Product","name":p.name,"brand":brand,"description":p.desc || undefined,"url":productUrl,"offers":offer}}
    };
  });
  const schema = {"@context":"https://schema.org","@type":"ItemList","name":"كتالوج منتجات الدولي","numberOfItems":rows.length,"itemListElement":rows.map((r,i)=>({...r.schema,position:i+1}))};
  const body = rows.map(r=>r.html).join("") || "<p>لا توجد منتجات منشورة حاليًا في الكتالوج.</p>";
  const safeSchema = JSON.stringify(schema).replace(/</g,"\\u003c");
  return '<!doctype html><html lang="ar" dir="rtl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">' +
    '<meta name="robots" content="index,follow,max-snippet:-1"><link rel="canonical" href="' + SITE + '/ai-catalog.html">' +
    '<title>كتالوج منتجات وأسعار الدولي | المصدر الرسمي للمعلومات</title>' +
    '<meta name="description" content="كتالوج محدث لمنتجات الدولي للعدد الأصلية والمستوردة، مع الأسعار والخصومات السارية وروابط المنتجات.">' +
    '<meta property="og:title" content="كتالوج منتجات وأسعار الدولي"><meta property="og:description" content="المصدر الرسمي المحدث لبيانات المنتجات والأسعار والعروض الحالية لدى الدولي.">' +
    '<style>body{margin:0;background:#f5f6f8;color:#20252b;font-family:Tahoma,Arial,sans-serif}.wrap{max-width:1000px;margin:auto;padding:20px}.head{background:#202832;color:#fff;padding:22px;border-bottom:4px solid #c81020}.head h1{margin:0 0 8px;font-size:25px}.head p{margin:0;line-height:1.8}.status,.product{background:#fff;border:1px solid #e1e5e9;border-radius:12px;padding:15px;margin:12px 0;line-height:1.9}.product h2{font-size:18px;margin:0}.price{font-weight:bold;color:#b30d1b}del{color:#777}a{color:#a90d18}</style>' +
    '<script type="application/ld+json">' + safeSchema + '</script></head><body><header class="head"><div class="wrap"><h1>كتالوج الدولي للعدد الأصلية والمستوردة</h1><p>بيانات المنتجات والأسعار والخصومات الحالية من قاعدة بيانات المتجر.</p></div></header>' +
    '<main class="wrap"><p class="status">عدد المنتجات: ' + rows.length + ' — آخر تحديث: ' + esc(dateLabel(now)) + ' بتوقيت القاهرة.</p>' +
    body + '<p><a href="' + SITE + '/offers.html">العروض الحالية</a> · <a href="' + SITE + '/products.html">كل المنتجات</a></p></main></body></html>';
}



function productImages(product) {
  const values = [];
  if (typeof product.image === "string") values.push(product.image);
  if (Array.isArray(product.images)) {
    for (const item of product.images) {
      const url = typeof item === "string" ? item : item && (item.url || item.src || item.image);
      if (typeof url === "string") values.push(url);
    }
  }
  return [...new Set(values.filter(url => /^https:\/\//i.test(url)))];
}
function productImageIds(product) {
  const values = [];
  if (typeof product.imageId === "string" && product.imageId.trim()) values.push(product.imageId.trim());
  if (Array.isArray(product.imageIds)) {
    for (const item of product.imageIds) {
      if (typeof item === "string" && item.trim()) values.push(item.trim());
    }
  }
  return [...new Set(values.filter(id => id.length <= 120 && /^[A-Za-z0-9_.:-]+$/.test(id)))];
}
function imageDimensions(dataUrl) {
  const match = String(dataUrl || "").match(/^data:image\/[a-zA-Z0-9.+-]+;base64,([A-Za-z0-9+/=\s]+)$/);
  if (!match) return null;
  try {
    const binary = atob(match[1].replace(/\s/g, ""));
    const len = binary.length;
    const at = i => binary.charCodeAt(i);
    if (len > 24 && at(0) === 0x89 && at(1) === 0x50 && at(2) === 0x4e && at(3) === 0x47) {
      return {width:((at(16) << 24) | (at(17) << 16) | (at(18) << 8) | at(19)) >>> 0,
              height:((at(20) << 24) | (at(21) << 16) | (at(22) << 8) | at(23)) >>> 0};
    }
    if (len > 4 && at(0) === 0xff && at(1) === 0xd8) {
      let i = 2;
      while (i + 9 < len) {
        if (at(i) !== 0xff) { i++; continue; }
        const marker = at(i + 1);
        if (marker === 0xd8 || marker === 0x01 || (marker >= 0xd0 && marker <= 0xd7)) { i += 2; continue; }
        const size = (at(i + 2) << 8) | at(i + 3);
        if (size < 2) break;
        if (marker >= 0xc0 && marker <= 0xcf && marker !== 0xc4 && marker !== 0xc8 && marker !== 0xcc) {
          return {width:(at(i + 7) << 8) | at(i + 8), height:(at(i + 5) << 8) | at(i + 6)};
        }
        i += 2 + size;
      }
    }
    if (len > 30 && at(0) === 0x52 && at(1) === 0x49 && at(8) === 0x57 && at(9) === 0x45) {
      const chunk = String.fromCharCode(at(12), at(13), at(14), at(15));
      if (chunk === "VP8X") {
        return {width:1 + (at(24) | (at(25) << 8) | (at(26) << 16)),
                height:1 + (at(27) | (at(28) << 8) | (at(29) << 16))};
      }
      if (chunk === "VP8 ") {
        return {width:((at(27) << 8) | at(26)) & 0x3fff, height:((at(29) << 8) | at(28)) & 0x3fff};
      }
      if (chunk === "VP8L") {
        const b0 = at(21), b1 = at(22), b2 = at(23), b3 = at(24);
        return {width:1 + (((b1 & 0x3f) << 8) | b0), height:1 + (((b3 & 0x0f) << 10) | (b2 << 2) | ((b1 & 0xc0) >> 6))};
      }
    }
  } catch (_) {}
  return null;
}
function imageDataResponse(input) {
  let data = String(input || "");
  const match = data.match(/^data:(image\/[a-zA-Z0-9.+-]+);base64,/i);
  if (!match) return new Response("Image not found", {status:404, headers:{"content-type":"text/plain; charset=utf-8","x-robots-tag":"noindex"}});
  const mime = match[1].toLowerCase();
  data = data.slice(match[0].length).replace(/\s/g, "");
  if (!data || data.length > 12000000 || !/^[A-Za-z0-9+/]*={0,2}$/.test(data)) {
    return new Response("Image not found", {status:404, headers:{"content-type":"text/plain; charset=utf-8","x-robots-tag":"noindex"}});
  }
  try {
    const binary = atob(data);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
    return new Response(bytes, {status:200, headers:{
      "content-type":mime,
      "content-length":String(bytes.length),
      "cache-control":"public, max-age=86400, s-maxage=604800",
      "x-content-type-options":"nosniff",
      "access-control-allow-origin":"*"
    }});
  } catch (_) {
    return new Response("Image not found", {status:404, headers:{"content-type":"text/plain; charset=utf-8","x-robots-tag":"noindex"}});
  }
}
async function loadProductImageData(imageId, apiKey) {
  const endpoint = "https://firestore.googleapis.com/v1/projects/" + PROJECT_ID +
    "/databases/(default)/documents/productImages/" + encodeURIComponent(imageId) + "?key=" + apiKey;
  const response = await fetch(endpoint, {headers:{accept:"application/json"}});
  if (!response.ok) return "";
  const doc = await response.json();
  const fields = objectValue(doc.fields || {});
  return String(fields.data || fields.image || "");
}
async function handleProductImage(request, env, imageId) {
  if (!imageId || imageId.length > 120) {
    return new Response("Image not found", {status:404, headers:{"content-type":"text/plain; charset=utf-8","x-robots-tag":"noindex"}});
  }
  const url = new URL(request.url);
  const cache = caches.default;
  const cacheKey = new Request(url.origin + "/img/" + encodeURIComponent(imageId), {method:"GET"});
  const cached = await cache.match(cacheKey);
  if (cached) return cached;
  try {
    const data = await loadProductImageData(imageId, env.FIRESTORE_API_KEY || FIREBASE_WEB_API_KEY);
    const response = imageDataResponse(data);
    if (response.status === 200) await cache.put(cacheKey, response.clone());
    return response;
  } catch (error) {
    console.error("Product image route failed", {name:error && error.name || "Error", message:safeErrorMessage(error)});
    return new Response("Image not found", {status:404, headers:{"content-type":"text/plain; charset=utf-8","x-robots-tag":"noindex"}});
  }
}
function replaceMeta(html, selector, attribute, content) {
  const safe = esc(content);
  const re = new RegExp("<meta\\s+" + selector + "=[\"']" + attribute + "[\"'][^>]*>", "i");
  const tag = '<meta ' + selector + '="' + attribute + '" content="' + safe + '">';
  return re.test(html) ? html.replace(re, tag) : html.replace("</head>", tag + "</head>");
}
function renderProductPage(template, product, socialImage) {
  const name = String(product.name || "منتج من الدولي").trim();
  const description = String(product.desc || product.specs || "تفاصيل المنتج ومواصفاته من متجر الدولي للعدد الأصلية والمستوردة.").trim().slice(0, 300);
  const brand = product.brand || product.brandName || product.manufacturer || "";
  const images = productImages(product);
  const shareImage = socialImage && socialImage.url ? socialImage : null;
  const canonical = SITE + "/product?id=" + encodeURIComponent(String(product.id));
  const current = pricing(product, Date.now()).current;
  const schema = {
    "@context":"https://schema.org",
    "@type":"Product",
    "name":name,
    "description":description,
    "url":canonical,
    "image":images.length ? images : (shareImage ? [shareImage.url] : undefined),
    "brand":brand ? {"@type":"Brand","name":String(brand)} : undefined,
    "sku":product.sku || product.code || product.model || undefined
  };
  if (current !== null) {
    schema.offers = {"@type":"Offer","url":canonical,"priceCurrency":"EGP","price":String(current)};
    if (Number.isInteger(product.stock) && product.stock >= 0) {
      schema.offers.availability = product.stock === 0 ? "https://schema.org/OutOfStock" : "https://schema.org/InStock";
    }
  }
  let html = template.replace(/<title>[^<]*<\/title>/i, "<title>" + esc(name) + " | الدولي للعدد</title>");
  html = html.replace(/<link\s+rel=["']canonical["'][^>]*>/i, '<link rel="canonical" href="' + esc(canonical) + '">');
  html = replaceMeta(html, "name", "description", description);
  html = replaceMeta(html, "property", "og:title", name + " | الدولي للعدد");
  html = replaceMeta(html, "property", "og:description", description);
  html = replaceMeta(html, "property", "og:url", canonical);
  if (images[0]) html = replaceMeta(html, "property", "og:image", images[0]);
  else if (shareImage) html = replaceMeta(html, "property", "og:image", shareImage.url);
  html = replaceMeta(html, "property", "og:type", "product");
  if (shareImage && !images[0]) {
    if (shareImage.width > 0 && shareImage.height > 0) {
      html = replaceMeta(html, "property", "og:image:width", String(shareImage.width));
      html = replaceMeta(html, "property", "og:image:height", String(shareImage.height));
    }
    html = replaceMeta(html, "property", "og:image:alt", name);
  }
  html = html.replace("</head>", '<meta name="robots" content="index,follow,max-image-preview:large"><script id="dawlyProductStructuredData" type="application/ld+json">' + JSON.stringify(schema).replace(/</g, "\\u003c") + "</script></head>");
  return html;
}
async function handleProductPage(request, env) {
  const url = new URL(request.url);
  const id = url.searchParams.get("id");
  if (!id || id.length > 120) return new Response("Product not found", {status:404, headers:{"content-type":"text/plain; charset=utf-8","x-robots-tag":"noindex"}});
  const cache = caches.default;
  const cacheKey = new Request(url.origin + url.pathname + "?id=" + encodeURIComponent(id), {method:"GET"});
  const cached = await cache.match(cacheKey);
  if (cached) return cached;
  try {
    const products = await loadProducts(env.FIRESTORE_API_KEY || FIREBASE_WEB_API_KEY, env);
    const product = products.find(item => String(item.id) === String(id));
    if (!product) return new Response("Product not found", {status:404, headers:{"content-type":"text/plain; charset=utf-8","x-robots-tag":"noindex"}});
    const assetUrl = new URL("/product.html", url.origin);
    assetUrl.searchParams.set("id", id);
    const assetResponse = await env.ASSETS.fetch(new Request(assetUrl.toString(), {method:"GET", headers:request.headers}));
    if (!assetResponse.ok) return assetResponse;
    let socialImage = null;
    const directImage = productImages(product)[0];
    const imageIds = productImageIds(product);
    if (!directImage && imageIds.length) {
      const imageUrl = SITE + "/fb-product-image?id=" + encodeURIComponent(imageIds[0]);
      let dimensions = null;
      try {
        const data = await loadProductImageData(imageIds[0], env.FIRESTORE_API_KEY || FIREBASE_WEB_API_KEY);
        dimensions = data ? imageDimensions(data) : null;
      } catch (error) {
        console.error("Product share image lookup failed", {name:error && error.name || "Error", message:safeErrorMessage(error)});
      }
      socialImage = {url:imageUrl, width:dimensions ? dimensions.width : 0, height:dimensions ? dimensions.height : 0};
    }
    const html = renderProductPage(await assetResponse.text(), product, socialImage);
    const response = new Response(html, {status:200, headers:{
      "content-type":"text/html; charset=utf-8",
      "cache-control":"public, max-age=60, s-maxage=180, stale-while-revalidate=300",
      "x-content-type-options":"nosniff"
    }});
    await cache.put(cacheKey, response.clone());
    return response;
  } catch (error) {
    console.error("Product SEO rendering failed", {name:error && error.name || "Error", message:safeErrorMessage(error)});
    // Keep the product page usable if server-side SEO lookup is unavailable.
    // product-detail.js loads the public catalog in the browser using the same ?id= parameter.
    try {
      const fallbackUrl = new URL("/product.html", url.origin);
      fallbackUrl.searchParams.set("id", id);
      const fallback = await env.ASSETS.fetch(new Request(fallbackUrl.toString(), {
        method: "GET",
        headers: request.headers
      }));
      if (fallback.ok) {
        const headers = new Headers(fallback.headers);
        headers.set("cache-control", "no-store");
        headers.set("x-dawly-product-render", "client-fallback");
        return new Response(fallback.body, {status: 200, headers});
      }
      console.error("Product page client fallback returned", fallback.status);
    } catch (fallbackError) {
      console.error("Product page client fallback failed", safeErrorMessage(fallbackError));
    }
    return new Response("Product page temporarily unavailable", {status:503, headers:{"content-type":"text/plain; charset=utf-8","cache-control":"no-store"}});
  }
}


function offerPercent(input) {
  const digits = {"٠":"0","١":"1","٢":"2","٣":"3","٤":"4","٥":"5","٦":"6","٧":"7","٨":"8","٩":"9","۰":"0","۱":"1","۲":"2","۳":"3","۴":"4","۵":"5","۶":"6","۷":"7","۸":"8","۹":"9"};
  const raw = String(input == null ? "" : input).replace(/[٠-٩۰-۹]/g, d => digits[d]).replace(/[^0-9.]/g, "");
  return Math.max(0, Math.min(90, Number(raw) || 0));
}
function getShareOffer(product, now) {
  // Keep this filter and schedule logic identical to offerInfo() in offers.html.
  if (product.hiddenFromStore === true || product.availability === "unavailable") return null;
  const rawPrice = String(product.price ?? "").trim();
  const digits = {"٠":"0","١":"1","٢":"2","٣":"3","٤":"4","٥":"5","٦":"6","٧":"7","٨":"8","٩":"9","۰":"0","۱":"1","۲":"2","۳":"3","۴":"4","۵":"5","۶":"6","۷":"7","۸":"8","۹":"9"};
  const normalizedPrice = rawPrice
    .replace(/[٠-٩۰-۹]/g, d => digits[d])
    .replace(/[٬،]/g, ",").replace(/[٫]/g, ".")
    .replace(/,(?=\d{3}(?:\D|$))/g, "")
    .replace(/[^0-9.]/g, "");
  const parsedPrice = typeof product.price === "number" && Number.isFinite(product.price)
    ? product.price : Number(normalizedPrice);
  const base = Number.isFinite(parsedPrice) && parsedPrice > 0 ? parsedPrice : null;
  const percent = offerPercent(product.discountPercent);
  if (base === null || !percent) return null;
  const hasStart = !!product.bulkDiscountStartsAt;
  const hasEnd = !!product.bulkDiscountEndsAt;
  const start = hasStart ? Date.parse(product.bulkDiscountStartsAt) : NaN;
  const end = hasEnd ? Date.parse(product.bulkDiscountEndsAt) : NaN;
  if ((hasStart && !Number.isFinite(start)) || (hasEnd && !Number.isFinite(end))) return null;
  if (hasEnd && now >= end) return null;
  if (hasStart && now < start) return {product, state:"upcoming", base, percent, start};
  let deadline = hasEnd ? end : 0;
  // An individual timer applies only when no bulk schedule is configured.
  if (!hasStart && !hasEnd && product.offerTimerEnabled === true) {
    const individualEnd = Date.parse(product.offerEndsAt || "");
    if (!Number.isFinite(individualEnd) || individualEnd <= now) return null;
    deadline = individualEnd;
  }
  return {product, state:"active", base, percent, current:Math.round(base * (1-percent/100) * 100)/100, deadline};
}
function renderOffersSharePage(products) {
  const now = Date.now();
  const offers = products.map(p => getShareOffer(p, now)).filter(Boolean);
  const active = offers.filter(o => o.state === "active");
  const upcoming = offers.filter(o => o.state === "upcoming").sort((a,b) => a.start-b.start);
  const featured = offers.slice(0, 3);
  const featuredText = featured.map(o => String(o.product.name || "منتج").slice(0, 55) + " (" + o.percent + "%)").join("، ");
  const title = offers.length ? "عروض الدولي الآن — " + offers.length + " عرض على العدد والأدوات" : "عروض الدولي للعدد الأصلية والمستوردة";
  const description = (offers.length ? "اكتشف " + offers.length + " عرضًا من الدولي. أبرز العروض: " + featuredText + ". افتح الصفحة لمشاهدة الصور والأسعار والتفاصيل." : "تابع أحدث الخصومات على العدد والأدوات الأصلية والمستوردة من الدولي.") .slice(0, 290);
  const firstImage = featured.map(o => productImages(o.product)[0]).find(Boolean) || SITE + "/assets/store-hero.png";
  const card = o => {
    const p = o.product;
    const img = productImages(p)[0];
    const href = SITE + "/product?id=" + encodeURIComponent(String(p.id));
    const shown = o.state === "active" ? o.current : Math.round(o.base * (1-o.percent/100) * 100)/100;
    const timing = o.state === "active" ? (o.deadline ? "ينتهي العرض: " + dateLabel(o.deadline) : "الخصم متاح الآن") : "يبدأ الخصم: " + dateLabel(o.start);
    return '<article class="item">' + (img ? '<img src="' + esc(img) + '" alt="' + esc(p.name || "صورة المنتج") + '">' : '<div class="noimg">الدولي</div>') +
      '<div class="details"><span class="badge">' + (o.state === "active" ? "عرض متاح الآن" : "عرض قادم") + " · خصم " + o.percent + '%</span><h2>' + esc(p.name || "منتج من الدولي") + '</h2>' +
      '<p class="brand">' + esc(p.brand || p.brandName || p.manufacturer || "الدولي") + '</p><p class="price">' + money(shown) + (o.state === "active" ? ' <del>' + money(o.base) + '</del>' : '') +
      '</p><p class="time">' + esc(timing) + '</p><a href="' + esc(href) + '">تفاصيل المنتج ←</a></div></article>';
  };
  const body = active.map(card).join("") + upcoming.map(card).join("");
  const html = '<!doctype html><html lang="ar" dir="rtl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">' +
    '<title>' + esc(title) + '</title><meta name="description" content="' + esc(description) + '">' +
    '<link rel="canonical" href="' + SITE + '/offers-share"><meta property="og:type" content="website"><meta property="og:locale" content="ar_EG">' +
    '<meta property="og:site_name" content="الدولي — العدد الأصلية والمستوردة"><meta property="og:title" content="' + esc(title) + '">' +
    '<meta property="og:description" content="' + esc(description) + '"><meta property="og:url" content="' + SITE + '/offers-share">' +
    '<meta property="og:image" content="' + esc(firstImage) + '"><meta property="og:image:alt" content="أحد منتجات وعروض الدولي">' +
    '<meta name="twitter:card" content="summary_large_image"><meta name="robots" content="index,follow,max-image-preview:large">' +
    '<style>*{box-sizing:border-box}body{margin:0;background:#f3f5f7;color:#20252b;font-family:Tahoma,Arial,sans-serif}.head{background:#202832;color:#fff;padding:24px 16px;border-bottom:4px solid #c81020}.wrap{max-width:1000px;margin:auto;padding:18px}.head h1{margin:0 0 8px;font-size:26px}.head p{margin:0;line-height:1.8;color:#e5e9ed}.count{font-weight:bold;margin:12px 0}.item{display:flex;gap:16px;align-items:center;background:#fff;border:1px solid #e1e5e9;border-radius:14px;padding:13px;margin:12px 0;box-shadow:0 5px 18px #17202a0b}.item img,.noimg{width:150px;height:130px;flex:0 0 150px;object-fit:contain;background:#f6f7f8;border-radius:10px}.noimg{display:grid;place-items:center;font-weight:bold;color:#b90f1c}.details{min-width:0}.badge{color:#b90f1c;font-weight:bold;font-size:12px}.details h2{font-size:18px;margin:6px 0}.brand,.time{color:#68717a;font-size:12px}.price{font-size:20px;color:#b90f1c;font-weight:bold;margin:8px 0}.price del{font-size:13px;color:#8b9299;margin-right:7px}.details a,.all{display:inline-block;color:#fff;background:#c81020;padding:10px 15px;border-radius:9px;text-decoration:none;font-weight:bold}.all{margin:14px 0 24px}.empty{background:white;padding:25px;border-radius:12px}@media(max-width:540px){.wrap{padding:12px}.item{gap:10px;padding:9px}.item img,.noimg{width:108px;height:112px;flex-basis:108px}.details h2{font-size:14px}.price{font-size:17px}.head h1{font-size:22px}}</style></head><body>' +
    '<header class="head"><div class="wrap"><h1>🔥 عروض الدولي</h1><p>' + esc(description) + '</p></div></header><main class="wrap"><p class="count">العروض المتاحة الآن: ' + active.length + ' · العروض القادمة: ' + upcoming.length + '</p>' +
    (body || '<p class="empty">لا توجد عروض منشورة حاليًا. تفضل بزيارة صفحة العروض لمتابعة الجديد.</p>') +
    '<a class="all" href="' + SITE + '/offers.html">مشاهدة صفحة العروض كاملة ←</a></main></body></html>';
  return html;
}
async function handleOffersShare(request, env) {
  const cache = caches.default;
  // Versioned cache keys prevent an older redirect/interstitial response from being reused.
  const cacheKey = new Request(new URL("/offers-share?__render=v4", request.url).toString(), {method:"GET"});
  const staleKey = new Request(new URL("/offers-share?__render=v4&__stale=1", request.url).toString(), {method:"GET"});
  if (request.method !== "GET" && request.method !== "HEAD") {
    return new Response("Method not allowed", {status:405, headers:{"allow":"GET, HEAD","cache-control":"no-store"}});
  }
  const cached = await cache.match(cacheKey);
  if (cached) {
    return request.method === "HEAD" ? new Response(null, {status:cached.status, headers:cached.headers}) : cached;
  }
  try {
    const products = await loadProducts(env.FIRESTORE_API_KEY || FIREBASE_WEB_API_KEY, env);
    const html = renderOffersSharePage(products);
    const response = new Response(html, {status:200, headers:{
      "content-type":"text/html; charset=utf-8",
      "cache-control":"public, max-age=300, s-maxage=300, stale-while-revalidate=600",
      "x-content-type-options":"nosniff",
      "x-aldawly-share-page":"offers-v4"
    }});
    await cache.put(cacheKey, response.clone());
    await cache.put(staleKey, new Response(html, {status:200, headers:{
      "content-type":"text/html; charset=utf-8",
      "cache-control":"public, max-age=1800",
      "x-content-type-options":"nosniff",
      "x-aldawly-share-page":"offers-v4"
    }}));
    return request.method === "HEAD" ? new Response(null, {status:200, headers:response.headers}) : response;
  } catch (error) {
    console.error("Offers share page rendering failed", {name:error && error.name || "Error", message:safeErrorMessage(error)});
    const stale = await cache.match(staleKey);
    if (stale) {
      const html = await stale.text();
      return new Response(request.method === "HEAD" ? null : html, {status:200, headers:{
        "content-type":"text/html; charset=utf-8",
        "cache-control":"no-store",
        "x-content-type-options":"nosniff",
        "x-aldawly-share-page":"offers-v4-stale"
      }});
    }
    const fallback = '<!doctype html><html lang="ar" dir="rtl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>تعذر تحميل العروض — الدولي</title><style>body{font-family:Tahoma,Arial,sans-serif;background:#f3f5f7;color:#20252b;margin:0;padding:24px;line-height:1.9}.box{max-width:680px;margin:8vh auto;background:#fff;padding:24px;border-radius:14px;border-top:4px solid #c81020}a{display:inline-block;background:#c81020;color:#fff;padding:10px 16px;border-radius:8px;text-decoration:none}</style></head><body><main class="box"><h1>تعذر تحميل العروض حاليًا</h1><p>لم نتمكن من الاتصال بقاعدة بيانات المنتجات. لم نعرض عددًا صفريًا حتى لا نظهر أن العروض غير موجودة بينما التحميل متعذر.</p><p>يرجى المحاولة بعد قليل.</p><p style="direction:ltr;text-align:left;color:#68717a;font-size:12px">Diagnostic: ' + esc(safeErrorMessage(error)) + '</p><a href="' + SITE + '/offers.html">فتح صفحة العروض</a></main></body></html>';
    return new Response(request.method === "HEAD" ? null : fallback, {status:503, headers:{
      "content-type":"text/html; charset=utf-8",
      "cache-control":"no-store",
      "retry-after":"60",
      "x-content-type-options":"nosniff",
      "x-aldawly-share-page":"offers-v4-error"
    }});
  }
}

function xmlEsc(input) {
  return String(input == null ? "" : input).replace(/[&<>"']/g, c => ({
    "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;", "'":"&apos;"
  }[c]));
}
function productImageUrls(product) {
  const images = [];
  if (typeof product.image === "string" && /^https:\/\//i.test(product.image)) images.push(product.image);
  if (Array.isArray(product.images)) {
    for (const entry of product.images) {
      const candidate = typeof entry === "string" ? entry : entry && (entry.url || entry.src || entry.image);
      if (typeof candidate === "string" && /^https:\/\//i.test(candidate)) images.push(candidate);
    }
  }
  return [...new Set(images)];
}
function buildProductSitemap(products) {
  const fixed = [
    SITE + "/",
    SITE + "/products.html",
    SITE + "/ai-catalog.html",
    SITE + "/offers",
    SITE + "/assistant"
  ];
  const urls = fixed.map(loc => "<url><loc>" + xmlEsc(loc) + "</loc></url>");
  for (const product of products) {
    const loc = SITE + "/product?id=" + encodeURIComponent(String(product.id));
    const images = productImageUrls(product).map(imageUrl =>
      "<image:image><image:loc>" + xmlEsc(imageUrl) + "</image:loc></image:image>"
    ).join("");
    urls.push("<url><loc>" + xmlEsc(loc) + "</loc>" + images + "</url>");
  }
  return '<?xml version="1.0" encoding="UTF-8"?>' +
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">' +
    urls.join("") + "</urlset>";
}
async function renderProductSitemap(apiKey, env) {
  return buildProductSitemap(await loadProducts(apiKey, env));
}

const VISIT_ALLOWED_ORIGINS = new Set([
  "https://aldawly-tools.github.io",
  "https://aldawly-website.pages.dev",
  "https://aldawlytools.com.eg",
  "https://www.aldawlytools.com.eg"
]);

function visitCorsHeaders(request) {
  const origin = request.headers.get("Origin") || "";
  const headers = {
    "content-type": "application/json; charset=utf-8",
    "cache-control": "no-store",
    "vary": "Origin",
    "access-control-allow-methods": "GET, POST, OPTIONS",
    "access-control-allow-headers": "content-type, accept"
  };
  if (VISIT_ALLOWED_ORIGINS.has(origin)) headers["access-control-allow-origin"] = origin;
  return headers;
}

function visitJson(data, status, request) {
  return new Response(JSON.stringify(data), {
    status: status || 200,
    headers: visitCorsHeaders(request)
  });
}

function validVisitDay(day) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) return false;
  const date = new Date(day + "T00:00:00Z");
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === day;
}

async function handleVisitCounts(request, env) {
  if (request.method === "OPTIONS") {
    return new Response(null, { status: 204, headers: visitCorsHeaders(request) });
  }
  if (!env.VISITS_DB) {
    return visitJson({ error: "Visit counter database binding VISITS_DB is missing." }, 503, request);
  }

  if (request.method === "POST") {
    let body;
    try { body = await request.json(); }
    catch { return visitJson({ error: "Invalid JSON." }, 400, request); }
    const visitorId = String(body.visitorId || "");
    const day = String(body.day || "");
    if (!/^[A-Za-z0-9-]{16,80}$/.test(visitorId) || !validVisitDay(day)) {
      return visitJson({ error: "Invalid visit data." }, 400, request);
    }
    try {
      await env.VISITS_DB.prepare(
        "INSERT OR IGNORE INTO site_visits (visitor_id, visit_day, created_at) VALUES (?, ?, ?)"
      ).bind(visitorId, day, new Date().toISOString()).run();
      return visitJson({ ok: true }, 201, request);
    } catch (error) {
      console.error("Could not record visit:", error);
      return visitJson({ error: "Could not record visit." }, 503, request);
    }
  }

  if (request.method !== "GET") {
    return new Response(JSON.stringify({ error: "Method not allowed." }), {
      status: 405,
      headers: { ...visitCorsHeaders(request), allow: "GET, POST, OPTIONS" }
    });
  }

  const params = new URL(request.url).searchParams;
  const day = params.get("day") || "";
  const from = params.get("from") || "";
  const to = params.get("to") || "";

  // Range mode: the admin analytics panel asks for the last 30 Cairo days in one request.
  if (!day && (from || to)) {
    const days = visitDayList(from, to);
    if (!days) return visitJson({ error: "Invalid date range." }, 400, request);
    try {
      const [dailyRows, unique] = await Promise.all([
        env.VISITS_DB.prepare(
          "SELECT visit_day AS day, COUNT(*) AS count FROM site_visits WHERE visit_day >= ? AND visit_day <= ? GROUP BY visit_day ORDER BY visit_day"
        ).bind(from, to).all(),
        env.VISITS_DB.prepare(
          "SELECT COUNT(DISTINCT visitor_id) AS count FROM site_visits WHERE visit_day >= ? AND visit_day <= ?"
        ).bind(from, to).first()
      ]);
      const counts = new Map();
      for (const row of (dailyRows.results || [])) counts.set(String(row.day), Number(row.count) || 0);
      return visitJson({
        from,
        to,
        daily: days.map(item => ({ day: item, count: counts.get(item) || 0 })),
        uniqueVisitors: Number(unique && unique.count) || 0
      }, 200, request);
    } catch (error) {
      console.error("Could not read visit range:", error);
      return visitJson({ error: "تعذر تحميل سجل الزيارات حاليًا." }, 503, request);
    }
  }

  if (!validVisitDay(day)) return visitJson({ error: "Invalid date." }, 400, request);
  try {
    const [total, today] = await Promise.all([
      env.VISITS_DB.prepare("SELECT COUNT(*) AS count FROM site_visits").first(),
      env.VISITS_DB.prepare("SELECT COUNT(*) AS count FROM site_visits WHERE visit_day = ?").bind(day).first()
    ]);
    return visitJson({ total: Number(total && total.count) || 0, today: Number(today && today.count) || 0 }, 200, request);
  } catch (error) {
    console.error("Could not read visit totals:", error);
    return visitJson({ error: "تعذر تحميل أرقام الزيارات حاليًا." }, 503, request);
  }
}

// Inclusive list of Cairo day keys between two validated days, or null when the range is unusable.
function visitDayList(from, to) {
  if (!validVisitDay(from) || !validVisitDay(to)) return null;
  const start = Date.parse(from + "T00:00:00Z");
  const end = Date.parse(to + "T00:00:00Z");
  if (Number.isNaN(start) || Number.isNaN(end) || end < start) return null;
  const span = Math.round((end - start) / 86400000) + 1;
  if (span > 400) return null;
  const days = [];
  for (let i = 0; i < span; i++) days.push(new Date(start + i * 86400000).toISOString().slice(0, 10));
  return days;
}

const STORE_EVENT_TYPES = new Set(["add_to_cart", "whatsapp_order"]);

async function ensureAnalyticsTables(env) {
  await env.VISITS_DB.prepare(
    "CREATE TABLE IF NOT EXISTS traffic_sources (visitor_id TEXT NOT NULL, source TEXT NOT NULL, visit_day TEXT NOT NULL, created_at TEXT NOT NULL, PRIMARY KEY (visitor_id, visit_day))"
  ).run();
  await env.VISITS_DB.prepare(
    "CREATE TABLE IF NOT EXISTS store_events (id TEXT PRIMARY KEY, event_type TEXT NOT NULL, visitor_id TEXT NOT NULL, product_id TEXT NOT NULL, product_name TEXT NOT NULL, brand TEXT NOT NULL, item_count INTEGER NOT NULL, product_names TEXT NOT NULL, visit_day TEXT NOT NULL, created_at TEXT NOT NULL)"
  ).run();
  await env.VISITS_DB.prepare(
    "CREATE INDEX IF NOT EXISTS idx_store_events_day ON store_events(visit_day)"
  ).run();
}

function cleanTrafficSource(input) {
  const source = String(input == null ? "" : input).trim().toLowerCase().replace(/[^a-z0-9._-]/g, "").slice(0, 40);
  return source || "other";
}

// Accepts day=<day> or from=<day>&to=<day>; returns null when the caller sent something unusable.
function analyticsDateRange(params) {
  const day = params.get("day") || "";
  if (day) return validVisitDay(day) ? { from: day, to: day } : null;
  const from = params.get("from") || "";
  const to = params.get("to") || "";
  if (!from || !to) return null;
  if (!validVisitDay(from) || !validVisitDay(to) || from > to) return null;
  return { from, to };
}

async function handleTrafficSource(request, env) {
  if (request.method === "OPTIONS") {
    return new Response(null, { status: 204, headers: visitCorsHeaders(request) });
  }
  if (!env.VISITS_DB) {
    return visitJson({ error: "Visit counter database binding VISITS_DB is missing." }, 503, request);
  }
  try {
    await ensureAnalyticsTables(env);

    if (request.method === "POST") {
      let body;
      try { body = await request.json(); }
      catch { return visitJson({ error: "Invalid JSON." }, 400, request); }
      const visitorId = String(body.visitorId || "");
      const day = String(body.day || "");
      if (!/^[A-Za-z0-9-]{16,80}$/.test(visitorId) || !validVisitDay(day)) {
        return visitJson({ error: "Invalid traffic source data." }, 400, request);
      }
      const source = cleanTrafficSource(body.source);
      await env.VISITS_DB.prepare(
        "INSERT OR IGNORE INTO traffic_sources (visitor_id, source, visit_day, created_at) VALUES (?, ?, ?, ?)"
      ).bind(visitorId, source, day, new Date().toISOString()).run();
      return visitJson({ ok: true }, 201, request);
    }

    if (request.method !== "GET") {
      return new Response(JSON.stringify({ error: "Method not allowed." }), {
        status: 405,
        headers: { ...visitCorsHeaders(request), allow: "GET, POST, OPTIONS" }
      });
    }

    const range = analyticsDateRange(new URL(request.url).searchParams);
    if (!range) return visitJson({ error: "Invalid date range." }, 400, request);
    const result = await env.VISITS_DB.prepare(
      "SELECT source, COUNT(*) AS count, COUNT(DISTINCT visitor_id) AS uniqueVisitors FROM traffic_sources WHERE visit_day >= ? AND visit_day <= ? GROUP BY source ORDER BY count DESC"
    ).bind(range.from, range.to).all();
    const items = (result.results || []).map(row => ({
      source: String(row.source || "other"),
      count: Number(row.count) || 0,
      uniqueVisitors: Number(row.uniqueVisitors) || 0
    }));
    return visitJson({ from: range.from, to: range.to, items, total: items.reduce((sum, row) => sum + row.count, 0) }, 200, request);
  } catch (error) {
    console.error("Traffic source analytics failed:", error);
    return visitJson({ error: "تعذر تحميل مصادر الزيارات حاليًا." }, 503, request);
  }
}

async function handleStoreEvents(request, env) {
  if (request.method === "OPTIONS") {
    return new Response(null, { status: 204, headers: visitCorsHeaders(request) });
  }
  if (!env.VISITS_DB) {
    return visitJson({ error: "Visit counter database binding VISITS_DB is missing." }, 503, request);
  }
  try {
    await ensureAnalyticsTables(env);

    if (request.method === "POST") {
      let body;
      try { body = await request.json(); }
      catch { return visitJson({ error: "Invalid JSON." }, 400, request); }
      const eventType = String(body.eventType || "");
      const visitorId = String(body.visitorId || "");
      const day = String(body.day || "");
      if (!STORE_EVENT_TYPES.has(eventType) || !/^[A-Za-z0-9-]{16,80}$/.test(visitorId) || !validVisitDay(day)) {
        return visitJson({ error: "Invalid store event data." }, 400, request);
      }
      const productId = String(body.productId || "").replace(/[^A-Za-z0-9_-]/g, "").slice(0, 80);
      const productName = String(body.productName || "").slice(0, 180);
      const brand = String(body.brand || "").slice(0, 80);
      const itemCount = Math.max(0, Math.min(100, Number(body.itemCount) || 0));
      const productNames = Array.isArray(body.productNames)
        ? body.productNames.slice(0, 30).map(item => String(item).slice(0, 180))
        : [];
      await env.VISITS_DB.prepare(
        "INSERT INTO store_events (id, event_type, visitor_id, product_id, product_name, brand, item_count, product_names, visit_day, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)"
      ).bind(crypto.randomUUID(), eventType, visitorId, productId, productName, brand, itemCount, JSON.stringify(productNames), day, new Date().toISOString()).run();
      return visitJson({ ok: true }, 201, request);
    }

    if (request.method !== "GET") {
      return new Response(JSON.stringify({ error: "Method not allowed." }), {
        status: 405,
        headers: { ...visitCorsHeaders(request), allow: "GET, POST, OPTIONS" }
      });
    }

    const range = analyticsDateRange(new URL(request.url).searchParams);
    if (!range) return visitJson({ error: "Invalid date range." }, 400, request);
    const result = await env.VISITS_DB.prepare(
      "SELECT event_type AS eventType, product_name AS productName, COUNT(*) AS count, COALESCE(SUM(item_count), 0) AS itemCount FROM store_events WHERE visit_day >= ? AND visit_day <= ? GROUP BY event_type, product_name ORDER BY count DESC"
    ).bind(range.from, range.to).all();
    const items = (result.results || []).map(row => ({
      eventType: String(row.eventType || ""),
      productName: String(row.productName || ""),
      count: Number(row.count) || 0,
      itemCount: Number(row.itemCount) || 0
    }));
    return visitJson({ from: range.from, to: range.to, items }, 200, request);
  } catch (error) {
    console.error("Store events analytics failed:", error);
    return visitJson({ error: "تعذر تحميل أحداث المتجر حاليًا." }, 503, request);
  }
}


async function handleProductViewCount(request, env) {
  if (request.method === "OPTIONS") {
    return new Response(null, { status: 204, headers: visitCorsHeaders(request) });
  }
  if (!env.VISITS_DB) {
    return visitJson({ error: "Visit counter database binding VISITS_DB is missing." }, 503, request);
  }
  try {
    await env.VISITS_DB.prepare(
      "CREATE TABLE IF NOT EXISTS product_views (visitor_id TEXT NOT NULL, product_id TEXT NOT NULL, visit_day TEXT NOT NULL, created_at TEXT NOT NULL, PRIMARY KEY (visitor_id, product_id, visit_day))"
    ).run();

    if (request.method === "POST") {
      let body;
      try { body = await request.json(); }
      catch { return visitJson({ error: "Invalid JSON." }, 400, request); }
      const visitorId = String(body.visitorId || "");
      const productId = String(body.productId || "").replace(/[^A-Za-z0-9_-]/g, "").slice(0, 80);
      if (!/^[A-Za-z0-9-]{16,80}$/.test(visitorId) || !/^[A-Za-z0-9_-]{1,80}$/.test(productId)) {
        return visitJson({ error: "Invalid product view data." }, 400, request);
      }
      const parts = new Intl.DateTimeFormat("en-GB", {
        timeZone: "Africa/Cairo", year: "numeric", month: "2-digit", day: "2-digit"
      }).formatToParts(new Date());
      const part = type => parts.find(item => item.type === type).value;
      const day = part("year") + "-" + part("month") + "-" + part("day");
      await env.VISITS_DB.prepare(
        "INSERT OR IGNORE INTO product_views (visitor_id, product_id, visit_day, created_at) VALUES (?, ?, ?, ?)"
      ).bind(visitorId, productId, day, new Date().toISOString()).run();
      const row = await env.VISITS_DB.prepare(
        "SELECT COUNT(*) AS count FROM product_views WHERE product_id = ?"
      ).bind(productId).first();
      return visitJson({ ok: true, productId, total: Number(row && row.count) || 0 }, 201, request);
    }

    if (request.method !== "GET") {
      return new Response(JSON.stringify({ error: "Method not allowed." }), {
        status: 405,
        headers: { ...visitCorsHeaders(request), allow: "GET, POST, OPTIONS" }
      });
    }

    const url = new URL(request.url);
    const productId = String(url.searchParams.get("productId") || "").replace(/[^A-Za-z0-9_-]/g, "").slice(0, 80);
    const topRaw = url.searchParams.get("top");
    const from = url.searchParams.get("from") || "";
    const to = url.searchParams.get("to") || "";

    if (productId) {
      const row = await env.VISITS_DB.prepare(
        "SELECT COUNT(*) AS count FROM product_views WHERE product_id = ?"
      ).bind(productId).first();
      return visitJson({ productId, total: Number(row && row.count) || 0 }, 200, request);
    }

    if (from || to) {
      if (!validVisitDay(from) || !validVisitDay(to) || from > to) {
        return visitJson({ error: "Invalid date range." }, 400, request);
      }
      const result = await env.VISITS_DB.prepare(
        "SELECT product_id AS productId, COUNT(*) AS total FROM product_views WHERE visit_day >= ? AND visit_day <= ? GROUP BY product_id ORDER BY total DESC"
      ).bind(from, to).all();
      return visitJson({ items: (result.results || []).map(row => ({
        productId: String(row.productId), total: Number(row.total) || 0
      })) }, 200, request);
    }

    if (topRaw !== null) {
      const top = Math.max(1, Math.min(50, Number.parseInt(topRaw, 10) || 10));
      const result = await env.VISITS_DB.prepare(
        "SELECT product_id AS productId, COUNT(*) AS total FROM product_views GROUP BY product_id ORDER BY total DESC LIMIT ?"
      ).bind(top).all();
      return visitJson({ items: (result.results || []).map(row => ({
        productId: String(row.productId), total: Number(row.total) || 0
      })) }, 200, request);
    }

    return visitJson({ items: [] }, 200, request);
  } catch (error) {
    console.error("Product view counter failed:", error);
    return visitJson({ error: "تعذر تحميل مشاهدات المنتجات حاليًا." }, 503, request);
  }
}



async function handleAdminCatalogProduct(request, env, url) {
  const json = (data, status=200) => new Response(JSON.stringify(data), {status, headers:{"content-type":"application/json; charset=utf-8","cache-control":"no-store"}});
  if (request.method !== "POST") return json({error:"Method not allowed"},405);
  const authHeader = request.headers.get("Authorization") || "";
  const tokenMatch = authHeader.match(/^Bearer\\s+(.+)$/i);
  if (!tokenMatch) return json({error:"يلزم تسجيل الدخول بحساب الإدارة."},401);
  let verified;
  try {
    const lookup = await fetch("https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=" + FIREBASE_WEB_API_KEY, {
      method:"POST", headers:{"content-type":"application/json"}, body:JSON.stringify({idToken:tokenMatch[1]})
    });
    if (!lookup.ok) return json({error:"تعذر التحقق من جلسة الإدارة."},401);
    const payload = await lookup.json();
    verified = payload.users && payload.users[0];
  } catch (_) { return json({error:"تعذر التحقق من جلسة الإدارة."},503); }
  const email = String(verified && verified.email || "").toLowerCase();
  const google = Array.isArray(verified && verified.providerUserInfo) && verified.providerUserInfo.some(p => p.providerId === "google.com");
  if (!verified || !["elgoharemahmoud@gmail.com","ahmedelgohare90@gmail.com"].includes(email) || !(verified.emailVerified === true || google)) {
    return json({error:"غير مصرح بهذا الحساب."},403);
  }
  let body;
  try { body = await request.json(); } catch (_) { return json({error:"بيانات غير صالحة."},400); }
  const product = body && body.product;
  const id = String(product && (product._docId || product.id) || "").trim();
  if (!product || typeof product !== "object" || !id || id.length > 120 || !String(product.name || "").trim()) {
    return json({error:"بيانات المنتج غير مكتملة."},400);
  }
  if (JSON.stringify(product).length > 450000) return json({error:"بيانات المنتج أكبر من المسموح."},413);
  try {
    let catalog = await readD1Catalog(env);
    if (!catalog) catalog = {products:await loadProducts(env.FIRESTORE_API_KEY || FIREBASE_WEB_API_KEY, env)};
    const products = catalog.products.filter(p => String(p._docId || p.id) !== id);
    products.push(Object.assign({}, product, {_docId:id}));
    products.sort((a,b) => String(a.name || "").localeCompare(String(b.name || ""), "ar"));
    await writeD1Catalog(env, products);
    const cache = caches.default;
    const keys = [
      new Request(url.origin + "/api/catalog"),
      new Request(url.origin + "/api/catalog?__catalog_stale=1"),
      new Request(url.origin + "/ai-catalog.html"),
      new Request(SITE + "/__internal/products-catalog-v2"),
      new Request(SITE + "/__internal/products-catalog-stale-v2")
    ];
    await Promise.all(keys.map(key => cache.delete(key)));
    return json({ok:true, productId:id, catalogCount:products.length},200);
  } catch (error) {
    console.error("Admin catalog sync failed", safeErrorMessage(error));
    return json({error:"تم حفظ المنتج، لكن تعذر تحديث نسخة الكتالوج السريعة."},503);
  }
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname.startsWith("/go/")) {
      let id = "";
      try { id = decodeURIComponent(url.pathname.slice(4)); } catch (_) {}
      if (!id || id.length > 120 || id.includes("/") || id === "." || id === "..") {
        return new Response("QR link not valid", {status:404, headers:{"content-type":"text/plain; charset=utf-8","cache-control":"no-store"}});
      }
      const target = new URL("/product.html", url.origin);
      target.searchParams.set("id", id);
      return new Response(null, {status:302, headers:{"location":target.toString(),"cache-control":"no-store"}});
    }
    if (url.pathname.startsWith("/img/")) {
      let imageId = "";
      try { imageId = decodeURIComponent(url.pathname.slice(5)); } catch (_) {}
      if (!imageId || imageId.includes("/")) return new Response("Image not found", {status:404, headers:{"content-type":"text/plain; charset=utf-8","x-robots-tag":"noindex"}});
      return handleProductImage(request, env, imageId);
    }
    if (url.pathname === "/fb-product-image") {
      const imageId = url.searchParams.get("id") || "";
      return handleProductImage(request, env, imageId);
    }
    if (url.pathname === "/product") return handleProductPage(request, env);
    if (url.pathname === "/offers-share") return handleOffersShare(request, env);
    if (url.pathname === "/sitemap.xml") {
      try {
        const xml = await renderProductSitemap(env.FIRESTORE_API_KEY || FIREBASE_WEB_API_KEY, env);
        return new Response(xml, {status:200, headers:{
          "content-type":"application/xml; charset=utf-8",
          "cache-control":"public, max-age=300, s-maxage=1800, stale-while-revalidate=3600",
          "x-content-type-options":"nosniff"
        }});
      } catch (error) {
        console.error("Product sitemap generation failed", {name:error && error.name || "Error", message:safeErrorMessage(error)});
        // Reuse the already cached public catalog response before failing the sitemap.
        try {
          const cache = caches.default;
          const catalogKeys = [
            new Request(url.origin + "/api/catalog"),
            new Request(url.origin + "/api/catalog?__catalog_stale=1")
          ];
          for (const key of catalogKeys) {
            const cachedCatalog = await cache.match(key);
            if (!cachedCatalog) continue;
            const payload = await cachedCatalog.json();
            const products = Array.isArray(payload) ? payload : payload && payload.products;
            if (!Array.isArray(products) || !products.length) continue;
            await writeD1Catalog(env, products).catch(writeError => console.warn("Sitemap catalog cache seed failed", safeErrorMessage(writeError)));
            const xml = buildProductSitemap(products);
            return new Response(xml, {status:200, headers:{
              "content-type":"application/xml; charset=utf-8",
              "cache-control":"public, max-age=300, s-maxage=1800, stale-while-revalidate=3600",
              "x-content-type-options":"nosniff",
              "x-sitemap-source":"cached-catalog-fallback"
            }});
          }
        } catch (fallbackError) {
          console.error("Sitemap cached catalog fallback failed", safeErrorMessage(fallbackError));
        }
        return new Response("Sitemap temporarily unavailable", {status:503, headers:{
          "content-type":"text/plain; charset=utf-8",
          "cache-control":"no-store"
        }});
      }
    }
    if (url.pathname === "/api/visit-counts") return handleVisitCounts(request, env);
    if (url.pathname === "/api/product-view-count") return handleProductViewCount(request, env);
    if (url.pathname === "/api/traffic-source") return handleTrafficSource(request, env);
    if (url.pathname === "/api/store-events") return handleStoreEvents(request, env);
    if (url.pathname === "/api/admin/catalog-product") return handleAdminCatalogProduct(request, env, url);
    if (url.pathname === "/api/catalog") {
      const cacheKey = new Request(url.origin + url.pathname, {method:"GET"});
      const staleKey = new Request(url.origin + url.pathname + "?__catalog_stale=1", {method:"GET"});
      const cache = caches.default;
      const cached = await cache.match(cacheKey);
      if (cached) return cached;

      try {
        const products = await loadProducts(env.FIRESTORE_API_KEY || FIREBASE_WEB_API_KEY, env);
        const payload = {products, updatedAt:Date.now()};
        const response = new Response(JSON.stringify(payload), {status:200, headers:{
          "content-type":"application/json; charset=utf-8",
          "cache-control":"public, max-age=30, s-maxage=60, stale-while-revalidate=120",
          "x-content-type-options":"nosniff"
        }});
        await cache.put(cacheKey, response.clone());
        const staleResponse = new Response(JSON.stringify(payload), {status:200, headers:{
          "content-type":"application/json; charset=utf-8",
          "cache-control":"public, max-age=86400, s-maxage=86400",
          "x-content-type-options":"nosniff"
        }});
        await cache.put(staleKey, staleResponse);
        return response;
      } catch (error) {
        console.error("Catalog API refresh failed", {name:error && error.name || "Error", message:safeErrorMessage(error)});
        const stale = await cache.match(staleKey);
        if (stale) {
          return new Response(await stale.text(), {status:200, headers:{
            "content-type":"application/json; charset=utf-8",
            "cache-control":"no-store",
            "x-catalog-stale":"1",
            "x-content-type-options":"nosniff"
          }});
        }
        return new Response(JSON.stringify({error:"تعذر تحميل المنتجات مؤقتًا."}), {status:503, headers:{
          "content-type":"application/json; charset=utf-8",
          "cache-control":"no-store"
        }});
      }
    }
    if (url.pathname === "/ai-catalog.html") {
      const cacheKey = new Request(url.origin + url.pathname, {method:"GET"});
      const staleKey = new Request(url.origin + url.pathname + "?__catalog_stale=1", {method:"GET"});
      const cache = caches.default;
      const cached = await cache.match(cacheKey);
      if (cached) return cached;

      try {
        const products = await loadProducts(env.FIRESTORE_API_KEY || FIREBASE_WEB_API_KEY, env);
        const html = render(products);
        const response = new Response(html, {status:200, headers:{
          "content-type":"text/html; charset=utf-8",
          "cache-control":"public, max-age=300, s-maxage=300, stale-while-revalidate=600",
          "x-content-type-options":"nosniff"
        }});
        await cache.put(cacheKey, response.clone());
        const staleResponse = new Response(html, {status:200, headers:{
          "content-type":"text/html; charset=utf-8",
          "cache-control":"public, max-age=86400, s-maxage=86400",
          "x-content-type-options":"nosniff"
        }});
        await cache.put(staleKey, staleResponse);
        return response;
      } catch (error) {
        console.error("AI catalog server render failed", {name:error && error.name || "Error", message:safeErrorMessage(error)});
        const stale = await cache.match(staleKey);
        if (stale) {
          const staleHtml = await stale.text();
          const notice = '<p class="status">تنبيه: نعرض آخر نسخة محفوظة من الكتالوج مؤقتًا بسبب تعذر تحديث البيانات الآن.</p>';
          const html = staleHtml.replace('<main class="wrap">', '<main class="wrap">' + notice);
          return new Response(html, {status:200, headers:{
            "content-type":"text/html; charset=utf-8",
            "cache-control":"no-store",
            "x-content-type-options":"nosniff"
          }});
        }
        return new Response('<!doctype html><html lang="ar" dir="rtl"><meta charset="utf-8"><title>كتالوج الدولي</title><h1>كتالوج الدولي</h1><p>تعذر تحميل بيانات المنتجات مؤقتًا. حاول مرة أخرى بعد قليل.</p></html>', {status:503, headers:{"content-type":"text/html; charset=utf-8","cache-control":"no-store"}});
      }
    }
    return env.ASSETS.fetch(request);
  }
};
