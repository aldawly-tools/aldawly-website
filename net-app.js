/* مراقب النت — تصميم NetLimiter
   رسم سرعة فوق، وجدول أجهزة تحته: كل جهاز صف فيه السرعة الحالية
   تحميل ورفع بأشرطة حية وإجمالي استهلاك النهاردة.
   البيانات وتسجيل الدخول والتحديث اللحظي زي ما هي. */

const ADMIN_EMAILS = new Set(["elgoharemahmoud@gmail.com", "ahmedelgohare90@gmail.com"]);
const ADMIN_LOGIN_EMAIL = "elgoharemahmoud@gmail.com";
const PANEL_APP_NAME = "aldawly-panel";
const STALE_MS = 3 * 60 * 1000;

const $ = (s) => document.querySelector(s);
const esc = (v) => String(v == null ? "" : v).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
let F = null, auth = null, timer = null, installPrompt = null;

window.addEventListener("beforeinstallprompt", (e) => { e.preventDefault(); installPrompt = e; });

function fmtSpeed(v) {
  if (v === null || v === undefined || !Number.isFinite(Number(v))) return "—";
  const n = Number(v);
  if (n >= 10) return String(Math.round(n));
  if (n >= 1) return n.toFixed(1);
  if (n > 0) return n.toFixed(2);
  return "0";
}
function fmtBytes(v) {
  const n = Number(v) || 0;
  if (n >= 1073741824) return (n / 1073741824).toFixed(2) + " GB";
  if (n >= 1048576) return (n / 1048576).toFixed(1) + " MB";
  if (n >= 1024) return Math.round(n / 1024) + " KB";
  return Math.round(n) + " B";
}
function agoText(ms) {
  const sec = Math.max(0, Math.round(ms / 1000));
  if (sec < 60) return "من " + sec + " ثانية";
  const min = Math.round(sec / 60);
  if (min < 60) return "من " + min + " دقيقة";
  return "من " + Math.round(min / 60) + " ساعة";
}

function chartCard(data) {
  return '<section class="nl-card">' +
    '<div class="nl-chart-head"><h2>السرعة دلوقتي</h2><span>Mbps</span></div>' +
    '<div class="nl-big">' +
    '<div class="down"><b>' + fmtSpeed(data.downMbps) + '</b><span>تحميل</span></div>' +
    '<div class="up"><b>' + fmtSpeed(data.upMbps) + '</b><span>رفع</span></div>' +
    '<div class="ping"><b>' + (data.pingMs === null || data.pingMs === undefined ? "—" : Math.round(Number(data.pingMs))) + '</b><span>البنج ms</span></div>' +
    '</div>' +
    '<canvas id="nlChart" width="720" height="240" class="nl-chart"></canvas>' +
    '</section>';
}

function drawChart(data) {
  const c = document.getElementById("nlChart");
  if (!c) return;
  const ctx = c.getContext("2d");
  const W = c.width, H = c.height, pad = 14;
  const now = data.serverNow || Date.now();
  const windowMs = 30 * 60 * 1000;
  const t0 = now - windowMs;
  let pts = (data.history || []).filter((p) => p.ts >= t0);
  if (pts.length < 2) pts = (data.history || []).slice(-60);
  ctx.clearRect(0, 0, W, H);
  ctx.strokeStyle = "#edf2ef"; ctx.lineWidth = 1.5;
  for (let i = 0; i <= 3; i++) {
    const y = pad + (H - pad * 2) * i / 3;
    ctx.beginPath(); ctx.moveTo(pad, y); ctx.lineTo(W - pad, y); ctx.stroke();
  }
  if (pts.length < 2) return;
  const start = Math.min(t0, pts[0].ts);
  const span = Math.max(60 * 1000, now - start);
  const maxSpeed = Math.max(0.5, ...pts.map((p) => Math.max(p.down || 0, p.up || 0))) * 1.15;
  const x = (ts) => pad + (W - pad * 2) * (ts - start) / span;
  const y = (v) => pad + (H - pad * 2) * (1 - Math.min(1, (v || 0) / maxSpeed));
  function line(get, color, width) {
    ctx.strokeStyle = color; ctx.lineWidth = width; ctx.lineJoin = "round"; ctx.beginPath();
    let pen = false, lastTs = 0, lastX = 0, lastY = 0;
    for (const p of pts) {
      const v = get(p);
      if (v === null || v === undefined || p.ts - lastTs > 5 * 60 * 1000) pen = false;
      if (!pen) { ctx.moveTo(x(p.ts), y(v)); pen = true; } else ctx.lineTo(x(p.ts), y(v));
      lastX = x(p.ts); lastY = y(v); lastTs = p.ts;
    }
    ctx.stroke();
    ctx.beginPath(); ctx.arc(lastX, lastY, 7, 0, Math.PI * 2);
    ctx.fillStyle = color; ctx.fill();
    ctx.lineWidth = 3; ctx.strokeStyle = "#fff"; ctx.stroke();
  }
  line((p) => p.up, "#e8870c", 4);
  line((p) => p.down, "#0a9d5c", 5);
}

