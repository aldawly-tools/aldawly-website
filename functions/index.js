const { initializeApp } = require("firebase-admin/app");
const { FieldValue, getFirestore } = require("firebase-admin/firestore");
const { logger } = require("firebase-functions");
const { onDocumentCreated, onDocumentUpdated } = require("firebase-functions/v2/firestore");
const { defineSecret } = require("firebase-functions/params");
const { onRequest } = require("firebase-functions/v2/https");

initializeApp();

const telegramBotToken = defineSecret("TELEGRAM_BOT_TOKEN");
const telegramChatId = defineSecret("TELEGRAM_CHAT_ID");

const oneSignalRestApiKey = defineSecret("ONESIGNAL_REST_API_KEY");
const oneSignalAppId = "d87b624d-3b5b-46a9-aac0-ff545ae24022";

async function sendStorePush(title, message, url) {
  const apiKey = oneSignalRestApiKey.value();
  if (!apiKey) throw new Error("OneSignal REST API key is not configured.");
  const response = await fetch("https://api.onesignal.com/notifications", {
    method: "POST",
    headers: {
      "content-type": "application/json",
      "Authorization": "Key " + apiKey
    },
    body: JSON.stringify({
      app_id: oneSignalAppId,
      target_channel: "push",
      filters: [{ field: "tag", key: "store_admin", relation: "=", value: "true" }],
      headings: { en: title, ar: title },
      contents: { en: message, ar: message },
      url: url
    }),
    signal: AbortSignal.timeout(10000)
  });
  const result = await response.json().catch(() => ({}));
  if (!response.ok) {
    logger.error("OneSignal rejected push notification.", {
      status: response.status,
      errors: result.errors || null
    });
    throw new Error("OneSignal notification failed with HTTP " + response.status + ".");
  }
  logger.info("OneSignal push sent.", { notificationId: result.id || null });
}

exports.notifyNewProductOnOneSignal = onDocumentCreated(
  {
    document: "products/{productId}",
    region: "me-central1",
    retry: true,
    secrets: [oneSignalRestApiKey]
  },
  async (event) => {
    const snapshot = event.data;
    if (!snapshot) return;
    const product = snapshot.data() || {};
    const name = safeText(product.name, 120) || "منتج جديد";
    const brand = safeText(product.brand, 80);
    await sendStorePush(
      "🆕 منتج جديد في متجر الدولي",
      name + (brand ? " — " + brand : "") + " أصبح متاحًا في المتجر.",
      "https://aldawly-website.pages.dev/products.html"
    );
  }
);

exports.notifyConfirmedOrderOnOneSignal = onDocumentUpdated(
  {
    document: "orders/{orderId}",
    region: "me-central1",
    retry: true,
    secrets: [oneSignalRestApiKey]
  },
  async (event) => {
    const before = event.data && event.data.before && event.data.before.data();
    const afterSnapshot = event.data && event.data.after;
    if (!before || !afterSnapshot || !afterSnapshot.exists) return;
    const order = afterSnapshot.data() || {};

    // Notify only on the first transition into confirmed, never when a draft is created.
    if (before.status === "confirmed" || order.status !== "confirmed") return;
    if (order.source !== "website") return;
    if (order.oneSignalConfirmedAt) return;

    const orderNumber = safeText(order.orderNumber, 40) || afterSnapshot.id;
    const customer = safeText(order.customerName, 80);
    await sendStorePush(
      "✅ تم تأكيد طلب من متجر الدولي",
      "تم تأكيد الطلب " + orderNumber + (customer ? " للعميل " + customer : "") + ". افتح لوحة الإدارة لمتابعته.",
      "https://aldawly-website.pages.dev/admin.html"
    );

    // Mark successful delivery; the status-transition guard prevents repeat sends
    // when this metadata update itself triggers the function again.
    await afterSnapshot.ref.update({ oneSignalConfirmedAt: FieldValue.serverTimestamp() });
  }
);


function safeText(value, maxLength) {
  return String(value == null ? "" : value).slice(0, maxLength);
}

