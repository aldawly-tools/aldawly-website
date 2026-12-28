/* الكاشير — الدولي
   بيع سريع من نفس لوحة الإدارة: بحث/باركود، فاتورة، دفع وشحن، إيصال، مبيعات اليوم.
   الفواتير تتحفظ في مجموعة orders نفسها (source: "pos") عشان تظهر في الطلبات
   وتستفيد من نفس قواعد الحماية، والمخزون ينقص في نفس المعاملة لو له قيمة. */

const ADMIN_EMAILS = new Set(["elgoharemahmoud@gmail.com", "ahmedelgohare90@gmail.com"]);
const ADMIN_LOGIN_EMAIL = "elgoharemahmoud@gmail.com";
const PANEL_APP_NAME = "aldawly-panel";
const SHOP_WHATSAPP = "01024787222";
const PAY_METHODS = [
  ["cash", "كاش"],
  ["vodafone", "فودافون كاش"],
  ["instapay", "إنستا باي"],
  ["cod", "عند الاستلام"]
];
const GOVERNORATES = ["القاهرة","الجيزة","الإسكندرية","الغربية","الدقهلية","الشرقية","المنوفية","القليوبية","البحيرة","كفر الشيخ","دمياط","بورسعيد","الإسماعيلية","السويس","الفيوم","بني سويف","المنيا","أسيوط","سوهاج","قنا","الأقصر","أسوان","البحر الأحمر","الوادي الجديد","مطروح","شمال سيناء","جنوب سيناء"];

/* ---------- حسابات نقية (مختبرة لوحدها) ---------- */
export function parsePrice(value) {
  const raw = String(value == null ? "" : value)
    .replace(/[٠-٩]/g, d => String("٠١٢٣٤٥٦٧٨٩".indexOf(d)))
    .replace(/[۰-۹]/g, d => String("۰۱۲۳۴۵۶۷۸۹".indexOf(d)))
    .replace(/[^0-9.]/g, "");
  if (!raw) return null;
  const num = Number(raw);
  return Number.isFinite(num) && num > 0 ? num : null;
}
export function round2(n) { return Math.round((Number(n) || 0) * 100) / 100; }
export function computeTotals(lines, discount, shipping, paid) {
  const subtotal = round2((lines || []).reduce((sum, l) => sum + (Number(l.qty) || 0) * (Number(l.price) || 0), 0));
  const disc = Math.min(subtotal, Math.max(0, round2(discount)));
  const ship = Math.max(0, round2(shipping));
  const total = round2(subtotal - disc + ship);
  const paidAmt = Math.max(0, round2(paid));
  return { subtotal, discount: disc, shipping: ship, total, paid: paidAmt, remaining: round2(Math.max(0, total - paidAmt)), change: round2(Math.max(0, paidAmt - total)) };
}
export function normalizePhone(value) {
  let digits = String(value || "").replace(/[^0-9]/g, "");
  if (digits.startsWith("0020")) digits = "0" + digits.slice(4);
  else if (digits.startsWith("20") && digits.length === 12) digits = "0" + digits.slice(2);
  return digits;
}
export function whatsappIntl(value) {
  const local = normalizePhone(value);
  return /^01[0-9]{9}$/.test(local) ? "2" + local : "";
}
export function extractCode(scanned) {
  const text = String(scanned || "").trim();
  const byId = text.match(/[?&]id=([0-9]+)/);
  if (byId) return byId[1];
  const dl = text.match(/DL[0-9]{4,}/i);
  if (dl) return dl[0].toUpperCase();
  return text;
}
export function matchByCode(products, code) {
  const wanted = extractCode(code).toUpperCase();
  if (!wanted) return null;
  return (products || []).find(p => {
    const ids = [p.barcode, p.manufacturerBarcode, p.partNumber, String(p.id || ""),
      "DL" + String(p.id || "").replace(/[^0-9]/g, "").padStart(8, "0")];
    return ids.some(v => String(v || "").trim().toUpperCase() === wanted);
  }) || null;
}

/* ---------- حالة الصفحة ---------- */
const state = {
  user: null, products: [], staticIds: new Set(), ready: false,
  lines: [], // {id,name,brand,barcode,qty,price,stockKnown,stockEdit}
  customer: { name: "", phone: "", gov: "", address: "" },
  payMethod: "cash", discount: "", discountType: "amount",
  shipping: "", paid: "", sales: [], salesReady: false, busy: false,
  lastInvoice: null, productsState: "loading", productsError: ""
};
let auth, db, F = {}; // دوال Firebase

