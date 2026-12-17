/* ── الدولي · بوت الواتساب ─────────────────────────────────────────────────────
   Pages Function يخدم كل المسارات تحت /api/wa/. الـ storefront worker
   (worker-core.js) مايشوفش المسارات دي: _middleware.js بيسلّم /api/wa/ للفانكشن دي
   على طول، فالكود ده معزول تمامًا عن المتجر.

   المسارات
     GET  /api/wa/webhook        تحقق ميتا (hub.challenge)
     POST /api/wa/webhook        رسائل ميتا (بتوقيع X-Hub-Signature-256)
     GET  /api/wa/health         إيه اللي متظبط وإيه اللي ناقص، من غير أي أسرار (عام)
     GET  /api/wa/me             مين اللي بيكلمنا (صاحب المتجر بس)
     GET  /api/wa/conversations  قايمة المحادثات
     GET  /api/wa/thread         محادثة واحدة ?wa_id=
     POST /api/wa/reply          رد صاحب المتجر
     POST /api/wa/mode           بوت / إنسان لمحادثة
     POST /api/wa/read           تصفير عدّاد غير المقروء

   التخزين: جداول D1 باسم wa_* في نفس قاعدة البيانات المربوطة بالمتجر (DB أو VISITS_DB).
   مفيش أي قراءة أو كتابة في جداول المتجر نفسها.

   ملاحظة عن التوقيت: كل التواريخ milliseconds.
   ─────────────────────────────────────────────────────────────────────────── */

const SITE = "https://aldawly-website.pages.dev";
const CATALOG_URL = SITE + "/api/catalog";
const DEFAULT_GRAPH_VERSION = "v27.0";
const FIREBASE_PROJECT_ID = "wurth-29a1b";
const OWNER_EMAILS = ["elgoharemahmoud@gmail.com", "ahmedelgohare90@gmail.com"];
const MAX_THREAD = 200;

/* ── ردود صغيرة ─────────────────────────────────────────────────────────── */

const json = (data, status = 200) =>
  new Response(JSON.stringify(data), {
    status,
    headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" }
  });
const text = (body, status = 200) =>
  new Response(body, {
    status,
    headers: { "content-type": "text/plain; charset=utf-8", "cache-control": "no-store" }
  });

function sameString(a, b) {
  if (typeof a !== "string" || typeof b !== "string" || a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i += 1) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

function hexToBytes(hex) {
  const clean = String(hex || "").trim();
  if (!/^[0-9a-fA-F]+$/.test(clean) || clean.length % 2) return null;
  const out = new Uint8Array(clean.length / 2);
  for (let i = 0; i < out.length; i += 1) out[i] = parseInt(clean.substr(i * 2, 2), 16);
  return out;
}

/* ميتا بتبعت sha256=<hex> على الجسم الخام بالظبط، والسر هو App Secret. */
async function signatureMatches(rawBody, header, appSecret) {
  const value = String(header || "");
  if (!value.startsWith("sha256=")) return false;
  const expected = hexToBytes(value.slice(7));
  if (!expected) return false;
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(appSecret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  );
  const digest = new Uint8Array(await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(rawBody)));
  if (digest.length !== expected.length) return false;
  let diff = 0;
  for (let i = 0; i < digest.length; i += 1) diff |= digest[i] ^ expected[i];
  return diff === 0;
}

/* ── التخزين (D1) ───────────────────────────────────────────────────────── */

function database(env) {
  return env.WA_DB || env.DB || env.VISITS_DB || null;
}

/* الجداول بتتعمل أول مرة لوحدها، زي ما المتجر بيعمل مع جداوله، علشان الإعداد يبقى
   ربط D1 وبس من غير خطوة migration يدوية. */
let schemaPromise = null;
async function ensureSchema(db) {
  if (schemaPromise) return schemaPromise;
  schemaPromise = (async () => {
    const statements = [
      `CREATE TABLE IF NOT EXISTS wa_conversations (
         wa_id TEXT PRIMARY KEY,
         name TEXT,
         status TEXT NOT NULL DEFAULT 'bot',
         last_at INTEGER NOT NULL DEFAULT 0,
         last_preview TEXT,
         last_direction TEXT,
         last_sender TEXT,
         unread INTEGER NOT NULL DEFAULT 0,
         handoff_reason TEXT,
         last_product_id TEXT,
         created_at INTEGER NOT NULL,
         updated_at INTEGER NOT NULL
       )`,
      `CREATE TABLE IF NOT EXISTS wa_messages (
         id TEXT PRIMARY KEY,
         wa_id TEXT NOT NULL,
         direction TEXT NOT NULL,
         sender TEXT NOT NULL,
         body TEXT NOT NULL,
         ts INTEGER NOT NULL,
         product_id TEXT,
         intent TEXT,
         delivered INTEGER NOT NULL DEFAULT 0,
         meta TEXT
       )`,
      `CREATE INDEX IF NOT EXISTS wa_messages_thread ON wa_messages (wa_id, ts)`,
      `CREATE INDEX IF NOT EXISTS wa_conversations_recent ON wa_conversations (last_at DESC)`
    ];
    for (const sql of statements) await db.prepare(sql).run();
    /* عمود اتضاف بعد أول نسخة: لو الجدول موجود من قبل، بنضيفه من غير ما نلمس بيانات */
    try {
      await db.prepare("ALTER TABLE wa_conversations ADD COLUMN last_product_id TEXT").run();
    } catch (_) { /* موجود بالفعل */ }
    try {
      await db.prepare("ALTER TABLE wa_conversations ADD COLUMN last_sender TEXT").run();
    } catch (_) { /* موجود بالفعل */ }
  })();
  try {
    await schemaPromise;
  } catch (error) {
    schemaPromise = null;
    throw error;
  }
  return schemaPromise;
}