function buildOrderMessage(order) {
  const items = Array.isArray(order.items) ? order.items : [];
  const itemLines = items.slice(0, 50).map((item, index) => {
    const name = safeText(item && item.name, 160) || "منتج";
    const brand = safeText(item && item.brand, 80);
    const qty = Math.max(0, Math.min(999, Number(item && item.qty) || 0));
    const price = safeText(item && item.unitPrice, 80);
    return (index + 1) + ") " + name + (brand ? " — " + brand : "") +
      "\n   الكمية: " + qty + (price ? "\n   سعر الوحدة: " + price : "");
  });

  const fields = [
    "🛒 طلب جديد من متجر الدولي",
    "رقم الطلب: " + safeText(order.orderNumber, 40),
    "",
    "العميل: " + safeText(order.customerName, 80),
    "الهاتف: " + safeText(order.customerPhone, 24),
    "العنوان: " + safeText(order.customerAddress, 300)
  ];
  const notes = safeText(order.notes, 300);
  if (notes) fields.push("ملاحظات: " + notes);
  fields.push("", "المنتجات:", itemLines.join("\n\n") || "لا توجد تفاصيل منتجات.");
  fields.push("", safeText(order.totalText, 500));
  return fields.join("\n").slice(0, 3900);
}

exports.notifyOrderOnTelegram = onDocumentCreated(
  {
    document: "orders/{orderId}",
    region: "me-central1",
    retry: true,
    secrets: [telegramBotToken, telegramChatId]
  },
  async (event) => {
    const snapshot = event.data;
    if (!snapshot) return;

    const order = snapshot.data();
    // Only the order submitted by the storefront checkout is sent.
    // Cart changes stay in localStorage and never create an orders document.
    if (order.status !== "new" || order.source !== "website") return;

    const token = telegramBotToken.value();
    const chatId = telegramChatId.value();
    if (!token || !chatId) {
      logger.error("Telegram order notification secrets are not configured.");
      return;
    }

    const db = getFirestore();
    const orderRef = db.collection("orders").doc(snapshot.id);
    const existing = await orderRef.get();
    if (existing.get("telegramNotifiedAt")) return;

    const endpoint = "https://api.telegram.org/bot" + token + "/sendMessage";
    let response;
    try {
      response = await fetch(endpoint, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          chat_id: chatId,
          text: buildOrderMessage(order),
          disable_web_page_preview: true
        }),
        signal: AbortSignal.timeout(10000)
      });
    } catch (error) {
      logger.error("Telegram delivery failed for order document.", {
        orderId: snapshot.id,
        error: error && error.name === "TimeoutError" ? "timeout" : "network error"
      });
      throw new Error("Telegram delivery failed due to a network error.");
    }

    if (!response.ok) {
      logger.error("Telegram rejected the order notification.", {
        orderId: snapshot.id,
        httpStatus: response.status
      });
      throw new Error("Telegram rejected the order notification with HTTP " + response.status + ".");
    }

    await orderRef.update({ telegramNotifiedAt: FieldValue.serverTimestamp() });
    logger.info("Telegram order notification sent.", { orderId: snapshot.id });
  }
);


// Secure product-photo analysis. Gemini key and admin allowlist stay server-side.

const { getAuth } = require("firebase-admin/auth");
const geminiApiKey = defineSecret("GEMINI_API_KEY");
const storeAdminEmails = ["elgoharemahmoud@gmail.com", "ahmedelgohare90@gmail.com"];