const $ = (s, r = document) => r.querySelector(s);
function esc(v) {
  return String(v == null ? "" : v).replace(/&/g, "&amp;").replace(/</g, "&lt;")
    .replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
}
function money(n) { return (Number(n) || 0).toLocaleString("en-US", { maximumFractionDigits: 2 }); }
const AR_MAP = { "أ": "ا", "إ": "ا", "آ": "ا", "ٱ": "ا", "ة": "ه", "ى": "ي", "ئ": "ي", "ؤ": "و" };
function norm(v) {
  return String(v == null ? "" : v)
    .replace(/[٠-٩]/g, d => String("٠١٢٣٤٥٦٧٨٩".indexOf(d)))
    .replace(/[\u064B-\u0652\u0670\u0640]/g, "")
    .replace(/[أإآٱةىئؤ]/g, ch => AR_MAP[ch] || ch)
    .toLowerCase().replace(/\s+/g, " ").trim();
}
let toastTimer = null;
function toast(text, kind) {
  const node = $("#posToast");
  node.textContent = text;
  node.className = "pos-toast show" + (kind ? " " + kind : "");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { node.className = "pos-toast"; }, 3400);
}
function priceOf(p) {
  const base = parsePrice(p.price);
  if (base == null) return null;
  const pct = Math.max(0, Math.min(90, Number(p.discountPercent) || 0));
  return pct > 0 ? round2(base * (1 - pct / 100)) : base;
}
function imageFor(p) {
  const direct = String(p.image || "").trim();
  if (/^(https?:)?\/\//.test(direct) || direct.startsWith("/")) return direct;
  const ids = [];
  if (Array.isArray(p.imageIds)) ids.push(...p.imageIds);
  if (p.imageId) ids.push(p.imageId);
  for (const id of ids) {
    const key = String(id || "").trim();
    if (!key) continue;
    if (state.staticIds.has(key)) return "/assets/products/thumbs/" + encodeURIComponent(key) + ".webp";
    return "/fb-product-image?id=" + encodeURIComponent(key);
  }
  return "";
}
function cairoDayKey(date) {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Cairo", year: "numeric", month: "2-digit", day: "2-digit" }).format(date || new Date());
}
function discountAmount() {
  const v = parsePrice(state.discount) || 0;
  if (state.discountType === "percent") {
    const subtotal = state.lines.reduce((s, l) => s + l.qty * l.price, 0);
    return round2(subtotal * Math.min(100, v) / 100);
  }
  return v;
}
function totals() {
  return computeTotals(state.lines, discountAmount(), parsePrice(state.shipping) || 0, parsePrice(state.paid) || 0);
}

/* ---------- مسودة محلية ---------- */
const DRAFT_KEY = "aldawly_pos_draft_v1";
function saveDraft() {
  try {
    localStorage.setItem(DRAFT_KEY, JSON.stringify({
      lines: state.lines, customer: state.customer, payMethod: state.payMethod,
      discount: state.discount, discountType: state.discountType,
      shipping: state.shipping, paid: state.paid
    }));
  } catch (_) {}
}
function loadDraft() {
  try {
    const d = JSON.parse(localStorage.getItem(DRAFT_KEY) || "null");
    if (!d) return;
    if (Array.isArray(d.lines)) state.lines = d.lines.filter(l => l && l.id && Number(l.price) >= 0);
    if (d.customer) state.customer = Object.assign(state.customer, d.customer);
    state.payMethod = d.payMethod || "cash";
    state.discount = d.discount || ""; state.discountType = d.discountType || "amount";
    state.shipping = d.shipping || ""; state.paid = d.paid || "";
  } catch (_) {}
}
function clearDraft() { try { localStorage.removeItem(DRAFT_KEY); } catch (_) {} }

/* ---------- العرض ---------- */
function renderLogin(message) {
  $("#posView").innerHTML =
    '<section class="pos-card login-card"><h2>الدولي · الكاشير</h2>' +
    '<p class="hint">سجّل الدخول بنفس حساب إدارة اللوحة. الكاشير للإدارة بس.</p>' +
    '<form id="loginForm"><label class="flabel" for="adminUsername">اسم المستخدم</label>' +
    '<input class="finput" id="adminUsername" value="admin" autocomplete="username" autocapitalize="none">' +
    '<label class="flabel" for="adminPassword">كلمة المرور</label>' +
    '<input class="finput" id="adminPassword" type="password" autocomplete="current-password" placeholder="••••••••">' +
    '<div style="height:12px"></div><button class="btn primary wide" id="loginBtn" type="submit">دخول</button></form>' +
    '<p class="hint" id="loginStatus">' + esc(message || "") + "</p></section>";
  $("#loginForm").addEventListener("submit", async ev => {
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

function renderApp() {
  $("#signOutBtn").hidden = false;
  $("#posView").innerHTML =
    '<section class="pos-card"><h2>بيع جديد</h2>' +
      '<div class="search-row">' +
        '<input class="finput" id="searchInput" type="search" placeholder="ابحث بالاسم أو البرند أو الكود أو المقاس…" autocomplete="off">' +
        '<button class="btn" id="codeBtn" type="button">بالكود</button>' +
        '<button class="btn primary btn-scan" id="scanBtn" type="button">مسح باركود بالكاميرا</button>' +
      "</div>" +
      '<p class="hint">اكتب كود المنتج (زي DL00000167) واضغط «بالكود»، أو امسح الباركود بالموبايل. دوس «إضافة» والمنتج هينزل في الفاتورة تحت، واكتب سعر بيعه هناك. أغلب المنتجات سعرها عند الاستفسار فالسعر بتكتبه إنت.</p>' +
      '<p class="hint" id="productsStatus">جارٍ تحميل المنتجات…</p><p class="hint results-msg" id="resultsMsg" role="status"></p><div class="results" id="results"></div>' +
    "</section>" +

    '<section class="pos-card"><h2>الفاتورة</h2><div id="lines"></div>' +
      '<div class="grid3">' +
        '<div><label class="flabel" for="discountInput">خصم (اختياري)</label>' +
          '<div style="display:flex;gap:6px"><input class="finput" id="discountInput" inputmode="decimal" placeholder="0" value="' + esc(state.discount) + '">' +
          '<select class="finput" id="discountType" style="width:86px"><option value="amount"' + (state.discountType === "amount" ? " selected" : "") + '>جنيه</option><option value="percent"' + (state.discountType === "percent" ? " selected" : "") + '>%</option></select></div></div>' +
        '<div><label class="flabel" for="shippingInput">مصاريف الشحن (جنيه)</label><input class="finput" id="shippingInput" inputmode="decimal" placeholder="0" value="' + esc(state.shipping) + '"></div>' +
        '<div><label class="flabel" for="paidInput">المدفوع / العربون (جنيه)</label><input class="finput" id="paidInput" inputmode="decimal" placeholder="0" value="' + esc(state.paid) + '"></div>' +
      "</div>" +
      '<div class="totals" id="totals" style="margin-top:12px"></div>' +
    "</section>" +

    '<section class="pos-card"><h2>العميل والدفع</h2>' +
      '<div class="grid2">' +
        '<div><label class="flabel" for="custName">اسم العميل (اختياري)</label><input class="finput" id="custName" value="' + esc(state.customer.name) + '"></div>' +
        '<div><label class="flabel" for="custPhone">موبايل العميل (اختياري)</label><input class="finput" id="custPhone" inputmode="tel" placeholder="01xxxxxxxxx" value="' + esc(state.customer.phone) + '"></div>' +
        '<div><label class="flabel" for="custGov">المحافظة</label><select class="finput" id="custGov"><option value="">اختر المحافظة…</option>' +
          GOVERNORATES.map(g => '<option value="' + esc(g) + '"' + (state.customer.gov === g ? " selected" : "") + ">" + esc(g) + "</option>").join("") + "</select></div>" +
        '<div><label class="flabel" for="custAddress">العنوان (اختياري)</label><input class="finput" id="custAddress" value="' + esc(state.customer.address) + '"></div>' +
      "</div>" +
      '<label class="flabel">طريقة الدفع</label><div class="pay-row" id="payRow">' +
        PAY_METHODS.map(([v, label]) => '<label><input type="radio" name="payMethod" value="' + v + '"' + (state.payMethod === v ? " checked" : "") + "> " + label + "</label>").join("") +
      "</div>" +
      '<div class="actions">' +
        '<button class="btn primary" id="saveBtn" type="button">حفظ الفاتورة</button>' +
        '<button class="btn" id="print58Btn" type="button">طباعة 58مم</button>' +
        '<button class="btn" id="printA4Btn" type="button">طباعة A4</button>' +
        '<button class="btn ok" id="waBtn" type="button">إرسال واتساب للعميل</button>' +
        '<button class="btn" id="newBtn" type="button">فاتورة جديدة</button>' +
      "</div>" +
      '<p class="hint" id="saveHint">احفظ الفاتورة الأول، وبعدين اطبع أو ابعت واتساب.</p>' +
    "</section>" +

    '<section class="pos-card"><h2>مبيعات اليوم</h2><div id="todayBox"><div class="empty">جارٍ التحميل…</div></div></section>';

  bindApp();
  renderLines();
  renderToday();
}

function bindApp() {
  const search = $("#searchInput");
  search.addEventListener("input", () => renderResults(search.value));
  search.addEventListener("keyup", () => renderResults(search.value));
  search.addEventListener("search", () => renderResults(search.value));
  search.addEventListener("keydown", ev => { if (ev.key === "Enter") { ev.preventDefault(); addByCode(search.value); } });
  $("#codeBtn").addEventListener("click", () => addByCode(search.value));
  $("#scanBtn").addEventListener("click", startScan);
  $("#discountInput").addEventListener("input", ev => { state.discount = ev.target.value; afterChange(); });
  $("#discountType").addEventListener("change", ev => { state.discountType = ev.target.value; afterChange(); });
  $("#shippingInput").addEventListener("input", ev => { state.shipping = ev.target.value; afterChange(); });
  $("#paidInput").addEventListener("input", ev => { state.paid = ev.target.value; afterChange(); });
  $("#custName").addEventListener("input", ev => { state.customer.name = ev.target.value; invalidateSaved(); saveDraft(); });
  $("#custPhone").addEventListener("input", ev => { state.customer.phone = ev.target.value; invalidateSaved(); saveDraft(); });
  $("#custGov").addEventListener("change", ev => { state.customer.gov = ev.target.value; invalidateSaved(); saveDraft(); });
  $("#custAddress").addEventListener("input", ev => { state.customer.address = ev.target.value; invalidateSaved(); saveDraft(); });
  $("#payRow").addEventListener("change", ev => { state.payMethod = ev.target.value; invalidateSaved(); saveDraft(); });
  $("#saveBtn").addEventListener("click", saveInvoice);
  $("#print58Btn").addEventListener("click", () => printReceipt("58"));
  $("#printA4Btn").addEventListener("click", () => printReceipt("a4"));
  $("#waBtn").addEventListener("click", sendWhatsApp);
  $("#newBtn").addEventListener("click", () => {
    if (state.lines.length && !window.confirm("تبدأ فاتورة جديدة وتمسح الحالية غير المحفوظة؟")) return;
    resetInvoice();
  });
}
function updateSaveBtn() {
  const btn = $("#saveBtn");
  if (!btn) return;
  if (state.lastInvoice) { btn.disabled = true; btn.textContent = "اتحفظت الفاتورة ✓"; }
  else if (!state.busy) { btn.disabled = false; btn.textContent = "حفظ الفاتورة"; }
}
function invalidateSaved() {
  if (state.lastInvoice) {
    state.lastInvoice = null;
    const hint = $("#saveHint");
    if (hint) hint.textContent = "عدّلت الفاتورة بعد الحفظ — احفظها من جديد قبل الطباعة أو الواتساب.";
    updateSaveBtn();
  }
}
function afterChange() { invalidateSaved(); saveDraft(); renderTotals(); }

function searchProducts(query) {
  const tokens = norm(query).split(" ").filter(Boolean);
  if (!tokens.length) return [];
  const wanted = extractCode(query).toUpperCase();
  const scored = [];
  for (const p of state.products) {
    const hay = norm([p.name, p.brand, p.cat, p.barcode, p.manufacturerBarcode, p.partNumber, p.id, p.specs].join(" "));
    if (!tokens.every(t => hay.includes(t))) continue;
    let score = 0;
    const codes = [p.barcode, p.manufacturerBarcode, p.partNumber, String(p.id || ""),
      "DL" + String(p.id || "").replace(/[^0-9]/g, "").padStart(8, "0")];
    if (codes.some(v => String(v || "").trim().toUpperCase() === wanted)) score += 100;
    const name = norm(p.name);
    if (tokens.every(t => name.includes(t))) score += 40;
    if (name.startsWith(tokens[0])) score += 10;
    if (tokens.some(t => norm(p.brand).includes(t))) score += 5;
    scored.push({ p, score });
  }
  return scored.sort((a, b) => b.score - a.score).slice(0, 30).map(x => x.p);
}
function renderResults(query) {
  const box = $("#results");
  if (!box) return;
  if (!norm(query)) {
    const m = $("#resultsMsg"); if (m) m.textContent = "";
    if (state.productsState === "ready") {
      renderProductResults(state.products.slice(0, 12));
      const st = $("#productsStatus");
      if (st) st.textContent = "المنتجات جاهزة (" + state.products.length + " منتج). دي أول منتجات — ابحث بالاسم أو الكود، ودوس إضافة.";
    } else box.innerHTML = "";
    return;
  }
  if (state.productsState === "loading") {
    box.innerHTML = '<div class="empty">جارٍ تحميل المنتجات… استنى ثانية وابحث تاني.</div>'; return;
  }
  if (state.productsState === "error") {
    box.innerHTML = '<div class="empty">المنتجات ما اتحمّلتش (' + esc(state.productsError) + ').<br><br>' +
      '<button class="btn primary" type="button" id="retryProductsBtn">حمّل المنتجات تاني</button></div>';
    const b = $("#retryProductsBtn");
    if (b) b.addEventListener("click", () => { loadProducts().then(() => renderResults($("#searchInput").value)); });
    return;
  }
  renderProductResults(searchProducts(query));
}
function renderProductResults(found) {
  const box = $("#results");
  if (!box) return;
  if (!found.length) { box.innerHTML = '<div class="empty">مفيش منتج مطابق. جرّب كلمة تانية أو الكود.</div>'; return; }
  box.innerHTML = found.map(p => {
    const price = priceOf(p);
    const stock = p.stock == null ? "المخزون غير محدد" : "المخزون " + p.stock;
    return '<div class="result">' +
      (imageFor(p) ? '<img src="' + esc(imageFor(p)) + '" alt="" loading="lazy" onerror="this.style.visibility=\'hidden\'">' : "<span></span>") +
      '<div><div class="rname">' + esc(p.name) + "</div>" +
      '<div class="rmeta">' + esc([p.brand, p.barcode, stock].filter(Boolean).join(" · ")) + "</div>" +
      (price != null
        ? '<div class="rprice">' + money(price) + " ج.م</div>"
        : '<div class="rprice inquiry">السعر عند الاستفسار — دوس إضافة واكتب السعر في الفاتورة</div>') +
      "</div>" +
      '<div class="radd"><input inputmode="decimal" placeholder="سعر البيع" data-price-for="' + esc(String(p.id)) + '" value="' + (price != null ? price : "") + '">' +
      '<button type="button" data-add="' + esc(String(p.id)) + '">إضافة</button></div></div>';
  }).join("");
  box.querySelectorAll("[data-add]").forEach(btn => btn.addEventListener("click", () => {
    const product = state.products.find(p => String(p.id) === btn.dataset.add);
    const input = box.querySelector('[data-price-for="' + btn.dataset.add + '"]');
    addLine(product, parsePrice(input && input.value), input);
  }));
  box.querySelectorAll("[data-price-for]").forEach(input => {
    input.addEventListener("input", () => input.classList.remove("err"));
    input.addEventListener("keydown", ev => {
      if (ev.key === "Enter") {
        ev.preventDefault();
        const product = state.products.find(p => String(p.id) === input.dataset.priceFor);
        addLine(product, parsePrice(input.value), input);
      }
    });
  });
}
function addLine(product, price, input) {
  if (!product) return;
  if (!(price > 0)) price = 0; /* ينزل الفاتورة والسعر يتكتب هناك — مش هنخترع سعر */
  const existing = state.lines.find(l => l.id === String(product.id));
  if (existing) { existing.qty += 1; if (price > 0) existing.price = price; }
  else {
    state.lines.push({
      id: String(product.id), name: product.name, brand: product.brand || "",
      barcode: product.barcode || "", qty: 1, price,
      stockKnown: product.stock == null ? null : Number(product.stock), stockEdit: ""
    });
  }
  state.lastInvoice = null; updateSaveBtn();
  saveDraft(); renderLines();
  const note = $("#resultsMsg"); if (note) note.textContent = "";
  const line = state.lines.find(l => l.id === String(product.id));
  if (line && !(line.price > 0)) {
    toast("اتضاف: " + product.name + " — اكتب سعر بيعه في الخانة الحمرا في الفاتورة.", "ok");
    const priceInput = document.querySelector('[data-line-price="' + state.lines.indexOf(line) + '"]');
    if (priceInput) { priceInput.scrollIntoView({ block: "center", behavior: "smooth" }); setTimeout(() => priceInput.focus(), 350); }
  } else {
    toast("اتضاف: " + product.name + " — شوفه تحت في الفاتورة.", "ok");
    const linesBox = $("#lines"); if (linesBox) linesBox.scrollIntoView({ block: "start", behavior: "smooth" });
  }
}
function addByCode(code) {
  if (state.productsState !== "ready") { renderResults(code || " "); toast("المنتجات لسه بتتحمّل أو ما اتحمّلتش — جرّب تاني بعد ثانية.", "err"); return; }
  const product = matchByCode(state.products, code);
  if (product) {
    const price = priceOf(product);
    if (price != null) { addLine(product, price); $("#searchInput").value = ""; renderResults(""); return; }
    addLine(product, 0);
    return;
  }
  renderResults(code);
  toast("مفيش منتج بالكود ده. دي نتائج البحث عنه:", "err");
}

function renderLines() {
  const box = $("#lines");
  if (!box) return;
  if (!state.lines.length) {
    box.innerHTML = '<div class="empty">الفاتورة فاضية. ابحث عن منتج أو امسح باركود.</div>';
  } else {
    box.innerHTML = state.lines.map((l, i) =>
      '<div class="line"><div class="line-head"><div><div class="line-name">' + esc(l.name) + "</div>" +
      '<div class="line-meta">' + esc([l.brand, l.barcode].filter(Boolean).join(" · ")) + "</div></div>" +
      '<button class="line-remove" type="button" data-remove="' + i + '">حذف</button></div>' +
      '<div class="line-grid">' +
        '<label>الكمية<span class="qty-row"><button type="button" data-dec="' + i + '">−</button>' +
          '<input inputmode="numeric" data-qty="' + i + '" value="' + l.qty + '">' +
          '<button type="button" data-inc="' + i + '">+</button></span></label>' +
        '<label>سعر البيع (جنيه)<input inputmode="decimal" data-line-price="' + i + '" placeholder="اكتب السعر" class="' + (l.price > 0 ? "" : "err") + '" value="' + (l.price > 0 ? l.price : "") + '"></label>' +
        '<label>المخزون قبل البيع<input inputmode="numeric" data-stock="' + i + '" placeholder="' + (l.stockKnown == null ? "غير محدد" : "") + '" value="' + esc(l.stockEdit !== "" ? l.stockEdit : (l.stockKnown == null ? "" : l.stockKnown)) + '"></label>' +
        '<label>إجمالي البند<span class="line-total">' + money(round2(l.qty * l.price)) + " ج.م</span></label>" +
      "</div></div>"
    ).join("");
    box.querySelectorAll("[data-remove]").forEach(b => b.addEventListener("click", () => {
      state.lines.splice(Number(b.dataset.remove), 1); invalidateSaved(); saveDraft(); renderLines();
    }));
    box.querySelectorAll("[data-inc]").forEach(b => b.addEventListener("click", () => {
      state.lines[Number(b.dataset.inc)].qty += 1; invalidateSaved(); saveDraft(); renderLines();
    }));
    box.querySelectorAll("[data-dec]").forEach(b => b.addEventListener("click", () => {
      const l = state.lines[Number(b.dataset.dec)];
      l.qty = Math.max(1, l.qty - 1); invalidateSaved(); saveDraft(); renderLines();
    }));
    box.querySelectorAll("[data-qty]").forEach(inp => inp.addEventListener("change", () => {
      const l = state.lines[Number(inp.dataset.qty)];
      l.qty = Math.max(1, Math.floor(parsePrice(inp.value) || 1)); invalidateSaved(); saveDraft(); renderLines();
    }));
    box.querySelectorAll("[data-line-price]").forEach(inp => inp.addEventListener("change", () => {
      const l = state.lines[Number(inp.dataset.linePrice)];
      const v = parsePrice(inp.value);
      l.price = v > 0 ? v : 0; invalidateSaved(); saveDraft(); renderLines();
    }));
    box.querySelectorAll("[data-stock]").forEach(inp => inp.addEventListener("input", () => {
      state.lines[Number(inp.dataset.stock)].stockEdit = inp.value.replace(/[^0-9]/g, "");
      saveDraft();
    }));
  }
  renderTotals();
}
function renderTotals() {
  const box = $("#totals");
  if (!box) return;
  const t = totals();
  box.innerHTML =
    '<div class="trow"><span>المجموع</span><b>' + money(t.subtotal) + " ج.م</b></div>" +
    (t.discount > 0 ? '<div class="trow"><span>خصم</span><b>− ' + money(t.discount) + " ج.م</b></div>" : "") +
    '<div class="trow"><span>الشحن</span><b>' + money(t.shipping) + " ج.م</b></div>" +
    '<div class="trow grand"><span>الإجمالي</span><span>' + money(t.total) + " ج.م</span></div>" +
    '<div class="trow"><span>المدفوع / العربون</span><b>' + money(t.paid) + " ج.م</b></div>" +
    (t.remaining > 0
      ? '<div class="trow remain"><span>المتبقي</span><span>' + money(t.remaining) + " ج.م</span></div>"
      : '<div class="trow paid-ok"><span>المتبقي</span><span>0 ج.م' + (t.change > 0 ? " · الباقي للعميل " + money(t.change) + " ج.م" : "") + "</span></div>");
}

/* ---------- الحفظ ---------- */
function invoiceNumber() {
  const now = new Date();
  const stamp = cairoDayKey(now).replace(/-/g, "") + "-" +
    String(now.getHours()).padStart(2, "0") + String(now.getMinutes()).padStart(2, "0") + String(now.getSeconds()).padStart(2, "0");
  return "POS-" + stamp;
}
async function saveInvoice() {
  if (state.busy) return;
  if (state.lastInvoice) { toast("الفاتورة دي اتحفظت خلاص برقم " + state.lastInvoice.orderNumber + " — اضغط «فاتورة جديدة» لبيع جديد.", "err"); return; }
  if (!state.lines.length) { toast("الفاتورة فاضية. ضيف منتج الأول.", "err"); return; }
  if (state.lines.some(l => !(l.price > 0) || !(l.qty >= 1))) {
    toast("اكتب سعر بيع كل منتج في الفاتورة الأول (الخانة الحمرا) وبعدين احفظ.", "err");
    const bad = state.lines.findIndex(l => !(l.price > 0));
    const inp = document.querySelector('[data-line-price="' + bad + '"]');
    if (inp) { inp.scrollIntoView({ block: "center", behavior: "smooth" }); setTimeout(() => inp.focus(), 350); }
    return;
  }
  const t = totals();
  if (state.payMethod === "cod" && t.paid <= 0 &&
      !window.confirm("الدفع عند الاستلام من غير عربون. متأكد؟")) return;
  const short = state.lines.filter(l => {
    const known = l.stockEdit !== "" ? Number(l.stockEdit) : l.stockKnown;
    return known != null && known < l.qty;
  });
  let override = false;
  if (short.length) {
    override = window.confirm("المخزون المسجل أقل من الكمية المباعة في: " +
      short.map(l => l.name).join("، ") + "\n\nنكمل البيع ونصفّر مخزونهم؟");
    if (!override) return;
  }
  const number = invoiceNumber();
  const payLabel = (PAY_METHODS.find(([v]) => v === state.payMethod) || [])[1] || state.payMethod;
  const invoice = {
    orderNumber: number, source: "pos", status: "confirmed",
    inventoryDeducted: true, inventoryRestored: false,
    customerName: state.customer.name.trim(), customerPhone: normalizePhone(state.customer.phone),
    governorate: state.customer.gov, address: state.customer.address.trim(),
    items: state.lines.map(l => ({
      id: l.id, name: l.name, brand: l.brand, barcode: l.barcode, qty: l.qty,
      unitPriceAmount: l.price, price: money(l.price) + " ج.م"
    })),
    subtotal: t.subtotal, discount: t.discount, shipping: t.shipping,
    total: t.total, totalText: money(t.total) + " ج.م",
    paid: t.paid, remaining: t.remaining,
    paymentMethod: state.payMethod, paymentLabel: payLabel,
    dayKey: cairoDayKey(), createdAtMs: Date.now(), createdBy: state.user.email
  };
  state.busy = true;
  $("#saveBtn").disabled = true;
  $("#saveBtn").textContent = "جارٍ الحفظ…";
  try {
    await F.runTransaction(db, async tx => {
      const reads = [];
      for (const l of state.lines) {
        const ref = F.doc(db, "products", l.id);
        const snap = await tx.get(ref);
        reads.push({ l, ref, data: snap.exists() ? snap.data() : null });
      }
      for (const { l, ref, data } of reads) {
        if (!data) continue;
        const edited = l.stockEdit !== "" ? Number(l.stockEdit) : null;
        const current = edited != null ? edited
          : (Number.isInteger(data.stock) && data.stock >= 0 ? data.stock : null);
        if (current == null) continue;
        if (current < l.qty && !override) {
          throw new Error("المخزون اتغير: " + l.name + " المتاح " + current + " والمطلوب " + l.qty + ".");
        }
        tx.update(ref, { stock: Math.max(0, current - l.qty), updatedAt: F.serverTimestamp() });
      }
      const orderRef = F.doc(F.collection(db, "orders"));
      tx.set(orderRef, Object.assign({}, invoice, { createdAt: F.serverTimestamp(), updatedAt: F.serverTimestamp() }));
      invoice.id = orderRef.id;
    });
    state.lastInvoice = invoice;
    for (const l of state.lines) {
      const p = state.products.find(x => String(x.id) === l.id);
      if (p && p.stock != null) p.stock = Math.max(0, Number(p.stock) - l.qty);
    }
    $("#saveHint").textContent = "اتحفظت الفاتورة " + number + ". تقدر تطبعها أو تبعتها واتساب، أو تبدأ فاتورة جديدة.";
    updateSaveBtn();
    toast("اتحفظت الفاتورة " + number, "ok");
    loadToday();
  } catch (error) {
    const raw = String(error && error.message ? error.message : error);
    const friendly = /permission|insufficient/i.test(raw)
      ? "الحساب اللي داخل بيه مش مسموح له يحفظ فواتير. اخرج وادخل بحساب الإدارة."
      : /network|offline|unavailable/i.test(raw) ? "مشكلة في الاتصال — الفاتورة ما اتحفظتش، جرّب تاني." : raw;
    toast("تعذر الحفظ: " + friendly, "err");
    const hint = $("#saveHint"); if (hint) hint.textContent = "تعذر الحفظ: " + friendly;
  } finally {
    state.busy = false;
    updateSaveBtn();
  }
}
function resetInvoice() {
  state.lines = []; state.customer = { name: "", phone: "", gov: "", address: "" };
  state.discount = ""; state.shipping = ""; state.paid = ""; state.lastInvoice = null;
  clearDraft(); renderApp();
}

/* ---------- إيصال وواتساب ---------- */
function currentInvoiceForPrint() {
  if (state.lastInvoice) return state.lastInvoice;
  if (!state.lines.length) return null;
  const t = totals();
  return {
    orderNumber: "(غير محفوظة)", customerName: state.customer.name, customerPhone: state.customer.phone,
    governorate: state.customer.gov, address: state.customer.address,
    items: state.lines.map(l => ({ name: l.name, qty: l.qty, unitPriceAmount: l.price })),
    subtotal: t.subtotal, discount: t.discount, shipping: t.shipping, total: t.total,
    paid: t.paid, remaining: t.remaining,
    paymentLabel: (PAY_METHODS.find(([v]) => v === state.payMethod) || [])[1] || "",
    createdAtMs: Date.now()
  };
}
function receiptHtml(inv) {
  const date = new Date(inv.createdAtMs || Date.now())
    .toLocaleString("ar-EG-u-nu-latn", { timeZone: "Africa/Cairo", dateStyle: "medium", timeStyle: "short" });
  const rows = inv.items.map(it =>
    "<tr><td>" + esc(it.name) + "</td><td>" + it.qty + "</td><td>" + money(it.unitPriceAmount) +
    "</td><td>" + money(round2(it.qty * it.unitPriceAmount)) + "</td></tr>").join("");
  return '<div class="r-shop"><b>الدولي</b><div>للعدد الأصلية والمستوردة — طنطا</div>' +
    "<div>واتساب: " + SHOP_WHATSAPP + "</div></div>" +
    '<div class="r-tot"><span>فاتورة: ' + esc(inv.orderNumber) + "</span><span>" + esc(date) + "</span></div>" +
    (inv.customerName ? '<div class="r-tot"><span>العميل: ' + esc(inv.customerName) + "</span><span>" + esc(inv.customerPhone || "") + "</span></div>" : "") +
    (inv.governorate || inv.address ? '<div class="r-tot"><span>' + esc([inv.governorate, inv.address].filter(Boolean).join(" — ")) + "</span></div>" : "") +
    "<table><thead><tr><th>المنتج</th><th>كمية</th><th>سعر</th><th>إجمالي</th></tr></thead><tbody>" + rows + "</tbody></table>" +
    '<div class="r-tot"><span>المجموع</span><b>' + money(inv.subtotal) + " ج.م</b></div>" +
    (inv.discount > 0 ? '<div class="r-tot"><span>خصم</span><b>− ' + money(inv.discount) + " ج.م</b></div>" : "") +
    '<div class="r-tot"><span>الشحن</span><b>' + money(inv.shipping) + " ج.م</b></div>" +
    '<div class="r-tot r-grand"><span>الإجمالي</span><span>' + money(inv.total) + " ج.م</span></div>" +
    '<div class="r-tot"><span>الدفع: ' + esc(inv.paymentLabel || "") + '</span><b>المدفوع ' + money(inv.paid) + " ج.م</b></div>" +
    '<div class="r-tot"><span>المتبقي</span><b>' + money(inv.remaining) + " ج.م</b></div>" +
    '<div class="r-foot">شكرًا لتعاملكم مع الدولي<br>للاستفسار واتساب: ' + SHOP_WHATSAPP + "</div>";
}
function printReceipt(kind) {
  const inv = currentInvoiceForPrint();
  if (!inv) { toast("مفيش فاتورة للطباعة. ضيف منتج الأول.", "err"); return; }
  if (!state.lastInvoice && !window.confirm("الفاتورة لسه ما اتحفظتش. تطبعها كده؟")) return;
  $("#receipt").innerHTML = receiptHtml(inv);
  document.documentElement.className = kind === "58" ? "print-58" : "print-a4";
  let style = $("#pageStyle");
  if (!style) { style = document.createElement("style"); style.id = "pageStyle"; document.head.appendChild(style); }
  style.textContent = kind === "58" ? "@page{size:58mm auto;margin:2mm}" : "@page{size:A4;margin:12mm}";
  window.print();
}
function invoiceText(inv) {
  const lines = inv.items.map(it => "• " + it.name + " × " + it.qty + " = " + money(round2(it.qty * it.unitPriceAmount)) + " ج.م");
  return ["فاتورة الدولي " + inv.orderNumber, ...lines,
    inv.discount > 0 ? "خصم: " + money(inv.discount) + " ج.م" : "",
    inv.shipping > 0 ? "الشحن: " + money(inv.shipping) + " ج.م" : "",
    "الإجمالي: " + money(inv.total) + " ج.م",
    "الدفع: " + (inv.paymentLabel || "") + " · المدفوع: " + money(inv.paid) + " ج.م",
    "المتبقي: " + money(inv.remaining) + " ج.م",
    "الدولي للعدد الأصلية والمستوردة — واتساب " + SHOP_WHATSAPP].filter(Boolean).join("\n");
}
function sendWhatsApp() {
  const inv = currentInvoiceForPrint();
  if (!inv) { toast("مفيش فاتورة. ضيف منتج الأول.", "err"); return; }
  const phone = whatsappIntl(inv.customerPhone || state.customer.phone);
  if (!phone) { toast("اكتب رقم موبايل العميل صح الأول (01xxxxxxxxx).", "err"); return; }
  if (!state.lastInvoice && !window.confirm("الفاتورة لسه ما اتحفظتش. تبعتها كده؟")) return;
  window.open("https://wa.me/" + phone + "?text=" + encodeURIComponent(invoiceText(inv)), "_blank");
}

/* ---------- مبيعات اليوم ---------- */
async function loadToday() {
  try {
    const snap = await F.getDocs(F.query(F.collection(db, "orders"), F.orderBy("createdAt", "desc"), F.limit(200)));
    const today = cairoDayKey();
    state.sales = snap.docs.map(d => Object.assign({ id: d.id }, d.data()))
      .filter(o => o.source === "pos" && (o.dayKey === today ||
        (o.createdAtMs && cairoDayKey(new Date(o.createdAtMs)) === today)));
    state.salesReady = true;
  } catch (error) {
    state.salesReady = false;
    const raw = error && error.message ? error.message : String(error);
    state.salesError = /permission|insufficient/i.test(raw) ? "الحساب ده مش مسموح له يشوف المبيعات" : raw;
  }
  renderToday();
}
function renderToday() {
  const box = $("#todayBox");
  if (!box) return;
  if (!state.salesReady) {
    box.innerHTML = '<div class="empty">' + (state.salesError ? "تعذر تحميل مبيعات اليوم: " + esc(state.salesError) : "جارٍ التحميل…") + "</div>";
    return;
  }
  const total = round2(state.sales.reduce((s, o) => s + (Number(o.total) || 0), 0));
  const paid = round2(state.sales.reduce((s, o) => s + (Number(o.paid) || 0), 0));
  const remaining = round2(state.sales.reduce((s, o) => s + (Number(o.remaining) || 0), 0));
  box.innerHTML =
    '<div class="today-stats"><div><b>' + state.sales.length + "</b><span>فاتورة النهاردة</span></div>" +
    "<div><b>" + money(total) + "</b><span>إجمالي المبيعات (ج.م)</span></div>" +
    "<div><b>" + money(remaining) + "</b><span>متبقي على العملاء (ج.م)</span></div></div>" +
    '<p class="hint">المدفوع فعليًا النهاردة: ' + money(paid) + " ج.م. كل فاتورة ليها زرار طباعة وزرار واتساب.</p>" +
    (state.sales.length ? state.sales.map((o, i) =>
      '<div class="sale-row"><span>' + esc(o.orderNumber) +
      "<small>" + esc(o.customerName || "عميل المحل") + " · " + esc(o.paymentLabel || "") + " · " +
      new Date(o.createdAtMs || Date.now()).toLocaleTimeString("ar-EG-u-nu-latn", { timeZone: "Africa/Cairo", hour: "2-digit", minute: "2-digit" }) +
      '</small></span><b>' + money(o.total) + ' ج.م</b>' +
      '<span class="sale-actions"><button type="button" data-sale-print="' + i + '">طباعة</button>' +
      '<button type="button" data-sale-wa="' + i + '">واتساب</button></span></div>').join("")
      : '<div class="empty">لسه مفيش مبيعات محفوظة النهاردة.</div>');
  box.querySelectorAll("[data-sale-print]").forEach(b => b.addEventListener("click", () => {
    state.lastInvoice = state.sales[Number(b.dataset.salePrint)]; updateSaveBtn(); printReceipt("58");
  }));
  box.querySelectorAll("[data-sale-wa]").forEach(b => b.addEventListener("click", () => {
    state.lastInvoice = state.sales[Number(b.dataset.saleWa)]; updateSaveBtn(); sendWhatsApp();
  }));
}

/* ---------- مسح الباركود ---------- */
let scanStream = null, scanStop = null;
function stopScan() {
  if (scanStop) { try { scanStop(); } catch (_) {} scanStop = null; }
  if (scanStream) { scanStream.getTracks().forEach(t => t.stop()); scanStream = null; }
  $("#scanOverlay").hidden = true;
}
function onScanned(code) {
  stopScan();
  addByCode(code);
}
async function loadZXing() {
  if (window.ZXing) return;
  await new Promise((resolve, reject) => {
    const el = document.createElement("script");
    el.src = "https://cdn.jsdelivr.net/npm/@zxing/library@0.21.3/umd/index.min.js";
    el.onload = resolve; el.onerror = reject;
    document.head.appendChild(el);
  });
}
async function decodePhoto(file) {
  const msg = $("#scanMsg");
  msg.textContent = "جارٍ قراءة الصورة…";
  try {
    if ("BarcodeDetector" in window && window.createImageBitmap) {
      const bitmap = await createImageBitmap(file);
      const detector = new window.BarcodeDetector();
      let codes = await detector.detect(bitmap);
      if (!codes.length) {
        /* ملصق غامق (أبيض على أسود): جرّب الصورة معكوسة */
        const canvas = document.createElement("canvas");
        canvas.width = bitmap.width; canvas.height = bitmap.height;
        const ctx = canvas.getContext("2d");
        ctx.filter = "invert(1)"; ctx.drawImage(bitmap, 0, 0);
        codes = await detector.detect(canvas);
      }
      if (codes.length && codes[0].rawValue) { onScanned(codes[0].rawValue); return; }
    }
    await loadZXing();
    const reader = new window.ZXing.BrowserMultiFormatReader();
    const url = URL.createObjectURL(file);
    try {
      const result = await reader.decodeFromImageUrl(url);
      if (result) { onScanned(result.getText()); return; }
    } finally { URL.revokeObjectURL(url); }
    msg.textContent = "ما قدرتش أقرأ الكود من الصورة. قرّب الكاميرا وخلي الكود واضح، أو اكتب الكود يدويًا واضغط «بالكود».";
  } catch (_) {
    msg.textContent = "ما قدرتش أقرأ الكود من الصورة. قرّب الكاميرا وخلي الكود واضح، أو اكتب الكود يدويًا واضغط «بالكود».";
  }
}
function scanFromPhoto() {
  const input = document.createElement("input");
  input.type = "file"; input.accept = "image/*"; input.setAttribute("capture", "environment");
  input.addEventListener("change", () => { if (input.files && input.files[0]) decodePhoto(input.files[0]); });
  input.click();
}
async function startScan() {
  const overlay = $("#scanOverlay"), video = $("#scanVideo"), msg = $("#scanMsg");
  overlay.hidden = false;
  const photoBtn = $("#scanPhotoBtn");
  if (photoBtn) photoBtn.hidden = false;
  if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
    msg.textContent = "الكاميرا المباشرة مش متاحة هنا — اضغط «امسح من صورة» وصوّر الباركود أو الـQR.";
    return;
  }
  msg.textContent = "جارٍ فتح الكاميرا…";
  try {
    if ("BarcodeDetector" in window) {
      let formats = ["ean_13", "ean_8", "code_128", "code_39", "upc_a", "upc_e", "qr_code"];
      try {
        const supported = await window.BarcodeDetector.getSupportedFormats();
        formats = formats.filter(f => supported.includes(f));
      } catch (_) {}
      let detector;
      try { detector = new window.BarcodeDetector(formats.length ? { formats } : undefined); }
      catch (_) { detector = new window.BarcodeDetector(); }
      scanStream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" } });
      video.srcObject = scanStream;
      await video.play();
      msg.textContent = "وجّه الكاميرا للباركود أو الـQR…";
      let alive = true;
      scanStop = () => { alive = false; };
      const tick = async () => {
        if (!alive) return;
        try {
          const codes = await detector.detect(video);
          if (codes && codes.length && codes[0].rawValue) { onScanned(codes[0].rawValue); return; }
        } catch (_) {}
        setTimeout(tick, 250);
      };
      tick();
      return;
    }
    msg.textContent = "جارٍ تجهيز المسح…";
    await loadZXing();
    const reader = new window.ZXing.BrowserMultiFormatReader();
    scanStop = () => reader.reset();
    msg.textContent = "وجّه الكاميرا للباركود أو الـQR…";
    await reader.decodeFromVideoDevice(null, video, (result) => {
      if (result) onScanned(result.getText());
    });
  } catch (error) {
    if (scanStream) { scanStream.getTracks().forEach(t => t.stop()); scanStream = null; }
    msg.textContent = "تعذر فتح الكاميرا. اضغط «امسح من صورة» وصوّر الكود، أو اكتبه يدويًا واضغط «بالكود».";
  }
}

/* ---------- الإقلاع ---------- */
async function loadProducts() {
  state.productsState = "loading"; state.productsError = "";
  try {
    const fetchProducts = async () => {
      const urls = ["/products.json", "https://aldawly-website.pages.dev/products.json", "https://aldawly.dpdns.org/products.json"];
      let lastErr = null;
      for (const url of urls) {
        try { const r = await fetch(url, { cache: "no-store" }); if (r.ok) return r; lastErr = new Error("الخادم رد " + r.status); }
        catch (e) { lastErr = e; }
      }
      throw lastErr || new Error("تعذر تحميل المنتجات");
    };
    const [indexRes, productsRes] = await Promise.all([
      fetch("/assets/products/index.json", { cache: "force-cache" }).catch(() => null),
      fetchProducts()
    ]);
    if (indexRes && indexRes.ok) {
      const payload = await indexRes.json().catch(() => null);
      const list = Array.isArray(payload) ? payload : (payload && Array.isArray(payload.images) ? payload.images : []);
      state.staticIds = new Set(list.map(String));
    }
    if (!productsRes.ok) throw new Error("الخادم رد " + productsRes.status);
    const list = await productsRes.json();
    state.products = (Array.isArray(list) ? list : []).filter(p => p && String(p.name || "").trim());
    if (!state.products.length) throw new Error("قائمة المنتجات فاضية");
    state.productsState = "ready"; state.ready = true;
    const st = $("#productsStatus");
    if (st) st.textContent = "المنتجات جاهزة (" + state.products.length + " منتج). ابحث بالاسم أو الكود ودوس إضافة.";
  } catch (error) {
    state.productsState = "error";
    state.productsError = error && error.message ? error.message : String(error);
    const st = $("#productsStatus");
    if (st) st.textContent = "المنتجات ما اتحمّلتش: " + state.productsError + " — دوس «حمّل المنتجات تاني» تحت.";
    toast("تعذر تحميل المنتجات: " + state.productsError, "err");
  }
}
async function boot() {
  loadDraft();
  $("#scanClose").addEventListener("click", stopScan);
  const photoBtn = $("#scanPhotoBtn");
  if (photoBtn) photoBtn.addEventListener("click", scanFromPhoto);
  const config = window.DAWLY_FIREBASE_CONFIG;
  if (!config || !config.apiKey) {
    $("#posView").innerHTML = '<section class="pos-card"><div class="empty">إعدادات Firebase مش موجودة على الصفحة.</div></section>';
    return;
  }
  const base = "https://www.gstatic.com/firebasejs/13.2.0/";
  let appMod, authMod, fsMod;
  try {
    [appMod, authMod, fsMod] = await Promise.all([
      import(base + "firebase-app.js"), import(base + "firebase-auth.js"), import(base + "firebase-firestore.js")
    ]);
  } catch (_) {
    $("#posView").innerHTML = '<section class="pos-card"><div class="empty">خدمة الدخول ما اتحمّلتش. راجع النت واضغط إعادة التحميل.<br><br>' +
      '<button class="btn primary" type="button" onclick="location.reload()">إعادة التحميل</button></div></section>';
    return;
  }
  F = Object.assign({}, authMod, fsMod);
  const app = appMod.getApps().find(e => e.name === PANEL_APP_NAME) || appMod.initializeApp(config, PANEL_APP_NAME);
  auth = authMod.getAuth(app);
  try { db = fsMod.initializeFirestore(app, { experimentalForceLongPolling: true }); }
  catch (_) { db = fsMod.getFirestore(app); }
  try { await authMod.setPersistence(auth, authMod.browserLocalPersistence); } catch (_) {}
  try { await auth.authStateReady(); } catch (_) {}
  $("#signOutBtn").addEventListener("click", async () => { await authMod.signOut(auth); location.href = "/admin.html"; });
  let loginTimer = null;
  authMod.onAuthStateChanged(auth, user => {
    clearTimeout(loginTimer);
    if (!user) {
      state.user = null;
      loginTimer = setTimeout(() => { if (!state.user) renderLogin(""); }, 2500);
      return;
    }
    const email = String(user.email || "").toLowerCase();
    if (email && !ADMIN_EMAILS.has(email)) {
      authMod.signOut(auth);
      renderLogin("الحساب ده مش من حسابات الإدارة.");
      return;
    }
    state.user = user;
    renderApp();
    loadProducts().then(() => {
      const q = $("#searchInput");
      renderResults(q ? q.value : "");
    });
    loadToday();
  });
}
if (typeof document !== "undefined") boot();
