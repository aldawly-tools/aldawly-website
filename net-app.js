/* مراقب شبكتي — بأسلوب Router Chef
   شاشة رئيسية بكروت خضراء: الأجهزة المتصلة، معلومات الخط، استهلاك
   اليوم، قياس السرعة، إعدادات الشبكة، تنبيهات. تحديث كل 3 ثواني. */

const ADMIN_EMAILS = new Set(["elgoharemahmoud@gmail.com", "ahmedelgohare90@gmail.com"]);
const ADMIN_LOGIN_EMAIL = "elgoharemahmoud@gmail.com";
const PANEL_APP_NAME = "aldawly-panel";
const STALE_MS = 3 * 60 * 1000;

const $ = (s) => document.querySelector(s);
const esc = (v) => String(v == null ? "" : v).replace(/[&<>\"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '\"': "&quot;", "'": "&#39;" }[c]));
let F = null, auth = null, timer = null, installPrompt = null;
let view = "home", lastData = null;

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

const ICONS = {
  devices: '<svg viewBox="0 0 64 64"><rect x="18" y="6" width="28" height="52" rx="5" fill="#0a2e29"/><rect x="22" y="12" width="20" height="38" fill="#fff"/><rect x="24" y="15" width="5" height="5" fill="#e74c3c"/><rect x="31" y="15" width="5" height="5" fill="#f5c542"/><rect x="24" y="22" width="5" height="5" fill="#2ecc71"/><rect x="31" y="22" width="5" height="5" fill="#3498db"/><rect x="24" y="29" width="5" height="5" fill="#9b59b6"/><rect x="31" y="29" width="5" height="5" fill="#e67e22"/><circle cx="32" cy="54" r="2.4" fill="#fff"/></svg>',
  line: '<svg viewBox="0 0 64 64"><rect x="8" y="10" width="48" height="44" rx="7" fill="#f39c12"/><rect x="17" y="38" width="6" height="9" fill="#fff"/><rect x="27" y="31" width="6" height="16" fill="#fff"/><rect x="37" y="24" width="6" height="23" fill="#fff"/><rect x="47" y="17" width="6" height="30" fill="#fff"/></svg>',
  usage: '<svg viewBox="0 0 64 64"><rect x="10" y="10" width="44" height="44" rx="4" fill="#fff"/><rect x="17" y="34" width="7" height="14" fill="#2ecc71"/><rect x="28" y="27" width="7" height="21" fill="#e74c3c"/><rect x="39" y="18" width="7" height="30" fill="#3498db"/></svg>',
  speed: '<svg viewBox="0 0 64 64"><path d="M36 4 L14 38 h13 L24 60 L50 24 H36 Z" fill="#f5c542"/></svg>',
  settings: '<svg viewBox="0 0 64 64"><rect x="8" y="10" width="48" height="44" rx="7" fill="#f39c12"/><path d="M18 30 a20 20 0 0 1 28 0" stroke="#fff" stroke-width="5" fill="none" stroke-linecap="round"/><path d="M24 38 a12 12 0 0 1 16 0" stroke="#fff" stroke-width="5" fill="none" stroke-linecap="round"/><circle cx="32" cy="46" r="4" fill="#fff"/></svg>',
  alerts: '<svg viewBox="0 0 64 64"><path d="M32 8 a18 18 0 0 1 18 18 c0 12 4 16 7 19 H7 c3-3 7-7 7-19 A18 18 0 0 1 32 8Z" fill="#f5c542"/><circle cx="32" cy="52" r="5" fill="#f39c12"/></svg>',
};

function statusHead(data) {
  const ageMs = (data.serverNow || Date.now()) - data.updatedAt;
  const stale = ageMs > STALE_MS;
  const dot = stale ? "stale" : (data.online ? "" : "off");
  const word = stale ? "البيانات قديمة" : (data.online ? "النت شغال" : "النت قاطع");
  const count = data.deviceCount === null || data.deviceCount === undefined ? (data.devices || []).length : data.deviceCount;
  return '<div class="rc-netname">شبكة محمود - ميكروتيك</div>' +
    '<div class="rc-status"><div class="word"><span class="rc-dot ' + dot + '"></span>' + word +
    ' &nbsp;تحميل ' + fmtSpeed(data.downMbps) + ' &nbsp;رفع ' + fmtSpeed(data.upMbps) +
    ' &nbsp;بنج ' + (data.pingMs == null ? "—" : Math.round(Number(data.pingMs))) + '</div>' +
    '<div class="sub">' + esc(count) + ' أجهزة متصلة - آخر تحديث ' + agoText(ageMs) + '</div></div>' +
    (stale ? '<div class="rc-alert">مفيش تحديث من الراوتر من أكتر من 3 دقايق. الأرقام دي آخر حالة وصلت.</div>'
      : (!data.online ? '<div class="rc-alert">النت قاطع دلوقتي حسب آخر إرسال من الراوتر.</div>' : ""));
}

function tile(id, icon, title, sub) {
  return '<button type="button" class="rc-tile" data-view="' + id + '">' + ICONS[icon] +
    '<h3>' + title + '</h3><p>' + sub + '</p></button>';
}

function homeView(data) {
  const total = (data.todayTotal ? (Number(data.todayTotal.down) || 0) + (Number(data.todayTotal.up) || 0) : 0);
  return statusHead(data) + '<div class="rc-grid">' +
    tile("devices", "devices", "الأجهزة المتصلة", "شوف كل جهاز وسرعته دلوقتي") +
    tile("line", "line", "معلومات الخط", "سرعة الخط 71.68 تحميل و20.48 رفع") +
    tile("usage", "usage", "استهلاك اليوم", "إجمالي النهاردة " + fmtBytes(total)) +
    tile("speed", "speed", "قياس السرعة", "اختبر سرعة النت الحقيقية") +
    tile("settings", "settings", "إعدادات الشبكة", "حالة الميكروتيك والمعالج والذاكرة") +
    tile("alerts", "alerts", "تنبيهات", "لو النت قطع أو جهاز غريب دخل") +
    '</div>' +
    '<button class="rc-install" id="installBtn" type="button">إضافة للشاشة الرئيسية</button>' +
    '<div class="rc-foot">بيتحدث كل 3 ثواني · الأجهزة كل 30 ثانية</div>';
}

function backBtn() { return '<button type="button" class="rc-back" data-view="home">رجوع</button>'; }

function devicesView(data) {
  const list = Array.isArray(data.devices) ? data.devices : [];
  const grand = list.reduce((a, d) => a + (Number(d.todayDown) || 0) + (Number(d.todayUp) || 0), 0);
  let body = "";
  if (!list.length) {
    body = '<p class="rc-hint">تفاصيل الأجهزة هتظهر بعد تثبيت ملف المراقبة على الراوتر في WinBox مرة واحدة.</p>';
  } else {
    const maxRate = Math.max(0.5, ...list.map((d) => (Number(d.rateDown) || 0) + (Number(d.rateUp) || 0)));
    for (const d of list) {
      const name = d.hostname && d.hostname.trim() ? d.hostname : "جهاز من غير اسم";
      const down = Number(d.rateDown) || 0, up = Number(d.rateUp) || 0;
      const use = (Number(d.todayDown) || 0) + (Number(d.todayUp) || 0);
      body += '<div class="rc-dev"><div class="rc-dev-head"><b>' + esc(name) + '</b><span>' + esc(d.ip || "—") + '</span></div>' +
        '<div class="rc-rates"><span class="down">⬇ ' + fmtSpeed(down) + ' Mbps</span><span class="up">⬆ ' + fmtSpeed(up) + ' Mbps</span></div>' +
        '<div class="rc-bar"><i style="width:' + Math.round((down + up) / maxRate * 100) + '%"></i></div>' +
        '<div class="rc-use">استهلاك النهاردة ' + fmtBytes(use) + ' · تحميل ' + fmtBytes(d.todayDown) + ' · رفع ' + fmtBytes(d.todayUp) + '</div></div>';
    }
  }
  const devAge = data.devicesUpdatedAt ? (data.serverNow || Date.now()) - data.devicesUpdatedAt : null;
  const note = devAge === null ? "" :
    '<p class="rc-hint">آخر تحديث للأجهزة ' + agoText(devAge) + (devAge > 120000 ? ' — سرعات الأجهزة صفر لحد ما يوصل تحديث جديد من الراوتر.' : '') + '</p>';
  return backBtn() + '<section class="rc-card"><h2>الأجهزة المتصلة</h2>' + note + body +
    '<div class="rc-row"><b>إجمالي استهلاك اليوم</b><span>' + fmtBytes(grand) + '</span></div></section>';
}

function lineView(data) {
  return backBtn() + '<section class="rc-card"><h2>معلومات الخط</h2>' +
    '<div class="rc-row"><b>سرعة الخط تحميل</b><span>71.68 Mbps</span></div>' +
    '<div class="rc-row"><b>سرعة الخط رفع</b><span>20.48 Mbps</span></div>' +
    '<div class="rc-row"><b>SNR آخر قراءة معروفة</b><span>8.2 dB (25 ديسمبر)</span></div>' +
    '<div class="rc-row"><b>البنج دلوقتي</b><span>' + (data.pingMs == null ? "—" : Math.round(Number(data.pingMs)) + " ms") + '</span></div>' +
    '<p class="rc-hint">سرعة الخط وSNR من راوتر WE، وآخر قراءة معروفة مش لحظية. البنج والسرعة الشغالة لحظيين من الميكروتيك.</p></section>';
}

function usageView(data) {
  const list = Array.isArray(data.devices) ? data.devices : [];
  const sorted = [...list].sort((a, b) => ((Number(b.todayDown) || 0) + (Number(b.todayUp) || 0)) - ((Number(a.todayDown) || 0) + (Number(a.todayUp) || 0)));
  const total = data.todayTotal ? (Number(data.todayTotal.down) || 0) + (Number(data.todayTotal.up) || 0) : 0;
  let rows = "";
  for (const d of sorted) {
    const name = d.hostname && d.hostname.trim() ? d.hostname : "جهاز من غير اسم";
    rows += '<div class="rc-row"><b>' + esc(name) + '</b><span>' + fmtBytes((Number(d.todayDown) || 0) + (Number(d.todayUp) || 0)) + '</span></div>';
  }
  if (!rows) rows = '<p class="rc-hint">لسه مفيش استهلاك مسجل النهاردة.</p>';
  return backBtn() + '<section class="rc-card"><h2>استهلاك اليوم</h2>' +
    '<div class="rc-row"><b>الإجمالي</b><span>' + fmtBytes(total) + '</span></div>' +
    '<div class="rc-row"><b>تحميل</b><span>' + fmtBytes(data.todayTotal && data.todayTotal.down) + '</span></div>' +
    '<div class="rc-row"><b>رفع</b><span>' + fmtBytes(data.todayTotal && data.todayTotal.up) + '</span></div>' +
    rows + '<p class="rc-hint">الاستهلاك تقريبي وبيتصفر كل يوم بتوقيت القاهرة.</p></section>';
}

function speedView(data) {
  const s = data.stats || {};
  return backBtn() + '<section class="rc-card"><h2>قياس السرعة</h2>' +
    '<div class="rc-big"><div class="down"><b>' + fmtSpeed(data.downMbps) + '</b><span>تحميل Mbps</span></div>' +
    '<div class="up"><b>' + fmtSpeed(data.upMbps) + '</b><span>رفع Mbps</span></div>' +
    '<div class="ping"><b>' + (data.pingMs == null ? "—" : Math.round(Number(data.pingMs))) + '</b><span>البنج ms</span></div></div>' +
    '<canvas id="rcChart" width="720" height="240" class="rc-chart"></canvas>' +
    '<div class="rc-row"><b>أعلى تحميل النهاردة</b><span>' + (s.maxDown == null ? "—" : fmtSpeed(s.maxDown) + " Mbps") + '</span></div>' +
    '<div class="rc-row"><b>أعلى رفع النهاردة</b><span>' + (s.maxUp == null ? "—" : fmtSpeed(s.maxUp) + " Mbps") + '</span></div>' +
    '<div class="rc-row"><b>متوسط البنج النهاردة</b><span>' + (s.avgPing == null ? "—" : Math.round(s.avgPing) + " ms") + '</span></div>' +
    '<p class="rc-hint">دي السرعة الشغالة لحظة الإرسال، مش أقصى سرعة الخط. أقصى قياس قبل كده 60 تحميل و19 رفع.</p></section>';
}

function settingsView(data) {
  return backBtn() + '<section class="rc-card"><h2>إعدادات الشبكة</h2>' +
    '<div class="rc-row"><b>الميكروتيك شغال من</b><span>' + esc(data.uptime || "—") + '</span></div>' +
    '<div class="rc-row"><b>المعالج CPU</b><span>' + (data.cpuLoad == null ? "—" : esc(data.cpuLoad) + "%") + '</span></div>' +
    '<div class="rc-row"><b>ذاكرة فاضية</b><span>' + (data.freeMemMb == null ? "—" : Math.round(Number(data.freeMemMb)) + " MB") + '</span></div>' +
    '<div class="rc-row"><b>أجهزة متصلة</b><span>' + esc(data.deviceCount == null ? (data.devices || []).length : data.deviceCount) + '</span></div>' +
    '<button class="rc-install" id="installBtn" type="button">إضافة للشاشة الرئيسية</button>' +
    '<button class="rc-install" id="signOut2" type="button">تسجيل الخروج</button></section>';
}

function alertsView(data) {
  const ageMs = (data.serverNow || Date.now()) - data.updatedAt;
  const stale = ageMs > STALE_MS;
  const items = [];
  if (stale) items.push("مفيش تحديث من الراوتر " + agoText(ageMs) + " — ممكن النت أو الراوتر واقف.");
  else if (!data.online) items.push("النت قاطع دلوقتي حسب آخر إرسال من الراوتر.");
  else items.push("النت شغال، ومفيش تنبيهات دلوقتي.");
  const list = Array.isArray(data.devices) ? data.devices : [];
  const unnamed = list.filter((d) => !d.hostname || !d.hostname.trim());
  if (unnamed.length) items.push("في " + unnamed.length + " جهاز من غير اسم متصل — غالبًا موبايل بماك عشوائي.");
  return backBtn() + '<section class="rc-card"><h2>تنبيهات</h2>' +
    items.map((t) => '<div class="rc-row"><b>' + esc(t) + '</b></div>').join("") +
    '<p class="rc-hint">التنبيهات بتظهر هنا أول ما تفتح التطبيق.</p></section>';
}

function drawChart(data) {
  const c = document.getElementById("rcChart");
  if (!c) return;
  const ctx = c.getContext("2d");
  const W = c.width, H = c.height, pad = 14;
  const now = data.serverNow || Date.now();
  let pts = (data.history || []).filter((p) => p.ts >= now - 30 * 60 * 1000);
  if (pts.length < 2) pts = (data.history || []).slice(-60);
  ctx.clearRect(0, 0, W, H);
  ctx.strokeStyle = "#ffffff22"; ctx.lineWidth = 1.5;
  for (let i = 0; i <= 3; i++) {
    const y = pad + (H - pad * 2) * i / 3;
    ctx.beginPath(); ctx.moveTo(pad, y); ctx.lineTo(W - pad, y); ctx.stroke();
  }
  if (pts.length < 2) return;
  const maxV = Math.max(1, ...pts.map((p) => Math.max(Number(p.down) || 0, Number(p.up) || 0)));
  const line = (key, color) => {
    ctx.strokeStyle = color; ctx.lineWidth = 3; ctx.beginPath();
    pts.forEach((p, i) => {
      const x = pad + (W - pad * 2) * i / (pts.length - 1);
      const y = H - pad - (H - pad * 2) * Math.sqrt((Number(p[key]) || 0) / maxV);
      if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    });
    ctx.stroke();
  };
  line("down", "#5eead4");
  line("up", "#c4b5fd");
}

function wireInstall() {
  const btn = $("#installBtn");
  if (btn) btn.addEventListener("click", async () => {
    if (installPrompt) { installPrompt.prompt(); await installPrompt.userChoice; installPrompt = null; }
    else btn.textContent = "من قائمة المتصفح: إضافة إلى الشاشة الرئيسية";
  });
  const out = $("#signOut2");
  if (out) out.addEventListener("click", async () => { await F.signOut(auth); location.href = "/net.html"; });
}

function renderStatus(data) {
  lastData = data;
  const el = $("#netView");
  if (!data || data.waiting) {
    el.innerHTML = '<div class="rc-netname">شبكة محمود - ميكروتيك</div>' +
      '<section class="rc-card"><h2>مستني أول إرسال</h2>' +
      '<p class="rc-hint">الراوتر لسه مبعتش حالته. ثبّت ملف المراقبة في WinBox مرة واحدة، وبعدها الحالة هتظهر هنا لحظيًا.</p></section>';
    return;
  }
  const views = { home: homeView, devices: devicesView, line: lineView, usage: usageView, speed: speedView, settings: settingsView, alerts: alertsView };
  el.innerHTML = (data.test ? '<div class="rc-foot">بيانات تجريبية للاختبار</div>' : "") + (views[view] || homeView)(data);
  el.querySelectorAll("[data-view]").forEach((b) => b.addEventListener("click", () => { view = b.dataset.view; renderStatus(lastData); }));
  wireInstall();
  drawChart(data);
}

/* D1 budget: the live numbers poll the 1-row lite mode every 3s (the router
   itself posts every ~3s), devices every 30s, and history only every 5 min.
   Polling the full history every second is what burned the daily D1 quota. */
let refreshing = false;
async function refresh(mode) {
  if (refreshing || !auth || !auth.currentUser) return;
  if (document.visibilityState === "hidden") return;
  refreshing = true;
  try {
    const res = await fetch("/api/net-app-status?mode=" + (mode || "lite"), { cache: "no-store", headers: { authorization: "Bearer " + (await auth.currentUser.getIdToken()) } });
    if (res.status === 401 || res.status === 403) { renderLogin("سجّل الدخول عشان تشوف حالة النت."); return; }
    if (!res.ok) throw new Error("status " + res.status);
    const data = await res.json();
    renderStatus(lastData && !data.waiting ? { ...lastData, ...data } : data);
  } catch (_) {
    if (!lastData) $("#netView").innerHTML = '<section class="rc-card"><p class="rc-hint">تعذر تحميل حالة النت دلوقتي. اتأكد إن موبايلك فيه إنترنت وحاول تاني.</p></section>';
  } finally { refreshing = false; }
}

function renderLogin(message) {
  $("#netView").innerHTML =
    '<section class="rc-card rc-login"><h2>مراقب شبكتي</h2>' +
    '<p class="rc-hint">سجّل الدخول بنفس حسابك. المراقب خاص بيك بس.</p>' +
    '<form id="loginForm"><label class="flabel" for="adminUsername">اسم المستخدم</label>' +
    '<input class="finput" id="adminUsername" value="admin" autocomplete="username" autocapitalize="none">' +
    '<label class="flabel" for="adminPassword">كلمة المرور</label>' +
    '<input class="finput" id="adminPassword" type="password" autocomplete="current-password" placeholder="••••••••">' +
    '<button class="btn" id="loginBtn" type="submit">دخول</button></form>' +
    '<p class="rc-hint" id="loginStatus">' + esc(message || "") + "</p></section>";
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
    $("#netView").innerHTML = '<section class="rc-card">إعدادات Firebase مش موجودة على الصفحة.</section>';
    return;
  }
  const base = "https://www.gstatic.com/firebasejs/13.2.0/";
  const [appMod, authMod] = await Promise.all([import(base + "firebase-app.js"), import(base + "firebase-auth.js")]);
  F = authMod;
  const app = appMod.getApps().find((e) => e.name === PANEL_APP_NAME) || appMod.initializeApp(config, PANEL_APP_NAME);
  auth = authMod.getAuth(app);
  try { await authMod.setPersistence(auth, authMod.browserLocalPersistence); } catch (_) {}
  try { await auth.authStateReady(); } catch (_) {}
  $("#signOutBtn").addEventListener("click", () => { view = "settings"; if (lastData) renderStatus(lastData); });
  let loginTimer = null;
  authMod.onAuthStateChanged(auth, (user) => {
    clearTimeout(loginTimer);
    clearInterval(timer);
    if (!user) {
      $("#signOutBtn").hidden = true;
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
    refresh("full");
    let tick = 0;
    timer = setInterval(() => {
      tick++;
      if (tick % 100 === 0) refresh("full");
      else if (tick % 10 === 0) refresh("devices");
      else refresh("lite");
    }, 3000);
  });
}
if (typeof document !== "undefined") boot();
