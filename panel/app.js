/* لوحة الإدارة الجديدة — الدولي
   Read-only until the owner signs in. Products come from the same /products.json
   the shop serves, so this page shows exactly what the store shows. */

const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));

const state = {
  products: [],
  staticIds: new Set(),
  q: "",
  cat: "all",
  ready: false,
  error: null
};

/* ---------- helpers ---------- */

const AR_MAP = { "أ": "ا", "إ": "ا", "آ": "ا", "ٱ": "ا", "ة": "ه", "ى": "ي", "ئ": "ي", "ؤ": "و" };
function norm(value) {
  return String(value == null ? "" : value)
    .replace(/[\u064B-\u0652\u0670\u0640]/g, "")
    .replace(/[أإآٱةىئؤ]/g, ch => AR_MAP[ch] || ch)
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();
}

function digits(value) {
  const raw = String(value == null ? "" : value).replace(/[^\d.]/g, "");
  if (!raw) return null;
  const num = Number(raw);
  return Number.isFinite(num) && num > 0 ? num : null;
}

function money(num) {
  return num.toLocaleString("en-US", { maximumFractionDigits: 0 });
}

function priceOf(product) {
  const base = digits(product.price);
  const percent = Math.max(0, Math.min(90, Number(product.discountPercent) || 0));
  if (base == null) return { kind: "inquiry", label: "السعر عند الاستفسار" };
  if (percent > 0) {
    const after = Math.round(base * (1 - percent / 100));
    return { kind: "sale", base, after, percent };
  }
  return { kind: "fixed", base };
}

function esc(value) {
  return String(value == null ? "" : value)
    .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;").replace(/'/g, "&#39;");
}

const PLACEHOLDER =
  "data:image/svg+xml;charset=utf-8," +
  encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="128" height="128"><rect width="128" height="128" fill="#f1efeb"/><path d="M42 84l18-22 14 16 10-12 16 18z" fill="#dcd8d1"/><circle cx="48" cy="46" r="8" fill="#dcd8d1"/></svg>');

