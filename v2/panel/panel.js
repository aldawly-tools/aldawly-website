/* لوحة الدولي v2 — نفس الدخول ونفس الـ APIs اللي اللوحة الحالية بتستخدمها.
   مفيش قواعد أمان جديدة، ومفيش كلمة مرور محفوظة هنا: هو بيسجّل دخوله بنفسه. */

const ADMIN_EMAIL = "elgoharemahmoud@gmail.com";
const APP_NAME = "v2-panel";

const state = { user: null, token: "", tab: "home", catalog: [], orders: [], visits: null };

const $ = (selector) => document.querySelector(selector);
const esc = (value) => String(value == null ? "" : value)
  .replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

function toast(message) {
  const box = $("#toast");
  box.innerHTML = "<div>" + esc(message) + "</div>";
  box.classList.add("show");
  clearTimeout(toast.timer);
  toast.timer = setTimeout(() => box.classList.remove("show"), 2400);
}

/* ---------------- Firebase ---------------- */

let firebase = null;

async function loadFirebase() {
  const version = "13.2.0";
  const [appMod, authMod] = await Promise.all([
    import("https://www.gstatic.com/firebasejs/" + version + "/firebase-app.js"),
    import("https://www.gstatic.com/firebasejs/" + version + "/firebase-auth.js")
  ]);
  const config = window.DAWLY_FIREBASE_CONFIG;
  if (!config || !config.apiKey) throw new Error("إعدادات Firebase مش موجودة");
  const app = appMod.getApps().find((entry) => entry.name === APP_NAME) || appMod.initializeApp(config, APP_NAME);
  const auth = authMod.getAuth(app);
  try { await authMod.setPersistence(auth, authMod.browserLocalPersistence); } catch (_) {}
  try { await auth.authStateReady(); } catch (_) {}
  return { appMod, authMod, auth };
}

async function idToken() {
  if (!firebase || !firebase.auth.currentUser) return "";
  return firebase.auth.currentUser.getIdToken();
}

async function api(path, options) {
  const token = await idToken();
  const headers = Object.assign({ accept: "application/json" }, (options && options.headers) || {});
  if (token) headers.authorization = "Bearer " + token;
  const response = await fetch(path, Object.assign({ cache: "no-store" }, options || {}, { headers }));
  let data = null;
  try { data = await response.json(); } catch (_) {}
  if (!response.ok) {
    const error = new Error((data && data.error) || ("HTTP " + response.status));
    error.status = response.status;
    throw error;
  }
  return data;
}

/* ---------------- الدخول ---------------- */

function renderLogin(message) {
  $("#tabs").hidden = true;
  $("#signOutBtn").hidden = true;
  $("#view").innerHTML =
    '<section class="login">' +
      "<h1>لوحة الدولي</h1>" +
      "<p>الدخول بحساب المتجر نفسه. لوحة الإدارة القديمة شغالة زي ما هي على /panel/.</p>" +
      '<form id="loginForm">' +
        '<label class="field"><span>اسم المستخدم</span><input id="adminUser" autocomplete="username" value="admin"></label>' +
        '<label class="field"><span>كلمة المرور</span><input id="adminPass" type="password" autocomplete="current-password" placeholder="••••••••"></label>' +
        '<button class="btn" id="loginBtn" type="submit">دخول</button>' +
        '<div class="err" id="loginErr">' + esc(message || "") + "</div>" +
      "</form>" +
      '<p class="note">أو ادخل من <a href="/door.html">باب الإدارة</a>.</p>' +
    "</section>";

  $("#loginForm").addEventListener("submit", async (event) => {
    event.preventDefault();
    const user = String($("#adminUser").value || "").trim().toLowerCase();
    const pass = $("#adminPass").value;
    if (user !== "admin") { $("#loginErr").textContent = "اسم المستخدم غير صحيح."; return; }
    if (!pass) { $("#loginErr").textContent = "اكتب كلمة المرور أولًا."; return; }
    $("#loginBtn").disabled = true;
    $("#loginErr").textContent = "جارٍ التحقق…";
    try {
      await firebase.authMod.signInWithEmailAndPassword(firebase.auth, ADMIN_EMAIL, pass);
    } catch (error) {
      const map = {
        "auth/invalid-credential": "كلمة المرور غير صحيحة.",
        "auth/wrong-password": "كلمة المرور غير صحيحة.",
        "auth/too-many-requests": "محاولات كثيرة. استنى شوية وحاول تاني.",
        "auth/network-request-failed": "مشكلة في الاتصال بالإنترنت."
      };
      $("#loginErr").textContent = map[error.code] || ("تعذر الدخول: " + (error.code || error.message));
      $("#loginBtn").disabled = false;
    }
  });
}

