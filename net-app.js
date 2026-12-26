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
let F = null, auth = null, timer = null, installPrompt = null, prevDown = 0;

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
  return '<section class="net-card"><h2>📶 SNR Margin — هامش ضوضاء الخط</h2>' +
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
  return '<section class="net-card"><h2>📲 حطها على الشاشة الرئيسية</h2>' +
    '<p class="hint">من قائمة المتصفح اختار «إضافة إلى الشاشة الرئيسية» وهتفتح زي تطبيق. البيانات بتتحدث كل دقيقة من الراوتر، والصفحة بتتحدث لوحدها.</p>' +
    '<div style="height:10px"></div><button class="btn primary" id="installBtn" type="button">إضافة للشاشة الرئيسية</button></section>';
}


function fmtBytes(v) {
  const n = Number(v) || 0;
  if (n >= 1073741824) return (n / 1073741824).toFixed(2) + " GB";
  if (n >= 1048576) return (n / 1048576).toFixed(1) + " MB";
  if (n >= 1024) return Math.round(n / 1024) + " KB";
  return Math.round(n) + " B";
}
function gaugeCard(data, stale) {
  const down = Number(data.downMbps) || 0;
  const max = 70;
  const frac = Math.max(0, Math.min(1, Math.log1p(down) / Math.log1p(max))); // مقياس حساس: الحركة باينة حتى عند سرعة قليلة
  const angle = -90 + frac * 180;
  const color = stale ? "#e8a13a" : (data.online ? "#22a259" : "#d81f36");
  return '<section class="net-card gauge-card"><h2>⚡ سرعة التحميل دلوقتي</h2>' +
    '<svg viewBox="0 0 200 118" class="gauge" role="img" aria-label="عداد سرعة التحميل">' +
    '<path d="M20 105 A80 80 0 0 1 180 105" fill="none" stroke="#e6e9ee" stroke-width="16" stroke-linecap="round"/>' +
    '<path class="gauge-arc" d="M20 105 A80 80 0 0 1 180 105" fill="none" stroke="' + color + '" stroke-width="16" stroke-linecap="round" stroke-dasharray="' + (frac * 251.3).toFixed(1) + ' 251.3"/>' +
    '<line class="gauge-needle" x1="100" y1="105" x2="100" y2="42" stroke="#12171c" stroke-width="4" stroke-linecap="round" style="transform:rotate(' + angle.toFixed(1) + 'deg)"/>' +
    '<circle cx="100" cy="105" r="7" fill="#12171c"/></svg>' +
    '<div class="gauge-scale"><span>0</span><span>1</span><span>5</span><span>10</span><span>30</span><span>70</span></div>' +
    '<div class="gauge-num"><span id="gaugeNum">' + fmtSpeed(prevDown) + '</span> <span>Mbps تحميل</span></div>' +
    '<div class="live-pulse"><i></i>بيتحدث لحظيًا كل ثانية</div>' +
    '<p class="hint">العداد حساس عشان الحركة تبان حتى عند سرعة قليلة، وآخره 70 Mbps وهي سرعة باقتك تقريبًا. دي السرعة الشغالة لحظة الإرسال، مش أقصى سرعة الخط.</p></section>';
}
function statsCard(data) {
  const st = data.stats || {};
  if (!st.samples) return '<section class="net-card"><h2>📊 النهاردة</h2><p class="hint">لسه بنجمع بيانات النهاردة، الأرقام هتظهر مع الإرسالات الجاية كل دقيقة.</p></section>';
  return '<section class="net-card"><h2>📊 النهاردة</h2><div class="today-grid">' +
    '<div class="t"><b>' + fmtSpeed(st.maxDown) + '</b><span>أعلى تحميل Mbps</span></div>' +
    '<div class="t"><b>' + fmtSpeed(st.maxUp) + '</b><span>أعلى رفع Mbps</span></div>' +
    '<div class="t"><b>' + (st.avgPing === null || st.avgPing === undefined ? "—" : Math.round(st.avgPing)) + '</b><span>متوسط البنج ms</span></div>' +
    '</div></section>';
}
function chartCard(data) {
  const h = data.history || [];
  if (h.length < 2) return '<section class="net-card"><h2>📈 آخر 24 ساعة</h2><p class="hint">الرسم بيتبني من إرسالات الراوتر كل دقيقة، وهيبان أوضح بعد شوية.</p></section>';
  return '<section class="net-card"><h2>📈 آخر 24 ساعة</h2>' +
    '<canvas id="netChart" width="600" height="240" class="chart"></canvas>' +
    '<div class="legend"><span><i class="lg down"></i>تحميل</span><span><i class="lg up"></i>رفع</span><span><i class="lg ping"></i>بنج</span></div>' +
    '<p class="hint">كل نقطة إرسال من الراوتر. الفراغات معناها مفيش إرسال وصل وقتها.</p></section>';
}
function drawChart(data) {
  const c = document.getElementById("netChart");
  if (!c || !data.history || data.history.length < 2) return;
  const ctx = c.getContext("2d");
  const W = c.width, H = c.height, pad = 34;
  const now = data.serverNow || Date.now();
  const t0 = now - 24 * 3600 * 1000;
  const pts = data.history.filter((p) => p.ts >= t0);
  const maxSpeed = Math.max(10, ...pts.map((p) => Math.max(p.down || 0, p.up || 0)));
  const maxPing = Math.max(50, ...pts.map((p) => p.ping || 0));
  ctx.clearRect(0, 0, W, H);
  ctx.strokeStyle = "#e6e9ee"; ctx.fillStyle = "#5c6672"; ctx.font = "20px Cairo, sans-serif"; ctx.lineWidth = 1;
  for (let i = 0; i <= 4; i++) {
    const y = pad + (H - pad * 1.6) * i / 4;
    ctx.beginPath(); ctx.moveTo(pad, y); ctx.lineTo(W - 8, y); ctx.stroke();
    ctx.fillText(String(Math.round(maxSpeed * (1 - i / 4))), 2, y + 6);
  }
  const x = (ts) => pad + (W - pad - 8) * (ts - t0) / (24 * 3600 * 1000);
  const yS = (v) => pad + (H - pad * 1.6) * (1 - Math.min(1, (v || 0) / maxSpeed));
  const yP = (v) => pad + (H - pad * 1.6) * (1 - Math.min(1, (v || 0) / maxPing));
  function line(get, yFn, color, width) {
    ctx.strokeStyle = color; ctx.lineWidth = width; ctx.beginPath();
    let pen = false, lastTs = 0;
    for (const p of pts) {
      const v = get(p);
      if (v === null || v === undefined || p.ts - lastTs > 5 * 60 * 1000) pen = false;
      if (!pen) { ctx.moveTo(x(p.ts), yFn(v)); pen = true; } else ctx.lineTo(x(p.ts), yFn(v));
      lastTs = p.ts;
    }
    ctx.stroke();
  }
  ctx.beginPath();
  let started = false, lastTs2 = 0;
  for (const p of pts) {
    if (p.ts - lastTs2 > 5 * 60 * 1000) started = false;
    if (!started) { ctx.moveTo(x(p.ts), yS(p.down)); started = true; } else ctx.lineTo(x(p.ts), yS(p.down));
    lastTs2 = p.ts;
  }
  if (pts.length) { ctx.lineTo(x(pts[pts.length - 1].ts), yS(0)); ctx.lineTo(x(pts[0].ts), yS(0)); ctx.closePath();
    const grad = ctx.createLinearGradient(0, pad, 0, H);
    grad.addColorStop(0, "rgba(34,197,94,.35)"); grad.addColorStop(1, "rgba(34,197,94,.02)");
    ctx.fillStyle = grad; ctx.fill(); }
  line((p) => p.ping, yP, "#e8a13a", 2);
  line((p) => p.up, yS, "#7c5cd6", 2.5);
  line((p) => p.down, yS, "#22a259", 3);
  ctx.fillStyle = "#5c6672";
  ctx.fillText("من 24 ساعة", pad, H - 8);
  const label = "دلوقتي";
  ctx.fillText(label, W - 8 - ctx.measureText(label).width, H - 8);
}
function devicesCard(data) {
  const list = (Array.isArray(data.devices) ? data.devices.slice() : [])
    .sort((a, b) => ((Number(b.todayDown) || 0) + (Number(b.todayUp) || 0)) - ((Number(a.todayDown) || 0) + (Number(a.todayUp) || 0)));
  if (!list.length) return '<section class="net-card"><h2>📱 الأجهزة</h2><p class="hint">تفاصيل الأجهزة هتظهر بعد تثبيت ملف المراقبة المحدّث على الراوتر. لحد وقتها العدد الإجمالي بس اللي ظاهر فوق.</p></section>';
  const total = data.todayTotal || { down: 0, up: 0 };
  const grand = (Number(total.down) || 0) + (Number(total.up) || 0) ||
    list.reduce((a, d) => a + (Number(d.todayDown) || 0) + (Number(d.todayUp) || 0), 0);
  const top = list[0];
  const topName = top.hostname && top.hostname.trim() ? top.hostname : "جهاز من غير اسم";
  let rows = "";
  list.forEach((d, i) => {
    const name = d.hostname && d.hostname.trim() ? d.hostname : "جهاز من غير اسم";
    const use = (Number(d.todayDown) || 0) + (Number(d.todayUp) || 0);
    const share = grand > 0 ? Math.round(use / grand * 100) : 0;
    rows += '<div class="device"><div class="device-head"><span class="device-name"><span class="rank' + (i === 0 ? " first" : "") + '">' + (i + 1) + '</span>' + esc(name) + '</span>' +
      '<span class="device-rate">⬇ ' + fmtSpeed(d.rateDown) + ' · ⬆ ' + fmtSpeed(d.rateUp) + ' Mbps</span></div>' +
      '<div class="device-meta">' + esc(d.ip || "—") + ' · ' + esc(d.mac || "") + '</div>' +
      '<div class="share"><i style="width:' + share + '%"></i></div>' +
      '<div class="device-use"><span>استهلاك النهاردة <b>' + fmtBytes(use) + '</b> (' + share + '%)</span>' +
      '<span>تحميل ' + fmtBytes(d.todayDown) + ' · رفع ' + fmtBytes(d.todayUp) + '</span></div></div>';
  });
  return '<section class="net-card"><h2>📱 الأجهزة (' + list.length + ') — مرتبة بالأعلى استهلاكًا</h2>' +
    '<div class="dev-total"><div class="t total"><span>إجمالي استهلاك اليوم</span><b>' + fmtBytes(grand) + '</b></div>' +
    '<div class="t top"><span>🏆 أعلى جهاز النهاردة</span><b>' + esc(topName) + '</b></div></div>' + rows +
    '<p class="hint">آخر تحديث للأجهزة ' + (data.devicesUpdatedAt ? agoText((data.serverNow || Date.now()) - data.devicesUpdatedAt) : "—") + '، وبيتحدث كل 30 ثانية. السرعة والاستهلاك تقريبيين: بيتحسبوا من بايتات الاتصالات الشغالة، من غير ما نبطّأ النت. الاستهلاك بيتصفر كل يوم بتوقيت القاهرة.</p></section>';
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
    '<section class="net-card hero ' + dotClass + '"><div class="status-big"><span class="dot ' + dotClass + '"></span><div>' +
    '<div class="status-word">' + word + '</div>' +
    '<div class="status-sub">آخر تحديث ' + agoText(ageMs) + ' (' + esc(updated) + ')</div>' +
    '</div></div>' +
    '<div class="hero-chips"><span class="chip">⬇ ' + fmtSpeed(data.downMbps) + ' Mbps</span>' +
    '<span class="chip">⬆ ' + fmtSpeed(data.upMbps) + ' Mbps</span>' +
    '<span class="chip">البنج ' + (data.pingMs === null || data.pingMs === undefined ? "—" : Math.round(Number(data.pingMs))) + ' ms</span>' +
    '<span class="chip">' + (data.deviceCount === null || data.deviceCount === undefined ? "—" : esc(data.deviceCount)) + ' جهاز</span></div>' +
    '</section>' +
    (stale ? '<div class="alert stale-alert">⚠️ مفيش تحديث من الراوتر من أكتر من 3 دقايق. غالبًا النت قاطع أو الراوتر واقف أو الكهربا قطعت. الأرقام اللي تحت آخر حالة وصلت قبل القطع.</div>'
      : (!data.online ? '<div class="alert off-alert">🔴 النت قاطع دلوقتي حسب آخر إرسال من الراوتر.</div>' : "")) +
    gaugeCard(data, stale) +
    '<section class="grid2">' +
    '<div class="metric"><div class="ic down">⬇</div><div class="label">التحميل دلوقتي</div><div class="value">' + fmtSpeed(data.downMbps) + '</div><div class="unit">Mbps</div></div>' +
    '<div class="metric"><div class="ic up">⬆</div><div class="label">الرفع دلوقتي</div><div class="value">' + fmtSpeed(data.upMbps) + '</div><div class="unit">Mbps</div></div>' +
    '<div class="metric"><div class="ic ping">◉</div><div class="label">البنج</div><div class="value">' + (data.pingMs === null || data.pingMs === undefined ? "—" : Math.round(Number(data.pingMs))) + '</div><div class="unit">ms</div></div>' +
    '<div class="metric"><div class="ic dev">▦</div><div class="label">أجهزة متصلة</div><div class="value">' + (data.deviceCount === null || data.deviceCount === undefined ? "—" : esc(data.deviceCount)) + '</div><div class="unit">جهاز</div></div>' +
    '</section>' +
    '<section class="net-card"><h2>🛜 الراوتر</h2><div class="rows">' +
    '<div class="row"><span>شغال من</span><b>' + esc(data.uptime || "—") + '</b></div>' +
    '<div class="row"><span>المعالج CPU</span><b>' + (data.cpuLoad === null || data.cpuLoad === undefined ? "—" : esc(data.cpuLoad) + "%") + '</b></div>' +
    '<div class="row"><span>ذاكرة فاضية</span><b>' + (data.freeMemMb === null || data.freeMemMb === undefined ? "—" : fmtSpeed(data.freeMemMb) + " MB") + '</b></div>' +
    '</div><p class="hint">سرعة التحميل والرفع دي اللي شغالة لحظة الإرسال، مش أقصى سرعة الخط. أقصى سرعة اتقاست قبل كده 60 تحميل و19 رفع.</p></section>' +
    statsCard(data) + chartCard(data) + devicesCard(data) +
    snrCard() + installCard();
  wireInstall();
  drawChart(data);
  animateGaugeNum(Number(data.downMbps) || 0);
}

function animateGaugeNum(target) {
  const el = document.getElementById("gaugeNum");
  if (!el) return;
  const from = prevDown, t0 = performance.now(), dur = 1100;
  function step(t) {
    const k = Math.min(1, (t - t0) / dur);
    const eased = 1 - Math.pow(1 - k, 3);
    el.textContent = fmtSpeed(from + (target - from) * eased);
    if (k < 1) requestAnimationFrame(step);
  }
  requestAnimationFrame(step);
  prevDown = target;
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
    $("#netView").innerHTML = '<section class="net-card"><div class="warn">تعذر تحميل حالة النت دلوقتي. اتأكد إن موبايلك فيه إنترنت وحاول تاني.</div></section>' + snrCard();
  } finally { refreshing = false; }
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
    timer = setInterval(refresh, 1000);
  });
}
if (typeof document !== "undefined") boot();