async function getConversation(db, waId) {
  return db.prepare("SELECT * FROM wa_conversations WHERE wa_id = ?").bind(waId).first();
}

async function upsertConversation(db, waId, name, at, preview, direction, extra = {}) {
  const now = Date.now();
  await db
    .prepare(
      `INSERT INTO wa_conversations (wa_id, name, status, last_at, last_preview, last_direction, last_sender, unread, handoff_reason, last_product_id, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT(wa_id) DO UPDATE SET
         name = COALESCE(NULLIF(excluded.name, ''), wa_conversations.name),
         last_at = excluded.last_at,
         last_preview = excluded.last_preview,
         last_direction = excluded.last_direction,
         last_sender = excluded.last_sender,
         unread = excluded.unread,
         status = excluded.status,
         handoff_reason = excluded.handoff_reason,
         last_product_id = COALESCE(excluded.last_product_id, wa_conversations.last_product_id),
         updated_at = excluded.updated_at`
    )
    .bind(
      waId,
      name || "",
      extra.status || "bot",
      at,
      preview || "",
      direction || "",
      extra.last_sender || "",
      extra.unread || 0,
      extra.handoff_reason || null,
      extra.last_product_id || null,
      now,
      now
    )
    .run();
}

async function saveMessage(db, message) {
  await db
    .prepare(
      `INSERT OR REPLACE INTO wa_messages (id, wa_id, direction, sender, body, ts, product_id, intent, delivered, meta)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .bind(
      message.id,
      message.waId,
      message.direction,
      message.sender,
      message.body,
      message.ts,
      message.productId || null,
      message.intent || null,
      message.delivered ? 1 : 0,
      message.meta ? JSON.stringify(message.meta) : null
    )
    .run();
}

/* ── كتالوج المنتجات ────────────────────────────────────────────────────── */

let catalogCache = { at: 0, products: [], index: null };

async function loadCatalog() {
  const fresh = catalogCache.index && Date.now() - catalogCache.at < 5 * 60 * 1000;
  if (fresh) return catalogCache;
  try {
    const response = await fetch(CATALOG_URL, {
      headers: { accept: "application/json" },
      cf: { cacheTtl: 300, cacheEverything: true }
    });
    if (response.ok) {
      const data = await response.json();
      const products = Array.isArray(data && data.products) ? data.products.filter(p => p && p.name) : [];
      if (products.length) {
        catalogCache = { at: Date.now(), products, index: buildIndex(products) };
        return catalogCache;
      }
    }
  } catch (_) {
    /* الشبكة وقعت: بنكمل بالنسخة القديمة اللي في الذاكرة لو موجودة */
  }
  if (catalogCache.index) return catalogCache;
  throw new Error("catalog_unavailable");
}

/* ── تطبيع العربي ───────────────────────────────────────────────────────── */

const DIACRITICS = /[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED\u0640]/g;

function normalize(value) {
  return String(value || "")
    .replace(DIACRITICS, "")
    .replace(/[أإآٱ]/g, "ا")
    .replace(/[ىئ]/g, "ي")
    .replace(/ؤ/g, "و")
    .replace(/ة/g, "ه")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/* كلمات السؤال اللي مالهاش لازمة في المطابقة (اتشالت من سؤال العميل بس،
   مش من اسم المنتج). */
const QUERY_STOPWORDS = new Set(
  `من في على عن الي الى انا انت هو هي احنا انتم عايز عاوز عايزه عاوزة محتاج محتاجه ممكن لو سمحت يا باشا استاذ مهندس كان كانت هل فيه فيها عندك عندكم عندكو
   ايه كام بكام بكم سعر اسعار السعر ده دي دا هذا هذه ازاي ازاى امتى فين بس كمان جدا قوي شويه تحب ابعت ابعته ابعتلي قولي معلش بعد قبل كل حد حاجه حاجة شيء شئ
   نوع موديل ماركه ماركة اصلي الماني الالمانيه الالماني متوفر متوفره موجود موجوده لي ليه عشان علشان اشتري اشتريت بيعتمل بتتباع بتبيعوا بتبيعو فينك عاوزين عايزين
   عرفني ايه ايه ده تمام طيب برضو كذلك اوي اوى وكمان وممكن عاوز اعرف اعرفك`.split(/\s+/)
);

/* قاموس العامية المصرية لكلام الورش، بيوصل كلام العميل لأسماء المنتجات في المتجر. */
const PHRASE_SYNONYMS = [
  ["مسدس شحم", "شحم"],
  ["شريط قياس", "متر"],
  ["متر قياس", "متر"],
  ["شنطة عده", "ترولي"],
  ["شنطه عده", "ترولي"],
  ["حقيبة عده", "ترولي"],
  ["مفتاح انجليزي", "مفتاح"],
  ["مفتاح فرنساوي", "مفتاح"],
  ["واقي سمع", "سماعات"],
  ["واقي عين", "نظاره"],
  ["شاكوش هواء", "امباكت"],
  ["مطرقة هوائية", "امباكت"],
  ["مطرقه هوائيه", "امباكت"],
  ["جهاز قياس", "قياس"]
];

const WORD_SYNONYMS = {
  مطرقه: ["شاكوش"],
  مطارق: ["شاكوش"],
  هامر: ["شاكوش"],
  كماشه: ["بنسه"],
  زراديه: ["بنسه"],
  زرديه: ["بنسه"],
  بليرز: ["بنسه"],
  بلرز: ["بنسه"],
  سكروب: ["مفك"],
  سكرو: ["مفك"],
  مفكات: ["مفك"],
  شنيور: ["دريل"],
  دريلو: ["دريل"],
  مثقاب: ["دريل"],
  بنطه: ["بنط"],
  بنطة: ["بنط"],
  ريشه: ["بنط"],
  ريشة: ["بنط"],
  ريش: ["بنط"],
  قدمان: ["بوكليز"],
  كاليبر: ["بوكليز"],
  افو: ["افوميتر"],
  ملتيميتر: ["افوميتر"],
  فولتميتر: ["افوميتر"],
  زرجينه: ["زرجينه", "زراجينه"],
  زراجينه: ["زرجينه", "زراجينه"],
  مكبس: ["كبس"],
  ساحب: ["ساحب", "زراجينه"],
  مسدس: ["مسدس", "دباسه"],
  دباسه: ["دباسه"],
  كمبروسر: ["ضغط", "هواء"],
  ضاغط: ["ضغط"],
  خرطوم: ["خرطوم"],
  ترولي: ["ترولي"],
  شنطه: ["ترولي"],
  حزام: ["حزام"],
  سماعه: ["سماعات"],
  نظاره: ["نظاره"],
  جوجل: ["نظاره"],
  قفاز: ["قفاز"],
  امباكت: ["امباكت"],
  انسرت: ["انسريت", "انسيرت"],
  انسيرت: ["انسريت"],
  برشام: ["برشام"],
  صواميل: ["صاموله", "صموله"],
  مسامير: ["مسمار"],
  بنس: ["بنسه"],
  مفاتيح: ["مفتاح"],
  هيلتي: ["هيلتي"],
  sds: ["sds"],
  نص: ["1 2"],
  ربع: ["1 4"],
  هوا: ["هواء"],
  هواء: ["هوا"],
  ويرث: ["wurth"],
  ورث: ["wurth"],
  فورث: ["wurth"],
  كنيبكس: ["knipex"],
  كنيبيكس: ["knipex"],
  هازيت: ["hazet"],
  بوش: ["bosch"],
  باهكو: ["bahco"],
  درايفر: ["دريل"],
  بتقيس: ["قياس"],
  يقيس: ["قياس"],
  قايس: ["قياس"],
  كاوتش: ["اطارات"],
  اطار: ["اطارات"],
  اطارات: ["اطار"],
  عجل: ["اطارات"],
  جيسيبا: ["gesipa"],
  يوزاج: ["usag"],
  اوزيتو: ["ozito"],
  لوكس: ["lux"]
};

/* جذع بسيط: بيلم الأسماء اللي بتختلف في آخره بس (بنطه/بنط، سماعات/سماعه). */
function stem(token) {
  return token
    .replace(/^(ال)/, "")
    .replace(/(ه|ات|ين|ون|ية|يه|ها|هم)$/, "")
    .trim();
}

const FIELD_WEIGHTS = { name: 3, brand: 2.2, cat: 1.7, catGroup: 1.2, specs: 1.1, desc: 0.45 };

function productTokens(product) {
  const tokens = new Map();
  const add = (textValue, weight) => {
    for (const raw of normalize(textValue).split(" ")) {
      if (!raw || raw.length < 2) continue;
      if (/^\d+$/.test(raw) && raw.length > 6) continue;
      const current = tokens.get(raw) || 0;
      if (weight > current) tokens.set(raw, weight);
      const s = stem(raw);
      if (s && s !== raw) {
        const cs = tokens.get(s) || 0;
        if (weight * 0.9 > cs) tokens.set(s, weight * 0.9);
      }
    }
  };
  add(product.name, FIELD_WEIGHTS.name);
  add(product.brand, FIELD_WEIGHTS.brand);
  add(product.cat, FIELD_WEIGHTS.cat);
  add(product.catGroup, FIELD_WEIGHTS.catGroup);
  add(product.specs, FIELD_WEIGHTS.specs);
  /* الوصف طويل جدًا، وأول 400 حرف فيه بيكفي للمطابقة */
  add(String(product.desc || "").slice(0, 400), FIELD_WEIGHTS.desc);
  return tokens;
}

function buildIndex(products) {
  const documents = [];
  const df = new Map();
  for (const product of products) {
    const tokens = productTokens(product);
    documents.push({ product, tokens });
    for (const token of tokens.keys()) df.set(token, (df.get(token) || 0) + 1);
  }
  const total = documents.length || 1;
  const idf = new Map();
  for (const [token, count] of df) idf.set(token, Math.log(1 + total / count));
  return { documents, idf, total };
}

function queryTokens(rawText) {
  let prepared = normalize(rawText);
  for (const [phrase, replacement] of PHRASE_SYNONYMS) {
    const normalizedPhrase = normalize(phrase);
    if (normalizedPhrase && prepared.includes(normalizedPhrase)) {
      prepared = prepared.split(normalizedPhrase).join(" " + normalize(replacement) + " ");
    }
  }
  const tokens = new Set();
  const expand = form => {
    const extra = WORD_SYNONYMS[form];
    if (extra) for (const item of extra) tokens.add(normalize(item));
  };
  const add = token => {
    if (!token || token.length < 2) return;
    if (QUERY_STOPWORDS.has(token)) return;
    if (/^\d{1,2}$/.test(token)) return;
    tokens.add(token);
    expand(token);
    const trimmed = stem(token);
    if (trimmed && trimmed.length >= 3 && trimmed !== token) {
      tokens.add(trimmed);
      /* «الدرايفر» لازم توصل لمرادف «درايفر» بعد ما نشيل «ال» */
      expand(trimmed);
    }
  };
  for (const raw of prepared.split(" ")) {
    /* «وبكام»: الواو مش جزء من الكلمة */
    if (raw.startsWith("و") && raw.length > 3 && QUERY_STOPWORDS.has(raw.slice(1))) continue;
    add(raw);
    if (raw.startsWith("و") && raw.length > 3) add(raw.slice(1));
  }
  return [...tokens];
}

function scoreDocuments(index, tokens) {
  if (!tokens.length) return [];
  const scores = new Map();
  for (let i = 0; i < index.documents.length; i += 1) {
    const doc = index.documents[i];
    let score = 0;
    let matched = 0;
    for (const token of tokens) {
      const weight = doc.tokens.get(token);
      if (!weight) continue;
      matched += 1;
      const idf = index.idf.get(token) || 1;
      score += weight * idf;
    }
    if (!matched) continue;
    const coverage = matched / tokens.length;
    /* لو نص كلام العميل مش موجود في المنتج، الثقة بتنزل بسرعة */
    score *= 0.35 + 0.65 * coverage;
    scores.set(i, score);
  }
  return [...scores.entries()]
    .map(([i, score]) => ({ product: index.documents[i].product, score }))
    .sort((a, b) => b.score - a.score);
}

/* ── لغة الرد ───────────────────────────────────────────────────────────── */

const SITE_LINK = SITE + "/products";

function productLink(id) {
  /* الأرقام بترجع من D1 أحيانًا كـ 46.0، واللينك لازم يبقى ?id=46 */
  const numeric = Number(id);
  const clean = Number.isFinite(numeric) ? String(Math.trunc(numeric)) : String(id);
  return SITE + "/product?id=" + encodeURIComponent(clean);
}

function priceLine(product) {
  const raw = String(product.price || "").trim();
  if (!raw) return "السعر: بنأكدلك السعر قبل الطلب";
  if (/^[\d,\.\s]+$/.test(raw)) {
    const amount = Number(raw.replace(/[^\d\.]/g, ""));
    if (amount > 0) return "السعر: " + Math.round(amount).toLocaleString("en-US") + " جنيه";
  }
  if (raw.includes("استفسار")) return "السعر: عند الاستفسار (بنأكدلك الرقم على الواتس)";
  return "السعر: " + raw;
}

function availabilityLine(product) {
  const state = String(product.availability || "").toLowerCase();
  if (state === "available") return "متوفر في المخزن.";
  if (state === "unavailable") return "مش متوفر في المخزن حاليًا";
  return "";
}

function shippingLine() {
  return "بنشحن لكل محافظات مصر، وتكلفة الشحن ووقت التوصيل بنأكدهملك قبل ما نشحن.";
}

function productReply(product, extraNote) {
  const lines = ["أهلاً بيك في الدولي.", "", String(product.name || "").trim()];
  const meta = [product.brand, product.cat].filter(Boolean).join(" · ");
  if (meta) lines.push(meta);
  lines.push(priceLine(product));
  const availability = availabilityLine(product);
  if (availability) lines.push(availability);
  lines.push("اللينك: " + productLink(product.id));
  lines.push("");
  lines.push(shippingLine());
  if (extraNote) {
    lines.push("");
    lines.push(extraNote);
  }
  return lines.join("\n");
}

function optionsReply(matches) {
  const top = matches.slice(0, 3);
  const lines = ["لقيت أكتر من حاجة قريبة من طلبك، أنهي واحدة تقصد؟", ""];
  for (const match of top) {
    lines.push("• " + String(match.product.name || "").trim());
    lines.push("  " + productLink(match.product.id));
  }
  lines.push("");
  lines.push("اكتب اسم المنتج اللي عايزه أو ابعت رقمه، وأنا أطلعلك تفاصيله.");
  return lines.join("\n");
}

const REPLIES = {
  greeting:
    "أهلاً بيك في الدولي للعدد الأصلية والمستوردة.\nاكتب اسم الأداة اللي بتدور عليها أو وصفها، وأنا أدورلك عليها في المتجر.",
  shipping: "بنشحن لكل محافظات مصر.\nتكلفة الشحن ووقت التوصيل بنأكدهملك قبل ما نشحن.",
  browse: "تقدر تشوف كل المنتجات والأقسام من هنا:\n" + SITE_LINK,
  thanks: "تحت أمرك في أي وقت.",
  askWhich: "قولي اسم الأداة أو وصفها (مثلًا: بنسة برشام، دريل هواء، بوكليز) وأنا أدورلك عليها في المتجر.",
  media: "استلمت اللي بعتّه، وهبعتلك رد من المسؤول حالًا."
};

function handoffReply(reason) {
  if (reason === "policy") {
    return "السؤال ده محتاج رد من المسؤول نفسه، هجيبهولك في أقرب وقت.";
  }
  if (reason === "order") {
    return "تمام، طلبك محتاج تأكيد من المسؤول (السعر والتوفر والشحن). هبعتلك حالًا.";
  }
  return "مش لاقي إجابة أكيدة للسؤال ده في بيانات المتجر، فمش هخمّن. هجيبهولك من المسؤول في أقرب وقت.";
}

/* ── فهم الرسالة ────────────────────────────────────────────────────────── */

const POLICY_WORDS = ["استرجاع", "ارجاع", "ارجع", "ترجيع", "مرتجع", "استبدال", "استبدل", "ضمان", "تقسيط", "فيزا", "فودافون", "محفظه", "دفع", "فواتير", "فاتوره", "ضريبيه", "سجل", "توكيل", "صيانه", "اصلاح", "توصيل مجاني", "خصم"];
const SHIPPING_WORDS = ["شحن", "توصيل", "بيوصل", "توصلوا", "الشحن", "التوصيل", "مصاريف", "محافظات", "اسكندريه", "القاهره", "طنطا", "كم يوم"];
const ORDER_WORDS = ["اطلب", "اوردر", "عايز اشتري", "عاوز اشتري", "احجز", "اطلبه", "اشتري"];
const BROWSE_WORDS = ["منتجات", "كتالوج", "الموقع", "لينك", "عايز اشوف", "عاوز اشوف", "الاقسام", "كل حاجه"];
const HUMAN_WORDS = ["مسؤول", "مسئول", "حد يرد", "اكلم", "كلمني", "رقم تليفون"];
const THANKS_WORDS = ["شكرا", "متشكر", "تسلم", "جزاك", "ربنا يكرمك"];
const GREETING_WORDS = ["سلام", "السلام", "اهلا", "هلا", "صباح", "مساء", "ازيك", "ازايك", "اخبارك", "هاي", "hello", "hi"];
const GREETING_TOKENS = new Set(
  "سلام السلام عليكم ورحمه وبركاته اهلا هلا صباح الخير مساء النور ازيك ازايك اخبارك هاي hello hi مرحبا بخير الحمد لله".split(" ")
);
const PRICE_WORDS = ["بكام", "بكم", "سعر", "السعر", "كام", "price"];
const AVAIL_WORDS = ["متوفر", "موجود", "لسه", "فيه", "عندك"];

function hasAny(haystack, words) {
  return words.some(word => haystack.includes(normalize(word)));
}

function classify(plainText, tokens) {
  const normalized = normalize(plainText);
  const words = normalized.split(" ").filter(Boolean);
  /* تحية بس: كل كلمة في الرسالة إما تحية أو كلمة مالها لازمة، ومفيش اسم أداة */
  const onlyGreeting =
    words.length > 0 &&
    words.length <= 5 &&
    words.some(word => GREETING_TOKENS.has(word)) &&
    words.every(word => GREETING_TOKENS.has(word) || QUERY_STOPWORDS.has(word));
  if (onlyGreeting) return "greeting";
  if (hasAny(normalized, THANKS_WORDS) && words.length <= 5) return "thanks";
  if (hasAny(normalized, POLICY_WORDS)) return "policy";
  if (hasAny(normalized, ORDER_WORDS)) return "order";
  if (hasAny(normalized, HUMAN_WORDS)) return "human";
  if (hasAny(normalized, SHIPPING_WORDS)) return "shipping";
  if (hasAny(normalized, BROWSE_WORDS)) return "browse";
  return "search";
}

/* ── محرك الرد ──────────────────────────────────────────────────────────── */

async function planReply(rawText, context = {}) {
  const plain = String(rawText || "").trim();
  const normalized = normalize(plain);
  if (!plain) return { body: REPLIES.askWhich, intent: "empty" };

  /* باركود أو رقم منتج مباشرة */
  const catalog = await loadCatalog();
  const barcodeHit = catalog.products.find(
    p => String(p.barcode || "").toLowerCase() === plain.toLowerCase().replace(/\s+/g, "")
  );
  if (barcodeHit) return { body: productReply(barcodeHit), intent: "product", productId: barcodeHit.id };
  if (/^\d{1,6}$/.test(plain)) {
    const byId = catalog.products.find(p => String(p.id) === plain);
    if (byId) return { body: productReply(byId), intent: "product", productId: byId.id };
  }

  const tokens = queryTokens(plain);
  const intent = classify(plain, tokens);
  if (intent === "greeting") return { body: REPLIES.greeting, intent };
  if (intent === "thanks") return { body: REPLIES.thanks, intent };

  const matches = scoreDocuments(catalog.index, tokens).filter(m => m.score > 0);
  const best = matches[0];
  const second = matches[1];

  const confident =
    best &&
    best.score >= 7 &&
    (!second || best.score >= second.score * 1.45) &&
    tokens.filter(t => catalog.index.idf.get(t)).length > 0;

  if (intent === "search" || intent === "browse") {
    if (confident) return { body: productReply(best.product), intent: "product", productId: best.product.id };
  }

  if (intent === "policy" || intent === "order" || intent === "human") {
    return { body: handoffReply(intent === "human" ? "human" : intent), intent, handoff: intent };
  }
  if (intent === "shipping") return { body: REPLIES.shipping, intent };
  if (intent === "browse") return { body: REPLIES.browse, intent };

  /* سؤال متابعة عن نفس المنتج اللي اتكلمنا عنه: «بكام؟» أو «بكام ده؟» */
  const asksAboutPrevious =
    context.lastProductId &&
    (hasAny(normalized, PRICE_WORDS) || hasAny(normalized, AVAIL_WORDS)) &&
    (!tokens.length || /(^|\s)(ده|دي|دا|دول)(\s|$)/.test(normalized));
  if (asksAboutPrevious) {
    const again = catalog.products.find(product => Number(product.id) === Number(context.lastProductId));
    if (again) {
      return {
        body: productReply(again, "ده نفس المنتج اللي سألت عنه."),
        intent: "product_followup",
        productId: again.id
      };
    }
  }

  if (best && best.score >= 4 && matches.length > 1) {
    return { body: optionsReply(matches), intent: "options" };
  }
  if (best && best.score >= 4) {
    return { body: productReply(best.product), intent: "product", productId: best.product.id };
  }
  if (!tokens.length) return { body: REPLIES.askWhich, intent: "empty" };
  return { body: handoffReply("unknown"), intent: "unknown", handoff: "unknown" };
}

/* ── إرسال واتساب ──────────────────────────────────────────────────────── */

function graphConfig(env) {
  const version = String(env.WA_GRAPH_VERSION || DEFAULT_GRAPH_VERSION).trim();
  return {
    version,
    phoneNumberId: String(env.WA_PHONE_NUMBER_ID || "").trim(),
    accessToken: String(env.WA_ACCESS_TOKEN || "").trim()
  };
}

async function sendWhatsApp(env, to, body) {
  const config = graphConfig(env);
  if (!config.phoneNumberId || !config.accessToken) {
    /* لسه مفيش رقم مربوط: الرسالة بتتخزن وبتظهر في صندوق الوارد، ومش بتتبعت. */
    return { sent: false, reason: "not_configured" };
  }
  try {
    const response = await fetch(
      `https://graph.facebook.com/${config.version}/${config.phoneNumberId}/messages`,
      {
        method: "POST",
        headers: {
          authorization: "Bearer " + config.accessToken,
          "content-type": "application/json"
        },
        body: JSON.stringify({
          messaging_product: "whatsapp",
          recipient_type: "individual",
          to,
          type: "text",
          text: { preview_url: true, body: String(body || "").slice(0, 4096) }
        })
      }
    );
    const payload = await response.json().catch(() => null);
    if (!response.ok) {
      return {
        sent: false,
        reason: "graph_error",
        status: response.status,
        error: payload && payload.error ? payload.error.message : "unknown"
      };
    }
    return { sent: true, messageId: payload && payload.messages && payload.messages[0] && payload.messages[0].id };
  } catch (error) {
    return { sent: false, reason: "network", error: String(error && error.message || error) };
  }
}

