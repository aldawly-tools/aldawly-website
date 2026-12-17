/* Harness محلي لبوت الواتساب: بيشغّل نفس كود الفانكشن اللي هيتنشر على Cloudflare،
   بقاعدة D1 حقيقية (node:sqlite) وبوابة واتساب وهمية، ويطبع ردود البوت على رسائل
   عملاء حقيقيين الشكل. مفيش أي اتصال بميتا.

   التشغيل:  node run.mjs            (يطبع المحادثات)
             node run.mjs --serve    (ويشغّل كمان صندوق الوارد على 127.0.0.1:8787/wa/)
*/
import { DatabaseSync } from "node:sqlite";
import { createHmac } from "node:crypto";
import { readFileSync } from "node:fs";
import { createServer } from "node:http";

const FUNCTION_PATH = new URL("../functions/api/wa/[[path]].js", import.meta.url).pathname;
const CATALOG_PATH = process.env.WA_CATALOG || "/tmp/live-catalog.json";
const APP_SECRET = "harness-app-secret";
const VERIFY_TOKEN = "harness-verify-token";

const { onRequest } = await import(FUNCTION_PATH);

function makeD1() {
  const db = new DatabaseSync(":memory:");
  db.exec("PRAGMA journal_mode = MEMORY");
  return {
    prepare(sql) {
      let args = [];
      const api = {
        bind(...values) { args = values; return api; },
        async run() { const info = db.prepare(sql).run(...args); return { success: true, meta: info }; },
        async first() { const row = db.prepare(sql).get(...args); return row ? { ...row } : null; },
        async all() { return { results: db.prepare(sql).all(...args).map(r => ({ ...r })) }; }
      };
      return api;
    }
  };
}

const outbound = [];
const realFetch = globalThis.fetch;
globalThis.fetch = async (input, init) => {
  const url = typeof input === "string" ? input : input.url;
  if (url.includes("/api/catalog")) {
    return new Response(readFileSync(CATALOG_PATH, "utf8"), { status: 200, headers: { "content-type": "application/json" } });
  }
  if (url.startsWith("https://graph.facebook.com/")) {
    const body = JSON.parse(init.body);
    outbound.push(body);
    return new Response(JSON.stringify({ messaging_product: "whatsapp", messages: [{ id: "wamid.OUT" + outbound.length }] }), {
      status: 200, headers: { "content-type": "application/json" }
    });
  }
  return realFetch(input, init);
};

const env = {
  WA_DEV_MODE: "1",
  WA_VERIFY_TOKEN: VERIFY_TOKEN,
  WA_APP_SECRET: APP_SECRET,
  WA_PHONE_NUMBER_ID: "102478722200000",
  WA_ACCESS_TOKEN: "harness-token",
  WA_DB: makeD1()
};

function payload({ waId, name, text, type = "text", id }) {
  const message = {
    from: waId,
    id: id || "wamid.IN" + Math.random().toString(36).slice(2, 10),
    timestamp: String(Math.floor(Date.now() / 1000)),
    type
  };
  if (type === "text") message.text = { body: text };
  if (type === "image") message.image = { id: "media-1", mime_type: "image/jpeg" };
  if (type === "audio") message.audio = { id: "media-2", mime_type: "audio/ogg" };
  return {
    object: "whatsapp_business_account",
    entry: [{
      id: "102478722200000",
      changes: [{
        field: "messages",
        value: {
          messaging_product: "whatsapp",
          metadata: { display_phone_number: "201024787222", phone_number_id: "102478722200000" },
          contacts: [{ profile: { name }, wa_id: waId }],
          messages: [message]
        }
      }]
    }]
  };
}

function signedRequest(body, { secret = APP_SECRET, path = "/api/wa/webhook", method = "POST" } = {}) {
  const raw = typeof body === "string" ? body : JSON.stringify(body);
  const signature = "sha256=" + createHmac("sha256", secret).update(raw).digest("hex");
  return new Request("https://aldawly-website.pages.dev" + path, {
    method,
    headers: { "content-type": "application/json", "x-hub-signature-256": signature },
    body: method === "GET" ? undefined : raw
  });
}

async function call(request, overrideEnv) {
  const response = await onRequest({ request, env: overrideEnv || env, next: async () => new Response("") });
  const bodyText = await response.text();
  let data = null;
  try { data = JSON.parse(bodyText); } catch (_) { data = bodyText; }
  return { status: response.status, data };
}

async function send(payloadBody) {
  return call(signedRequest(payloadBody));
}

const CUSTOMERS = [
  {
    waId: "201001234567", name: "محمود النجار",
    messages: ["السلام عليكم", "عندك بنسة برشام؟", "بكام؟", "وبكام الدرايفر الهوا الصغير", "بكام الدرايفر ده؟"]
  },
  {
    waId: "201112223334", name: "أحمد السباك",
    messages: ["عايز شاكوش ميكانيكا", "بتشحنوا لاسكندرية؟ الشحن بكام"]
  },
  {
    waId: "201223334445", name: "شركة النور للمقاولات",
    messages: ["عندكم بوكليز؟", "ينفع ارجع المنتج لو مش عاجبني؟", "عايز اشتري طقم مفاتيح كامل"]
  },
  {
    waId: "201055667788", name: "كريم",
    messages: ["DL00000205", "عندك حاجة بتقيس ضغط الكاوتش"]
  },
  {
    waId: "201099887766", name: "سمير",
    messages: ["؟؟", "[صورة] أداة زي دي عندكم؟", "عندك كنيبكس؟"]
  }
];

