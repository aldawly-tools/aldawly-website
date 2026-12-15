// Cloudflare Pages Function: POST /api/import-product-link
// Body: { "url": "https://shop.example/product/123" }
// Returns clean JSON with the product fields the page publishes, plus Arabic translation
// of the name, description and technical data. Nothing is invented: missing values are "".
//
// Auth: same Firebase login as the rest of /admin (Bearer ID token, verified with Google).
// Translation: uses an AI key from the environment if one is configured (OPENAI_API_KEY,
// ANTHROPIC_API_KEY, GEMINI_API_KEY/GOOGLE_API_KEY or GROQ_API_KEY), otherwise the keyless
// MyMemory API. If no translation is possible the original text is returned with a flag.

const MAX_BYTES = 2000000;
const MAX_REDIRECTS = 5;
const TIMEOUT_MS = 12000;
const UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36";
const FIREBASE_WEB_API_KEY = "AIzaSyBRkIA7yD9kYm9BKCdMDExvKtVDjsCMVY8";

export async function onRequestPost(context) {
  const { request, env } = context;
  const allowed = await authorized(request, env);
  if (!allowed) return json({ ok: false, error: "سجّل الدخول بحساب إدارة المتجر أولًا." }, 401);

  let payload = null;
  try {
    payload = await request.json();
  } catch (error) {
    return json({ ok: false, error: "صيغة الطلب غير صحيحة." }, 400);
  }
  const target = normalizeUrl(String((payload && payload.url) || "").trim());
  if (!target) return json({ ok: false, error: "الرابط غير صالح. لازم يبدأ بـ http:// أو https:// ويكون لينك منتج على النت." }, 400);

  let page;
  try {
    page = await fetchPage(target.toString());
  } catch (error) {
    return json({ ok: false, error: "تعذر فتح اللينك: " + (error && error.message ? error.message : "الموقع رفض الطلب.") }, 502);
  }

  if (looksBlocked(page.html)) {
    return json({ ok: false, error: "الموقع رفض الطلب بصفحة تحقق (Challenge Validation). افتح اللينك في المتصفح وابعت صورة المنتج بدل اللينك، أو جرّب لينك تاني." }, 422);
  }

  const product = extractProduct(page.html, page.finalUrl);
  const hasSignal = !!(product.price || product.description || product.images.length || product.specs.length || product.sku || product.gtin);
  if (!product.name && !hasSignal) {
    return json({ ok: false, error: "الصفحة اتفتحت بس مفيش بيانات منتج واضحة فيها." }, 422);
  }
  if (!hasSignal) {
    return json({ ok: false, error: "الصفحة فيها عنوان بس من غير بيانات منتج (سعر أو وصف أو صورة). جرّب لينك المنتج نفسه." }, 422);
  }

  const translated = await translateProduct(product, env);
  return json({
    ok: true,
    url: target.toString(),
    finalUrl: page.finalUrl,
    product: translated.product,
    translation: { ok: translated.ok, provider: translated.provider, error: translated.error || "" }
  }, 200);
}

export async function onRequestGet() {
  return json({ ok: false, error: "استخدم POST مع { url }." }, 405);
}

/* ------------------------------- auth ------------------------------- */

/* Only the shop owner's two accounts. A valid session is not enough: this route spends the
   translation quota and fetches whatever URL it is handed. */
const OWNER_EMAILS = new Set(["elgoharemahmoud@gmail.com", "ahmedelgohare90@gmail.com"]);

async function authorized(request, env) {
  const header = request.headers.get("Authorization") || "";
  const token = header.replace(/^Bearer\s+/i, "").trim();
  if (!token) return false;
  const key = env.FIREBASE_WEB_API_KEY || FIREBASE_WEB_API_KEY;
  try {
    const response = await fetch("https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=" + encodeURIComponent(key), {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ idToken: token }),
      signal: timeoutSignal(8000)
    });
    if (!response.ok) return false;
    const data = await response.json().catch(function () { return null; });
    const user = data && Array.isArray(data.users) ? data.users[0] : null;
    const email = String((user && user.email) || "").toLowerCase();
    return !!(email && OWNER_EMAILS.has(email));
  } catch (error) {
    // Fail closed: if the login cannot be verified, refuse the request.
    return false;
  }
}