/* ── الويبهوك ──────────────────────────────────────────────────────────── */

function extractInbound(payload) {
  const out = [];
  const entries = Array.isArray(payload && payload.entry) ? payload.entry : [];
  for (const entry of entries) {
    const changes = Array.isArray(entry.changes) ? entry.changes : [];
    for (const change of changes) {
      const value = change && change.value ? change.value : {};
      const contacts = Array.isArray(value.contacts) ? value.contacts : [];
      const messages = Array.isArray(value.messages) ? value.messages : [];
      for (const message of messages) {
        const from = String(message.from || "");
        if (!from) continue;
        const contact = contacts.find(c => String(c.wa_id || "") === from);
        const type = String(message.type || "unknown");
        let body = "";
        if (type === "text") body = String((message.text && message.text.body) || "");
        else if (type === "button") body = String((message.button && message.button.text) || "");
        else if (type === "interactive") {
          const interactive = message.interactive || {};
          body = String(
            (interactive.button_reply && interactive.button_reply.title) ||
              (interactive.list_reply && interactive.list_reply.title) ||
              ""
          );
        } else if (type === "reaction") body = "";
        out.push({
          waId: from,
          name: contact && contact.profile ? String(contact.profile.name || "") : "",
          id: String(message.id || crypto.randomUUID()),
          type,
          text: body,
          ts: Number(message.timestamp || 0) * 1000 || Date.now()
        });
      }
    }
  }
  return out;
}