exports.analyzeProductImage = onRequest(
  { region: "me-central1", cors: ["https://aldawly-website.pages.dev", "https://aldawlytools.com.eg", "https://www.aldawlytools.com.eg"], secrets: [geminiApiKey], timeoutSeconds: 60, memory: "512MiB" },
  async (req, res) => {
    res.set("Cache-Control", "no-store");
    if (req.method !== "POST") return res.status(405).json({ error: "الطلب غير مدعوم." });
    try {
      const origin = req.get("origin") || "";
      const allowedOrigins = ["https://aldawly-website.pages.dev", "https://aldawlytools.com.eg", "https://www.aldawlytools.com.eg"];
      if (origin && !allowedOrigins.includes(origin)) return res.status(403).json({ error: "مصدر الطلب غير مسموح." });
      const authorization = String(req.get("authorization") || "");
      const match = authorization.match(/^Bearer (.+)$/);
      if (!match) return res.status(401).json({ error: "سجّل الدخول أولًا." });
      const decoded = await getAuth().verifyIdToken(match[1]);
      const allowed = storeAdminEmails;
      if (!decoded.email || decoded.email_verified !== true || !allowed.includes(decoded.email.toLowerCase())) {
        return res.status(403).json({ error: "هذا الحساب غير مصرح له بتحليل صور المنتجات." });
      }
      const image = req.body && req.body.image;
      const mimeType = String(req.body && req.body.mimeType || "");
      if (!["image/jpeg", "image/png", "image/webp"].includes(mimeType) || typeof image !== "string" || image.length > 11_500_000) {
        return res.status(400).json({ error: "الصورة غير صالحة أو حجمها أكبر من المسموح." });
      }
      const encoded = image.match(/^data:image\/(jpeg|png|webp);base64,([A-Za-z0-9+/=]+)$/);
      if (!encoded) return res.status(400).json({ error: "تعذر قراءة صيغة الصورة." });
      const prompt = "أنت خبير في العدد اليدوية والكهربائية ومستلزمات الورش والمعدات الصناعية. حلل صورة المنتج فقط. أعد JSON بالعربية بالمفاتيح: name (اسم مقترح قصير)، brand (الماركة فقط إذا كان الشعار مقروءا بوضوح وإلا فارغ)، category (واحدة من: عدد يدوية، عدد كهربائية، مستلزمات الورش، قياس)، description (وصف تسويقي واقعي دون اختلاق)، specifications (مصفوفة عناصر name/value للمعلومات المقروءة أو المؤكدة بصريا فقط)، notes (تنبيه مختصر لأي شيء غير مؤكد). لا تخمن الموديل أو بلد المنشأ أو المقاسات أو عدد القطع. إذا لم تتضح معلومة فاتركها فارغة.";
      const apiUrl = "https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=" + encodeURIComponent(geminiApiKey.value());
      const aiResponse = await fetch(apiUrl, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }, { inline_data: { mime_type: mimeType, data: encoded[2] } }] }],
          generationConfig: { responseMimeType: "application/json", temperature: 0.2, maxOutputTokens: 1200 }
        }),
        signal: AbortSignal.timeout(45000)
      });
      const aiData = await aiResponse.json().catch(() => ({}));
      if (!aiResponse.ok) {
        logger.error("Gemini image analysis failed", { status: aiResponse.status });
        return res.status(502).json({ error: "خدمة تحليل الصور لم تستجب. راجع تفعيل المفتاح وحدود الاستخدام." });
      }
      const textOutput = aiData.candidates && aiData.candidates[0] && aiData.candidates[0].content && aiData.candidates[0].content.parts
        ? aiData.candidates[0].content.parts.map(p => p.text || "").join("") : "";
      const parsed = JSON.parse(textOutput);
      return res.status(200).json({ product: {
        name: safeText(parsed.name, 140),
        brand: safeText(parsed.brand, 80),
        category: ["عدد يدوية", "عدد كهربائية", "مستلزمات الورش", "قياس"].includes(parsed.category) ? parsed.category : "مستلزمات الورش",
        description: safeText(parsed.description, 1200),
        specifications: Array.isArray(parsed.specifications) ? parsed.specifications.slice(0, 12).map(x => ({ name: safeText(x.name, 60), value: safeText(x.value, 120) })).filter(x => x.name && x.value) : [],
        notes: safeText(parsed.notes, 300)
      }});
    } catch (error) {
      logger.error("Product image analysis request failed", { message: safeText(error && error.message, 180) });
      return res.status(500).json({ error: "حدث خطأ أثناء تحليل الصورة. حاول مرة أخرى." });
    }
  }
);