/* ------------------------------- fetch ------------------------------ */

function timeoutSignal(ms) {
  try {
    return AbortSignal.timeout(ms);
  } catch (error) {
    const controller = new AbortController();
    setTimeout(function () { controller.abort(); }, ms);
    return controller.signal;
  }
}

function normalizeUrl(input) {
  let parsed;
  try {
    parsed = new URL(input);
  } catch (error) {
    return null;
  }
  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") return null;
  const host = parsed.hostname.toLowerCase();
  if (!host) return null;
  if (host === "localhost" || host.endsWith(".localhost") || host.endsWith(".local") || host.endsWith(".internal") || host.endsWith(".home.arpa")) return null;
  if (parsed.port && parsed.port !== "80" && parsed.port !== "443") return null;
  if (isPrivateHost(host)) return null;
  return parsed;
}

function isPrivateHost(host) {
  const ipv4 = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.exec(host);
  if (ipv4) {
    const a = Number(ipv4[1]);
    const b = Number(ipv4[2]);
    if (a === 0 || a === 10 || a === 127) return true;
    if (a === 169 && b === 254) return true;
    if (a === 172 && b >= 16 && b <= 31) return true;
    if (a === 192 && b === 168) return true;
    if (a === 100 && b >= 64 && b <= 127) return true;
    if (a >= 224) return true;
    return false;
  }
  if (host.indexOf(":") >= 0) {
    const plain = host.replace(/^\[|\]$/g, "");
    if (plain === "::" || plain === "::1") return true;
    if (/^f[cd]/i.test(plain)) return true;
    if (/^fe[89ab]/i.test(plain)) return true;
    if (/^::ffff:/i.test(plain)) return true;
    return false;
  }
  return false;
}

async function fetchPage(startUrl) {
  let current = startUrl;
  for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
    const response = await fetch(current, {
      redirect: "manual",
      headers: {
        "User-Agent": UA,
        "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
        "Accept-Language": "en-US,en;q=0.9,ar;q=0.8"
      },
      signal: timeoutSignal(TIMEOUT_MS)
    });
    if (response.status >= 300 && response.status < 400) {
      const location = response.headers.get("location");
      if (!location) throw new Error("الموقع حوّل الصفحة بدون عنوان.");
      const next = new URL(location, current);
      if (!normalizeUrl(next.toString())) throw new Error("الموقع حوّل الطلب لعنوان غير مسموح.");
      current = next.toString();
      continue;
    }
    if (!response.ok) throw new Error("الموقع رجّع خطأ " + response.status + ".");
    const type = String(response.headers.get("content-type") || "").toLowerCase();
    if (type && type.indexOf("html") < 0 && type.indexOf("xml") < 0 && type.indexOf("text/plain") < 0) {
      throw new Error("اللينك مش صفحة منتج (نوع الملف: " + type + ").");
    }
    const html = await readCapped(response);
    return { html: html, finalUrl: current };
  }
  throw new Error("الموقع حوّل الطلب مرات كتير.");
}

async function readCapped(response) {
  const reader = response.body && response.body.getReader ? response.body.getReader() : null;
  if (!reader) {
    const text = await response.text();
    return text.slice(0, MAX_BYTES);
  }
  const decoder = new TextDecoder("utf-8");
  let received = 0;
  let out = "";
  while (true) {
    const chunk = await reader.read();
    if (chunk.done) break;
    received += chunk.value.byteLength;
    out += decoder.decode(chunk.value, { stream: true });
    if (received >= MAX_BYTES) {
      try { await reader.cancel(); } catch (error) { /* ignore */ }
      break;
    }
  }
  out += decoder.decode();
  return out;
}

/* ---------------------------- extraction ---------------------------- */