async function handleInbound(env, db, inbound) {
  const conversation = await getConversation(db, inbound.waId);
  const isNew = !conversation;
  const unread = (conversation ? Number(conversation.unread || 0) : 0) + 1;
  const preview = inbound.text || (inbound.type !== "text" ? "[مرفق " + inbound.type + "]" : "");

  const stored = await db
    .prepare("SELECT id FROM wa_messages WHERE id = ?")
    .bind(inbound.id)
    .first();
  if (stored) return { duplicate: true, reply: null };

  await saveMessage(db, {
    id: inbound.id,
    waId: inbound.waId,
    direction: "in",
    sender: "customer",
    body: preview || "[رسالة فاضية]",
    ts: inbound.ts,
    intent: null
  });

  const status = conversation ? conversation.status : "bot";
  /* لو صاحب المتجر مسك المحادثة بنفسه، البوت بيسكت. لكن لو المحادثة متعلّمة
     «محتاج رد» البوت بيكمل يرد على أسئلة المنتجات، والتنبيه بيفضل ظاهر في الصندوق. */
  if (status === "human") {
    await upsertConversation(db, inbound.waId, inbound.name, inbound.ts, preview, "in", {
      last_sender: "customer",
      status,
      unread,
      handoff_reason: conversation ? conversation.handoff_reason : null
    });
    return { duplicate: false, reply: null, mode: status };
  }

  let plan;
  if (inbound.type !== "text") {
    plan = { body: REPLIES.media, intent: "media", handoff: "media" };
  } else {
    plan = await planReply(inbound.text, { lastProductId: conversation && conversation.last_product_id });
  }

  const sent = await sendWhatsApp(env, inbound.waId, plan.body);
  const outId = sent.messageId || "out-" + crypto.randomUUID();
  await saveMessage(db, {
    id: outId,
    waId: inbound.waId,
    direction: "out",
    sender: "bot",
    body: plan.body,
    ts: Date.now(),
    productId: plan.productId || null,
    intent: plan.intent || null,
    delivered: sent.sent,
    meta: sent.sent ? { graph: sent.messageId } : { queued: true, reason: sent.reason, error: sent.error }
  });

  const nextStatus = plan.handoff ? "needs_human" : status;
  await upsertConversation(db, inbound.waId, inbound.name, Date.now(), plan.body.slice(0, 160), "out", {
    last_sender: "bot",
    status: nextStatus,
    unread,
    handoff_reason: plan.handoff || (isNew ? null : conversation.handoff_reason),
    last_product_id: plan.productId || null
  });

  return { duplicate: false, reply: plan.body, intent: plan.intent, handoff: plan.handoff || null, delivered: sent.sent };
}

