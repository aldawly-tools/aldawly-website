/* مراقب النت — تطبيق مستقل
   الراوتر في البيت بيبعت حالته كل دقيقة، والصفحة دي بتعرض آخر حالة.
   SNR مش بييجي من الميكروتيك: ده بتاع خط VDSL وراوتر WE، فبيعرض آخر
   قراءة معروفة بتاريخها بدل رقم وهمي. */

const ADMIN_EMAILS = new Set(["elgoharemahmoud@gmail.com", "ahmedelgohare90@gmail.com"]);
const ADMIN_LOGIN_EMAIL = "elgoharemahmoud@gmail.com";
const PANEL_APP_NAME = "aldawly-panel";
const STALE_MS = 3 * 60 * 1000;
const LAST_SNR = { downDb: 8.2, syncDown: 71.68, syncUp: 20.48, date: "25 ديسمبر 2026" };

const $ = (s) => document.querySelector(s);
const esc = (v) => String(v == null ? "" : v).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
let F = null, auth = null, timer = null, installPrompt = null;

window.addEventListener("beforeinstallprompt", (e) => { e.preventDefault(); installPrompt = e; });

function fmtSpeed(v) {
  if (v === null || v === undefined || !Number.isFinite(Number(v))) return "—";
  const n = Number(v);
  return n >= 10 ? String(Math.round(n)) : n.toFixed(1);
}
function agoText(ms) {
  const sec = Math.max(0, Math.round(ms / 1000));
  if (sec < 60) return "من " + sec + " ثانية";
  const min = Math.round(sec / 60);
  if (min < 60) return "من " + min + " دقيقة";
  return "من " + Math.round(min / 60) + " ساعة";
}

function snrCard() {
  return '<section class="net-card"><h2>SNR Margin — هامش ضوضاء الخط</h2>' +
    '<div class="rows">' +
    '<div class="row"><span>آخر قراءة معروفة (تنزيل)</span><b>' + LAST_SNR.downDb + ' dB</b></div>' +
    '<div class="row"><span>سرعة الخط وقتها</span><b>' + LAST_SNR.syncDown + ' / ' + LAST_SNR.syncUp + ' Mbps</b></div>' +
    '<div class="row"><span>تاريخ القراءة</span><b>' + LAST_SNR.date + '</b></div>' +
    '<div class="row"><span>القراءة اللحظية</span><b>غير متاحة هنا</b></div>' +
    '</div>' +
    '<p class="hint">قيمة SNR بيتحكم فيها راوتر WE وشركة WE من بروفايل الخط، مش الميكروتيك، فمش بتتقرأ ولا بتتعدل من هنا. ' +
    'لو عاوز ترفعها، اطلب من WE تعديل بروفايل الخط لثبات أعلى، وده غالبًا بيكون على حساب السرعة. ' +
    'قيمة حوالين 8 dB شغالة، وكل ما زادت كان الخط أثبت.</p></section>';
}

function installCard() {
  return '<section class="net-card"><h2>حطها على الشاشة الرئيسية</h2>' +
    '<p class="hint">من قائمة المتصفح اختار «إضافة إلى الشاشة الرئيسية» وهتفتح زي تطبيق. البيانات بتتحدث كل دقيقة من الراوتر، والصفحة بتتحدث لوحدها.</p>' +
    '<div style="height:10px"></div><button class="btn primary" id="installBtn" type="button">إضافة للشاشة الرئيسية</button></section>';
}