// Maintain a public aggregate for each product. The event marker makes retries idempotent.
exports.aggregateProductViews = onDocumentCreated(
  { document: "productViews/{viewId}", region: "me-central1", retry: true },
  async (event) => {
    const data = event.data && event.data.data();
    const productId = String(data && data.productId || "").replace(/[^a-zA-Z0-9_-]/g, "").slice(0, 80);
    if (!productId) return;
    const db = getFirestore();
    const markerRef = db.collection("processedProductViewEvents").doc(String(event.id).replace(/[^a-zA-Z0-9_-]/g, "_"));
    const countRef = db.collection("productViewCounts").doc(productId);
    await db.runTransaction(async (transaction) => {
      const marker = await transaction.get(markerRef);
      if (marker.exists) return;
      transaction.create(markerRef, { productId, processedAt: FieldValue.serverTimestamp() });
      transaction.set(countRef, {
        productId,
        total: FieldValue.increment(1),
        updatedAt: FieldValue.serverTimestamp()
      }, { merge: true });
    });
  }
);

// Public visitor totals only. Raw siteVisits documents remain admin-only.
exports.getPublicVisitCounts = onRequest(
  { region: "me-central1", cors: ["https://aldawly-website.pages.dev"] },
  async (req, res) => {
    if (req.method !== "GET") {
      res.set("Allow", "GET").status(405).json({ error: "Method not allowed" });
      return;
    }
    const day = String(req.query.day || "");
    if (!/^[0-9]{4}-[0-9]{2}-[0-9]{2}$/.test(day)) {
      res.status(400).json({ error: "Invalid date" });
      return;
    }
    try {
      const db = getFirestore();
      const [totalSnapshot, todaySnapshot] = await Promise.all([
        db.collection("siteVisits").count().get(),
        db.collection("siteVisits").where("day", "==", day).count().get()
      ]);
      res.set("Cache-Control", "no-store").status(200).json({
        total: totalSnapshot.data().count || 0,
        today: todaySnapshot.data().count || 0
      });
    } catch (error) {
      logger.error("Public visitor aggregation failed.", { error: error && error.message });
      res.status(503).json({ error: "Visitor totals are temporarily unavailable." });
    }
  }
);


// Notify store administrators about the first visit from each visitor per Cairo day.
exports.notifySiteVisit = onRequest(
  {
    region: "me-central1",
    cors: ["https://aldawly-website.pages.dev", "https://aldawlytools.com.eg", "https://www.aldawlytools.com.eg"],
    secrets: [oneSignalRestApiKey],
    timeoutSeconds: 20
  },
  async (req, res) => {
    res.set("Cache-Control", "no-store");
    if (req.method !== "POST") {
      res.set("Allow", "POST").status(405).json({ error: "Method not allowed." });
      return;
    }
    const origin = req.get("origin") || "";
    const allowedOrigins = ["https://aldawly-website.pages.dev", "https://aldawlytools.com.eg", "https://www.aldawlytools.com.eg"];
    if (!allowedOrigins.includes(origin)) {
      res.status(403).json({ error: "Origin not allowed." });
      return;
    }
    const visitorId = String(req.body && req.body.visitorId || "");
    const day = String(req.body && req.body.day || "");
    const page = safeText(req.body && req.body.page, 180);
    if (!/^[A-Za-z0-9-]{16,80}$/.test(visitorId) || !/^\\d{4}-\\d{2}-\\d{2}$/.test(day)) {
      res.status(400).json({ error: "Invalid visit data." });
      return;
    }
    const cairoParts = new Intl.DateTimeFormat("en-CA", {
      timeZone: "Africa/Cairo", year: "numeric", month: "2-digit", day: "2-digit"
    }).formatToParts(new Date());
    const getPart = (type) => cairoParts.find((part) => part.type === type).value;
    const today = getPart("year") + "-" + getPart("month") + "-" + getPart("day");
    if (day !== today) {
      res.status(400).json({ error: "Visit day does not match Cairo date." });
      return;
    }

    const db = getFirestore();
    const visitRef = db.collection("siteVisitPushEvents").doc(day + "_" + visitorId);
    let isNewVisit = false;
    try {
      await db.runTransaction(async (transaction) => {
        const existing = await transaction.get(visitRef);
        if (existing.exists) return;
        transaction.create(visitRef, {
          day,
          page,
          createdAt: FieldValue.serverTimestamp(),
          status: "sending"
        });
        isNewVisit = true;
      });
      if (!isNewVisit) {
        res.status(200).json({ ok: true, duplicate: true });
        return;
      }

      await sendStorePush(
        "👀 زيارة جديدة لمتجر الدولي",
        "زائر جديد فتح الموقع اليوم. الصفحة: " + (page || "الرئيسية") + " — " + day,
        "https://aldawly-website.pages.dev/admin.html"
      );
      await visitRef.update({ status: "sent", sentAt: FieldValue.serverTimestamp() });
      res.status(200).json({ ok: true, notified: true });
    } catch (error) {
      if (isNewVisit) {
        try { await visitRef.delete(); } catch (deleteError) {
          logger.error("Could not release failed site-visit notification marker.");
        }
      }
      logger.error("Site visit push notification failed.", { message: safeText(error && error.message, 180) });
      res.status(503).json({ error: "Could not send visit notification." });
    }
  }
);