function devicesTable(data) {
  const list = (Array.isArray(data.devices) ? data.devices.slice() : [])
    .sort((a, b) =>
      ((Number(b.rateDown) || 0) + (Number(b.rateUp) || 0)) - ((Number(a.rateDown) || 0) + (Number(a.rateUp) || 0)) ||
      ((Number(b.todayDown) || 0) + (Number(b.todayUp) || 0)) - ((Number(a.todayDown) || 0) + (Number(a.todayUp) || 0)));
  const total = data.todayTotal || { down: 0, up: 0 };
  const grand = (Number(total.down) || 0) + (Number(total.up) || 0) ||
    list.reduce((a, d) => a + (Number(d.todayDown) || 0) + (Number(d.todayUp) || 0), 0);
  const count = data.deviceCount === null || data.deviceCount === undefined ? list.length : data.deviceCount;
  let body = "";
  if (!list.length) {
    body = '<p class="nl-hint">تفاصيل الأجهزة هتظهر بعد تثبيت ملف المراقبة المحدّث على الراوتر.</p>';
  } else {
    const maxDown = Math.max(1, ...list.map((d) => Number(d.rateDown) || 0));
    const maxUp = Math.max(0.5, ...list.map((d) => Number(d.rateUp) || 0));
    body = '<div class="nl-cols"><span>الجهاز</span><span class="c-down">تحميل</span><span class="c-up">رفع</span><span class="c-tot">النهاردة</span></div>';
    for (const d of list) {
      const name = d.hostname && d.hostname.trim() ? d.hostname : "جهاز من غير اسم";
      const isAr = /[؀-ۿ]/.test(name);
      const down = Number(d.rateDown) || 0, up = Number(d.rateUp) || 0;
      const use = (Number(d.todayDown) || 0) + (Number(d.todayUp) || 0);
      body += '<div class="nl-row">' +
        '<div class="nl-dev"><b' + (isAr ? ' class="ar"' : "") + '>' + esc(name) + '</b><span>' + esc(d.ip || "—") + '</span></div>' +
        '<div class="nl-rate down' + (down > 0 ? "" : " zero") + '"><b>' + fmtSpeed(down) + '</b><div class="nl-bar"><i style="width:' + Math.round(down / maxDown * 100) + '%"></i></div></div>' +
        '<div class="nl-rate up' + (up > 0 ? "" : " zero") + '"><b>' + fmtSpeed(up) + '</b><div class="nl-bar"><i style="width:' + Math.round(up / maxUp * 100) + '%"></i></div></div>' +
        '<div class="nl-tot">' + fmtBytes(use) + '</div>' +
        '</div>';
    }
  }
  const devAge = data.devicesUpdatedAt ? (data.serverNow || Date.now()) - data.devicesUpdatedAt : null;
  const devNote = devAge === null ? "" :
    '<p class="nl-hint">آخر تحديث للأجهزة ' + agoText(devAge) + (devAge > 120000 ? ' — سرعات الأجهزة صفر لحد ما يوصل تحديث جديد من الراوتر.' : '') + '</p>';
  return '<section class="nl-card">' +
    '<div class="nl-table-head"><h2>الأجهزة ' + esc(count) + '</h2><span>' + fmtBytes(grand) + '</span></div>' +
    devNote + body + '</section>';
}

function renderStatus(data) {
  const view = $("#netView");
  if (!data || data.waiting) {
    view.innerHTML = '<section class="nl-card"><div class="nl-status"><span class="word"><span class="nl-dot stale"></span>مستني أول إرسال</span></div>' +
      '<p class="nl-hint">الراوتر لسه مبعتش حالته. ثبّت ملف المراقبة في WinBox مرة واحدة، وبعدها الحالة هتظهر هنا.</p></section>';
    return;
  }
  const ageMs = (data.serverNow || Date.now()) - data.updatedAt;
  const stale = ageMs > STALE_MS;
  const dotClass = stale ? "stale" : (data.online ? "" : "off");
  const word = stale ? "البيانات قديمة" : (data.online ? "النت شغال" : "النت قاطع");
  view.innerHTML =
    (data.test ? '<div class="nl-foot">بيانات تجريبية للاختبار</div>' : "") +
    '<div class="nl-status"><span class="word"><span class="nl-dot ' + dotClass + '"></span>' + word + '</span>' +
    '<span>آخر تحديث ' + agoText(ageMs) + '</span></div>' +
    (stale ? '<div class="nl-alert">مفيش تحديث من الراوتر من أكتر من 3 دقايق. الأرقام اللي تحت آخر حالة وصلت.</div>'
      : (!data.online ? '<div class="nl-alert off">النت قاطع دلوقتي حسب آخر إرسال من الراوتر.</div>' : "")) +
    chartCard(data) +
    devicesTable(data) +
    '<div class="nl-foot">السرعات Mbps وبتتحدث لحظيًا كل ثانية · الأجهزة بتتحدث كل 30 ثانية</div>' +
    '<button class="nl-install" id="installBtn" type="button">إضافة للشاشة الرئيسية</button>';
  wireInstall();
  drawChart(data);
}

