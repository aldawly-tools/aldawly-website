const PROJECT_ID = "wurth-29a1b";
const SITE = "https://aldawly-website.pages.dev";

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
async function loadProducts(apiKey) {
  if (!apiKey) throw new Error("Missing FIRESTORE_API_KEY secret");
  let url = new URL("https://firestore.googleapis.com/v1/projects/" + PROJECT_ID + "/databases/(default)/documents/products");
  url.searchParams.set("pageSize", "1000");
  url.searchParams.set("key", apiKey);
  const products = [];
  for (let page = 0; page < 10 && url; page++) {
    const response = await fetch(url.toString(), {headers:{"Accept":"application/json"}, cf:{cacheTtl:30, cacheEverything:true}});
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
    if (url) {
      url.searchParams.set("pageSize", "1000");
      url.searchParams.set("key", apiKey);
      url.searchParams.set("pageToken", payload.nextPageToken);
    }
  }
  return products.sort((a,b) => String(a.name).localeCompare(String(b.name), "ar"));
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
function replaceMeta(html, selector, attribute, content) {
  const safe = esc(content);
  const re = new RegExp("<meta\\s+" + selector + "=[\"']" + attribute + "[\"'][^>]*>", "i");
  const tag = '<meta ' + selector + '="' + attribute + '" content="' + safe + '">';
  return re.test(html) ? html.replace(re, tag) : html.replace("</head>", tag + "</head>");
}
function renderProductPage(template, product) {
  const name = String(product.name || "منتج من الدولي").trim();
  const description = String(product.desc || product.specs || "تفاصيل المنتج ومواصفاته من متجر الدولي للعدد الأصلية والمستوردة.").trim().slice(0, 300);
  const brand = product.brand || product.brandName || product.manufacturer || "";
  const images = productImages(product);
  const canonical = SITE + "/product?id=" + encodeURIComponent(String(product.id));
  const current = pricing(product, Date.now()).current;
  const schema = {
    "@context":"https://schema.org",
    "@type":"Product",
    "name":name,
    "description":description,
    "url":canonical,
    "image":images.length ? images : undefined,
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
    const products = await loadProducts(env.FIRESTORE_API_KEY);
    const product = products.find(item => String(item.id) === String(id));
    if (!product) return new Response("Product not found", {status:404, headers:{"content-type":"text/plain; charset=utf-8","x-robots-tag":"noindex"}});
    const assetUrl = new URL("/product.html", url.origin);
    assetUrl.searchParams.set("id", id);
    const assetResponse = await env.ASSETS.fetch(new Request(assetUrl.toString(), {method:"GET", headers:request.headers}));
    if (!assetResponse.ok) return assetResponse;
    const html = renderProductPage(await assetResponse.text(), product);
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
async function renderProductSitemap(apiKey) {
  const products = await loadProducts(apiKey);
  const fixed = [
    SITE + "/",
    SITE + "/products.html",
    SITE + "/ai-catalog.html",
    SITE + "/advisor.html"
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

  const day = new URL(request.url).searchParams.get("day") || "";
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


async function handleVoiceSession(request, env) {
  const allowedOrigins = new Set(["https://aldawly-website.pages.dev","https://aldawlytools.com.eg","https://www.aldawlytools.com.eg"]);
  const origin = request.headers.get("Origin") || "";
  const headers = {"content-type":"application/json; charset=utf-8","cache-control":"no-store, no-cache, must-revalidate","pragma":"no-cache","vary":"Origin","x-content-type-options":"nosniff"};
  if (!allowedOrigins.has(origin)) return new Response(JSON.stringify({error:"Origin not allowed."}), {status:403,headers});
  if (request.method !== "POST") return new Response(JSON.stringify({error:"Method not allowed."}), {status:405,headers:{...headers,allow:"POST"}});
  if (!env.OPENAI_API_KEY) return new Response(JSON.stringify({error:"Voice service is not configured. Add OPENAI_API_KEY as a server secret."}), {status:503,headers});
  const instructions = [
    "أنت مساعد الدولي الذكي، مساعد متجر الدولي للعدد والأدوات في مصر.",
    "تحدث دائمًا بالعربية المصرية الطبيعية وبأسلوب ودود وواضح، واجعل إجاباتك الصوتية مختصرة ومفيدة.",
    "أجب أيضًا عن الأسئلة العامة بأمانة. إذا لم تعرف معلومة فقل ذلك بوضوح.",
    "عندما يسأل المستخدم عن منتج أو سعر أو ماركة أو مواصفات أو توافر في متجر الدولي، استخدم أداة search_store_products أولًا. لا تخمّن الأسعار أو المخزون أو المواصفات.",
    "اعرض النتائج المطابقة فقط، واذكر السعر كما ورد في كتالوج المتجر. إذا لم يظهر سعر فقل السعر عند الاستفسار. لا تعتبر وجود المنتج في الكتالوج تأكيدًا للمخزون الفعلي.",
    "إذا وجدت منتجًا مناسبًا، اذكر اسمه وسعره ورابط صفحته. إذا كانت عبارة البحث غامضة، اسأل سؤالًا توضيحيًا قصيرًا بدل التخمين.",
    "لا تطلب بيانات دفع أو كلمات مرور أو معلومات حساسة."
  ].join(" ");
  const payload = {
    expires_after:{anchor:"created_at",seconds:600},
    session:{
      type:"realtime",model:"gpt-realtime-2.1",instructions,
      audio:{input:{turn_detection:{type:"server_vad"}},output:{voice:"marin"}},
      tools:[{type:"function",name:"search_store_products",description:"ابحث في كتالوج منتجات الدولي الحالي عن المنتجات والأسعار والماركات والأكواد. استخدمها قبل الإجابة عن أي سؤال متعلق بمنتجات المتجر.",parameters:{type:"object",properties:{query:{type:"string",description:"اسم المنتج أو الماركة أو الكود المطلوب البحث عنه"}},required:["query"],additionalProperties:false}}],
      tool_choice:"auto"
    }
  };
  try {
    const response = await fetch("https://api.openai.com/v1/realtime/client_secrets",{method:"POST",headers:{"Authorization":"Bearer "+env.OPENAI_API_KEY,"Content-Type":"application/json"},body:JSON.stringify(payload)});
    const data = await response.json().catch(()=>({}));
    if (!response.ok || !data.value) { console.error("Voice client secret request failed:",response.status); return new Response(JSON.stringify({error:"تعذر تجهيز خدمة الصوت حاليًا."}),{status:502,headers}); }
    return new Response(JSON.stringify({value:data.value,expires_at:data.expires_at}),{status:200,headers});
  } catch (error) {
    console.error("Voice session setup failed:",safeErrorMessage(error));
    return new Response(JSON.stringify({error:"تعذر الاتصال بخدمة الصوت حاليًا."}),{status:502,headers});
  }
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname === "/api/voice-session") return handleVoiceSession(request, env);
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
    if (url.pathname === "/product") return handleProductPage(request, env);
    if (url.pathname === "/sitemap.xml") {
      try {
        const xml = await renderProductSitemap(env.FIRESTORE_API_KEY);
        return new Response(xml, {status:200, headers:{
          "content-type":"application/xml; charset=utf-8",
          "cache-control":"public, max-age=300, s-maxage=1800, stale-while-revalidate=3600",
          "x-content-type-options":"nosniff"
        }});
      } catch (error) {
        console.error("Product sitemap generation failed", {name:error && error.name || "Error", message:safeErrorMessage(error)});
        return new Response("Sitemap temporarily unavailable", {status:503, headers:{
          "content-type":"text/plain; charset=utf-8",
          "cache-control":"no-store"
        }});
      }
    }
    if (url.pathname === "/api/visit-counts") return handleVisitCounts(request, env);
    if (url.pathname === "/api/product-view-count") return handleProductViewCount(request, env);
    if (url.pathname === "/api/catalog") {
      const cacheKey = new Request(url.origin + url.pathname, {method:"GET"});
      const staleKey = new Request(url.origin + url.pathname + "?__catalog_stale=1", {method:"GET"});
      const cache = caches.default;
      const cached = await cache.match(cacheKey);
      if (cached) return cached;

      try {
        const products = await loadProducts(env.FIRESTORE_API_KEY);
        const payload = {products, updatedAt:Date.now()};
        const response = new Response(JSON.stringify(payload), {status:200, headers:{
          "content-type":"application/json; charset=utf-8",
          "cache-control":"public, max-age=60, s-maxage=300, stale-while-revalidate=600",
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
        const products = await loadProducts(env.FIRESTORE_API_KEY);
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