function extractProduct(html, finalUrl) {
  const ld = collectJsonLd(html);
  const productNode = pickProductNode(ld);
  const meta = collectMeta(html);

  const name = firstText([
    productNode && productNode.name,
    meta["og:title"],
    meta["twitter:title"],
    firstHeading(html)
  ]);

  const brand = firstText([brandOf(productNode), meta["product:brand"], meta["og:site_name"]]);

  const sku = firstText([
    productNode && productNode.sku,
    productNode && productNode.mpn,
    productNode && productNode.productID,
    meta["product:retailer_item_id"]
  ]);

  const gtin = firstText([
    productNode && productNode.gtin13,
    productNode && productNode.gtin,
    productNode && productNode.gtin12,
    productNode && productNode.ean
  ]);

  const offer = offersOf(productNode);
  const price = firstText([offer && offer.price, offer && offer.lowPrice, meta["product:price:amount"], meta["og:price:amount"]]);
  const currency = firstText([offer && offer.priceCurrency, meta["product:price:currency"], meta["og:price:currency"]]);

  const ldDescription = cleanText(productNode && productNode.description);
  const htmlDescription = findHtmlDescription(html);
  const metaDescription = cleanText(meta["og:description"] || meta["description"] || "");
  let description = "";
  const candidates = [htmlDescription, ldDescription, metaDescription].filter(Boolean);
  candidates.forEach(function (candidate) {
    if (candidate.length > description.length + 40) description = candidate;
  });
  if (!description) description = candidates[0] || "";

  const images = collectImages(productNode, meta, html, finalUrl);
  const specs = collectSpecs(html, productNode);

  return {
    name: truncate(name, 200),
    brand: truncate(brand, 80),
    sku: truncate(sku, 60),
    gtin: truncate(gtin, 40),
    price: truncate(price, 30),
    currency: truncate(currency, 10),
    description: truncate(description, 4000),
    specs: specs,
    images: images,
    sourceUrl: finalUrl
  };
}

function collectJsonLd(html) {
  const nodes = [];
  const blocks = html.match(/<script[^>]+type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi) || [];
  blocks.forEach(function (block) {
    const inner = block.replace(/^[\s\S]*?>/, "").replace(/<\/script>$/i, "").trim();
    if (!inner) return;
    let parsed = null;
    try {
      parsed = JSON.parse(inner);
    } catch (error) {
      try {
        parsed = JSON.parse(inner.replace(/[\u0000-\u001f]+/g, " "));
      } catch (secondError) {
        return;
      }
    }
    flattenNodes(parsed, nodes);
  });
  return nodes;
}

function flattenNodes(value, out) {
  if (!value) return;
  if (Array.isArray(value)) {
    value.forEach(function (item) { flattenNodes(item, out); });
    return;
  }
  if (typeof value !== "object") return;
  out.push(value);
  Object.keys(value).forEach(function (key) {
    if (key === "@context") return;
    flattenNodes(value[key], out);
  });
}

function typeOf(node) {
  const type = node && node["@type"];
  if (Array.isArray(type)) return type.map(function (item) { return String(item).toLowerCase(); });
  return [String(type || "").toLowerCase()];
}

function pickProductNode(nodes) {
  const products = nodes.filter(function (node) {
    const types = typeOf(node);
    return types.indexOf("product") >= 0 || types.indexOf("productgroup") >= 0;
  });
  if (!products.length) return null;
  const withPrice = products.filter(function (node) { return !!(offersOf(node) && (offersOf(node).price || offersOf(node).lowPrice)); });
  const withImage = products.filter(function (node) { return !!(node.image); });
  return withPrice[0] || withImage[0] || products[0];
}

function offersOf(node) {
  if (!node || !node.offers) return null;
  const offers = Array.isArray(node.offers) ? node.offers[0] : node.offers;
  return offers && typeof offers === "object" ? offers : null;
}

function brandOf(node) {
  if (!node || !node.brand) return "";
  if (typeof node.brand === "string") return node.brand;
  if (typeof node.brand === "object") return String(node.brand.name || "");
  return "";
}