function imageFor(product) {
  const direct = String(product.image || "").trim();
  if (/^(https?:)?\/\//.test(direct) || direct.startsWith("/")) return direct;
  const ids = [];
  if (Array.isArray(product.imageIds)) ids.push(...product.imageIds);
  if (product.imageId) ids.push(product.imageId);
  for (const id of ids) {
    const key = String(id || "").trim();
    if (!key) continue;
    if (state.staticIds.has(key)) return "/assets/products/" + encodeURIComponent(key) + ".webp";
    return "/fb-product-image?id=" + encodeURIComponent(key);
  }
  return PLACEHOLDER;
}

function brandLabel(product) {
  const brand = String(product.brand || "").trim();
  return brand || "";
}

/* ---------- data ---------- */

async function loadStaticIndex() {
  try {
    const response = await fetch("/assets/products/index.json", { cache: "force-cache" });
    if (!response.ok) return;
    const payload = await response.json();
    const list = Array.isArray(payload) ? payload : (payload && Array.isArray(payload.images) ? payload.images : []);
    state.staticIds = new Set(list.map(String));
  } catch (_) { /* images fall back to the worker proxy */ }
}

async function loadProducts() {
  setSync("busy");
  try {
    const response = await fetch("/products.json", { cache: "no-store", headers: { accept: "application/json" } });
    if (!response.ok) throw new Error("HTTP " + response.status);
    const list = await response.json();
    if (!Array.isArray(list)) throw new Error("bad payload");
    state.products = list.filter(item => item && String(item.name || "").trim());
    state.error = null;
    setSync("ok");
  } catch (error) {
    state.error = error && error.message ? error.message : "تعذر التحميل";
    setSync("err");
  } finally {
    state.ready = true;
    render();
  }
}

function setSync(kind) {
  const dot = $("#syncDot");
  if (!dot) return;
  dot.className = "syncedot" + (kind ? " " + kind : "");
  dot.title = kind === "ok" ? "البيانات محدّثة" : kind === "busy" ? "جارٍ التحميل" : kind === "err" ? "تعذر التحميل" : "";
}

/* ---------- products screen ---------- */

function categories() {
  const counts = new Map();
  for (const product of state.products) {
    const cat = String(product.cat || "").trim() || "بدون قسم";
    counts.set(cat, (counts.get(cat) || 0) + 1);
  }
  return Array.from(counts.entries())
    .sort((a, b) => b[1] - a[1])
    .map(([name, count]) => ({ name, count }));
}

function filtered() {
  const q = norm(state.q);
  return state.products.filter(product => {
    if (state.cat !== "all") {
      const cat = String(product.cat || "").trim() || "بدون قسم";
      if (cat !== state.cat) return false;
    }
    if (!q) return true;
    const hay = norm([
      product.name, product.brand, product.cat, product.catGroup,
      product.barcode, product.id, product._docId
    ].filter(Boolean).join(" "));
    return q.split(" ").every(part => hay.includes(part));
  });
}

function productCard(product) {
  const price = priceOf(product);
  const brand = brandLabel(product);
  const cat = String(product.cat || "").trim();
  const stock = product.stock == null ? null : Number(product.stock);
  const flags = [];
  if (product.hiddenFromStore) flags.push('<span class="pflag gone">مخفي</span>');
  if (stock != null && stock <= 0) flags.push('<span class="pflag stock0">نفد</span>');

  let priceHtml = "";
  if (price.kind === "inquiry") {
    priceHtml = '<span class="pprice inq">السعر عند الاستفسار</span>';
  } else if (price.kind === "sale") {
    priceHtml = '<span class="pprice">' + money(price.after) + '<small>ج.م</small></span>' +
      '<span class="pold">' + money(price.base) + '</span>' +
      '<span class="poff">-' + price.percent + '%</span>';
  } else {
    priceHtml = '<span class="pprice">' + money(price.base) + '<small>ج.م</small></span>';
  }

  const tags = [];
  if (brand) tags.push('<span class="tag brand">' + esc(brand) + "</span>");
  if (cat) tags.push('<span class="tag">' + esc(cat) + "</span>");

  return '<button class="pcard' + (product.hiddenFromStore ? " is-hidden" : "") + '" type="button" data-id="' + esc(product._docId || product.id) + '">' +
    '<img class="pthumb" src="' + esc(imageFor(product)) + '" alt="" loading="lazy" decoding="async" onerror="this.onerror=null;this.src=\'' + PLACEHOLDER + '\'">' +
    '<div class="pbody">' +
      '<div class="pname">' + esc(String(product.name || "").replace(/\s+/g, " ")) + "</div>" +
      '<div class="prow">' + priceHtml + flags.join("") + "</div>" +
      (tags.length ? '<div class="ptags">' + tags.join("") + "</div>" : "") +
    "</div>" +
    '<span class="pchev" aria-hidden="true">›</span>' +
  "</button>";
}

function skeleton(count = 8) {
  return Array.from({ length: count }, () =>
    '<div class="sk"><i class="th"></i><div><i class="l1"></i><i class="l2"></i><i class="l3"></i></div></div>'
  ).join("");
}

function productsScreen() {
  const cats = categories();
  const rows = filtered();
  const total = state.products.length;

  const chips = ['<button class="chip' + (state.cat === "all" ? " is-on" : "") + '" type="button" data-cat="all">الكل <b>' + total + "</b></button>"]
    .concat(cats.map(cat =>
      '<button class="chip' + (state.cat === cat.name ? " is-on" : "") + '" type="button" data-cat="' + esc(cat.name) + '">' +
      esc(cat.name) + " <b>" + cat.count + "</b></button>"
    )).join("");

  let body;
  if (!state.ready) body = skeleton();
  else if (state.error) {
    body = '<div class="err">تعذر تحميل المنتجات (' + esc(state.error) + ').<br><button type="button" id="retryBtn">حاول تاني</button></div>';
  } else if (!rows.length) {
    body = '<div class="empty"><b>مفيش نتائج</b>جرّب كلمة تانية أو اختار قسم مختلف.</div>';
  } else {
    body = rows.map(productCard).join("");
  }

  const meta = state.ready && !state.error
    ? "<span><strong>" + rows.length + "</strong>" + (rows.length === total ? " منتج" : " من " + total) + "</span>"
    : "<span>جارٍ التحميل…</span>";

  return '<section class="wrap">' +
    '<div class="search' + (state.q ? " has-value" : "") + '">' +
      '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="7" fill="none" stroke="currentColor" stroke-width="2"/><path d="m16.5 16.5 4 4" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>' +
      '<input id="q" type="search" inputmode="search" autocomplete="off" placeholder="ابحث باسم المنتج أو الماركة أو الكود" value="' + esc(state.q) + '">' +
      '<button class="clear" id="clearQ" type="button" aria-label="مسح البحث">✕</button>' +
    "</div>" +
    '<div class="chips" id="chips">' + chips + "</div>" +
    '<div class="listmeta">' + meta + '<span>اضغط على المنتج لتعديله</span></div>' +
    '<div class="plist" id="plist">' + body + "</div>" +
  "</section>";
}

/* ---------- screens not built yet ---------- */

const SOON = {
  discounts: ["الخصومات", "خصم على كل المنتجات أو قسم واحد، بمعاينة قبل التنفيذ."],
  orders: ["الطلبات", "الطلبات الجديدة وحالاتها، وطلب تقييم من العميل."],
  reviews: ["التقييمات", "تقييمات العملاء اللي مستنية موافقتك قبل ما تظهر."],
  numbers: ["الأرقام", "الزيارات، الصفحات الأكثر مشاهدة، ومصادر الزيارات."]
};

function soonScreen(tab) {
  const [title, text] = SOON[tab] || ["", ""];
  return '<section class="wrap"><div class="soon"><b>' + title + "</b>" + text + "<br>قيد التجهيز.</div></section>";
}

/* ---------- render ---------- */

let activeTab = "products";

function render() {
  const view = $("#view");
  if (!view) return;
  view.innerHTML = activeTab === "products" ? productsScreen() : soonScreen(activeTab);
  if (activeTab === "products") {
    const input = $("#q");
    if (input) {
      input.addEventListener("input", event => {
        state.q = event.target.value;
        const list = $("#plist");
        const rows = filtered();
        if (list) list.innerHTML = rows.length ? rows.map(productCard).join("") : '<div class="empty"><b>مفيش نتائج</b>جرّب كلمة تانية أو اختار قسم مختلف.</div>';
        const meta = $(".listmeta span");
        if (meta) meta.innerHTML = "<strong>" + rows.length + "</strong>" + (rows.length === state.products.length ? " منتج" : " من " + state.products.length);
        const box = input.closest(".search");
        if (box) box.classList.toggle("has-value", !!state.q);
      });
      const clear = $("#clearQ");
      if (clear) clear.addEventListener("click", () => {
        state.q = "";
        input.value = "";
        render();
        $("#q")?.focus();
      });
      const retry = $("#retryBtn");
      if (retry) retry.addEventListener("click", loadProducts);
    }
    const chips = $("#chips");
    if (chips) chips.addEventListener("click", event => {
      const chip = event.target.closest("[data-cat]");
      if (!chip) return;
      state.cat = chip.dataset.cat;
      render();
    });
  }
}

function switchTab(tab) {
  activeTab = tab;
  $$(".tab").forEach(button => button.classList.toggle("is-on", button.dataset.tab === tab));
  render();
  window.scrollTo({ top: 0, behavior: "smooth" });
}

$("#tabbar")?.addEventListener("click", event => {
  const tab = event.target.closest("[data-tab]");
  if (tab) switchTab(tab.dataset.tab);
});

$("#refreshBtn")?.addEventListener("click", async event => {
  const button = event.currentTarget;
  button.classList.add("spin");
  await loadProducts();
  setTimeout(() => button.classList.remove("spin"), 400);
});

/* ---------- boot ---------- */

render();
Promise.all([loadStaticIndex(), loadProducts()]).then(() => render());