async function signedIn(user) {
  const email = String(user && user.email || "").toLowerCase();
  if (email !== ADMIN_EMAIL) {
    await firebase.authMod.signOut(firebase.auth);
    renderLogin("الحساب ده مش حساب الإدارة.");
    return;
  }
  state.user = user;
  state.token = await user.getIdToken();
  $("#tabs").hidden = false;
  $("#signOutBtn").hidden = false;
  go(state.tab);
}

/* ---------------- التبويبات ---------------- */

function go(tab) {
  state.tab = tab;
  document.querySelectorAll("[data-tab]").forEach((button) => {
    button.classList.toggle("is-on", button.getAttribute("data-tab") === tab);
  });
  const view = $("#view");
  view.innerHTML = '<div class="empty">بيتحمّل…</div>';
  if (tab === "home") return renderHome();
  if (tab === "products") return renderProducts();
  if (tab === "orders") return renderOrders();
  if (tab === "numbers") return renderNumbers();
}

async function loadCatalog() {
  if (state.catalog.length) return state.catalog;
  const response = await fetch("/products.json", { cache: "force-cache" });
  const list = await response.json();
  state.catalog = Array.isArray(list) ? list : [];
  return state.catalog;
}

async function loadOrders() {
  const data = await api("/api/admin/orders");
  state.orders = (data && data.items) || [];
  return state.orders;
}

async function loadVisits() {
  const data = await api("/api/admin/visits");
  state.visits = data;
  return data;
}

function money(value) {
  const number = Number(value) || 0;
  return number ? number.toLocaleString("ar-EG") + " ج.م" : "عند الاستفسار";
}