function collectMeta(html) {
  const meta = {};
  const tags = html.match(/<meta\b[^>]*>/gi) || [];
  tags.forEach(function (tag) {
    const key = /(?:property|name|itemprop)\s*=\s*["']([^"']+)["']/i.exec(tag);
    const content = /content\s*=\s*["']([\s\S]*?)["']/i.exec(tag);
    if (!key || !content) return;
    const name = key[1].toLowerCase();
    if (!(name in meta)) meta[name] = decodeEntities(content[1]);
  });
  const titleTag = /<title[^>]*>([\s\S]*?)<\/title>/i.exec(html);
  if (titleTag) meta.title = decodeEntities(titleTag[1]).trim();
  return meta;
}

function firstHeading(html) {
  const match = /<h1\b[^>]*>([\s\S]*?)<\/h1>/i.exec(html);
  return match ? cleanText(match[1]) : "";
}

function stripSiteName(title) {
  if (!title) return "";
  return title.split(/\s+[|\u2013\u2014-]\s+/)[0].trim();
}

function collectImages(productNode, meta, html, finalUrl) {
  const found = [];
  function push(value) {
    if (!value) return;
    const list = Array.isArray(value) ? value : [value];
    list.forEach(function (item) {
      if (!item) return;
      const raw = typeof item === "string" ? item : (item.url || item.contentUrl || "");
      if (!raw) return;
      let absolute;
      try {
        absolute = new URL(raw, finalUrl).toString();
      } catch (error) {
        return;
      }
      if (!/^https?:/i.test(absolute)) return;
      if (isJunkImage(absolute)) return;
      const key = imageKey(absolute);
      const duplicate = found.some(function (existing) { return imageKey(existing) === key; });
      if (!duplicate) found.push(absolute);
    });
  }

  push(productNode && productNode.image);
  push(meta["og:image:secure_url"]);
  push(meta["og:image"]);
  push(meta["twitter:image"]);

  const imgTags = html.match(/<img\b[^>]*>/gi) || [];
  imgTags.forEach(function (tag) {
    const src = /(?:data-src|data-original|data-zoom-image|srcset|src)\s*=\s*["']([^"'\s]+)/i.exec(tag);
    if (!src) return;
    push(src[1]);
  });

  return found.slice(0, 5);
}

function isJunkImage(url) {
  const lower = url.toLowerCase();
  if (/\.svg(\?|$)/.test(lower)) return true;
  if (/(logo|icon|sprite|placeholder|spinner|loading|favicon|avatar|badge|payment|flag|banner|header|footer|social)/.test(lower)) return true;
  if (/shopify/i.test(lower) && !/\/products\//i.test(lower)) return true;
  if (/(\/|\b)(1x1|pixel|blank|transparent)\.(gif|png)/.test(lower)) return true;
  const small = /[_\-](\d{1,3})x\d{1,3}/.exec(lower) || /\/(\d{1,3})px\//.exec(lower);
  if (small && Number(small[1]) < 300) return true;
  return false;
}

function imageKey(url) {
  return String(url).split("?")[0].toLowerCase()
    .replace(/[_\-]\d+x\d+(_crop_center|_grande|_large|_medium|_small|_compact)?(?=\.[a-z]{2,4}$)/, "")
    .replace(/\/\d+px\//, "/");
}

function looksBlocked(html) {
  const title = (/<title[^>]*>([\s\S]*?)<\/title>/i.exec(html) || [])[1] || "";
  const head = html.slice(0, 20000);
  const marker = /(challenge validation|access denied|just a moment|attention required|verify you are human|are you a robot|captcha|cf-browser-verification|ddos protection|request unsuccessful|pardon our interruption|enable javascript and cookies to continue)/i.test(title + " " + head);
  if (!marker) return false;
  if (/"[@]type"\s*:\s*"?\s*(Product|ProductGroup)/i.test(html)) return false;
  return htmlToText(html).length < 4000;
}

function findHtmlDescription(html) {
  const patterns = [
    /<(?:div|section|article)\b[^>]*(?:id|class)\s*=\s*["'][^"']*(?:product[-_]?description|product[-_]?details|productdescription|product-details)[^"']*["'][^>]*>([\s\S]{40,6000}?)<\/(?:div|section|article)>/i,
    /<(?:div|section)\b[^>]*(?:id|class)\s*=\s*["'][^"']*(?:description|details|desc)[^"']*["'][^>]*>([\s\S]{40,4000}?)<\/(?:div|section)>/i
  ];
  for (let index = 0; index < patterns.length; index++) {
    const match = patterns[index].exec(html);
    if (!match) continue;
    const text = htmlToText(match[1]);
    if (text.length >= 40) return truncate(text, 4000);
  }
  return "";
}

function collectSpecs(html, productNode) {
  const pairs = [];
  const seen = Object.create(null);

  function add(label, value) {
    const cleanLabel = cleanText(label);
    const cleanValue = cleanText(value);
    if (!cleanLabel || !cleanValue) return;
    if (cleanLabel.length > 60 || cleanValue.length > 240) return;
    if (/^(price|preis|quantity|menge|total|subtotal|add to|in den|sku|art\.?-?no\.?|artikelnummer)$/i.test(cleanLabel)) return;
    const key = cleanLabel.toLowerCase();
    if (seen[key]) return;
    seen[key] = true;
    pairs.push({ label: cleanLabel, value: cleanValue });
  }

  const tables = html.match(/<table\b[^>]*>[\s\S]*?<\/table>/gi) || [];
  tables.forEach(function (table) {
    const rows = table.match(/<tr\b[^>]*>[\s\S]*?<\/tr>/gi) || [];
    rows.forEach(function (row) {
      const cells = [];
      const cellRe = /<(th|td)\b[^>]*>([\s\S]*?)<\/\1>/gi;
      let cell;
      while ((cell = cellRe.exec(row))) cells.push(cell[2]);
      if (cells.length >= 2) add(cells[0], cells[1]);
    });
  });

  const dlBlocks = html.match(/<dl\b[^>]*>[\s\S]*?<\/dl>/gi) || [];
  dlBlocks.forEach(function (block) {
    const items = block.match(/<dt\b[^>]*>([\s\S]*?)<\/dt>\s*<dd\b[^>]*>([\s\S]*?)<\/dd>/gi) || [];
    items.forEach(function (pair) {
      const parts = /<dt\b[^>]*>([\s\S]*?)<\/dt>\s*<dd\b[^>]*>([\s\S]*?)<\/dd>/i.exec(pair);
      if (parts) add(parts[1], parts[2]);
    });
  });

  if (productNode && Array.isArray(productNode.additionalProperty)) {
    productNode.additionalProperty.forEach(function (prop) {
      if (!prop) return;
      add(prop.name, prop.value);
    });
  }

  return pairs.slice(0, 20);
}

function htmlToText(html) {
  let text = String(html || "");
  text = text.replace(/<script[\s\S]*?<\/script>/gi, " ").replace(/<style[\s\S]*?<\/style>/gi, " ");
  text = text.replace(/<li\b[^>]*>/gi, "\n\u2022 ");
  text = text.replace(/<\/(p|div|h1|h2|h3|h4|h5|li|tr|section|article)>/gi, "\n");
  text = text.replace(/<br\s*\/?>/gi, "\n");
  text = text.replace(/<[^>]+>/g, " ");
  text = decodeEntities(text);
  const lines = text.split(/\n/).map(function (line) {
    return line.replace(/[ \t\u00a0]+/g, " ").trim();
  }).filter(Boolean);
  const merged = [];
  lines.forEach(function (line) {
    const previous = merged[merged.length - 1];
    if (previous && /^[\u2022\-\*]$/.test(previous)) {
      merged[merged.length - 1] = previous + " " + line;
      return;
    }
    merged.push(line);
  });
  return merged.join("\n");
}

function cleanText(value) {
  if (value === null || value === undefined) return "";
  if (typeof value === "object") return "";
  return htmlToText(String(value)).replace(/\n+/g, "\n").trim();
}

function firstText(values) {
  for (let index = 0; index < values.length; index++) {
    const value = values[index];
    if (value === null || value === undefined) continue;
    const text = typeof value === "object" ? "" : String(value).trim();
    if (text) return text;
  }
  return "";
}

function truncate(value, max) {
  const text = String(value || "");
  return text.length > max ? text.slice(0, max).trim() : text;
}

function decodeEntities(text) {
  return String(text || "")
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"')
    .replace(/&#0*39;|&apos;/gi, "'")
    .replace(/&#x([0-9a-f]+);/gi, function (match, hex) {
      try { return String.fromCodePoint(parseInt(hex, 16)); } catch (error) { return " "; }
    })
    .replace(/&#(\d+);/g, function (match, dec) {
      try { return String.fromCodePoint(Number(dec)); } catch (error) { return " "; }
    });
}

/* --------------------------- translation ---------------------------- */

async function translateProduct(product, env) {
  const name = product.name || "";
  const description = product.description || "";
  const specLines = (product.specs || []).map(function (item) { return item.label + ": " + item.value; });
  const specText = specLines.join("\n");

  if (!name && !description && !specText) {
    return { ok: true, provider: "", error: "", product: withArabic(product, "", "", []) };
  }

  const results = [];
  const nameResult = name ? await translateText(name, env) : { ok: true, text: "", provider: "" };
  results.push(nameResult);
  const descriptionResult = description ? await translateText(description, env) : { ok: true, text: "", provider: "" };
  results.push(descriptionResult);
  const specsResult = specText ? await translateText(specText, env) : { ok: true, text: "", provider: "" };
  results.push(specsResult);

  const ok = results.every(function (item) { return item.ok; });
  const provider = (results.find(function (item) { return item.ok && item.provider; }) || {}).provider || "";
  const error = ok ? "" : (results.find(function (item) { return !item.ok; }) || {}).error || "الترجمة غير متاحة.";

  let specsArabic = [];
  if (specsResult.ok && specsResult.text) {
    const lines = specsResult.text.split("\n").map(function (line) { return line.trim(); }).filter(Boolean);
    if (lines.length === specLines.length) {
      specsArabic = lines.map(function (line, index) {
        const split = /^([^:：]{1,60})[:：]\s*(.+)$/.exec(line);
        if (split) return { label: split[1].trim(), value: split[2].trim() };
        return { label: (product.specs[index] || {}).label || "", value: line };
      });
    } else {
      specsArabic = [];
      for (let index = 0; index < product.specs.length && index < 15; index++) {
        const item = product.specs[index];
        const labelResult = await translateText(item.label, env);
        const valueResult = await translateText(item.value, env);
        specsArabic.push({
          label: labelResult.ok && labelResult.text ? labelResult.text : item.label,
          value: valueResult.ok && valueResult.text ? valueResult.text : item.value
        });
      }
    }
  }

  return {
    ok: ok,
    provider: provider,
    error: error,
    product: withArabic(product, nameResult.ok ? nameResult.text : "", descriptionResult.ok ? descriptionResult.text : "", specsArabic)
  };
}

function withArabic(product, nameArabic, descriptionArabic, specsArabic) {
  return {
    name: product.name,
    nameArabic: nameArabic,
    brand: product.brand,
    sku: product.sku,
    gtin: product.gtin,
    price: product.price,
    currency: product.currency,
    description: product.description,
    descriptionArabic: descriptionArabic,
    specs: product.specs,
    specsArabic: specsArabic,
    images: product.images,
    sourceUrl: product.sourceUrl
  };
}

async function translateText(text, env) {
  const value = String(text || "").trim();
  if (!value) return { ok: true, text: "", provider: "" };
  const ai = aiProvider(env);
  if (ai) {
    try {
      const translated = await translateWithAi(value, ai, env);
      if (translated) return { ok: true, text: translated, provider: ai };
    } catch (error) {
      // fall through to the keyless translator
    }
  }
  try {
    const translated = await translateWithMyMemory(value);
    if (translated) return { ok: true, text: translated, provider: "mymemory" };
  } catch (error) {
    return { ok: false, text: "", provider: "", error: "الترجمة غير متاحة الآن: " + (error && error.message ? error.message : "خطأ غير معروف") };
  }
  return { ok: false, text: "", provider: "", error: "الترجمة غير متاحة الآن." };
}

function aiProvider(env) {
  if (env.OPENAI_API_KEY) return "openai";
  if (env.ANTHROPIC_API_KEY) return "anthropic";
  if (env.GEMINI_API_KEY || env.GOOGLE_API_KEY) return "gemini";
  if (env.GROQ_API_KEY) return "groq";
  return "";
}

const TRANSLATE_PROMPT = "Translate the product information below from English to Arabic for an Egyptian tools shop. Keep exactly one output line for every input line, keep any leading bullet character as it is, and translate product terms the way Egyptian tool shops write them. Output the translation only, with no notes.";

async function translateWithAi(text, provider, env) {
  if (provider === "openai" || provider === "groq") {
    const endpoint = provider === "openai"
      ? "https://api.openai.com/v1/chat/completions"
      : "https://api.groq.com/openai/v1/chat/completions";
    const key = provider === "openai" ? env.OPENAI_API_KEY : env.GROQ_API_KEY;
    const model = provider === "openai"
      ? (env.OPENAI_TRANSLATE_MODEL || "gpt-4o-mini")
      : (env.GROQ_TRANSLATE_MODEL || "llama-3.1-8b-instant");
    const response = await fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json", "Authorization": "Bearer " + key },
      body: JSON.stringify({
        model: model,
        temperature: 0.2,
        messages: [
          { role: "system", content: TRANSLATE_PROMPT },
          { role: "user", content: text }
        ]
      }),
      signal: timeoutSignal(20000)
    });
    if (!response.ok) throw new Error("AI " + response.status);
    const data = await response.json();
    const content = data && data.choices && data.choices[0] && data.choices[0].message && data.choices[0].message.content;
    return content ? String(content).trim() : "";
  }
  if (provider === "anthropic") {
    const response = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-api-key": env.ANTHROPIC_API_KEY,
        "anthropic-version": "2023-06-01"
      },
      body: JSON.stringify({
        model: env.ANTHROPIC_TRANSLATE_MODEL || "claude-3-5-haiku-latest",
        max_tokens: 2000,
        system: TRANSLATE_PROMPT,
        messages: [{ role: "user", content: text }]
      }),
      signal: timeoutSignal(20000)
    });
    if (!response.ok) throw new Error("AI " + response.status);
    const data = await response.json();
    const part = data && Array.isArray(data.content) && data.content.find(function (item) { return item.type === "text"; });
    return part && part.text ? String(part.text).trim() : "";
  }
  if (provider === "gemini") {
    const key = env.GEMINI_API_KEY || env.GOOGLE_API_KEY;
    const model = env.GEMINI_TRANSLATE_MODEL || "gemini-2.0-flash";
    const response = await fetch("https://generativelanguage.googleapis.com/v1beta/models/" + encodeURIComponent(model) + ":generateContent?key=" + encodeURIComponent(key), {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: TRANSLATE_PROMPT }] },
        contents: [{ role: "user", parts: [{ text: text }] }],
        generationConfig: { temperature: 0.2 }
      }),
      signal: timeoutSignal(20000)
    });
    if (!response.ok) throw new Error("AI " + response.status);
    const data = await response.json();
    const parts = data && data.candidates && data.candidates[0] && data.candidates[0].content && data.candidates[0].content.parts;
    return Array.isArray(parts) ? parts.map(function (item) { return item.text || ""; }).join("").trim() : "";
  }
  return "";
}