async function webhook(request, env) {
  const url = new URL(request.url);

  if (request.method === "GET") {
    const params = url.searchParams;
    const mode = params.get("hub.mode");
    const token = params.get("hub.verify_token");
    const challenge = params.get("hub.challenge") || "";
    const expected = String(env.WA_VERIFY_TOKEN || "");
    if (!expected) return text("verify token not configured", 503);
    if (mode === "subscribe" && token && sameString(token, expected)) return text(challenge, 200);
    return text("forbidden", 403);
  }

  if (request.method !== "POST") return text("method not allowed", 405);

  const rawBody = await request.text();
  const appSecret = String(env.WA_APP_SECRET || "");
  if (!appSecret) return json({ ok: false, error: "app_secret_not_configured" }, 503);
  const signatureOk = await signatureMatches(rawBody, request.headers.get("x-hub-signature-256"), appSecret);
  if (!signatureOk) return json({ ok: false, error: "bad_signature" }, 403);

  let payload;
  try {
    payload = JSON.parse(rawBody);
  } catch (_) {
    return json({ ok: false, error: "bad_json" }, 400);
  }

  const db = database(env);
  if (!db) return json({ ok: false, error: "no_storage" }, 503);
  await ensureSchema(db);

  const inbound = extractInbound(payload);
  const results = [];
  for (const message of inbound) {
    try {
      results.push({ wa_id: message.waId, ...(await handleInbound(env, db, message)) });
    } catch (error) {
      console.error("wa inbound failed", error && (error.stack || error.message));
      results.push({ wa_id: message.waId, error: "failed" });
    }
  }
  return json({ ok: true, handled: results.length, results });
}

