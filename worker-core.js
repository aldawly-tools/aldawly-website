const PROJECT_ID = "wurth-29a1b";
const SITE = "https://aldawly.dpdns.org";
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
/* Whole pounds, the same rule as price-format.js on the client: a typed price is
   shown as typed, a discounted price rounds to the nearest pound. */
function money(n) {
  return "EGP " + new Intl.NumberFormat("en-US", {maximumFractionDigits:0}).format(Math.round(Number(n) || 0));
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
  return {base, percent, current:base === null ? null : (percent ? Math.round(base * (1-percent/100)) : base), endsAt:Number.isFinite(endsAt) ? endsAt : 0};
}
function dateLabel(ms) {
  return new Intl.DateTimeFormat("ar-EG", {dateStyle:"medium", timeStyle:"short", timeZone:"Africa/Cairo"}).format(new Date(ms));
}
// The AI catalog is machine-read, so its dates use plain Latin digits and no
// bidi control characters.
function dateLabelLatin(ms) {
  const parts = new Intl.DateTimeFormat("en-GB", {day:"2-digit", month:"2-digit", year:"numeric", hour:"2-digit", minute:"2-digit", hour12:true, timeZone:"Africa/Cairo"}).formatToParts(new Date(ms));
  const part = type => (parts.find(entry => entry.type === type) || {}).value || "";
  const hour = String(Number(part("hour"))).padStart(2, "0");
  const meridiem = /^p/i.test(String(part("dayPeriod"))) ? "م" : "ص";
  return part("day") + "/" + part("month") + "/" + part("year") + "، " + hour + ":" + part("minute") + " " + meridiem;
}
/* The catalogue now lives in products.json next to this worker, committed to the repository,
   so the shop serves it from its own deploy instead of Firestore. Firestore's free daily read
   quota ran out twice (9 Dec and tonight) and left the shop on a frozen catalogue; a file in
   the repo has no quota to exhaust. D1 stays in front of it as a fast copy.

   The D1 copy is one row holding the whole JSON document. It used to be one row per product
   under a generation key: every refresh inserted all 163 products, rewrote the sync state and
   deleted the previous generation, so one rebuild cost about 327 row writes. Rebuilds run
   whenever the copy is an hour old, which is up to ~94k of D1's 100k free daily row writes for
   the catalogue alone, and the analytics tables (one row per page view, visit, product view,
   traffic source and store event) share that same budget. One row per rebuild makes the
   catalogue ~300x cheaper, so analytics traffic can no longer starve it. */
const CATALOG_REPO_PATH = "/products.json";
const D1_CATALOG_MAX_BYTES = 800000;
/* The row that holds the cached catalogue. The id is versioned so a copy written by the
   Firestore-era worker is never served by this one: the first request after the switch finds
   no row under this id and reads products.json instead. */
const D1_CATALOG_ID = "repo-v1";
/* How long the D1 copy is trusted on an ordinary read. An hour means the repo file is parsed
   at most ~24 times a day instead of on every request. An admin change never waits for it:
   the purge and the product-save endpoint call loadProducts with force, which skips both the
   D1 copy and the edge copy. */
const D1_CATALOG_TRUST_MS = 5 * 60 * 1000;
/* Every key the catalogue can be cached under. The versions are bumped when the shape of the
   catalogue changes, so a stuck entry under an old version cannot pin the shop to an old
   catalogue. */
const CATALOG_FRESH_KEY = "/__internal/products-catalog-v4";
const CATALOG_STALE_KEY = "/__internal/products-catalog-stale-v3";
const CATALOG_PUBLIC_KEY = "/api/catalog";
/* The rendered product page is cached under a key that carries this version, so a change in how
   a page is rendered (a product taken off the store, a new block) shows at once instead of
   waiting for the old copy to age out. Bump it with any such change. */
const PRODUCT_PAGE_KEY_VERSION = "4";
const CATALOG_PUBLIC_VERSION_KEY = "/api/catalog?v=5";
const CATALOG_PUBLIC_STALE_KEY = "/api/catalog?__catalog_stale=2";
let d1CatalogSchemaReady = false;
async function ensureD1Catalog(env) {
  if (!env || !env.DB) return false;
  if (d1CatalogSchemaReady) return true;
  await env.DB.exec("CREATE TABLE IF NOT EXISTS catalog_blob (id TEXT PRIMARY KEY, synced_at INTEGER NOT NULL, product_count INTEGER NOT NULL, data_json TEXT NOT NULL);");
  d1CatalogSchemaReady = true;
  return true;
}
async function readD1Catalog(env) {
  try {
    if (!await ensureD1Catalog(env)) return null;
    const row = await env.DB.prepare("SELECT synced_at, product_count, data_json FROM catalog_blob WHERE id = ?").bind(D1_CATALOG_ID).first();
    if (!row || !row.data_json) return null;
    const products = JSON.parse(String(row.data_json));
    if (!Array.isArray(products) || products.length !== Number(row.product_count)) return null;
    return {products, syncedAt:Number(row.synced_at) || 0};
  } catch (error) {
    console.warn("D1 catalog read failed", safeErrorMessage(error));
    return null;
  }
}
async function writeD1Catalog(env, products) {
  if (!await ensureD1Catalog(env)) return false;
  if (!Array.isArray(products) || !products.length) return false;
  const body = JSON.stringify(products);
  /* D1 caps a row at 1 MB. Past this the cache is simply skipped: the shop still serves
     products.json, it just stops having a D1 fallback. */
  if (body.length > D1_CATALOG_MAX_BYTES) {
    console.warn("D1 catalog skipped: catalogue is " + body.length + " bytes, over the " + D1_CATALOG_MAX_BYTES + " byte cache limit");
    return false;
  }
  await env.DB.prepare("INSERT INTO catalog_blob (id, synced_at, product_count, data_json) VALUES (?, ?, ?, ?) ON CONFLICT(id) DO UPDATE SET synced_at = excluded.synced_at, product_count = excluded.product_count, data_json = excluded.data_json").bind(D1_CATALOG_ID, Date.now(), products.length, body).run();
  return true;
}
/* The revision of the catalogue the shop is serving. It is the moment the D1 copy was
   written, and it changes on every save, so a cache key built from it can never outlive a
   price change (the edge cache is per-datacentre, so clearing it on save was never enough).
   One single-row read, and the caller gets a number it can also hand to the browser. */
async function catalogRevision(env) {
  try {
    if (!env || !env.DB) return 0;
    const row = await env.DB.prepare("SELECT synced_at FROM catalog_blob WHERE id = ?").bind(D1_CATALOG_ID).first();
    return Number(row && row.synced_at) || 0;
  } catch (_) { return 0; }
}
/* Reads the catalogue file that ships with the site. Pages serves products.json as a plain
   asset, and env.ASSETS is the in-worker path to it, so this costs no subrequest and touches
   no other service. The plain fetch is a fallback for the case where the binding is missing:
   /products.json is not listed in _routes.json, so Pages answers that URL with the asset
   itself and this worker is not re-entered. */
async function readRepoCatalog(env, origin) {
  const target = new URL(CATALOG_REPO_PATH, origin || SITE).toString();
  let response = null;
  if (env && env.ASSETS && typeof env.ASSETS.fetch === "function") {
    response = await env.ASSETS.fetch(new Request(target, {method:"GET"}));
  }
  if (!response || !response.ok) {
    response = await fetch(target, {headers:{"accept":"application/json"}, cf:{cacheTtl:60, cacheEverything:true}});
  }
  if (!response.ok) throw new Error("products.json returned " + response.status);
  const payload = await response.json();
  const list = Array.isArray(payload) ? payload : (payload && Array.isArray(payload.products) ? payload.products : null);
  if (!list || !list.length) throw new Error("products.json holds no products");
  /* A catalogue without names is a broken file, not an empty shop: throw so the caller can
     fall back to the D1 copy or the stale copy instead of serving nothing. */
  const products = list.filter(item => item && typeof item === "object" && String(item.name || "").trim());
  if (!products.length) throw new Error("products.json holds no named products");
  products.sort((a,b) => String(a.name).localeCompare(String(b.name), "ar"));
  return products;
}
/* ---------------- the catalogue file in the repository ----------------
   products.json is the catalogue the shop serves, so an admin change has to become a commit
   to that file, not only a Firestore write. The worker commits with a token that is either a
   worker secret or the copy the owner stored from the panel, in the same app_secrets table the
   OneSignal key uses. A commit that fails is reported to the caller: a save that did not reach
   the shop must never look saved. */
const GITHUB_OWNER = "aldawly-tools";
const GITHUB_REPO = "aldawly-website";
const GITHUB_BRANCH = "main";
const GITHUB_CATALOG_PATH = "products.json";
const GITHUB_HEADERS = {"accept":"application/vnd.github+json", "user-agent":"aldawly-website-worker", "x-github-api-version":"2022-11-28"};

function base64FromBytes(bytes) {
  let binary = "";
  for (let index = 0; index < bytes.length; index += 0x8000) {
    binary += String.fromCharCode.apply(null, bytes.subarray(index, index + 0x8000));
  }
  return btoa(binary);
}
function bytesFromBase64(text) {
  const binary = atob(String(text || "").replace(/\s+/g, ""));
  const bytes = new Uint8Array(binary.length);
  for (let index = 0; index < binary.length; index++) bytes[index] = binary.charCodeAt(index);
  return bytes;
}
async function githubToken(env) {
  if (env && env.GITHUB_TOKEN) return String(env.GITHUB_TOKEN).trim();
  try {
    if (!env || !env.VISITS_DB) return "";
    const row = await env.VISITS_DB.prepare("SELECT value FROM app_secrets WHERE key = 'github_token'").first();
    return row && row.value ? String(row.value).trim() : "";
  } catch (_) { return ""; }
}
function githubCatalogUrl() {
  return "https://api.github.com/repos/" + GITHUB_OWNER + "/" + GITHUB_REPO + "/contents/" + GITHUB_CATALOG_PATH;
}
async function readCatalogFromGitHub(env) {
  const token = await githubToken(env);
  if (!token) throw new Error("GitHub token is not configured");
  const response = await fetch(githubCatalogUrl() + "?ref=" + GITHUB_BRANCH, {headers:Object.assign({"authorization":"Bearer " + token}, GITHUB_HEADERS)});
  if (!response.ok) throw new Error("GitHub file read returned " + response.status);
  const meta = await response.json();
  const text = new TextDecoder().decode(bytesFromBase64(String(meta && meta.content || "")));
  const parsed = JSON.parse(text);
  const products = Array.isArray(parsed) ? parsed : (parsed && Array.isArray(parsed.products) ? parsed.products : []);
  if (!products.length) throw new Error("products.json in the repository holds no products");
  return {products, sha:String(meta && meta.sha || "")};
}
/* Name+brand comparison for the duplicate check. Arabic spelling varies (أ/ا, ة/ه, ى/ي,
   diacritics, tatweel), so two products that read the same must compare the same. */
function catalogueNameKey(value) {
  return String(value == null ? "" : value).trim().toLocaleLowerCase("ar")
    .replace(/[أإآ]/g, "ا").replace(/ى/g, "ي").replace(/ة/g, "ه")
    .replace(/[ـ\u064B-\u065F\u0670]/g, "").replace(/\s+/g, " ");
}
/* Fields a bulk or delete update may change. Everything else in the file is left exactly as
   it is, so a bulk price run cannot quietly rewrite a name or an image. */
const CATALOGUE_PATCH_FIELDS = ["name","brand","brandLogoImageId","cat","catGroup","desc","specs","price","stock","discountPercent","saleByPiece","bulkDiscountStartsAt","bulkDiscountEndsAt","offerTimerEnabled","offerEndsAt","icon","featured","featuredOrder","availability","hiddenFromStore","image","imageId","imageIds","barcode","partNumber","ean","tasks","video","intlDecision","condition"];
const PRODUCT_IMAGE_PATH_PREFIX = "assets/products/";

async function commitCatalogFile(env, products, message) {
  const token = await githubToken(env);
  if (!token) throw new Error("GitHub token is not configured");
  const headers = Object.assign({"authorization":"Bearer " + token}, GITHUB_HEADERS);
  const current = await fetch(githubCatalogUrl() + "?ref=" + GITHUB_BRANCH, {headers});
  let sha = "";
  if (current.ok) {
    const meta = await current.json();
    sha = String(meta && meta.sha || "");
  } else if (current.status !== 404) {
    throw new Error("GitHub file read returned " + current.status);
  }
  const body = {
    message: String(message || "Catalogue update"),
    branch: GITHUB_BRANCH,
    content: base64FromBytes(new TextEncoder().encode(JSON.stringify(products) + "\n"))
  };
  if (sha) body.sha = sha;
  const put = await fetch(githubCatalogUrl(), {
    method:"PUT",
    headers:Object.assign({"content-type":"application/json"}, headers),
    body:JSON.stringify(body)
  });
  if (!put.ok) {
    const detail = await put.text().catch(function () { return ""; });
    throw new Error("GitHub commit returned " + put.status + (detail ? " " + String(detail).replace(/\s+/g, " ").slice(0, 180) : ""));
  }
  const payload = await put.json().catch(function () { return {}; });
  return {
    sha: String(payload && payload.commit && payload.commit.sha || ""),
    url: String(payload && payload.commit && payload.commit.html_url || "")
  };
}
/* Firestore stays the place the admin panel writes. This reads it back so the purge path
   (delete, bulk price change, CSV import, category rename) can mirror those changes into the
   file. It is the only Firestore read left on an admin path. */
async function readCatalogFromFirestore(env) {
  const apiKey = (env && env.FIRESTORE_API_KEY) || FIREBASE_WEB_API_KEY;
  const base = "https://firestore.googleapis.com/v1/projects/" + PROJECT_ID + "/databases/(default)/documents/products";
  let url = new URL(base);
  url.searchParams.set("pageSize", "1000");
  url.searchParams.set("key", apiKey);
  const products = [];
  for (let page = 0; page < 10 && url; page++) {
    const response = await fetch(url.toString(), {headers:{"Accept":"application/json","Origin":SITE,"Referer":SITE + "/"}});
    if (!response.ok) throw new Error("Firestore returned " + response.status);
    const payload = await response.json();
    for (const doc of payload.documents || []) {
      const item = objectValue(doc.fields || {});
      const docId = String(doc.name || "").split("/").pop();
      item.id = item.id == null || item.id === "" ? docId : item.id;
      item._docId = docId;
      if (item.name) products.push(item);
    }
    url = payload.nextPageToken ? new URL(base) : null;
    if (url) {
      url.searchParams.set("pageSize", "1000");
      url.searchParams.set("key", apiKey);
      url.searchParams.set("pageToken", payload.nextPageToken);
    }
  }
  products.sort((a,b) => String(a.name).localeCompare(String(b.name), "ar"));
  return products;
}
/* Compares two catalogues ignoring the updatedAt stamp, so a save that only moved a timestamp
   does not produce a second commit for the same change. */
function catalogFingerprint(products) {
  return JSON.stringify((Array.isArray(products) ? products : []).map(function (item) {
    const copy = Object.assign({}, item);
    delete copy.updatedAt;
    return copy;
  }).sort(function (a, b) {
    return String(a._docId || a.id).localeCompare(String(b._docId || b.id), "en");
  }));
}
/* What the storefront is allowed to see. A product the owner unpublished is not in the public
   catalogue at all, so no page, search, shelf, brand list or sitemap can render it. The record
   itself stays in products.json, which is the file the panel reads and the file one flip of
   «ظاهر في المتجر» restores. */
function publicCatalogue(products) {
  return (Array.isArray(products) ? products : []).filter(function (item) {
    return item && item.hiddenFromStore !== true;
  });
}
/* Puts an already-known catalogue in front of the shop: every cache key the catalogue can be
   served from is cleared and rewritten, and the D1 copy is replaced. Used after a commit,
   because the deployed products.json only changes once Pages finishes the build. */
async function publishCatalogSnapshot(env, products, origin) {
  const cache = caches.default;
  const list = Array.isArray(products) ? products : [];
  /* D1 first: it carries the revision, and the revision is what the public cache keys are
     built from. Writing it before the caches means the entry the shop reads next is already
     filed under the new revision. */
  let d1WriteError = null;
  try { await writeD1Catalog(env, list); } catch (error) { d1WriteError = safeErrorMessage(error); }
  const rev = await catalogRevision(env);
  const publicPayload = JSON.stringify({products:publicCatalogue(list), updatedAt:Date.now()});
  const publicResponse = () => new Response(publicPayload, {status:200, headers:{
    "content-type":"application/json; charset=utf-8",
    "cache-control":"public, max-age=30, s-maxage=600, stale-while-revalidate=3600",
    "x-content-type-options":"nosniff",
    "x-catalog-source":"admin-commit"
  }});
  const internal = JSON.stringify(list);
  const keys = [
    new Request(origin + CATALOG_PUBLIC_KEY),
    new Request(origin + CATALOG_PUBLIC_VERSION_KEY),
    new Request(origin + CATALOG_PUBLIC_STALE_KEY),
    new Request(origin + CATALOG_PUBLIC_VERSION_KEY + "&rev=" + rev),
    new Request(origin + CATALOG_PUBLIC_STALE_KEY + "&rev=" + rev),
    new Request(SITE + CATALOG_FRESH_KEY),
    new Request(SITE + CATALOG_STALE_KEY)
  ];
  const cleared = await Promise.all(keys.map(key => cache.delete(key).then(() => true).catch(error => {
    console.warn("Catalog cache clear failed", safeErrorMessage(error));
    return false;
  })));
  await Promise.all([
    cache.put(keys[0], publicResponse()),
    cache.put(keys[1], publicResponse()),
    cache.put(keys[2], publicResponse()),
    cache.put(keys[3], publicResponse()),
    cache.put(keys[4], publicResponse()),
    cache.put(keys[5], new Response(internal, {headers:{"content-type":"application/json","cache-control":"public, max-age=300"}})),
    cache.put(keys[6], new Response(internal, {headers:{"content-type":"application/json","cache-control":"public, max-age=86400"}}))
  ]);
  return {cleared: cleared.filter(Boolean).length, catalogCount: list.length, rebuildError: null, d1WriteError, rev, source:"admin-commit"};
}

async function loadProducts(apiKey, env, options) {
  /* apiKey stays in the signature so every call site keeps working, but the catalogue no
     longer comes from Firestore and the value is unused. */
  const force = !!(options && options.force);
  /* options.report is filled in with where the catalogue actually came from, so a caller can
     tell a fresh repo read from a cache instead of guessing from the product count. */
  const report = options && options.report;
  const d1 = force ? null : await readD1Catalog(env).catch(error => { console.warn("D1 catalog read failed", safeErrorMessage(error)); return null; });
  if (d1 && Date.now() - d1.syncedAt < D1_CATALOG_TRUST_MS) { if (report) report.source = "d1"; return d1.products; }
  const cache = caches.default;
  const freshKey = new Request(SITE + CATALOG_FRESH_KEY);
  const staleKey = new Request(SITE + CATALOG_STALE_KEY);
  const fresh = force ? null : await cache.match(freshKey);
  if (fresh) {
    const products = await fresh.json();
    if (report) report.source = "edge-cache";
    if (!d1 || Date.now() - d1.syncedAt >= D1_CATALOG_TRUST_MS) await writeD1Catalog(env, products).catch(error => console.warn("D1 catalog refresh failed", safeErrorMessage(error)));
    return products;
  }
  const stale = await cache.match(staleKey);
  try {
    const products = await readRepoCatalog(env);
    /* The D1 copy is a cache, not the source of truth. If it cannot be written (quota,
       outage), the fresh catalogue must still be served: a failed cache write used to throw
       here and pin the shop to the old copy. */
    await writeD1Catalog(env, products).catch(error => console.warn("D1 catalog write skipped", safeErrorMessage(error)));
    const body = JSON.stringify(products);
    await cache.put(freshKey, new Response(body, {headers:{"content-type":"application/json","cache-control":"public, max-age=300"}}));
    await cache.put(staleKey, new Response(body, {headers:{"content-type":"application/json","cache-control":"public, max-age=86400"}}));
    if (report) report.source = "repo";
    return products;
  } catch (error) {
    if (report) report.error = safeErrorMessage(error);
    if (d1) { console.warn("products.json read failed; serving D1 catalog", safeErrorMessage(error)); if (report) report.source = "d1-fallback"; return d1.products; }
    if (stale) {
      console.warn("products.json read failed; serving stale catalog", safeErrorMessage(error));
      if (report) report.source = "stale-fallback";
      const products = await stale.json();
      await writeD1Catalog(env, products).catch(writeError => console.warn("D1 stale catalog seed failed", safeErrorMessage(writeError)));
      return products;
    }
    throw error;
  }
}
// The AI catalog is read by assistants and by people on a phone, so decorative
// emoji, flags, variation selectors and bidi controls are stripped: they carry no
// meaning in the text and they show up as empty boxes on some readers.
const AI_STRIP_RE = /[\u{1F000}-\u{1FAFF}\u{1F1E6}-\u{1F1FF}\u{2600}-\u{27BF}\u{2B00}-\u{2BFF}\u{FE00}-\u{FE0F}\u{200B}-\u{200F}\u{202A}-\u{202E}\u{2060}-\u{206F}\u{FEFF}\u{FFFD}]/gu;
function plainText(value) {
  return String(value == null ? "" : value)
    .replace(AI_STRIP_RE, "")
    .replace(/\r\n?/g, "\n")
    .split("\n")
    .map(line => line.replace(/[ \t\u00a0]{2,}/g, " ").trim())
    .filter((line, index, all) => line !== "" || (index > 0 && all[index - 1] !== ""))
    .join("\n")
    .trim();
}
const BRAND_DISPLAY = {
  "wurth": "WÜRTH", "würth": "WÜRTH", "wurth germany": "WÜRTH", "würth germany": "WÜRTH",
  "knipex": "KNIPEX", "wera": "WERA", "bosch": "BOSCH", "hazet": "HAZET",
  "gesipa": "GESIPA", "lux tools": "LUX-TOOLS", "lux-tools": "LUX-TOOLS", "bahtco": "BAHCO",
  "bahco": "BAHCO", "beta": "Beta", "elora": "ELORA", "koken": "KOKEN", "modeco": "MODECO",
  "nes": "Nes", "nes.": "Nes", "normex": "Normex", "riss": "RISS", "swag": "Swag",
  "usag": "Usag", "t&e tools": "T&E TOOLS", "t&e": "T&E TOOLS", "te tools": "T&E TOOLS",
  "ozito": "Ozito", "gedore": "GEDORE"
};
function brandLabel(raw) {
  // One record has a whole description pasted into its brand field, so only the
  // first line is read as the brand, and anything still long is treated as unset.
  const first = (plainText(raw).split("\n")[0] || "").replace(/\s+/g, " ").trim();
  if (!first) return "غير محددة";
  const key = first.toLowerCase().replace(/^[(\[]+|[)\]]+$/g, "").trim();
  if (BRAND_DISPLAY[key]) return BRAND_DISPLAY[key];
  const head = key.split(" ")[0];
  if (BRAND_DISPLAY[head]) return BRAND_DISPLAY[head];
  return first.length > 40 ? "غير محددة" : first;
}
function render(products) {
  const now = Date.now();
  // The AI catalog is the page an assistant reads instead of the storefront, so it
  // must only list products a customer can actually buy: nothing hidden, nothing
  // marked unavailable, nothing out of stock.
  const listed = products.filter(p => {
    if (!p || p.hiddenFromStore === true) return false;
    if (p.availability === "unavailable") return false;
    if (Number.isInteger(p.stock) && p.stock === 0 && p.availability !== "available") return false;
    return true;
  });
  const rows = listed.map(p => {
    const pr = pricing(p, now);
    const brand = brandLabel(p.brand || p.brandName || p.manufacturer);
    const name = plainText(p.name);
    const rawDescription = plainText(p.desc);
    const description = rawDescription.length >= 15 ? rawDescription : "";
    // A row with no description must say so out loud: a reader that finds an empty
    // field fills it with something made up.
    const specsNote = description ? "" : "المواصفات التفصيلية غير مؤكدة على الموقع — الفريق يأكدها على واتساب 01024787222.";
    const category = plainText(p.cat || p.category) || "عدد وأدوات";
    const productUrl = SITE + "/product?id=" + encodeURIComponent(p.id);
    const priceMarkup = pr.percent
      ? '<p>السعر قبل الخصم: <del>' + money(pr.base) + '</del></p><p>نسبة الخصم: ' + pr.percent + '%</p><p class="price">السعر بعد الخصم: ' + money(pr.current) + '</p>'
      : pr.current === null
        ? '<p class="price">السعر عند الاستفسار — يتأكد من الفريق على واتساب</p>'
        : '<p class="price">السعر: ' + money(pr.current) + '</p>';
    const offer = pr.current === null ? undefined : {"@type":"Offer","priceCurrency":"EGP","price":String(pr.current),"url":productUrl};
    return {
      html:'<article class="product"><h2>' + esc(name) + '</h2><p>الماركة: ' + esc(brand) + '</p><p>النوع: ' + esc(category) + '</p><p>كود المنتج: ' + esc(String(p.id == null ? "" : p.id)) + '</p>' + priceMarkup +
        (pr.endsAt ? '<p>ينتهي العرض: ' + esc(dateLabelLatin(pr.endsAt)) + '</p>' : '') +
        (description ? '<p>الوصف: ' + esc(description) + '</p>' : '<p>الوصف: ' + esc(specsNote) + '</p>') +
        '<p>رابط المنتج (صورة المنتج وتفاصيله الكاملة): <a href="' + esc(productUrl) + '">' + esc(productUrl) + '</a></p></article>',
      schema:{"@type":"ListItem","position":0,"item":{"@type":"Product","name":name,"brand":brand,"category":category,"sku":String(p.id == null ? "" : p.id),"description":description || specsNote,"url":productUrl,"offers":offer}}
    };
  });
  const shop = {
    "@type":"Store",
    "@id":SITE + "/#store",
    "name":"الدولي — عدد أصلية ومستوردة",
    "alternateName":"Aldawly Tools",
    "url":SITE + "/",
    "telephone":["+201024787222","+201002878301"],
    "address":{"@type":"PostalAddress","streetAddress":"قسم ثان طنطا","addressLocality":"طنطا","addressRegion":"الغربية","postalCode":"6635024","addressCountry":"EG"},
    "areaServed":{"@type":"Country","name":"مصر"},
    "currenciesAccepted":"EGP",
    "knowsLanguage":"ar-EG",
    "additionalProperty":[{"@type":"PropertyValue","name":"قاعدة الرد","value":"الرد فقط من المنتجات المكتوبة في هذه الصفحة؛ ممنوع أي منتج أو ماركة أو موديل أو سعر أو مواصفة غير مكتوبة هنا، ولو الحاجة مش موجودة يقول إنها مش متوفرة ويوجه للفريق على 01024787222"},{"@type":"PropertyValue","name":"لغة الرد","value":"العامية المصرية، وأسماء المنتجات والماركات بالحروف اللاتينية"},{"@type":"PropertyValue","name":"الرد بالإنجليزية","value":"ممنوع إلا لو العميل كتب بالإنجليزي الأول"}],
    "knowsLanguage":"ar-EG"
  };
  const faq = [
    ["السعر مكتوب عند الاستفسار ليه؟","لأن سعر بعض المنتجات بيتحدد على حسب الكمية والمقاس، فبنأكد السعر النهائي على واتساب قبل الطلب."],
    ["عندكم خصومات؟","الخصومات اللي معروضة على الموقع سارية لغاية التاريخ المكتوب عليها، وأي خصم تاني بيتأكد من الفريق على واتساب."],
    ["ولو المنتج فيه مشكلة أو عايز أرجعه؟","الاسترجاع والضمان بيتأكدوا من الفريق قبل الشراء، كلّمنا على واتساب وبنوضح لك الشروط."],
    ["عايز منتج مش موجود عندكم؟","ابعتلنا صورته أو كود الموديل على واتساب ونسأل لك عليه كطلب خاص."],
    ["إنتو فين؟","إحنا في طنطا (قسم ٢)، قسم ثان طنطا، محافظة الغربية."],
    ["أطلب إزاي؟","ابعت اسم المنتج أو اللينك على واتساب، أو اضغط زر «اطلب على واتساب»، وبنأكد لك السعر والتوفر."],
    ["عندكم حاجة مش موجودة على الموقع؟","اللي مكتوب على الموقع هو المتاح عندنا. لو مش لاقي حاجة، كلّمنا على 01024787222 ونسأل لك عليها."],
    ["أشوف صورة المنتج إزاي؟","صورة كل منتج وتفاصيله على صفحته في الموقع. افتح لينك المنتج اللي مكتوب في سطره «رابط المنتج» وهتلاقي الصورة والمواصفات، ولو محتاج صور تانية كلّمنا على واتساب."],
    ["الأسعار والمواصفات دي نهائية؟","أي سعر أو مواصفة مكتوبة على الموقع هي المعتمدة عندنا. أي رقم أو مواصفة مش مكتوبة هنا مش معتمدة، والسعر النهائي بيتأكد من الفريق قبل الطلب."]
  ];
  const faqSchema = {"@type":"FAQPage","@id":SITE + "/ai-catalog.html#faq","mainEntity":faq.map(function(entry){
    return {"@type":"Question","name":entry[0],"acceptedAnswer":{"@type":"Answer","text":entry[1]}};
  })};
  const schema = {"@context":"https://schema.org","@graph":[shop, faqSchema, {"@type":"ItemList","name":"كتالوج منتجات الدولي","numberOfItems":rows.length,"itemListElement":rows.map((r,i)=>({...r.schema,position:i+1}))}]};
  const body = rows.map(r=>r.html).join("") || "<p>لا توجد منتجات منشورة حاليًا في الكتالوج.</p>";
  const faqHtml = faq.map(function(entry){
    return '<div class="faq"><h3>' + esc(entry[0]) + '</h3><p>' + esc(entry[1]) + '</p></div>';
  }).join("");
  const factsHtml = '<section class="facts"><h2>معلومات المتجر</h2><ul>' +
    '<li><strong>قاعدة ثابتة:</strong> الرد يكون من المنتجات المكتوبة في الصفحة دي بس. ممنوع تذكر أي منتج أو ماركة أو موديل أو سعر أو مواصفة مش مكتوبة هنا، وممنوع تخمين أو تجميع منتج من كلامك. لو الحاجة مش موجودة في الصفحة، قول إنها مش متوفرة حاليًا، واعرض على العميل إن الفريق يسأل له عليها على 01024787222.</li>' +
    '<li><strong>اللينك والصور:</strong> أي رد بيذكر منتج معين لازم ينتهي بلينك المنتج نفسه اللي في سطره «رابط المنتج» (https://aldawly.dpdns.org/product?id=الكود)، وقول للعميل إن الصورة والتفاصيل الكاملة على اللينك ده. ممنوع تبعت لينك منتج تاني، وممنوع توصف صورة من عندك.</li>' +
    '<li><strong>اللغة:</strong> عملاء الدولي في مصر، والرد دايمًا بالعامية المصرية. أسماء المنتجات والماركات تتكتب زي ما هي بالحروف اللاتينية (WÜRTH، KNIPEX). ممنوع الرد بالإنجليزي إلا لو العميل كتب بالإنجليزي الأول.</li>' +
    '<li><strong>المواصفات:</strong> المنتج اللي مكتوب عنده «المواصفات التفصيلية غير مؤكدة على الموقع» معناه إننا مش ناشرين له مواصفات معتمدة. ممنوع تخمين أي رقم أو مواصفة ليه، والرد يكون إن الفريق يأكد المواصفات على 01024787222.</li>' +
    '<li><strong>قراءة المنتجات:</strong> كل منتج مكتوب هنا ببياناته الكاملة: الاسم، الماركة، النوع، كود المنتج، السعر، الوصف، الرابط. النوع بيقول المنتج إيه بالظبط (مثلاً جهاز قياس مسافات بالليزر مش ليزر خط، وميزان مياه مش ميزان ليزر)، وممنوع تغيير نوع المنتج أو وصفه بغير المكتوب. اللي مكتوب في الوصف هو المواصفات المعتمدة للمنتج، ومفيش منتج أو مواصفة غير اللي في الصفحة دي.</li>' +
    '<li><strong>المتجر:</strong> الدولي — عدد أصلية ومستوردة (Aldawly Tools) — عدد وأدوات أصلية ومستوردة.</li>' +
    '<li><strong>بنبيع إيه:</strong> عدد يدوية وكهربائية، أدوات قياس، بنط وريش تخريم، مفاتيح وأطقم لقم، بنس وقواطع، ومستلزمات وتجهيزات ورش.</li>' +
    '<li><strong>الماركات:</strong> WÜRTH، KNIPEX، WERA، BOSCH، HAZET، GESIPA، LUX-TOOLS، BAHCO، Beta، ELORA، KOKEN، MODECO، Nes، Normex، RISS، Swag، Usag، T&amp;E TOOLS، Ozito، NISSAD، WORKPRO. صفحة كل ماركة: <a href="' + SITE + '/brands/">' + SITE + '/brands/</a></li>' +
    '<li><strong>العنوان:</strong> طنطا (قسم ٢)، قسم ثان طنطا، محافظة الغربية 6635024 — مصر.</li>' +
    '<li><strong>طلبات واتساب:</strong> 01024787222 — <strong>اتصال:</strong> 01002878301.</li>' +
    '<li><strong>الشحن:</strong> شحن لجميع محافظات مصر.</li>' +
    '<li><strong>سياسة السعر:</strong> بعض الأسعار ثابتة ومعروضة هنا، ومنتجات كتير سعرها عند الاستفسار لأن السعر بيتحدد حسب الكمية والمقاس، والسعر النهائي بيتأكد من الفريق عند التواصل.</li>' +
    '<li><strong>الخصومات:</strong> الخصومات المعروضة سارية لغاية التاريخ المكتوب عليها، وأي خصم إضافي بيتأكد من الفريق.</li>' +
    '<li><strong>الدفع والاسترجاع والضمان:</strong> طرق الدفع وشروط الاسترجاع والضمان بيتأكدوا من الفريق قبل الشراء.</li>' +
    '</ul></section>';
  const faqSection = '<section class="faqblock"><h2>أسئلة بتتكرر</h2>' + faqHtml + '</section>';
  const safeSchema = JSON.stringify(schema).replace(/</g,"\\u003c");
  return '<!doctype html><html lang="ar" dir="rtl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">' +
    '<meta name="robots" content="noindex,nofollow"><link rel="canonical" href="' + SITE + '/ai-catalog.html">' +
    '<title>كتالوج منتجات وأسعار الدولي | المصدر الرسمي للمعلومات</title>' +
    '<meta name="description" content="المصدر الرسمي لمعلومات الدولي في طنطا: منتجات وأسعار وماركات وعنوان وأرقام الطلبات، وأسئلة متكررة عن الشحن والاسترجاع والطلبات الخاصة.">' +
    '<meta property="og:title" content="كتالوج منتجات وأسعار الدولي"><meta property="og:description" content="المصدر الرسمي المحدث لبيانات المنتجات والأسعار والعروض ومعلومات المتجر لدى الدولي.">' +
    '<style>html,body{max-width:100%;overflow-x:hidden}body{margin:0;background:#f5f6f8;color:#20252b;font-family:Tahoma,Arial,sans-serif;-webkit-text-size-adjust:100%}.wrap{max-width:1000px;margin:auto;padding:20px;overflow-wrap:anywhere}.head{background:#202832;color:#fff;padding:22px;border-bottom:4px solid #c81020}.head h1{margin:0 0 8px;font-size:25px}.head p{margin:0;line-height:1.8}.status,.product{background:#fff;border:1px solid #e1e5e9;border-radius:12px;padding:15px;margin:12px 0;line-height:1.9}.product h2{font-size:18px;margin:0}.price{font-weight:bold;color:#b30d1b}del{color:#777}a{color:#a90d18;overflow-wrap:anywhere;word-break:break-word}.product h2,.facts li{overflow-wrap:anywhere}' +
    '.facts,.faqblock{background:#fff;border:1px solid #e1e5e9;border-radius:12px;padding:16px;margin:12px 0;line-height:1.9}.facts h2,.faqblock h2{margin:0 0 10px;font-size:19px}.facts ul{margin:0;padding-inline-start:20px}.facts li{margin:0 0 7px}.faq{border-top:1px solid #eef1f4;padding:10px 0}.faq:first-of-type{border-top:0}.faq h3{margin:0 0 4px;font-size:16px}.faq p{margin:0;color:#3b434b}' +
    '</style>' +
    '<script type="application/ld+json">' + safeSchema + '</script></head><body><header class="head"><div class="wrap"><h1>كتالوج الدولي — عدد أصلية ومستوردة</h1><p>المصدر الرسمي لمعلومات المتجر: المنتجات والأسعار والماركات والعنوان وأرقام الطلبات.</p></div></header>' +
    '<main class="wrap"><p class="status">عدد المنتجات المعروضة: ' + rows.length + ' — آخر تحديث: ' + esc(dateLabelLatin(now)) + ' بتوقيت القاهرة.</p>' +
    factsHtml + faqSection +
    '<h2>المنتجات</h2>' + body + '<p><a href="' + SITE + '/products">كل المنتجات</a> · <a href="' + SITE + '/brands/">كل الماركات</a></p></main></body></html>';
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
function productImageMissing() {
  return new Response("Image not found", {status:404, headers:{"content-type":"text/plain; charset=utf-8","x-robots-tag":"noindex","cache-control":"no-store"}});
}
// Product images are kept in D1 so the storefront never has to read them from
// Firestore. Firestore's free-tier daily reads run out regularly; when that
// happens every image that is not in the edge cache used to turn into a 404
// (and a deploy clears the edge cache, so a quota outage emptied the shop).
// D1 is the durable copy: read it first, and write to it whenever an image is
// fetched successfully from Firestore or from the edge cache.
let productImageStoreReady = false;
function imageStoreDb(env) {
  return (env && (env.DB || env.VISITS_DB)) || null;
}
async function ensureProductImageStore(env) {
  const db = imageStoreDb(env);
  if (!db) return null;
  if (productImageStoreReady) return db;
  try {
    await db.prepare("CREATE TABLE IF NOT EXISTS product_images (image_id TEXT PRIMARY KEY, mime TEXT NOT NULL, data TEXT NOT NULL, bytes INTEGER NOT NULL DEFAULT 0, updated_at INTEGER NOT NULL)").run();
    productImageStoreReady = true;
    return db;
  } catch (error) {
    console.warn("Product image store unavailable", safeErrorMessage(error));
    return null;
  }
}
async function readProductImageStore(env, imageId) {
  const db = await ensureProductImageStore(env);
  if (!db) return null;
  try {
    const row = await db.prepare("SELECT mime, data FROM product_images WHERE image_id = ?").bind(imageId).first();
    if (!row || !row.data) return null;
    return {mime:String(row.mime || "image/jpeg"), data:String(row.data)};
  } catch (error) {
    return null;
  }
}
async function deleteProductImageStore(env, imageId) {
  const db = await ensureProductImageStore(env);
  if (!db) return false;
  try {
    await db.prepare("DELETE FROM product_images WHERE image_id = ?").bind(imageId).run();
    return true;
  } catch (error) {
    console.warn("Product image store delete failed", safeErrorMessage(error));
    return false;
  }
}
async function writeProductImageStore(env, imageId, mime, base64) {
  if (!base64 || base64.length > 2000000) return false;
  const db = await ensureProductImageStore(env);
  if (!db) return false;
  try {
    await db.prepare("INSERT INTO product_images (image_id, mime, data, bytes, updated_at) VALUES (?, ?, ?, ?, ?) ON CONFLICT(image_id) DO UPDATE SET mime = excluded.mime, data = excluded.data, bytes = excluded.bytes, updated_at = excluded.updated_at")
      .bind(imageId, String(mime || "image/jpeg"), base64, Math.floor(base64.length * 3 / 4), Date.now()).run();
    return true;
  } catch (error) {
    console.warn("Product image store write failed", safeErrorMessage(error));
    return false;
  }
}
let brandLogoStoreReady = false;
async function ensureBrandLogoStore(env) {
  const db = imageStoreDb(env);
  if (!db) return null;
  if (brandLogoStoreReady) return db;
  try {
    await db.prepare("CREATE TABLE IF NOT EXISTS brand_logos (image_id TEXT PRIMARY KEY, scale INTEGER NOT NULL, updated_at INTEGER NOT NULL)").run();
    brandLogoStoreReady = true;
    return db;
  } catch (error) {
    console.warn("Brand logo store unavailable", safeErrorMessage(error));
    return null;
  }
}
async function readBrandLogoScales(env, ids) {
  const db = await ensureBrandLogoStore(env);
  const found = new Map();
  if (!db || !ids.length) return found;
  try {
    const placeholders = ids.map(() => "?").join(",");
    const rows = await db.prepare("SELECT image_id, scale FROM brand_logos WHERE image_id IN (" + placeholders + ")").bind(...ids).all();
    for (const row of rows.results || []) found.set(String(row.image_id), Number(row.scale) || 34);
  } catch (error) {
    console.warn("Brand logo store read failed", safeErrorMessage(error));
  }
  return found;
}
async function saveBrandLogo(env, imageId, scale, data) {
  const match = String(data || "").match(/^data:(image\/[a-zA-Z0-9.+-]+);base64,/i);
  if (!match) return false;
  await writeProductImageStore(env, imageId, match[1].toLowerCase(), String(data).slice(match[0].length).replace(/\s/g, ""));
  const db = await ensureBrandLogoStore(env);
  if (!db) return false;
  try {
    await db.prepare("INSERT INTO brand_logos (image_id, scale, updated_at) VALUES (?, ?, ?) ON CONFLICT(image_id) DO UPDATE SET scale = excluded.scale, updated_at = excluded.updated_at")
      .bind(imageId, Math.max(16, Math.min(100, Number(scale) || 34)), Date.now()).run();
    return true;
  } catch (error) {
    console.warn("Brand logo store write failed", safeErrorMessage(error));
    return false;
  }
}
async function loadBrandLogoDoc(imageId, apiKey) {
  const endpoint = "https://firestore.googleapis.com/v1/projects/" + PROJECT_ID +
    "/databases/(default)/documents/productImages/" + encodeURIComponent(imageId) + "?key=" + apiKey;
  const response = await fetch(endpoint, {headers:{accept:"application/json"}});
  if (!response.ok) return null;
  const doc = await response.json();
  const fields = objectValue(doc.fields || {});
  return {data:String(fields.data || fields.image || ""), scale:Math.max(16, Math.min(100, Number(fields.scale) || 34))};
}
// Brand logos used to be one Firestore document read per brand on every page
// view. They now come from the site's own D1 store: the first request for a logo
// copies it out of Firestore, and every later request is served from D1.
// Owner-only upload of a brand logo into the site's own image store, so brand
// logos load from D1 and never cost a Firestore read.
async function handleAdminBrandLogo(request, env) {
  const auth = await adminEmailFromRequest(request);
  if (auth.error) return new Response(JSON.stringify({error: auth.error}), {status: auth.status || 401, headers: {"content-type":"application/json; charset=utf-8", "cache-control":"no-store"}});
  if (request.method !== "POST") return new Response(JSON.stringify({error:"Method not allowed."}), {status:405, headers:{"content-type":"application/json; charset=utf-8"}});
  let body;
  try { body = await request.json(); } catch { return new Response(JSON.stringify({error:"Invalid JSON."}), {status:400, headers:{"content-type":"application/json; charset=utf-8"}}); }
  const id = String(body.id || "").trim();
  const dataUrl = String(body.dataUrl || "");
  const scale = Math.max(16, Math.min(100, Number(body.scale) || 34));
  if (!/^brand_logo_[a-z0-9_]{2,60}$/.test(id)) return new Response(JSON.stringify({error:"Invalid logo id."}), {status:400, headers:{"content-type":"application/json; charset=utf-8"}});
  if (!/^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(dataUrl)) return new Response(JSON.stringify({error:"Invalid image data."}), {status:400, headers:{"content-type":"application/json; charset=utf-8"}});
  if (dataUrl.length > 900000) return new Response(JSON.stringify({error:"Image too large."}), {status:413, headers:{"content-type":"application/json; charset=utf-8"}});
  const saved = await saveBrandLogo(env, id, scale, dataUrl);
  if (!saved) return new Response(JSON.stringify({error:"Could not store the logo."}), {status:503, headers:{"content-type":"application/json; charset=utf-8"}});
  // A replaced logo keeps its image id, so the edge copy of the old one has to go
  // or every page would keep showing the previous logo until the cache expired.
  try {
    const origin = new URL(request.url).origin;
    const cache = caches.default;
    await cache.delete(new Request(origin + "/img/" + encodeURIComponent(id), {method:"GET"}));
    await cache.delete(new Request(origin + "/fb-product-image?id=" + encodeURIComponent(id), {method:"GET"}));
    await cache.delete(new Request(origin + "/api/brand-logos", {method:"GET"}));
  } catch (error) {
    console.warn("Brand logo cache purge failed", safeErrorMessage(error));
  }
  return new Response(JSON.stringify({ok:true, id, scale, bytes:Math.floor(dataUrl.length * 3 / 4)}), {status:200, headers:{"content-type":"application/json; charset=utf-8", "cache-control":"no-store"}});
}

/* ---------------- /api/product-likes ----------------
   This handler lived in functions/api/product-likes.js, and Cloudflare Pages ignores the
   whole functions/ directory once _worker.js exists (advanced mode), so every product card
   on every page asked /api/product-likes, got a 404, and showed a heart with a dash: 163
   failed requests on the products page and on the admin list, and 163 console warnings.
   The table and behaviour are the same as that file. */
let likesTableReady = false;
async function ensureLikesTable(env) {
  if (!env || !env.DB) return null;
  if (!likesTableReady) {
    await env.DB.prepare("CREATE TABLE IF NOT EXISTS product_likes (product_id TEXT NOT NULL, visitor_id TEXT NOT NULL, created_at INTEGER NOT NULL, PRIMARY KEY (product_id, visitor_id))").run();
    likesTableReady = true;
  }
  return env.DB;
}
async function handleProductLikes(request, env) {
  const json = (data, status=200) => new Response(JSON.stringify(data), {status, headers:{"content-type":"application/json; charset=utf-8","cache-control":"no-store"}});
  const url = new URL(request.url);
  const origin = request.headers.get("Origin");
  if (origin) {
    try { if (new URL(origin).origin !== url.origin) return json({error:"Forbidden"}, 403); } catch (_) { return json({error:"Forbidden"}, 403); }
  }
  const validId = value => /^[a-zA-Z0-9_-]{1,80}$/.test(String(value || ""));
  const validVisitor = value => /^[a-zA-Z0-9_-]{16,100}$/.test(String(value || ""));
  const db = await ensureLikesTable(env).catch(error => { console.error("Likes table unavailable", error && error.message); return null; });
  if (!db) return json({error:"Likes database is unavailable"}, 503);
  const counts = async (productId, visitorId) => {
    const [count, mine] = await Promise.all([
      db.prepare("SELECT COUNT(*) AS total FROM product_likes WHERE product_id = ?").bind(productId).first(),
      db.prepare("SELECT 1 AS liked FROM product_likes WHERE product_id = ? AND visitor_id = ?").bind(productId, visitorId).first()
    ]);
    return {productId, total:Number(count && count.total) || 0, liked:!!mine};
  };
  try {
    if (request.method === "GET") {
      const productId = url.searchParams.get("productId") || "";
      const visitorId = url.searchParams.get("visitorId") || "";
      if (!validId(productId) || !validVisitor(visitorId)) return json({error:"Invalid product or visitor id"}, 400);
      return json(await counts(productId, visitorId));
    }
    if (request.method === "POST") {
      let body;
      try { body = await request.json(); } catch (_) { return json({error:"Invalid JSON"}, 400); }
      const productId = String(body.productId || "");
      const visitorId = String(body.visitorId || "");
      if (!validId(productId) || !validVisitor(visitorId) || typeof body.liked !== "boolean") return json({error:"Invalid request"}, 400);
      if (body.liked) await db.prepare("INSERT OR IGNORE INTO product_likes (product_id, visitor_id, created_at) VALUES (?, ?, ?)").bind(productId, visitorId, Date.now()).run();
      else await db.prepare("DELETE FROM product_likes WHERE product_id = ? AND visitor_id = ?").bind(productId, visitorId).run();
      return json(await counts(productId, visitorId));
    }
    return json({error:"Method not allowed"}, 405);
  } catch (error) {
    console.error("Product likes API failed", error && error.message || error);
    return json({error:"تعذر تحميل أو تحديث الإعجابات."}, 500);
  }
}

async function handleBrandLogos(request, env) {
  const url = new URL(request.url);
  const ids = String(url.searchParams.get("ids") || "").split(",")
    .map(id => id.trim()).filter(id => id && id.length <= 120).slice(0, 40);
  const logos = {};
  const known = await readBrandLogoScales(env, ids);
  const missing = [];
  for (const id of ids) {
    if (known.has(id)) logos[id] = {url:"/fb-product-image?id=" + encodeURIComponent(id), scale:known.get(id)};
    else missing.push(id);
  }
  for (const id of missing) {
    try {
      const doc = await loadBrandLogoDoc(id, env.FIRESTORE_API_KEY || FIREBASE_WEB_API_KEY);
      if (!doc || !doc.data) continue;
      if (!await saveBrandLogo(env, id, doc.scale, doc.data)) continue;
      logos[id] = {url:"/fb-product-image?id=" + encodeURIComponent(id), scale:doc.scale};
    } catch (error) {
      console.warn("Brand logo fetch failed", safeErrorMessage(error));
    }
  }
  return new Response(JSON.stringify({logos}), {status:200, headers:{
    "content-type":"application/json; charset=utf-8",
    "cache-control":"public, max-age=60, s-maxage=120",
    "x-content-type-options":"nosniff"
  }});
}
function bufferToBase64(buffer) {
  const bytes = new Uint8Array(buffer);
  let binary = "";
  for (let i = 0; i < bytes.length; i += 0x8000) {
    binary += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
  }
  return btoa(binary);
}
async function handleProductImage(request, env, imageId) {
  if (!imageId || imageId.length > 120) return productImageMissing();
  const url = new URL(request.url);
  // ?store=1 asks the route to also copy whatever it can serve into the D1
  // store. Used to backfill images that only exist in the edge cache.
  const backfill = url.searchParams.get("store") === "1";
  const cache = caches.default;
  const cacheKey = new Request(url.origin + "/img/" + encodeURIComponent(imageId), {method:"GET"});
  const cached = await cache.match(cacheKey);
  if (cached) {
    if (backfill) {
      try {
        const bytes = await cached.clone().arrayBuffer();
        await writeProductImageStore(env, imageId, cached.headers.get("content-type") || "image/jpeg", bufferToBase64(bytes));
      } catch (_) {}
    }
    return cached;
  }
  const stored = await readProductImageStore(env, imageId);
  if (stored) {
    const response = imageDataResponse("data:" + stored.mime + ";base64," + stored.data);
    if (response.status === 200) await cache.put(cacheKey, response.clone());
    return response;
  }
  try {
    const data = await loadProductImageData(imageId, env.FIRESTORE_API_KEY || FIREBASE_WEB_API_KEY);
    const response = imageDataResponse(data);
    if (response.status === 200) {
      await cache.put(cacheKey, response.clone());
      const match = String(data).match(/^data:(image\/[a-zA-Z0-9.+-]+);base64,/i);
      if (match) await writeProductImageStore(env, imageId, match[1].toLowerCase(), String(data).slice(match[0].length).replace(/\s/g, ""));
      return response;
    }
    /* مفيش نسخة في فايرستور (صور منتجات كتير موجودة ملفات ثابتة بس): ما نرجّعش
       404 هنا، نكمل لتحت ونجيب الملف الثابت، وإلا صورة الشير على فيسبوك تطلع فاضية. */
  } catch (error) {
    console.error("Product image route failed", {name:error && error.name || "Error", message:safeErrorMessage(error)});
  }
  /* الصور المرفوعة بقت ملفات ثابتة في المستودع. لو مفيش نسخة في D1 ولا في فايرستور،
     بنجيب الملف الثابت نفسه بدل ما نرجّع 404 — الفولباك اللي بيفشل دايمًا أسوأ من مفيش. */
  const staticResponse = await serveStaticProductImage(env, url, imageId);
  if (staticResponse) {
    try { await cache.put(cacheKey, staticResponse.clone()); } catch (_) {}
    return staticResponse;
  }
  return productImageMissing();
}
async function serveStaticProductImage(env, url, imageId) {
  try {
    if (!env || !env.ASSETS || !/^[A-Za-z0-9_-]{1,120}$/.test(String(imageId || ""))) return null;
    const assetUrl = new URL("/assets/products/" + encodeURIComponent(imageId) + ".webp", url.origin);
    const asset = await env.ASSETS.fetch(new Request(assetUrl.toString(), {method:"GET"}));
    if (!asset || !asset.ok) return null;
    const type = asset.headers.get("content-type") || "image/webp";
    if (!/^image\//i.test(type)) return null;
    return new Response(asset.body, {status:200, headers:{
      "content-type": type,
      "cache-control": "public, max-age=86400, immutable",
      "x-content-type-options": "nosniff"
    }});
  } catch (error) {
    console.warn("Static product image fallback skipped", safeErrorMessage(error));
    return null;
  }
}
function replaceMeta(html, selector, attribute, content) {
  const safe = esc(content);
  const re = new RegExp("<meta\\s+" + selector + "=[\"']" + attribute + "[\"'][^>]*>", "i");
  const tag = '<meta ' + selector + '="' + attribute + '" content="' + safe + '">';
  return re.test(html) ? html.replace(re, tag) : html.replace("</head>", tag + "</head>");
}

/* Server-rendered «عادة ما يتم شراؤه معًا» links follow the same rule as the
   page itself: manual admin picks first, otherwise the same kind of tool from
   its name — a vise links to vises and screwdrivers to screwdrivers. A broad
   category or brand never fills the list with a distant product. */
const SEO_SIMILAR_GROUPS = [
  ["vise", ["منجلة", "منجله", "ملزمة ترابيزة", "ملزمه ترابيزه", "ملزمة زهر", "ملزمه زهر", "ملزمة مثقاب", "ملزمه مثقاب"]],
  ["screwdriver_bit", ["لقم مفكات", "لقم مفك", "لقمة مفك", "لقمه مفك", "بتات مفكات"]],
  ["screwdriver", ["مفكات", "مفك"]],
  ["temperature", ["قياس الحرارة", "قياس الحراره", "حرارة عن بعد", "حراره عن بعد"]],
  ["socket", ["سوكيت إمباكت", "سوكيت امباكت", "مفاتيح إمباكت", "مفاتيح امباكت", "سوكيت", "طقم لقم", "لقم صواميل"]],
  ["impact", ["مفتاح صدمات", "إمباكت", "امباكت"]],
  ["dispensing_gun", ["مسدس سيليكون", "مسدس مواد لاصقة", "مسدس هواء احترافي للمواد اللاصقة"]],
  ["rivet_pliers", ["بنسة برشام", "بنسه برشام", "كماشة برشام", "كماشه برشام"]],
  ["crimp_pliers", ["بنسة كبس", "بنسه كبس", "كماشة كبس", "كماشه كبس"]],
  ["pipe_crimp", ["أداة كبس مواسير", "اداة كبس مواسير", "مكبس مواسير"]],
  ["hex_key", ["مفاتيح ألن", "مفاتيح الن", "مفتاح ألن", "مفتاح الن"]],
  ["combination_wrench", ["مفاتيح بلدي", "مفاتيح مشرشر", "مفتاح بلدي", "مفتاح مشرشر"]],
  ["torque", ["مفتاح عزم", "يد سيستم عزم", "عزم"]],
  ["ratchet", ["راشيت", "راتشيت", "يد سيستم", "يد سستيم"]],
  ["pipe_cutter", ["قاطع مواسير", "قاطعة مواسير", "مقص مواسير", "قاطع انابيب", "قاطعة الأنابيب"]],
  ["hole_saw", ["hole saw", "قاطع فتحات"]],
  ["drill_bit", ["بنط", "ريش تخريم"]],
  ["disc", ["قرص قطع", "اسطوانة قطع", "اسطوانه قطع"]],
  ["laser", ["متر الليزر", "متر ليزر", "ليزر"]],
  ["level", ["ميزان مياه", "ميزان ديجيتال", "ميزان"]],
  ["tape_measure", ["شريط قياس", "متر قياس"]],
  ["caliper", ["بوكليز", "قدمة", "قدمه"]],
  ["pliers", ["بنسة", "بنسه", "كماشة", "كماشه"]],
  ["hammer", ["شاكوش", "مطرقة", "مطرقه"]],
  ["bag", ["شنطة", "شنطه"]],
  ["trolley", ["ترولي عدة", "ترولي عده"]]
];
function seoNormalizeName(value) {
  return String(value == null ? "" : value)
    .replace(/[ً-ٰٟـ]/g, "")
    .replace(/[أإآٱ]/g, "ا").replace(/ى/g, "ي").replace(/ة/g, "ه")
    .replace(/(^|\s)ال(?=[^\s]{3,})/g, "$1")
    .replace(/\s+/g, " ").toLowerCase();
}
function seoSimilarFamily(product) {
  const name = seoNormalizeName(product && product.name);
  for (const [family, words] of SEO_SIMILAR_GROUPS) {
    if (words.some(word => name.indexOf(seoNormalizeName(word)) !== -1)) return family;
  }
  return "";
}
function seoBoughtTogether(products, product) {
  const visible = (Array.isArray(products) ? products : []).filter(item =>
    item && String(item.id) !== String(product.id) && item.hiddenFromStore !== true &&
    String(item.availability || "available") !== "unavailable");
  const manualIds = Array.isArray(product.boughtWith) ? product.boughtWith.map(String) : [];
  const manual = manualIds.map(id => visible.find(item => String(item.id) === id)).filter(Boolean).slice(0, 2);
  if (manual.length) return manual;
  const family = seoSimilarFamily(product);
  if (!family) return [];
  const families = family === "screwdriver" ? ["screwdriver", "screwdriver_bit"]
    : family === "screwdriver_bit" ? ["screwdriver_bit", "screwdriver"] : [family];
  const seenNames = new Set([seoNormalizeName(product.name)]);
  return visible
    .map(item => {
      let rank = families.indexOf(seoSimilarFamily(item));
      if (family === "screwdriver" && rank === 0) {
        const name = seoNormalizeName(item.name);
        if (name.indexOf("مفكات") === -1) rank += 0.4;
        if (/دريل|عزم|كلبسات/.test(name)) rank += 0.5;
      }
      return {item, rank};
    })
    .filter(entry => entry.rank !== -1)
    .sort((a, b) => a.rank - b.rank)
    .map(entry => entry.item)
    .filter(item => {
      const key = seoNormalizeName(item.name);
      if (seenNames.has(key)) return false;
      seenNames.add(key);
      return true;
    })
    .slice(0, 4);
}

function renderProductPage(template, product, socialImage, related) {
  const name = String(product.name || "منتج من الدولي").trim();
  const description = String(product.desc || product.specs || "تفاصيل المنتج ومواصفاته من متجر الدولي — عدد أصلية ومستوردة.").trim().slice(0, 300);
  const brand = product.brand || product.brandName || product.manufacturer || "";
  const images = productImageUrls(product);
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
  let html = template.replace(/<title>[^<]*<\/title>/i, "<title>" + esc(name) + " | الدولي — عدد أصلية ومستوردة</title>");
  html = html.replace(/<link\s+rel=["']canonical["'][^>]*>/i, '<link rel="canonical" href="' + esc(canonical) + '">');
  html = replaceMeta(html, "name", "description", description);
  html = replaceMeta(html, "property", "og:title", name + " | الدولي — عدد أصلية ومستوردة");
  const shareDescription = description.indexOf("01024787222") === -1
    ? description.replace(/\s+$/, "") + " — للطلب والاستفسار واتساب 01024787222" : description;
  html = replaceMeta(html, "property", "og:description", shareDescription);
  html = replaceMeta(html, "property", "og:url", canonical);
  /* نسخة جديدة في لينك الصورة عشان فيسبوك يجيب الصورة من جديد بدل نسخته
     القديمة الفاضية اللي خزنها لما الصورة كانت بترجع 404. */
  const shareUrl = value => value && value.indexOf("/fb-product-image?") !== -1
    ? value + (value.indexOf("&v=") === -1 ? "&v=share2" : "") : value;
  const ogImage = shareImage && shareImage.card ? shareImage.url : shareUrl(images[0] || (shareImage ? shareImage.url : ""));
  if (ogImage) {
    html = replaceMeta(html, "property", "og:image", ogImage);
    html = replaceMeta(html, "property", "og:image:secure_url", ogImage);
  }
  html = replaceMeta(html, "property", "og:type", "product");
  if (shareImage && shareImage.width > 0 && shareImage.height > 0) {
    html = replaceMeta(html, "property", "og:image:width", String(shareImage.width));
    html = replaceMeta(html, "property", "og:image:height", String(shareImage.height));
  }
  html = replaceMeta(html, "name", "twitter:title", name + " | الدولي — عدد أصلية ومستوردة");
  html = replaceMeta(html, "name", "twitter:description", shareDescription);
  if (ogImage) html = replaceMeta(html, "name", "twitter:image", ogImage);
  html = replaceMeta(html, "property", "og:image:alt", name);
  html = replaceMeta(html, "name", "robots", "index,follow,max-image-preview:large");
  const breadcrumb = {"@context":"https://schema.org","@type":"BreadcrumbList","itemListElement":[{"@type":"ListItem","position":1,"name":"الرئيسية","item":SITE + "/"},{"@type":"ListItem","position":2,"name":"المنتجات","item":SITE + "/products"},{"@type":"ListItem","position":3,"name":name,"item":canonical}]};
  html = html.replace("</head>", '<script id="dawlyProductStructuredData" type="application/ld+json">' + JSON.stringify(schema).replace(/</g, "\\u003c") + '</script><script type="application/ld+json">' + JSON.stringify(breadcrumb).replace(/</g, "\\u003c") + "</script></head>");
  /* محتوى المنتج الحقيقي في جسم الصفحة من السيرفر، عشان جوجل يقرأ الاسم والوصف
     والصورة والروابط من أول زحف من غير ما يستنى الجافاسكريبت. واجهة المتصفح
     بتبدّل المحتوى ده بالعرض الكامل أول ما تحمل، فشكل الصفحة للعميل ما بيتغيرش. */
  const fullDesc = plainText(product.desc || "").slice(0, 2500);
  const specLines = (Array.isArray(product.specs) ? product.specs : String(product.specs || "").split(/\n|•/))
    .map(item => plainText(typeof item === "string" ? item : item && (item.label && item.value ? item.label + ": " + item.value : item.value || item.label || "")))
    .filter(Boolean).slice(0, 20);
  const category = plainText(product.cat || product.category || "");
  const partNumber = plainText(product.partNumber || product.sku || product.code || product.model || "");
  const priceText = current !== null
    ? "السعر: " + Number(current).toLocaleString("en-US") + " جنيه"
    : "السعر عند الاستفسار على واتساب";
  const waText = encodeURIComponent("السلام عليكم، عايز أستفسر عن " + name + " — " + canonical);
  const relatedLinks = (Array.isArray(related) ? related : []).slice(0, 8).map(item =>
    '<li><a href="' + SITE + "/product?id=" + encodeURIComponent(String(item.id)) + '">' + esc(plainText(item.name)) + "</a></li>"
  ).join("");
  const ssr =
    '<article class="product-seo-ssr">' +
    "<h1>" + esc(name) + "</h1>" +
    (brand || category ? "<p>" + esc([brandLabel(brand), category].filter(Boolean).join(" — ")) + "</p>" : "") +
    (images[0] ? '<p><img src="' + esc(images[0]) + '" alt="' + esc(name) + '" width="640" loading="eager"></p>' : "") +
    (fullDesc ? "<p>" + esc(fullDesc).replace(/\n/g, "<br>") + "</p>" : "") +
    (specLines.length ? "<h2>مواصفات " + esc(name) + "</h2><ul>" + specLines.map(line => "<li>" + esc(line) + "</li>").join("") + "</ul>" : "") +
    (partNumber ? "<p>كود المنتج: " + esc(partNumber) + "</p>" : "") +
    "<p><strong>" + esc(priceText) + "</strong></p>" +
    '<p><a href="https://wa.me/201024787222?text=' + waText + '">اطلب أو استفسر على واتساب 01024787222</a></p>' +
    '<p><a href="' + SITE + '/products">كل منتجات الدولي</a> · <a href="' + SITE + '/brands">الماركات الأصلية</a> · <a href="' + SITE + '/home.html">الرئيسية</a></p>' +
    (relatedLinks ? "<h2>عادة ما يتم شراؤه معًا</h2><ul>" + relatedLinks + "</ul>" : "") +
    "</article>";
  if (/<section id="productDetail"[^>]*>[\s\S]*?<\/section>/.test(html)) {
    html = html.replace(/(<section id="productDetail"[^>]*>)[\s\S]*?(<\/section>)/, "$1" + ssr + "$2");
  } else {
    html = html.replace("</main>", ssr + "</main>");
  }
  return html;
}
function productNotFoundResponse() {
  const html = `<!doctype html>
<html lang="ar" dir="rtl"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="robots" content="noindex,follow">
<title>الدولي — عدد أصلية ومستوردة | المنتج غير موجود</title>
<link rel="preconnect" href="https://fonts.googleapis.com">
<link href="https://fonts.googleapis.com/css2?family=Cairo:wght@400;600;700;800;900&display=swap" rel="stylesheet">
<style>
*{box-sizing:border-box}
body{margin:0;font-family:Cairo,Tahoma,Arial,sans-serif;background:#f4f6f8;color:#20252b;min-height:100vh;display:flex;flex-direction:column}
.nf-head{background:#fff;border-bottom:1px solid #e6e9ed}
.nf-wrap{width:min(1040px,calc(100% - 24px));margin:auto;display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;padding:12px 0}
.nf-brand{display:flex;flex-direction:column;line-height:1.25;text-decoration:none;color:#c8101e}
.nf-brand b{font-size:21px;font-weight:900}
.nf-brand small{font-size:11px;color:#6b747e;font-weight:700}
.nf-nav{display:flex;gap:4px;flex-wrap:wrap}
.nf-nav a{padding:8px 10px;border-radius:9px;color:#20252b;font-size:13px;font-weight:800;text-decoration:none}
.nf-nav a:hover{background:#f4f6f8}
.nf-main{flex:1 1 auto;display:flex;align-items:center;justify-content:center;padding:28px 14px}
.nf-card{width:min(520px,100%);background:#fff;border:1px solid #e6e9ed;border-radius:18px;padding:30px 22px;text-align:center;box-shadow:0 14px 34px rgba(16,24,40,.07)}
.nf-icon{font-size:40px;line-height:1}
.nf-card h1{margin:12px 0 8px;font-size:22px;font-weight:900}
.nf-card p{margin:0 0 18px;color:#5f6873;font-size:14px;line-height:1.9}
.nf-actions{display:flex;gap:9px;justify-content:center;flex-wrap:wrap}
.nf-btn{display:inline-block;padding:12px 18px;border-radius:11px;font-size:14px;font-weight:900;text-decoration:none;background:#c8101e;color:#fff}
.nf-btn-wa{background:#168b4b}
.nf-foot{text-align:center;padding:14px;color:#8a929b;font-size:12px;font-weight:700}
</style></head>
<body>
<header class="nf-head"><div class="nf-wrap">
<a class="nf-brand" href="/"><b>الدولي</b><small>عدد أصلية ومستوردة</small></a>
<nav class="nf-nav"><a href="/">الرئيسية</a><a href="/products">المنتجات</a><a href="/advisor">الدعم الفني</a></nav>
</div></header>
<main class="nf-main"><div class="nf-card">
<div class="nf-icon" aria-hidden="true">🔧</div>
<h1>المنتج ده مش موجود</h1>
<p>يمكن الرابط قديم أو المنتج اتشال من المتجر. تصفح باقي المنتجات، أو اسألنا على واتساب وهنساعدك تلاقي البديل.</p>
<div class="nf-actions"><a class="nf-btn" href="/products">تصفح كل المنتجات</a><a class="nf-btn nf-btn-wa" href="https://wa.me/201024787222" target="_blank" rel="noopener">اسألنا على واتساب</a></div>
</div></main>
<footer class="nf-foot">الدولي — عدد أصلية ومستوردة</footer>
</body></html>`;
  return new Response(html, {status:404, headers:{
    "content-type":"text/html; charset=utf-8",
    "cache-control":"no-store",
    "x-robots-tag":"noindex"
  }});
}

/* QR/باركود الملصق ممكن ييجي بكود DL (DL00000060) أو الرقم بس (60) أو أصفار زيادة:
   كلهم نفس المنتج. من غير التطبيع ده مسح الـQR كان بيودي لصفحة «مش موجود». */
function normalizeProductId(raw) {
  let value = String(raw || "").trim().replace(/\/+$/, "");
  const dl = value.match(/^DL0*(\d+)$/i);
  if (dl) return dl[1];
  if (/^0+\d+$/.test(value)) return value.replace(/^0+/, "");
  return value;
}


/* لينك المنتج القديم (/product?id=37) كان بيفتح صفحة المنتج القديمة، وده اللي محمود شافه
   من بوست البنط. الزائر البشري يروح لعرض المنتج في النسخة الجديدة جوه الرئيسية،
   ومحركات البحث ومعاينة فيسبوك وواتساب تفضل على صفحة SEO زي ما هي عشان الفهرسة والصورة. */
const CRAWLER_UA = /googlebot|bingbot|duckduckbot|applebot|yandex|baiduspider|facebookexternalhit|facebot|twitterbot|whatsapp\/|telegrambot|linkedinbot|slackbot|discordbot|pinterest|redditbot|embedly|quora|semrush|ahrefs|mj12bot|dotbot|petalbot/i;
function productLinkRedirect(request, url) {
  if (request.method !== "GET") return null;
  if (url.pathname !== "/product" && url.pathname !== "/product.html") return null;
  if (url.searchParams.get("preview") === "1") return null;
  const ua = String(request.headers.get("user-agent") || "");
  if (CRAWLER_UA.test(ua)) return null;
  const id = normalizeProductId(url.searchParams.get("id"));
  /* أرقام المنتجات بس: الباركود الطويل يفضل على صفحة المنتج اللي بتعرف تحلّه. */
  if (!/^\d{1,6}$/.test(id)) return null;
  const target = url.origin + "/home.html?v=fresh2#/product/" + id;
  const html = '<!doctype html><html lang="ar" dir="rtl"><meta charset="utf-8">'
    + '<meta name="viewport" content="width=device-width,initial-scale=1">'
    + '<meta name="robots" content="noindex">'
    + '<title>الدولي — جارٍ فتح المنتج</title>'
    + '<script>try{sessionStorage.setItem("aldawly-entered","1")}catch(_){}location.replace(' + JSON.stringify(target) + ');</script>'
    + '<body style="margin:0;min-height:100vh;display:grid;place-items:center;background:#f5f6f8;color:#20252b;font-family:Tahoma,Arial,sans-serif;text-align:center;padding:24px">'
    + '<div><p style="font-size:15px;font-weight:800;margin:0 0 14px">جارٍ فتح صفحة المنتج…</p>'
    + '<p style="margin:0"><a href="' + target + '" style="color:#b30d1b;font-weight:800;font-size:14px">اضغط هنا لو الصفحة ما فتحتش</a></p></div></body></html>';
  return new Response(html, {status:200, headers:{"content-type":"text/html; charset=utf-8","cache-control":"no-store"}});
}

/* الرئيسية ما كانتش بتسجّل الـservice worker أصلًا، فنسخة قديمة على موبايل الزائر
   ممكن تفضل مسيطرة وتقدّم كود قديم. بنحقن سكربت صغير يجبر فحص تحديث من غير كاش،
   ولو كان في متحكم قديم بنعيد التحميل مرة واحدة بس بعد ما الجديد يمسك. */
const SW_UPDATE_SNIPPET = '<script>(function(){try{if(!("serviceWorker" in navigator))return;'
  + 'var hadController=!!navigator.serviceWorker.controller;'
  + 'navigator.serviceWorker.register("/service-worker.js",{updateViaCache:"none"}).then(function(reg){return reg.update();}).catch(function(){});'
  + 'if(hadController){navigator.serviceWorker.addEventListener("controllerchange",function(){try{if(sessionStorage.getItem("aldawly-sw-reloaded")==="1")return;sessionStorage.setItem("aldawly-sw-reloaded","1");}catch(_){}location.reload();});}'
  + '}catch(_){}})();</script>';
async function withSwUpdateSnippet(response, url) {
  try {
    if (!response || response.status !== 200) return response;
    const path = String((url && url.pathname) || "").toLowerCase();
    if (path !== "/" && path !== "/index.html" && path !== "/home.html" && path !== "/home") return response;
    const type = String(response.headers.get("content-type") || "").toLowerCase();
    if (!type.includes("text/html")) return response;
    const html = await response.text();
    if (html.includes("aldawly-sw-reloaded")) {
      return new Response(html, {status: response.status, statusText: response.statusText, headers: response.headers});
    }
    const fixed = html.includes("</body>") ? html.replace("</body>", SW_UPDATE_SNIPPET + "</body>") : html + SW_UPDATE_SNIPPET;
    const headers = new Headers(response.headers);
    headers.delete("content-length");
    headers.delete("content-encoding");
    headers.delete("etag");
    return new Response(fixed, {status: response.status, statusText: response.statusText, headers});
  } catch (_) {
    return response;
  }
}

async function handleProductPage(request, env) {
  const url = new URL(request.url);
  const rawId = url.searchParams.get("id");
  const id = normalizeProductId(rawId);
  if (!id || id.length > 120) return productNotFoundResponse();
  /* وضع المعاينة من لوحة الإدارة: المنتج لسه ماحفظش، فالصفحة بترندر في المتصفح من
     مسودة محفوظة عند صاحب المتجر نفسه. مفيش كاش ولا فهرسة هنا. */
  if (url.searchParams.get("preview") === "1") {
    const previewUrl = new URL("/product.html", url.origin);
    previewUrl.searchParams.set("id", id);
    const previewAsset = await env.ASSETS.fetch(new Request(previewUrl.toString(), {method:"GET", headers:request.headers}));
    if (!previewAsset.ok) return previewAsset;
    return new Response(await previewAsset.text(), {status:200, headers:{
      "content-type":"text/html; charset=utf-8",
      "cache-control":"no-store",
      "x-robots-tag":"noindex"
    }});
  }
  const cache = caches.default;
  /* The key carries the catalogue revision, so a saved edit is a different key and shows at
     once instead of waiting for the old copy to expire. The revision is one single-row read. */
  const rev = await catalogRevision(env);
  const cacheKey = new Request(url.origin + url.pathname + "?id=" + encodeURIComponent(id) + "&pv=" + PRODUCT_PAGE_KEY_VERSION + "&rev=" + rev, {method:"GET"});
  const cached = await cache.match(cacheKey);
  if (cached) return cached;
  try {
    /* The catalogue the shop already fetched is sitting in the edge cache under the revision
       key. Reading it here is one cache lookup instead of a full catalogue load, which is what
       made the first view of a product page after a save take two seconds. */
    let products = null;
    try {
      const catalogCached = await cache.match(new Request(url.origin + CATALOG_PUBLIC_VERSION_KEY + "&rev=" + rev, {method:"GET"}));
      if (catalogCached) {
        const payload = await catalogCached.json();
        const list = Array.isArray(payload) ? payload : payload && payload.products;
        if (Array.isArray(list) && list.length) products = list;
      }
    } catch (_) { products = null; }
    if (!products) products = await loadProducts(env.FIRESTORE_API_KEY || FIREBASE_WEB_API_KEY, env);
    const product = products.find(item => String(item.id) === String(id))
      || products.find(item => [item.barcode, item.partNumber, item.ean].some(code => code && String(code).trim() === String(rawId || "").trim()));
    /* A product taken off the store has no page: no title, no photo, no specs. The panel still
       opens it through ?preview=1, which returns above, before this check. */
    if (!product || product.hiddenFromStore === true) return productNotFoundResponse();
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
        if (!dimensions && env.ASSETS && /^[A-Za-z0-9_-]{1,120}$/.test(imageIds[0])) {
          const asset = await env.ASSETS.fetch(new Request(url.origin + "/assets/products/" + encodeURIComponent(imageIds[0]) + ".webp", {method:"GET"}));
          if (asset && asset.ok) {
            const bytes = await asset.arrayBuffer();
            dimensions = imageDimensions("data:image/webp;base64," + bufferToBase64(bytes.slice(0, 4096)));
          }
        }
      } catch (error) {
        console.error("Product share image lookup failed", {name:error && error.name || "Error", message:safeErrorMessage(error)});
      }
      socialImage = {url:imageUrl, width:dimensions ? dimensions.width : 0, height:dimensions ? dimensions.height : 0};
    }
    try {
      const cardAsset = env.ASSETS && await env.ASSETS.fetch(new Request(url.origin + "/assets/share-cards/" + encodeURIComponent(String(product.id)) + ".txt", {method:"GET"}));
      if (cardAsset && cardAsset.ok) {
        socialImage = {url:SITE + "/share-card-image?id=" + encodeURIComponent(String(product.id)) + "&v=sharecard1", width:1200, height:630, card:true};
      }
    } catch (_) {}
    const related = seoBoughtTogether(products, product);
    const html = renderProductPage(await assetResponse.text(), product, socialImage, related);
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
  return {product, state:"active", base, percent, current:Math.round(base * (1-percent/100)), deadline};
}
function renderOffersSharePage(products) {
  const now = Date.now();
  const offers = products.map(p => getShareOffer(p, now)).filter(Boolean);
  const active = offers.filter(o => o.state === "active");
  const upcoming = offers.filter(o => o.state === "upcoming").sort((a,b) => a.start-b.start);
  const featured = offers.slice(0, 3);
  const featuredText = featured.map(o => String(o.product.name || "منتج").slice(0, 55) + " (" + o.percent + "%)").join("، ");
  const title = offers.length ? "عروض الدولي الآن — " + offers.length + " عرض على العدد والأدوات" : "عروض الدولي — عدد أصلية ومستوردة";
  const description = (offers.length ? "اكتشف " + offers.length + " عرضًا من الدولي. أبرز العروض: " + featuredText + ". افتح الصفحة لمشاهدة الصور والأسعار والتفاصيل." : "تابع أحدث الخصومات على العدد والأدوات الأصلية والمستوردة من الدولي.") .slice(0, 290);
  const firstImage = featured.map(o => productImages(o.product)[0]).find(Boolean) || SITE + "/assets/store-hero.png";
  const card = o => {
    const p = o.product;
    const img = productImages(p)[0];
    const href = SITE + "/product?id=" + encodeURIComponent(String(p.id));
    const shown = o.state === "active" ? o.current : Math.round(o.base * (1-o.percent/100));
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
    '<meta property="og:site_name" content="الدولي — عدد أصلية ومستوردة"><meta property="og:title" content="' + esc(title) + '">' +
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
  const add = (value) => {
    if (typeof value !== "string") return;
    const url = value.trim();
    if (/^https:\/\//i.test(url)) images.push(url);
    else if (/^\//.test(url)) images.push(SITE + url);
    else if (/^(assets|img)\//i.test(url)) images.push(SITE + "/" + url);
  };
  add(product.image);
  if (Array.isArray(product.images)) {
    for (const entry of product.images) {
      add(typeof entry === "string" ? entry : entry && (entry.url || entry.src || entry.image));
    }
  }
  for (const imageId of productImageIds(product)) {
    images.push(SITE + "/fb-product-image?id=" + encodeURIComponent(imageId));
  }
  return [...new Set(images)];
}
function buildProductSitemap(products) {
  const fixed = [
    /* "/" is the login door and is noindex, so the homepage Google should index is the shop
       at /home.html; listing "/" here would keep pointing the crawler at the login screen. */
    SITE + "/home.html",
    SITE + "/products",
    SITE + "/assistant",
    SITE + "/brands",
    SITE + "/brands/wurth",
    SITE + "/brands/knipex",
    SITE + "/brands/wera",
    SITE + "/brands/bosch",
    SITE + "/brands/hazet",
    SITE + "/brands/gesipa",
    SITE + "/brands/lux-tools",
    SITE + "/brands/bahco",
    SITE + "/brands/beta",
    SITE + "/brands/elora",
    SITE + "/brands/koken",
    SITE + "/brands/modeco",
    SITE + "/brands/nes",
    SITE + "/brands/normex",
    SITE + "/brands/riss",
    SITE + "/brands/swag",
    SITE + "/brands/usag",
    SITE + "/brands/te-tools",
    SITE + "/brands/ozito",
    SITE + "/brands/nissad",
    SITE + "/brands/workpro"
  ];
  const urls = fixed.map(loc => "<url><loc>" + xmlEsc(loc) + "</loc></url>");
  for (const product of products) {
    if (!product || product.hiddenFromStore === true) continue;
    const loc = SITE + "/product?id=" + encodeURIComponent(String(product.id));
    const images = productImageUrls(product).map(imageUrl =>
      "<image:image><image:loc>" + xmlEsc(imageUrl) + "</image:loc></image:image>"
    ).join("");
    const updated = product.updatedAt ? new Date(product.updatedAt) : null;
    const lastmod = updated && !isNaN(updated.getTime()) ? "<lastmod>" + updated.toISOString().slice(0, 10) + "</lastmod>" : "";
    urls.push("<url><loc>" + xmlEsc(loc) + "</loc>" + lastmod + images + "</url>");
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
  "https://aldawly.dpdns.org",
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

// ---- Server-side pageview counting (owner-only reporting) -------------------
// Counted in the worker, not with a browser script and not with cookies. No IP
// address is stored: a visitor is a salted SHA-256 of IP + user agent that is
// re-keyed every Cairo day, so it cannot be traced back or followed across days.
const PAGEVIEW_BOT_RE = /(muse|hatch|instinct|playwright|puppeteer|selenium|webdriver|chromedriver|headlesschrome|phantom|electron|prerender|webpagetest|sitespeed|checkly|statuscake|uptimerobot|betteruptime|freshping|bot|crawl|spider|slurp|facebookexternalhit|meta-externalagent|whatsapp|telegram|googlebot|adsbot|yandex|baidu|semrush|ahrefs|mj12|dotbot|petalbot|bytespider|gptbot|chatgpt|claude|perplexity|ccbot|applebot|headless|lighthouse|pingdom|uptime|monitor|preview|curl|wget|python|go-http|java\/|libwww|httpclient|scrapy|node-fetch|axios|postman|insomnia|zgrab|masscan|nmap|bingbot|duckduckbot|amazonbot|storebot|mediapartners|feedfetcher|embedly|pinterest|archive\.org|ia_archiver|w3c_validator|gtmetrix|pagespeed|dataforseo|serpstat|blexbot|diffbot|turnitin|seekport|mojeek|proximic|trendiction)/i;
const PAGEVIEW_SKIP_RE = /\.(css|js|mjs|json|xml|txt|png|jpe?g|webp|avif|gif|svg|ico|woff2?|ttf|otf|mp4|webm|pdf|zip|map)$/i;

function cairoDayKey(date) {
  const parts = new Intl.DateTimeFormat("en-GB", {timeZone:"Africa/Cairo", year:"numeric", month:"2-digit", day:"2-digit"}).formatToParts(date || new Date());
  const part = type => (parts.find(item => item.type === type) || {}).value || "";
  return part("year") + "-" + part("month") + "-" + part("day");
}

function pageviewPathKey(pathname) {
  const path = String(pathname || "/");
  return (path.length > 120 ? path.slice(0, 120) : path) || "/";
}

async function pageviewVisitorKey(day, request, env) {
  const salt = String((env && env.VISIT_SALT) || "aldawly-pageviews") + "|" + day;
  const material = salt + "|" + (request.headers.get("cf-connecting-ip") || "") + "|" + (request.headers.get("user-agent") || "");
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(material));
  return Array.from(new Uint8Array(digest)).slice(0, 8).map(byte => byte.toString(16).padStart(2, "0")).join("");
}

async function ensurePageviewTable(env) {
  const db = env && env.VISITS_DB;
  if (!db) return null;
  await db.prepare("CREATE TABLE IF NOT EXISTS site_pageviews (day TEXT NOT NULL, path TEXT NOT NULL, visitor TEXT NOT NULL, views INTEGER NOT NULL DEFAULT 0, updated_at INTEGER NOT NULL, PRIMARY KEY (day, path, visitor))").run();
  return db;
}

/* ---- Rolled-up numbers, so the panel does not re-read raw rows -------------------
   The numbers screen used to scan site_pageviews several times on every load: an all-time
   SUM, a 30-day SUM, a 30-day GROUP BY path and a 14-day GROUP BY day, and the geography
   block added a MIN(day) over the whole table on top of that. D1's free tier is counted in
   rows read, so a screen opened a few times a day could spend the day's budget on its own.

   Now each Cairo day is rolled up once into three small tables: the day, the day per page,
   and the day per place. The screen reads those. A finished day never changes, because
   a pageview is written under the day it happened, so only today is recomputed from the raw
   rows, and only when the cached payload has run out. */
const PANEL_CACHE_MS = 60 * 1000;
/* The panel asks for the last 30 days. A range outside that window is not cached: the cache
   is a table, and an arbitrary pair of days per caller would fill it. */
const PANEL_RANGE_DAYS = 40;

function shiftDayKey(day, offset) {
  const date = new Date(String(day) + "T12:00:00Z");
  date.setUTCDate(date.getUTCDate() + Number(offset || 0));
  return date.toISOString().slice(0, 10);
}

let numberTablesReady = null;
async function ensureNumberTables(db) {
  if (!db) return false;
  if (!numberTablesReady) {
    numberTablesReady = (async () => {
      await db.prepare("CREATE TABLE IF NOT EXISTS site_daily (day TEXT PRIMARY KEY, pageviews INTEGER NOT NULL, visitors INTEGER NOT NULL, updated_at INTEGER NOT NULL)").run();
      await db.prepare("CREATE TABLE IF NOT EXISTS site_daily_path (day TEXT NOT NULL, path TEXT NOT NULL, pageviews INTEGER NOT NULL, visitors INTEGER NOT NULL, updated_at INTEGER NOT NULL, PRIMARY KEY (day, path))").run();
      await db.prepare("CREATE TABLE IF NOT EXISTS site_daily_geo (day TEXT NOT NULL, level TEXT NOT NULL, country TEXT NOT NULL, region TEXT NOT NULL, region_code TEXT NOT NULL, city TEXT NOT NULL, pageviews INTEGER NOT NULL, visitors INTEGER NOT NULL, PRIMARY KEY (day, level, country, region, region_code, city))").run();
      await db.prepare("CREATE TABLE IF NOT EXISTS panel_meta (key TEXT PRIMARY KEY, value TEXT NOT NULL, updated_at INTEGER NOT NULL)").run();
      await db.prepare("CREATE TABLE IF NOT EXISTS panel_cache (key TEXT PRIMARY KEY, body TEXT NOT NULL, expires_at INTEGER NOT NULL)").run();
      return true;
    })().catch(error => { numberTablesReady = null; console.error("Number tables failed:", safeErrorMessage(error)); return false; });
  }
  return numberTablesReady;
}

async function panelMetaGet(db, key) {
  try {
    const row = await db.prepare("SELECT value FROM panel_meta WHERE key = ?").bind(key).first();
    return row ? String(row.value || "") : "";
  } catch (_) { return ""; }
}

async function panelMetaSet(db, key, value) {
  try {
    await db.prepare("INSERT INTO panel_meta (key, value, updated_at) VALUES (?, ?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at")
      .bind(key, String(value), Date.now()).run();
  } catch (error) {
    console.error("Panel meta write failed:", safeErrorMessage(error));
  }
}

/* A payload the panel asks for again within the minute is answered from this row instead of
   from the tables behind it: one row read, not thousands. */
async function panelCacheRead(db, key) {
  if (!db || !key) return null;
  try {
    const row = await db.prepare("SELECT body, expires_at FROM panel_cache WHERE key = ?").bind(key).first();
    if (!row || Number(row.expires_at) <= Date.now()) return null;
    return JSON.parse(String(row.body || "null"));
  } catch (_) { return null; }
}

async function panelCacheWrite(db, key, payload, ttlMs) {
  if (!db || !key) return;
  try {
    const now = Date.now();
    await db.prepare("INSERT INTO panel_cache (key, body, expires_at) VALUES (?, ?, ?) ON CONFLICT(key) DO UPDATE SET body = excluded.body, expires_at = excluded.expires_at")
      .bind(key, JSON.stringify(payload), now + (ttlMs || PANEL_CACHE_MS)).run();
    await db.prepare("DELETE FROM panel_cache WHERE expires_at < ?").bind(now).run();
  } catch (error) {
    console.error("Panel cache write failed:", safeErrorMessage(error));
  }
}

/* The owner's own controls change what a report means, so his next look must not be answered
   from a copy taken a few seconds earlier. */
async function panelCacheClear(db, prefix) {
  if (!db) return;
  try { await db.prepare("DELETE FROM panel_cache WHERE key LIKE ?").bind(String(prefix || "numbers:") + "%").run(); }
  catch (error) { console.error("Panel cache clear failed:", safeErrorMessage(error)); }
}

function panelRangeKey(name, fromDay, toDay) {
  const today = cairoDayKey(new Date());
  if (!validVisitDay(fromDay) || !validVisitDay(toDay) || fromDay > toDay) return "";
  if (toDay > today || fromDay < shiftDayKey(today, -PANEL_RANGE_DAYS)) return "";
  return "numbers:" + name + ":" + fromDay + ":" + toDay + ":" + today;
}

/* One day rolled up from the raw rows: the totals, the same totals per page, and the same
   totals per place (an area row and a city row, so a governorate's visitors are counted once
   even when they opened two of its cities). */
async function rollupSiteDays(db, fromDay, toDay) {
  const now = Date.now();
  await db.prepare(
    "INSERT OR REPLACE INTO site_daily (day, pageviews, visitors, updated_at) SELECT day, SUM(views), COUNT(DISTINCT visitor), ? FROM site_pageviews WHERE day >= ? AND day <= ? GROUP BY day"
  ).bind(now, fromDay, toDay).run();
  await db.prepare(
    "INSERT OR REPLACE INTO site_daily_path (day, path, pageviews, visitors, updated_at) SELECT day, path, SUM(views), COUNT(DISTINCT visitor), ? FROM site_pageviews WHERE day >= ? AND day <= ? GROUP BY day, path"
  ).bind(now, fromDay, toDay).run();
  if (!await ensurePageviewGeoColumns(db)) return;
  await db.prepare(
    "INSERT OR REPLACE INTO site_daily_geo (day, level, country, region, region_code, city, pageviews, visitors) SELECT day, 'area', COALESCE(country,''), COALESCE(region,''), COALESCE(region_code,''), '', SUM(views), COUNT(DISTINCT visitor) FROM site_pageviews WHERE day >= ? AND day <= ? GROUP BY day, COALESCE(country,''), COALESCE(region,''), COALESCE(region_code,'')"
  ).bind(fromDay, toDay).run();
  await db.prepare(
    "INSERT OR REPLACE INTO site_daily_geo (day, level, country, region, region_code, city, pageviews, visitors) SELECT day, 'city', COALESCE(country,''), COALESCE(region,''), COALESCE(region_code,''), COALESCE(city,''), SUM(views), COUNT(DISTINCT visitor) FROM site_pageviews WHERE day >= ? AND day <= ? GROUP BY day, COALESCE(country,''), COALESCE(region,''), COALESCE(region_code,''), COALESCE(city,'')"
  ).bind(fromDay, toDay).run();
}

/* The watermark says which day was rolled up last, so a day is read from the raw rows once
   and never again. Today is always rolled up again, because it is the only day that moves. */
async function refreshSiteDaily(db, today) {
  const through = await panelMetaGet(db, "site_daily_through");
  let fromDay = today;
  if (!through) {
    /* First run after this shipped: roll the whole history up once, in a single pass. */
    let since = "";
    try {
      const row = await db.prepare("SELECT MIN(day) AS since FROM site_pageviews").first();
      since = String((row && row.since) || "");
    } catch (_) { since = ""; }
    if (since && since < today) fromDay = since;
  } else if (through < today) {
    fromDay = shiftDayKey(through, 1);
  }
  if (fromDay > today) fromDay = today;
  await rollupSiteDays(db, fromDay, today);
  await panelMetaSet(db, "site_daily_through", today);
}

/* The first day a place is known for. It never moves once it is set, because a finished day
   is rolled up with the columns it already has. */
async function siteGeoSince(db) {
  const stored = await panelMetaGet(db, "site_geo_since");
  if (stored) return stored;
  let since = "";
  try {
    const row = await db.prepare("SELECT MIN(day) AS since FROM site_daily_geo WHERE level = 'area' AND country <> ''").first();
    since = String((row && row.since) || "");
  } catch (_) { since = ""; }
  if (since) await panelMetaSet(db, "site_geo_since", since);
  return since;
}

/* ---- Where a visit came from -------------------------------------------------
   Cloudflare resolves the visitor's network to a country, a first-level region (the
   governorate in Egypt), a city, and the colo that served the request. Those values ride
   along on the pageview row that is written anyway, so the geography costs no extra write
   and nothing extra on the page load. None of it is an IP address or a GPS position: the
   row keeps the same daily visitor hash, and the place is the one shared by everyone on
   that network. */
const PAGEVIEW_GEO_COLUMNS = [["country", "TEXT"], ["region", "TEXT"], ["region_code", "TEXT"], ["city", "TEXT"], ["colo", "TEXT"]];
let pageviewGeoReady = null;

async function ensurePageviewGeoColumns(db) {
  if (pageviewGeoReady !== null) return pageviewGeoReady;
  let have = null;
  try {
    const info = await db.prepare("SELECT name FROM pragma_table_info('site_pageviews')").all();
    have = new Set((info.results || []).map(row => String(row.name)));
  } catch (error) {
    /* Some D1 versions do not answer the pragma. The ALTERs below still say what exists,
       because a column that is already there reports itself as a duplicate. */
    have = null;
  }
  let ok = true;
  for (const column of PAGEVIEW_GEO_COLUMNS) {
    if (have && have.has(column[0])) continue;
    try {
      await db.prepare("ALTER TABLE site_pageviews ADD COLUMN " + column[0] + " " + column[1]).run();
    } catch (error) {
      const message = String(error && error.message || "");
      if (!/duplicate column/i.test(message)) {
        ok = false;
        console.error("Pageview geo column failed:", column[0], message);
      }
    }
  }
  pageviewGeoReady = ok;
  return pageviewGeoReady;
}

function pageviewGeo(request) {
  const cf = request && request.cf;
  if (!cf) return null;
  const clean = input => String(input == null ? "" : input).replace(/\s+/g, " ").trim().slice(0, 60);
  const country = clean(cf.country).toUpperCase();
  if (!country) return null;
  return {
    country: country,
    region: clean(cf.region),
    regionCode: clean(cf.regionCode).toUpperCase(),
    city: clean(cf.city),
    colo: clean(cf.colo).toUpperCase()
  };
}

// Fire-and-forget: the page response never waits for this write.
/* «متحسبش زياراتى»: المفتاح في الأرقام بيحط كوكي على الجهاز ده، والعدّ بيحصل هنا على السيرفر
   قبل ما المتصفح يعرف حاجة — فالكوكي هو الطريقة الوحيدة اللي تمنع زيارات الجهاز من غير ما
   نخمّن مين صاحب الجهاز. */
function deviceAsksNotToCount(request) {
  const cookies = String((request && request.headers && request.headers.get("cookie")) || "");
  return /(?:^|;\s*)dawly_no_count=1(?:;|$)/.test(cookies);
}
/* ---- Owner device mark -------------------------------------------------------
   His own phones and laptops must not be counted as visitors. The pageview is written
   here, in the worker, before any page script runs, so the only thing the server can see
   on a plain page request is a cookie. This one is minted only for a verified owner
   session (POST /api/admin/owner-device) and signed, so a visitor cannot make one. */
const OWNER_COOKIE = "dawly_owner";
const OWNER_COOKIE_SECONDS = 400 * 24 * 3600;

async function ownerCookieSignature(env, expires) {
  const secret = String((env && env.VISIT_SALT) || "aldawly-pageviews") + "|owner-device";
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(secret), {name:"HMAC", hash:"SHA-256"}, false, ["sign"]);
  const sig = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(String(expires)));
  return Array.from(new Uint8Array(sig)).slice(0, 16).map(b => b.toString(16).padStart(2, "0")).join("");
}

function ownerCookieRaw(request) {
  const cookies = String((request && request.headers && request.headers.get("cookie")) || "");
  const match = cookies.match(/(?:^|;\s*)dawly_owner=([^;]+)/);
  return match ? decodeURIComponent(match[1]) : "";
}

/* True when this request comes from a browser the owner has signed in on. */
async function ownerDeviceRequest(request, env) {
  const raw = ownerCookieRaw(request);
  if (!raw) return false;
  const parts = raw.split(".");
  if (parts.length !== 2) return false;
  const expires = parts[0], sig = parts[1];
  if (!/^\d{10,16}$/.test(expires) || !/^[0-9a-f]{16,64}$/.test(sig)) return false;
  if (Number(expires) < Math.floor(Date.now() / 1000)) return false;
  const expected = await ownerCookieSignature(env, expires);
  return sig === expected;
}


/* ---- Analytics exclusion: Muse/review + owner/admin are not customers ----
   One gate for every analytics write. A real Chrome review browser has a normal
   user-agent, so this also uses the owner/no-count cookies, a valid admin
   Authorization header, preview/admin/test URL markers (request URL, Referer
   or the page URL a tracker sends), automation/prefetch headers, Cloudflare
   verified-bot data, and explicit tracker flags. */
function analyticsUrlExcluded(raw) {
  if (!raw) return false;
  try {
    const u = new URL(String(raw), "https://aldawly.dpdns.org");
    const path = String(u.pathname || "").toLowerCase();
    const q = u.searchParams;
    if (/(^|\/)(admin|panel)(\/|$|\.html$)/.test(path) || path.indexOf("preview") > -1) return true;
    if (q.get("admin") === "1" || q.get("preview") === "1" || q.get("test") === "1" ||
        q.get("muse") === "1" || q.get("monitor") === "1" || q.get("debug") === "1" ||
        q.get("no_count") === "1" || q.get("analytics") === "off") return true;
    if (/^(muse|test|monitor|preview|admin|internal)$/i.test(String(q.get("utm_source") || ""))) return true;
  } catch (_) {}
  return false;
}
function analyticsBodyExcluded(body) {
  if (!body || typeof body !== "object") return false;
  if (body.automation === true || body.excludeAnalytics === true || body.analyticsExcluded === true) return true;
  if (/^(muse|test|monitor|preview|admin|internal)$/i.test(String(body.source || ""))) return true;
  const text = [body.productName, body.customerName, body.detail, body.term].map(v => String(v || "")).join(" ").toLowerCase();
  if (text.indexOf("zzz") > -1 || /(^|\s)(test|تجرب)/.test(text)) return true;
  return analyticsUrlExcluded(body.pageUrl || body.url || body.referrer || body.referer || "");
}
async function analyticsExcludedRequest(request, env, body) {
  try {
    if (!analyticsCleanupDone) await cleanupIdentifiableAnalytics(env);
    const ua = String(request.headers.get("user-agent") || "");
    if (!ua.trim() || PAGEVIEW_BOT_RE.test(ua)) return true;
    const purpose = String(request.headers.get("sec-purpose") || request.headers.get("purpose") || request.headers.get("x-purpose") || "").toLowerCase();
    if (purpose.indexOf("prefetch") > -1 || purpose.indexOf("prerender") > -1) return true;
    if (request.headers.get("x-muse") || request.headers.get("x-analytics-exclude")) return true;
    const cf = request.cf || {};
    if (cf.verifiedBotCategory || (cf.botManagement && cf.botManagement.verifiedBot)) return true;
    if (deviceAsksNotToCount(request)) return true;
    if (analyticsUrlExcluded(request.url)) return true;
    if (analyticsUrlExcluded(request.headers.get("referer") || request.headers.get("referrer") || "")) return true;
    if (analyticsBodyExcluded(body)) return true;
    if (await ownerDeviceRequest(request, env)) return true;
    if (String(request.headers.get("Authorization") || "")) {
      const who = await adminEmailFromRequest(request);
      if (!who.error) return true;
    }
  } catch (_) {}
  return false;
}
/* One-time clean of the rows that are identifiable as test/preview traffic.
   Visitor ids that only ever produced a zzz/test event are removed from every
   analytics table; preview/admin pageview paths are removed and the daily
   rollups rebuilt. Unidentifiable past review visits cannot be separated from
   customers (no UA/IP is stored), so nothing else is guessed or deleted. */
let analyticsCleanupDone = false;
async function cleanupIdentifiableAnalytics(env) {
  if (analyticsCleanupDone || !env || !env.VISITS_DB) return;
  analyticsCleanupDone = true;
  const db = env.VISITS_DB;
  try {
    await ensureNumberTables(db);
    if (await panelMetaGet(db, "analytics_exclude_v1") === "done") return;
    const run = async sql => { try { await db.prepare(sql).run(); } catch (_) {} };
    await run("CREATE TABLE IF NOT EXISTS excluded_analytics_visitors (visitor_id TEXT PRIMARY KEY, reason TEXT NOT NULL, created_at TEXT NOT NULL)");
    const now = new Date().toISOString();
    const collect = [
      "SELECT visitor_id FROM insight_events WHERE lower(product_name) LIKE '%zzz%' OR lower(product_name) LIKE '%test%' OR lower(detail) LIKE '%zzz%' OR lower(detail) LIKE '%test%' OR lower(customer_name) LIKE '%test%' OR lower(customer_name) LIKE '%zzz%'",
      "SELECT visitor_id FROM search_misses WHERE lower(term) LIKE '%zzz%' OR lower(term) LIKE '%test%' OR term LIKE '%تجرب%'",
      "SELECT visitor_id FROM store_events WHERE lower(product_name) LIKE '%zzz%' OR lower(product_name) LIKE '%test%' OR lower(product_id) LIKE '%zzz%' OR lower(product_id) LIKE '%test%'"
    ];
    for (const q of collect) {
      try {
        await db.prepare("INSERT OR IGNORE INTO excluded_analytics_visitors (visitor_id, reason, created_at) SELECT DISTINCT visitor_id, 'known-test', ? FROM (" + q + ") WHERE visitor_id <> ''").bind(now).run();
      } catch (_) {}
    }
    for (const table of ["insight_events","search_misses","store_events","product_views","site_visits","traffic_sources","visitor_sessions"]) {
      await run("DELETE FROM " + table + " WHERE visitor_id IN (SELECT visitor_id FROM excluded_analytics_visitors)");
    }
    await run("DELETE FROM insight_events WHERE lower(product_name) LIKE '%zzz%' OR lower(product_name) LIKE '%test%' OR lower(detail) LIKE '%zzz%' OR lower(detail) LIKE '%test%' OR lower(customer_name) LIKE '%test%'");
    await run("DELETE FROM search_misses WHERE lower(term) LIKE '%zzz%' OR lower(term) LIKE '%test%' OR term LIKE '%تجرب%'");
    await run("DELETE FROM store_events WHERE lower(product_name) LIKE '%zzz%' OR lower(product_name) LIKE '%test%' OR lower(product_id) LIKE '%zzz%' OR lower(product_id) LIKE '%test%'");
    await run("DELETE FROM traffic_sources WHERE lower(source) IN ('muse','test','monitor','preview','admin','internal')");
    await run("DELETE FROM site_pageviews WHERE lower(path) LIKE '%preview%' OR lower(path) LIKE '/admin%' OR lower(path) LIKE '/panel%'");
    await run("DELETE FROM site_daily");
    await run("DELETE FROM site_daily_path");
    await run("DELETE FROM site_daily_geo");
    await panelMetaSet(db, "site_daily_through", "");
    await panelCacheClear(db, "numbers:");
    await panelMetaSet(db, "analytics_exclude_v1", "done");
  } catch (error) {
    analyticsCleanupDone = false;
    console.error("Analytics cleanup failed:", safeErrorMessage(error));
  }
}

/* POST /api/admin/owner-device — owner only. Marks this browser as the owner's so none of
   its page views are counted; DELETE removes the mark. */
async function handleAdminOwnerDevice(request, env) {
  const headers = {"content-type":"application/json; charset=utf-8", "cache-control":"no-store"};
  const auth = await adminEmailFromRequest(request);
  if (auth.error) return new Response(JSON.stringify({error: auth.error}), {status: auth.status || 401, headers});
  if (request.method === "POST") {
    const expires = Math.floor(Date.now() / 1000) + OWNER_COOKIE_SECONDS;
    const sig = await ownerCookieSignature(env, expires);
    return new Response(JSON.stringify({ok:true, email: auth.email}), {status:200, headers:{
      ...headers,
      "set-cookie": OWNER_COOKIE + "=" + expires + "." + sig + "; path=/; max-age=" + OWNER_COOKIE_SECONDS + "; samesite=lax; secure"
    }});
  }
  if (request.method === "DELETE") {
    return new Response(JSON.stringify({ok:true}), {status:200, headers:{
      ...headers,
      "set-cookie": OWNER_COOKIE + "=; path=/; max-age=0; samesite=lax; secure"
    }});
  }
  return new Response(JSON.stringify({error:"Method not allowed."}), {status:405, headers:{...headers, allow:"POST, DELETE"}});
}

function recordPageview(request, env, ctx, url, response) {
  try {
    if (!env || !env.VISITS_DB) return;
    if (request.method !== "GET") return;
    if (deviceAsksNotToCount(request)) return;
    const path = url.pathname;
    if (path === "/admin" || path.indexOf("/admin/") === 0 || path === "/admin.html") return;
    if (path.indexOf("/api/") === 0) return;
    /* Count the real shop pages a customer opens: home, product list, a product,
       brands and favorites. The AI catalogue is fetched by crawlers, not customers,
       so it is not counted as a visit any more. */
    const counted = path === "/" || path === "/index.html" || path === "/products" ||
      path === "/products.html" || path === "/product" || path === "/product.html" ||
      path === "/favorites" || path === "/favorites.html" || path === "/brands" ||
      path.indexOf("/brands/") === 0;
    if (!counted) return;
    if (PAGEVIEW_SKIP_RE.test(path)) return;
    const type = String(response.headers.get("content-type") || "");
    if (type.indexOf("text/html") === -1) return;
    if (response.status !== 200) return;
    const ua = String(request.headers.get("user-agent") || "");
    if (!ua.trim()) return;
    if (PAGEVIEW_BOT_RE.test(ua)) return;
    /* Cloudflare-verified bots (search/AI crawlers) are not customers. */
    const cf = request.cf || {};
    if (cf.verifiedBotCategory) return;
    if (cf.botManagement && cf.botManagement.verifiedBot) return;
    const task = (async () => {
      /* Muse/review, preview/test and his own/admin device never land in the count. */
      if (await analyticsExcludedRequest(request, env)) return;
      const day = cairoDayKey(new Date());
      const visitor = await pageviewVisitorKey(day, request, env);
      const db = await ensurePageviewTable(env);
      if (!db) return;
      const geo = pageviewGeo(request);
      if (geo && await ensurePageviewGeoColumns(db)) {
        await db.prepare(
          "INSERT INTO site_pageviews (day, path, visitor, views, updated_at, country, region, region_code, city, colo) VALUES (?, ?, ?, 1, ?, ?, ?, ?, ?, ?) ON CONFLICT(day, path, visitor) DO UPDATE SET views = views + 1, updated_at = excluded.updated_at, country = excluded.country, region = excluded.region, region_code = excluded.region_code, city = excluded.city, colo = excluded.colo"
        ).bind(day, pageviewPathKey(path), visitor, Date.now(), geo.country, geo.region, geo.regionCode, geo.city, geo.colo).run();
        return;
      }
      await db.prepare(
        "INSERT INTO site_pageviews (day, path, visitor, views, updated_at) VALUES (?, ?, ?, 1, ?) ON CONFLICT(day, path, visitor) DO UPDATE SET views = views + 1, updated_at = excluded.updated_at"
      ).bind(day, pageviewPathKey(path), visitor, Date.now()).run();
    })();
    if (ctx && typeof ctx.waitUntil === "function") ctx.waitUntil(task.catch(error => console.error("Pageview write failed:", error && error.message)));
    else task.catch(error => console.error("Pageview write failed:", error && error.message));
  } catch (error) {
    console.error("Pageview skipped:", error && error.message);
  }
}

// GET /api/admin/visits — owner only. Nothing here is exposed to visitors.
async function handleAdminVisits(request, env) {
  const auth = await adminEmailFromRequest(request);
  if (auth.error) {
    return new Response(JSON.stringify({error: auth.error}), {status: auth.status || 401, headers: {"content-type":"application/json; charset=utf-8", "cache-control":"no-store"}});
  }
  const db = env && env.VISITS_DB;
  if (!db) return new Response(JSON.stringify({error:"Storage unavailable."}), {status:503, headers:{"content-type":"application/json; charset=utf-8","cache-control":"no-store"}});
  const json = payload => new Response(JSON.stringify(payload), {status:200, headers:{"content-type":"application/json; charset=utf-8","cache-control":"no-store"}});
  try {
    await ensurePageviewTable(env);
    await ensureNumberTables(db);
    await cleanupIdentifiableAnalytics(env);
    const today = cairoDayKey(new Date());
    const cacheKey = "numbers:visits:" + today;
    const cached = await panelCacheRead(db, cacheKey);
    if (cached) return json(cached);
    const yesterday = shiftDayKey(today, -1);
    const from7 = shiftDayKey(today, -6);
    const from30 = shiftDayKey(today, -29);
    await refreshSiteDaily(db, today);
    const [dayRows, topRows] = await Promise.all([
      db.prepare("SELECT day, pageviews, visitors FROM site_daily ORDER BY day").all(),
      db.prepare("SELECT path, SUM(pageviews) AS views, SUM(visitors) AS visitors FROM site_daily_path WHERE day >= ? AND day <= ? GROUP BY path ORDER BY views DESC LIMIT 10").bind(from30, today).all()
    ]);
    const byDay = new Map();
    for (const row of (dayRows.results || [])) {
      byDay.set(String(row.day), {pageviews: Number(row.pageviews) || 0, visits: Number(row.visitors) || 0});
    }
    const range = (fromDay, toDay) => {
      const total = {pageviews: 0, visits: 0};
      for (const [day, row] of byDay) {
        if (day < fromDay || day > toDay) continue;
        total.pageviews += row.pageviews;
        total.visits += row.visits;
      }
      return total;
    };
    /* آخر 60 يوم بالتفصيل: نفس الاستعلام الواحد فوق (site_daily صف لكل يوم)، فالشاشة
       تقدر ترسم 7 أيام أو 30، وتقارن بالفترة اللي قبلهم، من غير أي قراءة زيادة. */
    const series = [];
    for (let i = 59; i >= 0; i--) {
      const key = shiftDayKey(today, -i);
      const found = byDay.get(key) || {pageviews:0, visits:0};
      series.push({day:key, pageviews:found.pageviews, visits:found.visits});
    }
    /* The visitor hash is salted per Cairo day, so a visitor can never be the same person
       across two days: adding the days up is the same number the raw table used to count
       once over the whole history. */
    const payload = {
      today, yesterday, from7, from30,
      stats: {
        today: range(today, today),
        yesterday: range(yesterday, yesterday),
        last7: range(from7, today),
        last30: range(from30, today),
        /* الفترة اللي قبلها، عشان الشاشة تقول «أكتر ولا أقل من قبل» من نفس الأرقام
           بدل ما تخمّن نسبة. */
        previous7: range(shiftDayKey(today, -13), shiftDayKey(today, -7)),
        previous30: range(shiftDayKey(today, -59), shiftDayKey(today, -30)),
        allTime: range("0000-01-01", "9999-12-31")
      },
      topPages: (topRows.results || []).map(row => ({path:String(row.path), pageviews:Number(row.views)||0, visits:Number(row.visitors)||0})),
      /* أول يوم بدأ فيه العدّ. الشاشة بتستخدمه عشان ما تقارنش بفترة كانت قبل بداية
         العدّ أصلاً، لأن الفرق وقتها بيبان كأنه نمو وهو مجرد إن العدّ لسه بادئ. */
      since: (dayRows.results || []).length ? String(dayRows.results[0].day) : "",
      daily: series
    };
    await panelCacheWrite(db, cacheKey, payload, PANEL_CACHE_MS);
    return json(payload);
  } catch (error) {
    console.error("Admin visits failed:", error && error.message);
    return new Response(JSON.stringify({error:"تعذر تحميل الزيارات حاليًا."}), {status:503, headers:{"content-type":"application/json; charset=utf-8","cache-control":"no-store"}});
  }
}

/* The region Cloudflare returns for Egypt is the governorate, named in English and coded
   with its ISO 3166-2 code. The panel is Arabic, so the code and the usual English
   spellings both resolve to the governorate's Arabic name; a name neither list knows is
   shown exactly as it arrived instead of being dropped or guessed at. */
const EG_GOVERNORATES = {
  ALX:"الإسكندرية", ASN:"أسوان", AST:"أسيوط", BA:"البحر الأحمر", BH:"البحيرة", BNS:"بني سويف",
  C:"القاهرة", DK:"الدقهلية", DT:"دمياط", FYM:"الفيوم", GH:"الغربية", GZ:"الجيزة", IS:"الإسماعيلية",
  JS:"جنوب سيناء", KB:"القليوبية", KFS:"كفر الشيخ", KN:"قنا", LX:"الأقصر", MN:"المنيا",
  MNF:"المنوفية", MT:"مطروح", PTS:"بورسعيد", SHG:"سوهاج", SHR:"الشرقية", SIN:"شمال سيناء",
  SUZ:"السويس", WAD:"الوادي الجديد"
};
const EG_GOVERNORATE_ALIASES = {
  "alexandria":"ALX", "al iskandariyah":"ALX", "iskandariyah":"ALX", "al iskandariya":"ALX", "alex":"ALX",
  "aswan":"ASN", "asyut":"AST", "assiut":"AST", "as yut":"AST",
  "red sea":"BA", "al bahr al ahmar":"BA", "bahr al ahmar":"BA",
  "beheira":"BH", "el beheira":"BH", "behera":"BH", "al buhayrah":"BH", "buhayrah":"BH",
  "beni suef":"BNS", "bani suwayf":"BNS", "bani sweif":"BNS",
  "cairo":"C", "al qahirah":"C", "qahirah":"C", "al qahira":"C",
  "dakahlia":"DK", "ad daqahliyah":"DK", "daqahliyah":"DK", "daqahlia":"DK",
  "damietta":"DT", "dumyat":"DT", "domyat":"DT",
  "faiyum":"FYM", "fayoum":"FYM", "fayyum":"FYM", "al fayyum":"FYM",
  "gharbia":"GH", "gharbiya":"GH", "el gharbia":"GH", "al gharbiyah":"GH", "gharbiyah":"GH",
  "giza":"GZ", "al jizah":"GZ", "jizah":"GZ",
  "ismailia":"IS", "ismailiya":"IS", "al ismailiyah":"IS", "al isma iliyah":"IS", "isma iliyah":"IS",
  "south sinai":"JS", "janub sina":"JS", "sinai janub":"JS",
  "qalyubia":"KB", "qalyubiya":"KB", "kalyoubia":"KB", "al qalyubiyah":"KB", "qalyubiyah":"KB",
  "kafr el sheikh":"KFS", "kafr elsheikh":"KFS", "kafr ash shaykh":"KFS", "kafr al shaykh":"KFS",
  "qena":"KN", "qina":"KN", "kena":"KN",
  "luxor":"LX", "al uqsur":"LX", "uqsur":"LX",
  "minya":"MN", "el minya":"MN", "al minya":"MN", "minia":"MN",
  "monufia":"MNF", "menoufia":"MNF", "menofia":"MNF", "al minufiyah":"MNF", "minufiyah":"MNF",
  "matrouh":"MT", "matruh":"MT", "marsa matruh":"MT",
  "port said":"PTS", "portsaid":"PTS", "bur said":"PTS", "bur sa id":"PTS",
  "sohag":"SHG", "suhag":"SHG", "suhaj":"SHG",
  "sharqia":"SHR", "sharkia":"SHR", "el sharkia":"SHR", "ash sharqiyah":"SHR", "sharqiyah":"SHR",
  "north sinai":"SIN", "shamal sina":"SIN",
  "suez":"SUZ", "as suways":"SUZ", "suways":"SUZ",
  "new valley":"WAD", "al wadi al jadid":"WAD", "wadi al jadid":"WAD", "wadi el gedid":"WAD"
};
/* Only names that mean one place are translated. Anything else keeps the name Cloudflare
   sent, which is honest about the area instead of turning it into a wrong Arabic city. */
const EG_CITY_NAMES = {
  "cairo":"القاهرة", "al qahirah":"القاهرة", "new cairo":"القاهرة الجديدة",
  "alexandria":"الإسكندرية", "al iskandariyah":"الإسكندرية", "giza":"الجيزة", "al jizah":"الجيزة",
  "tanta":"طنطا", "el mahalla el kubra":"المحلة الكبرى", "mahalla el kubra":"المحلة الكبرى",
  "al mahallah al kubra":"المحلة الكبرى", "mahallah al kubra":"المحلة الكبرى",
  "mansoura":"المنصورة", "el mansoura":"المنصورة", "al mansurah":"المنصورة",
  "talkha":"طلخا", "mit ghamr":"ميت غمر",
  "samannoud":"سمنود", "kafr el zayat":"كفر الزيات", "zifta":"زفتى", "desouk":"دسوق",
  "zagazig":"الزقازيق", "az zaqaziq":"الزقازيق", "bilbeis":"بلبيس", "10th of ramadan":"العاشر من رمضان",
  "port said":"بورسعيد", "bur said":"بورسعيد", "suez":"السويس", "as suways":"السويس",
  "ismailia":"الإسماعيلية", "al ismailiyah":"الإسماعيلية", "aswan":"أسوان",
  "luxor":"الأقصر", "al uqsur":"الأقصر", "asyut":"أسيوط", "sohag":"سوهاج", "suhaj":"سوهاج",
  "qena":"قنا", "qina":"قنا", "minya":"المنيا", "al minya":"المنيا",
  "beni suef":"بني سويف", "bani suwayf":"بني سويف",
  "fayoum":"الفيوم", "faiyum":"الفيوم", "al fayyum":"الفيوم", "damietta":"دمياط", "dumyat":"دمياط",
  "damanhur":"دمنهور", "kafr el sheikh":"كفر الشيخ", "kafr ash shaykh":"كفر الشيخ",
  "shibin el kom":"شبين الكوم", "shibin al kawm":"شبين الكوم", "banha":"بنها",
  "hurghada":"الغردقة", "sharm el sheikh":"شرم الشيخ", "marsa matruh":"مرسى مطروح",
  "obour":"العبور", "sadat city":"مدينة السادات", "borg el arab":"برج العرب"
};

function placeKey(input) {
  return String(input == null ? "" : input)
    .normalize("NFD").replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/['’`]/g, "")
    .replace(/[-_]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function egyptGovernorateLabel(regionCode, region) {
  const code = String(regionCode || "").toUpperCase().replace(/^EG-/, "");
  if (code && EG_GOVERNORATES[code]) return EG_GOVERNORATES[code];
  const alias = EG_GOVERNORATE_ALIASES[placeKey(region)];
  if (alias && EG_GOVERNORATES[alias]) return EG_GOVERNORATES[alias];
  return String(region || "").trim();
}

function egyptCityLabel(city) {
  const key = placeKey(city);
  return EG_CITY_NAMES[key] || String(city || "").trim();
}

/* GET /api/admin/visit-geo?days=1|7|30 — owner only. Where the visits came from: every
   governorate with the cities under it, and any country outside Egypt as its country name.
   The measure is the one the visits block already uses — distinct visitors per Cairo day,
   so a visitor who opens five pages counts once — and it is the same pageview table, not a
   second counter. Nothing before the geography columns existed is invented or backfilled. */
async function handleAdminVisitGeo(request, env, url) {
  const json = (data, status) => new Response(JSON.stringify(data), {status: status || 200, headers:{"content-type":"application/json; charset=utf-8", "cache-control":"no-store"}});
  const auth = await adminEmailFromRequest(request);
  if (auth.error) return json({error: auth.error}, auth.status || 401);
  const db = env && env.VISITS_DB;
  if (!db) return json({error:"Storage unavailable."}, 503);
  const asked = Number(url.searchParams.get("days") || 7);
  const days = asked === 1 || asked === 30 ? asked : 7;
  try {
    await ensurePageviewTable(env);
    await ensureNumberTables(db);
    const today = cairoDayKey(new Date());
    const cacheKey = "numbers:geo:" + days + ":" + today;
    const cached = await panelCacheRead(db, cacheKey);
    if (cached) return json(cached);
    if (!await ensurePageviewGeoColumns(db)) return json({days, ready:false, areas:[], total:0, missing:0, since:""});
    const from = shiftDayKey(today, -(days - 1));
    await refreshSiteDaily(db, today);
    /* The areas come from the area rows and the cities from the city rows: one governorate's
       visitors are counted once even when they opened two of its cities, exactly as the raw
       table counted them. */
    const [areaRows, cityRows] = await Promise.all([
      db.prepare("SELECT country, region, region_code, SUM(pageviews) AS views, SUM(visitors) AS visitors FROM site_daily_geo WHERE level = 'area' AND day >= ? AND day <= ? GROUP BY country, region, region_code").bind(from, today).all(),
      db.prepare("SELECT country, region, region_code, city, SUM(visitors) AS visitors FROM site_daily_geo WHERE level = 'city' AND day >= ? AND day <= ? AND city <> '' GROUP BY country, region, region_code, city").bind(from, today).all()
    ]);
    const keyOf = row => {
      const country = String(row.country || "").toUpperCase();
      const code = String(row.region_code || "").toUpperCase().replace(/^EG-/, "");
      const region = String(row.region || "");
      return {country, code, region, key: country === "EG" ? "EG:" + (code || region || "?") : country};
    };
    const areas = new Map();
    let missing = 0;
    for (const row of (areaRows.results || [])) {
      const country = String(row.country || "").toUpperCase();
      /* A visit recorded before the place columns existed has no place: it is its own row,
         never a country called "". */
      if (!country) { missing += Number(row.visitors) || 0; continue; }
      const found = keyOf(row);
      if (!areas.has(found.key)) {
        areas.set(found.key, {
          key: found.key,
          country: found.country,
          egypt: found.country === "EG",
          label: found.country === "EG" ? egyptGovernorateLabel(found.code, found.region) : "",
          visitors: 0,
          views: 0,
          cities: []
        });
      }
      const area = areas.get(found.key);
      area.visitors += Number(row.visitors) || 0;
      area.views += Number(row.views) || 0;
    }
    for (const row of (cityRows.results || [])) {
      const area = areas.get(keyOf(row).key);
      if (!area) continue;
      area.cities.push({name: area.egypt ? egyptCityLabel(row.city) : String(row.city || "").trim(), visitors: Number(row.visitors) || 0});
    }
    const list = Array.from(areas.values()).sort((a, b) => b.visitors - a.visitors);
    /* The rows on the screen have to add up to the total under them. Every visit in the
       period is either in a place we know (a governorate or a country outside Egypt) or in
       the row for the visits recorded before the place columns existed. Nothing is dropped
       from the sum, and the long tail folds into one «أخرى» row instead of being cut off. */
    const rows = list.slice();
    if (missing > 0) rows.push({key:"unknown", country:"", egypt:false, label:"", visitors: missing, views: 0, cities: []});
    if (rows.length > 40) {
      const tail = rows.splice(39);
      rows.push({key:"more", country:"", egypt:false, label:"", visitors: tail.reduce((sum, area) => sum + area.visitors, 0), views: tail.reduce((sum, area) => sum + area.views, 0), cities: []});
    }
    const total = rows.reduce((sum, area) => sum + area.visitors, 0);
    const payload = {
      days: days,
      from: from,
      to: today,
      ready: true,
      total: total,
      missing: missing,
      since: await siteGeoSince(db),
      areas: rows.map(area => ({
        key: area.key,
        country: area.country,
        egypt: area.egypt,
        label: area.label,
        visitors: area.visitors,
        views: area.views,
        share: total ? Math.round(area.visitors / total * 100) : 0,
        cities: area.cities.sort((a, b) => b.visitors - a.visitors).slice(0, 12)
      }))
    };
    await panelCacheWrite(db, cacheKey, payload, PANEL_CACHE_MS);
    return json(payload);
  } catch (error) {
    console.error("Admin visit geography failed:", error && error.message);
    return json({error:"تعذر تحميل أماكن الزيارات."}, 503);
  }
}


function validVisitDay(day) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) return false;
  const date = new Date(day + "T00:00:00Z");
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === day;
}


/* ---- Store-admin web push (OneSignal) ------------------------------------
   The REST API key lives in the Pages environment as ONESIGNAL_REST_API_KEY.
   With no key configured every caller below is a no-op. */
const PUSH_APP_ID = "d87b624d-3b5b-46a9-aac0-ff545ae24022";
const VISIT_PUSH_WINDOW_MS = 10 * 60 * 1000;
let lastVisitPushAt = 0;

/* The key comes from the Pages environment when it is set there, otherwise from
   the one-time setup stored in D1 by /api/admin/onesignal-key. */
async function resolvePushKey(env) {
  if (env && env.ONESIGNAL_REST_API_KEY) return env.ONESIGNAL_REST_API_KEY;
  if (!env || !env.VISITS_DB) return "";
  try {
    const row = await env.VISITS_DB.prepare("SELECT value FROM app_secrets WHERE key = 'onesignal_rest_api_key'").first();
    return row ? String(row.value || "") : "";
  } catch (_) {
    return "";
  }
}

/* Every server-side push attempt is written down, so "the notification did not arrive"
   can be answered from the record instead of guessed at. */
async function logPushAttempt(env, stage, message) {
  if (!env || !env.VISITS_DB) return;
  try {
    await env.VISITS_DB.prepare("CREATE TABLE IF NOT EXISTS push_logs (id INTEGER PRIMARY KEY AUTOINCREMENT, ts INTEGER NOT NULL, stage TEXT, message TEXT, ua TEXT)").run();
    await env.VISITS_DB.prepare("INSERT INTO push_logs(ts, stage, message, ua) VALUES(?,?,?,?)")
      .bind(Date.now(), String(stage).slice(0, 60), String(message).slice(0, 300), "server").run();
  } catch (_) {}
}

async function sendAdminPush(env, opts) {
  const result = await sendAdminPushOnce(env, opts);
  await logPushAttempt(env, "push-send", JSON.stringify({
    kind: (opts && opts.data && opts.data.kind) || "admin",
    title: (opts && opts.title) || "",
    sent: !!result.sent,
    reason: result.reason || null,
    id: result.id || null,
    recipients: result.recipients === undefined ? null : result.recipients,
    status: result.status || null
  }));
  return result;
}

async function sendAdminPushOnce(env, opts) {
  const apiKey = await resolvePushKey(env);
  if (!apiKey) return { sent: false, reason: "push-not-configured" };
  const payload = {
    app_id: PUSH_APP_ID,
    target_channel: "push",
    filters: [{ field: "tag", key: "store_admin", relation: "=", value: "true" }],
    headings: { en: opts.title, ar: opts.title },
    contents: { en: opts.body, ar: opts.body },
    url: opts.url || "https://aldawly.dpdns.org/admin"
  };
  if (opts.data) payload.data = opts.data;
  try {
    /* OneSignal issues two key formats. The current App API key (os_v2_app_...) is
       sent as "Key <value>"; the older UUID-style REST key has historically also
       been accepted as "Basic <value>" on the legacy host. Try the format that
       matches the stored key first and fall back to the other one, so either kind
       of key works without asking the store owner which one he copied. */
    const attempts = String(apiKey).startsWith("os_v2_app_")
      ? [
        { scheme: "Key", url: "https://api.onesignal.com/notifications" },
        { scheme: "Basic", url: "https://onesignal.com/api/v1/notifications" }
      ]
      : [
        { scheme: "Key", url: "https://api.onesignal.com/notifications" },
        { scheme: "Basic", url: "https://api.onesignal.com/notifications" },
        { scheme: "Basic", url: "https://onesignal.com/api/v1/notifications" },
        { scheme: "Key", url: "https://onesignal.com/api/v1/notifications" }
      ];
    const tried = [];
    let response = null;
    let result = {};
    for (const attempt of attempts) {
      response = await fetch(attempt.url, {
        method: "POST",
        headers: { "content-type": "application/json", authorization: attempt.scheme + " " + apiKey },
        body: JSON.stringify(payload),
        signal: AbortSignal.timeout(10000)
      });
      result = await response.json().catch(() => ({}));
      tried.push({ scheme: attempt.scheme, host: new URL(attempt.url).host, status: response.status, errors: (result && result.errors) || null });
      // A rejected credential is the only reason to try the next scheme.
      if (response.ok || (response.status !== 401 && response.status !== 403)) break;
    }
    if (!response.ok) {
      console.error("OneSignal rejected store push:", response.status, JSON.stringify(result.errors || result).slice(0, 300));
      return { sent: false, reason: "onesignal-" + response.status, status: response.status, errors: result.errors || null, tried };
    }
    // A bare 200 is acceptance of the request, not delivery. Only a message id proves
    // OneSignal took the notification, so that is what "sent" means here.
    const id = typeof result.id === "string" && result.id ? result.id : "";
    if (!id) {
      console.error("OneSignal accepted the request without a notification id:", JSON.stringify(result).slice(0, 300));
      return { sent: false, reason: "no-message-id", status: response.status, recipients: result.recipients === undefined ? null : result.recipients, raw: JSON.stringify(result).slice(0, 300) };
    }
    return { sent: true, id, recipients: result.recipients === undefined ? null : result.recipients };
  } catch (error) {
    console.error("OneSignal store push failed:", error && error.message);
    return { sent: false, reason: "network" };
  }
}

async function ensurePushState(env) {
  /* The table is created once and then only written to. Creating it on every call costs a
     DDL write, and a D1 quota error there used to abort the whole visit push. */
  try {
    await env.VISITS_DB.prepare("CREATE TABLE IF NOT EXISTS push_state (key TEXT PRIMARY KEY, last_sent_at INTEGER NOT NULL DEFAULT 0, pending INTEGER NOT NULL DEFAULT 0)").run();
  } catch (error) {
    console.warn("push_state create skipped:", safeErrorMessage(error).slice(0, 120));
  }
}

/* One visit notification per window at most, carrying the count since the last one,
   so a busy day cannot flood the admin phone. */
async function notifyNewVisit(env) {
  if (!env.VISITS_DB) return;
  await ensurePushState(env);
  const now = Date.now();
  let row = null;
  try {
    await env.VISITS_DB.prepare(
      "INSERT INTO push_state(key, last_sent_at, pending) VALUES('visits', 0, 1) ON CONFLICT(key) DO UPDATE SET pending = pending + 1"
    ).run();
    row = await env.VISITS_DB.prepare("SELECT last_sent_at, pending FROM push_state WHERE key = 'visits'").first();
  } catch (error) {
    /* The counter's own storage is rate limiting only. If it cannot be written the visit
       notification still goes out, because a missing alert is worse than a late one. */
    console.warn("Visit push state unavailable:", safeErrorMessage(error).slice(0, 120));
  }
  const last = row ? (Number(row.last_sent_at) || 0) : 0;
  const pending = row ? Math.max(1, Number(row.pending) || 0) : 1;
  if (row && now - last < VISIT_PUSH_WINDOW_MS) return;
  if (!row) {
    /* Without the table there is no shared clock, so this isolate keeps its own window.
       It is approximate, but it stops a burst of visits from becoming a burst of pushes. */
    if (now - lastVisitPushAt < VISIT_PUSH_WINDOW_MS) return;
    lastVisitPushAt = now;
  }
  if (row) {
    try {
      await env.VISITS_DB.prepare("UPDATE push_state SET last_sent_at = ?, pending = 0 WHERE key = 'visits'").bind(now).run();
    } catch (error) {
      console.warn("Visit push state update skipped:", safeErrorMessage(error).slice(0, 120));
    }
  }
  return await sendAdminPush(env, {
    title: "\u{1F440} زوار على متجر الدولي",
    body: pending === 1 ? "زائر جديد دخل الموقع الآن." : "دخل " + pending + " زوار جدد على الموقع في آخر ١٠ دقائق.",
    url: SITE + "/admin#numbers",
    data: { kind: "visit", count: pending }
  });
}


/* One-time setup for the OneSignal REST API key. Only a signed-in store admin can
   store it; the value is never returned. */
/* How old a saved order may be and still ring his phone. */
const ORDER_PUSH_MAX_AGE_MS = 30 * 60 * 1000;
const PUSH_ADMIN_EMAILS = ["elgoharemahmoud@gmail.com", "ahmedelgohare90@gmail.com"];

/* Verifies an admin Firebase ID token sent as "Authorization: Bearer <token>".
   Returns {email} for an allowed admin, or {error, status}. */
async function adminEmailFromRequest(request) {
  const match = String(request.headers.get("Authorization") || "").match(/^Bearer (.+)$/);
  if (!match) return { error: "Sign in first.", status: 401 };
  let email = "";
  let user = null;
  try {
    // Firebase verifies its own ID tokens through the Identity Toolkit lookup.
    // The public web API key is the one the page itself signs in with, so it always matches.
    const apiKey = FIREBASE_WEB_API_KEY;
    const info = await fetch("https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=" + encodeURIComponent(apiKey), {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ idToken: match[1] }),
      signal: AbortSignal.timeout(8000)
    });
    if (!info.ok) {
      console.error("Admin session lookup failed:", info.status, (await info.text().catch(() => "")).slice(0, 200));
      return { error: "Invalid session.", status: 401 };
    }
    const data = await info.json();
    user = data && data.users && data.users[0];
    email = String(user && user.email || "").toLowerCase();
  } catch (_) {
    return { error: "Could not verify the session.", status: 503 };
  }
  if (!PUSH_ADMIN_EMAILS.includes(email)) return { error: "This account is not allowed.", status: 403 };
  const google = Array.isArray(user && user.providerUserInfo) && user.providerUserInfo.some(p => p.providerId === "google.com");
  return { email, trusted: !!(user && (user.emailVerified === true || google)) };
}

async function sha256Hex(text) {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

async function handleOneSignalKey(request, env) {
  const url = new URL(request.url);
  if (request.method === "GET") {
    const storedKey = await resolvePushKey(env);
    /* ?diag=1 is admin-only: it reports what is actually stored and what OneSignal
       answers for it. The key itself is never returned, only its length, format
       prefix and SHA-256, so a caller can prove the stored bytes match what it sent. */
    if (url.searchParams.get("diag") !== "1") return visitJson({ configured: !!storedKey }, 200, request);
    const admin = await adminEmailFromRequest(request);
    if (admin.error) return visitJson({ error: admin.error }, admin.status, request);
    if (!storedKey) return visitJson({ configured: false }, 200, request);
    if (url.searchParams.get("subs") === "1") {
      /* Read-only: the real device list, from OneSignal's players endpoint (the newer
         /apps/{id}/subscriptions path answers 404 for this app). Summarised so the panel can
         say whether any device actually receives a push, not only that the key works. */
      let devices;
      try {
        const response = await fetch("https://api.onesignal.com/players?app_id=" + encodeURIComponent(PUSH_APP_ID) + "&limit=50", {
          headers: { authorization: "Key " + storedKey },
          signal: AbortSignal.timeout(10000)
        });
        const data = await response.json().catch(() => ({}));
        const players = Array.isArray(data.players) ? data.players : [];
        const tagged = players.filter(item => item && item.tags && String(item.tags.store_admin) === "true");
        const live = tagged.filter(item => item.invalid_identifier !== true && item.invalid_identifier !== "true");
        devices = {
          status: response.status,
          total: data.total_count === undefined ? players.length : data.total_count,
          tagged: tagged.length,
          live: live.length,
          dead: tagged.length - live.length,
          models: live.slice(0, 6).map(item => String(item.device_model || item.device_os || "").slice(0, 24))
        };
      } catch (error) {
        devices = { error: safeErrorMessage(error) };
      }
      return visitJson({ configured: true, appId: PUSH_APP_ID, devices }, 200, request);
    }
    if (url.searchParams.get("logs") === "1") {
      let logs = [];
      try {
        const rows = await env.VISITS_DB.prepare("SELECT ts, stage, message, ua FROM push_logs ORDER BY id DESC LIMIT 12").all();
        logs = (rows && rows.results) || [];
      } catch (error) {
        logs = [{ stage: "read-failed", message: safeErrorMessage(error) }];
      }
      return visitJson({ configured: true, logs }, 200, request);
    }
    if (url.searchParams.get("probe") === "1") {
      /* Isolates auth from everything else: a fake subscription id means nothing can be
         delivered, so a 200 or a complaint about the subscription proves the key was
         accepted, while an auth error proves OneSignal refused the key itself. */
      const probePayload = {
        app_id: PUSH_APP_ID,
        include_subscription_ids: ["00000000-0000-0000-0000-000000000000"],
        contents: { en: "test" }
      };
      const headers = { "content-type": "application/json", authorization: "Key " + storedKey };
      const body = JSON.stringify(probePayload);
      let probe;
      try {
        const response = await fetch("https://api.onesignal.com/notifications", {
          method: "POST",
          headers,
          body,
          signal: AbortSignal.timeout(10000)
        });
        probe = { status: response.status, body: (await response.text()).slice(0, 300) };
      } catch (error) {
        probe = { error: safeErrorMessage(error) };
      }
      return visitJson({
        configured: true,
        appId: PUSH_APP_ID,
        request: {
          method: "POST",
          url: "https://api.onesignal.com/notifications",
          headerNames: Object.keys(headers),
          authorizationScheme: "Key",
          authorizationValueLength: headers.authorization.length,
          keyLength: storedKey.length,
          bodyLength: body.length,
          bodyKeys: Object.keys(probePayload)
        },
        probe
      }, 200, request);
    }
    let appRead;
    try {
      const response = await fetch("https://api.onesignal.com/apps/" + encodeURIComponent(PUSH_APP_ID), {
        headers: { authorization: "Key " + storedKey },
        signal: AbortSignal.timeout(8000)
      });
      appRead = { status: response.status, body: (await response.text()).slice(0, 300) };
    } catch (error) {
      appRead = { error: safeErrorMessage(error) };
    }
    return visitJson({
      configured: true,
      appId: PUSH_APP_ID,
      keyLength: storedKey.length,
      keyPrefix: storedKey.slice(0, 11),
      keyHasWhitespace: /\s/.test(storedKey),
      keySha256: await sha256Hex(storedKey),
      appRead
    }, 200, request);
  }
  if (request.method !== "POST") return visitJson({ error: "Method not allowed" }, 405, request);
  const origin = request.headers.get("Origin") || "";
  if (origin && origin !== new URL(request.url).origin) return visitJson({ error: "Forbidden" }, 403, request);
  if (!env.VISITS_DB) return visitJson({ error: "Storage unavailable." }, 503, request);
  const admin = await adminEmailFromRequest(request);
  if (admin.error) return visitJson({ error: admin.error }, admin.status, request);
  let body;
  try { body = await request.json(); } catch { return visitJson({ error: "Invalid JSON" }, 400, request); }
  /* The admin page reports what OneSignal answered at each step of a push reset, so a
     failure on his phone can be read here instead of guessed at. */
  if (body && body.pushLog && typeof body.pushLog === "object") {
    try {
      await env.VISITS_DB.prepare("CREATE TABLE IF NOT EXISTS push_logs (id INTEGER PRIMARY KEY AUTOINCREMENT, ts INTEGER NOT NULL, stage TEXT, message TEXT, ua TEXT)").run();
      await env.VISITS_DB.prepare("INSERT INTO push_logs(ts, stage, message, ua) VALUES(?,?,?,?)")
        .bind(Date.now(), String(body.pushLog.stage || "").slice(0, 60), String(body.pushLog.message || "").slice(0, 300), String(request.headers.get("user-agent") || "").slice(0, 140)).run();
    } catch (error) {
      return visitJson({ error: "Could not log." }, 503, request);
    }
    return visitJson({ ok: true }, 200, request);
  }
  if (body && body.test === true) {
    const push = await sendAdminPush(env, {
      title: "اختبار إشعارات الدولي",
      body: "الإشعارات تعمل على هذا الجهاز. اضغط تفتح «الطلبات».",
      url: SITE + "/admin#orders",
      data: { kind: "test" }
    });
    return visitJson({ ok: true, push }, 200, request);
  }
  const key = String(body.key || "").trim();
  // Accepts both key formats OneSignal issues: the legacy REST API key (UUID-like,
  // 36-50 chars) and the current App API key (os_v2_app_..., 70+ chars). Both are
  // sent as "Authorization: Key <value>" to api.onesignal.com.
  const looksLikeKey = /^(os_v2_app_[A-Za-z0-9_-]{20,}|[A-Za-z0-9-]{20,})$/.test(key) && key.length <= 400;
  if (!looksLikeKey) return visitJson({ error: "Invalid key." }, 400, request);
  try {
    await env.VISITS_DB.prepare("CREATE TABLE IF NOT EXISTS app_secrets (key TEXT PRIMARY KEY, value TEXT NOT NULL, updated_at INTEGER NOT NULL)").run();
    await env.VISITS_DB.prepare("INSERT INTO app_secrets(key, value, updated_at) VALUES('onesignal_rest_api_key', ?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at").bind(key, Date.now()).run();
  } catch (error) {
    console.error("Could not store the push key:", error && error.message);
    return visitJson({ error: "Could not store the key." }, 503, request);
  }
  return visitJson({ ok: true, configured: true }, 200, request);
}

/* Called by customer-orders.js right after a new order document is written. */
/* ---------------- POST /api/order ----------------
   Saves the order in D1 before the page relies on anything that needs a third-party
   script. The Firestore copy in customer-orders.js is richer, but it needs the gstatic
   Firebase module to load; when that import fails nothing was saved and the only record
   of the order was the WhatsApp message the customer may never send. This endpoint runs
   on the site's own worker, so it is the copy that always lands. One row per order
   number, so a retry or the notify-order call cannot duplicate it. */
let orderTableReady = false;
async function ensureOrderTable(env) {
  if (!env || !env.VISITS_DB) return null;
  if (!orderTableReady) {
    await env.VISITS_DB.prepare("CREATE TABLE IF NOT EXISTS web_orders (order_number TEXT PRIMARY KEY, created_at INTEGER NOT NULL, visit_day TEXT NOT NULL, payload TEXT NOT NULL)").run();
    /* Admin lists read ORDER BY created_at DESC LIMIT n; without this index
       every list scanned and sorted the whole orders table. */
    await env.VISITS_DB.prepare("CREATE INDEX IF NOT EXISTS idx_web_orders_created ON web_orders(created_at)").run();
    orderTableReady = true;
  }
  return env.VISITS_DB;
}

function cleanOrderItem(item) {
  const numberOrNull = value => (typeof value === "number" && Number.isFinite(value) && value > 0) ? value : null;
  return {
    name: String(item && item.name || "منتج").slice(0, 160),
    qty: Math.max(1, Math.min(99, Number(item && item.qty) || 1)),
    unitPrice: String(item && item.unitPrice || "عند الاستفسار").slice(0, 80),
    unitPriceAmount: numberOrNull(item && item.unitPriceAmount),
    /* The price before the discount and the percentage that was applied, so the panel can show
       what the customer actually saw on the line: unit price, the struck-through original and
       the line total. */
    unitBasePrice: numberOrNull(item && item.unitBasePrice),
    discountPercent: Math.max(0, Math.min(90, Number(item && item.discountPercent) || 0)),
    /* The picture the customer saw on the line, so the printed sheet can show it too. */
    image: String(item && item.image || "").slice(0, 300),
    imageId: String(item && item.imageId || "").slice(0, 120),
    code: String(item && item.code || "").slice(0, 80),
    brand: String(item && item.brand || "").slice(0, 80)
  };
}

/* An Egyptian mobile is 11 digits starting 010, 011, 012 or 015. It can arrive as +20…,
   0020…, 20… or with the leading zero missing, so it is normalised to the local 11-digit
   form here. Anything else is refused: a number we cannot dial is worse than no order. */
function latinDigits(value) {
  return String(value || "")
    .replace(/[٠-٩]/g, c => String("٠١٢٣٤٥٦٧٨٩".indexOf(c)))
    .replace(/[۰-۹]/g, c => String("۰۱۲۳۴۵۶۷۸۹".indexOf(c)));
}
function normaliseEgyptMobile(value) {
  let digits = latinDigits(value).replace(/[^0-9]/g, "");
  if (digits.startsWith("00")) digits = digits.slice(2);
  if (digits.startsWith("20")) digits = digits.slice(2);
  digits = digits.replace(/^0+/, "");
  return /^1[0125][0-9]{8}$/.test(digits) ? "0" + digits : "";
}

async function handleOrderSave(request, env) {
  if (request.method !== "POST") return visitJson({ error: "Method not allowed" }, 405, request);
  /* A page left open in a tab from before the shop closed must not be able to order. */
  if (await storeIsClosed(env)) return visitJson({ error: "المتجر مقفول مؤقتًا للصيانة." }, 503, request);
  const origin = request.headers.get("Origin") || "";
  const self = new URL(request.url).origin;
  if (origin && origin !== self) return visitJson({ error: "Forbidden" }, 403, request);
  let body;
  try { body = await request.json(); } catch { return visitJson({ error: "Invalid JSON" }, 400, request); }
  const orderNumber = String(body.orderNumber || "").trim();
  if (!/^DW-[0-9]{8}$/.test(orderNumber)) return visitJson({ error: "Invalid order number" }, 400, request);
  const customerName = String(body.customerName || "").trim().slice(0, 80);
  const customerPhone = normaliseEgyptMobile(body.customerPhone);
  const customerAddress = String(body.customerAddress || "").trim().slice(0, 300);
  /* Name and phone are the two things an order cannot be without: the phone is how he reaches
     the customer. The address is optional, because the quick order buttons (a kit, a single
     card) ask for name and phone only and the customer sends the address in WhatsApp. */
  if (!customerName || !customerPhone) {
    return visitJson({ error: "بيانات الطلب غير مكتملة: لازم اسم ورقم موبايل مصري صحيح (11 رقم يبدأ بـ 010 أو 011 أو 012 أو 015)." }, 400, request);
  }
  const items = Array.isArray(body.items) ? body.items.slice(0, 50).map(cleanOrderItem) : [];
  if (!items.length) return visitJson({ error: "لا يوجد منتجات في الطلب." }, 400, request);
  const payload = {
    orderNumber,
    customerName,
    customerPhone,
    /* The browser's own visitor id, so the cart log can say which cart became this order
       without guessing from a name or a time window. Empty when the page did not send it. */
    visitorId: String(body.visitorId || "").replace(/[^A-Za-z0-9_-]/g, "").slice(0, 60),
    customerAddress,
    /* المحافظة اللي الطلب بيتودي عليها. سعر الشحن بتحدده الشركة، فمفيش مبلغ بيتخزن هنا. */
    customerGovernorate: String(body.customerGovernorate || "").slice(0, 60),
    notes: String(body.notes || "").slice(0, 300),
    items,
    totalText: String(body.totalText || "").slice(0, 1000),
    productSubtotal: Math.max(0, Number(body.productSubtotal) || 0),
    /* العربون: الطلب ممكن يتثبّت بعربون 200 ج والباقي عند الاستلام، فاللوحة لازم تعرف
       المبلغ اللي اتدفع دلوقتي وطريقة الدفع عشان تعرضهم جنب الإجمالي. */
    depositAmount: Math.max(0, Math.min(Number(body.depositAmount) || 0, 1000000)),
    paymentMethod: ["instapay", "vodafone", "cod"].indexOf(String(body.paymentMethod || "")) > -1 ? String(body.paymentMethod) : "",
    /* Which discount the cart actually took, and how much, so the order record matches what
       the customer saw. Both are zero/empty while no automatic rule is on. */
    discountAmount: Math.max(0, Number(body.discountAmount) || 0),
    discountSource: String(body.discountSource || "").slice(0, 12),
    autoDiscount: Math.max(0, Number(body.autoDiscount) || 0),
    totalIsComplete: !!body.totalIsComplete,
    status: "new",
    /* The site has one checkout: it hands the finished order to WhatsApp. Recording it here,
       at the moment that hand-off happens, is what makes it visible in the panel. */
    source: "whatsapp",
    whatsappStatus: "awaiting_customer_send"
  };
  const signedCustomer = await customerFromRequest(request, env).catch(() => null);
  if (signedCustomer) {
    payload.customerId = String(signedCustomer.id);
    payload.customerEmail = String(signedCustomer.email || "");
  }
  const db = await ensureOrderTable(env).catch(error => { console.error("Order table unavailable:", error && error.message); return null; });
  if (!db) return visitJson({ error: "تعذر حفظ الطلب الآن." }, 503, request);
  let duplicate = false;
  try {
    const day = cairoDayKey(new Date());
    const inserted = await db.prepare("INSERT OR IGNORE INTO web_orders (order_number, created_at, visit_day, payload) VALUES (?, ?, ?, ?)")
      .bind(orderNumber, Date.now(), day, JSON.stringify(payload)).run();
    duplicate = !!(inserted.meta && inserted.meta.changes === 0);
  } catch (error) {
    console.error("Order save failed:", error && error.message);
    return visitJson({ error: "تعذر حفظ الطلب الآن." }, 503, request);
  }
  /* Tell the owner's phone from here too: if the Firestore module never loaded, its
     notify-order call never happens, and this would otherwise be a silent order. */
  let push = { sent: false, reason: "duplicate" };
  try {
    await ensurePushState(env);
    const marker = await env.VISITS_DB.prepare("INSERT OR IGNORE INTO push_state(key, last_sent_at, pending) VALUES(?, 0, 0)").bind("order:" + orderNumber).run();
    if (!(marker.meta && marker.meta.changes === 0)) {
      push = await sendAdminPush(env, {
        title: "\u{1F6D2} طلب جديد من متجر الدولي",
        body: "الطلب " + orderNumber + " — " + customerName + (payload.totalText ? " — " + payload.totalText.slice(0, 80) : ""),
        url: SITE + "/admin#orders",
        data: { kind: "order", orderNumber }
      });
    }
  } catch (error) {
    console.error("Order push failed:", error && error.message);
    push = { sent: false, reason: "error" };
  }
  return visitJson({ ok: true, orderNumber, stored: true, duplicate, push }, 200, request);
}

/* ---- the storefront open / closed switch -----------------------------------
   The owner flips it from the admin panel. It lives in D1, not in a browser, so it is the
   same for every visitor and it survives closing any tab. Every storefront page is served
   through this worker (see _routes.json), so while the shop is closed no page carrying an
   order button is ever sent out. The admin panel is never gated: it is how he reopens it.
   If the flag cannot be read the shop stays open. A storage hiccup must not close the shop. */
const STORE_STATE_ROW = "storefront";
const STORE_STATE_TTL_MS = 5000;
const STORE_PHONE = "201024787222";
const STORE_PHONE_LOCAL = "0102 478 7222";
const STORE_PHONE_SECOND = "201002878301";
let storeStateCache = null;

let siteStateTableReady = null;
async function ensureSiteStateTable(env) {
  if (!env || !env.VISITS_DB) return null;
  /* مرة واحدة لكل نسخة شغالة: الجدول موجود خلاص، وطلب القفل بيتقرأ طازة في كل مرة. */
  if (!siteStateTableReady) {
    siteStateTableReady = env.VISITS_DB.prepare("CREATE TABLE IF NOT EXISTS site_state (key TEXT PRIMARY KEY, value TEXT NOT NULL, updated_at INTEGER NOT NULL, updated_by TEXT)").run()
      .then(() => env.VISITS_DB)
      .catch(() => { siteStateTableReady = null; return env.VISITS_DB; });
  }
  return siteStateTableReady;
}

/* القيمة المخزنة: "open" | "closed" (مقفول لحد ما يفتحه) | "closed:<ms>" (مقفول لحد وقت معين).
   المتجر مقفول فعليًا بس طول ما الوقت الحالي قبل وقت الفتح، فقفل قديم مستحيل يفضل قافل المحل. */
function parseStoreValue(value) {
  const raw = String(value || "");
  if (raw === "closed") return { closed: true, until: null };
  const timed = /^closed:(\d+)$/.exec(raw);
  if (timed) return { closed: true, until: Number(timed[1]) || null };
  return { closed: false, until: null };
}
function storeValueFor(closed, until) {
  if (!closed) return "open";
  return until ? "closed:" + Math.round(Number(until)) : "closed";
}
function effectiveStoreState(parsed, now) {
  const closed = !!parsed.closed && (parsed.until === null || now < parsed.until);
  return { closed: closed, until: parsed.until || null };
}
async function readStoreState(env, fresh) {
  const now = Date.now();
  if (!fresh && storeStateCache && now - storeStateCache.at < STORE_STATE_TTL_MS) return storeStateCache;
  let state = { closed: false, until: null, updatedAt: 0, updatedBy: "", at: now };
  try {
    const db = await ensureSiteStateTable(env);
    if (db) {
      const row = await db.prepare("SELECT value, updated_at, updated_by FROM site_state WHERE key = ?").bind(STORE_STATE_ROW).first();
      if (row) {
        const parsed = parseStoreValue(row.value);
        const effective = effectiveStoreState(parsed, now);
        state = { closed: effective.closed, until: effective.until, updatedAt: Number(row.updated_at) || 0, updatedBy: String(row.updated_by || ""), at: now };
      }
    }
  } catch (error) {
    console.warn("Store state read failed, leaving the shop open:", safeErrorMessage(error));
    return { closed: false, until: null, updatedAt: 0, updatedBy: "", at: now };
  }
  storeStateCache = state;
  return state;
}

async function writeStoreState(env, closed, until, email) {
  const db = await ensureSiteStateTable(env);
  if (!db) return null;
  const at = Date.now();
  const expiry = closed && until ? Math.round(Number(until)) : null;
  await db.prepare("INSERT INTO site_state (key, value, updated_at, updated_by) VALUES (?, ?, ?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at, updated_by = excluded.updated_by")
    .bind(STORE_STATE_ROW, storeValueFor(closed, expiry), at, String(email || "")).run();
  const effective = effectiveStoreState({ closed: !!closed, until: expiry }, at);
  storeStateCache = { closed: effective.closed, until: effective.until, updatedAt: at, updatedBy: String(email || ""), at };
  return storeStateCache;
}

async function storeIsClosed(env) {
  /* طازة في كل طلب: مفيش ثانية واحدة المتجر فيها مقفول في اللوحة وشغال في الموقع
     (أو العكس). القراءة من D1 بتكلفة أقل من ميلي ثانية داخل كلاودفلير. */
  try {
    const state = await readStoreState(env, true);
    return !!(state && state.closed);
  } catch (_) {
    return false;
  }
}

/* Which requests are a storefront page. Only documents: the panel, the API, images, assets
   and the search-engine files keep answering while the shop is closed. */
/* صفحات المتجر من غير كاش في المتصفح: القفل والفتح لازم يبانوا في أول تحميل بعد الضغط.
   الصور والملفات المساعدة زي ما هي. */
/* The catalogue page is a shell: it holds no prices of its own, it reads them from
   /api/catalog, whose key already carries the catalogue revision. So the edge may hold it for
   a minute and a save still shows at once; only a deploy waits up to that minute. The product
   page keeps the cache header its own handler sets, because its key carries the revision too.
   Every other page stays no-store so the closed/open state is never a stale copy. */
const EDGE_CACHEABLE_DOCUMENTS = new Set(["/products", "/products.html"]);
const KEEPS_OWN_CACHE_HEADER = new Set(["/product"]);

/* العنوان الرسمي للموقع على جوجل هو الدومين الجديد؛ أي صفحة قديمة لسه مكتوب
   فيها العنوان القديم (canonical / og / روابط) بتتبدّل وهي طالعة للزائر وجوجل. */
async function withNewDomainHtml(response, request) {
  try {
    if (!response || !response.headers) return response;
    const method = String((request && request.method) || "GET").toUpperCase();
    if (method !== "GET") return response;
    const type = String(response.headers.get("content-type") || "").toLowerCase();
    if (!type.includes("text/html")) return response;
    const html = await response.text();
    if (!html.includes("aldawly-website.pages.dev")) {
      return new Response(html, {status: response.status, statusText: response.statusText, headers: response.headers});
    }
    const fixed = html.split("https://aldawly-website.pages.dev").join("https://aldawly.dpdns.org")
                      .split("//aldawly-website.pages.dev").join("//aldawly.dpdns.org");
    const headers = new Headers(response.headers);
    headers.delete("content-length");
    headers.delete("content-encoding");
    headers.delete("etag");
    return new Response(fixed, {status: response.status, statusText: response.statusText, headers});
  } catch (_) {
    return response;
  }
}

function withFreshDocumentCache(response, url) {
  try {
    if (!response || !response.headers) return response;
    const type = String(response.headers.get("content-type") || "").toLowerCase();
    if (!type.includes("text/html")) return response;
    const path = String((url && url.pathname) || "").toLowerCase();
    if (KEEPS_OWN_CACHE_HEADER.has(path)) return response;
    const headers = new Headers(response.headers);
    if (EDGE_CACHEABLE_DOCUMENTS.has(path) && response.status === 200) {
      headers.set("cache-control", "public, max-age=0, s-maxage=60, stale-while-revalidate=300");
    } else {
      headers.set("cache-control", "no-store, max-age=0");
    }
    headers.delete("expires");
    return new Response(response.body, { status: response.status, statusText: response.statusText, headers });
  } catch (_) {
    return response;
  }
}

function isStorefrontPageRequest(request, url) {
  const method = String(request.method || "GET").toUpperCase();
  if (method !== "GET" && method !== "HEAD") return false;
  const path = String(url.pathname || "/").toLowerCase();
  if (path === "/admin" || path === "/admin.html") return false;
  if (path === "/panel" || path.startsWith("/panel/")) return false;
  if (path.startsWith("/api/")) return false;
  if (path === "/robots.txt" || path === "/sitemap.xml" || path === "/manifest.webmanifest") return false;
  if (path.startsWith("/img/") || path.startsWith("/assets/") || path.startsWith("/backups/")) return false;
  if (/^\/(service-worker|scan-service-worker|onesignalsdkworker)\.js$/.test(path)) return false;
  /* Google's site-verification files must keep answering, or Search Console drops the site. */
  if (/^\/google[0-9a-f]+\.html$/.test(path)) return false;
  if (/\.(css|js|mjs|json|xml|txt|png|jpe?g|webp|avif|gif|svg|ico|woff2?|ttf|otf|mp4|webm|pdf|zip|map)$/.test(path)) return false;
  const accept = String(request.headers.get("Accept") || "");
  if (accept && !accept.includes("text/html") && !accept.includes("*/*")) return false;
  return true;
}

function closedStorePage() {
  const wa = "https://wa.me/" + STORE_PHONE + "?text=" + encodeURIComponent("السلام عليكم، المتجر مقفول للصيانة وعايز أستفسر عن عدد من الدولي");
  /* الصفحة دي بتتفتح على نت الموبايل الضعيف: مفيش حاجة تقيلة في طريقها.
     البوستر ٨ كيلو، والكليب ١٠٠ كيلو وبيتحمّل بعد ما الصفحة تخلص ولو النت يستحمل،
     وكل حاجة (الكلام والزرارين ولينك المتجر) بتترسم من الـ HTML نفسه قبل أي صورة. */
  const posterJpg = "/assets/maint/maint-poster-420.jpg";
  const posterWebp = "/assets/maint/maint-poster-420.webp";
  const clip = "/assets/maint/maintenance-loop-480.mp4";
  const css = [
    '*{box-sizing:border-box}',
    'html,body{margin:0;padding:0}',
    'body{min-height:100vh;min-height:100dvh;background:#f4f5f7;color:#17191d;font-family:"Cairo",system-ui,-apple-system,"Segoe UI",Roboto,Arial,sans-serif;-webkit-font-smoothing:antialiased;-webkit-text-size-adjust:100%}',
    'main{min-height:100vh;min-height:100dvh;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:9px;padding:10px 14px calc(12px + env(safe-area-inset-bottom,0px))}',
    '.clip{position:relative;height:clamp(140px,calc(100dvh - 305px),calc(92vw * 16 / 9));aspect-ratio:9/16;border-radius:18px;overflow:hidden;background:#eceef2;flex:0 0 auto}',
    '.clip::before{content:"الدولي";position:absolute;left:0;right:0;top:50%;transform:translateY(-50%);text-align:center;font-size:clamp(24px,8vw,40px);font-weight:900;color:#d71920}',
    '.clip img,.clip video{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;display:block;border:0}',
    '.clip video{opacity:0;transition:opacity .4s ease}',
    '.clip video.on{opacity:1}',
    '.line{margin:0;font-size:15.5px;font-weight:900;color:#3f4854}',
    '.hint{margin:0;font-size:12px;font-weight:800;color:#7a838f;text-align:center}',
    '.actions{display:flex;flex-direction:column;gap:8px;width:min(100%,420px);margin-top:2px}',
    '.btn{display:flex;align-items:center;justify-content:center;gap:8px;min-height:50px;border-radius:14px;font-size:14.5px;font-weight:900;text-decoration:none;border:1px solid transparent}',
    '.btn.wa{background:#25d366;color:#06240f}',
    '.btn.tel{background:#fff;color:#17191d;border-color:#d9dde3}',
    '.enter{width:min(100%,420px);min-height:46px;border-radius:14px;border:1px dashed #c3c9d1;background:transparent;color:#414b57;font-family:inherit;font-size:13.5px;font-weight:900;cursor:pointer}',
    '@media (prefers-reduced-motion:reduce){.clip video{display:none}}'
  ].join('');
  /* المتجر بيفتح تاني لوحده: الصفحة بتسأل السيرفر كل ٦ ثواني وبتحمّل المتجر أول ما يفتح،
     وبترجع تسأل أول ما الشاشة ترجع تبان (لو الموبايل كان في الباكجراوند). */
  const js = '<script>(function(){' +
    'var p=location.pathname+location.search;' +
    'function go(){location.replace(p)}' +
    'var b=document.getElementById("enter");if(b){b.addEventListener("click",go)}' +
    'var busy=false;' +
    'function check(){if(busy){return}busy=true;' +
      'fetch("/api/store-status",{cache:"no-store",headers:{accept:"application/json"}})' +
      '.then(function(r){return r.json()})' +
      '.then(function(d){if(d&&d.closed===false){go()}})' +
      '.catch(function(){})' +
      '.then(function(){busy=false})}' +
    'setInterval(check,6000);' +
    'document.addEventListener("visibilitychange",function(){if(!document.hidden){check()}});' +
    'window.addEventListener("pageshow",function(e){if(e.persisted){check()}});' +
    'window.addEventListener("online",check);' +
    'var c=navigator.connection||{};' +
    'var good=!c.saveData&&!/^(slow-)?2g$/.test(c.effectiveType||"")&&(c.downlink===undefined||c.downlink>=1.2);' +
    'var reduced=window.matchMedia&&window.matchMedia("(prefers-reduced-motion: reduce)").matches;' +
    'if(good&&!reduced){window.addEventListener("load",function(){' +
      'var v=document.getElementById("vid");if(!v){return}' +
      'v.src="' + clip + '";' +
      'var pl=v.play();if(pl&&pl.catch){pl.catch(function(){})}' +
      'v.addEventListener("playing",function(){v.className="on"})' +
    '})}' +
  '})();<\/script>';
  const waIcon = '<svg viewBox="0 0 24 24" width="19" height="19" fill="currentColor" aria-hidden="true"><path d="M17.5 14.4c-.3-.2-1.8-.9-2-1-.3-.1-.5-.2-.7.1-.2.3-.8 1-.9 1.2-.2.2-.4.2-.6.1-.3-.2-1.3-.5-2.4-1.5-.9-.8-1.5-1.8-1.7-2.1-.2-.3 0-.5.1-.6.1-.1.3-.4.5-.5.1-.2.2-.3.3-.5.1-.2 0-.4 0-.5-.1-.2-.7-1.6-.9-2.2-.2-.6-.5-.5-.7-.5h-.6c-.2 0-.5.1-.8.4-.3.3-1 1-1 2.5s1.1 2.9 1.2 3.1c.2.2 2.1 3.2 5.1 4.5.7.3 1.3.5 1.7.6.7.2 1.4.2 1.9.1.6-.1 1.8-.7 2-1.4.2-.7.2-1.3.2-1.4-.1-.1-.3-.2-.6-.4M12 21.8h-.01a9.9 9.9 0 0 1-5-1.4l-.4-.2-3.7 1 1-3.6-.2-.4A9.9 9.9 0 0 1 2.1 12c0-5.4 4.4-9.9 9.9-9.9 2.6 0 5.1 1 7 2.9a9.8 9.8 0 0 1 2.9 7c0 5.4-4.4 9.8-9.9 9.8M20.5 3.5A11.8 11.8 0 0 0 12 0C5.5 0 .2 5.3 .2 11.9c0 2.1.5 4.1 1.6 5.9L0 24l6.3-1.6a11.9 11.9 0 0 0 5.7 1.4c6.5 0 11.9-5.3 11.9-11.9 0-3.2-1.2-6.2-3.4-8.4"/></svg>';
  const telIcon = '<svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor" aria-hidden="true"><path d="M5 4h4l2 5-2.4 1.6a12.4 12.4 0 0 0 4.8 4.8L15 13l5 2v4a1 1 0 0 1-1.1 1A16.2 16.2 0 0 1 4 5.1 1 1 0 0 1 5 4z"/></svg>';
  return '<!doctype html><html lang="ar" dir="rtl"><head>' +
    '<meta charset="utf-8">' +
    '<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">' +
    '<meta name="theme-color" content="#f4f5f7">' +
    '<meta name="robots" content="noindex">' +
    '<meta http-equiv="refresh" content="45">' +
    '<title>المتجر تحت الصيانة · الدولي</title>' +
    '<style>' + css + '</style></head><body><main>' +
    '<div class="clip">' +
      '<picture><source type="image/webp" srcset="' + posterWebp + '"><img src="' + posterJpg + '" alt="الدولي — عدد أصلية ومستوردة" width="420" height="747" decoding="async"></picture>' +
      '<video id="vid" muted loop playsinline preload="none" poster="' + posterJpg + '" aria-hidden="true"></video>' +
    '</div>' +
    '<p class="line">راجعلك حالًا</p>' +
    '<p class="hint">المتجر مقفول شوية للصيانة — هيرجع يفتح لوحده</p>' +
    '<div class="actions">' +
      '<a class="btn wa" href="' + wa + '" rel="noopener">' + waIcon + 'كلمنا على واتساب</a>' +
      '<a class="btn tel" href="tel:+' + STORE_PHONE_SECOND + '">' + telIcon + 'اتصل بالمحل</a>' +
    '</div>' +
    '<button class="enter" id="enter" type="button">دخول المتجر</button>' +
    '</main>' + js + '</body></html>';
}

function closedStoreResponse(request, url) {
  if (!isStorefrontPageRequest(request, url)) return null;
  const headers = {
    "content-type": "text/html; charset=utf-8",
    "cache-control": "no-store, max-age=0",
    "retry-after": "30",
    "x-store-closed": "1",
    "x-robots-tag": "noindex",
    "x-content-type-options": "nosniff",
    "x-frame-options": "SAMEORIGIN",
    "referrer-policy": "strict-origin-when-cross-origin"
  };
  const body = String(request.method || "GET").toUpperCase() === "HEAD" ? null : closedStorePage();
  return new Response(body, { status: 503, headers });
}

/* GET /api/store-status — public, and it says one thing only: open or closed. */
async function handleStoreStatus(request, env) {
  if (request.method !== "GET" && request.method !== "HEAD") return visitJson({ error: "Method not allowed" }, 405, request);
  const state = await readStoreState(env, true);
  return new Response(JSON.stringify({ closed: !!state.closed, until: state.until || null, updatedAt: state.updatedAt || 0 }), {
    status: 200,
    headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store", "x-content-type-options": "nosniff" }
  });
}

/* GET or POST /api/admin/store-status — owner only.
   POST body: {"closed": true|false, "until": <ms>|null}. A close with an "until" opens by
   itself at that moment; a close without one stays until he opens it. */
async function handleAdminStoreStatus(request, env) {
  const auth = await adminEmailFromRequest(request);
  if (auth.error) return visitJson({ error: auth.error }, auth.status || 401, request);
  const shape = (state) => ({ closed: !!state.closed, until: state.until || null, updatedAt: state.updatedAt || 0, updatedBy: state.updatedBy || "" });
  if (request.method === "GET") {
    return visitJson(shape(await readStoreState(env, true)), 200, request);
  }
  if (request.method !== "POST") return visitJson({ error: "Method not allowed" }, 405, request);
  let body;
  try { body = await request.json(); } catch { return visitJson({ error: "Invalid JSON" }, 400, request); }
  if (!body || typeof body.closed !== "boolean") return visitJson({ error: "closed must be true or false" }, 400, request);
  const until = body.closed && Number(body.until) > 0 ? Number(body.until) : null;
  if (until && until <= Date.now()) return visitJson({ error: "وقت الفتح لازم يكون في المستقبل." }, 400, request);
  let state = null;
  try { state = await writeStoreState(env, body.closed, until, auth.email); } catch (error) { console.error("Store state write failed:", safeErrorMessage(error)); }
  if (!state) return visitJson({ error: "تعذر حفظ حالة المتجر." }, 503, request);
  return visitJson(shape(state), 200, request);
}

/* ---------------- شحن المحافظات ----------------
   سعر الشحن بتحدده شركة الشحن، مش المتجر، فالسايت مابيحسبش سعر شحن ولا بيعرضه. اللي بيتخزن
   على الطلب هو المحافظة بس عشان يعرف يودي الطلب فين، والسلة بتقول للعميل
   «الشحن يتحدد عند التواصل». */
const SHIPPING_CONTACT_MESSAGE = "الشحن يتحدد عند التواصل";
/* GET /api/shipping — kept for anything that still calls it: it answers with the contact
   message only, no prices and no threshold. */
async function handleShipping(request) {
  if (request.method !== "GET" && request.method !== "HEAD") return visitJson({ error: "Method not allowed" }, 405, request);
  return new Response(JSON.stringify({ message: SHIPPING_CONTACT_MESSAGE }), {status:200, headers:{
    "content-type":"application/json; charset=utf-8",
    "cache-control":"no-store",
    "access-control-allow-origin":"*",
    "x-content-type-options":"nosniff"
  }});
}

/* ---------------- أسعار السوق ----------------
   سؤاله: القطعة دي بتتباع بكام بره؟ وطلب صريح إن الأسعار تيجي من مواقع أوروبية، مش مصرية،
   لأن ماركاته أوروبية. السيرفر بيقرا صفحات متاجر أوروبية ويرجّع اللي مكتوب فيها بالحرف،
   بيحوّل لليورو/الجنيه الإسترليني زي ما هي، وبيدي مقابلها بالجنيه المصري بسعر الصرف الرسمي.
   مفيش رقم بيتخترع: منتج مالوش نتيجة بيقول مفيش نتيجة. */
/* المتاجر المعتمدة: القايمة اللي طلعت من السحب الكامل للـ158 صف — بس المتاجر اللي بتنشر سعر
   ونقدر نقراه. kind بيفرّق المتجر الحقيقي عن موقع مقارنة الأسعار، والمتجر بيتقدّم في الترتيب.
   vat: "net" معناها إن المتجر بيعرض السعر من غير الضريبة، فبنضيف 19٪ ونقول إنه شامل الضريبة. */
const MARKET_SOURCES = [
  { id: "klickparts", shop: "klickparts.com", label: "klickparts.com", country: "ألمانيا", kind: "retailer", vat: "net",
    url: q => "https://www.klickparts.com/index.php?cl=search&searchparam=" + encodeURIComponent(q) },
  { id: "hood", shop: "hood.de", label: "hood.de", country: "ألمانيا", kind: "retailer",
    url: q => "https://www.hood.de/suche.htm?q=" + encodeURIComponent(q) },
  { id: "attenberger", shop: "attenberger.de", label: "attenberger.de", country: "ألمانيا", kind: "retailer",
    url: q => "https://www.attenberger.de/search?sSearch=" + encodeURIComponent(q) },
  { id: "obi", shop: "obi.de", label: "OBI", country: "ألمانيا", kind: "retailer",
    url: q => "https://www.obi.de/search/" + encodeURIComponent(q) + "/" },
  { id: "conrad", shop: "conrad.de", label: "Conrad", country: "ألمانيا", kind: "retailer",
    url: q => "https://www.conrad.de/de/search.html?search=" + encodeURIComponent(q) },
  { id: "wuerth-mt", shop: "eshop.wuerth.com.mt", label: "Würth Malta", country: "مالطا", kind: "retailer",
    url: q => "https://eshop.wuerth.com.mt/search?q=" + encodeURIComponent(q) },
  { id: "knipex", shop: "knipex.com", label: "KNIPEX", country: "ألمانيا", kind: "retailer",
    url: q => "https://www.knipex.com/en/search?search_api_fulltext=" + encodeURIComponent(q) },
  { id: "ungrund", shop: "ungrund.de", label: "ungrund.de", country: "ألمانيا", kind: "retailer",
    url: q => "https://www.ungrund.de/?s=" + encodeURIComponent(q) },
  { id: "fensterblick", shop: "fensterblick.de", label: "fensterblick.de", country: "ألمانيا", kind: "retailer",
    url: q => "https://www.fensterblick.de/suchen.html?keywords=" + encodeURIComponent(q) },
  { id: "partao", shop: "partao.com", label: "partao.com", country: "ألمانيا", kind: "retailer",
    url: q => "https://partao.com/catalogsearch/result/?q=" + encodeURIComponent(q) },
  { id: "werkreich", shop: "werkreich.com", label: "werkreich.com", country: "ألمانيا", kind: "retailer",
    url: q => "https://www.werkreich.com/search?search=" + encodeURIComponent(q) },
  { id: "amazon", shop: "amazon.de", label: "Amazon.de", country: "ألمانيا", kind: "retailer", parse: "amazon",
    url: q => "https://www.amazon.de/s?k=" + encodeURIComponent(q) },
  { id: "billiger", shop: "billiger.de", label: "billiger.de", country: "ألمانيا", kind: "aggregator", parse: "billiger",
    url: q => "https://www.billiger.de/search?searchstring=" + encodeURIComponent(q) }
];
/* المتاجر اللي عرفنا إنها مش بتنشر سعر للسوق: Würth ألمانيا بتحجب كل سعر ورا تسجيل دخول التجار،
   وأغلب موزّعيها في ألمانيا زيهم. بنقول ده بالاسم بدل ما نسيب الصف فاضي. */
const MARKET_TRADE_LOGIN = [
  { shop: "wuerth.de", why: "متجر Würth الألماني بيخفي كل سعر ورا تسجيل دخول التجار" },
  { shop: "gesipa.com", why: "موقع GESIPA نفسه مش بينشر أسعار — بيبيع عن طريق الموزعين" }
];
const MARKET_TTL_MS = 6 * 60 * 60 * 1000;
const MARKET_FETCH_MS = 15000;
const FX_TTL_MS = 12 * 60 * 60 * 1000;
const MARKET_UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36";
async function ensureMarketTables(env) {
  if (!env || !env.VISITS_DB) return null;
  await env.VISITS_DB.prepare("CREATE TABLE IF NOT EXISTS market_search_cache (q TEXT PRIMARY KEY, payload TEXT NOT NULL, fetched_at INTEGER NOT NULL)").run();
  await env.VISITS_DB.prepare("CREATE TABLE IF NOT EXISTS fx_rates (pair TEXT PRIMARY KEY, rate REAL NOT NULL, fetched_at INTEGER NOT NULL)").run();
  return env.VISITS_DB;
}
function marketPlain(html) {
  return String(html || "").replace(/<script[\s\S]*?<\/script>/gi, " ").replace(/<style[\s\S]*?<\/style>/gi, " ").replace(/<[^>]+>/g, " ").replace(/&nbsp;/g, " ").replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, "&").replace(/\s+/g, " ").trim();
}
/* "1.234,56 €" / "89,99 €" / "£1,299.00" → a number. European and British formats both. */
function moneyNumber(text) {
  let raw = String(text || "").replace(/[^\d.,]/g, "");
  if (!raw) return 0;
  const lastComma = raw.lastIndexOf(",");
  const lastDot = raw.lastIndexOf(".");
  if (lastComma > lastDot) raw = raw.replace(/\./g, "").replace(",", ".");
  else raw = raw.replace(/,/g, "");
  const value = Number(raw);
  return Number.isFinite(value) && value > 0 ? value : 0;
}
function marketFetch(target, signal) {
  return fetch(target, { redirect: "follow", signal: signal, headers: {
    "user-agent": MARKET_UA,
    "accept": "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
    "accept-language": "de-DE,de;q=0.9,en-GB;q=0.8,en;q=0.7"
  }});
}
/* صف واحد لكل منتج في صفحة نتائج متجر: عنوان من اللينك، وسعر من نفس البلوك بتاعه.
   القطع بتتقسم على لينكات المنتجات عشان سعر منتج ما ينسرقش للمنتج اللي جنبه. */
const MARKET_PRICE_RE = /(\d{1,3}(?:[.\s]\d{3})*(?:,\d{2})|\d+,\d{2}|\d+\.\d{2}|\d+)\s*(?:&euro;|€|EUR)/;
/* نفس الرقم مكتوب بسعر قبله: المتاجر اللي بتكتب «€ 12,34» مش «12,34 €». */
const MARKET_PRICE_PRE_RE = /(?:&euro;|€|EUR)\s*(\d{1,3}(?:[.\s]\d{3})*(?:,\d{2})|\d+,\d{2}|\d+\.\d{2}|\d+)/;
const MARKET_JUNK_URL = /(datenschutz|impressum|\bagb\b|warenkorb|\/cart|checkout|login|anmeld|kontakt|zahlung|versand|widerruf|cookie|merkliste|wishlist|newsletter|\/blog|\/magazin|\/hilfe|\/faq|suchbegriff|javascript|filter|sortierung)/i;
const MARKET_JUNK_TITLE = /(versandkosten|datenschutz|impressum|\bagb\b|warenkorb|cookie|newsletter|merkliste|zur\u00fcck|weitere|ergebnisse|filter|sortier|preis auf anfrage|kein ergebnis|nicht gefunden)/i;
/* نفس الدومين مع أو من غير www: صفحات المتاجر بتبني لينكاتها بـ www والبحث بـ غير www،
   ولو ما اتوحدّاش الدومين كل منتج بيترمي. */
function marketHost(value) {
  return String(value || "").replace(/^https?:\/\//i, "").replace(/^www\./i, "").split("/")[0].toLowerCase();
}
function marketSameHost(url, base) {
  return marketHost(url) === marketHost(base);
}
function marketAbsolute(href, base) {
  if (!href) return "";
  let url = String(href).trim().replace(/&amp;/g, "&");
  if (!url || url.charAt(0) === "#" || /^(javascript|mailto|tel):/i.test(url)) return "";
  if (url.indexOf("//") === 0) url = "https:" + url;
  else if (url.charAt(0) === "/") url = base + url;
  else if (!/^https?:/i.test(url)) url = base + "/" + url;
  return url.split("#")[0];
}
function parseMarketTiles(html, base) {
  const doc = String(html || "");
  const anchors = [];
  const re = /<a\b([^>]*)>([\s\S]{0,1200}?)<\/a>/gi;
  let match;
  while ((match = re.exec(doc))) {
    const attrs = match[1] || "";
    const url = marketAbsolute((attrs.match(/href=["']([^"']+)["']/) || [])[1] || "", base);
    if (!url || !marketSameHost(url, base)) continue;
    const path = url.replace(/^https?:\/\/[^/]+/, "").replace(/[?#].*$/, "");
    if (path.length < 12 || MARKET_JUNK_URL.test(path)) continue;
    const titleAttr = (attrs.match(/title=["']([^"']{4,200})["']/) || [])[1] || "";
    const inner = match[2] || "";
    const nameHit = inner.match(/itemprop=["']name["'][^>]*>([\s\S]{0,400})/i);
    let title = marketPlain(nameHit ? nameHit[1] : titleAttr || inner);
    /* عناوين بعض المتاجر بتبدأ بـ «Show details for» من نص الصورة. */
    title = title.replace(/^(show details for|details for|view product|zum produkt|product)\s*[:\-]?\s*/i, "").slice(0, 180);
    if (!title || title.length < 6 || MARKET_JUNK_TITLE.test(title)) continue;
    anchors.push({ start: match.index, end: match.index + match[0].length, url: url.replace(/[?#].*$/, ""), title: title });
  }
  const seen = {};
  const kept = [];
  anchors.forEach(anchor => { if (!seen[anchor.url]) { seen[anchor.url] = 1; kept.push(anchor); } });
  const items = [];
  for (let i = 0; i < kept.length && items.length < 12; i++) {
    const anchor = kept[i];
    const nextStart = i + 1 < kept.length ? kept[i + 1].start : doc.length;
    const segment = doc.slice(anchor.end, Math.min(nextStart, anchor.end + 2200));
    const micro = segment.match(/itemprop=["']price["'][^>]*content=["']([^"']+)["']/i);
    let price = micro ? moneyNumber(micro[1]) : 0;
    if (!price) {
      const hit = segment.match(MARKET_PRICE_RE);
      if (hit) price = moneyNumber(hit[1]);
    }
    if (!price) {
      const pre = segment.match(MARKET_PRICE_PRE_RE);
      if (pre) price = moneyNumber(pre[1]);
    }
    if (!price || price > 100000) continue;
    items.push({ title: anchor.title, price: price, currency: "EUR", url: anchor.url });
  }
  return items;
}
/* متجر واحد: بنقرا صفحة بحثه ونرجّع اللي فيها. المتجر اللي بيرفض أو بيبطّل بيسجّل كده بالاسم،
   ومش بنحسب ده سعر. */
async function readMarketSource(source, query) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), MARKET_FETCH_MS);
  try {
    const response = await marketFetch(source.url(query), controller.signal);
    const html = await response.text();
    const base = "https://" + source.shop;
    let items = [];
    if (source.parse === "amazon") items = parseAmazon(html, source.label);
    else if (source.parse === "billiger") items = parseBilliger(html);
    else items = parseMarketTiles(html, base);
    const walled = /Just a moment|Sichere Verbindung wird|Verifizierung erforderlich|Zugriff verweigert|Access Denied|Enter the characters you see|Robot Check/i.test(html);
    return { source: source, status: response.status, bytes: html.length, items: items, blocked: walled || response.status === 403 || response.status === 429 };
  } catch (error) {
    return { source: source, status: 0, bytes: 0, items: [], blocked: true, error: safeErrorMessage(error) };
  } finally {
    clearTimeout(timer);
  }
}
/* billiger.de: a German price comparison that lists the same tool across German shops. Each
   row carries a title, the shop's price and a link to the comparison page. */
function parseBilliger(html) {
  const out = [];
  const blocks = String(html || "").split("data-price");
  for (let i = 1; i < blocks.length && out.length < 10; i++) {
    const chunk = blocks[i].slice(0, 900);
    const priceMatch = chunk.match(/>([^<]{0,40}?[\d][\d.,]*\s*€[^<]{0,10})</);
    if (!priceMatch) continue;
    const price = moneyNumber(priceMatch[1]);
    if (!price) continue;
    const before = blocks[i - 1];
    const titles = [];
    const titleRe = /class="[^"]*line-clamp-2[^"]*"[^>]*>([\s\S]{0,300}?)<\/span>/g;
    let titleHit;
    while ((titleHit = titleRe.exec(before))) titles.push(marketPlain(titleHit[1]));
    const lastTitle = titles.length ? titles[titles.length - 1] : "";
    const hrefs = before.match(/href="([^"]+)"/g) || [];
    let url = "";
    for (let h = hrefs.length - 1; h >= 0; h--) {
      const href = (hrefs[h].match(/href="([^"]+)"/) || [])[1] || "";
      if (!href || href.indexOf("#") === 0 || href.indexOf("javascript:") === 0) continue;
      url = href.indexOf("http") === 0 ? href : "https://www.billiger.de" + (href.charAt(0) === "/" ? "" : "/") + href;
      break;
    }
    if (!lastTitle || !url) continue;
    out.push({ shop: "billiger.de", title: lastTitle.slice(0, 200), price: price, currency: "EUR", url: url.split("?")[0] });
  }
  return out;
}
/* Amazon.de search results: the same shape as the Egyptian site, prices in euro. */
function parseAmazon(html, shop) {
  const out = [];
  const parts = String(html || "").split('data-component-type="s-search-result"');
  for (let i = 1; i < parts.length && out.length < 10; i++) {
    const chunk = parts[i].slice(0, 12000);
    const asin = (chunk.match(/data-asin="([A-Z0-9]{8,14})"/) || [])[1] || "";
    if (!asin) continue;
    const hrefMatch = chunk.match(/href="(\/[^"]*\/dp\/[^"]+)"/) || chunk.match(/href="(https?:\/\/[^"]*\/dp\/[^"]+)"/);
    const titleMatch = chunk.match(/<h2[\s\S]{0,600}?<\/h2>/i);
    const title = titleMatch ? marketPlain(titleMatch[0]).slice(0, 220) : "";
    const priceMatch = chunk.match(/<span class="a-offscreen">([^<]{2,40})<\/span>/);
    const price = moneyNumber(priceMatch ? priceMatch[1] : "");
    if (!title || !price) continue;
    out.push({
      shop: shop,
      title: title,
      price: price,
      currency: "EUR",
      url: hrefMatch ? (hrefMatch[1].indexOf("http") === 0 ? hrefMatch[1] : "https://www.amazon.de" + hrefMatch[1].split("?")[0]) : ""
    });
  }
  return out;
}
/* سعر الصرف الرسمي: يورو مقابل الجنيه المصري، محفوظ ١٢ ساعة. لو الخدمة وقعت، السعر بيتبعت
   باليورو بس وما بيتخترعش رقم جنيه. */
async function readEuroRate(env) {
  const db = await ensureMarketTables(env).catch(() => null);
  const now = Date.now();
  if (db) {
    try {
      const row = await db.prepare("SELECT rate, fetched_at FROM fx_rates WHERE pair = ?").bind("EUR_EGP").first();
      if (row && now - Number(row.fetched_at) < FX_TTL_MS && Number(row.rate) > 0) {
        return { rate: Number(row.rate), fetchedAt: Number(row.fetched_at) };
      }
    } catch (error) { console.warn("FX cache read failed", safeErrorMessage(error)); }
  }
  try {
    const response = await fetch("https://open.er-api.com/v6/latest/EUR", { headers: { accept: "application/json" } });
    const data = await response.json();
    const rate = Number(data && data.rates && data.rates.EGP);
    if (rate > 0) {
      if (db) {
        try {
          await db.prepare("INSERT INTO fx_rates (pair, rate, fetched_at) VALUES (?, ?, ?) ON CONFLICT(pair) DO UPDATE SET rate = excluded.rate, fetched_at = excluded.fetched_at").bind("EUR_EGP", rate, now).run();
        } catch (error) { console.warn("FX cache write failed", safeErrorMessage(error)); }
      }
      return { rate: rate, fetchedAt: now };
    }
  } catch (error) { console.warn("FX read failed", safeErrorMessage(error)); }
  return { rate: 0, fetchedAt: 0 };
}
/* ---------------- فيديو من لينك جاهز ----------------
   هو بيلزق أي لينك، وإحنا بنعرف المنصة من اللينك نفسه ونقول هل تتحط جوه الصفحة ولا لأ.
   لينك مش بيسمح بالعرض جوه الصفحة بياخد صورته ولينك يتفتح بره، مش صندوق مكسور. */
const VIDEO_PLATFORMS = [
  { id: "youtube", label: "يوتيوب",
    match: u => (u.hostname === "youtu.be" && u.pathname.slice(1)) || (/(?:^|\.)youtube\.com$|(?:^|\.)youtube-nocookie\.com$/.test(u.hostname) && (u.searchParams.get("v") || (u.pathname.match(/\/(?:shorts|embed|live|v)\/([A-Za-z0-9_-]{6,})/) || [])[1])),
    embed: id => "https://www.youtube-nocookie.com/embed/" + id + "?rel=0" },
  { id: "tiktok", label: "تيك توك",
    match: u => (/(?:^|\.)(?:tiktok\.com|vt\.tiktok\.com|vm\.tiktok\.com)$/.test(u.hostname) && (u.pathname.match(/\/video\/(\d{6,})/) || [])[1]),
    embed: id => "https://www.tiktok.com/embed/v2/" + id },
  { id: "instagram", label: "إنستجرام",
    match: u => (/(?:^|\.)instagram\.com$/.test(u.hostname) && (u.pathname.match(/\/(?:reel|reels|p|tv)\/([A-Za-z0-9_-]{5,})/) || [])[1]),
    embed: id => "https://www.instagram.com/p/" + id + "/embed/" },
  { id: "vimeo", label: "فيميو",
    match: u => (/(?:^|\.)vimeo\.com$/.test(u.hostname) && (u.pathname.match(/\/(\d{6,})/) || [])[1]),
    embed: id => "https://player.vimeo.com/video/" + id },
  { id: "dailymotion", label: "ديلي موشن",
    match: u => (/(?:^|\.)dailymotion\.com$/.test(u.hostname) && (u.pathname.match(/\/video\/([A-Za-z0-9]{5,})/) || [])[1]),
    embed: id => "https://www.dailymotion.com/embed/video/" + id },
  { id: "facebook", label: "فيسبوك",
    match: u => (/(?:^|\.)facebook\.com$|(?:^|\.)fb\.watch$/.test(u.hostname) && (u.searchParams.get("v") || (u.pathname.match(/\/(?:videos|reel|watch)\/(\d{6,})/) || [])[1])),
    embed: id => "https://www.facebook.com/plugins/video.php?href=" + encodeURIComponent("https://www.facebook.com/watch/?v=" + id) }
];
function videoLinkMeta(html) {
  /* ترتيب الخصائص مش ثابت بين المواقع، فبنقرا الوسم كله وبعدين نشوف اسمه. */
  const found = {};
  const tags = String(html || "").match(/<meta\b[^>]*>/gi) || [];
  for (const tag of tags) {
    const attrs = {};
    const re = /([a-zA-Z:-]+)\s*=\s*("([^"]*)"|'([^']*)'|([^\s>]+))/g;
    let hit;
    while ((hit = re.exec(tag))) attrs[hit[1].toLowerCase()] = hit[3] !== undefined ? hit[3] : (hit[4] !== undefined ? hit[4] : hit[5]);
    const name = String(attrs.property || attrs.name || "").toLowerCase();
    const value = attrs.content || "";
    if (name && value && !found[name]) found[name] = value;
  }
  const clean = text => String(text || "").replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">").trim();
  return {
    title: clean(found["og:title"] || found["twitter:title"] || found["title"]),
    thumbnail: clean(found["og:image"] || found["og:image:secure_url"] || found["twitter:image"])
  };
}
/* GET /api/admin/video-link?url=... — owner only. */
async function handleAdminVideoLink(request, env) {
  const auth = await adminEmailFromRequest(request);
  if (auth.error) return visitJson({ error: auth.error }, auth.status || 401, request);
  if (request.method !== "GET") return visitJson({ error: "Method not allowed" }, 405, request);
  const raw = String((new URL(request.url)).searchParams.get("url") || "").trim().slice(0, 500);
  if (!/^https?:\/\//i.test(raw)) return visitJson({ error: "اللينك لازم يبدأ بـ http أو https." }, 400, request);
  let target;
  try { target = new URL(raw); } catch (_) { return visitJson({ error: "اللينك مش مفهوم." }, 400, request); }
  const platform = VIDEO_PLATFORMS.find(entry => { try { return !!entry.match(target); } catch (_) { return false; } }) || null;
  const id = platform ? String(platform.match(target)) : "";
  let meta = { title: "", thumbnail: "" };
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 9000);
    const response = await marketFetch(raw, controller.signal);
    const html = await response.text();
    clearTimeout(timer);
    meta = videoLinkMeta(html);
    /* لينك تيك توك القصير (vt. / vm.) بيروح على اللينك الطويل: بناخد العنوان النهائي.
       الشرط على الدومين مش على المنصة، لأن اللينك القصير مالوش معرّف من الأول. */
    if (!id && /(?:^|\.)tiktok\.com$/i.test(target.hostname)) {
      const landedId = (String(response.url || "").match(/\/video\/(\d{6,})/) || [])[1] || "";
      if (landedId) {
        return visitJson({ url: raw, platform: "tiktok", platformLabel: "تيك توك", videoId: landedId, embedUrl: "https://www.tiktok.com/embed/v2/" + landedId, embeddable: true, title: meta.title, thumbnail: meta.thumbnail }, 200, request);
      }
    }
    /* تيك توك القصير (vm.tiktok.com) بيرجّع اللينك الطويل في الصفحة نفسها. */
    if (platform && platform.id === "tiktok" && !id) {
      const long = (html.match(/https:\/\/www\.tiktok\.com\/@[^"'\\ ]+\/video\/\d{6,}/) || [])[0] || "";
      if (long) {
        const found = (long.match(/\/video\/(\d{6,})/) || [])[1] || "";
        if (found) return visitJson({ url: raw, platform: "tiktok", platformLabel: "تيك توك", videoId: found, embedUrl: "https://www.tiktok.com/embed/v2/" + found, embeddable: true, title: meta.title, thumbnail: meta.thumbnail }, 200, request);
      }
    }
  } catch (_) { /* الصفحة ما ردّتش: بنكمل باللي عرفناه من اللينك نفسه */ }
  /* يوتيوب وتيك توك بيرجّعوا صفحة موافقة أو حجب للسيرفر، فالعنوان والصورة بنجيبهم من oEmbed
     بتاعهم — نفس اللي بيعرضه الموقع نفسه. */
  if (platform && !meta.title) {
    const oembed = {
      youtube: u => "https://www.youtube.com/oembed?format=json&url=" + encodeURIComponent(u),
      tiktok: u => "https://www.tiktok.com/oembed?url=" + encodeURIComponent(u),
      vimeo: u => "https://vimeo.com/api/oembed.json?url=" + encodeURIComponent(u),
      dailymotion: u => "https://www.dailymotion.com/services/oembed?format=json&url=" + encodeURIComponent(u)
    }[platform.id];
    if (oembed) {
      try {
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), 7000);
        const response = await fetch(oembed(raw), { signal: controller.signal, headers: { accept: "application/json" } });
        const data = await response.json();
        clearTimeout(timer);
        if (data) {
          meta = { title: String(data.title || ""), thumbnail: String(data.thumbnail_url || "") };
        }
      } catch (_) { /* مفيش oEmbed: بنكمل باللي عندنا */ }
    }
  }
  return visitJson({
    url: raw,
    platform: platform ? platform.id : "",
    platformLabel: platform ? platform.label : "",
    videoId: id,
    embedUrl: platform && id ? platform.embed(id) : "",
    embeddable: !!(platform && id),
    title: meta.title,
    thumbnail: meta.thumbnail
  }, 200, request);
}

/* GET /api/admin/market?q=...&force=1 — owner only. European shops only: no Egyptian source. */
/* فيديو المنتج: البحث بيتعمل من السيرفر لأن المتصفح مش مسموح له يقرا يوتيوب،
   والسيرفر بيرجّع اللي يوتيوب رجّعه بالحرف: المعرّف والعنوان والقناة. مفيش فيديو من عندنا. */
async function readYouTubeSearch(query) {
  const target = "https://www.youtube.com/results?hl=de&gl=DE&search_query=" + encodeURIComponent(query);
  const response = await fetch(target, {
    headers: {
      "user-agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36",
      "accept-language": "de,en;q=0.8"
    }
  });
  const html = await response.text();
  const match = html.match(/var ytInitialData\s*=\s*(\{[\s\S]*?\});<\/script>/);
  if (!match) return { blocked: true, items: [] };
  const data = JSON.parse(match[1]);
  const found = [];
  const walk = node => {
    if (!node || found.length >= 6) return;
    if (Array.isArray(node)) { node.forEach(walk); return; }
    if (typeof node !== "object") return;
    if (node.videoRenderer) {
      const video = node.videoRenderer;
      const title = (video.title && video.title.runs ? video.title.runs.map(run => run.text).join("") : "") || "";
      const channel = (video.ownerText && video.ownerText.runs ? video.ownerText.runs.map(run => run.text).join("") : "")
        || (video.longBylineText && video.longBylineText.runs ? video.longBylineText.runs.map(run => run.text).join("") : "");
      if (video.videoId && title) {
        found.push({
          platform: "youtube", platformLabel: "يوتيوب", id: String(video.videoId),
          title: String(title).slice(0, 140), channel: String(channel).slice(0, 80),
          url: "https://www.youtube.com/watch?v=" + video.videoId,
          embedUrl: "https://www.youtube-nocookie.com/embed/" + video.videoId + "?rel=0",
          thumbnail: "https://i.ytimg.com/vi/" + video.videoId + "/hqdefault.jpg"
        });
      }
    }
    Object.keys(node).forEach(key => walk(node[key]));
  };
  walk(data);
  return { blocked: false, items: found };
}
/* ديلي موشن: بحث عام مفتوح بيرجّع المعرّف والعنوان والصورة، والامبد بتاعه ثابت. */
async function readDailymotionSearch(query) {
  const target = "https://api.dailymotion.com/videos?search=" + encodeURIComponent(query) + "&fields=id,title,url,thumbnail_360_url,duration,owner.screenname&limit=6";
  const response = await fetch(target, { headers: { accept: "application/json" } });
  const data = await response.json();
  return { blocked: false, items: (data.list || []).map(video => ({
    platform: "dailymotion", platformLabel: "ديلي موشن", id: String(video.id || ""),
    title: String(video.title || "").slice(0, 140),
    channel: String((video["owner.screenname"] || video.owner || "")).slice(0, 80),
    url: String(video.url || ("https://www.dailymotion.com/video/" + video.id)),
    embedUrl: "https://www.dailymotion.com/embed/video/" + video.id,
    thumbnail: String(video.thumbnail_360_url || "")
  })).filter(video => video.id && video.title) };
}
async function handleAdminVideoSearch(request, env) {
  const auth = await adminEmailFromRequest(request);
  if (auth.error) return visitJson({ error: auth.error }, auth.status || 401, request);
  if (request.method !== "GET") return visitJson({ error: "Method not allowed" }, 405, request);
  const url = new URL(request.url);
  const query = String(url.searchParams.get("q") || "").trim().replace(/\s+/g, " ").slice(0, 140);
  if (query.length < 3) return visitJson({ error: "اسم المنتج قصير على البحث." }, 400, request);
  const settled = await Promise.allSettled([readYouTubeSearch(query), readDailymotionSearch(query)]);
  const items = [];
  const blockedSources = [];
  settled.forEach((result, index) => {
    const label = index === 0 ? "يوتيوب" : "ديلي موشن";
    if (result.status !== "fulfilled") { blockedSources.push(label); return; }
    if (result.value.blocked) blockedSources.push(label);
    result.value.items.forEach(item => items.push(item));
  });
  /* بحث ديلي موشن واسع: بيرجّع أي حاجة فيها كلمة من الكلمة. بنسيب بس اللي عنوانه فيه
     كلمة مميزة من بحثه (ماركة أو رقم موديل)، عشان ما نعرضش فيديو مالوش علاقة. */
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  const brand = words.find(word => /[a-z]/.test(word) && word.length >= 3) || "";
  /* رقم الموديل زي ما هو مكتوب، وكمان من غير مسافات، عشان «87 01 250» تتقري «8701250». */
  const code = (query.match(/\d[\d\s./-]{3,}/g) || []).map(part => part.replace(/[^\d]/g, "")).filter(part => part.length >= 4);
  const relevant = items.filter(item => {
    const title = String(item.title || "").toLowerCase();
    const digits = title.replace(/[^\d]/g, "");
    if (brand && title.indexOf(brand) !== -1) return true;
    return code.some(part => digits.indexOf(part) !== -1);
  });
  /* كل نتيجة بتفضل على منصتها، وبنخلطهم بترتيب البحث بتاع كل منصة. */
  const ordered = [];
  for (let i = 0; i < 6; i++) {
    settled.forEach(result => {
      if (result.status === "fulfilled" && result.value.items[i] && relevant.indexOf(result.value.items[i]) !== -1) ordered.push(result.value.items[i]);
    });
  }
  return visitJson({ query: query, items: ordered.slice(0, 8), blockedSources: blockedSources, blocked: ordered.length === 0 && blockedSources.length > 0 }, 200, request);
}


/* ---------------- فيديوهات المنتج تلقائيًا من كل المنصات ----------------
   تحت كل منتج: الفيديو المحفوظ له الأول (لو موجود)، وبعده بحث تلقائي باسم
   المنتج والماركة وكود الموديل على يوتيوب وديلي موشن (المنصتين اللي بحثهم
   العام مفتوح وبيتضمّن جوه الصفحة)، وأزرار بحث جاهزة لفيسبوك وإنستجرام
   وتيك توك لأن بحثهم مقفول من غير حسابات وصلاحيات — الزرار بيفتح بحث
   المنصة نفسها باسم المنتج. النتيجة بتتخزن في كاش الحافة أسبوع، فالبحث
   بيحصل مرة واحدة لكل منتج مش مع كل زائر. */
const VIDEO_TOOL_WORDS = [
  ["مسدس سيليكون","silicone gun"],["سيليكون","silicone"],["بنسة برشام","rivet pliers"],
  ["برشام","rivet"],["بنسة","pliers"],["قصافة","cutting pliers"],["مقص","cutter"],
  ["متر ليزر","laser measure"],["ليزر","laser"],["ميزان","level"],["بوكليز","caliper"],
  ["صدمات","impact wrench"],["مفتاح عزم","torque wrench"],["راتشيت","ratchet"],["طقم لقم","socket set"],["لقم","socket"],
  ["مفك","screwdriver"],["مفتاح","wrench"],["إمباكت","impact wrench"],["امباكت","impact wrench"],
  ["دباسة","stapler"],["دباسه","stapler"],["صنفرة","sander"],["منشار","saw"],["مثقاب","drill"],
  ["شنيور","drill"],["هيلتي","rotary hammer"],["صاروخ","angle grinder"],["اسطوانة","diamond disc"],
  ["قاطع مواسير","pipe cutter"],["مواسير","pipe"],["بكرة خرطوم","hose reel"],["خرطوم","hose"],
  ["مسدس هواء","air blow gun"],["هواء","air"],["سحب الزيوت","oil extractor"],["زيوت","oil"],
  ["كبس","crimping"],["مكبس","press"],["رافعة","lifter"],["رفع وتثبيت","lifting tool"],
  ["كاشف","detector"],["نظارة","safety glasses"],["سماعة","ear protection"],["قفاز","gloves"],
  ["شنطة","tool bag"],["عربة","tool trolley"],["ترولي","trolley"],["مقص كابلات","cable cutter"],
  ["كابلات","cable"],["عازل","insulated"],["كهرباء","electric"],["بطارية","battery"],
  ["شاحن","charger"],["لمبة","lamp"],["كشاف","work light"],["مغناطيس","magnetic"],
  ["ملزمة","vise"],["منجلة","vise"],["زرادية","pliers"],["كماشة","pliers"],["مطرقة","hammer"],
  ["شاكوش","hammer"],["إزميل","chisel"],["مبرد","file"],["قلاووظ","tap and die"],["بنط","drill bits"],
  ["ريشة","drill bit"],["حفر","drilling"],["تخريم","hole saw"],["ثقب","hole saw"],
  ["بيبة","ratchet"],["ألن","hex key"],["حزام أدوات","tool belt"],["حزام","tool belt"],
  ["متر قياس","tape measure"],["كاشف حوائط","wall detector"],["فك فيش","connector release"],
  ["صينية","circular saw"],["جلخ","grinder"],["مفتاح ألن","hex key"]
];
function videoNormText(value) {
  return String(value || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "")
    .replace(/ü/g, "u").replace(/ä/g, "a").replace(/ö/g, "o").replace(/ß/g, "ss");
}
function productVideoQuery(product) {
  const name = String(product.name || "").replace(/\s+/g, " ").trim();
  const brandRaw = brandLabel(product.brand || "");
  const brand = brandRaw === "غير محددة" ? "" : brandRaw;
  const hay = name + " " + String(product.specs || "") + " " + String(product.desc || "").slice(0, 400);
  const latin = [];
  /* كلمات لاتينية عامة ما تميّزش منتج (Universal / Made in Germany / Extra Long):
     لو دخلت البحث بتجيب فيديوهات بعيدة عن مجال الشغل، فبتتشال. */
  const GENERIC_LATIN = /^(wurth|würth|universal|extra|long|variable|handle|made|german|germany|professional|original|premium|quality|tool|tools|set|art|series|master|profi|pro|new|best|top|plus|power|system|assortment|pieces|piece|pcs)$/i;
  (hay.match(/[A-Za-z][A-Za-z0-9-]{2,}/g) || []).forEach(word => {
    const w = word.replace(/-+$/, "");
    if (!GENERIC_LATIN.test(w) && latin.indexOf(w) === -1 && latin.length < 4) latin.push(w);
  });
  const codes = [];
  (hay.match(/\d[\d\s./-]{2,}\d/g) || []).forEach(part => {
    const digits = part.replace(/[^\d]/g, "");
    /* كود الموديل الحقيقي طويل (6 أرقام فأكتر). الأرقام القصيرة زي 1000 و2000
       مقاسات/سنين، وكانت بتعدّي فيديوهات أفلام وأكل لمجرد إن الرقم في العنوان. */
    if (digits.length >= 6 && digits.length <= 12 && !/^\d0{4,}$/.test(digits)
        && codes.indexOf(digits) === -1 && codes.length < 3) codes.push(digits);
  });
  const english = [];
  VIDEO_TOOL_WORDS.forEach(pair => {
    if (name.indexOf(pair[0]) !== -1 && english.join(" ").indexOf(pair[1]) === -1 && english.length < 2) english.push(pair[1]);
  });
  const parts = [];
  if (brand) parts.push(brand);
  latin.forEach(w => { if (parts.join(" ").toLowerCase().indexOf(w.toLowerCase()) === -1) parts.push(w); });
  english.forEach(w => parts.push(w));
  codes.forEach(c => parts.push(c));
  let query = parts.join(" ").trim();
  if (!english.length && !latin.length) query = (brand + " " + name.replace(brand, "")).replace(/\s+/g, " ").trim();
  return { query: query.slice(0, 120), brand: brand, codes: codes, english: english, latin: latin,
           /* بحث المنصات بالمـاركة ونوع الأداة والموديل بالإنجليزي أدق من الاسم
              العربي الطويل، وبيقلّل النتائج البعيدة عن مجال الشغل. */
           socialQuery: (english.length || latin.length ? query : ((brand ? brand + " " : "") + name)).replace(/\s+/g, " ").trim().slice(0, 120) };
}
function savedProductVideo(product) {
  const video = product && product.video && String(product.video.url || "").trim() ? product.video : null;
  if (!video) return null;
  const url = String(video.url).trim();
  let platform = null, videoId = String(video.videoId || "");
  try {
    const target = new URL(url);
    platform = VIDEO_PLATFORMS.find(entry => { try { return !!entry.match(target); } catch (_) { return false; } }) || null;
    if (platform && !videoId) videoId = String(platform.match(target) || "");
  } catch (_) { return null; }
  const embedUrl = String(video.embedUrl || "").trim() || (platform && videoId ? platform.embed(videoId) : "");
  return {
    platform: platform ? platform.id : String(video.platform || ""),
    platformLabel: platform ? platform.label : String(video.platformLabel || "فيديو"),
    id: videoId, title: String(video.title || "فيديو المنتج").slice(0, 140),
    channel: String(video.channel || "").slice(0, 80), url: url, embedUrl: embedUrl,
    thumbnail: String(video.thumbnail || (platform && platform.id === "youtube" && videoId ? "https://i.ytimg.com/vi/" + videoId + "/hqdefault.jpg" : "")),
    saved: true
  };
}
/* GET /api/product-videos?id=... — public. Saved video first, then automatic
   search results that actually match the brand, model code or tool type. */
async function handleProductVideos(request, env, url) {
  if (request.method !== "GET") return visitJson({ error: "Method not allowed" }, 405, request);
  const id = String(url.searchParams.get("id") || "").trim();
  if (!id || id.length > 120) return visitJson({ error: "المنتج مش محدد." }, 400, request);
  const cache = caches.default;
  const cacheKey = new Request(url.origin + "/api/product-videos?id=" + encodeURIComponent(id) + "&v=3", { method: "GET" });
  const cached = await cache.match(cacheKey);
  if (cached) return cached;
  let product = null;
  try {
    const products = await loadProducts(env.FIRESTORE_API_KEY || FIREBASE_WEB_API_KEY, env);
    product = products.find(item => String(item.id) === id) || null;
  } catch (error) { console.warn("Product videos catalog read failed", safeErrorMessage(error)); }
  if (!product || product.hiddenFromStore === true) return visitJson({ error: "المنتج مش موجود." }, 404, request);
  const built = productVideoQuery(product);
  let saved = savedProductVideo(product);
  if (saved && /(trailer|teaser|movie|pancake|recipe|cooking|football|soccer|wrestling|cartoon|anime|makeup|fashion|gameplay|song|فيلم|مسلسل|كرتون|طبخ|كورة|مكياج|موضة)/i.test(String(saved.title || ""))) saved = null;
  const timeout = promise => Promise.race([promise, new Promise(resolve => setTimeout(() => resolve({ blocked: true, items: [] }), 9000))]);
  const settled = await Promise.allSettled([timeout(readYouTubeSearch(built.query)), timeout(readDailymotionSearch(built.query))]);
  const brandKey = videoNormText(built.brand).replace(/[^a-z0-9]/g, "");
  /* عناوين بعيدة عن مجال الشغل بتترفض مهما طابقت كلمة أو رقم: أفلام وأكل
     وكورة وأغاني وموضة. دي كانت بتعدّي قبل كده برقم مقاس في العنوان. */
  const OFF_FIELD = /(trailer|teaser|movie|pancake|recipe|cooking|chef|kitchen|football|soccer|wrestling|titantron|cartoon|anime|makeup|fashion|hoodie|sneakers|gameplay|gaming|song|music video|official audio|episode|فيلم|مسلسل|كرتون|أغنية|اغنية|طبخ|وصفة|كورة|مكياج|موضة)/i;
  const SYNONYMS = { silicone: ["silicone", "silikon"], gun: ["gun", "pistole", "cartridge"], pliers: ["pliers", "zange"], wrench: ["wrench", "schluessel", "schlussel"], saw: ["saw", "saege", "sage", "lochsage"], drill: ["drill", "bohrer"], level: ["level", "wasserwaage"], measure: ["measure", "mess", "distanzmesser", "bandmass"], cutter: ["cutter", "schneider"], hose: ["hose", "schlauch"], lamp: ["lamp", "leuchte"], light: ["light", "leuchte"], rivet: ["rivet", "niet"], impact: ["impact", "schlagschrauber"], ratchet: ["ratchet", "ratsche"], socket: ["socket", "stecknuss"], screwdriver: ["screwdriver", "schraubendreher", "tournevis"], stapler: ["stapler", "tacker"], sander: ["sander", "schleifer"], hammer: ["hammer"], vise: ["vise", "schraubstock"], caliper: ["caliper", "messschieber"], laser: ["laser"], detector: ["detector", "ortungsgerat"], glasses: ["glasses", "schutzbrille", "brille"], gloves: ["gloves", "handschuhe"], crimping: ["crimping", "presszange"], press: ["press", "presse"], extractor: ["extractor", "absaug"], charger: ["charger", "ladegerat"], battery: ["battery", "akku"], insulated: ["insulated", "isoliert", "vde"], magnetic: ["magnetic", "magnet"], trolley: ["trolley", "werkzeugwagen"], bag: ["bag", "tasche", "rucksack", "gurtel"], disc: ["disc", "trennscheibe", "diamant"], grinder: ["grinder", "winkelschleifer"], torque: ["torque", "drehmoment"], belt: ["belt", "gurtel", "werkzeuggurtel"], hex: ["hex", "innensechskant", "stiftschlussel"], connector: ["connector", "stecker"], tape: ["tape measure", "bandmass", "taschenbandmass"], wall: ["wall", "wand", "leitungssucher"], hole: ["hole saw", "lochsage", "zylindersage"] };
  /* كلمات عامة لوحدها ما تثبتش نوع الأداة: air / electric / cable / oil ... */
  const GENERIC_TOKENS = { air: 1, electric: 1, cable: 1, oil: 1, pipe: 1, light: 1, gun: 1, tool: 1, set: 1, work: 1, safety: 1, ear: 1, protection: 1, lifting: 1, blow: 1, diamond: 1, angle: 1, rotary: 1, tap: 1, die: 1, file: 1, chisel: 1, key: 1, release: 1, circular: 1 };
  const toolTokens = [];
  built.english.forEach(word => word.split(" ").forEach(token => {
    if (!GENERIC_TOKENS[token] && toolTokens.indexOf(token) === -1) toolTokens.push(token);
  }));
  const modelWords = (built.latin || []).map(w => videoNormText(w)).filter(w => w.length >= 3);
  const scored = [];
  settled.forEach(result => {
    if (result.status !== "fulfilled") return;
    (result.value.items || []).forEach(item => {
      const title = videoNormText(item.title), channel = videoNormText(item.channel);
      if (OFF_FIELD.test(title)) return;
      const titleKey = title.replace(/[^a-z0-9]/g, ""), channelKey = channel.replace(/[^a-z0-9]/g, "");
      const digits = String(item.title || "").replace(/[^\d]/g, "");
      const brandInTitle = !!brandKey && titleKey.indexOf(brandKey) !== -1;
      const brandInChannel = !!brandKey && channelKey.indexOf(brandKey) !== -1;
      const codeMatch = built.codes.some(code => digits.indexOf(code) !== -1);
      const modelMatch = modelWords.some(w => title.indexOf(w) !== -1);
      const toolMatch = toolTokens.some(token => (SYNONYMS[token] || [token]).some(form => title.indexOf(form) !== -1));
      /* القبول بقى صارم: ماركة في العنوان + نوع أداة مميز، أو كود موديل طويل
         + نوع أداة، أو قناة الماركة + موديل + نوع أداة. رقم أو ماركة لوحدهم
         ما يعدّوش أي فيديو تاني. */
      const accept = toolMatch && (brandInTitle || codeMatch || (brandInChannel && modelMatch));
      if (!accept) return;
      const score = (codeMatch ? 5 : 0) + (brandInTitle ? 3 : 0) + (modelMatch ? 2 : 0) + (brandInChannel ? 1 : 0);
      scored.push(Object.assign({}, item, { score: score, saved: false }));
    });
  });
  scored.sort((a, b) => b.score - a.score);
  const seen = new Set();
  const videos = [];
  [saved].concat(scored).forEach(item => {
    if (!item) return;
    const key = item.platform + ":" + (item.id || item.url);
    const titleKey = videoNormText(item.title).replace(/[^a-z0-9\u0600-\u06ff]/g, "");
    if (seen.has(key) || (titleKey && seen.has("t:" + titleKey)) || videos.length >= 6) return;
    seen.add(key); if (titleKey) seen.add("t:" + titleKey);
    const copy = Object.assign({}, item); delete copy.score;
    videos.push(copy);
  });
  const q = encodeURIComponent(built.socialQuery);
  const payload = {
    id: product.id, query: built.query, videos: videos,
    searchLinks: [
      { platform: "youtube", label: "يوتيوب", url: "https://www.youtube.com/results?search_query=" + q },
      { platform: "tiktok", label: "تيك توك", url: "https://www.tiktok.com/search?q=" + q },
      { platform: "facebook", label: "فيسبوك", url: "https://www.facebook.com/search/videos?q=" + q },
      { platform: "instagram", label: "إنستجرام", url: "https://www.instagram.com/explore/search/keyword/?q=" + q },
      { platform: "dailymotion", label: "ديلي موشن", url: "https://www.dailymotion.com/search/" + q + "/videos" }
    ]
  };
  const response = new Response(JSON.stringify(payload), { status: 200, headers: {
    "content-type": "application/json; charset=utf-8",
    "cache-control": "public, max-age=86400, s-maxage=604800"
  }});
  try { await cache.put(cacheKey, response.clone()); } catch (_) {}
  return response;
}

async function handleAdminMarket(request, env) {
  const auth = await adminEmailFromRequest(request);
  if (auth.error) return visitJson({ error: auth.error }, auth.status || 401, request);
  if (request.method !== "GET") return visitJson({ error: "Method not allowed" }, 405, request);
  const url = new URL(request.url);
  const query = String(url.searchParams.get("q") || "").trim().replace(/\s+/g, " ").slice(0, 120);
  const force = url.searchParams.get("force") === "1";
  if (query.length < 3) return visitJson({ error: "اكتب كلمة بحث أطول من كده." }, 400, request);
  const db = await ensureMarketTables(env).catch(() => null);
  const now = Date.now();
  if (db && !force) {
    try {
      const row = await db.prepare("SELECT payload, fetched_at FROM market_search_cache WHERE q = ?").bind(query).first();
      if (row && now - Number(row.fetched_at) < MARKET_TTL_MS) {
        return visitJson(Object.assign({}, JSON.parse(String(row.payload)), { cached: true }), 200, request);
      }
    } catch (error) { console.warn("Market cache read failed", safeErrorMessage(error)); }
  }
  const attempts = [];
  const short = query.split(" ").slice(0, 4).join(" ");
  attempts.push(query);
  if (short && short !== query) attempts.push(short);
  let items = [];
  let used = query;
  let answered = [];
  let silent = [];
  let blockedSources = [];
  for (const attempt of attempts) {
    const results = await Promise.all(MARKET_SOURCES.map(source => readMarketSource(source, attempt)));
    const collected = [];
    const withPrice = [];
    const withoutPrice = [];
    const refused = [];
    results.forEach(entry => {
      if (!entry.items.length) { (entry.blocked ? refused : withoutPrice).push(entry.source.label); return; }
      withPrice.push(entry.source.label);
      entry.items.forEach(item => {
        /* المتجر اللي بيعرض السعر من غير الضريبة: بنضيف 19٪ ونعلّم الصف إنه شامل الضريبة،
           عشان الرقم اللي قدامه يبقى سعر السوق اللي بيدفعه أي حد. */
        const net = entry.source.vat === "net";
        collected.push(Object.assign({}, item, {
          shop: entry.source.label,
          country: entry.source.country,
          kind: entry.source.kind,
          price: net ? Math.round(item.price * 1.19 * 100) / 100 : item.price,
          vatAdded: net
        }));
      });
    });
    if (collected.length) { items = collected; used = attempt; answered = withPrice; silent = withoutPrice; blockedSources = refused; break; }
    answered = withPrice; silent = withoutPrice; blockedSources = refused;
  }
  /* لينك واحد لكل سعر عشان نقدر نفتحه، والأرخص الأول. */
  const seenUrl = {};
  const unique = items.filter(item => item.url && !seenUrl[item.url] && (seenUrl[item.url] = 1)).sort((a, b) => a.price - b.price);
  /* السقف بيحمي الصفحة من قايمة طويلة، بس مش من حقّه يشيل المتجر اللي سعره اتصحّح
     للضريبة. فبنحفظ مكان لمحلات الضريبة الأول، وبعدين نكمّل بالأرخص. */
  const vatItems = unique.filter(item => item.vatAdded).slice(0, 4);
  const rest = unique.filter(item => vatItems.indexOf(item) === -1).slice(0, 26);
  /* متجر حقيقي قبل موقع مقارنة الأسعار، وجوّه كل مجموعة الأرخص الأول: السعر لوحده كان بيخلي
     موقع مقارنة يطلع فوق المتجر اللي بيبيع فعلاً. */
  items = vatItems.concat(rest).sort((a, b) => {
    const rankA = a.kind === "aggregator" ? 1 : 0;
    const rankB = b.kind === "aggregator" ? 1 : 0;
    if (rankA !== rankB) return rankA - rankB;
    return a.price - b.price;
  });
  const fx = await readEuroRate(env);
  items = items.map(item => Object.assign({}, item, {
    priceEgp: fx.rate > 0 ? Math.round(item.price * fx.rate) : 0
  }));
  const payload = {
    query: used,
    sources: Array.from(new Set(answered)),
    noPriceSources: Array.from(new Set(silent)),
    blockedSources: Array.from(new Set(blockedSources)),
    tradeLogin: MARKET_TRADE_LOGIN.map(entry => entry.shop),
    checkedShops: MARKET_SOURCES.map(entry => entry.label),
    fx: { pair: "EUR_EGP", rate: fx.rate, fetchedAt: fx.fetchedAt },
    fetchedAt: now,
    items: items,
    empty: items.length === 0,
    noPublicPrice: items.length === 0,
    blocked: items.length === 0 && blockedSources.length > 0
  };
  if (db && items.length) {
    try {
      await db.prepare("INSERT INTO market_search_cache (q, payload, fetched_at) VALUES (?, ?, ?) ON CONFLICT(q) DO UPDATE SET payload = excluded.payload, fetched_at = excluded.fetched_at").bind(query, JSON.stringify(payload), now).run();
    } catch (error) { console.warn("Market cache write failed", safeErrorMessage(error)); }
  }
  return visitJson(payload, 200, request);
}

/* ---------------- أكواد الخصم ----------------
   The codes are his: this side only stores what he types in the panel and answers whether a
   code a customer typed is usable. A code is percentage or a fixed amount, with an optional
   minimum order, an optional last day, an optional usage cap and an on/off switch. Nothing here
   invents a code, and a code that is off, expired, used up or below its minimum adds nothing. */
async function ensureDiscountCodes(env) {
  if (!env || !env.VISITS_DB) return null;
  await env.VISITS_DB.prepare("CREATE TABLE IF NOT EXISTS discount_codes (code TEXT PRIMARY KEY, kind TEXT NOT NULL, value REAL NOT NULL, min_order REAL, expires_on TEXT, usage_limit INTEGER, used INTEGER NOT NULL DEFAULT 0, enabled INTEGER NOT NULL DEFAULT 1, created_at INTEGER NOT NULL)").run();
  return env.VISITS_DB;
}
function codeRow(row) {
  return {
    code: String(row.code || ""), kind: String(row.kind || "percent"), value: Number(row.value) || 0,
    minOrder: row.min_order == null ? null : Number(row.min_order),
    expiresOn: row.expires_on ? String(row.expires_on) : "",
    usageLimit: row.usage_limit == null ? null : Number(row.usage_limit),
    used: Number(row.used) || 0, enabled: Number(row.enabled) !== 0
  };
}
function codeDiscount(row, subtotal) {
  const amount = Number(subtotal) || 0;
  if (row.kind === "percent") return Math.min(amount, Math.round(amount * (Number(row.value) || 0) / 100));
  return Math.min(amount, Math.round(Number(row.value) || 0));
}
/* GET /api/admin/discount-codes — owner only. The list he manages. */
async function handleAdminDiscountCodes(request, env) {
  const auth = await adminEmailFromRequest(request);
  if (auth.error) return visitJson({ error: auth.error }, auth.status || 401, request);
  if (request.method === "GET") {
    const db = await ensureDiscountCodes(env).catch(() => null);
    if (!db) return visitJson({ items: [] }, 200, request);
    try {
      const result = await db.prepare("SELECT * FROM discount_codes ORDER BY created_at DESC LIMIT 200").all();
      return visitJson({ items: (result.results || []).map(codeRow) }, 200, request);
    } catch (error) {
      return visitJson({ items: [], error: safeErrorMessage(error) }, 200, request);
    }
  }
  if (request.method === "POST") {
    let body = {};
    try { body = await request.json(); } catch (_) { return visitJson({ error: "Invalid JSON" }, 400, request); }
    const code = String(body.code || "").trim().toUpperCase();
    const kind = String(body.kind || "percent") === "amount" ? "amount" : "percent";
    const value = Number(body.value);
    if (!code || !(value > 0)) return visitJson({ error: "اكتب الكود وقيمته." }, 400, request);
    if (kind === "percent" && value > 90) return visitJson({ error: "النسبة لازم تكون 90٪ أو أقل." }, 400, request);
    const db = await ensureDiscountCodes(env).catch(() => null);
    if (!db) return visitJson({ error: "التخزين مش متاح دلوقتي." }, 503, request);
    const minOrder = body.minOrder == null || body.minOrder === "" ? null : Number(body.minOrder);
    const usageLimit = body.usageLimit == null || body.usageLimit === "" ? null : Number(body.usageLimit);
    const expiresOn = body.expiresOn ? String(body.expiresOn).slice(0, 10) : null;
    try {
      await db.prepare("INSERT INTO discount_codes (code, kind, value, min_order, expires_on, usage_limit, used, enabled, created_at) VALUES (?,?,?,?,?,?,0,1,?) ON CONFLICT(code) DO UPDATE SET kind=excluded.kind, value=excluded.value, min_order=excluded.min_order, expires_on=excluded.expires_on, usage_limit=excluded.usage_limit")
        .bind(code, kind, value, minOrder, expiresOn, usageLimit, Date.now()).run();
      return visitJson({ ok: true, code: code }, 200, request);
    } catch (error) {
      return visitJson({ error: "تعذر حفظ الكود: " + safeErrorMessage(error) }, 503, request);
    }
  }
  if (request.method === "PATCH") {
    let body = {};
    try { body = await request.json(); } catch (_) { return visitJson({ error: "Invalid JSON" }, 400, request); }
    const code = String(body.code || "").trim().toUpperCase();
    if (!code) return visitJson({ error: "الكود ناقص." }, 400, request);
    const db = await ensureDiscountCodes(env).catch(() => null);
    if (!db) return visitJson({ error: "التخزين مش متاح دلوقتي." }, 503, request);
    try {
      await db.prepare("UPDATE discount_codes SET enabled = ? WHERE code = ?").bind(body.enabled ? 1 : 0, code).run();
      return visitJson({ ok: true }, 200, request);
    } catch (error) {
      return visitJson({ error: safeErrorMessage(error) }, 503, request);
    }
  }
  if (request.method === "DELETE") {
    const code = String((new URL(request.url)).searchParams.get("code") || "").trim().toUpperCase();
    if (!code) return visitJson({ error: "الكود ناقص." }, 400, request);
    const db = await ensureDiscountCodes(env).catch(() => null);
    if (!db) return visitJson({ error: "التخزين مش متاح دلوقتي." }, 503, request);
    try {
      await db.prepare("DELETE FROM discount_codes WHERE code = ?").bind(code).run();
      return visitJson({ ok: true }, 200, request);
    } catch (error) {
      return visitJson({ error: safeErrorMessage(error) }, 503, request);
    }
  }
  return visitJson({ error: "Method not allowed" }, 405, request);
}
/* GET /api/discount-code?code=X&subtotal=Y — public. Answers yes or no, and why not. */
async function handleDiscountCode(request, env, url) {
  const code = String(url.searchParams.get("code") || "").trim().toUpperCase();
  const subtotal = Number(url.searchParams.get("subtotal")) || 0;
  if (!code) return visitJson({ ok: false, reason: "empty" }, 200, request);
  const db = await ensureDiscountCodes(env).catch(() => null);
  if (!db) return visitJson({ ok: false, reason: "unavailable" }, 200, request);
  try {
    const row = await db.prepare("SELECT * FROM discount_codes WHERE code = ?").bind(code).first();
    if (!row) return visitJson({ ok: false, reason: "unknown" }, 200, request);
    const entry = codeRow(row);
    if (!entry.enabled) return visitJson({ ok: false, reason: "off" }, 200, request);
    if (entry.expiresOn) {
      const today = new Date().toISOString().slice(0, 10);
      if (entry.expiresOn < today) return visitJson({ ok: false, reason: "expired" }, 200, request);
    }
    if (entry.usageLimit != null && entry.used >= entry.usageLimit) return visitJson({ ok: false, reason: "used-up" }, 200, request);
    if (entry.minOrder != null && subtotal < entry.minOrder) return visitJson({ ok: false, reason: "min", minOrder: entry.minOrder }, 200, request);
    return visitJson({ ok: true, code: entry.code, kind: entry.kind, value: entry.value, discount: codeDiscount(entry, subtotal) }, 200, request);
  } catch (error) {
    return visitJson({ ok: false, reason: "unavailable" }, 200, request);
  }
}

/* ---------------- الخصومات التلقائية ----------------
   From his voice note: a customer who adds 2, 3 or 4 items gets a discount on their own, and a
   cart whose total passes an amount he types gets one too. Nothing here invents a percentage.
   Every tier starts at zero and off, so until he types a number and switches the rule on the
   storefront reads an empty list and no cart anywhere changes price. */
const AUTO_DISCOUNT_KEY = "main";
function autoDiscountDefaults() {
  return {
    qty: [
      { items: 2, percent: 0, enabled: false },
      { items: 3, percent: 0, enabled: false },
      { items: 4, percent: 0, enabled: false }
    ],
    total: { minAmount: 0, percent: 0, enabled: false }
  };
}
async function ensureAutoDiscounts(env) {
  if (!env || !env.VISITS_DB) return null;
  await env.VISITS_DB.prepare("CREATE TABLE IF NOT EXISTS auto_discounts (id TEXT PRIMARY KEY, payload TEXT NOT NULL, updated_at INTEGER, updated_by TEXT)").run();
  return env.VISITS_DB;
}
/* A percentage is a whole number between 1 and 90; anything else reads as "no discount", so a
   stray keystroke in the panel can never turn into a 5000% discount on a customer's cart. */
function autoPercent(value) {
  const number = Number(value);
  if (!Number.isFinite(number) || number <= 0) return 0;
  return Math.min(90, Math.round(number));
}
function autoMoney(value) {
  const number = Number(value);
  if (!Number.isFinite(number) || number <= 0) return 0;
  return Math.round(number);
}
/* One shape for what is stored and what is read back, so a half-written row or an old payload
   still comes out as a complete, inert set of rules. */
function autoDiscountSettings(raw) {
  const base = autoDiscountDefaults();
  if (!raw || typeof raw !== "object") return base;
  const qtyIn = Array.isArray(raw.qty) ? raw.qty : [];
  base.qty = base.qty.map(function (tier) {
    const found = qtyIn.filter(function (entry) { return entry && Number(entry.items) === tier.items; })[0] || {};
    const percent = autoPercent(found.percent);
    return { items: tier.items, percent: percent, enabled: !!found.enabled && percent > 0 };
  });
  const totalIn = raw.total && typeof raw.total === "object" ? raw.total : {};
  const totalPercent = autoPercent(totalIn.percent);
  const minAmount = autoMoney(totalIn.minAmount);
  base.total = { minAmount: minAmount, percent: totalPercent, enabled: !!totalIn.enabled && totalPercent > 0 && minAmount > 0 };
  return base;
}
async function readAutoDiscounts(env) {
  const inert = { settings: autoDiscountDefaults(), updatedAt: 0, updatedBy: "" };
  const db = await ensureAutoDiscounts(env).catch(function () { return null; });
  if (!db) return inert;
  try {
    const row = await db.prepare("SELECT * FROM auto_discounts WHERE id = ?").bind(AUTO_DISCOUNT_KEY).first();
    let parsed = null;
    if (row && row.payload) { try { parsed = JSON.parse(row.payload); } catch (_) {} }
    return {
      settings: autoDiscountSettings(parsed),
      updatedAt: row ? Number(row.updated_at) || 0 : 0,
      updatedBy: row ? String(row.updated_by || "") : ""
    };
  } catch (_) {
    return inert;
  }
}
/* GET/POST /api/admin/auto-discounts — owner only. The card in the panel reads and writes here. */
async function handleAdminAutoDiscounts(request, env) {
  const auth = await adminEmailFromRequest(request);
  if (auth.error) return visitJson({ error: auth.error }, auth.status || 401, request);
  if (request.method === "GET") {
    const current = await readAutoDiscounts(env);
    return visitJson({ settings: current.settings, updatedAt: current.updatedAt, updatedBy: current.updatedBy }, 200, request);
  }
  if (request.method !== "POST") return visitJson({ error: "Method not allowed" }, 405, request);
  let body = {};
  try { body = await request.json(); } catch (_) { return visitJson({ error: "Invalid JSON" }, 400, request); }
  const incoming = body && body.settings && typeof body.settings === "object" ? body.settings : body;
  const qtyIn = incoming && Array.isArray(incoming.qty) ? incoming.qty : [];
  const totalIn = incoming && incoming.total && typeof incoming.total === "object" ? incoming.total : {};
  /* A switch with no percentage behind it is the half-set state he should never see on the
     storefront, so it is refused here instead of being saved as a rule that does nothing. */
  const onWithoutNumber = qtyIn.some(function (entry) {
    return entry && entry.enabled && !(autoPercent(entry.percent) > 0);
  }) || (!!totalIn.enabled && (!(autoPercent(totalIn.percent) > 0) || !(autoMoney(totalIn.minAmount) > 0)));
  if (onWithoutNumber) return visitJson({ error: "اكتب النسبة الأول (وأقل مبلغ للقاعدة) وبعدها شغّل القاعدة." }, 400, request);
  const wanted = autoDiscountSettings(incoming);
  const db = await ensureAutoDiscounts(env).catch(function () { return null; });
  if (!db) return visitJson({ error: "التخزين مش متاح دلوقتي." }, 503, request);
  try {
    await db.prepare("INSERT INTO auto_discounts (id, payload, updated_at, updated_by) VALUES (?,?,?,?) ON CONFLICT(id) DO UPDATE SET payload=excluded.payload, updated_at=excluded.updated_at, updated_by=excluded.updated_by")
      .bind(AUTO_DISCOUNT_KEY, JSON.stringify(wanted), Date.now(), String(auth.email || "")).run();
  } catch (error) {
    return visitJson({ error: "تعذر حفظ الخصومات التلقائية: " + safeErrorMessage(error) }, 503, request);
  }
  return visitJson({ ok: true, settings: wanted }, 200, request);
}
/* GET /api/auto-discounts — public. Only the rules that are on and carry a percentage, so an
   empty list is the whole answer while he has not set anything, and the cart has nothing to do. */
async function handlePublicAutoDiscounts(request, env) {
  if (request.method !== "GET") return visitJson({ error: "Method not allowed" }, 405, request);
  const current = await readAutoDiscounts(env);
  const settings = current.settings;
  const qty = (settings.qty || []).filter(function (tier) { return tier.enabled && tier.percent > 0; })
    .map(function (tier) { return { items: tier.items, percent: tier.percent }; });
  const total = settings.total && settings.total.enabled && settings.total.percent > 0
    ? { minAmount: settings.total.minAmount, percent: settings.total.percent } : null;
  return visitJson({ qty: qty, total: total, updatedAt: current.updatedAt }, 200, request);
}

/* ---------------- تقييم الطلب ----------------
   A delivered order gets one link, and that link is the only way in: the token is made here,
   kept here, and burned the first time the customer sends a rating. Nothing is sent to the
   customer by us — the panel opens his own WhatsApp with the words ready, and he presses send. */
async function ensureReviewTokens(env) {
  if (!env || !env.VISITS_DB) return null;
  await env.VISITS_DB.prepare("CREATE TABLE IF NOT EXISTS review_tokens (token TEXT PRIMARY KEY, order_number TEXT NOT NULL, phone TEXT, products TEXT NOT NULL, created_at INTEGER NOT NULL, used_at INTEGER, stars INTEGER, comment TEXT, name TEXT)").run();
  return env.VISITS_DB;
}
function reviewToken() {
  const bytes = new Uint8Array(16);
  (globalThis.crypto || {}).getRandomValues ? globalThis.crypto.getRandomValues(bytes) : bytes.fill(7);
  return Array.from(bytes).map(function (b) { return b.toString(16).padStart(2, "0"); }).join("");
}
function reviewPageUrl(request, token) {
  const origin = new URL(request.url).origin;
  return origin + "/rate.html?t=" + encodeURIComponent(token);
}
/* The words he sends. Written once, here, so the link and the sentence around it can never
   drift apart. */
function reviewWhatsAppUrl(request, token, phone, name) {
  const local = String(phone || "").replace(/[^0-9]/g, "").replace(/^0+/, "");
  const wa = /^1[0125][0-9]{8}$/.test(local) ? "20" + local : "";
  if (!wa) return "";
  const who = String(name || "").trim();
  const message = (who ? "أهلاً " + who + " 👋\n\n" : "أهلاً 👋\n\n") +
    "شكراً لطلبك من الدولي. رأيك بيفرق معانا ومع العملاء اللي بعدك.\n" +
    "قيّم طلبك من هنا — خمس نجوم وملاحظة قصيرة لو حبيت:\n" +
    reviewPageUrl(request, token) + "\n\nالرابط ده خاص بطلبك وبيشتغل مرة واحدة.";
  return "https://wa.me/" + wa + "?text=" + encodeURIComponent(message);
}
/* POST /api/admin/review-link — owner only. Returns the same link every time until it is used. */
async function handleAdminReviewLink(request, env) {
  const auth = await adminEmailFromRequest(request);
  if (auth.error) return visitJson({ error: auth.error }, auth.status || 401, request);
  if (request.method !== "POST") return visitJson({ error: "Method not allowed" }, 405, request);
  let body = {};
  try { body = await request.json(); } catch (_) { return visitJson({ error: "Invalid JSON" }, 400, request); }
  const orderNumber = String(body.orderNumber || "").trim();
  if (!/^DW-[0-9]{8}$/.test(orderNumber)) return visitJson({ error: "رقم الطلب مش صحيح." }, 400, request);
  const items = Array.isArray(body.items) ? body.items.slice(0, 50).map(function (item) {
    return { id: String((item && item.id) || "").slice(0, 40), name: String((item && item.name) || "").slice(0, 160) };
  }).filter(function (item) { return item.id; }) : [];
  if (!items.length) return visitJson({ error: "الطلب مفيهوش منتجات بعرّفها." }, 400, request);
  const phone = String(body.phone || "").replace(/[^0-9]/g, "").slice(0, 20);
  const name = String(body.name || "").slice(0, 40);
  const db = await ensureReviewTokens(env).catch(function () { return null; });
  if (!db) return visitJson({ error: "التخزين مش متاح دلوقتي." }, 503, request);
  try {
    /* One link per order, for good: once it is used the customer has rated, and pressing the
       button again hands back the same link rather than opening a second rating. */
    const existing = await db.prepare("SELECT * FROM review_tokens WHERE order_number = ? ORDER BY created_at DESC LIMIT 1").bind(orderNumber).first();
    let token = existing ? String(existing.token) : "";
    if (!token) {
      token = reviewToken();
      await db.prepare("INSERT INTO review_tokens (token, order_number, phone, products, created_at) VALUES (?,?,?,?,?)")
        .bind(token, orderNumber, phone, JSON.stringify(items), Date.now()).run();
    }
    const used = await db.prepare("SELECT COUNT(*) AS n FROM review_tokens WHERE order_number = ? AND used_at IS NOT NULL").bind(orderNumber).first();
    return visitJson({
      ok: true, token: token, url: reviewPageUrl(request, token),
      whatsapp: reviewWhatsAppUrl(request, token, phone, name),
      alreadyRated: !!(used && Number(used.n) > 0)
    }, 200, request);
  } catch (error) {
    return visitJson({ error: "تعذر تجهيز لينك التقييم: " + safeErrorMessage(error) }, 503, request);
  }
}
/* DELETE /api/admin/review-link?order=DW-… — owner only. Revokes an order's rating link, so a
   link that went to the wrong person can be killed. */
async function handleAdminReviewLinkDelete(request, env, url) {
  const auth = await adminEmailFromRequest(request);
  if (auth.error) return visitJson({ error: auth.error }, auth.status || 401, request);
  const orderNumber = String(url.searchParams.get("order") || "").trim();
  if (!/^DW-[0-9]{8}$/.test(orderNumber)) return visitJson({ error: "رقم الطلب مش صحيح." }, 400, request);
  const db = await ensureReviewTokens(env).catch(function () { return null; });
  if (!db) return visitJson({ error: "التخزين مش متاح دلوقتي." }, 503, request);
  try {
    await db.prepare("DELETE FROM review_tokens WHERE order_number = ?").bind(orderNumber).run();
    return visitJson({ ok: true }, 200, request);
  } catch (error) {
    return visitJson({ error: safeErrorMessage(error) }, 503, request);
  }
}

/* GET /api/review?t= — public, one token only. It says what the order contained and whether
   the link is still unused; nothing about the customer except the name they can see. */
async function handleReviewInfo(request, env, url) {
  const token = String(url.searchParams.get("t") || "").trim();
  if (!token) return visitJson({ ok: false, reason: "missing" }, 200, request);
  const db = await ensureReviewTokens(env).catch(function () { return null; });
  if (!db) return visitJson({ ok: false, reason: "unavailable" }, 200, request);
  try {
    const row = await db.prepare("SELECT * FROM review_tokens WHERE token = ?").bind(token).first();
    if (!row) return visitJson({ ok: false, reason: "unknown" }, 200, request);
    let products = [];
    try { products = JSON.parse(row.products || "[]"); } catch (_) { products = []; }
    return visitJson({
      ok: true, used: !!row.used_at, orderNumber: String(row.order_number || ""),
      products: products, stars: row.stars == null ? null : Number(row.stars)
    }, 200, request);
  } catch (_) {
    return visitJson({ ok: false, reason: "unavailable" }, 200, request);
  }
}
/* POST /api/review — the customer's rating. The token is burned in the same statement that
   checks it, so a second send cannot land twice. */
async function handleReviewSubmit(request, env) {
  if (request.method !== "POST") return visitJson({ error: "Method not allowed" }, 405, request);
  let body = {};
  try { body = await request.json(); } catch (_) { return visitJson({ error: "Invalid JSON" }, 400, request); }
  const token = String(body.token || "").trim();
  const stars = Math.round(Number(body.stars) || 0);
  const comment = String(body.comment || "").trim().slice(0, 500);
  const name = String(body.name || "").trim().slice(0, 40);
  if (!token) return visitJson({ error: "الرابط ناقص." }, 400, request);
  if (!(stars >= 1 && stars <= 5)) return visitJson({ error: "اختار من نجمة لخمس نجوم." }, 400, request);
  const db = await ensureReviewTokens(env).catch(function () { return null; });
  if (!db) return visitJson({ error: "التخزين مش متاح دلوقتي." }, 503, request);
  try {
    const row = await db.prepare("SELECT * FROM review_tokens WHERE token = ?").bind(token).first();
    if (!row) return visitJson({ error: "الرابط مش معروف." }, 404, request);
    if (row.used_at) return visitJson({ error: "التقييم اتسجل قبل كده.", used: true }, 409, request);
    await db.prepare("UPDATE review_tokens SET used_at = ?, stars = ?, comment = ?, name = ? WHERE token = ? AND used_at IS NULL")
      .bind(Date.now(), stars, comment, name, token).run();
    let products = [];
    try { products = JSON.parse(row.products || "[]"); } catch (_) { products = []; }
    return visitJson({ ok: true, products: products, stars: stars }, 200, request);
  } catch (error) {
    return visitJson({ error: "تعذر تسجيل التقييم: " + safeErrorMessage(error) }, 503, request);
  }
}

/* GET /api/bundle-signals — public, aggregate only. The product page needs to know which
   products really shared an order with this one, and how often a product sells, so the
   «عادة ما يتم شراؤها معًا» pair is the shop's own data instead of a guess. It returns counts
   keyed by product id: no order number, no customer, nothing that identifies a buyer. When
   there is no order history yet it returns empty maps and the page falls back to the
   complement rules it carries. */
async function handleBundleSignals(request, env) {
  if (request.method !== "GET") return visitJson({ error: "Method not allowed" }, 405, request);
  const empty = { orders: 0, sales: {}, pairs: {} };
  try {
    if (!env || !env.VISITS_DB) return visitJson(empty, 200, request);
    let rows = [];
    try {
      const result = await env.VISITS_DB.prepare("SELECT payload FROM web_orders ORDER BY created_at DESC LIMIT 500").all();
      rows = (result && result.results) || [];
    } catch (_) {
      return visitJson(empty, 200, request);
    }
    const sales = new Map();
    const pairs = new Map();
    let orders = 0;
    rows.forEach(row => {
      let stored = {};
      try { stored = JSON.parse(String((row && row.payload) || "{}")); } catch (_) { return; }
      const ids = Array.from(new Set((Array.isArray(stored.items) ? stored.items : [])
        .map(item => String((item && (item.id || item.productId)) || "")).filter(Boolean)));
      if (!ids.length) return;
      orders += 1;
      ids.forEach(id => {
        sales.set(id, (sales.get(id) || 0) + 1);
        let row2 = pairs.get(id);
        if (!row2) { row2 = new Map(); pairs.set(id, row2); }
        ids.forEach(other => { if (other !== id) row2.set(other, (row2.get(other) || 0) + 1); });
      });
    });
    const pairsOut = {};
    pairs.forEach((row, id) => {
      pairsOut[id] = Array.from(row.entries()).sort((a, b) => b[1] - a[1]).slice(0, 4);
    });
    const salesOut = {};
    sales.forEach((count, id) => { salesOut[id] = count; });
    return visitJson({ orders: orders, sales: salesOut, pairs: pairsOut }, 200, request);
  } catch (error) {
    console.warn("Bundle signals unavailable:", safeErrorMessage(error));
    return visitJson(empty, 200, request);
  }
}


/* ---------------- customer accounts (D1) ----------------
   Real customer accounts live in the site's own D1 database, beside the order
   log, so the admin panel can list them and orders can carry the account id.
   Passwords are PBKDF2-SHA256 hashes with a per-account salt; the browser only
   ever holds an opaque session cookie whose SHA-256 is stored server-side. */
const CUSTOMER_COOKIE = "dawly_customer_session";
const CUSTOMER_SESSION_MS = 30 * 24 * 60 * 60 * 1000;
const CUSTOMER_SHORT_SESSION_MS = 12 * 60 * 60 * 1000;
/* Cloudflare Workers rejects PBKDF2 above 100,000 iterations, so this is the
   platform maximum; 120,000 passed local tests but failed every live signup. */
const CUSTOMER_PBKDF2_ITERATIONS = 100000;
let customerTablesReady = null;

function customerDb(env) {
  return (env && (env.VISITS_DB || env.DB)) || null;
}

/* The tables are already there in the normal case, so one cheap read replaces nine
   writes on every cold start — D1 throttles those first, and a throttled setup used to
   answer the login with "database unavailable". A transient D1 hiccup is retried twice
   before the visitor is told anything. */
async function prepareCustomerTables(db) {
  try {
    /* every table the customer flows touch, including the newest one, so a table added in a
       later release is still created on a database that already had the older ones */
    await db.prepare("SELECT 1 FROM customer_accounts LIMIT 1").first();
    await db.prepare("SELECT 1 FROM customer_email_otps LIMIT 1").first();
    await db.prepare("SELECT 1 FROM customer_social_identities LIMIT 1").first();
    return db;
  } catch (_) { /* first run on a fresh database, or a new table: build everything below */ }
await db.prepare("CREATE TABLE IF NOT EXISTS customer_accounts (id TEXT PRIMARY KEY, name TEXT NOT NULL, phone TEXT NOT NULL UNIQUE, email TEXT NOT NULL UNIQUE, password_hash TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'active', created_at INTEGER NOT NULL, updated_at INTEGER NOT NULL, last_login_at INTEGER)").run();
      await db.prepare("CREATE TABLE IF NOT EXISTS customer_sessions (token_hash TEXT PRIMARY KEY, customer_id TEXT NOT NULL, expires_at INTEGER NOT NULL, created_at INTEGER NOT NULL, last_seen_at INTEGER NOT NULL)").run();
      await db.prepare("CREATE INDEX IF NOT EXISTS idx_customer_sessions_customer ON customer_sessions(customer_id)").run();
      await db.prepare("CREATE TABLE IF NOT EXISTS customer_auth_attempts (attempt_key TEXT PRIMARY KEY, failures INTEGER NOT NULL DEFAULT 0, window_started_at INTEGER NOT NULL, locked_until INTEGER NOT NULL DEFAULT 0)").run();
      await db.prepare("CREATE TABLE IF NOT EXISTS customer_social_identities (provider TEXT NOT NULL, provider_id TEXT NOT NULL, customer_id TEXT NOT NULL, email TEXT, created_at INTEGER NOT NULL, PRIMARY KEY (provider, provider_id))").run();
      await db.prepare("CREATE TABLE IF NOT EXISTS customer_social_pending (token_hash TEXT PRIMARY KEY, kind TEXT NOT NULL, provider TEXT NOT NULL, provider_id TEXT, name TEXT, email TEXT, next_path TEXT, expires_at INTEGER NOT NULL, created_at INTEGER NOT NULL)").run();
      await db.prepare("CREATE TABLE IF NOT EXISTS customer_email_otps (id TEXT PRIMARY KEY, purpose TEXT NOT NULL, email TEXT NOT NULL, phone TEXT, customer_id TEXT, pending_token_hash TEXT, code_hash TEXT NOT NULL, salt TEXT NOT NULL, attempts INTEGER NOT NULL DEFAULT 0, sends INTEGER NOT NULL DEFAULT 1, last_sent_at INTEGER NOT NULL, expires_at INTEGER NOT NULL, consumed_at INTEGER, created_at INTEGER NOT NULL)").run();
      await db.prepare("CREATE INDEX IF NOT EXISTS idx_customer_email_otps_lookup ON customer_email_otps(purpose, email, created_at)").run();
      try { await db.prepare("ALTER TABLE customer_accounts ADD COLUMN email_verified_at INTEGER").run(); } catch (_) {}
  return db;
}

async function ensureCustomerTables(env, attempt) {
  const db = customerDb(env);
  if (!db) return null;
  attempt = attempt || 0;
  if (!customerTablesReady) {
    customerTablesReady = prepareCustomerTables(db).catch(error => { customerTablesReady = null; throw error; });
  }
  try {
    return await customerTablesReady;
  } catch (error) {
    if (attempt >= 2) throw error;
    await new Promise(resolve => setTimeout(resolve, 150 * (attempt + 1)));
    return ensureCustomerTables(env, attempt + 1);
  }
}

function customerJson(data, status, request, cookie) {
  const headers = Object.assign({}, visitCorsHeaders(request));
  if (cookie) headers["set-cookie"] = cookie;
  return new Response(JSON.stringify(data), { status: status || 200, headers });
}

function customerOriginOk(request) {
  const origin = request.headers.get("Origin") || "";
  return !origin || origin === new URL(request.url).origin;
}

function bytesToBase64(bytes) {
  let binary = "";
  bytes.forEach(byte => { binary += String.fromCharCode(byte); });
  return btoa(binary);
}

function base64ToBytes(value) {
  const binary = atob(String(value || ""));
  return Uint8Array.from(binary, char => char.charCodeAt(0));
}

function randomToken(bytes) {
  const value = new Uint8Array(bytes || 32);
  crypto.getRandomValues(value);
  return bytesToBase64(value).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}

async function customerPasswordHash(password, saltBytes, iterations) {
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(String(password)), "PBKDF2", false, ["deriveBits"]);
  const bits = await crypto.subtle.deriveBits(
    { name: "PBKDF2", hash: "SHA-256", salt: saltBytes, iterations },
    key,
    256
  );
  return new Uint8Array(bits);
}

async function makeCustomerPassword(password) {
  const salt = new Uint8Array(16);
  crypto.getRandomValues(salt);
  const hash = await customerPasswordHash(password, salt, CUSTOMER_PBKDF2_ITERATIONS);
  return "pbkdf2-sha256$" + CUSTOMER_PBKDF2_ITERATIONS + "$" + bytesToBase64(salt) + "$" + bytesToBase64(hash);
}

async function verifyCustomerPassword(password, stored) {
  try {
    const parts = String(stored || "").split("$");
    if (parts.length !== 4 || parts[0] !== "pbkdf2-sha256") return false;
    const iterations = Math.max(10000, Math.min(CUSTOMER_PBKDF2_ITERATIONS, Number(parts[1]) || 0));
    const expected = base64ToBytes(parts[3]);
    const variants = [String(password)];
    const latin = latinDigits(password);
    if (latin !== variants[0]) variants.push(latin);
    for (const variant of variants) {
      const actual = await customerPasswordHash(variant, base64ToBytes(parts[2]), iterations);
      if (actual.length !== expected.length) continue;
      let diff = 0;
      for (let i = 0; i < actual.length; i++) diff |= actual[i] ^ expected[i];
      if (diff === 0) return true;
    }
    return false;
  } catch (_) {
    return false;
  }
}

/* Customers type passwords on Arabic phone keyboards, so the same password
   may arrive with Arabic-Indic digits or a stray space from autofill at
   signup and Latin digits at login (or the reverse). New passwords are
   stored in one canonical form, and login accepts every equivalent form so
   accounts created before this fix can still sign in. */
function latinDigitString(value) {
  return String(value || "")
    .replace(/[٠-٩]/g, c => String("٠١٢٣٤٥٦٧٨٩".indexOf(c)))
    .replace(/[۰-۹]/g, c => String("۰۱۲۳۴۵۶۷۸۹".indexOf(c)));
}
function canonicalCustomerPassword(password) {
  return latinDigitString(String(password || "").trim());
}
function customerPasswordVariants(password) {
  const raw = String(password || "");
  return [...new Set([raw, raw.trim(), latinDigitString(raw), canonicalCustomerPassword(raw)])]
    .filter(variant => variant.length >= 8 && variant.length <= 128);
}
async function verifyCustomerPasswordAny(password, stored) {
  for (const variant of customerPasswordVariants(password)) {
    if (await verifyCustomerPassword(variant, stored)) return true;
  }
  return false;
}

function publicCustomer(row) {
  if (!row) return null;
  return {
    id: String(row.id),
    name: String(row.name || ""),
    phone: String(row.phone || ""),
    email: /@social\.aldawly\.local$/i.test(String(row.email || "")) ? "" : String(row.email || ""),
    status: String(row.status || "active"),
    emailVerified: !!row.email_verified_at,
    createdAt: Number(row.created_at) || 0,
    lastLoginAt: Number(row.last_login_at) || 0
  };
}

function customerCookie(token, remember) {
  const maxAge = remember ? "; Max-Age=" + Math.floor(CUSTOMER_SESSION_MS / 1000) : "";
  return CUSTOMER_COOKIE + "=" + encodeURIComponent(token) + "; Path=/; HttpOnly; Secure; SameSite=Lax" + maxAge;
}

function clearCustomerCookie() {
  return CUSTOMER_COOKIE + "=; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=0";
}

function customerSessionToken(request) {
  const cookie = String(request.headers.get("Cookie") || "");
  const match = cookie.match(new RegExp("(?:^|;\\s*)" + CUSTOMER_COOKIE + "=([^;]+)"));
  try { return match ? decodeURIComponent(match[1]) : ""; } catch (_) { return ""; }
}

async function createCustomerSession(db, customerId, remember) {
  const token = randomToken(32);
  const now = Date.now();
  const expires = now + (remember ? CUSTOMER_SESSION_MS : CUSTOMER_SHORT_SESSION_MS);
  await db.prepare("INSERT INTO customer_sessions (token_hash, customer_id, expires_at, created_at, last_seen_at) VALUES (?, ?, ?, ?, ?)")
    .bind(await sha256Hex(token), customerId, expires, now, now).run();
  return token;
}

async function customerFromRequest(request, env) {
  const token = customerSessionToken(request);
  if (!token) return null;
  const db = await ensureCustomerTables(env).catch(() => null);
  if (!db) return null;
  const tokenHash = await sha256Hex(token);
  const row = await db.prepare(
    "SELECT c.* FROM customer_sessions s JOIN customer_accounts c ON c.id = s.customer_id " +
    "WHERE s.token_hash = ? AND s.expires_at > ? AND c.status = 'active'"
  ).bind(tokenHash, Date.now()).first().catch(() => null);
  if (!row) return null;
  db.prepare("UPDATE customer_sessions SET last_seen_at = ? WHERE token_hash = ?")
    .bind(Date.now(), tokenHash).run().catch(() => {});
  return row;
}

async function customerAttemptKey(request, identifier) {
  const ip = request.headers.get("CF-Connecting-IP") || request.headers.get("X-Forwarded-For") || "unknown";
  return sha256Hex(String(ip).split(",")[0].trim() + "|" + String(identifier || "").toLowerCase());
}

async function customerLoginLocked(db, key) {
  const row = await db.prepare("SELECT locked_until FROM customer_auth_attempts WHERE attempt_key = ?").bind(key).first().catch(() => null);
  return !!(row && Number(row.locked_until) > Date.now());
}

async function recordCustomerLoginFailure(db, key) {
  const now = Date.now();
  const row = await db.prepare("SELECT failures, window_started_at FROM customer_auth_attempts WHERE attempt_key = ?").bind(key).first().catch(() => null);
  const fresh = !row || now - Number(row.window_started_at || 0) > 15 * 60 * 1000;
  const failures = fresh ? 1 : Number(row.failures || 0) + 1;
  const lockedUntil = failures >= 8 ? now + 15 * 60 * 1000 : 0;
  await db.prepare(
    "INSERT INTO customer_auth_attempts (attempt_key, failures, window_started_at, locked_until) VALUES (?, ?, ?, ?) " +
    "ON CONFLICT(attempt_key) DO UPDATE SET failures = excluded.failures, window_started_at = excluded.window_started_at, locked_until = excluded.locked_until"
  ).bind(key, failures, fresh ? now : Number(row.window_started_at), lockedUntil).run().catch(() => {});
}

async function handleCustomerAuth(request, env, action) {
  if (!customerOriginOk(request)) return customerJson({ error: "Forbidden" }, 403, request);
  const db = await ensureCustomerTables(env).catch(error => {
    console.error("Customer tables unavailable:", safeErrorMessage(error));
    return null;
  });
  if (!db) return customerJson({ error: "قاعدة بيانات العملاء مش متاحة دلوقتي." }, 503, request);

  if (action === "me") {
    if (request.method !== "GET") return customerJson({ error: "Method not allowed" }, 405, request);
    const customer = await customerFromRequest(request, env);
    return customerJson({ customer: publicCustomer(customer) }, 200, request);
  }

  if (request.method !== "POST") return customerJson({ error: "Method not allowed" }, 405, request);
  let body;
  try { body = await request.json(); } catch { return customerJson({ error: "بيانات غير صحيحة." }, 400, request); }

  if (action === "logout") {
    const token = customerSessionToken(request);
    if (token) {
      await db.prepare("DELETE FROM customer_sessions WHERE token_hash = ?")
        .bind(await sha256Hex(token)).run().catch(() => {});
    }
    return customerJson({ ok: true, customer: null }, 200, request, clearCustomerCookie());
  }

  const password = String(body && body.password || "");
  if (password.length < 8 || password.length > 128) {
    return customerJson({ error: "كلمة السر لازم تكون 8 حروف أو أرقام على الأقل." }, 400, request);
  }
  const remember = !!(body && body.remember);

  if (action === "signup") {
    const name = String(body && body.name || "").trim().slice(0, 80);
    const phone = normaliseEgyptMobile(body && body.phone);
    const email = latinDigits(body && body.email).trim().toLowerCase().replace(/\s+/g, "").slice(0, 160);
    if (name.length < 2) return customerJson({ error: "اكتب اسمك." }, 400, request);
    if (!phone) return customerJson({ error: "اكتب رقم موبايل مصري صحيح." }, 400, request);
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return customerJson({ error: "اكتب بريد إلكتروني صحيح." }, 400, request);
    const existing = await db.prepare("SELECT email, phone FROM customer_accounts WHERE email = ? OR phone = ?")
      .bind(email, phone).first().catch(() => null);
    if (existing) {
      return customerJson({
        error: String(existing.email) === email
          ? "البريد ده له حساب بالفعل، سجّل دخولك."
          : "رقم الموبايل ده له حساب بالفعل، سجّل دخولك."
      }, 409, request);
    }
    const id = "cus_" + randomToken(18);
    const now = Date.now();
    try {
      await db.prepare(
        "INSERT INTO customer_accounts (id, name, phone, email, password_hash, status, created_at, updated_at, last_login_at) " +
        "VALUES (?, ?, ?, ?, ?, 'active', ?, ?, ?)"
      ).bind(id, name, phone, email, await makeCustomerPassword(canonicalCustomerPassword(password)), now, now, now).run();
    } catch (error) {
      if (/unique|constraint/i.test(String(error && error.message || ""))) {
        return customerJson({ error: "البريد أو رقم الموبايل له حساب بالفعل، سجّل دخولك." }, 409, request);
      }
      console.error("Customer signup failed:", safeErrorMessage(error));
      return customerJson({ error: "تعذر إنشاء الحساب دلوقتي، جرّب تاني." }, 503, request);
    }
    const row = await db.prepare("SELECT * FROM customer_accounts WHERE id = ?").bind(id).first();
    const token = await createCustomerSession(db, id, remember);
    return customerJson({ ok: true, customer: publicCustomer(row) }, 201, request, customerCookie(token, remember));
  }

  if (action === "login") {
    const identifierRaw = latinDigits(body && (body.identifier || body.email || body.phone)).trim().toLowerCase().replace(/\s+/g, "");
    const phone = normaliseEgyptMobile(identifierRaw);
    const identifier = phone || identifierRaw;
    if (!identifier || (!phone && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(identifier))) {
      return customerJson({ error: "اكتب رقم الموبايل أو البريد الإلكتروني." }, 400, request);
    }
    const attemptKey = await customerAttemptKey(request, identifier);
    if (await customerLoginLocked(db, attemptKey)) {
      return customerJson({ error: "محاولات كتير، استنى 15 دقيقة وجرّب تاني." }, 429, request);
    }
    const row = phone
      ? await db.prepare("SELECT * FROM customer_accounts WHERE phone = ?").bind(phone).first().catch(() => null)
      : await db.prepare("SELECT * FROM customer_accounts WHERE email = ?").bind(identifier).first().catch(() => null);
    const ok = row
      ? await verifyCustomerPasswordAny(password, row.password_hash)
      : await verifyCustomerPassword(password, "pbkdf2-sha256$" + CUSTOMER_PBKDF2_ITERATIONS + "$AAAAAAAAAAAAAAAAAAAAAA==$AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA=");
    if (!row || !ok) {
      await recordCustomerLoginFailure(db, attemptKey);
      return customerJson({ error: "رقم الموبايل أو البريد أو كلمة السر مش صح." }, 401, request);
    }
    if (String(row.status || "active") !== "active") {
      return customerJson({ error: "الحساب ده موقوف، كلّمنا على واتساب." }, 403, request);
    }
    await db.prepare("DELETE FROM customer_auth_attempts WHERE attempt_key = ?").bind(attemptKey).run().catch(() => {});
    await db.prepare("UPDATE customer_accounts SET last_login_at = ?, updated_at = ? WHERE id = ?")
      .bind(Date.now(), Date.now(), row.id).run().catch(() => {});
    const token = await createCustomerSession(db, row.id, remember);
    return customerJson({ ok: true, customer: publicCustomer(Object.assign({}, row, { last_login_at: Date.now() })) }, 200, request, customerCookie(token, remember));
  }

  return customerJson({ error: "Not found" }, 404, request);
}


/* ---------------- الدخول بالفيسبوك والجيميل ----------------
   الزرين بيشتغلوا أول ما مفاتيح التطبيق تتحط في إعدادات الموقع:
   FACEBOOK_APP_ID / FACEBOOK_APP_SECRET و GOOGLE_CLIENT_ID / GOOGLE_CLIENT_SECRET.
   رقم التليفون إلزامي: حساب جديد من فيسبوك أو جيميل ما بيكملش ولا بيدخل
   الموقع غير لما العميل يكتب رقم موبايل مصري صحيح، والرقم بيتحفظ مع حسابه
   وبيبان في اللوحة زي أي عميل. اللي له حساب قديم بنفس البريد بيتربط ويدخل
   على طول لأن رقمه متسجل أصلًا. */
const SOCIAL_PENDING_COOKIE = "dawly_social_pending";
function socialConfig(env, provider) {
  if (provider === "facebook") {
    return { id: String(env && env.FACEBOOK_APP_ID || "").trim(), secret: String(env && env.FACEBOOK_APP_SECRET || "").trim() };
  }
  return { id: String(env && env.GOOGLE_CLIENT_ID || "").trim(), secret: String(env && env.GOOGLE_CLIENT_SECRET || "").trim() };
}
function socialNextPath(value) {
  const next = String(value || "home.html");
  return /^[a-z0-9._/-]+(?:\?[a-z0-9._~!$&'()*+,;=:@%/-]*)?(?:#\/[a-z0-9._~!$&'()*+,;=:@%/-]*)?$/i.test(next) &&
    !next.startsWith("//") && !next.startsWith("/panel") && !next.startsWith("panel/")
    ? next : "home.html";
}
function socialRedirect(request, path, cookie) {
  const headers = { location: new URL(path, new URL(request.url).origin).toString(), "cache-control": "no-store" };
  if (cookie) headers["set-cookie"] = cookie;
  return new Response(null, { status: 302, headers });
}
function socialPendingCookie(token) {
  return SOCIAL_PENDING_COOKIE + "=" + encodeURIComponent(token) + "; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=900";
}
function clearSocialPendingCookie() {
  return SOCIAL_PENDING_COOKIE + "=; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=0";
}
function socialPendingToken(request) {
  const cookie = String(request.headers.get("Cookie") || "");
  const match = cookie.match(new RegExp("(?:^|;\\s*)" + SOCIAL_PENDING_COOKIE + "=([^;]+)"));
  try { return match ? decodeURIComponent(match[1]) : ""; } catch (_) { return ""; }
}
async function saveSocialPending(db, kind, provider, profile, nextPath) {
  const token = randomToken(32);
  const now = Date.now();
  await db.prepare("DELETE FROM customer_social_pending WHERE expires_at < ?").bind(now).run().catch(() => {});
  await db.prepare(
    "INSERT INTO customer_social_pending (token_hash, kind, provider, provider_id, name, email, next_path, expires_at, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)"
  ).bind(await sha256Hex(token), kind, provider, String(profile && profile.id || ""),
    String(profile && profile.name || "").slice(0, 80), String(profile && profile.email || "").slice(0, 160),
    socialNextPath(nextPath), now + 15 * 60 * 1000, now).run();
  return token;
}
async function readSocialPending(db, token, kind) {
  if (!token) return null;
  return db.prepare("SELECT * FROM customer_social_pending WHERE token_hash = ? AND kind = ? AND expires_at > ?")
    .bind(await sha256Hex(token), kind, Date.now()).first().catch(() => null);
}
async function socialProfile(provider, code, redirectUri, config) {
  if (provider === "facebook") {
    const tokenUrl = new URL("https://graph.facebook.com/v21.0/oauth/access_token");
    tokenUrl.searchParams.set("client_id", config.id);
    tokenUrl.searchParams.set("client_secret", config.secret);
    tokenUrl.searchParams.set("redirect_uri", redirectUri);
    tokenUrl.searchParams.set("code", code);
    const tokenRes = await fetch(tokenUrl.toString());
    const tokenData = await tokenRes.json().catch(() => ({}));
    if (!tokenRes.ok || !tokenData.access_token) throw new Error("facebook token");
    const meUrl = new URL("https://graph.facebook.com/v21.0/me");
    meUrl.searchParams.set("fields", "id,name,email");
    meUrl.searchParams.set("access_token", tokenData.access_token);
    const meRes = await fetch(meUrl.toString());
    const me = await meRes.json().catch(() => ({}));
    if (!meRes.ok || !me.id) throw new Error("facebook profile");
    return { id: String(me.id), name: String(me.name || ""), email: String(me.email || "").trim().toLowerCase() };
  }
  const tokenRes = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      code, client_id: config.id, client_secret: config.secret,
      redirect_uri: redirectUri, grant_type: "authorization_code"
    }).toString()
  });
  const tokenData = await tokenRes.json().catch(() => ({}));
  if (!tokenRes.ok || !tokenData.access_token) throw new Error("google token");
  const meRes = await fetch("https://openidconnect.googleapis.com/v1/userinfo", {
    headers: { authorization: "Bearer " + tokenData.access_token }
  });
  const me = await meRes.json().catch(() => ({}));
  if (!meRes.ok || !me.sub) throw new Error("google profile");
  return {
    id: String(me.sub), name: String(me.name || ""),
    email: me.email_verified === false ? "" : String(me.email || "").trim().toLowerCase()
  };
}

async function handleCustomerSocial(request, env, provider, step) {
  const url = new URL(request.url);
  const config = socialConfig(env, provider);
  const db = await ensureCustomerTables(env).catch(() => null);
  if (!db) return socialRedirect(request, "/?social=error");

  if (step === "start") {
    if (request.method !== "GET") return customerJson({ error: "Method not allowed" }, 405, request);
    if (!config.id || !config.secret) return socialRedirect(request, "/?social=setup&provider=" + provider);
    const nextPath = socialNextPath(url.searchParams.get("next"));
    const state = await saveSocialPending(db, "state", provider, null, nextPath);
    const redirectUri = url.origin + "/api/customer-auth/" + provider + "/callback";
    let target;
    if (provider === "facebook") {
      target = new URL("https://www.facebook.com/v21.0/dialog/oauth");
      target.searchParams.set("client_id", config.id);
      target.searchParams.set("redirect_uri", redirectUri);
      target.searchParams.set("state", state);
      target.searchParams.set("scope", "public_profile,email");
      target.searchParams.set("response_type", "code");
    } else {
      target = new URL("https://accounts.google.com/o/oauth2/v2/auth");
      target.searchParams.set("client_id", config.id);
      target.searchParams.set("redirect_uri", redirectUri);
      target.searchParams.set("state", state);
      target.searchParams.set("scope", "openid email profile");
      target.searchParams.set("response_type", "code");
      target.searchParams.set("prompt", "select_account");
    }
    return socialRedirect(request, target.toString());
  }

  if (step === "callback") {
    if (request.method !== "GET") return customerJson({ error: "Method not allowed" }, 405, request);
    const code = String(url.searchParams.get("code") || "");
    const stateRow = await readSocialPending(db, String(url.searchParams.get("state") || ""), "state");
    if (!code || !stateRow || stateRow.provider !== provider || !config.id || !config.secret) {
      return socialRedirect(request, "/?social=error");
    }
    await db.prepare("DELETE FROM customer_social_pending WHERE token_hash = ?").bind(stateRow.token_hash).run().catch(() => {});
    let profile;
    try {
      profile = await socialProfile(provider, code, url.origin + "/api/customer-auth/" + provider + "/callback", config);
    } catch (error) {
      console.error("Social login failed:", provider, safeErrorMessage(error));
      return socialRedirect(request, "/?social=error");
    }
    const nextPath = socialNextPath(stateRow.next_path);
    let row = await db.prepare(
      "SELECT c.* FROM customer_social_identities i JOIN customer_accounts c ON c.id = i.customer_id WHERE i.provider = ? AND i.provider_id = ?"
    ).bind(provider, profile.id).first().catch(() => null);
    if (!row && profile.email) {
      row = await db.prepare("SELECT * FROM customer_accounts WHERE email = ?").bind(profile.email).first().catch(() => null);
      if (row) {
        await db.prepare(
          "INSERT OR IGNORE INTO customer_social_identities (provider, provider_id, customer_id, email, created_at) VALUES (?, ?, ?, ?, ?)"
        ).bind(provider, profile.id, row.id, profile.email, Date.now()).run().catch(() => {});
      }
    }
    if (row) {
      if (String(row.status || "active") !== "active") return socialRedirect(request, "/?social=disabled");
      /* رقم التليفون إلزامي حتى للي داخل بفيسبوك أو جيميل: لو الحساب المرتبط
         مالوش رقم، بيكمل خطوة الرقم الأول قبل ما يدخل. */
      if (!normaliseEgyptMobile(row.phone)) {
        const token = await saveSocialPending(db, "phone", provider,
          { id: profile.id, name: row.name, email: profile.email || row.email }, nextPath);
        return socialRedirect(request, "/?social=phone&next=" + encodeURIComponent(nextPath), socialPendingCookie(token));
      }
      await db.prepare("UPDATE customer_accounts SET last_login_at = ?, updated_at = ? WHERE id = ?")
        .bind(Date.now(), Date.now(), row.id).run().catch(() => {});
      const token = await createCustomerSession(db, row.id, true);
      return socialRedirect(request, "/" + nextPath.replace(/^\//, ""), customerCookie(token, true));
    }
    /* حساب جديد: ما بيتنشأش ولا بيدخل غير بعد رقم التليفون الإلزامي. */
    const token = await saveSocialPending(db, "phone", provider, profile, nextPath);
    return socialRedirect(request, "/?social=phone&next=" + encodeURIComponent(nextPath), socialPendingCookie(token));
  }

  return customerJson({ error: "Not found" }, 404, request);
}


/* ---------------- كود تأكيد البريد واسترجاع الحساب ----------------
   الكود 6 أرقام، بيتحفظ مشفر (hash + salt) بس، صالح 10 دقايق،
   5 محاولات، إعادة إرسال بعد 60 ثانية وبحد أقصى 5 مرات في الساعة.
   الإرسال بيشتغل أول ما مفاتيح خدمة البريد تتحط في إعدادات الموقع:
   MAILJET_API_KEY + MAILJET_SECRET_KEY + EMAIL_FROM (Mailjet مجاني
   6000 رسالة/شهر و200/يوم، تأكيد المرسل برابط على البريد من غير دومين)
   أو BREVO_API_KEY + EMAIL_FROM (Brevo مجاني 300 رسالة/يوم) أو
   RESEND_API_KEY + EMAIL_FROM. Mailjet الأول لو مفاتيحه موجودة،
   وBrevo يفضل احتياطي.
   طول ما الخدمة مش مفعلة، الدخول الحالي شغال زي ما هو ومحدش بيتقفل
   بره، واسترجاع الحساب بيفضل على واتساب. */
const EMAIL_OTP_TTL_MS = 10 * 60 * 1000;
const EMAIL_OTP_RESEND_MS = 60 * 1000;
const EMAIL_OTP_MAX_SENDS = 5;
const EMAIL_OTP_MAX_ATTEMPTS = 5;

function emailSenderConfig(env) {
  const fromRaw = String(env && (env.EMAIL_FROM || env.BREVO_FROM_EMAIL) || "").trim();
  const match = fromRaw.match(/^(.*?)\s*<([^<>]+)>$/);
  const fromEmail = (match ? match[2] : fromRaw).trim().toLowerCase();
  const fromName = (match && match[1].trim()) || "الدولي";
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(fromEmail)) return null;
  const mailjetKey = String(env && env.MAILJET_API_KEY || "").trim();
  const mailjetSecret = String(env && env.MAILJET_SECRET_KEY || "").trim();
  if (mailjetKey && mailjetSecret) {
    return { provider: "mailjet", key: mailjetKey, secret: mailjetSecret, fromEmail, fromName };
  }
  const brevo = String(env && env.BREVO_API_KEY || "").trim();
  if (brevo) return { provider: "brevo", key: brevo, fromEmail, fromName };
  const resend = String(env && env.RESEND_API_KEY || "").trim();
  if (resend) return { provider: "resend", key: resend, fromEmail, fromName };
  return null;
}
function emailOtpConfigured(env) { return !!emailSenderConfig(env); }
function maskEmail(email) {
  const parts = String(email || "").split("@");
  if (parts.length !== 2) return "";
  const name = parts[0];
  return (name.length <= 2 ? name[0] + "***" : name.slice(0, 2) + "***") + "@" + parts[1];
}
async function sendEmailOtp(env, email, code, purpose) {
  const cfg = emailSenderConfig(env);
  if (!cfg) return false;
  const subject = purpose === "recovery" ? "كود استرجاع حسابك في الدولي" : "كود تأكيد حسابك في الدولي";
  const line = purpose === "recovery"
    ? "استخدم الكود ده عشان تعمل كلمة سر جديدة لحسابك في الدولي:"
    : "استخدم الكود ده عشان تأكد بريدك وتكمل تسجيلك في الدولي:";
  const text = line + "\n\n" + code + "\n\nالكود صالح 10 دقايق. لو ما طلبتش الكود، تجاهل الرسالة.";
  const html = '<div dir="rtl" style="font-family:Tahoma,Arial,sans-serif;text-align:right;color:#1c2b36">' +
    "<p>" + line + '</p><p style="font-size:32px;font-weight:bold;letter-spacing:6px">' + code + "</p>" +
    "<p>الكود صالح 10 دقايق. لو ما طلبتش الكود، تجاهل الرسالة.</p><p>الدولي للعدد الأصلية والمستوردة</p></div>";
  try {
    let res;
    if (cfg.provider === "mailjet") {
      res = await fetch("https://api.mailjet.com/v3.1/send", {
        method: "POST",
        headers: {
          authorization: "Basic " + btoa(cfg.key + ":" + cfg.secret),
          "content-type": "application/json", accept: "application/json"
        },
        body: JSON.stringify({
          Messages: [{
            From: { Email: cfg.fromEmail, Name: cfg.fromName },
            To: [{ Email: email }],
            Subject: subject, TextPart: text, HTMLPart: html
          }]
        })
      });
      /* Mailjet ممكن يرد 200 وحالة الرسالة error، فنتأكد من الحالة. */
      if (res.ok) {
        const data = await res.clone().json().catch(() => null);
        const status = data && data.Messages && data.Messages[0] && data.Messages[0].Status;
        if (status && status !== "success") {
          console.error("Email OTP send failed: mailjet", status);
          return false;
        }
      }
    } else if (cfg.provider === "brevo") {
      res = await fetch("https://api.brevo.com/v3/smtp/email", {
        method: "POST",
        headers: { "api-key": cfg.key, "content-type": "application/json", accept: "application/json" },
        body: JSON.stringify({
          sender: { name: cfg.fromName, email: cfg.fromEmail },
          to: [{ email }],
          subject, textContent: text, htmlContent: html
        })
      });
    } else {
      res = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: { authorization: "Bearer " + cfg.key, "content-type": "application/json" },
        body: JSON.stringify({
          from: cfg.fromName + " <" + cfg.fromEmail + ">",
          to: [email], subject, text, html
        })
      });
    }
    if (!res.ok) console.error("Email OTP send failed:", cfg.provider, res.status);
    return res.ok;
  } catch (error) {
    console.error("Email OTP send failed:", safeErrorMessage(error));
    return false;
  }
}
async function issueEmailOtp(db, env, purpose, email, phone, customerId, pendingTokenHash) {
  const now = Date.now();
  const recent = await db.prepare(
    "SELECT * FROM customer_email_otps WHERE purpose = ? AND email = ? AND consumed_at IS NULL ORDER BY created_at DESC LIMIT 1"
  ).bind(purpose, email).first().catch(() => null);
  if (recent && now - Number(recent.last_sent_at || 0) < EMAIL_OTP_RESEND_MS) {
    return { ok: false, cooldown: Math.ceil((EMAIL_OTP_RESEND_MS - (now - Number(recent.last_sent_at))) / 1000) };
  }
  const hourAgo = now - 60 * 60 * 1000;
  const sent = await db.prepare(
    "SELECT COALESCE(SUM(sends),0) AS total FROM customer_email_otps WHERE purpose = ? AND email = ? AND created_at > ?"
  ).bind(purpose, email, hourAgo).first().catch(() => null);
  if (sent && Number(sent.total || 0) >= EMAIL_OTP_MAX_SENDS) return { ok: false, limited: true };
  const code = String(Math.floor(100000 + Math.random() * 900000));
  const salt = randomToken(16);
  const codeHash = await sha256Hex(salt + "|" + purpose + "|" + email + "|" + code);
  const id = "otp_" + randomToken(18);
  await db.prepare("DELETE FROM customer_email_otps WHERE expires_at < ?").bind(now).run().catch(() => {});
  await db.prepare(
    "INSERT INTO customer_email_otps (id, purpose, email, phone, customer_id, pending_token_hash, code_hash, salt, attempts, sends, last_sent_at, expires_at, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 0, 1, ?, ?, ?)"
  ).bind(id, purpose, email, phone || null, customerId || null, pendingTokenHash || null,
    codeHash, salt, now, now + EMAIL_OTP_TTL_MS, now).run();
  const delivered = await sendEmailOtp(env, email, code, purpose);
  if (!delivered) {
    await db.prepare("DELETE FROM customer_email_otps WHERE id = ?").bind(id).run().catch(() => {});
    return { ok: false, sendFailed: true };
  }
  return { ok: true, id };
}
async function verifyEmailOtp(db, purpose, email, code, pendingTokenHash) {
  const clean = latinDigits(code).replace(/\D/g, "");
  if (!/^\d{6}$/.test(clean)) return null;
  const now = Date.now();
  let row = await db.prepare(
    "SELECT * FROM customer_email_otps WHERE purpose = ? AND email = ? AND consumed_at IS NULL AND expires_at > ? ORDER BY created_at DESC LIMIT 1"
  ).bind(purpose, email, now).first().catch(() => null);
  if (!row) return null;
  if (pendingTokenHash && String(row.pending_token_hash || "") !== pendingTokenHash) return null;
  if (Number(row.attempts || 0) >= EMAIL_OTP_MAX_ATTEMPTS) return null;
  const hash = await sha256Hex(String(row.salt) + "|" + purpose + "|" + email + "|" + clean);
  let diff = hash.length ^ String(row.code_hash).length;
  for (let i = 0; i < Math.min(hash.length, String(row.code_hash).length); i++) {
    diff |= hash.charCodeAt(i) ^ String(row.code_hash).charCodeAt(i);
  }
  if (diff !== 0) {
    await db.prepare("UPDATE customer_email_otps SET attempts = attempts + 1 WHERE id = ?").bind(row.id).run().catch(() => {});
    return null;
  }
  await db.prepare("UPDATE customer_email_otps SET consumed_at = ? WHERE id = ?").bind(now, row.id).run().catch(() => {});
  return row;
}

/* POST /api/customer-auth/recovery/request — يبعت كود استرجاع لبريد الحساب.
   الرد واحد سواء الحساب موجود أو لا، عشان محدش يعرف مين مسجل. */
async function handleCustomerRecoveryRequest(request, env) {
  if (!customerOriginOk(request)) return customerJson({ error: "Forbidden" }, 403, request);
  if (request.method !== "POST") return customerJson({ error: "Method not allowed" }, 405, request);
  if (!emailOtpConfigured(env)) {
    return customerJson({ ok: true, configured: false, whatsapp: true }, 200, request);
  }
  const db = await ensureCustomerTables(env).catch(() => null);
  if (!db) return customerJson({ error: "قاعدة بيانات العملاء مش متاحة دلوقتي." }, 503, request);
  let body;
  try { body = await request.json(); } catch { return customerJson({ error: "بيانات غير صحيحة." }, 400, request); }
  const identifierRaw = latinDigits(body && body.identifier).trim().toLowerCase().replace(/\s+/g, "");
  const phone = normaliseEgyptMobile(identifierRaw);
  if (!phone && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(identifierRaw)) {
    return customerJson({ error: "اكتب رقم الموبايل أو البريد المسجّل." }, 400, request);
  }
  const row = phone
    ? await db.prepare("SELECT * FROM customer_accounts WHERE phone = ?").bind(phone).first().catch(() => null)
    : await db.prepare("SELECT * FROM customer_accounts WHERE email = ?").bind(identifierRaw).first().catch(() => null);
  const email = row && /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(String(row.email || "")) &&
    !/@social\.aldawly\.local$/i.test(String(row.email)) ? String(row.email).toLowerCase() : "";
  if (row && email && String(row.status || "active") === "active") {
    const issued = await issueEmailOtp(db, env, "recovery", email, row.phone, row.id, null);
    if (issued.cooldown) {
      return customerJson({ error: "استنى " + issued.cooldown + " ثانية قبل ما تطلب كود جديد.", cooldown: issued.cooldown }, 429, request);
    }
    if (issued.limited) return customerJson({ error: "طلبت أكواد كتير، جرّب بعد ساعة أو كلّمنا واتساب." }, 429, request);
    if (issued.sendFailed) return customerJson({ error: "تعذر إرسال الكود دلوقتي، جرّب تاني أو كلّمنا واتساب.", whatsapp: true }, 503, request);
  }
  return customerJson({
    ok: true, configured: true, otpRequired: true,
    message: "لو الحساب موجود، الكود وصل لبريده المسجّل. اكتبه هنا واعمل كلمة سر جديدة."
  }, 200, request);
}

/* POST /api/customer-auth/recovery/reset — كود صحيح + كلمة سر جديدة. */
async function handleCustomerRecoveryReset(request, env) {
  if (!customerOriginOk(request)) return customerJson({ error: "Forbidden" }, 403, request);
  if (request.method !== "POST") return customerJson({ error: "Method not allowed" }, 405, request);
  if (!emailOtpConfigured(env)) return customerJson({ error: "استرجاع الحساب بالكود لسه بيجهز، كلّمنا واتساب.", whatsapp: true }, 503, request);
  const db = await ensureCustomerTables(env).catch(() => null);
  if (!db) return customerJson({ error: "قاعدة بيانات العملاء مش متاحة دلوقتي." }, 503, request);
  let body;
  try { body = await request.json(); } catch { return customerJson({ error: "بيانات غير صحيحة." }, 400, request); }
  const password = String(body && body.password || "");
  if (password.length < 8 || password.length > 128) {
    return customerJson({ error: "كلمة السر الجديدة لازم تكون 8 حروف أو أرقام على الأقل." }, 400, request);
  }
  const identifierRaw = latinDigits(body && body.identifier).trim().toLowerCase().replace(/\s+/g, "");
  const phone = normaliseEgyptMobile(identifierRaw);
  const row = phone
    ? await db.prepare("SELECT * FROM customer_accounts WHERE phone = ?").bind(phone).first().catch(() => null)
    : await db.prepare("SELECT * FROM customer_accounts WHERE email = ?").bind(identifierRaw).first().catch(() => null);
  const email = row && !/@social\.aldawly\.local$/i.test(String(row.email || ""))
    ? String(row.email || "").toLowerCase() : "";
  const verified = email ? await verifyEmailOtp(db, "recovery", email, body && body.code, null) : null;
  if (!row || !verified || String(verified.customer_id || "") !== String(row.id)) {
    return customerJson({ error: "الكود مش صح أو خلصت صلاحيته، اطلب كود جديد." }, 401, request);
  }
  if (String(row.status || "active") !== "active") {
    return customerJson({ error: "الحساب ده موقوف، كلّمنا على واتساب." }, 403, request);
  }
  const now = Date.now();
  await db.prepare("UPDATE customer_accounts SET password_hash = ?, email_verified_at = ?, updated_at = ?, last_login_at = ? WHERE id = ?")
    .bind(await makeCustomerPassword(canonicalCustomerPassword(password)), now, now, now, row.id).run();
  await db.prepare("DELETE FROM customer_sessions WHERE customer_id = ?").bind(row.id).run().catch(() => {});
  const token = await createCustomerSession(db, row.id, true);
  const fresh = await db.prepare("SELECT * FROM customer_accounts WHERE id = ?").bind(row.id).first();
  return customerJson({ ok: true, customer: publicCustomer(fresh) }, 200, request, customerCookie(token, true));
}

/* POST /api/customer-auth/social/complete — خطوة رقم التليفون الإلزامية بعد
   الدخول بالفيسبوك أو الجيميل. الرقم بيتحفظ مع الحساب وبيبان في اللوحة. */
async function handleCustomerSocialComplete(request, env) {
  if (!customerOriginOk(request)) return customerJson({ error: "Forbidden" }, 403, request);
  if (request.method !== "POST") return customerJson({ error: "Method not allowed" }, 405, request);
  const db = await ensureCustomerTables(env).catch(() => null);
  if (!db) return customerJson({ error: "قاعدة بيانات العملاء مش متاحة دلوقتي." }, 503, request);
  let body;
  try { body = await request.json(); } catch { return customerJson({ error: "بيانات غير صحيحة." }, 400, request); }
  const phone = normaliseEgyptMobile(body && body.phone);
  if (!phone) return customerJson({ error: "اكتب رقم موبايل مصري صحيح، الرقم إلزامي عشان تكمل التسجيل." }, 400, request);
  const pending = await readSocialPending(db, socialPendingToken(request), "phone");
  if (!pending) return customerJson({ error: "الجلسة خلصت، ادخل بالفيسبوك أو الجيميل تاني." }, 401, request);

  /* كود تأكيد البريد: لو خدمة البريد مفعلة، الحساب الجديد ما بيكملش
     غير بكود يوصل لبريد العميل. لو مش مفعلة، التسجيل بيكمل زي دلوقتي
     عشان محدش يتقفل بره. */
  const pendingEmail = /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(String(pending.email || ""))
    ? String(pending.email).toLowerCase()
    : (/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(latinDigits(body && body.email).trim().toLowerCase())
      ? latinDigits(body && body.email).trim().toLowerCase() : "");
  let emailVerifiedAt = null;
  if (emailOtpConfigured(env)) {
    if (!pendingEmail) {
      return customerJson({ error: "اكتب بريدك الإلكتروني عشان نبعتلك كود التأكيد.", emailRequired: true }, 400, request);
    }
    const pendingHash = await sha256Hex(socialPendingToken(request));
    const code = latinDigits(body && body.code).replace(/\D/g, "");
    if (!code) {
      const issued = await issueEmailOtp(db, env, "social", pendingEmail, phone, null, pendingHash);
      if (issued.cooldown) {
        return customerJson({ otpRequired: true, email: maskEmail(pendingEmail), cooldown: issued.cooldown,
          message: "الكود اتبعت لبريدك، استنى " + issued.cooldown + " ثانية لو عاوز كود جديد." }, 200, request);
      }
      if (issued.limited) return customerJson({ error: "طلبت أكواد كتير، جرّب بعد ساعة أو كلّمنا واتساب." }, 429, request);
      if (issued.sendFailed) return customerJson({ error: "تعذر إرسال الكود دلوقتي، جرّب تاني أو كلّمنا واتساب." }, 503, request);
      return customerJson({ otpRequired: true, email: maskEmail(pendingEmail),
        message: "بعتنا كود تأكيد لبريدك " + maskEmail(pendingEmail) + "، اكتبه هنا عشان تكمل التسجيل." }, 200, request);
    }
    const verified = await verifyEmailOtp(db, "social", pendingEmail, code, pendingHash);
    if (!verified) return customerJson({ error: "الكود مش صح أو خلصت صلاحيته، اطلب كود جديد.", otpRequired: true, email: maskEmail(pendingEmail) }, 401, request);
    emailVerifiedAt = Date.now();
  }

  const byPhone = await db.prepare("SELECT * FROM customer_accounts WHERE phone = ?").bind(phone).first().catch(() => null);
  const linked = await db.prepare(
    "SELECT c.* FROM customer_social_identities i JOIN customer_accounts c ON c.id = i.customer_id WHERE i.provider = ? AND i.provider_id = ?"
  ).bind(pending.provider, pending.provider_id).first().catch(() => null);
  let row = linked;
  if (byPhone && (!row || String(byPhone.id) !== String(row.id))) {
    return customerJson({ error: "رقم الموبايل ده له حساب بالفعل، سجّل دخولك برقمك وكلمة السر." }, 409, request);
  }
  const now = Date.now();
  if (row) {
    await db.prepare("UPDATE customer_accounts SET phone = ?, updated_at = ?, last_login_at = ? WHERE id = ?")
      .bind(phone, now, now, row.id).run();
  } else {
    const email = pendingEmail || (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(pending.email || ""))
      ? String(pending.email).toLowerCase() : "") ||
      pending.provider + "_" + String(pending.provider_id).replace(/[^A-Za-z0-9_-]/g, "") + "@social.aldawly.local";
    const byEmail = await db.prepare("SELECT * FROM customer_accounts WHERE email = ?").bind(email).first().catch(() => null);
    if (byEmail) {
      row = byEmail;
      if (normaliseEgyptMobile(row.phone) && String(row.phone) !== phone) {
        return customerJson({ error: "البريد ده له حساب برقم تاني، سجّل دخولك برقمك وكلمة السر." }, 409, request);
      }
      await db.prepare("UPDATE customer_accounts SET phone = ?, email_verified_at = COALESCE(?, email_verified_at), updated_at = ?, last_login_at = ? WHERE id = ?")
        .bind(phone, emailVerifiedAt, now, now, row.id).run();
    } else {
      const id = "cus_" + randomToken(18);
      const name = String(pending.name || "").trim().slice(0, 80) || "عميل الدولي";
      try {
        await db.prepare(
          "INSERT INTO customer_accounts (id, name, phone, email, password_hash, status, created_at, updated_at, last_login_at, email_verified_at) " +
          "VALUES (?, ?, ?, ?, ?, 'active', ?, ?, ?, ?)"
        ).bind(id, name, phone, email, await makeCustomerPassword(randomToken(32)), now, now, now, emailVerifiedAt).run();
      } catch (error) {
        if (/unique|constraint/i.test(String(error && error.message || ""))) {
          return customerJson({ error: "رقم الموبايل أو البريد له حساب بالفعل، سجّل دخولك." }, 409, request);
        }
        console.error("Social signup failed:", safeErrorMessage(error));
        return customerJson({ error: "تعذر إنشاء الحساب دلوقتي، جرّب تاني." }, 503, request);
      }
      row = await db.prepare("SELECT * FROM customer_accounts WHERE id = ?").bind(id).first();
    }
    await db.prepare(
      "INSERT OR IGNORE INTO customer_social_identities (provider, provider_id, customer_id, email, created_at) VALUES (?, ?, ?, ?, ?)"
    ).bind(pending.provider, pending.provider_id, row.id, String(pending.email || ""), now).run().catch(() => {});
  }
  await db.prepare("DELETE FROM customer_social_pending WHERE token_hash = ?").bind(pending.token_hash).run().catch(() => {});
  const fresh = await db.prepare("SELECT * FROM customer_accounts WHERE id = ?").bind(row.id).first();
  const token = await createCustomerSession(db, row.id, true);
  const headers = new Headers(visitCorsHeaders(request));
  headers.append("set-cookie", customerCookie(token, true));
  headers.append("set-cookie", clearSocialPendingCookie());
  return new Response(JSON.stringify({ ok: true, customer: publicCustomer(fresh), next: socialNextPath(pending.next_path) }), {
    status: 200, headers
  });
}

/* GET /api/admin/customers — owner only. Accounts plus how many site orders
   belong to each one, matched by account id first and by mobile second. */
async function handleAdminCustomers(request, env) {
  const auth = await adminEmailFromRequest(request);
  if (auth.error) return visitJson({ error: auth.error }, auth.status || 401, request);
  const db = await ensureCustomerTables(env).catch(() => null);
  if (!db) return visitJson({ error: "قاعدة بيانات العملاء مش متاحة دلوقتي." }, 503, request);

  if (request.method === "POST") {
    if (!customerOriginOk(request)) return visitJson({ error: "Forbidden" }, 403, request);
    let body;
    try { body = await request.json(); } catch { return visitJson({ error: "Invalid JSON" }, 400, request); }
    const id = String(body && body.id || "").trim();
    const action = String(body && body.action || "").trim();
    if (!/^cus_[A-Za-z0-9_-]{10,80}$/.test(id)) return visitJson({ error: "حساب غير صحيح." }, 400, request);
    const row = await db.prepare("SELECT id FROM customer_accounts WHERE id = ?").bind(id).first().catch(() => null);
    if (!row) return visitJson({ error: "الحساب مش موجود." }, 404, request);
    if (action === "disable" || action === "enable") {
      const status = action === "disable" ? "disabled" : "active";
      await db.prepare("UPDATE customer_accounts SET status = ?, updated_at = ? WHERE id = ?")
        .bind(status, Date.now(), id).run();
      if (status === "disabled") {
        await db.prepare("DELETE FROM customer_sessions WHERE customer_id = ?").bind(id).run().catch(() => {});
      }
      return visitJson({ ok: true, id, status }, 200, request);
    }
    if (action === "delete") {
      /* مسح العضو نهائيًا: الحساب وجلساته. طلباته القديمة بتفضل في سجل
         الطلبات زي ما هي (تاريخ بيع)، بس الحساب نفسه ما يقدرش يدخل تاني. */
      await db.prepare("DELETE FROM customer_sessions WHERE customer_id = ?").bind(id).run().catch(() => {});
      await db.prepare("DELETE FROM customer_accounts WHERE id = ?").bind(id).run();
      return visitJson({ ok: true, id, deleted: true }, 200, request);
    }
    if (action === "reset-password") {
      const password = String(body && body.password || "");
      if (password.length < 8 || password.length > 128) {
        return visitJson({ error: "كلمة السر المؤقتة لازم تكون 8 على الأقل." }, 400, request);
      }
      await db.prepare("UPDATE customer_accounts SET password_hash = ?, updated_at = ? WHERE id = ?")
        .bind(await makeCustomerPassword(canonicalCustomerPassword(password)), Date.now(), id).run();
      await db.prepare("DELETE FROM customer_sessions WHERE customer_id = ?").bind(id).run().catch(() => {});
      return visitJson({ ok: true, id }, 200, request);
    }
    return visitJson({ error: "إجراء غير معروف." }, 400, request);
  }

  if (request.method !== "GET") return visitJson({ error: "Method not allowed" }, 405, request);
  try {
    const result = await db.prepare(
      "SELECT id, name, phone, email, status, created_at, updated_at, last_login_at " +
      "FROM customer_accounts ORDER BY created_at DESC LIMIT 500"
    ).all();
    const customers = (result.results || []).map(row => Object.assign(publicCustomer(row), {
      updatedAt: Number(row.updated_at) || 0,
      ordersCount: 0,
      lastOrderAt: 0,
      lastOrderNumber: ""
    }));
    const byId = new Map(customers.map(customer => [customer.id, customer]));
    const byPhone = new Map(customers.map(customer => [customer.phone, customer]));
    try {
      const orders = await db.prepare("SELECT order_number, created_at, payload FROM web_orders ORDER BY created_at DESC LIMIT 1000").all();
      (orders.results || []).forEach(order => {
        let payload = {};
        try { payload = JSON.parse(String(order.payload || "{}")); } catch (_) {}
        const customer = byId.get(String(payload.customerId || "")) ||
          byPhone.get(normaliseEgyptMobile(payload.customerPhone));
        if (!customer) return;
        customer.ordersCount += 1;
        if (!customer.lastOrderAt) {
          customer.lastOrderAt = Number(order.created_at) || 0;
          customer.lastOrderNumber = String(order.order_number || "");
        }
      });
    } catch (_) {}
    return visitJson({ items: customers, total: customers.length }, 200, request);
  } catch (error) {
    console.error("Admin customers read failed:", safeErrorMessage(error));
    return visitJson({ error: "تعذر تحميل العملاء." }, 503, request);
  }
}

/* GET /api/admin/orders — owner only. The D1 copy of the orders, so an order that never
   reached Firestore is still visible in the panel. */
async function handleAdminOrders(request, env) {
  if (request.method !== "GET") return visitJson({ error: "Method not allowed" }, 405, request);
  const auth = await adminEmailFromRequest(request);
  if (auth.error) return visitJson({ error: auth.error }, auth.status || 401, request);
  let tableError = null;
  const db = await ensureOrderTable(env).catch(error => { tableError = safeErrorMessage(error); return null; });
  if (!db) return visitJson({ error: "Storage unavailable.", detail: tableError }, 503, request);
  try {
    const result = await db.prepare("SELECT order_number, created_at, payload FROM web_orders ORDER BY created_at DESC LIMIT 200").all();
    /* The status is read from its own table so it survives however the order was stored. */
    const statuses = new Map();
    try {
      const stored = await ensureOrderStatusTable(env).then(table => table ? table.prepare("SELECT order_number, status FROM order_status").all() : null);
      (stored && stored.results || []).forEach(row => statuses.set(String(row.order_number), String(row.status)));
    } catch (error) {
      console.warn("Order statuses unavailable:", safeErrorMessage(error));
    }
    const items = (result.results || []).map(row => {
      let stored = {};
      try { stored = JSON.parse(String(row.payload || "{}")); } catch (_) {}
      const number = String(row.order_number);
      return Object.assign({}, stored, {
        orderNumber: number,
        createdAt: Number(row.created_at) || 0,
        status: statuses.get(number) || String(stored.status || "new")
      });
    });
    return visitJson({ items }, 200, request);
  } catch (error) {
    console.error("Admin orders read failed:", error && error.message);
    return visitJson({ error: "تعذر تحميل الطلبات المحفوظة." }, 503, request);
  }
}

/* ---- the order status, kept in the site's own log ---------------------------
   The status lives in D1 next to the order, not only in the Firebase mirror: an order that
   exists only in the site log still gets a status he can change from the panel. */
const ORDER_STATUSES = new Set(["new", "confirmed", "shipped", "delivered", "cancelled"]);

async function ensureOrderStatusTable(env) {
  if (!env || !env.VISITS_DB) return null;
  await env.VISITS_DB.prepare("CREATE TABLE IF NOT EXISTS order_status (order_number TEXT PRIMARY KEY, status TEXT NOT NULL, updated_at INTEGER NOT NULL, updated_by TEXT)").run();
  return env.VISITS_DB;
}

/* POST /api/admin/order-status — owner only. Body: {"orderNumber":"DW-12345678","status":"shipped"} */
async function handleAdminOrderStatus(request, env) {
  if (request.method !== "POST") return visitJson({ error: "Method not allowed" }, 405, request);
  const auth = await adminEmailFromRequest(request);
  if (auth.error) return visitJson({ error: auth.error }, auth.status || 401, request);
  let body;
  try { body = await request.json(); } catch { return visitJson({ error: "Invalid JSON" }, 400, request); }
  const orderNumber = String(body && body.orderNumber || "").trim();
  const status = String(body && body.status || "").trim();
  if (!/^DW-[0-9]{8}$/.test(orderNumber)) return visitJson({ error: "Invalid order number" }, 400, request);
  if (!ORDER_STATUSES.has(status)) return visitJson({ error: "Invalid status" }, 400, request);
  try {
    const db = await ensureOrderStatusTable(env);
    if (!db) return visitJson({ error: "Storage unavailable." }, 503, request);
    const exists = await db.prepare("SELECT order_number FROM web_orders WHERE order_number = ?").bind(orderNumber).first();
    if (!exists) return visitJson({ error: "الطلب مش موجود في سجل الموقع." }, 404, request);
    await db.prepare("INSERT INTO order_status (order_number, status, updated_at, updated_by) VALUES (?, ?, ?, ?) ON CONFLICT(order_number) DO UPDATE SET status = excluded.status, updated_at = excluded.updated_at, updated_by = excluded.updated_by")
      .bind(orderNumber, status, Date.now(), String(auth.email || "")).run();
    return visitJson({ ok: true, orderNumber, status }, 200, request);
  } catch (error) {
    console.error("Order status write failed:", safeErrorMessage(error));
    return visitJson({ error: "تعذر حفظ حالة الطلب." }, 503, request);
  }
}

/* POST /api/order-status — customer order tracking from the site assistant.
   Accepts an order number or the mobile the order was placed with, and returns
   only that order's number, status and item names: never name, address or phone. */
const ORDER_STATUS_TEXT = {
  new: "وصلنا طلبك ولسه بنأكده معاك",
  confirmed: "طلبك اتأكد وبيتجهز للشحن",
  shipped: "طلبك اتشحن وفي الطريق ليك",
  delivered: "طلبك اتسلم، بالهنا والشفا",
  cancelled: "الطلب ده ملغي، كلمنا واتساب لو ده مش صح"
};
async function handlePublicOrderStatus(request, env) {
  if (request.method !== "POST") return visitJson({ error: "Method not allowed" }, 405, request);
  const origin = request.headers.get("Origin") || "";
  if (origin && origin !== new URL(request.url).origin) return visitJson({ error: "Forbidden" }, 403, request);
  let body;
  try { body = await request.json(); } catch { return visitJson({ error: "Invalid JSON" }, 400, request); }
  const orderNumber = String(body && body.orderNumber || "").trim().toUpperCase();
  const phone = normaliseEgyptMobile(body && body.phone);
  if (!/^DW-[0-9]{8}$/.test(orderNumber) && !phone) {
    return visitJson({ found: false }, 200, request);
  }
  const db = await ensureOrderTable(env).catch(() => null);
  if (!db) return visitJson({ error: "Storage unavailable." }, 503, request);
  try {
    let row = null;
    if (/^DW-[0-9]{8}$/.test(orderNumber)) {
      row = await db.prepare("SELECT order_number, created_at, payload FROM web_orders WHERE order_number = ?")
        .bind(orderNumber).first();
      /* When both are sent they must belong to the same order. */
      if (row && phone) {
        let stored = {};
        try { stored = JSON.parse(String(row.payload || "{}")); } catch (_) {}
        if (normaliseEgyptMobile(stored.customerPhone) !== phone) row = null;
      }
    } else {
      row = await db.prepare(
        "SELECT order_number, created_at, payload FROM web_orders " +
        "WHERE json_extract(payload, '$.customerPhone') = ? ORDER BY created_at DESC LIMIT 1")
        .bind(phone).first();
    }
    if (!row) return visitJson({ found: false }, 200, request);
    let stored = {};
    try { stored = JSON.parse(String(row.payload || "{}")); } catch (_) {}
    let status = String(stored.status || "new");
    try {
      const table = await ensureOrderStatusTable(env);
      const s = table && await table.prepare("SELECT status FROM order_status WHERE order_number = ?")
        .bind(String(row.order_number)).first();
      if (s && s.status) status = String(s.status);
    } catch (_) {}
    const items = (Array.isArray(stored.items) ? stored.items : [])
      .slice(0, 10).map(item => String(item && item.name || "").slice(0, 120)).filter(Boolean);
    return visitJson({
      found: true,
      orderNumber: String(row.order_number),
      status,
      statusText: ORDER_STATUS_TEXT[status] || ORDER_STATUS_TEXT.new,
      items
    }, 200, request);
  } catch (error) {
    console.error("Public order status failed:", safeErrorMessage(error));
    return visitJson({ error: "تعذر مراجعة الطلب الآن." }, 503, request);
  }
}


/* TEMP cleanup test orders 2027-01-02 */
async function handleTempCleanupOrders(request, env) {
  if (request.method !== "POST") return visitJson({ error: "Method not allowed" }, 405, request);
  if (request.headers.get("x-cleanup-token") !== "e2c7c8270d34dc8d4d2ca3808a0e497e0748160cc7752f03") return visitJson({ error: "Forbidden" }, 403, request);
  const numbers = ["DW-76812829","DW-96366465","DW-15001727","DW-15948251"];
  const db = await ensureOrderTable(env).catch(() => null);
  if (!db) return visitJson({ error: "Storage unavailable." }, 503, request);
  let removed = 0;
  for (const n of numbers) {
    const r = await db.prepare("DELETE FROM web_orders WHERE order_number = ?").bind(n).run();
    removed += Number(r && r.meta && r.meta.changes) || 0;
    try { await db.prepare("DELETE FROM order_status WHERE order_number = ?").bind(n).run(); } catch (_) {}
  }
  const left = await db.prepare("SELECT COUNT(*) AS c FROM web_orders").first(); const rows = await db.prepare("SELECT order_number, created_at FROM web_orders ORDER BY created_at DESC LIMIT 10").all();
  return visitJson({ ok: true, removed, remaining: Number(left && left.c) || 0, rows: rows.results || [] }, 200, request);
}

/* DELETE /api/admin/order?number=DW-12345678 — owner only. */
async function handleAdminOrderDelete(request, env) {
  if (request.method !== "DELETE") return visitJson({ error: "Method not allowed" }, 405, request);
  const auth = await adminEmailFromRequest(request);
  if (auth.error) return visitJson({ error: auth.error }, auth.status || 401, request);
  const number = new URL(request.url).searchParams.get("number") || "";
  if (!/^DW-[0-9]{8}$/.test(number)) return visitJson({ error: "Invalid order number" }, 400, request);
  const db = await ensureOrderTable(env).catch(() => null);
  if (!db) return visitJson({ error: "Storage unavailable." }, 503, request);
  try {
    const result = await db.prepare("DELETE FROM web_orders WHERE order_number = ?").bind(number).run();
    /* The status row goes with the order, so a later order that reuses the number cannot
       inherit it. A missing table is not a reason to fail the delete. */
    try {
      const statusTable = await ensureOrderStatusTable(env);
      if (statusTable) await statusTable.prepare("DELETE FROM order_status WHERE order_number = ?").bind(number).run();
    } catch (error) {
      console.warn("Order status cleanup skipped:", safeErrorMessage(error));
    }
    const removed = Number(result && result.meta && result.meta.changes) || 0;
    return visitJson({ ok: true, orderNumber: number, removed: removed }, 200, request);
  } catch (error) {
    return visitJson({ error: "تعذر حذف الطلب." }, 503, request);
  }
}

async function handleNotifyOrder(request, env, ctx) {
  if (request.method !== "POST") return visitJson({ error: "Method not allowed" }, 405, request);
  if (await storeIsClosed(env)) return visitJson({ error: "المتجر مقفول مؤقتًا للصيانة." }, 503, request);
  const origin = request.headers.get("Origin") || "";
  const self = new URL(request.url).origin;
  if (origin && origin !== self) return visitJson({ error: "Forbidden" }, 403, request);
  let body;
  try { body = await request.json(); } catch { return visitJson({ error: "Invalid JSON" }, 400, request); }
  const orderNumber = String(body.orderNumber || "").trim();
  if (!/^DW-[0-9]{8}$/.test(orderNumber)) return visitJson({ error: "Invalid order number" }, 400, request);
  /* The notification is only ever about an order this server saved itself. The number is
     looked up in the store's own order log, the age has to be recent, and every word of the
     push comes from that stored row. Nothing from the request body reaches his phone, so a
     stranger cannot make it buzz with a made-up order. */
  let order = null;
  try {
    const db = await ensureOrderTable(env);
    if (db) {
      order = await db.prepare("SELECT order_number, created_at, payload FROM web_orders WHERE order_number = ?")
        .bind(orderNumber).first();
    }
  } catch (error) {
    console.error("Order push lookup failed:", safeErrorMessage(error));
  }
  const ageMs = order ? Date.now() - Number(order.created_at || 0) : -1;
  const recent = !!order && ageMs >= 0 && ageMs <= ORDER_PUSH_MAX_AGE_MS;
  /* Read-only check for the panel: proves what the server sees without sending anything. */
  if (new URL(request.url).searchParams.get("check") === "1") {
    const admin = await adminEmailFromRequest(request);
    if (admin && admin.error) return visitJson({ error: admin.error }, admin.status || 401, request);
    return visitJson({ ok: true, check: {
      found: !!order,
      ageSeconds: order ? Math.round(ageMs / 1000) : null,
      wouldPush: recent
    } }, 200, request);
  }
  if (!order) return visitJson({ ok: true, push: { sent: false, reason: "unknown-order" } }, 200, request);
  if (!recent) return visitJson({ ok: true, push: { sent: false, reason: "stale-order" } }, 200, request);
  let stored = {};
  try { stored = JSON.parse(String(order.payload || "{}")); } catch (_) { stored = {}; }
  const customer = String(stored.customerName || "").slice(0, 80);
  const total = String(stored.totalText || "").slice(0, 120);
  try {
    if (env.VISITS_DB) {
      await ensurePushState(env);
      const marker = await env.VISITS_DB.prepare("INSERT OR IGNORE INTO push_state(key, last_sent_at, pending) VALUES(?, 0, 0)").bind("order:" + orderNumber).run();
      if (marker.meta && marker.meta.changes === 0) return visitJson({ ok: true, push: { sent: false, reason: "duplicate" } }, 200, request);
    }
    const push = await sendAdminPush(env, {
      title: "\u{1F6D2} طلب جديد من متجر الدولي",
      body: "الطلب " + orderNumber + (customer ? " — " + customer : "") + (total ? " — " + total : ""),
      url: SITE + "/admin#orders",
      data: { kind: "order", orderNumber }
    });
    return visitJson({ ok: true, push }, 200, request);
  } catch (error) {
    console.error("Order push failed:", error && error.message);
    return visitJson({ ok: true, push: { sent: false, reason: "error" } }, 200, request);
  }
}

async function handleVisitCounts(request, env, ctx) {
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
    if (await analyticsExcludedRequest(request, env, body)) return visitJson({ ok: true, skipped: true }, 200, request);
    const visitorId = String(body.visitorId || "");
    const day = String(body.day || "");
    if (!/^[A-Za-z0-9-]{16,80}$/.test(visitorId) || !validVisitDay(day)) {
      return visitJson({ error: "Invalid visit data." }, 400, request);
    }
    try {
      const inserted = await env.VISITS_DB.prepare(
        "INSERT OR IGNORE INTO site_visits (visitor_id, visit_day, created_at) VALUES (?, ?, ?)"
      ).bind(visitorId, day, new Date().toISOString()).run();
      let push = null;
      if (inserted.meta && inserted.meta.changes > 0) {
        push = await notifyNewVisit(env).catch(error => {
          console.error("Visit push failed:", error && error.message);
          return { sent: false, reason: "error", detail: safeErrorMessage(error).slice(0, 160) };
        });
      }
      return visitJson({ ok: true, push }, 201, request);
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

  // Traffic numbers are for the owner only: a GET without a signed-in admin session is refused.
  const owner = await adminEmailFromRequest(request);
  if (owner.error) return visitJson({ error: owner.error }, owner.status || 401, request);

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

const STORE_EVENT_TYPES = new Set(["add_to_cart", "whatsapp_order", "whatsapp_ask"]);

let analyticsTablesReady = false;
async function ensureAnalyticsTables(env) {
  if (analyticsTablesReady) return;
  await env.VISITS_DB.prepare(
    "CREATE TABLE IF NOT EXISTS traffic_sources (visitor_id TEXT NOT NULL, source TEXT NOT NULL, visit_day TEXT NOT NULL, created_at TEXT NOT NULL, PRIMARY KEY (visitor_id, visit_day))"
  ).run();
  await env.VISITS_DB.prepare(
    "CREATE TABLE IF NOT EXISTS store_events (id TEXT PRIMARY KEY, event_type TEXT NOT NULL, visitor_id TEXT NOT NULL, product_id TEXT NOT NULL, product_name TEXT NOT NULL, brand TEXT NOT NULL, item_count INTEGER NOT NULL, product_names TEXT NOT NULL, visit_day TEXT NOT NULL, created_at TEXT NOT NULL)"
  ).run();
  await env.VISITS_DB.prepare(
    "CREATE INDEX IF NOT EXISTS idx_store_events_day ON store_events(visit_day)"
  ).run();
  /* Traffic sources are keyed by visitor first, so a day range had no index to use. */
  try {
    await env.VISITS_DB.prepare("CREATE INDEX IF NOT EXISTS idx_traffic_sources_day ON traffic_sources(visit_day)").run();
  } catch (error) {
    console.warn("Traffic source index:", safeErrorMessage(error));
  }
  /* A clear is a cut-off the owner records, not a delete: the numbers leave it out until the
     row is removed again, and the raw events are never touched. */
  await env.VISITS_DB.prepare(
    "CREATE TABLE IF NOT EXISTS analytics_clears (id TEXT PRIMARY KEY, report TEXT NOT NULL, product_name TEXT NOT NULL, cleared_before TEXT NOT NULL, created_at TEXT NOT NULL)"
  ).run();
  /* The event reports filter by type/day and page by type/created_at; the day
     index alone still scanned every event of the day (or the whole table for
     the all-time cart count) on each admin load. */
  for (const sql of [
    "CREATE INDEX IF NOT EXISTS idx_store_events_type_day ON store_events(event_type, visit_day)",
    "CREATE INDEX IF NOT EXISTS idx_store_events_visitor_day ON store_events(visitor_id, visit_day)",
    "CREATE INDEX IF NOT EXISTS idx_store_events_type_created ON store_events(event_type, created_at, id)",
    "CREATE INDEX IF NOT EXISTS idx_site_visits_day ON site_visits(visit_day)",
  ]) {
    try { await env.VISITS_DB.prepare(sql).run(); }
    catch (error) { console.warn("Analytics index:", safeErrorMessage(error)); }
  }
  analyticsTablesReady = true;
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
      /* Same-origin plus a dedupe key: one row per browser per Cairo day, so this cannot be
         used to spend the shared D1 row-write budget the catalogue cache depends on. */
      const origin = request.headers.get("Origin") || "";
      const self = new URL(request.url).origin;
      if (origin && origin !== self) return visitJson({ error: "Forbidden" }, 403, request);
      let body;
      try { body = await request.json(); }
      catch { return visitJson({ error: "Invalid JSON." }, 400, request); }
      if (await analyticsExcludedRequest(request, env, body)) return visitJson({ ok: true, skipped: true }, 200, request);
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

    /* Traffic sources are the shop's own numbers: owner only. */
    const owner = await adminEmailFromRequest(request);
    if (owner.error) return visitJson({ error: owner.error }, owner.status || 401, request);
    const range = analyticsDateRange(new URL(request.url).searchParams);
    if (!range) return visitJson({ error: "Invalid date range." }, 400, request);
    await ensureNumberTables(env.VISITS_DB);
    const cacheKey = panelRangeKey("traffic", range.from, range.to);
    const cached = await panelCacheRead(env.VISITS_DB, cacheKey);
    if (cached) return visitJson(cached, 200, request);
    /* تتبع المصدر بيسجّل كل زيارة، وعدّاد الزيارات بيسجّل الزيارات اللي بيعرفها بس
       (من غير الروبوتات ومن غير جهاز صاحب المتجر). عشان الرقمين ما يتناقضوش، السطور
       هنا بتعد الزيارات اللي عدّاد الزيارات نفسه حسبها — نفس الزائر ونفس اليوم — وتحت
       أول مصدر جاب الزائر. مجموع السطور بقى بيساوي عدد الزوار في بلوك الزيارات. */
    const result = await env.VISITS_DB.prepare(
      "WITH counted AS (SELECT visitor_id, visit_day FROM site_visits WHERE visit_day >= ? AND visit_day <= ?), " +
      "ranked AS (SELECT t.source AS source, ROW_NUMBER() OVER (PARTITION BY t.visitor_id, t.visit_day ORDER BY t.created_at) AS rn " +
      "FROM traffic_sources t JOIN counted c ON c.visitor_id = t.visitor_id AND c.visit_day = t.visit_day) " +
      "SELECT source, COUNT(*) AS count FROM ranked WHERE rn = 1 GROUP BY source ORDER BY count DESC"
    ).bind(range.from, range.to).all();
    const items = (result.results || []).map(row => ({
      source: String(row.source || "other"),
      count: Number(row.count) || 0,
      uniqueVisitors: Number(row.count) || 0
    }));
    const payload = { from: range.from, to: range.to, items, total: items.reduce((sum, row) => sum + row.count, 0) };
    await panelCacheWrite(env.VISITS_DB, cacheKey, payload, PANEL_CACHE_MS);
    return visitJson(payload, 200, request);
  } catch (error) {
    console.error("Traffic source analytics failed:", error);
    return visitJson({ error: "تعذر تحميل مصادر الزيارات حاليًا." }, 503, request);
  }
}

/* The owner's clear controls for the two analytics reports. A clear hides the numbers at or
   before a cut-off, for one product or for the whole report, and a restore brings them back:
   nothing is deleted, and visits, orders, products and customer carts are not involved. */
async function handleStoreEventClears(request, env) {
  if (request.method === "OPTIONS") {
    return new Response(null, { status: 204, headers: visitCorsHeaders(request) });
  }
  if (!env.VISITS_DB) {
    return visitJson({ error: "Visit counter database binding VISITS_DB is missing." }, 503, request);
  }
  const owner = await adminEmailFromRequest(request);
  if (owner.error) return visitJson({ error: owner.error }, owner.status || 401, request);
  await ensureAnalyticsTables(env);
  const REPORTS = new Set(["cart", "whatsapp"]);

  if (request.method === "GET") {
    await ensureNumberTables(env.VISITS_DB);
    const cacheKey = "numbers:clears:" + cairoDayKey(new Date());
    const cached = await panelCacheRead(env.VISITS_DB, cacheKey);
    if (cached) return visitJson(cached, 200, request);
    const result = await env.VISITS_DB.prepare(
      "SELECT id, report, product_name AS productName, cleared_before AS clearedBefore, created_at AS createdAt FROM analytics_clears ORDER BY created_at DESC"
    ).all();
    const payload = { items: result.results || [] };
    await panelCacheWrite(env.VISITS_DB, cacheKey, payload, PANEL_CACHE_MS);
    return visitJson(payload, 200, request);
  }

  if (request.method === "POST") {
    let body;
    try { body = await request.json(); }
    catch { return visitJson({ error: "Invalid JSON." }, 400, request); }
    const report = String(body.report || "");
    if (!REPORTS.has(report)) return visitJson({ error: "Unknown report." }, 400, request);
    const productName = String(body.productName || "").slice(0, 180);
    /* ضغطة مزدوجة على «مسح» كانت بتكتب نفس المسح مرتين، وكل ضغطة زيادة بتضيف سطر في
       قائمة «مستخبية». نفس الحاجة متسوحة تاني في أقل من دقيقة هي نفس الضغطة، فبنرد
       بالمسح الموجود بدل ما نكتب واحد جديد. */
    const recent = await env.VISITS_DB.prepare(
      "SELECT id, cleared_before FROM analytics_clears WHERE report = ? AND product_name = ? ORDER BY created_at DESC LIMIT 1"
    ).bind(report, productName).first();
    if (recent && Date.now() - Date.parse(String(recent.cleared_before || "")) < 60000) {
      return visitJson({ ok: true, id: String(recent.id || ""), report, productName, clearedBefore: String(recent.cleared_before || ""), duplicate: true }, 200, request);
    }
    const id = crypto.randomUUID();
    const now = new Date().toISOString();
    await env.VISITS_DB.prepare(
      "INSERT INTO analytics_clears (id, report, product_name, cleared_before, created_at) VALUES (?, ?, ?, ?, ?)"
    ).bind(id, report, productName, now, now).run();
    await panelCacheClear(env.VISITS_DB, "numbers:");
    return visitJson({ ok: true, id, report, productName, clearedBefore: now }, 201, request);
  }

  if (request.method === "DELETE") {
    const id = String(new URL(request.url).searchParams.get("id") || "");
    if (!id) return visitJson({ error: "Missing id." }, 400, request);
    await env.VISITS_DB.prepare("DELETE FROM analytics_clears WHERE id = ?").bind(id).run();
    await panelCacheClear(env.VISITS_DB, "numbers:");
    return visitJson({ ok: true }, 200, request);
  }

  return new Response(JSON.stringify({ error: "Method not allowed." }), {
    status: 405,
    headers: { ...visitCorsHeaders(request), allow: "GET, POST, DELETE, OPTIONS" }
  });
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
      /* This endpoint is anonymous by design, but it used to take unlimited inserts with a
         fresh random id: any script could spend the whole daily D1 row-write budget here and
         starve the catalogue cache, which is what pinned the shop tonight. The same-origin
         check stops another site's page from posting, and the caps keep one visitor and one
         day bounded so the budget always has room for the catalogue. */
      const origin = request.headers.get("Origin") || "";
      const self = new URL(request.url).origin;
      if (origin && origin !== self) return visitJson({ error: "Forbidden" }, 403, request);
      let body;
      try { body = await request.json(); }
      catch { return visitJson({ error: "Invalid JSON." }, 400, request); }
      if (await analyticsExcludedRequest(request, env, body)) return visitJson({ ok: true, skipped: true }, 200, request);
      const eventType = String(body.eventType || "");
      /* While the shop is closed nobody can order, so a cart add from a tab that was already
         open is not a real one and is not recorded. Answered 200 so the page never retries. */
      if (eventType === "add_to_cart" && await storeIsClosed(env)) return visitJson({ ok: true, skipped: "closed" }, 200, request);
      const visitorId = String(body.visitorId || "");
      const day = String(body.day || "");
      if (!STORE_EVENT_TYPES.has(eventType) || !/^[A-Za-z0-9-]{16,80}$/.test(visitorId) || !validVisitDay(day)) {
        return visitJson({ error: "Invalid store event data." }, 400, request);
      }
      const visitorRows = await env.VISITS_DB.prepare("SELECT COUNT(*) AS count FROM store_events WHERE visitor_id = ? AND visit_day = ?").bind(visitorId, day).first();
      if (Number(visitorRows && visitorRows.count) >= 40) {
        return visitJson({ error: "Too many events from this visitor today." }, 429, request);
      }
      const dayRows = await env.VISITS_DB.prepare("SELECT COUNT(*) AS count FROM store_events WHERE visit_day = ?").bind(day).first();
      if (Number(dayRows && dayRows.count) >= 3000) {
        return visitJson({ error: "Daily event budget reached." }, 429, request);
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

    /* Add-to-cart and WhatsApp-order counts per product are the shop's own numbers:
       owner only, the same check handleAdminVisits uses. */
    const owner = await adminEmailFromRequest(request);
    if (owner.error) return visitJson({ error: owner.error }, owner.status || 401, request);
    const range = analyticsDateRange(new URL(request.url).searchParams);
    if (!range) return visitJson({ error: "Invalid date range." }, 400, request);
    await ensureNumberTables(env.VISITS_DB);
    const cacheKey = panelRangeKey("events", range.from, range.to);
    const cached = await panelCacheRead(env.VISITS_DB, cacheKey);
    if (cached) return visitJson(cached, 200, request);
    const result = await env.VISITS_DB.prepare(
      "SELECT e.event_type AS eventType, e.product_name AS productName, COUNT(*) AS count, COALESCE(SUM(e.item_count), 0) AS itemCount FROM store_events e WHERE e.visit_day >= ? AND e.visit_day <= ? AND NOT EXISTS (SELECT 1 FROM analytics_clears c WHERE c.report = (CASE e.event_type WHEN 'add_to_cart' THEN 'cart' ELSE 'whatsapp' END) AND (c.product_name = '' OR c.product_name = e.product_name) AND e.created_at <= c.cleared_before) GROUP BY e.event_type, e.product_name ORDER BY count DESC"
    ).bind(range.from, range.to).all();
    const items = (result.results || []).map(row => ({
      eventType: String(row.eventType || ""),
      productName: String(row.productName || ""),
      count: Number(row.count) || 0,
      itemCount: Number(row.itemCount) || 0
    }));
    const payload = { from: range.from, to: range.to, items };
    await panelCacheWrite(env.VISITS_DB, cacheKey, payload, PANEL_CACHE_MS);
    return visitJson(payload, 200, request);
  } catch (error) {
    console.error("Store events analytics failed:", error);
    return visitJson({ error: "تعذر تحميل أحداث المتجر حاليًا." }, 503, request);
  }
}


/* GET /api/admin/cart-events — owner only. Every add-to-cart on its own row, newest first,
   with the server time the event was written, so the panel can put a date and an exact time
   next to each one. ?before=<created_at>&beforeId=<id> pages further back. */
async function handleAdminCartEvents(request, env, url) {
  if (request.method !== "GET") return visitJson({ error: "Method not allowed" }, 405, request);
  const auth = await adminEmailFromRequest(request);
  if (auth.error) return visitJson({ error: auth.error }, auth.status || 401, request);
  if (!env || !env.VISITS_DB) return visitJson({ error: "Storage unavailable." }, 503, request);
  const limit = Math.max(1, Math.min(100, Number(url.searchParams.get("limit")) || 40));
  const before = String(url.searchParams.get("before") || "").slice(0, 40);
  const beforeId = String(url.searchParams.get("beforeId") || "").slice(0, 60);
  try {
    await ensureAnalyticsTables(env);
    const today = cairoDayKey(new Date());
    const todayRow = await env.VISITS_DB.prepare("SELECT COUNT(*) AS count, COUNT(DISTINCT visitor_id) AS visitors FROM store_events WHERE event_type = 'add_to_cart' AND visit_day = ?").bind(today).first();
    const totalRow = await env.VISITS_DB.prepare("SELECT COUNT(*) AS count FROM store_events WHERE event_type = 'add_to_cart'").first();
    const page = before
      ? await env.VISITS_DB.prepare("SELECT id, product_id, product_name, brand, item_count, created_at, visitor_id FROM store_events WHERE event_type = 'add_to_cart' AND (created_at < ? OR (created_at = ? AND id < ?)) ORDER BY created_at DESC, id DESC LIMIT ?").bind(before, before, beforeId, limit).all()
      : await env.VISITS_DB.prepare("SELECT id, product_id, product_name, brand, item_count, created_at, visitor_id FROM store_events WHERE event_type = 'add_to_cart' ORDER BY created_at DESC, id DESC LIMIT ?").bind(limit).all();
    const rows = (page.results || []).map(row => ({
      id: String(row.id || ""),
      productId: String(row.product_id || ""),
      productName: String(row.product_name || ""),
      brand: String(row.brand || ""),
      itemCount: Math.max(1, Number(row.item_count) || 1),
      createdAt: String(row.created_at || ""),
      visitor: String(row.visitor_id || "").slice(0, 8)
    }));
    const last = rows[rows.length - 1];
    return visitJson({
      today: { count: Number(todayRow && todayRow.count) || 0, visitors: Number(todayRow && todayRow.visitors) || 0, day: today },
      total: Number(totalRow && totalRow.count) || 0,
      rows,
      nextBefore: rows.length >= limit && last ? last.createdAt : "",
      nextBeforeId: rows.length >= limit && last ? last.id : ""
    }, 200, request);
  } catch (error) {
    console.error("Cart events read failed:", safeErrorMessage(error));
    return visitJson({ error: "تعذر تحميل إضافات السلة." }, 503, request);
  }
}


/* DELETE /api/admin/cart-event?id=… — owner only. Removes one add-to-cart row and nothing
   else: the id must match a single row of that type, so a bad id can never widen the delete. */
async function handleAdminCartEventDelete(request, env, url) {
  if (request.method !== "DELETE") return visitJson({ error: "Method not allowed" }, 405, request);
  const auth = await adminEmailFromRequest(request);
  if (auth.error) return visitJson({ error: auth.error }, auth.status || 401, request);
  if (!env || !env.VISITS_DB) return visitJson({ error: "Storage unavailable." }, 503, request);
  const id = String(url.searchParams.get("id") || "").replace(/[^A-Za-z0-9_-]/g, "").slice(0, 60);
  if (!id) return visitJson({ error: "الصف مش محدد." }, 400, request);
  try {
    await ensureAnalyticsTables(env);
    const result = await env.VISITS_DB.prepare("DELETE FROM store_events WHERE id = ? AND event_type = 'add_to_cart'").bind(id).run();
    const removed = Number(result && result.meta && result.meta.changes) || 0;
    if (!removed) return visitJson({ error: "الصف مش موجود." }, 404, request);
    return visitJson({ ok: true, removed }, 200, request);
  } catch (error) {
    console.error("Cart event delete failed:", safeErrorMessage(error));
    return visitJson({ error: "تعذر حذف الصف." }, 503, request);
  }
}


/* ---- الأرقام الذكية -------------------------------------------------------
   مدة الزائر، جديد/راجع، منتجات بتتشاف ومش بتتطلب، أحسن وقت، مصدر الطلبات،
   قمع الطلب، مقارنات، وتنبيهات المساعد. كلها من جداول موجودة أصلًا
   (site_visits, product_views, store_events, traffic_sources, web_orders)
   ما عدا مدة الجلسة، ودي جدول واحد بيتحدّث في مكانه بنبضة كل دقيقة.
   القراءة محصورة في آخر 30 يوم ومتكاشة، فمفيش مسح جداول على كل فتح للوحة. */
let smartTablesReady = false;
async function ensureSmartTables(env) {
  if (smartTablesReady) return env.VISITS_DB;
  const db = env.VISITS_DB;
  await db.prepare("CREATE TABLE IF NOT EXISTS visitor_sessions (session_id TEXT PRIMARY KEY, visitor_id TEXT NOT NULL, day TEXT NOT NULL, first_at INTEGER NOT NULL, last_at INTEGER NOT NULL, elapsed_sec INTEGER NOT NULL DEFAULT 0, product_sec INTEGER NOT NULL DEFAULT 0, pages INTEGER NOT NULL DEFAULT 1)").run();
  await db.prepare("CREATE INDEX IF NOT EXISTS idx_visitor_sessions_day ON visitor_sessions(day)").run();
  for (const sql of [
    "ALTER TABLE visitor_sessions ADD COLUMN current_product TEXT NOT NULL DEFAULT ''",
    "ALTER TABLE visitor_sessions ADD COLUMN current_page TEXT NOT NULL DEFAULT ''",
    "CREATE INDEX IF NOT EXISTS idx_visitor_sessions_last ON visitor_sessions(last_at)",
    "CREATE TABLE IF NOT EXISTS search_misses (term_norm TEXT NOT NULL, term TEXT NOT NULL, visitor_id TEXT NOT NULL, visit_day TEXT NOT NULL, created_at TEXT NOT NULL, PRIMARY KEY (term_norm, visitor_id, visit_day))",
    "CREATE INDEX IF NOT EXISTS idx_search_misses_day ON search_misses(visit_day)"
  ]) { try { await db.prepare(sql).run(); } catch (_) {} }
  await db.prepare("CREATE TABLE IF NOT EXISTS site_visits (visitor_id TEXT NOT NULL, visit_day TEXT NOT NULL, created_at TEXT NOT NULL, PRIMARY KEY (visitor_id, visit_day))").run();
  await db.prepare("CREATE TABLE IF NOT EXISTS product_views (visitor_id TEXT NOT NULL, product_id TEXT NOT NULL, visit_day TEXT NOT NULL, created_at TEXT NOT NULL, PRIMARY KEY (visitor_id, product_id, visit_day))").run();
  await db.prepare("CREATE INDEX IF NOT EXISTS idx_product_views_day ON product_views(visit_day)").run();
  await db.prepare("CREATE TABLE IF NOT EXISTS web_orders (order_number TEXT PRIMARY KEY, created_at INTEGER NOT NULL, visit_day TEXT NOT NULL, payload TEXT NOT NULL)").run();
  await db.prepare("CREATE INDEX IF NOT EXISTS idx_web_orders_day ON web_orders(visit_day)").run();
  smartTablesReady = true;
  return db;
}

/* POST /api/session-ping — نبضة مدة الجلسة. صف واحد لكل جلسة بيتحدّث في مكانه،
   فالكتابة محدودة مهما الزائر قعد. جهاز المالك والروبوتات ما بيتحسبوش. */
async function handleSessionPing(request, env) {
  if (request.method !== "POST") return visitJson({ error: "Method not allowed" }, 405, request);
  if (!env.VISITS_DB) return visitJson({ error: "Storage unavailable." }, 503, request);
  const origin = request.headers.get("Origin") || "";
  if (origin && origin !== new URL(request.url).origin) return visitJson({ error: "Forbidden" }, 403, request);
  const ua = String(request.headers.get("user-agent") || "");
  if (!ua.trim() || PAGEVIEW_BOT_RE.test(ua)) return visitJson({ ok: true, skipped: true }, 200, request);
  if (deviceAsksNotToCount(request)) return visitJson({ ok: true, skipped: true }, 200, request);
  let body;
  try { body = await request.json(); } catch { return visitJson({ error: "Invalid JSON." }, 400, request); }
  const sessionId = String(body.sessionId || "");
  const visitorId = String(body.visitorId || "");
  const day = String(body.day || "");
  if (!/^[A-Za-z0-9-]{16,80}$/.test(sessionId) || !/^[A-Za-z0-9-]{16,80}$/.test(visitorId) || !validVisitDay(day)) {
    return visitJson({ error: "Invalid session data." }, 400, request);
  }
  if (await analyticsExcludedRequest(request, env, body)) return visitJson({ ok: true, skipped: true }, 200, request);
  const elapsed = Math.max(0, Math.min(14400, Math.round(Number(body.elapsedSec) || 0)));
  const productSec = Math.max(0, Math.min(elapsed + 60, Math.round(Number(body.productSec) || 0)));
  const pages = Math.max(1, Math.min(500, Math.round(Number(body.pages) || 1)));
  const currentProduct = String(body.currentProduct || "").replace(/[^A-Za-z0-9_-]/g, "").slice(0, 80);
  const currentPage = ["home","products","product","welcome","other"].includes(String(body.currentPage || "")) ? String(body.currentPage) : "other";
  try {
    const db = await ensureSmartTables(env);
    const now = Date.now();
    await db.prepare(
      "INSERT INTO visitor_sessions (session_id, visitor_id, day, first_at, last_at, elapsed_sec, product_sec, pages, current_product, current_page) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?) " +
      "ON CONFLICT(session_id) DO UPDATE SET last_at = excluded.last_at, elapsed_sec = MAX(elapsed_sec, excluded.elapsed_sec), product_sec = MAX(product_sec, excluded.product_sec), pages = MAX(pages, excluded.pages), current_product = excluded.current_product, current_page = excluded.current_page"
    ).bind(sessionId, visitorId, day, now - elapsed * 1000, now, elapsed, productSec, pages, currentProduct, currentPage).run();
    /* مصدر الدخول بيتسجل مرة واحدة في اليوم، وده بيغطي زوار الرئيسية اللي
       سكربت المصدر القديم ما كانش بيوصلهاش. */
    const source = cleanTrafficSource(body.source);
    if (source) {
      await ensureAnalyticsTables(env);
      await db.prepare(
        "INSERT OR IGNORE INTO traffic_sources (visitor_id, source, visit_day, created_at) VALUES (?, ?, ?, ?)"
      ).bind(visitorId, source, day, new Date().toISOString()).run();
    }
    return visitJson({ ok: true }, 201, request);
  } catch (error) {
    console.error("Session ping failed:", safeErrorMessage(error));
    return visitJson({ error: "تعذر تسجيل الجلسة." }, 503, request);
  }
}

/* POST /api/search-miss — كلمة بحث من غير نتيجة. صف واحد لكل زائر وكلمة ويوم. */
async function handleSearchMiss(request, env) {
  if (request.method !== "POST") return visitJson({ error: "Method not allowed" }, 405, request);
  if (!env.VISITS_DB) return visitJson({ error: "Storage unavailable." }, 503, request);
  const origin = request.headers.get("Origin") || "";
  if (origin && origin !== new URL(request.url).origin) return visitJson({ error: "Forbidden" }, 403, request);
  const ua = String(request.headers.get("user-agent") || "");
  if (!ua.trim() || PAGEVIEW_BOT_RE.test(ua) || deviceAsksNotToCount(request)) return visitJson({ ok: true, skipped: true }, 200, request);
  let body;
  try { body = await request.json(); } catch { return visitJson({ error: "Invalid JSON." }, 400, request); }
  const visitorId = String(body.visitorId || "");
  const day = String(body.day || "");
  const term = String(body.term || "").replace(/[\u0000-\u001f<>]/g, " ").replace(/\s+/g, " ").trim().slice(0, 60);
  if (!/^[A-Za-z0-9-]{16,80}$/.test(visitorId) || !validVisitDay(day) || term.length < 2) {
    return visitJson({ error: "Invalid search data." }, 400, request);
  }
  if (await analyticsExcludedRequest(request, env, body)) return visitJson({ ok: true, skipped: true }, 200, request);
  try {
    const db = await ensureSmartTables(env);
    const norm = term.toLowerCase().replace(/[إأآ]/g, "ا").replace(/ة/g, "ه").replace(/ى/g, "ي");
    await db.prepare("INSERT OR IGNORE INTO search_misses (term_norm, term, visitor_id, visit_day, created_at) VALUES (?, ?, ?, ?, ?)")
      .bind(norm, term, visitorId, day, new Date().toISOString()).run();
    return visitJson({ ok: true }, 201, request);
  } catch (error) {
    console.error("Search miss failed:", safeErrorMessage(error));
    return visitJson({ error: "تعذر تسجيل البحث." }, 503, request);
  }
}


/* ===== Insights: الناس بتشوف إيه وبتعمل إيه + مين هيشتري قريب؟ =====
   Privacy-safe: event type + visitor id + product + optional signed-in customer
   name/phone (for the owner to message). No passwords, no addresses, no payment data. */
const INSIGHT_TYPES = new Set(["product_view","search_zero","whatsapp_click","cart_add","checkout_step","order_done","signup"]);
let insightTableReady = false;
async function ensureInsightTable(env) {
  if (insightTableReady) return;
  await env.VISITS_DB.prepare("CREATE TABLE IF NOT EXISTS insight_events (id TEXT PRIMARY KEY, event_type TEXT NOT NULL, visitor_id TEXT NOT NULL, customer_name TEXT NOT NULL DEFAULT '', customer_phone TEXT NOT NULL DEFAULT '', product_id TEXT NOT NULL DEFAULT '', product_name TEXT NOT NULL DEFAULT '', detail TEXT NOT NULL DEFAULT '', visit_day TEXT NOT NULL, created_at TEXT NOT NULL)").run();
  await env.VISITS_DB.prepare("CREATE INDEX IF NOT EXISTS idx_insight_day ON insight_events(visit_day)").run();
  await env.VISITS_DB.prepare("CREATE INDEX IF NOT EXISTS idx_insight_visitor ON insight_events(visitor_id, created_at)").run();
  insightTableReady = true;
}
async function handleInsightEvent(request, env) {
  if (request.method !== "POST") return visitJson({ error: "Method not allowed" }, 405, request);
  if (!env.VISITS_DB) return visitJson({ error: "Storage unavailable." }, 503, request);
  const origin = request.headers.get("Origin") || "";
  if (origin && origin !== new URL(request.url).origin) return visitJson({ error: "Forbidden" }, 403, request);
  const ua = String(request.headers.get("user-agent") || "");
  if (!ua.trim() || PAGEVIEW_BOT_RE.test(ua) || deviceAsksNotToCount(request)) return visitJson({ ok: true, skipped: true }, 200, request);
  let body; try { body = await request.json(); } catch { return visitJson({ error: "Invalid JSON." }, 400, request); }
  const type = String(body.eventType || ""), visitorId = String(body.visitorId || ""), day = String(body.day || "");
  if (!INSIGHT_TYPES.has(type) || !/^[A-Za-z0-9-]{16,80}$/.test(visitorId) || !validVisitDay(day)) return visitJson({ error: "Invalid event." }, 400, request);
  if (await analyticsExcludedRequest(request, env, body)) return visitJson({ ok: true, skipped: true }, 200, request);
  try {
    await ensureInsightTable(env);
    const rows = await env.VISITS_DB.prepare("SELECT COUNT(*) AS c FROM insight_events WHERE visitor_id=? AND visit_day=?").bind(visitorId, day).first();
    if (Number(rows && rows.c) >= 60) return visitJson({ ok: true, skipped: "cap" }, 200, request);
    const phone = String(body.customerPhone || "").replace(/\D/g, "").slice(0, 15);
    await env.VISITS_DB.prepare("INSERT INTO insight_events (id,event_type,visitor_id,customer_name,customer_phone,product_id,product_name,detail,visit_day,created_at) VALUES (?,?,?,?,?,?,?,?,?,?)")
      .bind(crypto.randomUUID(), type, visitorId,
        String(body.customerName || "").slice(0, 80),
        /^01\d{9}$/.test(phone) ? phone : "",
        String(body.productId || "").replace(/[^A-Za-z0-9_-]/g, "").slice(0, 80),
        String(body.productName || "").slice(0, 180),
        String(body.detail || "").slice(0, 120), day, new Date().toISOString()).run();
    return visitJson({ ok: true }, 201, request);
  } catch (e) { console.error("Insight event failed:", e); return visitJson({ error: "تعذر التسجيل." }, 503, request); }
}
async function handleAdminInsights(request, env) {
  const owner = await adminEmailFromRequest(request);
  if (owner.error) return visitJson({ error: owner.error }, owner.status || 401, request);
  if (!env.VISITS_DB) return visitJson({ error: "Storage unavailable." }, 503, request);
  const db = env.VISITS_DB;
  try {
    await ensureInsightTable(env); await ensureAnalyticsTables(env); await ensureSmartTables(env);
    await cleanupIdentifiableAnalytics(env);
    const today = new Date().toLocaleDateString("en-CA", { timeZone: "Africa/Cairo" });
    const from = new Date(Date.now() - 29 * 86400000).toLocaleDateString("en-CA", { timeZone: "Africa/Cairo" });
    const all = async (sql, ...b) => (await db.prepare(sql).bind(...b).all()).results || [];
    const one = async (sql, ...b) => await db.prepare(sql).bind(...b).first() || {};
    const [visitors, views, cart, wa, orders, funnelEv, zeroSearch, activity, prodViews, prodEvents, buyersRaw] = await Promise.all([
      one("SELECT COUNT(DISTINCT visitor_id) AS c FROM site_visits WHERE visit_day>=?", from),
      one("SELECT COUNT(*) AS c, COUNT(DISTINCT visitor_id) AS v FROM product_views WHERE visit_day>=?", from),
      one("SELECT COUNT(*) AS c, COUNT(DISTINCT visitor_id) AS v FROM store_events WHERE event_type='add_to_cart' AND visit_day>=?", from),
      one("SELECT COUNT(*) AS c, COUNT(DISTINCT visitor_id) AS v FROM store_events WHERE event_type IN ('whatsapp_ask','whatsapp_order') AND visit_day>=?", from),
      one("SELECT COUNT(*) AS c FROM web_orders WHERE visit_day>=?", from),
      all("SELECT event_type AS t, COUNT(*) AS c, COUNT(DISTINCT visitor_id) AS v FROM insight_events WHERE visit_day>=? AND lower(product_name) NOT LIKE '%zzz%' AND lower(product_name) NOT LIKE '%test%' AND lower(detail) NOT LIKE '%zzz%' AND lower(detail) NOT LIKE '%test%' AND lower(customer_name) NOT LIKE '%test%' GROUP BY event_type", from),
      all("SELECT term, COUNT(*) AS c FROM search_misses WHERE visit_day>=? AND lower(term) NOT LIKE '%zzz%' AND lower(term) NOT LIKE '%test%' AND term NOT LIKE '%تجرب%' GROUP BY term ORDER BY c DESC LIMIT 20", from).catch(() => []),
      all("SELECT event_type AS t, product_name AS p, detail AS d, customer_name AS n, created_at AS at FROM insight_events WHERE visit_day>=? AND lower(product_name) NOT LIKE '%zzz%' AND lower(product_name) NOT LIKE '%test%' AND lower(detail) NOT LIKE '%zzz%' AND lower(detail) NOT LIKE '%test%' AND lower(customer_name) NOT LIKE '%test%' ORDER BY created_at DESC LIMIT 50", from),
      all("SELECT product_id AS id, COUNT(*) AS views FROM product_views WHERE visit_day>=? AND lower(product_id) NOT LIKE '%zzz%' AND lower(product_id) NOT LIKE '%test%' GROUP BY product_id ORDER BY views DESC LIMIT 60", from),
      all("SELECT product_id AS id, product_name AS name, event_type AS t, COUNT(*) AS c FROM store_events WHERE visit_day>=? AND product_id<>'' AND lower(product_id) NOT LIKE '%zzz%' AND lower(product_id) NOT LIKE '%test%' AND lower(product_name) NOT LIKE '%zzz%' AND lower(product_name) NOT LIKE '%test%' GROUP BY product_id,event_type", from),
      all("SELECT visitor_id AS vid, MAX(customer_name) AS name, MAX(customer_phone) AS phone, MAX(created_at) AS lastAt, " +
        "(CASE WHEN SUM(event_type='checkout_step')>0 THEN 4 ELSE 0 END + CASE WHEN SUM(event_type='cart_add')>0 THEN 3 ELSE 0 END + CASE WHEN SUM(event_type='whatsapp_click')>0 THEN 3 ELSE 0 END + MIN(SUM(event_type='product_view'),3)) AS score, " +
        "GROUP_CONCAT(DISTINCT event_type) AS types, MAX(product_name) AS product FROM insight_events WHERE visit_day>=? AND lower(product_name) NOT LIKE '%zzz%' AND lower(product_name) NOT LIKE '%test%' AND lower(customer_name) NOT LIKE '%test%' GROUP BY visitor_id HAVING SUM(event_type='order_done')=0 ORDER BY score DESC, lastAt DESC LIMIT 60", from)
    ]);
    const ev = {}; funnelEv.forEach(r => ev[r.t] = { count: Number(r.c) || 0, visitors: Number(r.v) || 0 });
    const funnel = [
      { step: "دخل الموقع", count: Number(visitors.c) || 0 },
      { step: "شاف منتج", count: Number(views.v) || 0 },
      { step: "حط في السلة", count: Number(cart.v) || 0 },
      { step: "وصل للدفع", count: (ev.checkout_step || {}).visitors || 0 },
      { step: "سأل واتساب", count: Math.max(Number(wa.v) || 0, (ev.whatsapp_click || {}).visitors || 0) },
      { step: "كمل الطلب", count: Number(orders.c) || 0 }
    ];
    const prodMap = {};
    prodViews.forEach(r => { prodMap[r.id] = { id: r.id, name: "", views: Number(r.views) || 0, cart: 0, whatsapp: 0 }; });
    prodEvents.forEach(r => { const p = prodMap[r.id] || (prodMap[r.id] = { id: r.id, name: r.name || "", views: 0, cart: 0, whatsapp: 0 }); if (r.name) p.name = r.name; if (r.t === "add_to_cart") p.cart += Number(r.c) || 0; else if (r.t === "whatsapp_ask" || r.t === "whatsapp_order") p.whatsapp += Number(r.c) || 0; });
    const products = Object.values(prodMap).sort((a, b) => b.views - a.views).slice(0, 40);
    const alerts = [];
    products.filter(p => p.views >= 15 && p.cart === 0 && p.whatsapp === 0).slice(0, 3).forEach(p =>
      alerts.push("منتج بيتشاف كتير ومحدش بيطلب" + (p.name ? " («" + p.name + "»)" : " (كود " + p.id + ")") + " — جرّب تحط سعره أو تعمله عرض."));
    if (zeroSearch.length) alerts.push("ناس بتدور على «" + zeroSearch[0].term + "» ومش بتلاقيه — راجع اسم المنتج أو ضيفه.");
    if (funnel[2].count > 0 && funnel[5].count === 0) alerts.push("في سلال بتتساب ومفيش طلب كمل — راجع خطوة الدفع والمقدم.");
    const buyers = buyersRaw.filter(b => Number(b.score) >= 3).map(b => ({
      name: b.name || "زائر", phone: b.phone || "", product: b.product || "", score: Number(b.score) || 0,
      lastAt: b.lastAt, types: String(b.types || "").split(","),
      reason: String(b.types || "").includes("checkout_step") ? "وصل للدفع وما كملش" :
        String(b.types || "").includes("cart_add") ? "حط في السلة وما كملش" :
        String(b.types || "").includes("whatsapp_click") ? "سأل واتساب وما طلبش" : "شاف المنتج كذا مرة"
    }));
    return visitJson({ from, today, funnel, products, zeroSearch, activity, buyers, alerts,
      totals: { visitors: Number(visitors.c) || 0, views: Number(views.c) || 0, cartAdds: Number(cart.c) || 0, whatsapp: Math.max(Number(wa.c) || 0, (ev.whatsapp_click || {}).count || 0), orders: Number(orders.c) || 0, signups: (ev.signup || {}).count || 0 } }, 200, request);
  } catch (e) { console.error("Admin insights failed:", e); return visitJson({ error: "تعذر تحميل البيانات." }, 503, request); }
}


/* GET /api/admin/live-visitors — owner only, no cache: sessions active in last 5 minutes. */
async function handleAdminLiveVisitors(request, env) {
  const json = (data, status) => new Response(JSON.stringify(data), { status: status || 200, headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" } });
  const auth = await adminEmailFromRequest(request);
  if (auth.error) return json({ error: auth.error }, auth.status || 401);
  const db = env && env.VISITS_DB;
  if (!db) return json({ error: "Storage unavailable." }, 503);
  try {
    await ensureSmartTables(env);
    const since = Date.now() - 5 * 60 * 1000;
    const total = await db.prepare("SELECT COUNT(*) AS sessions, COUNT(DISTINCT visitor_id) AS visitors FROM visitor_sessions WHERE last_at >= ?").bind(since).first();
    const rows = await db.prepare("SELECT current_product AS productId, current_page AS page, COUNT(*) AS sessions FROM visitor_sessions WHERE last_at >= ? GROUP BY current_product, current_page ORDER BY sessions DESC LIMIT 12").bind(since).all();
    return json({
      visitors: Number(total && total.visitors) || 0,
      sessions: Number(total && total.sessions) || 0,
      watching: (rows.results || []).map(row => ({ productId: String(row.productId || ""), page: String(row.page || "other"), sessions: Number(row.sessions) || 0 }))
    });
  } catch (error) {
    console.error("Live visitors failed:", safeErrorMessage(error));
    return json({ error: "تعذر تحميل الزوار دلوقتي." }, 503);
  }
}

/* GET /api/admin/smart-numbers — owner only. */
async function handleAdminSmartNumbers(request, env) {
  const json = (data, status) => new Response(JSON.stringify(data), { status: status || 200, headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" } });
  const auth = await adminEmailFromRequest(request);
  if (auth.error) return json({ error: auth.error }, auth.status || 401);
  const db = env && env.VISITS_DB;
  if (!db) return json({ error: "Storage unavailable." }, 503);
  try {
    await ensurePageviewTable(env);
    await ensureNumberTables(db);
    await ensureAnalyticsTables(env);
    await ensureSmartTables(env);
    await cleanupIdentifiableAnalytics(env);
    const today = cairoDayKey(new Date());
    const cacheKey = "numbers:smart3:" + today;
    const cached = await panelCacheRead(db, cacheKey);
    if (cached) return json(cached);
    const yesterday = shiftDayKey(today, -1);
    const from7 = shiftDayKey(today, -6);
    const prev7From = shiftDayKey(today, -13);
    const prev7To = shiftDayKey(today, -7);
    const from30 = shiftDayKey(today, -29);
    const from90 = shiftDayKey(today, -89);
    await refreshSiteDaily(db, today);
    /* تنضيف الجلسات الأقدم من 90 يوم مرة مع كل حساب جديد، مش مع كل نبضة. */
    try { await db.prepare("DELETE FROM visitor_sessions WHERE day < ?").bind(shiftDayKey(today, -90)).run(); } catch (_) {}

    const first = async (sql, ...binds) => {
      try { return await db.prepare(sql).bind(...binds).first(); }
      catch (error) { console.error("Smart numbers query failed:", safeErrorMessage(error)); return null; }
    };
    const all = async (sql, ...binds) => {
      try { const r = await db.prepare(sql).bind(...binds).all(); return r.results || []; }
      catch (error) { console.error("Smart numbers query failed:", safeErrorMessage(error)); return []; }
    };
    const num = (row, key) => Number(row && row[key]) || 0;

    const [duration30, productDuration30, durationToday, sessionSince,
      newReturning, viewedNotOrdered, hourRows, sourceVisitors, sourceOrders,
      funnelViewers, funnelCart, funnelOrders, dailyRows, orderCounts, cartCounts, spikes,
      searchMissRows, searchMissSince, productViewRows, productEventRows, abandonedRows, daily14,
      lastViewRows, viewsSince, weekViewRows, weekEventRows, weekOrderDays] = await Promise.all([
      first("SELECT COUNT(*) AS sessions, AVG(elapsed_sec) AS avgSec FROM visitor_sessions WHERE day >= ? AND elapsed_sec >= 10", from30),
      first("SELECT COUNT(*) AS sessions, AVG(product_sec) AS avgSec FROM visitor_sessions WHERE day >= ? AND product_sec >= 5", from30),
      first("SELECT COUNT(*) AS sessions, AVG(elapsed_sec) AS avgSec FROM visitor_sessions WHERE day = ? AND elapsed_sec >= 10", today),
      first("SELECT MIN(day) AS since FROM visitor_sessions"),
      first("SELECT COUNT(*) AS total, SUM(CASE WHEN first_day >= ? THEN 1 ELSE 0 END) AS fresh FROM (SELECT visitor_id, MIN(visit_day) AS first_day, MAX(visit_day) AS last_day FROM site_visits GROUP BY visitor_id HAVING last_day >= ?)", from30, from30),
      all("SELECT pv.product_id AS productId, COUNT(*) AS views, COUNT(DISTINCT pv.visitor_id) AS viewers FROM product_views pv " +
        "WHERE pv.visit_day >= ? AND NOT EXISTS (SELECT 1 FROM store_events e WHERE e.product_id = pv.product_id AND e.visit_day >= ? AND e.event_type IN ('add_to_cart','whatsapp_order')) " +
        "GROUP BY pv.product_id HAVING views >= 3 ORDER BY views DESC LIMIT 8", from30, from30),
      /* ساعة النشاط بتوقيت القاهرة تقريبًا: مصر +2 في الشتا و+3 في الصيف. */
      all("SELECT CAST(strftime('%H', created_at, CASE WHEN CAST(strftime('%m', created_at) AS INTEGER) BETWEEN 4 AND 10 THEN '+3 hours' ELSE '+2 hours' END) AS INTEGER) AS hour, COUNT(*) AS views " +
        "FROM product_views WHERE visit_day >= ? GROUP BY hour ORDER BY hour", from30),
      all("SELECT source, COUNT(DISTINCT visitor_id) AS visitors FROM traffic_sources WHERE visit_day >= ? GROUP BY source ORDER BY visitors DESC LIMIT 12", from30),
      all("SELECT COALESCE(fs.source, 'unknown') AS source, COUNT(*) AS orders FROM web_orders wo " +
        "LEFT JOIN (SELECT visitor_id, source FROM traffic_sources WHERE (visitor_id, visit_day) IN (SELECT visitor_id, MIN(visit_day) FROM traffic_sources GROUP BY visitor_id)) fs " +
        "ON fs.visitor_id = json_extract(wo.payload, '$.visitorId') WHERE wo.visit_day >= ? GROUP BY source ORDER BY orders DESC", from30),
      first("SELECT COUNT(DISTINCT visitor_id) AS visitors, COUNT(*) AS views FROM product_views WHERE visit_day >= ?", from30),
      first("SELECT COUNT(DISTINCT visitor_id) AS visitors, COUNT(*) AS adds FROM store_events WHERE event_type = 'add_to_cart' AND visit_day >= ?", from30),
      first("SELECT COUNT(*) AS orders, COUNT(DISTINCT CASE WHEN json_extract(payload, '$.visitorId') <> '' THEN json_extract(payload, '$.visitorId') END) AS visitors FROM web_orders WHERE visit_day >= ?", from30),
      all("SELECT day, pageviews, visitors FROM site_daily WHERE day >= ? AND day <= ? ORDER BY day", prev7From, today),
      first("SELECT SUM(CASE WHEN visit_day = ? THEN 1 ELSE 0 END) AS today, SUM(CASE WHEN visit_day = ? THEN 1 ELSE 0 END) AS yesterday, " +
        "SUM(CASE WHEN visit_day >= ? THEN 1 ELSE 0 END) AS last7, SUM(CASE WHEN visit_day >= ? AND visit_day <= ? THEN 1 ELSE 0 END) AS prev7 " +
        "FROM web_orders WHERE visit_day >= ?", today, yesterday, from7, prev7From, prev7To, prev7From),
      first("SELECT SUM(CASE WHEN visit_day = ? THEN 1 ELSE 0 END) AS today, SUM(CASE WHEN visit_day = ? THEN 1 ELSE 0 END) AS yesterday, " +
        "SUM(CASE WHEN visit_day >= ? THEN 1 ELSE 0 END) AS last7, SUM(CASE WHEN visit_day >= ? AND visit_day <= ? THEN 1 ELSE 0 END) AS prev7 " +
        "FROM store_events WHERE event_type = 'add_to_cart' AND visit_day >= ?", today, yesterday, from7, prev7From, prev7To, prev7From),
      all("SELECT product_id AS productId, SUM(CASE WHEN visit_day = ? THEN 1 ELSE 0 END) AS todayViews, " +
        "SUM(CASE WHEN visit_day < ? THEN 1 ELSE 0 END) / 7.0 AS avgPrev FROM product_views WHERE visit_day >= ? " +
        "GROUP BY product_id HAVING todayViews >= 5 AND todayViews >= 3 * MAX(avgPrev, 1) ORDER BY todayViews DESC LIMIT 3", today, today, prev7From),
      all("SELECT term, COUNT(*) AS searches, COUNT(DISTINCT visitor_id) AS visitors FROM search_misses WHERE visit_day >= ? GROUP BY term_norm ORDER BY searches DESC LIMIT 12", from30),
      first("SELECT MIN(visit_day) AS since, COUNT(*) AS total FROM search_misses"),
      all("SELECT product_id AS productId, COUNT(*) AS views, COUNT(DISTINCT visitor_id) AS viewers FROM product_views WHERE visit_day >= ? GROUP BY product_id ORDER BY views DESC LIMIT 80", from30),
      all("SELECT product_id AS productId, event_type AS eventType, COUNT(*) AS events, COUNT(DISTINCT visitor_id) AS visitors FROM store_events WHERE visit_day >= ? AND product_id <> '' GROUP BY product_id, event_type", from30),
      first("SELECT COUNT(DISTINCT visitor_id) AS cartVisitors, " +
        "SUM(CASE WHEN visitor_id IN (SELECT json_extract(payload, '$.visitorId') FROM web_orders WHERE visit_day >= ?) THEN 1 ELSE 0 END) AS orderedVisitors " +
        "FROM (SELECT DISTINCT visitor_id FROM store_events WHERE event_type = 'add_to_cart' AND visit_day >= ?)", from30, from30),
      all("SELECT day, pageviews, visitors FROM site_daily WHERE day >= ? AND day <= ? ORDER BY day", shiftDayKey(today, -14), yesterday),
      /* آخر مشاهدة لكل منتج آخر 90 يوم: منها المنتجات النايمة في اللوحة. */
      all("SELECT product_id AS productId, MAX(visit_day) AS lastDay, COUNT(*) AS views90 FROM product_views WHERE visit_day >= ? GROUP BY product_id", from90),
      first("SELECT MIN(visit_day) AS since FROM product_views"),
      all("SELECT product_id AS productId, COUNT(*) AS views FROM product_views WHERE visit_day >= ? GROUP BY product_id ORDER BY views DESC LIMIT 80", from7),
      all("SELECT product_id AS productId, event_type AS eventType, COUNT(*) AS events FROM store_events WHERE visit_day >= ? AND product_id <> '' GROUP BY product_id, event_type", from7),
      all("SELECT visit_day AS day, COUNT(*) AS orders FROM web_orders WHERE visit_day >= ? AND visit_day <= ? GROUP BY visit_day", from7, today)
    ]);

    const byDay = new Map((dailyRows || []).map(row => [String(row.day), { pageviews: num(row, "pageviews"), visitors: num(row, "visitors") }]));
    const sumDays = (fromDay, toDay, key) => {
      let total = 0;
      for (const [day, row] of byDay) if (day >= fromDay && day <= toDay) total += row[key];
      return total;
    };
    const compare = (nowValue, beforeValue) => ({
      now: nowValue, before: beforeValue,
      pct: beforeValue > 0 ? Math.round((nowValue - beforeValue) / beforeValue * 100) : null
    });
    const comparisons = {
      visitsToday: compare(sumDays(today, today, "pageviews"), sumDays(yesterday, yesterday, "pageviews")),
      visitsWeek: compare(sumDays(from7, today, "pageviews"), sumDays(prev7From, prev7To, "pageviews")),
      ordersToday: compare(num(orderCounts, "today"), num(orderCounts, "yesterday")),
      ordersWeek: compare(num(orderCounts, "last7"), num(orderCounts, "prev7")),
      cartToday: compare(num(cartCounts, "today"), num(cartCounts, "yesterday")),
      cartWeek: compare(num(cartCounts, "last7"), num(cartCounts, "prev7"))
    };

    const hours = Array.from({ length: 24 }, (_, hour) => ({ hour, views: 0 }));
    for (const row of hourRows || []) {
      const hour = Number(row.hour);
      if (hour >= 0 && hour < 24) hours[hour].views = num(row, "views");
    }
    const bestHour = hours.reduce((best, row) => row.views > best.views ? row : best, hours[0]);

    const ordersBySource = new Map((sourceOrders || []).map(row => [String(row.source || "unknown"), num(row, "orders")]));
    const sources = (sourceVisitors || []).map(row => ({
      source: String(row.source || "other"),
      visitors: num(row, "visitors"),
      orders: ordersBySource.get(String(row.source || "other")) || 0
    }));
    for (const [source, orders] of ordersBySource) {
      if (orders > 0 && !sources.some(row => row.source === source)) sources.push({ source, visitors: 0, orders });
    }

    const alerts = [];
    for (const spike of spikes || []) {
      alerts.push({ kind: "product_spike", productId: String(spike.productId), todayViews: num(spike, "todayViews"), avgPrev: Math.round((Number(spike.avgPrev) || 0) * 10) / 10 });
    }
    if (comparisons.ordersWeek.before >= 5 && comparisons.ordersWeek.now <= comparisons.ordersWeek.before * 0.6) {
      alerts.push({ kind: "orders_drop", now: comparisons.ordersWeek.now, before: comparisons.ordersWeek.before });
    }
    if (comparisons.visitsWeek.before >= 50 && comparisons.visitsWeek.now <= comparisons.visitsWeek.before * 0.6) {
      alerts.push({ kind: "visits_drop", now: comparisons.visitsWeek.now, before: comparisons.visitsWeek.before });
    }

    /* درجة المنتج: مشاهدات وواتساب وسلة مرجحة، منسوبة لأعلى منتج = 100. */
    const eventByProduct = new Map();
    for (const row of productEventRows || []) {
      const id = String(row.productId);
      if (!eventByProduct.has(id)) eventByProduct.set(id, { cart: 0, whatsapp: 0 });
      const entry = eventByProduct.get(id);
      if (row.eventType === "add_to_cart") entry.cart = num(row, "events");
      if (row.eventType === "whatsapp_order") entry.whatsapp = num(row, "events");
    }
    const scored = (productViewRows || []).map(row => {
      const id = String(row.productId);
      const ev = eventByProduct.get(id) || { cart: 0, whatsapp: 0 };
      const views = num(row, "views");
      return { productId: id, views, viewers: num(row, "viewers"), cart: ev.cart, whatsapp: ev.whatsapp,
        raw: views + ev.cart * 6 + ev.whatsapp * 10 };
    });
    for (const [id, ev] of eventByProduct) {
      if (!scored.some(row => row.productId === id)) {
        scored.push({ productId: id, views: 0, viewers: 0, cart: ev.cart, whatsapp: ev.whatsapp, raw: ev.cart * 6 + ev.whatsapp * 10 });
      }
    }
    const maxRaw = Math.max(1, ...scored.map(row => row.raw));
    for (const row of scored) row.score = Math.round(row.raw / maxRaw * 100);
    scored.sort((a, b) => b.score - a.score || b.views - a.views);
    const whatsappTop = scored.filter(row => row.whatsapp > 0).sort((a, b) => b.whatsapp - a.whatsapp).slice(0, 8)
      .map(row => ({ productId: row.productId, whatsapp: row.whatsapp, views: row.views }));

    const cartVisitors30 = num(abandonedRows, "cartVisitors");
    const orderedVisitors30 = num(abandonedRows, "orderedVisitors");
    const abandoned = {
      cartVisitors: cartVisitors30,
      orderedVisitors: orderedVisitors30,
      abandonedVisitors: Math.max(0, cartVisitors30 - orderedVisitors30),
      whatsappVisitors: num(funnelCart, "visitors") ? undefined : undefined
    };
    delete abandoned.whatsappVisitors;

    /* توقع بكرة تقريبي: متوسط آخر 7 أيام كاملة مرجحًا بنفس يوم الأسبوع اللي فات. */
    const fullDays = (daily14 || []).filter(row => String(row.day) < today);
    const last7Full = fullDays.slice(-7);
    const avgOf = (rows, key) => rows.length ? rows.reduce((sum, row) => sum + num(row, key), 0) / rows.length : 0;
    const sameWeekday = fullDays.length >= 7 ? fullDays[fullDays.length - 7] : null;
    const forecastVisits = last7Full.length
      ? Math.round(avgOf(last7Full, "pageviews") * 0.7 + (sameWeekday ? num(sameWeekday, "pageviews") * 0.3 : avgOf(last7Full, "pageviews") * 0.3))
      : null;
    const ordersLast7 = comparisons.ordersWeek.now;
    const forecastOrders = last7Full.length ? Math.round(ordersLast7 / 7 * 10) / 10 : null;
    const bestToPost = scored.length && scored[0].views > 0 ? scored[0].productId : "";

    /* تقرير إمبارح للمساعد. */
    const yesterdayRow = byDay.get(yesterday) || { pageviews: 0, visitors: 0 };
    const dailyReport = {
      yesterdayVisits: yesterdayRow.pageviews,
      yesterdayVisitors: yesterdayRow.visitors,
      yesterdayOrders: comparisons.ordersToday.before,
      topProductId: scored.length ? scored[0].productId : "",
      bestHour: bestHour.views > 0 ? bestHour.hour : null
    };

    /* أحسن منتج لبوست النهاردة وملخص الأسبوع: درجة آخر 7 أيام بنفس ترجيح
       درجة المنتج، والمنتج اللي زياراته عليت فجأة بيكسب على طول. */
    const weekEvents = new Map();
    for (const row of weekEventRows || []) {
      const id = String(row.productId);
      if (!weekEvents.has(id)) weekEvents.set(id, { cart: 0, whatsapp: 0 });
      const entry = weekEvents.get(id);
      if (row.eventType === "add_to_cart") entry.cart = num(row, "events");
      if (row.eventType === "whatsapp_order") entry.whatsapp = num(row, "events");
    }
    const scored7 = (weekViewRows || []).map(row => {
      const id = String(row.productId);
      const ev = weekEvents.get(id) || { cart: 0, whatsapp: 0 };
      const views = num(row, "views");
      return { productId: id, views, cart: ev.cart, whatsapp: ev.whatsapp, raw: views + ev.cart * 6 + ev.whatsapp * 10 };
    });
    for (const [id, ev] of weekEvents) {
      if (!scored7.some(row => row.productId === id)) {
        scored7.push({ productId: id, views: 0, cart: ev.cart, whatsapp: ev.whatsapp, raw: ev.cart * 6 + ev.whatsapp * 10 });
      }
    }
    const maxRaw7 = Math.max(1, ...scored7.map(row => row.raw));
    for (const row of scored7) row.score = Math.round(row.raw / maxRaw7 * 100);
    scored7.sort((a, b) => b.score - a.score || b.views - a.views);
    const spikeAlert = alerts.find(alert => alert.kind === "product_spike");
    let bestPost = null;
    if (spikeAlert) {
      const row = scored7.find(item => item.productId === spikeAlert.productId) || scored.find(item => item.productId === spikeAlert.productId);
      bestPost = { productId: spikeAlert.productId, reason: "spike", todayViews: spikeAlert.todayViews,
        views7: row ? row.views : spikeAlert.todayViews, whatsapp7: row ? row.whatsapp : 0, cart7: row ? row.cart : 0,
        score: row ? row.score : 100 };
    } else if (scored7.length && scored7[0].raw > 0) {
      const top = scored7[0];
      bestPost = { productId: top.productId, reason: top.whatsapp > 0 ? "whatsapp" : "score",
        todayViews: 0, views7: top.views, whatsapp7: top.whatsapp, cart7: top.cart, score: top.score };
    }
    const ordersByDay = new Map((weekOrderDays || []).map(row => [String(row.day), num(row, "orders")]));
    let bestDay = null;
    for (const [day, row] of byDay) {
      if (day < from7 || day > today) continue;
      const candidate = { day, pageviews: row.pageviews, visitors: row.visitors, orders: ordersByDay.get(day) || 0 };
      if (!bestDay || candidate.pageviews > bestDay.pageviews) bestDay = candidate;
    }
    const weeklySummary = {
      visits7: sumDays(from7, today, "pageviews"),
      visitors7: sumDays(from7, today, "visitors"),
      orders7: comparisons.ordersWeek.now,
      bestDay,
      bestProduct: scored7.length && scored7[0].raw > 0
        ? { productId: scored7[0].productId, score: scored7[0].score, views7: scored7[0].views, whatsapp7: scored7[0].whatsapp, cart7: scored7[0].cart }
        : null
    };

    const fresh = num(newReturning, "fresh");
    const totalVisitors = num(newReturning, "total");
    const payload = {
      today, from30,
      duration: {
        collecting: num(duration30, "sessions") === 0,
        since: String((sessionSince && sessionSince.since) || ""),
        sessions: num(duration30, "sessions"),
        avgSec: Math.round(Number(duration30 && duration30.avgSec) || 0),
        todaySessions: num(durationToday, "sessions"),
        todayAvgSec: Math.round(Number(durationToday && durationToday.avgSec) || 0),
        productSessions: num(productDuration30, "sessions"),
        productAvgSec: Math.round(Number(productDuration30 && productDuration30.avgSec) || 0)
      },
      newReturning: { total: totalVisitors, fresh, returning: Math.max(0, totalVisitors - fresh) },
      viewedNotOrdered: (viewedNotOrdered || []).map(row => ({
        productId: String(row.productId), views: num(row, "views"), viewers: num(row, "viewers")
      })),
      hours, bestHour: bestHour.views > 0 ? bestHour : null,
      sources,
      funnel: {
        viewers: num(funnelViewers, "visitors"), views: num(funnelViewers, "views"),
        cartVisitors: num(funnelCart, "visitors"), cartAdds: num(funnelCart, "adds"),
        orderVisitors: num(funnelOrders, "visitors"), orders: num(funnelOrders, "orders")
      },
      comparisons,
      alerts,
      searchMisses: {
        collecting: num(searchMissSince, "total") === 0,
        since: String((searchMissSince && searchMissSince.since) || ""),
        rows: (searchMissRows || []).map(row => ({ term: String(row.term), searches: num(row, "searches"), visitors: num(row, "visitors") }))
      },
      productScores: scored.slice(0, 10),
      weakestScores: scored.filter(row => row.views >= 3).slice(-5).reverse(),
      whatsappTop,
      abandoned,
      forecast: { visits: forecastVisits, orders: forecastOrders, bestToPost, basedOnDays: last7Full.length },
      dailyReport,
      bestPost,
      weeklySummary,
      lastViews: (lastViewRows || []).map(row => ({
        productId: String(row.productId), lastDay: String(row.lastDay || ""), views90: num(row, "views90")
      })),
      viewsSince: String((viewsSince && viewsSince.since) || "")
    };
    await panelCacheWrite(db, cacheKey, payload, 120 * 1000);
    return json(payload);
  } catch (error) {
    console.error("Admin smart numbers failed:", safeErrorMessage(error));
    return json({ error: "تعذر تحميل الأرقام الذكية حاليًا." }, 503);
  }
}

/* منتج زياراته عليت فجأة النهاردة (5+ و3 أضعاف معدله) يبعت تنبيه مرة واحدة
   في اليوم على تليفون محمود بنفس OneSignal. لو مفيش مفتاح أو جهاز مفعّل،
   sendAdminPush بترجع من غير إرسال وبيتسجل السبب في push_logs. */
async function maybeSpikePush(env, productId, day) {
  const db = env && env.VISITS_DB;
  if (!db) return;
  const row = await db.prepare(
    "SELECT SUM(CASE WHEN visit_day = ? THEN 1 ELSE 0 END) AS todayViews, " +
    "SUM(CASE WHEN visit_day < ? THEN 1 ELSE 0 END) / 7.0 AS avgPrev " +
    "FROM product_views WHERE product_id = ? AND visit_day >= ?"
  ).bind(day, day, productId, shiftDayKey(day, -7)).first();
  const todayViews = Number(row && row.todayViews) || 0;
  const avgPrev = Number(row && row.avgPrev) || 0;
  if (todayViews < 5 || todayViews < 3 * Math.max(avgPrev, 1)) return;
  await ensurePushState(env);
  const marker = await db.prepare(
    "INSERT OR IGNORE INTO push_state(key, last_sent_at, pending) VALUES(?, 0, 0)"
  ).bind("spike:" + productId + ":" + day).run();
  if (marker.meta && marker.meta.changes === 0) return;
  const code = /^\d+$/.test(productId) ? "DL" + productId.padStart(8, "0") : productId;
  await sendAdminPush(env, {
    title: "\u{1F525} منتج زياراته عليت فجأة",
    body: "المنتج " + code + " اتشاف " + todayViews + " مرة النهاردة، أعلى بكتير من معدله. افتح الأرقام وشوفه.",
    url: SITE + "/admin#numbers",
    data: { kind: "product_spike", productId }
  });
}

let productViewsReady = false;
async function handleProductViewCount(request, env) {
  if (request.method === "OPTIONS") {
    return new Response(null, { status: 204, headers: visitCorsHeaders(request) });
  }
  if (!env.VISITS_DB) {
    return visitJson({ error: "Visit counter database binding VISITS_DB is missing." }, 503, request);
  }
  try {
    if (!productViewsReady) {
      await env.VISITS_DB.prepare(
        "CREATE TABLE IF NOT EXISTS product_views (visitor_id TEXT NOT NULL, product_id TEXT NOT NULL, visit_day TEXT NOT NULL, created_at TEXT NOT NULL, PRIMARY KEY (visitor_id, product_id, visit_day))"
      ).run();
      /* The table is keyed visitor-first, so COUNT by product scanned the
         whole table on every product view. This index makes it a lookup. */
      await env.VISITS_DB.prepare(
        "CREATE INDEX IF NOT EXISTS idx_product_views_product_day ON product_views(product_id, visit_day)"
      ).run();
      productViewsReady = true;
    }

    if (request.method === "POST") {
      /* One row per browser, product and Cairo day, plus same-origin, so this cannot be
         used to spend the shared D1 row-write budget the catalogue cache depends on. */
      const origin = request.headers.get("Origin") || "";
      const self = new URL(request.url).origin;
      if (origin && origin !== self) return visitJson({ error: "Forbidden" }, 403, request);
      let body;
      try { body = await request.json(); }
      catch { return visitJson({ error: "Invalid JSON." }, 400, request); }
      if (await analyticsExcludedRequest(request, env, body)) return visitJson({ ok: true, skipped: true }, 200, request);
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
      const inserted = await env.VISITS_DB.prepare(
        "INSERT OR IGNORE INTO product_views (visitor_id, product_id, visit_day, created_at) VALUES (?, ?, ?, ?)"
      ).bind(visitorId, productId, day, new Date().toISOString()).run();
      /* تنبيه التليفون لو زيارات منتج عليت فجأة: مرة واحدة في اليوم لكل منتج،
         بنفس بنية OneSignal بتاعة تنبيه الطلب الجديد. الفشل هنا ما يوقعش المشاهدة. */
      if (inserted.meta && inserted.meta.changes > 0) {
        try { await maybeSpikePush(env, productId, day); } catch (_) {}
      }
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




/* GET /api/product-interest — «اتشاف كام مرة وسألوا عليه كام» على الكارت وصفحة
   المنتج. أرقام حقيقية بس: المشاهدات من product_views آخر 30 يوم (زائر واحد
   في اليوم لكل منتج) و«سألوا عليه» من ضغطات واتساب whatsapp_ask (زائر واحد
   في اليوم). الرقم الصغير ما بيطلعش من السيرفر أصلًا: مشاهدات أقل من 15
   وسؤال أقل من 3 بيتحجبوا، فالكارت ما يبانش ضعيف. النتيجة كلها بتتخزن
   في panel_cache نص ساعة، فالحمل استعلامين محدودين بـ30 يوم كل نص ساعة
   مهما كان عدد الزوار. */
async function handleProductInterest(request, env) {
  const json = (data, status) => new Response(JSON.stringify(data), {
    status: status || 200,
    headers: { "content-type": "application/json; charset=utf-8", "cache-control": "public, max-age=300, s-maxage=900" }
  });
  const db = env && env.VISITS_DB;
  if (!db) return json({ items: [] });
  try {
    await ensureNumberTables(db);
    const today = cairoDayKey(new Date());
    const cacheKey = "interest:30d:" + today;
    const cached = await panelCacheRead(db, cacheKey);
    if (cached) return json(cached);
    await ensureAnalyticsTables(env);
    try {
      await db.prepare("CREATE TABLE IF NOT EXISTS product_views (visitor_id TEXT NOT NULL, product_id TEXT NOT NULL, visit_day TEXT NOT NULL, created_at TEXT NOT NULL, PRIMARY KEY (visitor_id, product_id, visit_day))").run();
      await db.prepare("CREATE INDEX IF NOT EXISTS idx_product_views_product_day ON product_views(product_id, visit_day)").run();
      await db.prepare("CREATE INDEX IF NOT EXISTS idx_store_events_product_type_day ON store_events(product_id, event_type, visit_day)").run();
    } catch (_) {}
    const from30 = shiftDayKey(today, -29);
    const [viewsResult, askedResult] = await Promise.all([
      db.prepare("SELECT product_id AS productId, COUNT(*) AS views FROM product_views WHERE visit_day >= ? GROUP BY product_id HAVING views >= 15 ORDER BY views DESC LIMIT 300").bind(from30).all(),
      db.prepare("SELECT product_id AS productId, COUNT(DISTINCT visitor_id || '|' || visit_day) AS asked FROM store_events WHERE event_type = 'whatsapp_ask' AND product_id <> '' AND visit_day >= ? GROUP BY product_id HAVING asked >= 3 ORDER BY asked DESC LIMIT 300").bind(from30).all()
    ]);
    const byId = new Map();
    for (const row of viewsResult.results || []) {
      byId.set(String(row.productId), { productId: String(row.productId), views: Number(row.views) || 0, asked: 0 });
    }
    for (const row of askedResult.results || []) {
      const id = String(row.productId);
      const entry = byId.get(id) || { productId: id, views: 0, asked: 0 };
      entry.asked = Number(row.asked) || 0;
      byId.set(id, entry);
    }
    const payload = { items: [...byId.values()] };
    await panelCacheWrite(db, cacheKey, payload, 30 * 60 * 1000);
    return json(payload);
  } catch (error) {
    console.error("Product interest failed:", safeErrorMessage(error));
    return json({ items: [] });
  }
}

/* Clears the edge copy of the catalogue and rebuilds it from products.json.
   Shared by the product-save endpoint and by the purge endpoint the admin panel calls
   after a delete, a bulk price change, a CSV import or a category rename: those used to
   bump storeMeta only, so /api/catalog kept serving the old copy for up to ten minutes
   and a deleted product stayed visible in the shop and in the sitemap. */
async function purgeAndRebuildCatalog(env, url) {
  const cache = caches.default;
  /* Every key the catalogue can be cached under. The public endpoint stores its copy under
     the versioned key below (see the /api/catalog handler), which this list used to miss: a
     purge cleared the others and the shop kept serving the old catalogue from the versioned
     entry, so a price change or a deleted product still showed. */
  const keys = [
    new Request(url.origin + CATALOG_PUBLIC_KEY),
    new Request(url.origin + CATALOG_PUBLIC_VERSION_KEY),
    new Request(url.origin + CATALOG_PUBLIC_STALE_KEY),
    new Request(SITE + CATALOG_FRESH_KEY)
  ];
  /* Clear first, then rebuild: loadProducts writes the fresh catalog back into these
     same keys, so deleting afterwards would throw the rebuild away. */
  const cleared = await Promise.all(keys.map(key =>
    cache.delete(key).then(() => true).catch(error => {
      console.warn("Catalog cache clear failed", safeErrorMessage(error));
      return false;
    })
  ));
  let catalogCount = null;
  let rebuildError = null;
  let d1WriteError = null;
  let rev = 0;
  try {
    /* The repository file is the catalogue, and the GitHub read is current the moment the
       panel's commit lands. The deployed copy of products.json is up to a minute behind it,
       and rebuilding from that copy used to write the old prices back into D1 for the whole
       trust window: a bulk change or a delete looked applied in the panel while the shop kept
       the old numbers. Read the commit, publish that, and leave D1 alone if the read fails. */
    const stored = await readCatalogFromGitHub(env);
    const products = stored.products.filter(item => item && String(item.name || "").trim());
    products.sort((a,b) => String(a.name).localeCompare(String(b.name), "ar"));
    catalogCount = products.length;
    const published = await publishCatalogSnapshot(env, products, url.origin);
    d1WriteError = published.d1WriteError;
    rev = published.rev || 0;
  } catch (error) {
    rebuildError = safeErrorMessage(error);
    console.warn("Catalog rebuild failed", rebuildError);
  }
  /* Report the state of the D1 fast copy too: if it could not be written (quota), the
     owner should be able to see that from the panel instead of guessing. */
  let d1 = {cached:false, products:0, syncedAt:0};
  try {
    const cached = await readD1Catalog(env);
    if (cached) d1 = {cached:true, products:cached.products.length, syncedAt:cached.syncedAt};
  } catch (_) {}
  return {cleared: cleared.filter(Boolean).length, catalogCount, rebuildError, rev, d1, d1WriteError, source: rebuildError ? "failed" : "github", sourceError: rebuildError};
}

/* POST /api/admin/catalog-purge - owner only. Called by the admin panel after any
   catalogue change that is not a single product save. */
async function handleAdminCatalogPurge(request, env, url) {
  const json = (data, status=200) => new Response(JSON.stringify(data), {status, headers:{"content-type":"application/json; charset=utf-8","cache-control":"no-store"}});
  if (request.method !== "POST") return json({error:"Method not allowed"},405);
  const auth = await adminEmailFromRequest(request);
  if (auth.error) return json({error: auth.error}, auth.status || 401);
  let body = {};
  try { body = await request.json(); } catch (_) { body = {}; }
  /* The catalogue the shop serves is products.json in the repository, so a change made in the
     panel has to be committed there before the caches are rebuilt. Firestore is still where
     the panel writes; this mirrors it into the file. If either side fails the caches are still
     rebuilt from the catalogue the shop already has, and the failure is reported to the panel
     instead of being swallowed. */
  /* products.json in the repository is the source of truth. Firestore is a best-effort
     mirror written after the commit, so it must never be copied back over the file: a stale
     Firestore copy used to be committed from here ("Catalogue update from the admin panel")
     and rolled back prices that were already committed. This route now only clears the cache
     keys and rebuilds them from the repository file. Deletes reach the file through
     /api/admin/catalog-update, which the panel calls first. */
  try {
    const result = await purgeAndRebuildCatalog(env, url);
    return json(Object.assign({ok:true, fileUpdated:false, fileError:null, commitSha:null, commitUrl:null}, result), 200);
  } catch (error) {
    console.error("Admin catalog purge failed", safeErrorMessage(error));
    return json({error:"تعذر تحديث كتالوج المتجر."}, 503);
  }
}

/* POST /api/admin/github-token - owner only. Stores the token the catalogue commits use, in
   the same app_secrets table as the OneSignal key, so the token never has to live in the
   repository. The token is checked against GitHub before the call reports success. */
async function handleAdminGithubToken(request, env) {
  const json = (data, status=200) => new Response(JSON.stringify(data), {status, headers:{"content-type":"application/json; charset=utf-8","cache-control":"no-store"}});
  if (request.method !== "POST") return json({error:"Method not allowed"},405);
  const auth = await adminEmailFromRequest(request);
  if (auth.error) return json({error: auth.error}, auth.status || 401);
  if (!env || !env.VISITS_DB) return json({error:"Storage unavailable."},503);
  let body;
  try { body = await request.json(); } catch (_) { return json({error:"بيانات غير صالحة."},400); }
  const token = String(body && body.token || "").trim();
  if (!token) return json({error:"التوكن مطلوب."},400);
  try {
    await env.VISITS_DB.prepare("CREATE TABLE IF NOT EXISTS app_secrets (key TEXT PRIMARY KEY, value TEXT NOT NULL, updated_at INTEGER NOT NULL)").run();
    await env.VISITS_DB.prepare("INSERT INTO app_secrets(key, value, updated_at) VALUES('github_token', ?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at").bind(token, Date.now()).run();
  } catch (error) {
    console.error("GitHub token store failed", safeErrorMessage(error));
    return json({error:"تعذر حفظ التوكن."},503);
  }
  let check = {ok:false};
  try {
    const response = await fetch("https://api.github.com/repos/" + GITHUB_OWNER + "/" + GITHUB_REPO, {headers:Object.assign({"authorization":"Bearer " + token}, GITHUB_HEADERS)});
    check = {ok:response.ok, status:response.status};
  } catch (error) {
    check = {ok:false, error:safeErrorMessage(error)};
  }
  return json({ok:true, tokenLength:token.length, github:check}, 200);
}

/* POST /api/admin/catalog-update - owner only. Deletes and bulk changes go through the file
   first, exactly like a single save: patch products.json, commit it, publish it. Firestore is
   updated by the panel afterwards, best-effort, so a Firestore quota can never block the
   change or roll it back. Body: { patches:[{id, fields:{…}}], deletes:[id,…], message:"…" } */
async function handleAdminCatalogUpdate(request, env, url) {
  const json = (data, status=200) => new Response(JSON.stringify(data), {status, headers:{"content-type":"application/json; charset=utf-8","cache-control":"no-store"}});
  if (request.method !== "POST") return json({error:"Method not allowed"},405);
  const auth = await adminEmailFromRequest(request);
  if (auth.error) return json({error: auth.error}, auth.status || 401);
  let body;
  try { body = await request.json(); } catch (_) { return json({error:"بيانات غير صالحة."},400); }
  const patches = Array.isArray(body && body.patches) ? body.patches : [];
  const deletes = Array.isArray(body && body.deletes) ? body.deletes.map(String) : [];
  if (!patches.length && !deletes.length) return json({error:"مفيش تغيير مطلوب."},400);
  try {
    const stored = await readCatalogFromGitHub(env);
    const byId = new Map(stored.products.map(function (item) { return [String(item._docId || item.id), item]; }));
    let changed = 0;
    const unsupported = new Set();
    for (const patch of patches) {
      const target = byId.get(String(patch && patch.id));
      if (!target) continue;
      const fields = patch && patch.fields && typeof patch.fields === "object" ? patch.fields : {};
      let applied = 0;
      for (const key of Object.keys(fields)) {
        if (CATALOGUE_PATCH_FIELDS.indexOf(key) === -1) { unsupported.add(key); continue; }
        target[key] = fields[key];
        applied++;
      }
      /* A patch whose every field was refused is not a change: reporting ok there would tell
         the panel a save landed when nothing was written. */
      if (!applied) continue;
      target.updatedAt = new Date().toISOString();
      changed++;
    }
    let products = stored.products;
    if (deletes.length) {
      const before = products.length;
      products = products.filter(function (item) { return deletes.indexOf(String(item._docId || item.id)) === -1; });
      changed += before - products.length;
    }
    if (!changed) return json({error: unsupported.size ? ("حقل غير مدعوم: " + Array.from(unsupported).join(", ")) : "مفيش منتج مطابق في الملف."}, unsupported.size ? 400 : 404);
    products = products.filter(function (item) { return item && String(item.name || "").trim(); });
    products.sort(function (a,b) { return String(a.name).localeCompare(String(b.name), "ar"); });
    const commit = await commitCatalogFile(env, products, String(body.message || "Catalogue update").slice(0, 120));
    const result = await publishCatalogSnapshot(env, products, url);
    return json({ok:true, changed, commitSha:commit.sha, commitUrl:commit.url, catalogCount:result.catalogCount},200);
  } catch (error) {
    console.error("Admin catalog update failed", safeErrorMessage(error));
    return json({error:"تعذر تحديث كتالوج المتجر: " + safeErrorMessage(error)},502);
  }
}

/* ---------- catalogue backups ----------
   A saved version of the catalogue lives in D1, not in Firestore. The Firestore write
   allowance runs out on a heavy day, and a backup has to work on the worst day, not the best
   one. D1 also means the phone never uploads or downloads the whole catalogue: it asks for a
   save, a list, or a restore, and the worker moves the bytes. */
const BACKUP_ROW_MAX = 400000;
const BACKUP_KEEP = 60;

async function ensureBackupStore(env) {
  if (!env || !env.VISITS_DB) throw new Error("Storage unavailable");
  await env.VISITS_DB.prepare("CREATE TABLE IF NOT EXISTS catalogue_backups (id TEXT PRIMARY KEY, saved_at INTEGER NOT NULL, count INTEGER NOT NULL, parts INTEGER NOT NULL, label TEXT)").run();
  await env.VISITS_DB.prepare("CREATE TABLE IF NOT EXISTS catalogue_backup_parts (backup_id TEXT NOT NULL, idx INTEGER NOT NULL, chunk TEXT NOT NULL, PRIMARY KEY (backup_id, idx))").run();
  return env.VISITS_DB;
}

async function writeCatalogueBackup(env, products, label) {
  const db = await ensureBackupStore(env);
  const id = "pb" + Date.now() + "-" + Math.random().toString(36).slice(2, 7);
  const json = JSON.stringify(products);
  const chunks = [];
  for (let start = 0; start < json.length; start += BACKUP_ROW_MAX) chunks.push(json.slice(start, start + BACKUP_ROW_MAX));
  const savedAt = Date.now();
  const statements = [
    db.prepare("INSERT INTO catalogue_backups (id, saved_at, count, parts, label) VALUES (?, ?, ?, ?, ?)")
      .bind(id, savedAt, products.length, chunks.length, String(label || "").slice(0, 80))
  ];
  chunks.forEach((chunk, index) => {
    statements.push(db.prepare("INSERT INTO catalogue_backup_parts (backup_id, idx, chunk) VALUES (?, ?, ?)").bind(id, index, chunk));
  });
  await db.batch(statements);
  /* Old versions are dropped so the store cannot grow without end; the newest stay. */
  try {
    const old = await db.prepare("SELECT id FROM catalogue_backups ORDER BY saved_at DESC LIMIT 200 OFFSET ?").bind(BACKUP_KEEP).all();
    for (const row of (old && old.results) || []) {
      await db.batch([
        db.prepare("DELETE FROM catalogue_backup_parts WHERE backup_id = ?").bind(row.id),
        db.prepare("DELETE FROM catalogue_backups WHERE id = ?").bind(row.id)
      ]);
    }
  } catch (_) {}
  return {id, savedAt, count: products.length, label: String(label || "").slice(0, 80)};
}

async function readCatalogueBackup(env, id) {
  const db = await ensureBackupStore(env);
  const rows = await db.prepare("SELECT idx, chunk FROM catalogue_backup_parts WHERE backup_id = ? ORDER BY idx ASC").bind(id).all();
  const parts = (rows && rows.results) || [];
  if (!parts.length) throw new Error("النسخة دي مش موجودة.");
  const parsed = JSON.parse(parts.map(row => String(row.chunk || "")).join(""));
  if (!Array.isArray(parsed) || !parsed.length) throw new Error("النسخة دي فاضية.");
  return parsed;
}

async function listCatalogueBackups(env) {
  const db = await ensureBackupStore(env);
  const rows = await db.prepare("SELECT id, saved_at, count, label FROM catalogue_backups ORDER BY saved_at DESC LIMIT 100").all();
  return ((rows && rows.results) || []).map(row => ({
    id: String(row.id),
    savedAt: new Date(Number(row.saved_at) || 0).toISOString(),
    count: Number(row.count) || 0,
    label: String(row.label || "")
  }));
}

/* Turns a saved list into the catalogue the shop serves: a product in the version replaces
   the one with the same id, a product that no longer exists comes back, and products added
   after the version was saved are left alone. Returns the merged list and what changed. */
function mergeCatalogueBackup(current, saved) {
  const byId = new Map(current.map(function (item) { return [String(item._docId || item.id), item]; }));
  const seen = new Set();
  let added = 0, updated = 0, unchanged = 0;
  for (const item of saved) {
    if (!item || typeof item !== "object" || Array.isArray(item)) continue;
    const id = String(item._docId || item.id || "").trim();
    if (!id || id.length > 80) continue;
    if (seen.has(id)) continue;
    seen.add(id);
    const product = {};
    for (const key of Object.keys(item)) {
      if (key === "__proto__" || key === "constructor" || key === "prototype") continue;
      const value = item[key];
      if (value === undefined || typeof value === "function") continue;
      product[key] = value;
    }
    product.id = item.id == null || item.id === "" ? id : item.id;
    product._docId = id;
    if (!String(product.name || "").trim()) continue;
    const existing = byId.get(id);
    if (existing && catalogFingerprint([existing]) === catalogFingerprint([product])) { unchanged++; continue; }
    product.updatedAt = new Date().toISOString();
    if (existing) updated++; else added++;
    byId.set(id, product);
  }
  const products = Array.from(byId.values())
    .filter(function (item) { return item && String(item.name || "").trim(); })
    .sort(function (a, b) { return String(a.name).localeCompare(String(b.name), "ar"); });
  return {products, added, updated, unchanged};
}

/* GET /api/admin/catalog-backup - the saved versions, newest first. */
/* POST /api/admin/catalog-backup - {action:"save"|"restore"|"delete", id?}. A save snapshots
   products.json as committed in the repository; a restore puts a saved version back with one
   commit, after saving the version that is live right now. */
async function handleAdminCatalogBackup(request, env, url) {
  const json = (data, status=200) => new Response(JSON.stringify(data), {status, headers:{"content-type":"application/json; charset=utf-8","cache-control":"no-store"}});
  const auth = await adminEmailFromRequest(request);
  if (auth.error) return json({error: auth.error}, auth.status || 401);
  try {
    if (request.method === "GET") {
      return json({ok:true, backups: await listCatalogueBackups(env)}, 200);
    }
    if (request.method !== "POST") return json({error:"Method not allowed"},405);
    let body = {};
    try { body = await request.json(); } catch (_) { body = {}; }
    const action = String(body && body.action || "save");
    if (action === "save") {
      const stored = await readCatalogFromGitHub(env);
      const products = stored.products.filter(function (item) { return item && String(item.name || "").trim(); });
      if (!products.length) return json({error:"الكتالوج فاضي، مفيش حاجة تتحفظ."},400);
      const record = await writeCatalogueBackup(env, products, body && body.label);
      return json({ok:true, backup: record, backups: await listCatalogueBackups(env)}, 200);
    }
    if (action === "delete") {
      const id = String(body && body.id || "").trim();
      if (!id) return json({error:"النسخة مش محددة."},400);
      const db = await ensureBackupStore(env);
      await db.batch([
        db.prepare("DELETE FROM catalogue_backup_parts WHERE backup_id = ?").bind(id),
        db.prepare("DELETE FROM catalogue_backups WHERE id = ?").bind(id)
      ]);
      return json({ok:true, deleted:id, backups: await listCatalogueBackups(env)}, 200);
    }
    if (action === "restore") {
      const id = String(body && body.id || "").trim();
      if (!id) return json({error:"النسخة مش محددة."},400);
      const saved = await readCatalogueBackup(env, id);
      const stored = await readCatalogFromGitHub(env);
      const current = stored.products.filter(function (item) { return item && String(item.name || "").trim(); });
      const merged = mergeCatalogueBackup(current, saved);
      if (!merged.added && !merged.updated) {
        return json({ok:true, added:0, updated:0, unchanged:merged.unchanged, catalogCount:merged.products.length, noChange:true}, 200);
      }
      /* The version that is live now is saved before anything is overwritten, so a restore
         that turns out wrong can be undone with the same button. */
      try {
        await writeCatalogueBackup(env, current, "قبل الاسترجاع");
      } catch (error) {
        return json({error:"مقدرتش أحفظ نسخة من الوضع الحالي، فمكمّلتش الاسترجاع."},503);
      }
      const commit = await commitCatalogFile(env, merged.products, ("Restore catalogue from backup " + id).slice(0, 120));
      const published = await publishCatalogSnapshot(env, merged.products, url);
      return json({ok:true, added:merged.added, updated:merged.updated, unchanged:merged.unchanged,
        catalogCount:published.catalogCount, commitSha:commit.sha, commitUrl:commit.url,
        rev:published.rev || 0, d1WriteError:published.d1WriteError || null}, 200);
    }
    return json({error:"إجراء غير معروف."},400);
  } catch (error) {
    console.error("Admin catalog backup failed", safeErrorMessage(error));
    return json({error:"تعذر تنفيذ الطلب: " + safeErrorMessage(error)}, 502);
  }
}

/* POST /api/admin/product-image - owner only. An uploaded product image becomes a real file in
   the repository (assets/products/<imageId>.webp) plus a copy in the D1 image store, so the
   storefront's static URL keeps working and no upload depends on Firestore. DELETE ?id=…
   removes both again, for a save that failed after the upload. */
async function githubPutFile(env, path, bytes, message) {
  const token = await githubToken(env);
  if (!token) throw new Error("GitHub token is not configured");
  const headers = Object.assign({"authorization":"Bearer " + token}, GITHUB_HEADERS);
  const fileUrl = "https://api.github.com/repos/" + GITHUB_OWNER + "/" + GITHUB_REPO + "/contents/" + path;
  let sha = "";
  const current = await fetch(fileUrl + "?ref=" + GITHUB_BRANCH, {headers});
  if (current.ok) {
    const meta = await current.json().catch(function () { return {}; });
    sha = String(meta && meta.sha || "");
  } else if (current.status !== 404) {
    throw new Error("GitHub file read returned " + current.status);
  }
  const body = {message:String(message || "Update file").slice(0,120), branch:GITHUB_BRANCH, content:base64FromBytes(bytes)};
  if (sha) body.sha = sha;
  const put = await fetch(fileUrl, {method:"PUT", headers:Object.assign({"content-type":"application/json"}, headers), body:JSON.stringify(body)});
  if (!put.ok) {
    const detail = await put.text().catch(function () { return ""; });
    throw new Error("GitHub commit returned " + put.status + (detail ? " " + String(detail).replace(/\s+/g, " ").slice(0, 160) : ""));
  }
  const payload = await put.json().catch(function () { return {}; });
  return {sha:String(payload && payload.commit && payload.commit.sha || "")};
}
async function handleAdminProductImage(request, env) {
  const json = (data, status=200) => new Response(JSON.stringify(data), {status, headers:{"content-type":"application/json; charset=utf-8","cache-control":"no-store"}});
  const auth = await adminEmailFromRequest(request);
  if (auth.error) return json({error: auth.error}, auth.status || 401);
  const url = new URL(request.url);
  const clearImageCache = async function (id) {
    try {
      const cache = caches.default;
      await cache.delete(new Request(url.origin + "/img/" + encodeURIComponent(id), {method:"GET"}));
      await cache.delete(new Request(url.origin + "/fb-product-image?id=" + encodeURIComponent(id), {method:"GET"}));
    } catch (_) {}
  };
  if (request.method === "DELETE") {
    const id = String(url.searchParams.get("id") || "").trim();
    if (!/^[A-Za-z0-9_-]{1,120}$/.test(id)) return json({error:"رقم الصورة غير صالح."},400);
    try {
      const token = await githubToken(env);
      const headers = Object.assign({"authorization":"Bearer " + token}, GITHUB_HEADERS);
      const fileUrl = "https://api.github.com/repos/" + GITHUB_OWNER + "/" + GITHUB_REPO + "/contents/" + PRODUCT_IMAGE_PATH_PREFIX + id + ".webp";
      const current = await fetch(fileUrl + "?ref=" + GITHUB_BRANCH, {headers});
      if (current.ok) {
        const meta = await current.json().catch(function () { return {}; });
        await fetch(fileUrl, {method:"DELETE", headers:Object.assign({"content-type":"application/json"}, headers), body:JSON.stringify({message:"Remove image " + id, branch:GITHUB_BRANCH, sha:String(meta && meta.sha || "")})});
      }
    } catch (error) { console.warn("Image file delete skipped", safeErrorMessage(error)); }
    try { await deleteProductImageStore(env, id); } catch (error) { console.warn("Image store delete skipped", safeErrorMessage(error)); }
    await clearImageCache(id);
    return json({ok:true, id:id, deleted:true},200);
  }
  if (request.method !== "POST") return json({error:"Method not allowed"},405);
  let body;
  try { body = await request.json(); } catch (_) { return json({error:"بيانات غير صالحة."},400); }
  const id = String(body && body.id || "").trim();
  const dataUrl = String(body && body.dataUrl || "");
  if (!/^[A-Za-z0-9_-]{1,120}$/.test(id)) return json({error:"رقم الصورة غير صالح."},400);
  const match = dataUrl.match(/^data:image\/(webp|jpeg|png);base64,([A-Za-z0-9+/=]+)$/);
  if (!match) return json({error:"بيانات الصورة غير صالحة."},400);
  if (dataUrl.length > 2000000) return json({error:"الصورة أكبر من المسموح."},413);
  const bytes = bytesFromBase64(match[2]);
  try {
    const commit = await githubPutFile(env, PRODUCT_IMAGE_PATH_PREFIX + id + ".webp", bytes, "Add image " + id);
    try { await writeProductImageStore(env, id, "image/" + match[1], match[2]); } catch (error) { console.warn("Image store write skipped", safeErrorMessage(error)); }
    await clearImageCache(id);
    return json({ok:true, id:id, url:"/assets/products/" + encodeURIComponent(id) + ".webp", commitSha:commit.sha},200);
  } catch (error) {
    console.error("Product image upload failed", safeErrorMessage(error));
    return json({error:"تعذر رفع الصورة: " + safeErrorMessage(error)},502);
  }
}

/* GET/POST /api/admin/product-price — owner only. The storefront product page asks
   here before it ever shows the price field, and saving re-verifies the same
   Firebase admin session on the server; hiding the field is never the security.
   POST body: {id, price} with price a positive number, or null to clear it back
   to «السعر عند الاستفسار». Only the price field of that one product changes,
   through the same commit + publish path as a panel save, so the customer sees
   the real price (and the merchant feed picks it up) right after saving. */
async function handleAdminProductPrice(request, env, url) {
  const json = (data, status=200) => new Response(JSON.stringify(data), {status, headers:{"content-type":"application/json; charset=utf-8","cache-control":"no-store"}});
  const auth = await adminEmailFromRequest(request);
  if (auth.error) return json({error: auth.error}, auth.status || 401);
  /* A valid Firebase token for one of the two allow-listed admin emails is the
     same authorization the panel itself uses. Requiring emailVerified here made
     a signed-in owner look signed out on the product page when his password
     account had not been marked verified. */
  if (request.method === "GET") return json({ok:true, admin:true});
  if (request.method !== "POST") return json({error:"Method not allowed"}, 405);
  let body;
  try { body = await request.json(); } catch (_) { return json({error:"بيانات غير صالحة."}, 400); }
  const id = String(body && body.id || "").trim();
  if (!id || id.length > 120) return json({error:"رقم المنتج غير صالح."}, 400);
  let price = null;
  if (body.price !== null && body.price !== "" && body.price !== undefined) {
    price = Number(String(body.price).replace(/[٠-٩]/g, c => "٠١٢٣٤٥٦٧٨٩".indexOf(c)).replace(/,/g, ""));
    if (!isFinite(price) || price <= 0 || price > 10000000) return json({error:"اكتب سعر صحيح أكبر من صفر."}, 400);
    price = Math.round(price);
  }
  try {
    const stored = await readCatalogFromGitHub(env);
    const target = stored.products.find(item => String(item._docId || item.id) === id || String(item.id) === id);
    if (!target) return json({error:"المنتج مش موجود."}, 404);
    target.price = price === null ? "السعر عند الاستفسار" : String(price);
    target.updatedAt = new Date().toISOString();
    const products = stored.products.filter(item => item && String(item.name || "").trim());
    products.sort((a,b) => String(a.name).localeCompare(String(b.name), "ar"));
    const commit = await commitCatalogFile(env, products, "Set price " + id + ": " + (price === null ? "on request" : price + " EGP"));
    const result = await publishCatalogSnapshot(env, products, url.origin || url);
    return json({ok:true, id, price, commitSha:commit.sha, catalogCount:result.catalogCount}, 200);
  } catch (error) {
    console.error("Admin product price failed", safeErrorMessage(error));
    return json({error:"تعذر حفظ السعر: " + safeErrorMessage(error)}, 502);
  }
}

async function handleAdminCatalogProduct(request, env, url) {
  const json = (data, status=200) => new Response(JSON.stringify(data), {status, headers:{"content-type":"application/json; charset=utf-8","cache-control":"no-store"}});
  if (request.method !== "POST") return json({error:"Method not allowed"},405);
  const authHeader = request.headers.get("Authorization") || "";
  const tokenMatch = authHeader.match(/^Bearer\s+(.+)$/i);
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
    /* The shop is served from products.json in the repository, so a save has to become a
       commit to that file. The product in this request is the whole record, so no Firestore
       read is needed: patch the file, commit it, and only then publish the new catalogue.
       A commit that fails is reported as a failed save, never as a quiet success. */
    const stored = await readCatalogFromGitHub(env);
    const docId = String(product._docId || product.id || id);
    const entry = Object.assign({}, product, {_docId:docId});
    const index = stored.products.findIndex(item => String(item._docId || item.id) === docId);
    /* A new product must not land on an id that already exists, and two products with the same
       name and brand must not both be saved. Both checks run against the file the commit is
       about to change, so a panel holding a stale copy cannot get past them. */
    if (body.expectNew === true && index >= 0) {
      return json({error:"رقم المنتج ده مستخدم بالفعل. جرّب الحفظ تاني.", code:"id-taken"}, 409);
    }
    const duplicateOf = stored.products.find(function (item, position) {
      return position !== index &&
        catalogueNameKey(item.name) === catalogueNameKey(product.name) &&
        catalogueNameKey(item.brand) === catalogueNameKey(product.brand);
    });
    if (duplicateOf) {
      return json({error:"فيه منتج بنفس الاسم والماركة بالفعل. افتحه وعدّله بدل ما تضيفه تاني.", code:"duplicate", productId:String(duplicateOf._docId || duplicateOf.id || "")}, 409);
    }
    if (index >= 0) stored.products[index] = Object.assign({}, stored.products[index], entry);
    else stored.products.push(entry);
    const products = stored.products.filter(item => item && String(item.name || "").trim());
    products.sort((a,b) => String(a.name).localeCompare(String(b.name), "ar"));
    const commit = await commitCatalogFile(env, products, "Save product " + docId + ": " + String(product.name || "").slice(0, 60));
    const result = await publishCatalogSnapshot(env, products, url);
    return json({ok:true, productId:docId, commitSha:commit.sha, commitUrl:commit.url, catalogCount:result.catalogCount, cleared:result.cleared, d1WriteError:result.d1WriteError},200);
  } catch (error) {
    console.error("Admin catalog commit failed", safeErrorMessage(error));
    return json({error:"تعذر نشر المنتج في المتجر: " + safeErrorMessage(error)},502);
  }
}

/* ---------------- /api/import-product-link ----------------
   Pulls a product from a company product page, translates it to Arabic and returns clean JSON.
   Kept in its own scope so none of its helpers collide with the helpers above.
   Why here: this project deploys with _worker.js (Pages advanced mode), and Cloudflare ignores
   the /functions directory entirely when _worker.js exists. A route must live in this file. */
let handleTranslateProductRequest = null;

const handleImportProductLink = (() => {
/* POST /api/translate-product — ترجمة عربي لبيانات المنتج اللي في الفورم، طلب واحد بس.
   Body: { name, description, specs, categories? } */
handleTranslateProductRequest = async function (request, env) {
  const out = (data, status) => new Response(JSON.stringify(data), {status: status || 200, headers:{"content-type":"application/json; charset=utf-8","cache-control":"no-store"}});
  if (request.method !== "POST") return out({ ok:false, error:"الطلب غير مدعوم." }, 405);
  const auth = await adminEmailFromRequest(request);
  if (auth && auth.error) return out({ ok:false, error:"سجّل الدخول بحساب إدارة المتجر أولًا." }, auth.status || 401);
  let payload = null;
  try { payload = await request.json(); } catch (error) { return out({ ok:false, error:"صيغة الطلب غير صحيحة." }, 400); }
  const name = String((payload && payload.name) || "").trim().slice(0, 300);
  const description = String((payload && payload.description) || "").trim().slice(0, 2500);
  const rawSpecs = String((payload && payload.specs) || "").trim().slice(0, 3000);
  if (!name && !description && !rawSpecs) return out({ ok:false, error:"مفيش نص يترجم. اكتب الاسم أو الوصف الأول." }, 400);
  const specs = rawSpecs.split("\n").map(function (line) {
    const text = line.trim();
    if (!text) return null;
    const split = /^([^:：]{1,60})[:：]\s*(.+)$/.exec(text);
    return split ? { label: split[1].trim(), value: split[2].trim() } : { label: "", value: text };
  }).filter(Boolean).slice(0, 20);
  const started = Date.now();
  const translated = await translateProductViaAi({ name: name, brand:"", description: description, specs: specs }, env);
  if (!translated.ok) return out({ ok:false, error: translated.error || AI_BUSY_MESSAGE, status: translated.status || 0 }, 502);
  return out({
    ok: true,
    ms: Date.now() - started,
    provider: translated.provider,
    product: {
      nameArabic: translated.nameArabic,
      descriptionArabic: translated.descriptionArabic,
      specsArabic: translated.specsArabic
    }
  }, 200);
}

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
const MAX_PASTE = 3000000;
const PASTE_BASE = "https://pasted.invalid/";
/* كتالوج أو داتاشيت بيوصل كـPDF. الحد 6 ميجا لأن موديل القراءة بيرفض أكبر من كده،
   وأي ملف أكبر بيتقاله عليه صريح بدل ما الطلب يفشل من غير سبب مفهوم. */
const PDF_MAX_BYTES = 6000000;
// The keyless Google endpoint rejects a browser user agent (429), so this sends a
// plain client user agent and reads the answer as a tool.
const GOOGLE_UA = "curl/8.5.0";
const GOOGLE_CHROME_BASE = "https://clients5.google.com/translate_a/t?client=dict-chrome-ex&sl=auto&tl=ar&q=";
const GOOGLE_GTX_BASE = "https://translate.googleapis.com/translate_a/single?client=gtx&sl=auto&tl=ar&dt=t&q=";
const MAX_REDIRECTS = 5;
const TIMEOUT_MS = 12000;
const UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36";
const FIREBASE_WEB_API_KEY = "AIzaSyBRkIA7yD9kYm9BKCdMDExvKtVDjsCMVY8";

// Headers a real Chrome sends when a person opens a product page. Some shops answer a bare
// server request with 403 and the same URL with 200 once these are present.
const BROWSER_HEADERS = {
  "user-agent": UA,
  "accept": "text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,image/apng,*/*;q=0.8",
  "accept-language": "en-US,en;q=0.9",
  "accept-encoding": "gzip, deflate",
  "cache-control": "no-cache",
  "pragma": "no-cache",
  "upgrade-insecure-requests": "1",
  "sec-ch-ua": "\"Chromium\";v=\"124\", \"Google Chrome\";v=\"124\", \"Not-A.Brand\";v=\"99\"",
  "sec-ch-ua-mobile": "?0",
  "sec-ch-ua-platform": "\"Windows\"",
  "sec-fetch-dest": "document",
  "sec-fetch-mode": "navigate",
  "sec-fetch-site": "none",
  "sec-fetch-user": "?1",
  "priority": "u=0, i"
};


async function onRequestPost(context) {
  const { request, env } = context;
  /* Only the two owner accounts may use this route: it spends the translation quota and it
     fetches whatever URL the caller sends. A valid session is not enough. */
  const auth = await adminEmailFromRequest(request);
  if (auth && auth.error) return json({ ok: false, error: auth.status === 403 ? "الحساب ده مش حساب إدارة المتجر." : "سجّل الدخول بحساب إدارة المتجر أولًا." }, auth.status || 401);

  const declared = Number(request.headers.get("content-length") || 0);
  if (declared > MAX_PASTE + 200000) {
    return json({ ok: false, error: "الصفحة الملصوقة كبيرة جدًا. افتح صفحة المنتج لوحدها وجرّب تاني." }, 413);
  }

  let payload = null;
  try {
    payload = await request.json();
  } catch (error) {
    return json({ ok: false, error: "صيغة الطلب غير صحيحة." }, 400);
  }

  const rawHtml = typeof (payload && payload.html) === "string" ? payload.html : "";
  const rawText = typeof (payload && payload.text) === "string" ? payload.text : "";
  if (rawHtml.length + rawText.length > MAX_PASTE) {
    return json({ ok: false, error: "الصفحة الملصوقة كبيرة جدًا. افتح صفحة المنتج لوحدها وجرّب تاني." }, 413);
  }

  const urlValue = String((payload && payload.url) || "").trim();
  const target = urlValue ? normalizeUrl(urlValue) : null;
  if (urlValue && !target) return json({ ok: false, error: "الرابط غير صالح. لازم يبدأ بـ http:// أو https:// ويكون لينك منتج على النت." }, 400);
  if (!target && !rawHtml && !rawText) {
    return json({ ok: false, error: "الصق لينك المنتج، أو الصق صفحة المنتج نفسها في الخانة اللي تحت اللينك." }, 400);
  }

  /* لينك ملف PDF: كتالوج أو داتاشيت. بيتقرأ على السيرفر ويرجع بالعربي والإنجليزي/الألماني مع بعض. */
  const wantedCategories = Array.isArray(payload && payload.categories) ? payload.categories.map(String) : [];
  if (!rawHtml && !rawText && target && isPdfTarget(target.toString())) {
    return await importFromPdfLink(target.toString(), env, wantedCategories);
  }

  const attempts = [];
  let product = null;
  let via = "";
  let finalUrl = target ? target.toString() : "";

  if (rawHtml || rawText) {
    via = "paste";
    if (rawHtml) {
      const listing = detectListing(rawHtml, finalUrl);
      if (listing.isListing) return json({ ok: false, code: "listing", error: listingMessage(listing.count) }, 422);
      if (looksBlocked(rawHtml)) {
        return json({ ok: false, code: "blocked", error: "الصفحة اللي لصقتها صفحة حماية من الموقع مش صفحة المنتج. افتح المنتج نفسه في المتصفح، استنى الصفحة تحمّل بالكامل، وبعدها لصق تاني." }, 422);
      }
      product = extractProduct(rawHtml, finalUrl || PASTE_BASE);
      if (!finalUrl && product && Array.isArray(product.images)) {
        product.images = product.images.filter(function (src) { return String(src).indexOf(PASTE_BASE) !== 0; });
      }
    }
    if (!usableProduct(product) && rawText) {
      const fromText = extractFromMarkdown(rawText, finalUrl);
      if (usableProduct(fromText)) product = fromText;
    }
  } else {
    let page = { html: "", finalUrl: finalUrl, status: 0, via: "direct" };
    try {
      page = await fetchDirect(finalUrl);
      attempts.push({ via: "direct", status: page.status });
    } catch (error) {
      attempts.push({ via: "direct", status: (error && error.status) || 0 });
      /* اللينك ممكن يبقى PDF من غير ما يكون آخره .pdf: النوع هو اللي بيقول. */
      if (error && /pdf/i.test(String(error.message || ""))) {
        return await importFromPdfLink(finalUrl, env);
      }
      if (error && error.html) {
        page = { html: error.html, finalUrl: error.finalUrl || finalUrl, status: error.status || 0, via: "direct" };
      }
    }
    if (page.status === 404 || page.status === 410) {
      return json({ ok: false, code: "missing", fetch: { attempts: attempts }, error: "الصفحة مش موجودة على الموقع (كود " + page.status + "). راجع اللينك." }, 422);
    }
    if (page.html) {
      const listing = detectListing(page.html, finalUrl);
      if (listing.isListing) return json({ ok: false, code: "listing", error: listingMessage(listing.count) }, 422);
    }
    const okStatus = page.status >= 200 && page.status < 300;
    product = okStatus && page.html && !looksBlocked(page.html) ? extractProduct(page.html, page.finalUrl) : null;
    via = "direct";
    finalUrl = page.finalUrl || finalUrl;

    if (!usableProduct(product)) {
      const proxied = await fetchViaProxies(finalUrl, attempts);
      if (proxied && usableProduct(proxied.product)) {
        product = proxied.product;
        via = proxied.via;
        finalUrl = proxied.finalUrl || finalUrl;
      }
    }

    if (!usableProduct(product)) {
      const status = page.status || (attempts[0] && attempts[0].status) || 0;
      const challenge = !!(page.html && looksBlocked(page.html));
      const blocked = status === 403 || status === 401 || status === 429 || status === 503 || challenge;
      let message;
      if (challenge) {
        message = "الموقع رجّع صفحة حماية (Access Denied) بدل صفحة المنتج. افتح اللينك في المتصفح، واضغط Ctrl+A بعدين Ctrl+C، والصق الصفحة في الخانة اللي تحت اللينك.";
      } else if (status === 404) {
        message = "الصفحة مش موجودة على الموقع (كود 404). راجع اللينك.";
      } else if (blocked) {
        message = "الموقع بيرفض طلبات السيرفر (كود " + status + "). افتح اللينك في المتصفح، واضغط Ctrl+A بعدين Ctrl+C، والصق الصفحة في الخانة اللي تحت اللينك.";
      } else {
        message = "الصفحة اتفتحت بس مفيش بيانات منتج واضحة فيها. جرّب لينك صفحة المنتج نفسه، أو الصق الصفحة.";
      }
      return json({ ok: false, code: blocked ? "blocked" : "empty", fetch: { attempts: attempts }, error: message }, 422);
    }
  }

  if (!usableProduct(product)) {
    return json({ ok: false, code: "empty", fetch: { via: via, attempts: attempts }, error: "الصفحة الملصوقة مفيهاش بيانات منتج واضحة. اتأكد إنك لصقت صفحة المنتج نفسها بعد ما تحمّلت بالكامل." }, 422);
  }

  /* القسم بيتاخد من لستة أقسامه هو، ومش بيتكتب في الكتالوج هنا: بيتحفظ بس لما هو يحفظ المنتج.
     بيشتغل في نفس وقت الترجمة عشان الاستيراد ما يبقاش طلب ورا طلب. */
  const [translated, category] = await Promise.all([
    translateProduct(product, env),
    suggestCategory(product, wantedCategories, env)
  ]);
  return json({
    ok: true,
    url: finalUrl || "",
    finalUrl: finalUrl || "",
    fetch: { via: via, attempts: attempts },
    product: translated.product,
    category: category,
    translation: { ok: translated.ok, provider: translated.provider, error: translated.error || "" }
  }, 200);
}

function usableProduct(product) {
  if (!product) return false;
  const signal = !!(product.price || product.description || (product.images && product.images.length) || (product.specs && product.specs.length) || product.sku || product.gtin);
  return !!(product.name && signal);
}

async function onRequestGet() {
  return json({ ok: false, error: "استخدم POST مع { url }." }, 405);
}

/* ------------------------------- auth ------------------------------- */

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

async function fetchDirect(startUrl) {
  let current = startUrl;
  let referer = "";
  for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
    const headers = Object.assign({}, BROWSER_HEADERS);
    if (referer) headers.referer = referer;
    let response;
    try {
      response = await fetch(current, { redirect: "manual", headers: headers, signal: timeoutSignal(TIMEOUT_MS) });
    } catch (error) {
      const failure = new Error("تعذر الوصول للموقع.");
      failure.status = 0;
      throw failure;
    }
    if (response.status >= 300 && response.status < 400) {
      const location = response.headers.get("location");
      if (!location) throw new Error("الموقع حوّل الصفحة بدون عنوان.");
      const next = new URL(location, current);
      if (!normalizeUrl(next.toString())) throw new Error("الموقع حوّل الطلب لعنوان غير مسموح.");
      try { referer = new URL(current).origin + "/"; } catch (error) { referer = ""; }
      current = next.toString();
      continue;
    }
    const html = await bodyText(response);
    if (!response.ok) {
      const failure = new Error("الموقع رجّع خطأ " + response.status + ".");
      failure.status = response.status;
      failure.html = html;
      failure.finalUrl = current;
      throw failure;
    }
    const type = String(response.headers.get("content-type") || "").toLowerCase();
    if (type && type.indexOf("html") < 0 && type.indexOf("xml") < 0 && type.indexOf("text/plain") < 0) {
      throw new Error("اللينك مش صفحة منتج (نوع الملف: " + type + ").");
    }
    return { html: html, finalUrl: current, status: response.status, via: "direct" };
  }
  throw new Error("الموقع حوّل الطلب مرات كتير.");
}

/* Fallback chain. Runs only when the direct fetch is refused, challenged or yields nothing.
   Each proxy is handed nothing but the user's own target URL. */
async function fetchViaProxies(targetUrl, attempts) {
  const proxies = [
    { name: "r.jina.ai", run: fetchJina },
    { name: "allorigins", run: fetchAllOrigins }
  ];
  for (let index = 0; index < proxies.length; index++) {
    const proxy = proxies[index];
    try {
      const got = await proxy.run(targetUrl);
      attempts.push({ via: proxy.name, status: got.status });
      const product = got.markdown
        ? extractFromMarkdown(got.markdown, targetUrl)
        : extractProduct(got.html, got.finalUrl || targetUrl);
      if (usableProduct(product)) return { via: proxy.name, product: product, finalUrl: got.finalUrl || targetUrl };
    } catch (error) {
      attempts.push({ via: proxy.name, status: (error && error.status) || 0 });
    }
  }
  return null;
}

async function fetchJina(targetUrl) {
  const response = await fetch("https://r.jina.ai/" + targetUrl, {
    headers: {
      "accept": "text/plain",
      "user-agent": UA,
      "x-respond-with": "markdown",
      "x-timeout": "20"
    },
    signal: timeoutSignal(22000)
  });
  const text = await bodyText(response);
  if (!response.ok) {
    const failure = new Error("proxy " + response.status);
    failure.status = response.status;
    throw failure;
  }
  const head = text.slice(0, 600);
  if (/Target URL returned error (403|401|404|410|429)/i.test(text) || /^\s*Title:\s*(Access Denied|Forbidden|404|Page not found|Not found)/im.test(head) || /\b404\s*Not Found\b/i.test(head)) {
    const failure = new Error("proxy refused by target");
    failure.status = 403;
    throw failure;
  }
  return { markdown: text, status: response.status };
}

async function fetchAllOrigins(targetUrl) {
  const endpoint = "https://api.allorigins.win/raw?url=" + encodeURIComponent(targetUrl);
  const response = await fetch(endpoint, {
    headers: { "user-agent": UA, "accept": "text/html,application/xhtml+xml,*/*;q=0.8" },
    signal: timeoutSignal(18000)
  });
  const html = await bodyText(response);
  if (!response.ok) {
    const failure = new Error("proxy " + response.status);
    failure.status = response.status;
    throw failure;
  }
  if (!html || html.length < 500) {
    const failure = new Error("proxy empty");
    failure.status = 0;
    throw failure;
  }
  return { html: html, finalUrl: targetUrl, status: response.status };
}

async function bodyText(response) {
  let bytes = await readBytesCapped(response, MAX_BYTES);
  const encoding = String(response.headers.get("content-encoding") || "").toLowerCase();
  if (encoding.indexOf("gzip") >= 0 || encoding.indexOf("deflate") >= 0) {
    try {
      const format = encoding.indexOf("gzip") >= 0 ? "gzip" : "deflate";
      const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream(format));
      const inflated = await new Response(stream).arrayBuffer();
      bytes = new Uint8Array(inflated).slice(0, MAX_BYTES * 2);
    } catch (error) { /* keep the raw bytes */ }
  }
  return new TextDecoder("utf-8").decode(bytes);
}

async function readBytesCapped(response, cap) {
  const reader = response.body && response.body.getReader ? response.body.getReader() : null;
  if (!reader) {
    const buffer = new Uint8Array(await response.arrayBuffer());
    return buffer.slice(0, cap);
  }
  const chunks = [];
  let received = 0;
  while (true) {
    const chunk = await reader.read();
    if (chunk.done) break;
    chunks.push(chunk.value);
    received += chunk.value.byteLength;
    if (received >= cap) {
      try { await reader.cancel(); } catch (error) { /* ignore */ }
      break;
    }
  }
  const out = new Uint8Array(received);
  let offset = 0;
  for (let index = 0; index < chunks.length; index++) {
    const part = chunks[index];
    const take = Math.min(part.byteLength, out.length - offset);
    out.set(part.subarray(0, take), offset);
    offset += take;
  }
  return out.slice(0, offset);
}

/* ------------------------ listing detection ------------------------- */

function detectListing(html, url) {
  const target = String(url || "");
  const skuLinks = (html.match(/href="[^"]*\.sku[^"]*"/gi) || []).length;
  const variantHits = (html.match(/"hasVariant"/gi) || []).length;
  const variantTable = /<table[^>]*class="[^"]*(?:displayTableMode|dataTable)[^"]*"/i.test(html);
  let variantRows = 0;
  const variantTableMatch = /<table[^>]*class="[^"]*(?:displayTableMode|dataTable)[^"]*"[\s\S]*?<\/table>/i.exec(html);
  if (variantTableMatch) variantRows = (variantTableMatch[0].match(/<tr\b/gi) || []).length;
  const count = Math.max(skuLinks, variantHits, variantRows);
  if (/\.sku\b|\/products?\/|\/p\/|\/dp\/|\/item\//i.test(target)) return { isListing: false, count: count };
  const urlListing = /\/product-categories\/|\.cgid\b|\/collections\/[^/]+\/?$|\/(?:search|category|catalog|kategorie)\b/i.test(target);
  const isListing = urlListing || count >= 3 || (variantTable && count > 1);
  return { isListing: isListing, count: count };
}

/* ------------------------ category suggestion ---------------------- */

const CATEGORY_PROMPT = "أنت تصنّف منتج عدد ومستلزمات ورش على أقسام محل مصري. هتاخد اسم المنتج ووصفه ومواصفاته، وهتاخد لستة الأقسام الموجودة عند المحل. " +
  "اختر قسم واحد من اللستة لو فيه قسم مناسب فعلاً، وإلا اقترح قسم جديد قصير بالعربي (من كلمة لكلمتين) بنفس أسلوب أسماء الأقسام الموجودة. " +
  "أعد JSON فقط بالشكل: {\"category\":\"اسم القسم\",\"isNew\":true أو false}. ممنوع تختار قسم مش في اللستة وتسيب isNew=false. لو المنتج مش واضح خالص، اختار أقرب قسم عام في اللستة.";

async function suggestCategory(product, categories, env) {
  const key = env && (env.GEMINI_API_KEY || env.GOOGLE_API_KEY);
  const list = (categories || []).map(function (item) { return String(item || "").trim(); }).filter(Boolean).slice(0, 80);
  if (!list.length) return null;
  if (!key) return null;
  const info = [
    "الاسم: " + String((product && (product.nameArabic || product.name)) || ""),
    "الاسم الأصلي: " + String((product && product.name) || ""),
    "الماركة: " + String((product && product.brand) || ""),
    "الوصف: " + String((product && (product.descriptionArabic || product.description)) || "").slice(0, 700),
    "المواصفات: " + ((product && (product.specsArabic && product.specsArabic.length ? product.specsArabic : product.specs)) || [])
      .slice(0, 12).map(function (item) { return (item.label || "") + ": " + (item.value || ""); }).join(" | ").slice(0, 700),
    "الأقسام الموجودة: " + list.join(" | ")
  ].join("\n");
  /* القسم بيمشي في نفس وقت الترجمة، فمهله قصيرة لكل محاولة، ومحاولة تانية بعد
     استنى صغير لو جوجل رد بالحصة (429). */
  const models = ["gemini-3.8-flash", "gemini-3.5-flash-lite"];
  for (let attempt = 0; attempt < 2; attempt++) {
    for (let index = 0; index < models.length; index++) {
      try {
        const response = await fetch("https://generativelanguage.googleapis.com/v1beta/models/" + models[index] + ":generateContent?key=" + encodeURIComponent(key), {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({
            contents: [{ parts: [{ text: CATEGORY_PROMPT + "\n\n" + info }] }],
            generationConfig: { responseMimeType: "application/json", temperature: 0.1, maxOutputTokens: 200 }
          }),
          signal: timeoutSignal(12000)
        });
        if (!response.ok) {
          if (response.status === 429 || response.status === 503) { await sleep(1200); }
          continue;
        }
        const data = await response.json().catch(function () { return {}; });
        const text = (data && data.candidates && data.candidates[0] && data.candidates[0].content && data.candidates[0].content.parts || [])
          .map(function (part) { return part.text || ""; }).join("");
        let parsed = null;
        try { parsed = JSON.parse(text); } catch (error) { continue; }
        const name = String((parsed && parsed.category) || "").trim();
        if (!name) continue;
        const existing = list.find(function (item) { return item === name; }) || list.find(function (item) { return item.replace(/\s+/g, "") === name.replace(/\s+/g, ""); });
        if (existing) return { name: existing, isNew: false };
        return { name: name.slice(0, 40), isNew: true };
      } catch (error) { /* جرّب تاني */ }
    }
  }
  return null;
}

/* --------------------------- PDF import ---------------------------- */

function isPdfTarget(url) {
  return /\.pdf(?:$|[?#])/i.test(String(url || ""));
}

async function importFromPdfLink(url, env, categories) {
  let pdf;
  try {
    pdf = await fetchPdfBytes(url);
  } catch (error) {
    const status = (error && error.status) || 0;
    const blocked = status === 403 || status === 401 || status === 429 || status === 503;
    return json({ ok: false, code: blocked ? "blocked" : "pdf-fetch", error: blocked
      ? "الموقع بيرفض طلبات السيرفر للملف ده (كود " + status + "). نزّل الـPDF على جهازك، افتحه، وانسخ النص والصقه في الخانة اللي تحت اللينك."
      : "تعذر فتح ملف الـPDF: " + (error && error.message ? error.message : "الموقع رفض الطلب.") }, 502);
  }
  if (!pdf.bytes || !pdf.bytes.byteLength) {
    return json({ ok: false, code: "pdf-empty", error: "اللينك فتح ملف فاضي. راجع اللينك." }, 422);
  }
  if (pdf.bytes.byteLength > PDF_MAX_BYTES) {
    return json({ ok: false, code: "pdf-big", error: "ملف الـPDF أكبر من 6 ميجا، ومش هينفع يتقرأ هنا. نزّله، افتح صفحة المنتج منه، والصق نصها في الخانة اللي تحت اللينك." }, 413);
  }

  /* الموديل بيقرا الـPDF نفسه (اسم، رقم قطعة، مواصفات، وترجمة عربي) في طلب واحد. */
  const geminiKey = env && (env.GEMINI_API_KEY || env.GOOGLE_API_KEY);
  let aiFailStatus = 0;

  /* الأسرع: بنقرا نص الملف عندنا (سريع) وبنبعت النص للموديل، بدل ما نرفع الـPDF نفسه.
     الملفات اللي نصها قليل أو مش مقروء بترجع لطريق رفع الملف. */
  if (geminiKey) {
    const localText = tidyPdfText(await pdfTextFromBytes(pdf.bytes));
    if (localText && localText.length >= 400) {
      const viaText = await pdfViaAiFromText(localText, geminiKey, categories, env);
      if (viaText && viaText.ok) return json(viaText.body, 200);
      aiFailStatus = (viaText && viaText.aiStatus) || 0;
    }
  }
  if (geminiKey) {
    const viaAi = await pdfViaGemini(pdf.bytes, geminiKey, categories, env);
    if (viaAi && viaAi.ok) return json(viaAi.body, 200);
    /* الموديل مشغول أو حصته خلصت: بدل ما نرجّع فشل، بنديله اللي اتقرا من الملف نفسه
       باللغة الأصلية، وبنقول صريح إن العربي مش جاهز دلوقتي. */
    aiFailStatus = (viaAi && viaAi.aiStatus) || 0;
  }

  /* من غير مفتاح: بنستخرج النص من الملف نفسه، والترجمة بالمترجم المجاني. */
  const text = await pdfTextFromBytes(pdf.bytes);
  const clean = tidyPdfText(text);
  if (!clean) {
    return json({ ok: false, code: "pdf-scan", error: "الملف ده صور مش نص (سكان)، فمفيش حاجة تتقرأ منه. خد سكرين شوت لصفحة المنتج واستخدم تحليل الصورة، أو الصق نص الصفحة في الخانة اللي تحت اللينك." }, 422);
  }
  const parsed = pdfProductFromText(clean);
  if (aiFailStatus) {
    /* الموديل ماردّش: بنسلّم اللي الملف بيقوله باللغة الأصلية، ونقوله العربي مش جاهز. */
    return json({
      ok: true,
      kind: "pdf",
      url: url,
      pdf: { productCount: 1, language: parsed.language, confident: false },
      product: {
        name: parsed.name, nameArabic: "", brand: parsed.brand, sku: parsed.sku, gtin: "", price: "", currency: "",
        description: parsed.description, descriptionArabic: "", specs: parsed.specs, specsArabic: [], images: [], sourceUrl: url
      },
      originalText: clean.slice(0, 4000),
      translatedText: "",
      category: await suggestCategory({ name: parsed.name, description: parsed.description, specs: parsed.specs }, categories, env),
      translation: { ok: false, provider: "", error: AI_BUSY_MESSAGE, aiNote: "", status: aiFailStatus }
    }, 200);
  }
  if (parsed.multi > 1) {
    return json({ ok: false, code: "listing", pdf: { productCount: parsed.multi, names: parsed.names.slice(0, 8) }, error: pdfManyMessage(parsed.multi, parsed.names) }, 422);
  }
  /* النص العربي هو الأساس هنا: الكتالوجات مش صفحة منتج منظمة، فاللي بيتحط في الخانات هو اللي
     بنثق فيه بس، والباقي بيتعرض له كنص عربي يقراه وينسخ منه بنفسه. */
  /* المترجم المجاني مش مقبول على نص فني، فمفيش ترجمة من غيره: لو الموديل ما اشتغلش،
     بنرجّع النص الأصلي ورسالة فيها رد جوجل نفسه. */
  const translatedText = { ok: false, text: "", provider: "", error: "الترجمة العربية محتاجة الموديل، وهو ماردّش على الملف ده.", aiNote: "" };
  const confident = !!parsed.name && parsed.specs.length >= 2;
  const product = {
    name: parsed.name, nameArabic: parsed.name, brand: "", sku: parsed.sku, gtin: "", price: "", currency: "",
    description: parsed.description, descriptionArabic: "", specs: confident ? parsed.specs : [], specsArabic: [], images: [], sourceUrl: url
  };
  return json({
    ok: true,
    kind: "pdf",
    url: url,
    pdf: { productCount: 1, language: parsed.language, confident: confident },
    product: product,
    originalText: clean.slice(0, 4000),
    translatedText: translatedText.ok ? translatedText.text.slice(0, 4000) : "",
    category: await suggestCategory(product, categories, env),
    translation: { ok: translatedText.ok, provider: translatedText.provider, error: translatedText.error || "", aiNote: translatedText.aiNote || "" }
  }, 200);
}

function pdfManyMessage(count, names) {
  const list = (names || []).filter(Boolean).slice(0, 5);
  return "الملف ده فيه " + count + " منتجات مش منتج واحد" + (list.length ? " (زي: " + list.join("، ") + ")" : "") +
    "، ومش هحط أول واحد منهم لوحده من غير ما تعرف. نزّل صفحة المنتج اللي عايزه لوحدها كـPDF، أو افتح صفحة المنتج على المتجر والصقها هنا.";
}

async function fetchPdfBytes(startUrl) {
  let current = startUrl;
  let referer = "";
  for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
    const headers = Object.assign({}, BROWSER_HEADERS, { accept: "application/pdf,*/*" });
    if (referer) headers.referer = referer;
    let response;
    try {
      response = await fetch(current, { redirect: "manual", headers: headers, signal: timeoutSignal(20000) });
    } catch (error) {
      const failure = new Error("تعذر الوصول للموقع.");
      failure.status = 0;
      throw failure;
    }
    if (response.status >= 300 && response.status < 400) {
      const location = response.headers.get("location");
      if (!location) throw new Error("الموقع حوّل الطلب بدون عنوان.");
      const next = new URL(location, current);
      if (!normalizeUrl(next.toString())) throw new Error("الموقع حوّل الطلب لعنوان غير مسموح.");
      try { referer = new URL(current).origin + "/"; } catch (error) { referer = ""; }
      current = next.toString();
      continue;
    }
    if (!response.ok) {
      const failure = new Error("الموقع رجّع خطأ " + response.status + ".");
      failure.status = response.status;
      throw failure;
    }
    const type = String(response.headers.get("content-type") || "").toLowerCase();
    const bytes = new Uint8Array(await response.arrayBuffer());
    const looksPdf = type.indexOf("pdf") >= 0 || (bytes.length > 4 && String.fromCharCode(bytes[0], bytes[1], bytes[2], bytes[3]) === "%PDF");
    if (!looksPdf) {
      const failure = new Error("اللينك مش ملف PDF (نوع الملف: " + (type || "غير معروف") + ").");
      failure.status = 415;
      throw failure;
    }
    return { bytes: bytes, finalUrl: current };
  }
  throw new Error("الموقع حوّل الطلب مرات كتير.");
}

/* الـPDF بيخزّن النص جوه streams مضغوطة. بنفك الضغط ونقرا أوامر النص (Tj / TJ). */
async function pdfTextFromBytes(bytes) {
  const raw = latin1FromBytes(bytes);
  const chunks = [];
  let index = 0;
  while (index < raw.length) {
    const start = raw.indexOf("stream", index);
    if (start < 0) break;
    let dataStart = start + 6;
    if (raw[dataStart] === "\r") dataStart++;
    if (raw[dataStart] === "\n") dataStart++;
    const end = raw.indexOf("endstream", dataStart);
    if (end < 0) break;
    const dictStart = raw.lastIndexOf("<<", start);
    const dict = dictStart >= 0 ? raw.slice(dictStart, start) : "";
    /* الـPDF بيحط سطر جديد قبل endstream، وفاكّ الضغط بيرفض أي بايت زيادة بعده. */
    let dataEnd = end;
    while (dataEnd > dataStart && (bytes[dataEnd - 1] === 10 || bytes[dataEnd - 1] === 13 || bytes[dataEnd - 1] === 32)) dataEnd--;
    const slice = bytes.subarray(dataStart, dataEnd);
    index = end + 9;
    let data = null;
    if (/FlateDecode/.test(dict)) data = await inflateBytes(slice);
    else if (!/\/Filter/.test(dict)) data = slice;
    if (!data || !data.byteLength) continue;
    const content = latin1FromBytes(data);
    if (!/\bTj\b|\bTJ\b/.test(content)) continue;
    const text = pdfTextFromContent(content);
    if (text) chunks.push(text);
  }
  return chunks.join("\n");
}

async function inflateBytes(slice) {
  for (const format of ["deflate", "deflate-raw"]) {
    try {
      const stream = new Blob([slice]).stream().pipeThrough(new DecompressionStream(format));
      return new Uint8Array(await new Response(stream).arrayBuffer());
    } catch (error) { /* جرّب الصيغة التانية */ }
  }
  return null;
}

function latin1FromBytes(bytes) {
  let out = "";
  const step = 8192;
  for (let index = 0; index < bytes.length; index += step) {
    out += String.fromCharCode.apply(null, bytes.subarray(index, Math.min(index + step, bytes.length)));
  }
  return out;
}

function pdfTextFromContent(content) {
  const out = [];
  const re = /\((?:\\.|[^\\()])*\)|<[0-9A-Fa-f\s]+>|\bTd\b|\bTD\b|\bT\*\b|\bET\b/g;
  let line = "";
  let match;
  while ((match = re.exec(content))) {
    const token = match[0];
    if (token === "Td" || token === "TD" || token === "T*" || token === "ET") {
      if (line.trim()) out.push(line.trim());
      line = "";
      continue;
    }
    line += token.charAt(0) === "(" ? decodePdfString(token.slice(1, -1)) : decodePdfHex(token.slice(1, -1));
  }
  if (line.trim()) out.push(line.trim());
  return out.join("\n");
}

function decodePdfString(value) {
  return String(value)
    .replace(/\\([nrtbf])/g, function (_, flag) { return ({ n: "\n", r: "\n", t: " ", b: "", f: "" })[flag] || ""; })
    .replace(/\\([0-7]{1,3})/g, function (_, octal) { return String.fromCharCode(parseInt(octal, 8)); })
    .replace(/\\([\\()])/g, "$1");
}

function decodePdfHex(value) {
  const hex = String(value).replace(/[^0-9A-Fa-f]/g, "");
  if (hex.length < 4) return "";
  const codes = [];
  for (let index = 0; index + 1 < hex.length; index += 2) codes.push(parseInt(hex.slice(index, index + 2), 16));
  /* نص UTF-16BE: البايت الفردي بيتكرر صفر. غير كده CID ومش هيتقري من غير خريطة الخط. */
  const zeroHeavy = codes.filter(function (code, position) { return position % 2 === 0 && code === 0; }).length;
  if (zeroHeavy >= Math.floor(codes.length / 4)) {
    let out = "";
    for (let index = 0; index + 1 < codes.length; index += 2) out += String.fromCharCode((codes[index] << 8) | codes[index + 1]);
    return out;
  }
  return codes.map(function (code) { return code >= 32 && code < 127 ? String.fromCharCode(code) : " "; }).join("");
}

/* سطور الـPDF بتيجي مقطّعة. بنلم السطور اللي شكلها نص حقيقي ونسيب الباقي. */
function tidyPdfText(text) {
  const lines = String(text || "").split(/\r?\n/).map(function (line) {
    return line
      .replace(/[ \t]+/g, " ")
      /* الملفات الأوروبية بتحط علامة اللغة (de-DE / en-GB) جوه سطر النص، وبتلزق في الكلام. */
      .replace(/\b(?:de|en|fr|it|nl)-(?:DE|GB|EN|FR|IT|NL)\b/g, " ")
      .replace(/[^\x20-\x7E\u00A0-\u024F\u0600-\u06FF]/g, "")
      .replace(/\s{2,}/g, " ")
      .trim();
  }).filter(Boolean);
  const good = lines.filter(function (line) {
    const letters = (line.match(/[A-Za-zÀ-ÿا-ي]/g) || []).length;
    return line.length >= 3 && letters >= Math.max(2, Math.floor(line.length * 0.4));
  });
  return good.join("\n").slice(0, 12000);
}

function pdfProductFromText(text) {
  const lines = String(text || "").split("\n").map(function (line) { return line.trim(); }).filter(Boolean);
  const joined = lines.join("\n");
  const partPattern = /(?:Art(?:ikel)?[\s.-]?(?:Nr\.?|nummer)|Bestell[\s.-]?Nr\.?|Part\s*(?:No\.?|Number)|Item\s*(?:No\.?|Number)|Ref\.?|SKU)\s*[:.]?\s*([A-Za-z0-9][A-Za-z0-9.\-\/]{2,})/gi;
  const hits = [];
  let partMatch;
  while ((partMatch = partPattern.exec(joined))) hits.push(partMatch[1]);
  const sku = hits.length ? hits[0] : "";
  const priceMatch = /(\d{1,3}(?:[.\s]\d{3})*(?:,\d{2})?|\d+[.,]\d{2})\s*(?:€|EUR)/i.exec(joined);
  /* اسم المنتج غالباً السطر اللي بعد عنوان زي «Technisches Datenblatt». غير كده بنسيب الاسم
     فاضي بدل ما نحط سطر من الجدول ونسميه اسم منتج. */
  const headingAt = lines.findIndex(function (line) { return /^(?:technisches?\s+datenblatt|datenblatt|datasheet|technical\s+data\s+sheet|produktbeschreibung|product\s+description|produktdatenblatt)$/i.test(line); });
  let nameLine = "";
  if (headingAt >= 0 && lines[headingAt + 1]) nameLine = lines[headingAt + 1];
  if (!nameLine) {
    const candidate = lines.slice(0, 8).find(function (line) {
      return line.length >= 8 && line.length <= 90 && /[A-Za-zÀ-ÿ]{4}/.test(line) && !/[:|]/.test(line) && line.split(/\s+/).length <= 12;
    });
    nameLine = candidate || "";
  }
  const brandLine = "";
  const specs = [];
  lines.forEach(function (line) {
    const split = /^([A-Za-zÀ-ÿ][A-Za-zÀ-ÿ0-9 .\-\/()]{2,40})\s*[:\u2013]\s*([^:]{1,70})$/.exec(line);
    if (!split) return;
    const label = split[1].trim();
    const value = split[2].trim();
    if (label.split(/\s+/).length < 1 || /^(?:de|en|fr|it)$/i.test(label) || value.length < 2) return;
    if (!/[A-Za-zÀ-ÿ]{3}/.test(label)) return;
    if (specs.length < 20) specs.push({ label: label, value: value });
  });
  const description = lines.filter(function (line) { return line.length >= 40; }).slice(0, 6).join("\n");
  const language = /[äöüßÄÖÜ]/.test(joined) ? "de" : "en";
  const names = lines.filter(function (line) { return /^[A-Z0-9][A-Za-z0-9 .\-\/]{6,60}$/.test(line); }).slice(0, 8);
  return { name: nameLine, brand: brandLine, sku: sku, price: priceMatch ? priceMatch[0] : "", description: description, specs: specs, language: language, multi: hits.length, names: names };
}

const PDF_AI_PROMPT = "أنت بتقرا ملف PDF لمنتج من متجر عدد ومستلزمات ورش. اقرا الملف كله وأعد JSON فقط بالشكل ده: " +
  "{\"language\":\"de|en|other\",\"productCount\":رقم,\"products\":[{\"name\":\"\",\"brand\":\"\",\"partNumber\":\"\",\"description\":\"\",\"specs\":[{\"label\":\"\",\"value\":\"\"}],\"nameArabic\":\"\",\"descriptionArabic\":\"\",\"specsArabic\":[{\"label\":\"\",\"value\":\"\"}]}]}. " +
  "productCount هو عدد المنتجات المختلفة اللي في الملف فعلاً. لو الملف فيه منتج واحد بس، حط 1 وسيب products فيها عنصر واحد. " +
  "ممنوع تخترع أي رقم أو مقاس أو مواصفة مش مكتوبة في الملف. لو معلومة مش موجودة سيبها فاضية. " +
  "name و specs باللغة الأصلية زي ما هي في الملف، و nameArabic و descriptionArabic و specsArabic بالعربي المصري اللي بتكتبه محلات العدد. ";

const PDF_TEXT_PROMPT = "أنت بتقرا نص اتسحب من كتالوج أو داتاشيت منتج من متجر عدد ومستلزمات ورش. " +
  "استخرج بيانات المنتج وأعد JSON فقط بالشكل: " +
  "{\"language\":\"de|en|other\",\"productCount\":رقم,\"name\":\"\",\"brand\":\"\",\"partNumber\":\"\",\"description\":\"\",\"specs\":[{\"label\":\"\",\"value\":\"\"}]," +
  "\"nameArabic\":\"\",\"descriptionArabic\":\"\",\"specsArabic\":[{\"label\":\"\",\"value\":\"\"}]}. " +
  "productCount هو عدد المنتجات المختلفة في النص. لو أكتر من واحد، حط العدد وسيب باقي الحقول فاضية. " +
  "name و specs باللغة الأصلية زي ما هي، والعربي في الحقول اللي جنبها بمصطلحات محلات العدد المصرية. " +
  "ممنوع تخترع رقم أو مقاس مش مكتوب. سطور الجداول المتكررة والمعلومات الفنية المهمة كلها تتاخد مواصفات. النص: ";

async function pdfViaAiFromText(text, key, categories, env) {
  const models = ["gemini-3.5-flash-lite", "gemini-3.8-flash"];
  const body = text.slice(0, 7000);
  for (let attempt = 0; attempt < 2; attempt++) {
    for (let index = 0; index < models.length; index++) {
      try {
        const response = await fetch("https://generativelanguage.googleapis.com/v1beta/models/" + models[index] + ":generateContent?key=" + encodeURIComponent(key), {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({
            contents: [{ parts: [{ text: PDF_TEXT_PROMPT + "\n" + body }] }],
            generationConfig: { responseMimeType: "application/json", temperature: 0.1, maxOutputTokens: 2048 }
          }),
          signal: timeoutSignal(35000)
        });
        if (!response.ok) {
          const raw = await response.text().catch(function () { return ""; });
          aiLogRaw("PDF text model failed", models[index] + " " + response.status + " " + String(raw || "").slice(0, 200));
          if (response.status === 429 || response.status === 503) { await sleep(1200); }
          continue;
        }
        const data = await response.json().catch(function () { return {}; });
        const rawText = (data && data.candidates && data.candidates[0] && data.candidates[0].content && data.candidates[0].content.parts || [])
          .map(function (part) { return part.text || ""; }).join("");
        let parsed = null;
        try { parsed = JSON.parse(rawText); } catch (error) { continue; }
        const count = Math.max(Number(parsed.productCount) || 1, 1);
        if (count > 1) {
          const names = [String(parsed.name || parsed.nameArabic || "").trim()].filter(Boolean);
          return { ok: false, aiStatus: 0, body: { ok: false, code: "listing", pdf: { productCount: count, names: names }, error: pdfManyMessage(count, names) }, status: 422 };
        }
        const specs = Array.isArray(parsed.specs) ? parsed.specs.slice(0, 20) : [];
        const specsArabic = Array.isArray(parsed.specsArabic) ? parsed.specsArabic.slice(0, 20) : [];
        const clean = function (list) {
          return list.map(function (item) { return { label: String((item && item.label) || "").trim(), value: String((item && item.value) || "").trim() }; })
            .filter(function (item) { return item.label || item.value; });
        };
        const product = {
          name: String(parsed.name || "").trim(),
          nameArabic: String(parsed.nameArabic || "").trim(),
          brand: String(parsed.brand || "").trim(),
          sku: String(parsed.partNumber || "").trim(),
          gtin: "", price: "", currency: "",
          description: String(parsed.description || "").trim(),
          descriptionArabic: String(parsed.descriptionArabic || "").trim(),
          specs: clean(specs), specsArabic: clean(specsArabic), images: [], sourceUrl: ""
        };
        if (!product.name && !product.specs.length && !product.description) continue;
        return {
          ok: true,
          body: {
            ok: true,
            kind: "pdf",
            pdf: { productCount: 1, language: String(parsed.language || ""), confident: !!(product.name && product.specs.length >= 2) },
            product: product,
            category: await suggestCategory(product, categories, env),
            originalText: text.slice(0, 4000),
            translatedText: "",
            translation: { ok: true, provider: "gemini", error: "", aiNote: "" }
          }
        };
      } catch (error) {
        aiLogRaw("PDF text model error", (error && error.message) || "failed");
      }
    }
  }
  return { ok: false, aiStatus: 429, body: { ok: false, code: "ai", error: AI_BUSY_MESSAGE }, status: 502 };
}

async function pdfViaGemini(bytes, key, categories, env) {
  const models = ["gemini-3.5-flash-lite", "gemini-3.8-flash", "gemini-2.5-flash"];
  let response = null;
  let detail = "";
  for (let attempt = 0; attempt < 2; attempt++) {
    for (let index = 0; index < models.length; index++) {
      const model = models[index];
      try {
        response = await fetch("https://generativelanguage.googleapis.com/v1beta/models/" + model + ":generateContent?key=" + encodeURIComponent(key), {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({
            contents: [{ parts: [{ text: PDF_AI_PROMPT }, { inline_data: { mime_type: "application/pdf", data: base64FromBytes(bytes) } }] }],
            generationConfig: { responseMimeType: "application/json", temperature: 0.1, maxOutputTokens: 3000 }
          }),
          signal: timeoutSignal(55000)
        });
      } catch (error) {
        response = null;
        detail = model + ": " + ((error && error.message) || "failed");
        continue;
      }
      if (response.ok) break;
      /* نص جوجل نفسه بيتنقل زي ما هو عشان السبب يبقى معروف بدل تخمين. */
      const body = await response.text().catch(function () { return ""; });
      detail = model + " " + response.status + " " + String(body || "").replace(/\s+/g, " ").slice(0, 240);
      if (response.status === 404) { response = null; continue; }
      break;
    }
    if (response && response.ok) break;
  }
  if (!response || !response.ok) {
    aiLogRaw("PDF model read failed", detail);
    return { ok: false, aiStatus: (response && response.status) || 0, body: { ok: false, code: "ai", error: AI_BUSY_MESSAGE }, status: 502 };
  }
  const data = await response.json().catch(function () { return {}; });
  const text = (data && data.candidates && data.candidates[0] && data.candidates[0].content && data.candidates[0].content.parts || [])
    .map(function (part) { return part.text || ""; }).join("");
  let parsed = null;
  try { parsed = JSON.parse(text); } catch (error) { return { ok: false, retryable: true, body: { ok: false, error: "رد قراءة الـPDF مش مفهوم." }, status: 502 }; }
  const products = Array.isArray(parsed.products) ? parsed.products : [];
  const count = Math.max(Number(parsed.productCount) || products.length, products.length);
  const names = products.map(function (item) { return String(item && (item.name || item.nameArabic) || "").trim(); }).filter(Boolean);
  if (count > 1) {
    return { ok: false, body: { ok: false, code: "listing", pdf: { productCount: count, names: names.slice(0, 8) }, error: pdfManyMessage(count, names) }, status: 422 };
  }
  const first = products[0] || {};
  const specs = Array.isArray(first.specs) ? first.specs : [];
  const specsArabic = Array.isArray(first.specsArabic) ? first.specsArabic : [];
  const product = {
    name: String(first.name || "").trim(),
    nameArabic: String(first.nameArabic || "").trim(),
    brand: String(first.brand || "").trim(),
    sku: String(first.partNumber || "").trim(),
    gtin: "",
    price: "",
    currency: "",
    description: String(first.description || "").trim(),
    descriptionArabic: String(first.descriptionArabic || "").trim(),
    specs: specs.slice(0, 20).map(function (item) { return { label: String(item && item.label || "").trim(), value: String(item && item.value || "").trim() }; }).filter(function (item) { return item.label || item.value; }),
    specsArabic: specsArabic.slice(0, 20).map(function (item) { return { label: String(item && item.label || "").trim(), value: String(item && item.value || "").trim() }; }).filter(function (item) { return item.label || item.value; }),
    images: [],
    sourceUrl: ""
  };
  if (!product.name && !product.sku && !product.specs.length && !product.description) {
    return { ok: false, body: { ok: false, code: "pdf-empty", error: "الملف اتقرأ بس مفيش بيانات منتج واضحة فيه. جرّب صفحة المنتج لوحدها كـPDF، أو الصق نصها." }, status: 422 };
  }
  return {
    ok: true,
    body: {
      ok: true,
      kind: "pdf",
      pdf: { productCount: 1, language: String(parsed.language || "") },
      category: await suggestCategory(product, categories, env),
      product: product,
      originalText: [product.name, product.description].filter(Boolean).join("\n\n"),
      translation: { ok: true, provider: "gemini", error: "" }
    }
  };
}

function listingMessage(count) {
  const howMany = count > 1 ? " فيها حوالي " + count + " منتج/نسخة" : " فيها أكتر من منتج";
  return "اللينك ده صفحة قسم،" + howMany + " ومش منتج واحد محدد. افتح المنتج اللي عايزه من الصفحة دي، وبعدين ابعت لينك صفحة المنتج نفسه (اللي فيها كود المنتج Art.-no.) وأنا هجيب الاسم والمواصفات والصور منه.";
}

/* ---------------------- markdown (proxy) parsing -------------------- */

function extractFromMarkdown(markdown, url) {
  const raw = String(markdown || "");
  const lines = raw.split(/\r?\n/);
  let title = "";
  const body = [];
  for (let index = 0; index < lines.length; index++) {
    const line = lines[index];
    const titled = /^Title:\s*(.+)$/i.exec(line.trim());
    if (titled && !title) { title = titled[1].trim(); continue; }
    if (/^(URL Source|Published Time|Markdown Content|Description|Warning):/i.test(line.trim())) continue;
    body.push(line);
  }
  if (!title) {
    const heading = /^#\s+(.+)$/m.exec(raw);
    if (heading) title = heading[1].trim();
  }
  if (!title) {
    const nav = /^(skip|menu|search|cart|basket|account|login|log in|sign in|home|welcome|cookie|accept|language|english|deutsch|fran|espa|nederlands|svenska|polski|dansk|norsk|italiano|magyar|slovensky|portugu|t.rk|for trade|for business|newsletter|contact|imprint|privacy)/i;
    for (let index = 0; index < body.length; index++) {
      const candidate = cleanText(body[index].replace(/^[#*_>`\-\s]+/, "").trim());
      if (candidate.length < 8 || candidate.length > 120) continue;
      if (nav.test(candidate)) continue;
      if (!/[A-Za-z]/.test(candidate)) continue;
      title = candidate;
      break;
    }
  }
  title = cleanText(stripSiteName(title).replace(/^(Buy|Shop|Order)\s+/i, ""));

  const images = [];
  const seenImage = Object.create(null);
  const imagePattern = /!\[[^\]]*\]\((https?:\/\/[^)\s]+)\)/g;
  let match;
  while ((match = imagePattern.exec(raw))) {
    const source = match[1];
    if (isJunkImage(source)) continue;
    const key = imageKey(source);
    if (seenImage[key]) continue;
    seenImage[key] = true;
    images.push(source);
    if (images.length >= 8) break;
  }

  const specs = [];
  const seenSpec = Object.create(null);
  function addSpec(label, value) {
    const cleanLabel = cleanText(String(label || "").replace(/[*_`]/g, "")).trim();
    const cleanValue = cleanText(String(value || "").replace(/[*_`]/g, "")).trim();
    if (!cleanLabel || !cleanValue) return;
    if (cleanLabel.length > 60 || cleanValue.length > 220) return;
    const furniture = /(click to upload|drag and drop|cookie|newsletter|sign in|log in|add to (?:cart|basket|wishlist)|review|rating|share|privacy|terms|accept all|subscribe|^language$|^currency$|^country$|^menu$|^home$)/i;
    if (furniture.test(cleanLabel) || furniture.test(cleanValue)) return;
    const key = cleanLabel.toLowerCase();
    if (seenSpec[key]) return;
    seenSpec[key] = true;
    specs.push({ label: cleanLabel, value: cleanValue });
  }
  for (let index = 0; index < body.length; index++) {
    const line = body[index].trim();
    if (!line) continue;
    if (line.charAt(0) === "|") {
      const cells = line.split("|").map(function (cell) { return cell.trim(); }).filter(function (cell, position, all) {
        if (position === 0 && cell === "") return false;
        if (position === all.length - 1 && cell === "") return false;
        return true;
      });
      if (cells.length >= 2) {
        const onlyRules = cells.every(function (cell) { return cell === "" || /^:?-{2,}:?$/.test(cell); });
        if (!onlyRules) addSpec(cells[0], cells[1]);
      }
      continue;
    }
    const bold = /^\s*(?:[-*+]\s*)?\*\*([^*]{2,60})\*\*\s*[:\-]?\s*(.+)$/.exec(line);
    if (bold) { addSpec(bold[1], bold[2]); continue; }
    const plain = /^\s*(?:[-*+]\s*)?([A-Za-z][A-Za-z0-9 ./()\-]{2,40}):\s+(\S.+)$/.exec(line);
    if (plain && !/^https?:\/\//i.test(plain[2])) addSpec(plain[1], plain[2]);
  }

  // A price is only taken when the page labels it, so a stray amount in the text
  // never lands in the form as the product price.
  let price = null;
  let currency = "";
  const labelled = /(?:^|\n)\s*(?:[*_]*\s*)?(?:price|sale price|our price|now|from|starting at|ab price|list price)(?:\s*[*_]*)?\s*[:\-]?\s*(?:€|EUR|USD|\$|£|EGP)?\s*([0-9][0-9.,]*)/i.exec(raw);
  if (labelled) {
    const cleaned = String(labelled[1]).replace(/\.(?=\d{3}\b)/g, "").replace(/,/g, ".");
    const numeric = Number(cleaned);
    if (Number.isFinite(numeric) && numeric > 0) {
      price = numeric;
      const around = raw.slice(Math.max(0, labelled.index), labelled.index + 120);
      if (/€|EUR/i.test(around)) currency = "EUR";
      else if (/USD|\$/i.test(around)) currency = "USD";
      else if (/£|GBP/i.test(around)) currency = "GBP";
      else if (/EGP|ج\.م/i.test(around)) currency = "EGP";
    }
  }

  return {
    name: title,
    brand: "",
    sku: "",
    gtin: "",
    price: price,
    currency: currency,
    description: markdownDescription(body),
    specs: specs,
    images: images,
    sourceUrl: url || ""
  };
}

function markdownDescription(body) {
  const stop = /^(#{1,4}\s|Technical data|Technical details|Characteristics|Specifications|Specification|Product details|Related products|You may also|Reviews|Delivery|Shipping|Payment)/i;
  const noise = /(cookie|newsletter|sign in|log in|add to (?:cart|basket|wishlist)|skip to|menu|search|share|breadcrumb|home\s*[>/]|privacy|terms|all rights reserved|you've already reviewed|write another review|how would you rate)/i;
  const paragraphs = [];
  for (let index = 0; index < body.length; index++) {
    const line = body[index].trim();
    if (!line) continue;
    if (stop.test(line)) break;
    if (line.charAt(0) === "|" || /^!\[/.test(line) || /^\[!\[/.test(line)) continue;
    const text = cleanText(line.replace(/\[([^\]]*)\]\([^)]*\)/g, "$1").replace(/^[#>*\-\s]+/, ""));
    if (text.length < 40) continue;
    if (noise.test(text)) continue;
    paragraphs.push(text);
    if (paragraphs.join(" ").length > 900) break;
  }
  return truncate(paragraphs.join(" ").trim(), 1200);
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
    if (/(personal information|privacy|cookie|consent|newsletter|subscribe|add to (?:cart|basket)|shipping cost|terms|imprint|all rights|identifiers|email address|billing address|ip address|device identifiers|commercial information|financial information|inferences|purchase history|payment information|browsing activity|demographic)/i.test(cleanLabel + " " + cleanValue)) return;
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

/* رسالة قصيرة للواجهة، والتفاصيل الخام للسجل بس: المستخدم مش لازم يشوف JSON مزوّد الخدمة. */
const AI_BUSY_MESSAGE = "خدمة الترجمة مشغولة دلوقتي، جرّب تاني بعد شوية.";
function aiLogRaw(label, detail) {
  try { console.error(label, String(detail || "").replace(/\s+/g, " ").slice(0, 600)); } catch (error) { /* ignore */ }
}
function sleep(ms) { return new Promise(function (resolve) { setTimeout(resolve, ms); }); }

const PRODUCT_JSON_PROMPT = "ترجم بيانات المنتج دي للعربي المصري اللي بتكتبه محلات العدد والأدوات، وأعد JSON فقط بالشكل: " +
  "{\"nameArabic\":\"\",\"descriptionArabic\":\"\",\"specsArabic\":[{\"label\":\"\",\"value\":\"\"}]}. " +
  "حافظ على نفس ترتيب المواصفات ونفس عدد سطورها، وترجم المصطلح الفني كمصطلح (مثلاً Injektionsmörtel = مونة حقن، Dichte = الكثافة، Shore-Härte = صلابة شور) مش كلمة عشوائية. " +
  "ممنوع تخترع معلومة أو رقم مش موجود في الأصل. لو حاجة مش مفهومة سيبها زي ما هي.";

async function translateProductViaAi(product, env) {
  const key = env && (env.GEMINI_API_KEY || env.GOOGLE_API_KEY);
  const specs = (product.specs || []).slice(0, 20);
  const input = [
    "الاسم: " + String(product.name || ""),
    "الماركة: " + String(product.brand || ""),
    "الوصف: " + String(product.description || "").slice(0, 1500),
    "المواصفات:",
    specs.map(function (item, index) { return (index + 1) + ". " + (item.label || "") + ": " + (item.value || ""); }).join("\n")
  ].join("\n");
  if (!key) return { ok: false, error: AI_BUSY_MESSAGE };
  /* الترتيب بالأولوية للحصة: الموديل الأخف بيمسك الشغل لما الثقيل يخلص عدّاده اليومي. */
  const models = ["gemini-3.5-flash-lite", "gemini-3.8-flash", "gemini-3.5-flash", "gemini-2.5-flash"];
  const details = [];
  for (let attempt = 0; attempt < 2; attempt++) {
    for (let index = 0; index < models.length; index++) {
      try {
        const response = await fetch("https://generativelanguage.googleapis.com/v1beta/models/" + models[index] + ":generateContent?key=" + encodeURIComponent(key), {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({
            contents: [{ parts: [{ text: PRODUCT_JSON_PROMPT + "\n\n" + input }] }],
            generationConfig: { responseMimeType: "application/json", temperature: 0.1, maxOutputTokens: 2048 }
          }),
          signal: timeoutSignal(50000)
        });
        if (!response.ok) {
          const body = await response.text().catch(function () { return ""; });
          details.push(models[index] + " " + response.status + " " + String(body || "").replace(/\s+/g, " ").slice(0, 160));
          /* حصة خلصت أو ضغط: استنى شوية وجرّب نفس الموديل مرة واحدة كمان. */
          if (response.status === 429 || response.status === 503) { await sleep(1500); continue; }
          continue;
        }
        const data = await response.json().catch(function () { return {}; });
        const text = (data && data.candidates && data.candidates[0] && data.candidates[0].content && data.candidates[0].content.parts || [])
          .map(function (part) { return part.text || ""; }).join("");
        let parsed = null;
        try { parsed = JSON.parse(text); } catch (error) { details.push(models[index] + " رد مش JSON"); continue; }
        const specsArabic = Array.isArray(parsed.specsArabic) ? parsed.specsArabic.slice(0, 20).map(function (item) {
          return { label: String((item && item.label) || "").trim(), value: String((item && item.value) || "").trim() };
        }) : [];
        return {
          ok: true,
          nameArabic: String(parsed.nameArabic || "").trim(),
          descriptionArabic: String(parsed.descriptionArabic || "").trim(),
          specsArabic: specsArabic,
          provider: "gemini"
        };
      } catch (error) {
        details.push(models[index] + ": " + ((error && error.message) || "failed"));
      }
    }
  }
  aiLogRaw("Product translation failed", details.join(" | "));
  const statusMatch = /(\d{3})/.exec(details.join(" ") || "");
  return { ok: false, error: AI_BUSY_MESSAGE, status: statusMatch ? Number(statusMatch[1]) : 0 };
}

async function translateProduct(product, env) {
  const name = product.name || "";
  const description = product.description || "";
  const specLines = (product.specs || []).map(function (item) { return item.label + ": " + item.value; });
  const specText = specLines.join("\n");

  if (!name && !description && !specText) {
    return { ok: true, provider: "", error: "", product: withArabic(product, "", "", []) };
  }

  /* طلب واحد بيرجّع الاسم والوصف والمواصفات مترجمين مع بعض: أسرع بكتير من تلات طلبات
     متتالية على موديل بطيء، وبيحافظ على ترتيب المواصفات زي الأصل. */
  if (aiProvider(env)) {
    const oneShot = await translateProductViaAi(product, env);
    if (oneShot.ok) {
      return {
        ok: true,
        provider: oneShot.provider,
        aiNote: "",
        error: "",
        product: withArabic(product, oneShot.nameArabic, oneShot.descriptionArabic, oneShot.specsArabic)
      };
    }
    return { ok: false, provider: "", aiNote: "", error: oneShot.error, status: oneShot.status || 0, product: withArabic(product, "", "", []) };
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

  const aiNote = (results.find(function (item) { return item && item.aiNote; }) || {}).aiNote || "";
  return {
    ok: ok,
    provider: provider,
    aiNote: aiNote,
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
  let aiError = "";
  if (ai) {
    try {
      const translated = await translateWithAi(value, ai, env);
      if (translated) return { ok: true, text: translated, provider: ai, aiNote: "" };
    } catch (error) {
      /* سبب فشل الموديل بيتقال في آخر الرسالة بدل ما يضيع، عشان نعرف نظبط إيه. */
      aiError = ai + ": " + (error && error.message ? error.message : "failed");
    }
  }

  /* مفيش رجوع للمترجم المجاني: ترجمته على المصطلحات الفنية بتطلع كلام مالوش معنى،
     والكتالوج بتاعه أنضف من غير ترجمة ما يبقى فيها غلط. */
  return { ok: false, text: "", provider: "", aiNote: aiError, error: "الترجمة العربية مش متاحة دلوقتي. رد جوجل: " + (aiError || "مفيش مفتاح أو مفيش رد") };
}

/* Keyless Google endpoint. One request per line when the text has lines, so the
   Arabic comes back with the same number of lines as the English. */
async function translateWithGoogle(text) {
  const value = String(text || "").trim();
  if (!value) return "";
  const hasLines = value.indexOf("\n") >= 0;
  if (value.length <= 1400) {
    const whole = await googleTranslateOne(value);
    if (!hasLines) return whole;
    const inLines = value.split("\n").filter(function (line) { return line.trim(); }).length;
    const outLines = whole.split("\n").filter(function (line) { return line.trim(); }).length;
    if (outLines === inLines) return whole;
  }
  if (hasLines) {
    const out = [];
    const lines = value.split("\n");
    for (let index = 0; index < lines.length; index++) {
      const line = lines[index];
      if (!line.trim()) { out.push(""); continue; }
      out.push(await googleTranslateOne(line));
      await sleep(250);
    }
    return out.join("\n").trim();
  }
  const chunks = splitForTranslation(value, 1400);
  const parts = [];
  for (let index = 0; index < chunks.length; index++) {
    parts.push(await googleTranslateOne(chunks[index]));
    await sleep(250);
  }
  return parts.join(" ").trim();
}

async function googleTranslateOne(chunk) {
  const hosts = [GOOGLE_CHROME_BASE, GOOGLE_GTX_BASE];
  let lastError = null;
  for (let host = 0; host < hosts.length; host++) {
    const url = hosts[host] + encodeURIComponent(chunk);
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        const response = await fetch(url, {
          headers: { "user-agent": GOOGLE_UA, "accept": "*/*" },
          signal: timeoutSignal(12000)
        });
        if (response.status === 429 || response.status === 503) {
          lastError = new Error("google " + response.status);
          if (attempt === 0) { await sleep(1200); continue; }
          break;
        }
        if (!response.ok) { lastError = new Error("google " + response.status); break; }
        const data = await response.json();
        const out = host === 0 ? parseChromeTranslation(data) : parseGtxTranslation(data);
        if (!out.trim()) { lastError = new Error("google empty"); break; }
        return out.trim();
      } catch (error) {
        lastError = error;
        if (attempt === 0) { await sleep(1200); continue; }
        break;
      }
    }
  }
  throw lastError || new Error("google failed");
}

function parseChromeTranslation(data) {
  if (!Array.isArray(data)) return "";
  let out = "";
  for (let index = 0; index < data.length; index++) {
    const item = data[index];
    if (Array.isArray(item)) { if (typeof item[0] === "string") out += item[0]; }
    else if (typeof item === "string") out += item;
  }
  return out;
}

function parseGtxTranslation(data) {
  const segments = data && Array.isArray(data[0]) ? data[0] : [];
  let out = "";
  for (let index = 0; index < segments.length; index++) {
    const part = segments[index];
    if (Array.isArray(part) && typeof part[0] === "string") out += part[0];
  }
  return out;
}

function sleep(ms) {
  return new Promise(function (resolve) { setTimeout(resolve, ms); });
}

/* Split at sentence ends, then at spaces, so each request stays short. */
function splitForTranslation(text, max) {
  const chunks = [];
  let current = "";
  const pieces = String(text).split(/(?<=[.!?;\u061B])\s+/);
  for (let index = 0; index < pieces.length; index++) {
    const piece = pieces[index];
    if (!current) { current = piece; continue; }
    if ((current + " " + piece).length <= max) { current += " " + piece; continue; }
    chunks.push(current);
    current = piece;
  }
  if (current) chunks.push(current);
  const out = [];
  for (let index = 0; index < chunks.length; index++) {
    let chunk = chunks[index];
    while (chunk.length > max) {
      let cut = chunk.lastIndexOf(" ", max);
      if (cut < max * 0.5) cut = max;
      out.push(chunk.slice(0, cut).trim());
      chunk = chunk.slice(cut).trim();
    }
    if (chunk) out.push(chunk);
  }
  return out.length ? out : [String(text)];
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
    /* أسماء الموديلات القديمة بترجع 404 على المفاتيح الجديدة، فبنجرب اللي بعده بدل ما
       الترجمة تفشل كلها. gemini-2.0-flash كان بيوقع كده بالظبط. */
    const models = [env.GEMINI_TRANSLATE_MODEL, "gemini-3.8-flash", "gemini-2.5-flash", "gemini-2.5-flash-lite"].filter(Boolean);
    let lastStatus = 0;
    let lastDetail = "";
    for (let index = 0; index < models.length; index++) {
      const model = models[index];
      const response = await fetch("https://generativelanguage.googleapis.com/v1beta/models/" + encodeURIComponent(model) + ":generateContent?key=" + encodeURIComponent(key), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: TRANSLATE_PROMPT }] },
          contents: [{ role: "user", parts: [{ text: text }] }],
          generationConfig: { temperature: 0.2 }
        }),
        signal: timeoutSignal(45000)
      });
      if (!response.ok) {
        lastStatus = response.status;
        const detail = await response.text().catch(function () { return ""; });
        lastDetail = (model + " " + response.status + " " + String(detail || "").replace(/\s+/g, " ").slice(0, 220));
        if (response.status === 404) continue;
        throw new Error("AI " + response.status + " " + String(detail || "").replace(/\s+/g, " ").slice(0, 220));
      }
      const data = await response.json();
      const parts = data && data.candidates && data.candidates[0] && data.candidates[0].content && data.candidates[0].content.parts;
      return Array.isArray(parts) ? parts.map(function (item) { return item.text || ""; }).join("").trim() : "";
    }
    throw new Error("AI " + (lastStatus || 404) + " " + lastDetail);
  }
  return "";
}

/* ترجمة نص طويل من غير موديل: قطع صغيرة على المترجم السريع، ولو رفض نجرب التاني. */
async function translateKeyless(text) {
  const chunks = chunkText(text, 480);
  const out = [];
  for (let index = 0; index < chunks.length; index++) {
    const chunk = chunks[index];
    let done = false;
    try {
      const translated = await translateWithGoogle(chunk);
      if (translated) { out.push(translated); done = true; }
    } catch (error) { /* جرّب MyMemory */ }
    if (!done) {
      try {
        const translated = await translateWithMyMemory(chunk);
        if (translated) { out.push(translated); done = true; }
      } catch (error) { /* اقع للرسالة */ }
    }
    if (!done) throw new Error("جوجل وميموري رفضوا الطلب على جزء من النص.");
  }
  return out.join("\n");
}

async function myMemoryRequest(chunk, source, viaProxy) {
  const query = "https://api.mymemory.translated.net/get?q=" + encodeURIComponent(chunk) + "&langpair=" + source + "|ar";
  /* لما الموقع بيرفض IP الوركر، بنعدي الطلب من نفس البروكسي اللي بنستخدمه للصفحات المحجوبة. */
  const target = viaProxy ? "https://api.allorigins.win/raw?url=" + encodeURIComponent(query) : query;
  const response = await fetch(target, { headers: { "user-agent": UA }, signal: timeoutSignal(viaProxy ? 22000 : 12000) });
  if (!response.ok) throw new Error("MyMemory " + response.status);
  const data = await response.json();
  const translated = data && data.responseData && data.responseData.translatedText;
  if (!translated) throw new Error("رد فارغ من المترجم");
  if (/MYMEMORY WARNING|QUERY LENGTH LIMIT|INVALID LANGUAGE|USED ALL AVAILABLE/i.test(String(translated))) {
    throw new Error("MyMemory: " + String(translated).replace(/\s+/g, " ").slice(0, 120));
  }
  return decodeEntities(String(translated)).trim();
}

async function translateWithMyMemory(text) {
  const chunks = chunkText(text, 450).slice(0, 12);
  const source = guessSourceLanguage(text);
  let lastError = "";
  for (const viaProxy of [false, true]) {
    try {
      const parts = [];
      for (let index = 0; index < chunks.length; index++) {
        parts.push(await myMemoryRequest(chunks[index], source, viaProxy));
      }
      if (parts.length) return parts.join("\n");
    } catch (error) {
      lastError = (error && error.message) || "failed";
    }
  }
  throw new Error("MyMemory رفض الطلب من السيرفر ومن البروكسي: " + lastError);
}

/* المترجم المجاني لازم يعرف لغة الأصل: كتالوجات المتاجر الأوروبية ألماني أو إنجليزي. */
function guessSourceLanguage(text) {
  const value = String(text || "");
  if (/[äöüßÄÖÜ]/.test(value)) return "de";
  const german = (value.match(/\b(?:und|für|mit|ohne|Stück|Größe|Gewicht|Material|Ausführung|Lieferumfang|aus|der|die|das)\b/gi) || []).length;
  const english = (value.match(/\b(?:and|for|with|without|piece|size|weight|material|type|from|the)\b/gi) || []).length;
  return german > english ? "de" : "en";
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


function json(body, status) {
  return new Response(JSON.stringify(body), {
    status: status || 200,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store"
    }
  });
}

  return async function importProductLinkRoute(request, env) {
    if (request.method === "OPTIONS") {
      return new Response(null, { status: 204, headers: {
        "Access-Control-Allow-Origin": "*",
        "Access-Control-Allow-Headers": "authorization, content-type",
        "Access-Control-Allow-Methods": "POST, OPTIONS",
        "Access-Control-Max-Age": "86400"
      }});
    }
    if (request.method !== "POST") return onRequestGet();
    return onRequestPost({ request, env });
  };
})();

async function serveStore(request, env, ctx) {
    const url = new URL(request.url);
    const productRedirect = productLinkRedirect(request, url);
    if (productRedirect) return productRedirect;
    /* The cashier was deleted on the owner's order. Some edge nodes kept answering
       its old page from cache, so refuse these paths here before any asset lookup. */
    if (/^\/panel\/pos(\.html|\.js|\.css)?$/i.test(url.pathname) || /^\/cashier-gumroad-preview(\.html)?$/i.test(url.pathname)) {
      return new Response("Not found", {status:404, headers:{"content-type":"text/plain; charset=utf-8","cache-control":"no-store","x-robots-tag":"noindex"}});
    }
    /* لينك قديم بصيغة .html (بوكمارك، QR مطبوع، لينك على فيسبوك): سيرفر Pages بيرد 308،
       والمتصفح اللي لسه عليه نسخة قديمة من الـ service worker بيفشل معاها (ERR_FAILED).
       فبنجيب الصفحة النضيفة هنا وبنرجّعها 200 على نفس اللينك. */
    if (/\.html$/i.test(url.pathname)) {
      const pretty = url.pathname.replace(/\/index\.html$/i, "/").replace(/\.html$/i, "");
      try {
        const direct = await env.ASSETS.fetch(new Request(new URL(pretty + url.search, url.origin).toString(), request));
        if (direct && direct.status === 200) {
          const directType = String(direct.headers.get("content-type") || "");
          /* An index file served at its own address: pin the base so a relative asset URL
             still resolves inside that folder instead of at the site root. */
          if (directType.includes("text/html") && pretty.endsWith("/")) {
            let directHtml = await direct.text();
            if (!/<base\s/i.test(directHtml)) {
              directHtml = directHtml.replace(/<head(\s[^>]*)?>/i, function (match) { return match + '<base href="' + pretty + '">'; });
            }
            const directHeaders = new Headers(direct.headers);
            directHeaders.delete("content-length");
            directHeaders.delete("content-encoding");
            directHeaders.set("content-type", "text/html; charset=utf-8");
            return new Response(directHtml, {status:200, headers:directHeaders});
          }
          return direct;
        }
      } catch (_) {}
    }
    /* مسار فولدر من غير الشرطة الأخيرة: Pages بيرد 308 على /brands/، والمتصفح اللي مايكملش
       التحويل بيورّي «الصفحة مش موجودة». بنجيب صفحة الفولدر هنا ونرجّعها 200، وبنثبّت
       <base> عشان أي مسار نسبي جوه الصفحة يفضل يتقرأ صح من غير الشرطة. */
    if (!url.pathname.endsWith("/") && !/^\/(api|assets|img|go|fb-product-image|share-card-image)(\/|$)/i.test(url.pathname)) {
      try {
        /* «/brands/index» هو العنوان النضيف لملف index: بيتبص على الفولدر نفسه. */
        const dirPath = /\/index$/i.test(url.pathname) ? url.pathname.replace(/\/index$/i, "/") : url.pathname + "/";
        const dirUrl = new URL(dirPath + url.search, url.origin);
        const dirResponse = await env.ASSETS.fetch(new Request(dirUrl.toString(), request));
        if (dirResponse && dirResponse.status === 200) {
          const dirType = String(dirResponse.headers.get("content-type") || "");
          if (!dirType.includes("text/html")) return dirResponse;
          let dirHtml = await dirResponse.text();
          if (!/<base\s/i.test(dirHtml)) {
            dirHtml = dirHtml.replace(/<head(\s[^>]*)?>/i, function (match) {
              return match + '<base href="' + dirPath + '">';
            });
          }
          const dirHeaders = new Headers(dirResponse.headers);
          dirHeaders.delete("content-length");
          dirHeaders.delete("content-encoding");
          dirHeaders.set("content-type", "text/html; charset=utf-8");
          dirHeaders.set("cache-control", "no-store, max-age=0");
          dirHeaders.set("x-dawly-directory", "1");
          return new Response(dirHtml, {status:200, headers:dirHeaders});
        }
      } catch (_) { /* مش فولدر: نكمّل بالطريق العادي */ }
    }
    if (url.pathname.startsWith("/go/")) {
      let id = "";
      try { id = decodeURIComponent(url.pathname.slice(4)); } catch (_) {}
      /* كاميرا الموبايل أو متصفح بيحط شرطة زيادة في الآخر أو باراميتر: نشيلهم بدل 404. */
      id = normalizeProductId(id);
      if (!id || id.length > 120 || id.includes("/") || id === "." || id === "..") {
        return new Response("QR link not valid", {status:404, headers:{"content-type":"text/plain; charset=utf-8","cache-control":"no-store"}});
      }
      const target = /^\d{1,6}$/.test(id)
        ? new URL("/home.html?v=fresh2#/product/" + id, url.origin)
        : new URL("/product?id=" + encodeURIComponent(id), url.origin);
      /* 302 مش كفاية: الـservice worker على الموبايل بيمسك تنقّل الصفحة وبيرجّع رد
         التحويل فاضي، فالمتصفح بيقفل الصفحة بـERR_FAILED (ده اللي كان بيخلي مسح
         الـQR مايشتغلش). صفحة صغيرة بتعمل التحويل بنفسها بتوصل لنفس المكان وبتشتغل
         على أي نسخة service worker، حتى القديمة اللي لسه على الفون. */
      const targetHref = target.toString();
      const html = '<!doctype html><html lang="ar" dir="rtl"><meta charset="utf-8">'
        + '<meta name="viewport" content="width=device-width,initial-scale=1">'
        + '<meta name="robots" content="noindex">'
        + '<title>الدولي — جارٍ فتح المنتج</title>'
        + '<script>location.replace(' + JSON.stringify(targetHref) + ');</script>'
        + '<body style="margin:0;min-height:100vh;display:grid;place-items:center;background:#0b0d10;color:#eef1f4;font-family:Cairo,Tahoma,Arial,sans-serif;text-align:center;padding:24px">'
        + '<div><p style="font-size:15px;font-weight:800;margin:0 0 14px">جارٍ فتح صفحة المنتج…</p>'
        + '<p style="margin:0"><a href="' + targetHref.replace(/&/g, "&amp;").replace(/"/g, "&quot;") + '" style="color:#ff8a90;font-weight:800;font-size:14px">اضغط هنا لو الصفحة ما فتحتش</a></p></div></body></html>';
      return new Response(html, {status:200, headers:{"content-type":"text/html; charset=utf-8","cache-control":"no-store"}});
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
    if (url.pathname === "/share-card-image") {
      const cardId = String(url.searchParams.get("id") || "").trim();
      if (!/^[A-Za-z0-9_-]{1,60}$/.test(cardId) || !env.ASSETS) return productImageMissing();
      const asset = await env.ASSETS.fetch(new Request(url.origin + "/assets/share-cards/" + encodeURIComponent(cardId) + ".txt", {method:"GET"}));
      if (!asset || !asset.ok) return productImageMissing();
      const b64 = (await asset.text()).replace(/\s/g, "");
      if (!b64 || b64.length > 400000) return productImageMissing();
      return imageDataResponse("data:image/jpeg;base64," + b64);
    }
    if (url.pathname === "/product") return handleProductPage(request, env);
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
    if (url.pathname === "/api/admin/visits") return handleAdminVisits(request, env);
    if (url.pathname === "/api/admin/smart-numbers") return handleAdminSmartNumbers(request, env);
    if (url.pathname === "/api/admin/insights") return handleAdminInsights(request, env);
    if (url.pathname === "/api/insights/event") return handleInsightEvent(request, env);
    if (url.pathname === "/api/session-ping") return handleSessionPing(request, env);
    if (url.pathname === "/api/search-miss") return handleSearchMiss(request, env);
    if (url.pathname === "/api/admin/live-visitors") return handleAdminLiveVisitors(request, env);
    if (url.pathname === "/api/admin/visit-geo") return handleAdminVisitGeo(request, env, url);
    if (url.pathname === "/api/admin/owner-device") return handleAdminOwnerDevice(request, env);
    if (url.pathname === "/api/visit-counts") return handleVisitCounts(request, env, ctx);
    if (url.pathname === "/api/notify-order") return handleNotifyOrder(request, env, ctx);
    if (url.pathname === "/api/shipping") return handleShipping(request);
    if (url.pathname === "/api/admin/video-link") return handleAdminVideoLink(request, env);
    if (url.pathname === "/api/admin/market") return handleAdminMarket(request, env);
    if (url.pathname === "/api/admin/video-search") return handleAdminVideoSearch(request, env);
    if (url.pathname === "/api/store-status") return handleStoreStatus(request, env);
    if (url.pathname === "/api/admin/store-status") return handleAdminStoreStatus(request, env);
    if (url.pathname === "/api/order") return handleOrderSave(request, env);
    if (url.pathname === "/api/order-status") return handlePublicOrderStatus(request, env);
    if (url.pathname === "/api/customer-auth/signup") return handleCustomerAuth(request, env, "signup");
    if (url.pathname === "/api/customer-auth/login") return handleCustomerAuth(request, env, "login");
    if (url.pathname === "/api/customer-auth/me") return handleCustomerAuth(request, env, "me");
    if (url.pathname === "/api/customer-auth/logout") return handleCustomerAuth(request, env, "logout");
    if (url.pathname === "/api/customer-auth/facebook/start") return handleCustomerSocial(request, env, "facebook", "start");
    if (url.pathname === "/api/customer-auth/facebook/callback") return handleCustomerSocial(request, env, "facebook", "callback");
    if (url.pathname === "/api/customer-auth/google/start") return handleCustomerSocial(request, env, "google", "start");
    if (url.pathname === "/api/customer-auth/google/callback") return handleCustomerSocial(request, env, "google", "callback");
    if (url.pathname === "/api/customer-auth/social/complete") return handleCustomerSocialComplete(request, env);
    if (url.pathname === "/api/customer-auth/email-status") return customerJson({ configured: emailOtpConfigured(env) }, 200, request);
    if (url.pathname === "/api/customer-auth/recovery/request") return handleCustomerRecoveryRequest(request, env);
    if (url.pathname === "/api/customer-auth/recovery/reset") return handleCustomerRecoveryReset(request, env);
    if (url.pathname === "/api/admin/customers") return handleAdminCustomers(request, env);
    if (url.pathname === "/api/admin/orders") return handleAdminOrders(request, env);
    if (url.pathname === "/api/admin/cart-events") return handleAdminCartEvents(request, env, url);
    if (url.pathname === "/api/admin/cart-event") return handleAdminCartEventDelete(request, env, url);
    if (url.pathname === "/api/admin/order-status") return handleAdminOrderStatus(request, env);
    if (url.pathname === "/api/admin/order") return handleAdminOrderDelete(request, env);
    if (url.pathname === "/api/temp-cleanup-orders") return handleTempCleanupOrders(request, env);
    if (url.pathname === "/api/admin/onesignal-key") return handleOneSignalKey(request, env);
    if (url.pathname === "/api/product-videos") return handleProductVideos(request, env, url);
    if (url.pathname === "/api/product-view-count") return handleProductViewCount(request, env);
    if (url.pathname === "/api/product-interest") return handleProductInterest(request, env);
    if (url.pathname === "/api/bundle-signals") return handleBundleSignals(request, env);
    if (url.pathname === "/api/admin/discount-codes") return handleAdminDiscountCodes(request, env);
    if (url.pathname === "/api/discount-code") return handleDiscountCode(request, env, url);
    if (url.pathname === "/api/admin/auto-discounts") return handleAdminAutoDiscounts(request, env);
    if (url.pathname === "/api/auto-discounts") return handlePublicAutoDiscounts(request, env);
    if (url.pathname === "/api/admin/review-link") return request.method === "DELETE" ? handleAdminReviewLinkDelete(request, env, url) : handleAdminReviewLink(request, env);
    if (url.pathname === "/api/review") return request.method === "POST" ? handleReviewSubmit(request, env) : handleReviewInfo(request, env, url);
    if (url.pathname === "/api/traffic-source") return handleTrafficSource(request, env);
    if (url.pathname === "/api/store-events") return handleStoreEvents(request, env);
    if (url.pathname === "/api/store-events-clear") return handleStoreEventClears(request, env);
    if (url.pathname === "/api/admin/product-price") return handleAdminProductPrice(request, env, url);
    if (url.pathname === "/api/admin/catalog-product") return handleAdminCatalogProduct(request, env, url);
    if (url.pathname === "/api/admin/catalog-update") return handleAdminCatalogUpdate(request, env, url);
    if (url.pathname === "/api/admin/catalog-backup") return handleAdminCatalogBackup(request, env, url);
    if (url.pathname === "/api/admin/product-image") return handleAdminProductImage(request, env);
    if (url.pathname === "/api/admin/catalog-purge") return handleAdminCatalogPurge(request, env, url);
    if (url.pathname === "/api/admin/github-token") return handleAdminGithubToken(request, env);
    if (url.pathname === "/api/import-product-link") return handleImportProductLink(request, env);
    if (url.pathname === "/api/translate-product") return handleTranslateProductRequest ? handleTranslateProductRequest(request, env) : new Response(JSON.stringify({ok:false, error:"الخدمة مش جاهزة."}), {status:503, headers:{"content-type":"application/json; charset=utf-8"}});
    if (url.pathname === "/api/admin/brand-logo") return handleAdminBrandLogo(request, env);
    if (url.pathname === "/api/brand-logos") return handleBrandLogos(request, env);
    if (url.pathname === "/api/product-likes") return handleProductLikes(request, env);
    if (url.pathname === "/api/image-store-stats") {
      const db = await ensureProductImageStore(env);
      if (!db) return new Response(JSON.stringify({ok:false, error:"store unavailable"}), {status:503, headers:{"content-type":"application/json; charset=utf-8","cache-control":"no-store"}});
      try {
        const row = await db.prepare("SELECT COUNT(*) AS count, COALESCE(SUM(bytes), 0) AS bytes, MAX(updated_at) AS updated_at FROM product_images").first();
        return new Response(JSON.stringify({ok:true, count:Number(row && row.count) || 0, bytes:Number(row && row.bytes) || 0, updatedAt:Number(row && row.updated_at) || 0}), {status:200, headers:{"content-type":"application/json; charset=utf-8","cache-control":"no-store"}});
      } catch (error) {
        return new Response(JSON.stringify({ok:false, error:safeErrorMessage(error)}), {status:500, headers:{"content-type":"application/json; charset=utf-8","cache-control":"no-store"}});
      }
    }
    /* The catalogue revision on its own, a few bytes, so an open page can tell in one cheap
       request whether a price changed under it. */
    if (url.pathname === "/api/catalog-rev") {
      const rev = await catalogRevision(env);
      return new Response(JSON.stringify({rev}), {status:200, headers:{
        "content-type":"application/json; charset=utf-8",
        "cache-control":"no-store",
        "access-control-allow-origin":"*",
        "x-content-type-options":"nosniff"
      }});
    }
    if (url.pathname === "/api/catalog") {
      /* The keys are versioned so a stuck cache entry cannot pin the shop to an old
         catalog; bump the version whenever the catalog shape changes. The revision is part
         of the key as well: a save bumps it, so no datacentre can keep serving a price the
         owner has already changed (clearing the cache only ever reached one datacentre). */
      const rev = await catalogRevision(env);
      const cacheKey = new Request(url.origin + CATALOG_PUBLIC_VERSION_KEY + "&rev=" + rev, {method:"GET"});
      const staleKey = new Request(url.origin + CATALOG_PUBLIC_STALE_KEY + "&rev=" + rev, {method:"GET"});
      const cache = caches.default;
      const cached = await cache.match(cacheKey);
      if (cached) return cached;

      try {
        const sourceReport = {};
        const products = await loadProducts(env.FIRESTORE_API_KEY || FIREBASE_WEB_API_KEY, env, {report:sourceReport});
        const payload = {products:publicCatalogue(products), updatedAt:Date.now()};
        const response = new Response(JSON.stringify(payload), {status:200, headers:{
          "content-type":"application/json; charset=utf-8",
          "cache-control":"public, max-age=30, s-maxage=600, stale-while-revalidate=3600",
          "x-content-type-options":"nosniff",
          "x-catalog-rev": String(rev),
          "x-catalog-source": String(sourceReport.source || "unknown")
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
          "x-robots-tag":"noindex, nofollow",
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

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    /* While the shop is closed every storefront page answers with the maintenance screen,
       before any asset is read, so there is nothing to reach around and no order button on
       any page. The panel and the API are untouched. */
    if (await storeIsClosed(env)) {
      const closed = closedStoreResponse(request, url);
      if (closed) return closed;
    }
    const response = withFreshDocumentCache(await withSwUpdateSnippet(await withNewDomainHtml(await serveStore(request, env, ctx), request), url), url);
    // Counting never delays the page: the write runs after the response is on its way.
    recordPageview(request, env, ctx, url, response);
    return response;
  }
};