function renderStatus(data) {
  const view = $("#netView");
  if (!data || data.waiting) {
    view.innerHTML =
      '<section class="net-card"><div class="status-big"><span class="dot"></span><div>' +
      '<div class="status-word">مستني أول إرسال</div>' +
      '<div class="status-sub">الراوتر لسه مبعتش حالته. الصق ملف المراقبة في WinBox مرة واحدة، وبعد دقيقة الحالة هتظهر هنا.</div>' +
      '</div></div></section>' + snrCard() + installCard();
    wireInstall();
    return;
  }
  const ageMs = (data.serverNow || Date.now()) - data.updatedAt;
  const stale = ageMs > STALE_MS;
  const dotClass = stale ? "stale" : (data.online ? "on" : "off");
  const word = stale ? "البيانات قديمة" : (data.online ? "النت شغال" : "النت قاطع");
  const updated = new Date(data.updatedAt).toLocaleTimeString("ar-EG", { hour: "numeric", minute: "2-digit" });
  view.innerHTML =
    (data.test ? '<div><span class="test-badge">بيانات تجريبية للاختبار</span></div>' : "") +
    '<section class="net-card"><div class="status-big"><span class="dot ' + dotClass + '"></span><div>' +
    '<div class="status-word">' + word + '</div>' +
    '<div class="status-sub">آخر تحديث ' + agoText(ageMs) + ' (' + esc(updated) + ')</div>' +
    '</div></div>' +
    (stale ? '<div style="height:12px"></div><div class="warn">مفيش تحديث من الراوتر من أكتر من 3 دقايق. ده معناه غالبًا إن النت قاطع أو الراوتر واقف أو الكهربا قطعت. الأرقام اللي تحت دي آخر حالة وصلت قبل القطع.</div>' : "") +
    '</section>' +
    '<section class="grid2">' +
    '<div class="metric"><div class="label">التحميل دلوقتي</div><div class="value">' + fmtSpeed(data.downMbps) + '</div><div class="unit">Mbps</div></div>' +
    '<div class="metric"><div class="label">الرفع دلوقتي</div><div class="value">' + fmtSpeed(data.upMbps) + '</div><div class="unit">Mbps</div></div>' +
    '<div class="metric"><div class="label">البنج</div><div class="value">' + (data.pingMs === null || data.pingMs === undefined ? "—" : Math.round(Number(data.pingMs))) + '</div><div class="unit">ms</div></div>' +
    '<div class="metric"><div class="label">أجهزة متصلة</div><div class="value">' + (data.devices === null || data.devices === undefined ? "—" : esc(data.devices)) + '</div><div class="unit">جهاز</div></div>' +
    '</section>' +
    '<section class="net-card"><h2>الراوتر</h2><div class="rows">' +
    '<div class="row"><span>شغال من</span><b>' + esc(data.uptime || "—") + '</b></div>' +
    '<div class="row"><span>المعالج CPU</span><b>' + (data.cpuLoad === null || data.cpuLoad === undefined ? "—" : esc(data.cpuLoad) + "%") + '</b></div>' +
    '<div class="row"><span>ذاكرة فاضية</span><b>' + (data.freeMemMb === null || data.freeMemMb === undefined ? "—" : fmtSpeed(data.freeMemMb) + " MB") + '</b></div>' +
    '</div><p class="hint">سرعة التحميل والرفع دي اللي شغالة لحظة الإرسال، مش أقصى سرعة الخط. أقصى سرعة اتقاست قبل كده 60 تحميل و19 رفع.</p></section>' +
    snrCard() + installCard();
  wireInstall();
}

function wireInstall() {
  const btn = $("#installBtn");
  if (!btn) return;
  btn.addEventListener("click", async () => {
    if (installPrompt) { installPrompt.prompt(); await installPrompt.userChoice; installPrompt = null; }
    else btn.textContent = "من قائمة المتصفح: إضافة إلى الشاشة الرئيسية";
  });
}

async function refresh() {
  try {
    const res = await fetch("/api/net-app-status", { cache: "no-store", headers: { authorization: "Bearer " + (await auth.currentUser.getIdToken()) } });
    if (res.status === 401 || res.status === 403) { renderLogin("سجّل الدخول عشان تشوف حالة النت."); return; }
    if (!res.ok) throw new Error("status " + res.status);
    renderStatus(await res.json());
  } catch (_) {
    $("#netView").innerHTML = '<section class="net-card"><div class="warn">تعذر تحميل حالة النت دلوقتي. اتأكد إن موبايلك فيه إنترنت وحاول تاني.</div></section>' + snrCard();
  }
}

function renderLogin(message) {
  $("#netView").innerHTML =
    '<section class="net-card"><h2>مراقب النت</h2>' +
    '<p class="hint">سجّل الدخول بنفس حسابك. المراقب خاص بيك بس.</p>' +
    '<form id="loginForm"><label class="flabel" for="adminUsername">اسم المستخدم</label>' +
    '<input class="finput" id="adminUsername" value="admin" autocomplete="username" autocapitalize="none">' +
    '<label class="flabel" for="adminPassword">كلمة المرور</label>' +
    '<input class="finput" id="adminPassword" type="password" autocomplete="current-password" placeholder="••••••••">' +
    '<div style="height:14px"></div><button class="btn primary wide" id="loginBtn" type="submit">دخول</button></form>' +
    '<p class="hint" id="loginStatus">' + esc(message || "") + "</p></section>";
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
    $("#netView").innerHTML = '<section class="net-card">إعدادات Firebase مش موجودة على الصفحة.</section>';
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
    timer = setInterval(refresh, 15000);
  });
}
if (typeof document !== "undefined") boot();