async function translateWithMyMemory(text) {
  const chunks = chunkText(text, 450).slice(0, 12);
  const parts = [];
  for (let index = 0; index < chunks.length; index++) {
    const chunk = chunks[index];
    const response = await fetch("https://api.mymemory.translated.net/get?q=" + encodeURIComponent(chunk) + "&langpair=en|ar", {
      signal: timeoutSignal(12000)
    });
    if (!response.ok) throw new Error("MyMemory " + response.status);
    const data = await response.json();
    const translated = data && data.responseData && data.responseData.translatedText;
    if (!translated) throw new Error("رد فارغ من المترجم");
    parts.push(decodeEntities(String(translated)).trim());
  }
  return parts.join("\n");
}

function chunkText(text, limit) {
  const lines = String(text || "").split("\n");
  const chunks = [];
  let current = "";
  lines.forEach(function (line) {
    const pieces = line.length > limit ? splitLongLine(line, limit) : [line];
    pieces.forEach(function (piece) {
      if (!current) {
        current = piece;
        return;
      }
      if ((current + "\n" + piece).length <= limit) {
        current += "\n" + piece;
      } else {
        chunks.push(current);
        current = piece;
      }
    });
  });
  if (current) chunks.push(current);
  return chunks;
}

function splitLongLine(line, limit) {
  const pieces = [];
  let rest = String(line);
  while (rest.length > limit) {
    let cut = rest.lastIndexOf(". ", limit);
    if (cut < limit * 0.4) cut = rest.lastIndexOf(" ", limit);
    if (cut < limit * 0.4) cut = limit;
    pieces.push(rest.slice(0, cut + 1).trim());
    rest = rest.slice(cut + 1).trim();
  }
  if (rest) pieces.push(rest);
  return pieces;
}

/* ------------------------------- utils ------------------------------ */

// Exposed for the local test harness only; Cloudflare Pages ignores extra exports.
export const __test = { extractProduct, collectSpecs, htmlToText, normalizeUrl, isPrivateHost, looksBlocked };

function json(body, status) {
  return new Response(JSON.stringify(body), {
    status: status || 200,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store"
    }
  });
}