/* ── الصلاحية: صاحب المتجر بس ──────────────────────────────────────────── */

async function verifyFirebaseToken(idToken, env) {
  const project = String(env.WA_FIREBASE_PROJECT || FIREBASE_PROJECT_ID);
  let response;
  try {
    response = await fetch("https://oauth2.googleapis.com/tokeninfo?id_token=" + encodeURIComponent(idToken));
  } catch (_) {
    return null;
  }
  if (!response.ok) return null;
  const claims = await response.json().catch(() => null);
  if (!claims) return null;
  if (String(claims.aud || "") !== project) return null;
  if (String(claims.iss || "") !== "https://securetoken.google.com/" + project) return null;
  if (Number(claims.exp || 0) * 1000 <= Date.now()) return null;
  if (!claims.sub) return null;
  return claims;
}

async function requireOwner(request, env) {
  if (String(env.WA_DEV_MODE || "") === "1") return { ok: true, email: "dev-mode" };
  const headerKey = request.headers.get("x-wa-key");
  if (env.WA_INBOX_KEY && headerKey && sameString(headerKey, String(env.WA_INBOX_KEY))) {
    return { ok: true, email: "inbox-key" };
  }
  const authorization = String(request.headers.get("authorization") || "");
  const match = authorization.match(/^Bearer\s+(.+)$/i);
  if (!match) return { ok: false, response: json({ error: "unauthorized", signin: true }, 401) };
  const claims = await verifyFirebaseToken(match[1], env);
  if (!claims) return { ok: false, response: json({ error: "unauthorized", signin: true }, 401) };
  const email = String(claims.email || "").toLowerCase();
  const allowed = String(env.WA_OWNER_EMAILS || OWNER_EMAILS.join(","))
    .split(",")
    .map(value => value.trim().toLowerCase())
    .filter(Boolean);
  if (!allowed.includes(email)) {
    return { ok: false, response: json({ error: "not_allowed", email }, 403) };
  }
  return { ok: true, email };
}