function when(timestamp) {
  if (!timestamp) return "";
  const date = new Date(Number(timestamp));
  try {
    return date.toLocaleString("ar-EG", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
  } catch (_) { return date.toISOString().slice(0, 16).replace("T", " "); }
}

/* ---------------- الرئيسية ---------------- */

async function renderHome() {
  const view = $("#view");
  let visits = null;
  let orders = [];
  let products = [];
  try { visits = await loadVisits(); } catch (error) { visits = { error: error.message }; }
  try { orders = await loadOrders(); } catch (error) { orders = []; }
  try { products = await loadCatalog(); } catch (error) { products = []; }

  const ranges = (visits && visits.ranges) || {};
  const live = products.filter((product) => !product.hiddenFromStore).length;
  const today = (ranges.today && ranges.today.visits) || 0;
  const week = (ranges.last7 && ranges.last7.visits) || 0;
  const month = (ranges.last30 && ranges.last30.visits) || 0;

  view.innerHTML =
    '<section class="stats">' +
      '<div class="stat"><b>' + today + '</b><span>زيارات النهاردة</span></div>' +
      '<div class="stat"><b>' + week + '</b><span>زيارات 7 أيام</span></div>' +
      '<div class="stat"><b>' + month + '</b><span>زيارات 30 يوم</span></div>' +
      '<div class="stat"><b>' + orders.length + '</b><span>طلبات مسجلة</span></div>' +
    "</section>" +
    '<div class="card" style="margin-top:.8rem"><h2>آخر الطلبات</h2>' +
      (orders.length
        ? orders.slice(0, 5).map((order) =>
            '<div class="prow"><div class="t"><b>' + esc(order.orderNumber) + " · " + esc(order.customerName) + "</b>" +
            "<span>" + esc(order.customerPhone || "") + " · " + when(order.createdAt) + " · " + esc(statusLabel(order.status)) + "</span></div></div>"
          ).join("")
        : '<div class="empty">مفيش طلبات مسجلة</div>') +
    "</div>" +
    '<div class="card"><h2>الكتالوج</h2><p class="note">' + live + " منتج ظاهر من " + products.length + " في الملف. تعديل المنتجات والصور بيتم من اللوحة القديمة <a href=\"/panel/\" style=\"color:#ff9098;font-weight:800\">/panel/</a> لحد ما ننقل المحرر.</p></div>";
}

function statusLabel(status) {
  const map = { new: "جديد", confirmed: "اتأكد", shipped: "اتشحن", delivered: "اتسلّم", cancelled: "ملغي" };
  return map[String(status || "new")] || String(status || "");
}

/* ---------------- المنتجات ---------------- */

async function renderProducts() {
  const view = $("#view");
  let products = [];
  try { products = await loadCatalog(); } catch (error) {
    view.innerHTML = '<div class="empty">الكتالوج مش راضي يحمّل</div>';
    return;
  }
  view.innerHTML =
    '<div class="search"><input id="productSearch" type="search" placeholder="ابحث بالاسم أو الماركة أو القسم…" aria-label="بحث"></div>' +
    '<div class="card" id="productList"></div>';

  function paint(query) {
    const needle = String(query || "").trim().toLowerCase();
    const list = products.filter((product) => {
      if (!needle) return true;
      return [product.name, product.brand, product.cat, product.catGroup, product.barcode, product.partNumber]
        .join(" ").toLowerCase().indexOf(needle) > -1;
    }).slice(0, 60);

    $("#productList").innerHTML = list.length
      ? list.map((product) => {
          const image = product.imageIds && product.imageIds[0];
          return '<div class="prow">' +
            (image ? '<img src="/assets/products/' + encodeURIComponent(image) + '.webp" alt="" loading="lazy">' : "") +
            '<div class="t"><b>' + esc(product.name) + "</b><span>" + esc(product.brand || "") + " · " + esc(product.cat || "") + "</span></div>" +
            (product.hiddenFromStore ? '<span class="off">مخفي</span>' : "") +
          "</div>";
        }).join("")
      : '<div class="empty">مفيش نتائج</div>';
  }

  paint("");
  $("#productSearch").addEventListener("input", (event) => paint(event.target.value));
}

/* ---------------- الطلبات ---------------- */

const STATUSES = [["new", "جديد"], ["confirmed", "اتأكد"], ["shipped", "اتشحن"], ["delivered", "اتسلّم"], ["cancelled", "ملغي"]];

async function renderOrders() {
  const view = $("#view");
  let orders = [];
  try { orders = await loadOrders(); } catch (error) {
    view.innerHTML = '<div class="empty">' + (error.status === 401 ? "الجلسة انتهت — سجّل دخولك تاني." : "تعذر تحميل الطلبات") + "</div>";
    return;
  }
  if (!orders.length) {
    view.innerHTML = '<div class="card"><h2>الطلبات</h2><div class="empty">مفيش طلبات مسجلة</div></div>';
    return;
  }
  view.innerHTML = orders.map((order) => {
    const items = Array.isArray(order.items) ? order.items : [];
    return '<div class="card order">' +
      '<div class="num">' + esc(order.orderNumber) + "</div>" +
      '<div class="meta">' + esc(order.customerName || "") + " · " + esc(order.customerPhone || "") +
        (order.customerAddress ? "<br>" + esc(order.customerAddress) : "") +
        "<br>" + when(order.createdAt) + " · " + esc(order.totalText || "") + "</div>" +
      '<div class="items">' + items.map((item) => esc(item.name) + " ×" + (item.qty || 1)).join("<br>") + "</div>" +
      '<div class="statuses">' + STATUSES.map(([key, label]) =>
        '<button type="button" data-order="' + esc(order.orderNumber) + '" data-status="' + key + '"' +
        (String(order.status || "new") === key ? ' class="on"' : "") + ">" + label + "</button>").join("") +
      "</div></div>";
  }).join("");
}

/* ---------------- الأرقام ---------------- */

async function renderNumbers() {
  const view = $("#view");
  let visits;
  try { visits = await loadVisits(); } catch (error) {
    view.innerHTML = '<div class="empty">' + (error.status === 401 ? "الجلسة انتهت — سجّل دخولك تاني." : "تعذر تحميل الأرقام") + "</div>";
    return;
  }
  const ranges = visits.ranges || {};
  const box = (label, value) => '<div class="stat"><b>' + (Number(value) || 0) + "</b><span>" + label + "</span></div>";
  const pages = Array.isArray(visits.topPaths) ? visits.topPaths : [];
  view.innerHTML =
    '<section class="stats">' +
      box("النهاردة", ranges.today && ranges.today.visits) +
      box("إمبارح", ranges.yesterday && ranges.yesterday.visits) +
      box("7 أيام", ranges.last7 && ranges.last7.visits) +
      box("30 يوم", ranges.last30 && ranges.last30.visits) +
    "</section>" +
    '<div class="card" style="margin-top:.8rem"><h2>مشاهدات الصفحات</h2>' +
      box("النهاردة", ranges.today && ranges.today.pageviews) +
      box("7 أيام", ranges.last7 && ranges.last7.pageviews) +
      box("30 يوم", ranges.last30 && ranges.last30.pageviews) +
    "</div>" +
    (pages.length ? '<div class="card"><h2>أكثر الصفحات</h2>' + pages.slice(0, 10).map((page) =>
      '<div class="prow"><div class="t"><b>' + esc(page.path || "/") + "</b><span>" + (Number(page.views) || 0) + " مشاهدة</span></div></div>"
    ).join("") + "</div>" : "") +
    '<p class="note">كل الأرقام من نفس مصدر اللوحة الحالية (/api/admin/visits).</p>';
}

/* ---------------- التشغيل ---------------- */

document.addEventListener("click", async (event) => {
  const tab = event.target.closest("[data-tab]");
  if (tab) { go(tab.getAttribute("data-tab")); return; }

  const statusButton = event.target.closest("[data-order]");
  if (statusButton) {
    const orderNumber = statusButton.getAttribute("data-order");
    const status = statusButton.getAttribute("data-status");
    statusButton.disabled = true;
    try {
      await api("/api/admin/order-status", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ orderNumber, status })
      });
      toast("اتحفظت الحالة: " + statusLabel(status));
      renderOrders();
    } catch (error) {
      toast("تعذر الحفظ: " + (error.message || "خطأ"));
      statusButton.disabled = false;
    }
    return;
  }
});

$("#refreshBtn").addEventListener("click", () => go(state.tab));
$("#signOutBtn").addEventListener("click", async () => {
  try { await firebase.authMod.signOut(firebase.auth); } catch (_) {}
  renderLogin("");
});

(async function boot() {
  try {
    firebase = await loadFirebase();
  } catch (error) {
    $("#view").innerHTML = '<div class="empty">تعذر تحميل خدمة الدخول.<br>' + esc(error.message || "") + "</div>";
    return;
  }
  let remembered = false;
  try { remembered = localStorage.getItem("v2-panel-session") === "1"; } catch (_) {}
  if (remembered) $("#view").innerHTML = '<div class="empty">بيتحمّل…</div>';
  let timer = null;
  firebase.authMod.onAuthStateChanged(firebase.auth, (user) => {
    clearTimeout(timer);
    if (!user) {
      timer = setTimeout(() => { if (!state.user) renderLogin(remembered ? "الجلسة محتاجة تسجيل دخول تاني." : ""); }, 3000);
      return;
    }
    try { localStorage.setItem("v2-panel-session", "1"); } catch (_) {}
    signedIn(user);
  });
})();