function wireInstall() {
  const btn = $("#installBtn");
  if (!btn) return;
  btn.addEventListener("click", async () => {
    if (installPrompt) { installPrompt.prompt(); await installPrompt.userChoice; installPrompt = null; }
    else btn.textContent = "من قائمة المتصفح: إضافة إلى الشاشة الرئيسية";
  });
}

let refreshing = false;
async function refresh() {
  if (refreshing) return;
  refreshing = true;
  try {
    const res = await fetch("/api/net-app-status", { cache: "no-store", headers: { authorization: "Bearer " + (await auth.currentUser.getIdToken()) } });
    if (res.status === 401 || res.status === 403) { renderLogin("سجّل الدخول عشان تشوف حالة النت."); return; }
    if (!res.ok) throw new Error("status " + res.status);
    renderStatus(await res.json());
  } catch (_) {
    $("#netView").innerHTML = '<section class="nl-card"><p class="nl-hint">تعذر تحميل حالة النت دلوقتي. اتأكد إن موبايلك فيه إنترنت وحاول تاني.</p></section>';
  } finally { refreshing = false; }
}

function renderLogin(message) {
  $("#netView").innerHTML =
    '<section class="nl-card"><h2 class="nl-login">مراقب النت</h2>' +
    '<p class="nl-hint">سجّل الدخول بنفس حسابك. المراقب خاص بيك بس.</p>' +
    '<form id="loginForm"><label class="flabel" for="adminUsername">اسم المستخدم</label>' +
    '<input class="finput" id="adminUsername" value="admin" autocomplete="username" autocapitalize="none">' +
    '<label class="flabel" for="adminPassword">كلمة المرور</label>' +
    '<input class="finput" id="adminPassword" type="password" autocomplete="current-password" placeholder="••••••••">' +
    '<button class="btn wide" id="loginBtn" type="submit">دخول</button></form>' +
    '<p class="nl-hint" id="loginStatus">' + esc(message || "") + "</p></section>";
  $("#loginForm").addEventListener("submit", async (ev) => {
    ev.preventDefault();
    if (String($("#adminUsername").value || "").trim().toLowerCase() !== "admin") {
      $("#loginStatus").textContent = "اسم المستخدم غير صحيح."; return;
    }
    const password = $("#adminPassword").value;
    if (!password) { $("#loginStatus").textContent = "اكتب كلمة المرور أولًا."; return; }
    $("#loginBtn").disabled = true;
    try { await F.signInWithEmailAndPassword(auth, ADMIN_LOGIN_EMAIL, password); }
    catch (error) {
      const map = { "auth/invalid-credential": "كلمة المرور غير صحيحة.", "auth/wrong-password": "كلمة المرور غير صحيحة.", "auth/too-many-requests": "محاولات كثيرة. استنى شوية وحاول تاني.", "auth/network-request-failed": "مشكلة في الاتصال بالإنترنت." };
      $("#loginStatus").textContent = map[error.code] || ("تعذر الدخول: " + (error.code || error.message));
      $("#loginBtn").disabled = false;
    }
  });
}

async function boot() {
  const config = window.DAWLY_FIREBASE_CONFIG;
  if (!config || !config.apiKey) {
    $("#netView").innerHTML = '<section class="nl-card">إعدادات Firebase مش موجودة على الصفحة.</section>';
    return;
  }
  const base = "https://www.gstatic.com/firebasejs/13.2.0/";
  const [appMod, authMod] = await Promise.all([import(base + "firebase-app.js"), import(base + "firebase-auth.js")]);
  F = authMod;
  const app = appMod.getApps().find((e) => e.name === PANEL_APP_NAME) || appMod.initializeApp(config, PANEL_APP_NAME);
  auth = authMod.getAuth(app);
  try { await authMod.setPersistence(auth, authMod.browserLocalPersistence); } catch (_) {}
  try { await auth.authStateReady(); } catch (_) {}
  $("#signOutBtn").addEventListener("click", async () => { await authMod.signOut(auth); location.href = "/net.html"; });
  let loginTimer = null;
  authMod.onAuthStateChanged(auth, (user) => {
    clearTimeout(loginTimer);
    clearInterval(timer);
    if (!user) {
      loginTimer = setTimeout(() => renderLogin(""), 2500);
      return;
    }
    const email = String(user.email || "").toLowerCase();
    if (email && !ADMIN_EMAILS.has(email)) {
      authMod.signOut(auth);
      renderLogin("الحساب ده مش مسموح له يدخل المراقب.");
      return;
    }
    $("#signOutBtn").hidden = false;
    refresh();
    timer = setInterval(refresh, 1000);
  });
}
if (typeof document !== "undefined") boot();