/* ── صندوق الوارد ──────────────────────────────────────────────────────── */

async function listConversations(db, url) {
  const filter = String(url.searchParams.get("filter") || "all");
  const search = normalize(url.searchParams.get("q") || "");
  const rows = await db
    .prepare(
      `SELECT wa_id, name, status, last_at, last_preview, last_direction, last_sender, unread, handoff_reason
       FROM wa_conversations
       ORDER BY last_at DESC
       LIMIT 200`
    )
    .all();
  let items = (rows.results || []).map(row => ({
    wa_id: row.wa_id,
    name: row.name || "",
    status: row.status,
    last_at: row.last_at,
    last_preview: row.last_preview || "",
    last_direction: row.last_direction || "",
    last_sender: row.last_sender || "",
    unread: Number(row.unread || 0),
    handoff_reason: row.handoff_reason || null
  }));
  if (filter === "needs_human") items = items.filter(item => item.status === "needs_human");
  else if (filter === "bot") items = items.filter(item => item.status === "bot");
  if (search) {
    items = items.filter(
      item => normalize(item.name).includes(search) || item.wa_id.includes(search) || normalize(item.last_preview).includes(search)
    );
  }
  const counts = { all: 0, needs_human: 0, unread: 0 };
  for (const row of rows.results || []) {
    counts.all += 1;
    if (row.status === "needs_human") counts.needs_human += 1;
    if (Number(row.unread || 0) > 0) counts.unread += 1;
  }
  return { conversations: items, counts };
}

