const PROJECT_ID = "wurth-29a1b";
const ALLOWED_EMAILS = new Set(["elgoharemahmoud@gmail.com", "ahmedelgohare90@gmail.com"]);
const ALLOWED_ORIGINS = new Set([
  "https://aldawly.pages.dev", "https://aldawly-website.pages.dev",
  "https://aldawlytools.com.eg",
  "https://www.aldawlytools.com.eg"
]);
const GOOGLE_KEYS_URL = "https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com";

function json(data, status = 200, origin = "") {
  const headers = { "content-type": "application/json; charset=utf-8", "cache-control": "no-store", "vary": "Origin" };
  if (ALLOWED_ORIGINS.has(origin)) {
    headers["access-control-allow-origin"] = origin;
    headers["access-control-allow-headers"] = "Authorization, Content-Type";
    headers["access-control-allow-methods"] = "POST, OPTIONS";
  }
  return new Response(JSON.stringify(data), { status, headers });
}
function decodeBase64Url(value) {
  const normalized = value.replace(/-/g, "+").replace(/_/g, "/");
  return Uint8Array.from(atob(normalized + "=".repeat((4 - normalized.length % 4) % 4)), c => c.charCodeAt(0));
}
async function verifyFirebaseToken(token) {
  const parts = String(token || "").split(".");
  if (parts.length !== 3) throw new Error("invalid-token");
  const header = JSON.parse(new TextDecoder().decode(decodeBase64Url(parts[0])));
  const claims = JSON.parse(new TextDecoder().decode(decodeBase64Url(parts[1])));
  const now = Math.floor(Date.now() / 1000);
  if (header.alg !== "RS256" || !header.kid || claims.aud !== PROJECT_ID ||
      claims.iss !== "https://securetoken.google.com/" + PROJECT_ID ||
      !claims.sub || !claims.exp || claims.exp <= now || claims.iat > now + 60) throw new Error("invalid-token");
  const keyResponse = await fetch(GOOGLE_KEYS_URL, { cf: { cacheTtl: 3600, cacheEverything: true } });
  if (!keyResponse.ok) throw new Error("key-fetch-failed");
  const keys = await keyResponse.json();
  const jwk = (keys.keys || []).find(key => key.kid === header.kid);
  if (!jwk) throw new Error("unknown-key");
  const publicKey = await crypto.subtle.importKey("jwk", jwk, { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" }, false, ["verify"]);
  const valid = await crypto.subtle.verify("RSASSA-PKCS1-v1_5", publicKey, decodeBase64Url(parts[2]), new TextEncoder().encode(parts[0] + "." + parts[1]));
  if (!valid) throw new Error("invalid-signature");
  if (claims.email_verified !== true || !ALLOWED_EMAILS.has(String(claims.email || "").toLowerCase())) throw new Error("not-admin");
}
function decodeEntities(value) {
  return String(value || "")
    .replace(/&amp;/gi, "&").replace(/&quot;/gi, '"').replace(/&#39;|&apos;/gi, "'")
    .replace(/&lt;/gi, "<").replace(/&gt;/gi, ">").replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)))
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)));
}
function meta(html, key) {
  const tags = html.match(/<meta\\b[^>]*>/gi) || [];
  for (const tag of tags) {
    const attrs = {};
    const re = /([a-zA-Z_:][-a-zA-Z0-9_:.]*)\\s*=\\s*(?:"([^"]*)"|'([^']*)')/g;
    let match;
    while ((match = re.exec(tag))) attrs[match[1].toLowerCase()] = match[2] !== undefined ? match[2] : match[3];
    if (String(attrs.property || attrs.name || "").toLowerCase() === key.toLowerCase() && attrs.content) {
      return decodeEntities(attrs.content);
    }
  }
  return "";
}
function validFacebookUrl(raw) {
  let url;
  try { url = new URL(raw); } catch (_) { return null; }
  const host = url.hostname.toLowerCase();
  if (url.protocol !== "https:" || !(host === "facebook.com" || host.endsWith(".facebook.com") || host === "fb.watch")) return null;
  url.hash = "";
  return url;
}
export async function onRequest(context) {
  const request = context.request;
  const origin = request.headers.get("Origin") || "";
  if (request.method === "OPTIONS") {
    if (!ALLOWED_ORIGINS.has(origin)) return new Response(null, { status: 403 });
    return new Response(null, { status: 204, headers: {
      "access-control-allow-origin": origin, "access-control-allow-headers": "Authorization, Content-Type",
      "access-control-allow-methods": "POST, OPTIONS", "access-control-max-age": "86400", "vary": "Origin"
    }});
  }
  if (request.method !== "POST") return json({ error: "الطلب غير مدعوم." }, 405, origin);
  if (!ALLOWED_ORIGINS.has(origin)) return json({ error: "مصدر الطلب غير مسموح." }, 403, origin);
  try {
    const match = (request.headers.get("Authorization") || "").match(/^Bearer\s+(.+)$/i);
    if (!match) return json({ error: "سجّل الدخول بحساب الإدارة أولًا." }, 401, origin);
    try { await verifyFirebaseToken(match[1]); }
    catch (error) {
      const denied = error && error.message === "not-admin";
      return json({ error: denied ? "هذا الحساب غير مصرح له باستيراد المنتجات." : "انتهت جلسة الدخول أو تعذر التحقق منها. سجّل الدخول مرة أخرى." }, denied ? 403 : 401, origin);
    }
    const body = await request.json();
    const url = validFacebookUrl(body && body.url);
    if (!url) return json({ error: "ضع رابط منشور أو صورة من Facebook بصيغة صحيحة." }, 400, origin);
    let response;
    let current = url;
    for (let i = 0; i < 4; i++) {
      response = await fetch(current.toString(), {
        redirect: "manual",
        headers: { "user-agent": "Mozilla/5.0 (compatible; DawlyProductImporter/1.0)", "accept": "text/html,application/xhtml+xml" }
      });
      if ([301, 302, 303, 307, 308].includes(response.status)) {
        const location = response.headers.get("location");
        if (!location) break;
        const next = validFacebookUrl(new URL(location, current).toString());
        if (!next) return json({ error: "رابط التحويل خارج نطاق Facebook غير مسموح." }, 400, origin);
        current = next;
        continue;
      }
      break;
    }
    if (!response || !response.ok) return json({ error: "فيسبوك لم يسمح بقراءة المنشور آليًا. جرّب رابط مشاركة عام مباشر، أو استخدم لصق النص والصورة داخل النموذج." }, 422, origin);
    const type = response.headers.get("content-type") || "";
    if (!type.includes("text/html")) return json({ error: "الرابط لا يعرض صفحة منشور قابلة للقراءة." }, 422, origin);
    const html = await response.text();
    if (html.length > 2_500_000) return json({ error: "صفحة المنشور أكبر من الحد المسموح." }, 413, origin);
    const title = meta(html, "og:title") || meta(html, "twitter:title");
    const description = meta(html, "og:description") || meta(html, "description") || meta(html, "twitter:description");
    const image = meta(html, "og:image") || meta(html, "og:image:url") || meta(html, "twitter:image");
    if (!title && !description && !image) {
      return json({ error: "وصلنا إلى Facebook، لكنه لم يعرض بيانات المنشور (قد يطلب تسجيل الدخول أو يمنع المعاينة). استخدم لصق النص والصورة داخل النموذج." }, 422, origin);
    }
    return json({ product: { title: title.slice(0, 300), description: description.slice(0, 5000), image: image.slice(0, 2000) }, source: "facebook" }, 200, origin);
  } catch (error) {
    return json({ error: "تعذر استيراد المنشور حاليًا. حاول مرة أخرى." }, 500, origin);
  }
}