console.log("=== 1) تحقق ميتا (GET) ===");
const verifyOk = await call(new Request(
  "https://aldawly-website.pages.dev/api/wa/webhook?hub.mode=subscribe&hub.verify_token=" + VERIFY_TOKEN + "&hub.challenge=CHALLENGE-12345",
  { method: "GET" }
));
console.log("verify ok  ->", verifyOk.status, JSON.stringify(verifyOk.data));
const verifyBad = await call(new Request(
  "https://aldawly-website.pages.dev/api/wa/webhook?hub.mode=subscribe&hub.verify_token=wrong&hub.challenge=x",
  { method: "GET" }
));
console.log("verify bad ->", verifyBad.status, JSON.stringify(verifyBad.data));
const badSig = await call(signedRequest({ object: "x" }, { secret: "wrong-secret" }));
console.log("bad sig    ->", badSig.status, JSON.stringify(badSig.data));

console.log("\n=== 2) رسائل العملاء وردود البوت ===");
for (const customer of CUSTOMERS) {
  console.log("\n─────────────────────────────────────────────");
  console.log("👤 " + customer.name + "  (+" + customer.waId + ")");
  for (const line of customer.messages) {
    const isImage = line.startsWith("[صورة]");
    const text = isImage ? "" : line;
    await new Promise(resolve => setTimeout(resolve, 1100));
    const result = await send(payload({ waId: customer.waId, name: customer.name, text, type: isImage ? "image" : "text" }));
    const first = result.data && result.data.results && result.data.results[0] ? result.data.results[0] : {};
    console.log("\n  العميل: " + line);
    console.log("  البوت (" + (first.intent || "?") + (first.handoff ? " · تحويل" : "") + "):");
    for (const row of String(first.reply || "").split("\n")) console.log("    " + row);
  }
}

console.log("\n=== 3) إعادة إرسال نفس الرسالة (idempotency) ===");
const dupPayload = payload({ waId: "201001234567", name: "محمود النجار", text: "عندك بنسة برشام؟", id: "wamid.DUPLICATE1" });
await send(dupPayload);
const dupResult = await send(dupPayload);
console.log("second delivery ->", JSON.stringify(dupResult.data.results[0]));

console.log("\n=== 4) صندوق الوارد ===");
const list = await call(new Request("https://aldawly-website.pages.dev/api/wa/conversations", { method: "GET" }));
console.log("conversations:", JSON.stringify(list.data.counts));
for (const row of list.data.conversations) console.log("  ", row.wa_id, "|", row.name, "|", row.status, "|", (row.last_preview || "").slice(0, 40));

const target = list.data.conversations.find(c => c.status === "needs_human");
if (target) {
  const reply = await call(new Request("https://aldawly-website.pages.dev/api/wa/reply", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ wa_id: target.wa_id, body: "أهلاً يا فندم، البوكليز المتوفر عندنا 150 مم و6 بوصة. تحب أبعتلك السعر والتوفر؟" })
  }));
  console.log("رد صاحب المتجر ->", JSON.stringify(reply.data));
}

const noCreds = { ...env, WA_PHONE_NUMBER_ID: "", WA_ACCESS_TOKEN: "" };
const queued = await call(signedRequest(payload({ waId: "201055667788", name: "كريم", text: "بكام البوكليز" })), noCreds);
console.log("بدون رقم مربوط ->", JSON.stringify(queued.data.results[0] && { delivered: queued.data.results[0].delivered, line3: (queued.data.results[0].reply || "").split("\n")[2] }));

console.log("\n=== 5) health ===");
const health = await call(new Request("https://aldawly-website.pages.dev/api/wa/health", { method: "GET" }));
console.log(JSON.stringify(health.data));

console.log("\n=== 6) الصندوق من غير تسجيل دخول ===");
const noAuthEnv = { ...env, WA_DEV_MODE: "0" };
const denied = await call(new Request("https://aldawly-website.pages.dev/api/wa/conversations", { method: "GET" }), noAuthEnv);
console.log("بدون توكن ->", denied.status, JSON.stringify(denied.data));

if (process.argv.includes("--serve")) {
  const port = 8787;
  const page = readFileSync(new URL("../index.html", import.meta.url).pathname, "utf8");
  createServer(async (req, res) => {
    const url = new URL(req.url, "http://127.0.0.1:" + port);
    if (url.pathname === "/" || url.pathname === "/wa" || url.pathname === "/wa/") {
      res.writeHead(200, { "content-type": "text/html; charset=utf-8" });
      res.end(page);
      return;
    }
    if (url.pathname.startsWith("/api/wa/")) {
      const chunks = [];
      for await (const chunk of req) chunks.push(chunk);
      const body = chunks.length ? Buffer.concat(chunks) : undefined;
      const request = new Request("http://127.0.0.1:" + port + url.pathname + url.search, {
        method: req.method,
        headers: req.headers,
        body
      });
      const response = await onRequest({ request, env, next: async () => new Response("") });
      const buffer = Buffer.from(await response.arrayBuffer());
      res.writeHead(response.status, Object.fromEntries(response.headers));
      res.end(buffer);
      return;
    }
    res.writeHead(404).end("not found");
  }).listen(port, "127.0.0.1", () => console.log("\nصندوق الوارد شغال على http://127.0.0.1:" + port + "/wa/"));
}