// WebAuthn passkeys: second factor required before store-admin Firestore access.
const { generateRegistrationOptions, verifyRegistrationResponse, generateAuthenticationOptions, verifyAuthenticationResponse } = require("@simplewebauthn/server");
const adminPasskeyEmails = ["elgoharemahmoud@gmail.com", "ahmedelgohare90@gmail.com"];
const passkeyOrigins = new Set(["https://aldawly-website.pages.dev", "https://aldawlytools.com.eg", "https://www.aldawlytools.com.eg"]);
function passkeyB64url(buffer) { return Buffer.from(buffer).toString("base64url"); }
function passkeyBuffer(value) { return Buffer.from(String(value || ""), "base64url"); }
function passkeyCors(req,res){const origin=req.get("origin")||"";if(!passkeyOrigins.has(origin))return false;res.set("Access-Control-Allow-Origin",origin).set("Vary","Origin").set("Access-Control-Allow-Headers","Authorization, Content-Type").set("Access-Control-Allow-Methods","POST, OPTIONS");return true;}
async function passkeyAdmin(req){const header=String(req.get("authorization")||"");const match=header.match(/^Bearer (.+)$/);if(!match)throw Object.assign(new Error("سجّل الدخول بحساب Google أولًا."),{status:401});const decoded=await getAuth().verifyIdToken(match[1]);if(!decoded.email_verified||!adminPasskeyEmails.includes(String(decoded.email||"").toLowerCase()))throw Object.assign(new Error("الحساب غير مصرح له."),{status:403});return decoded;}
async function passkeySession(uid){const sessionId=require("crypto").randomBytes(32).toString("base64url");const user=await getAuth().getUser(uid);await getAuth().setCustomUserClaims(uid,{...(user.customClaims||{}),passkey_session:sessionId});await getFirestore().collection("adminPasskeySessions").doc(uid).set({sessionId,updatedAt:FieldValue.serverTimestamp()});}
exports.adminPasskey=onRequest({region:"me-central1",cors:false,timeoutSeconds:30,memory:"256MiB"},async(req,res)=>{
  res.set("Cache-Control","no-store");if(!passkeyCors(req,res))return res.status(403).json({error:"مصدر الطلب غير مسموح."});if(req.method==="OPTIONS")return res.status(204).send("");if(req.method!=="POST")return res.status(405).json({error:"الطلب غير مدعوم."});
  try{const user=await passkeyAdmin(req);const db=getFirestore();const action=String(req.body&&req.body.action||"");const credentialCol=db.collection("adminPasskeyCredentials");const challengeRef=db.collection("adminPasskeyChallenges").doc(user.uid);const origin=req.get("origin");const rpID=new URL(origin).hostname;
    if(action==="status"){const found=await credentialCol.where("uid","==",user.uid).limit(1).get();return res.json({registered:!found.empty});}
    if(action==="registerBegin"){
      const existing=await credentialCol.where("uid","==",user.uid).limit(1).get();if(!existing.empty)return res.status(409).json({error:"تم تسجيل مفتاح مرور لهذا الحساب بالفعل."});
      const options=await generateRegistrationOptions({rpName:"الدولي للعدد",rpID,userID:Buffer.from(user.uid),userName:user.email,userDisplayName:user.email,attestationType:"none",timeout:60000,authenticatorSelection:{residentKey:"preferred",userVerification:"required"}});
      await challengeRef.set({challenge:options.challenge,kind:"registration",expiresAt:Date.now()+5*60*1000});return res.json({options});
    }
    if(action==="registerFinish"){
      const saved=await challengeRef.get();if(!saved.exists||saved.get("kind")!=="registration"||saved.get("expiresAt")<Date.now())return res.status(400).json({error:"انتهت صلاحية طلب التسجيل. أعد المحاولة."});
      const verification=await verifyRegistrationResponse({response:req.body.response,expectedChallenge:saved.get("challenge"),expectedOrigin:origin,expectedRPID:rpID,requireUserVerification:true});
      if(!verification.verified||!verification.registrationInfo)return res.status(400).json({error:"تعذر التحقق من مفتاح المرور."});
      const info=verification.registrationInfo;const credentialId=passkeyB64url(info.credentialID);await credentialCol.doc(credentialId).set({uid:user.uid,email:user.email,credentialID:credentialId,publicKey:passkeyB64url(info.credentialPublicKey),counter:info.counter,transports:(req.body.response.response.transports||[]).slice(0,8),createdAt:FieldValue.serverTimestamp()});await challengeRef.delete();await passkeySession(user.uid);return res.json({ok:true});
    }
    if(action==="authBegin"){
      const found=await credentialCol.where("uid","==",user.uid).get();if(found.empty)return res.status(404).json({error:"لا يوجد مفتاح مرور مسجل. فعّل البصمة أولًا."});
      const credentials=found.docs.map(d=>d.data());const options=await generateAuthenticationOptions({rpID,allowCredentials:credentials.map(c=>({id:c.credentialID,transports:c.transports||[]})),userVerification:"required",timeout:60000});await challengeRef.set({challenge:options.challenge,kind:"authentication",expiresAt:Date.now()+5*60*1000});return res.json({options});
    }
    if(action==="authFinish"){
      const saved=await challengeRef.get();if(!saved.exists||saved.get("kind")!=="authentication"||saved.get("expiresAt")<Date.now())return res.status(400).json({error:"انتهت صلاحية طلب البصمة. أعد المحاولة."});
      const credentialId=String(req.body.response&&req.body.response.id||"");const credentialSnap=await credentialCol.doc(credentialId).get();if(!credentialSnap.exists||credentialSnap.get("uid")!==user.uid)return res.status(403).json({error:"مفتاح المرور غير مرتبط بهذا الحساب."});const stored=credentialSnap.data();
      const verification=await verifyAuthenticationResponse({response:req.body.response,expectedChallenge:saved.get("challenge"),expectedOrigin:origin,expectedRPID:rpID,authenticator:{credentialID:passkeyBuffer(stored.credentialID),credentialPublicKey:passkeyBuffer(stored.publicKey),counter:Number(stored.counter)||0,transports:stored.transports||[]},requireUserVerification:true});
      if(!verification.verified)return res.status(401).json({error:"فشل تأكيد البصمة."});await credentialSnap.ref.update({counter:verification.authenticationInfo.newCounter,lastUsedAt:FieldValue.serverTimestamp()});await challengeRef.delete();await passkeySession(user.uid);return res.json({ok:true});
    }
    if(action==="logout"){
      await db.collection("adminPasskeySessions").doc(user.uid).delete();const u=await getAuth().getUser(user.uid);const claims={...(u.customClaims||{})};delete claims.passkey_session;await getAuth().setCustomUserClaims(user.uid,claims);await getAuth().revokeRefreshTokens(user.uid);return res.json({ok:true});
    }
    return res.status(400).json({error:"إجراء غير معروف."});
  }catch(error){logger.error("Admin passkey request failed.",{message:safeText(error&&error.message,160)});return res.status(error.status||500).json({error:error.status?error.message:"تعذر تنفيذ التحقق بالبصمة. حاول مرة أخرى."});}
});