async function readThread(db, waId) {
  const conversation = await getConversation(db, waId);
  if (!conversation) return { conversation: null, messages: [] };
  const rows = await db
    .prepare(
      `SELECT id, direction, sender, body, ts, product_id, intent, delivered
       FROM wa_messages WHERE wa_id = ? ORDER BY ts DESC, rowid DESC LIMIT ?`
    )
    .bind(waId, MAX_THREAD)
    .all();
  const messages = (rows.results || []).reverse().map(row => ({
    id: row.id,
    direction: row.direction,
    sender: row.sender,
    body: row.body,
    ts: row.ts,
    product_id: row.product_id || null,
    product_url: row.product_id ? productLink(row.product_id) : null,
    intent: row.intent || null,
    delivered: Number(row.delivered || 0) === 1
  }));
  return {
    conversation: {
      wa_id: conversation.wa_id,
      name: conversation.name || "",
      status: conversation.status,
      unread: Number(conversation.unread || 0),
      handoff_reason: conversation.handoff_reason || null
    },
    messages
  };
}

async function ownerReply(env, db, waId, body) {
  const trimmed = String(body || "").trim().slice(0, 4000);
  if (!trimmed) return { ok: false, error: "empty" };
  const conversation = await getConversation(db, waId);
  if (!conversation) return { ok: false, error: "unknown_conversation" };
  const sent = await sendWhatsApp(env, waId, trimmed);
  await saveMessage(db, {
    id: sent.messageId || "out-" + crypto.randomUUID(),
    waId,
    direction: "out",
    sender: "owner",
    body: trimmed,
    ts: Date.now(),
    delivered: sent.sent,
    meta: sent.sent ? { graph: sent.messageId } : { queued: true, reason: sent.reason, error: sent.error }
  });
  await upsertConversation(db, waId, conversation.name, Date.now(), trimmed.slice(0, 160), "out", {
    last_sender: "owner",
    status: "human",
    unread: 0,
    handoff_reason: conversation.handoff_reason
  });
  return { ok: true, sent: sent.sent, reason: sent.reason || null, message_id: sent.messageId || null };
}

async function setMode(db, waId, mode) {
  const allowed = ["bot", "human", "needs_human"];
  if (!allowed.includes(mode)) return { ok: false, error: "bad_mode" };
  const conversation = await getConversation(db, waId);
  if (!conversation) return { ok: false, error: "unknown_conversation" };
  await db
    .prepare("UPDATE wa_conversations SET status = ?, handoff_reason = ?, updated_at = ? WHERE wa_id = ?")
    .bind(mode, mode === "bot" ? null : conversation.handoff_reason, Date.now(), waId)
    .run();
  return { ok: true, status: mode };
}

async function markRead(db, waId) {
  await db.prepare("UPDATE wa_conversations SET unread = 0, updated_at = ? WHERE wa_id = ?").bind(Date.now(), waId).run();
  return { ok: true };
}

/* ── التوجيه ───────────────────────────────────────────────────────────── */

export async function onRequest(context) {
  const { request, env } = context;
  const url = new URL(request.url);
  const route = url.pathname.replace(/^\/api\/wa\/?/, "").replace(/\/+$/, "");

  try {
    if (route === "webhook") return await webhook(request, env);

    if (route === "health") {
      const db = database(env);
      let storage = false;
      let products = 0;
      if (db) {
        try {
          await ensureSchema(db);
          storage = true;
          const catalog = await loadCatalog();
          products = catalog.products.length;
        } catch (_) {
          storage = false;
        }
      }
      return json({
        ok: storage,
        storage,
        products,
        config: {
          verify_token: Boolean(env.WA_VERIFY_TOKEN),
          app_secret: Boolean(env.WA_APP_SECRET),
          phone_number_id: Boolean(env.WA_PHONE_NUMBER_ID),
          access_token: Boolean(env.WA_ACCESS_TOKEN),
          graph_version: graphConfig(env).version
        },
        dev_mode: String(env.WA_DEV_MODE || "") === "1"
      });
    }

    if (route === "me") {
      const owner = await requireOwner(request, env);
      if (!owner.ok) return owner.response;
      return json({ ok: true, email: owner.email, dev_mode: String(env.WA_DEV_MODE || "") === "1" });
    }

    const owner = await requireOwner(request, env);
    if (!owner.ok) return owner.response;

    const db = database(env);
    if (!db) return json({ error: "no_storage" }, 503);
    await ensureSchema(db);

    if (route === "conversations" && request.method === "GET") return json(await listConversations(db, url));

    if (route === "thread" && request.method === "GET") {
      const waId = String(url.searchParams.get("wa_id") || "").trim();
      if (!waId) return json({ error: "missing_wa_id" }, 400);
      return json(await readThread(db, waId));
    }

    if (route === "reply" && request.method === "POST") {
      const body = await request.json().catch(() => null);
      if (!body || !body.wa_id) return json({ error: "missing_wa_id" }, 400);
      return json(await ownerReply(env, db, String(body.wa_id), body.body));
    }

    if (route === "mode" && request.method === "POST") {
      const body = await request.json().catch(() => null);
      if (!body || !body.wa_id) return json({ error: "missing_wa_id" }, 400);
      return json(await setMode(db, body.wa_id, String(body.mode || "")));
    }

    if (route === "read" && request.method === "POST") {
      const body = await request.json().catch(() => null);
      if (!body || !body.wa_id) return json({ error: "missing_wa_id" }, 400);
      return json(await markRead(db, body.wa_id));
    }

    return json({ error: "not_found", route }, 404);
  } catch (error) {
    console.error("wa route failed", route, error && (error.stack || error.message));
    return json({ error: "server_error", detail: String(error && error.message || error).slice(0, 200) }, 500);
  }
}

/* للتشخيص من الـ harness بس (Pages بتتجاهل أي export غير onRequest) */
export const __debug = { normalize, queryTokens, scoreDocuments, loadCatalog, planReply };
