/* prices: one shared rule, see price-format.js - whole pounds, no fractions */
var DP = window.DawlyPrice || { money: function (n, l) { return new Intl.NumberFormat(l || "en-US", { maximumFractionDigits: 0 }).format(Math.round(Number(n) || 0)); }, after: function (b, p) { var q = Math.max(0, Math.min(90, Number(p) || 0)); return q ? Math.round(Number(b) * (1 - q / 100)) : Number(b); } };

/* أسعار السوق متوقّفة دلوقتي (١٦ ديسمبر): الأرقام اللي كانت بتظهر مصدرها ١٣ متجر أوروبي
   باليورو، ولما المتجر مالوش نفس الموديل بيرجّع «منتجات قد تهمك» — يعني سعر قطعة تانية
   خالص بتتقرا كسعر سوق. الكود والبيانات لسه موجودين تحت زي ما هم؛ رجّع الزرار بـ true
   لما يبقى فيه مصدر مصري حقيقي بنقدر نثق في رقمه. */
const MARKET_PRICES_ENABLED = false;

/* بحث جوجل بدل «أسعار السوق»: اللوحة بتفتح بحث جوجل باسم المنتج (وكود الموديل لو الاسم فيه
   واحد) في تاب جديد، وهو يشوف السوق بنفسه. مفيش سحب صفحات، ومفيش رقم بيتخزن أو بيتعرض. */
function googleSearchUrl(product) {
  /* الاسم زي ما هو: كود الموديل بيتكتب جوّه الاسم أصلاً (WÜRTH C60، U90-S 82)،
     وأي كلمة زيادة بتبوّظ البحث على جوجل. */
  const query = String(panelProductName(product && product.name) || (product && product.name) || "").replace(/\s+/g, " ").trim();
  return "https://www.google.com/search?q=" + encodeURIComponent(query);
}
function googleSearchLink(product, cls) {
  return '<a class="' + (cls || "pquick-price") + '" href="' + esc(googleSearchUrl(product)) + '" target="_blank" rel="noopener noreferrer">ابحث في جوجل</a>';
}

/* حوّل سعر من اليورو أو الدولار للجنيه بسعر الصرف الرسمي، بيتجاب لحظة الاستخدام
   (open.er-api.com، نفس المصدر اللي شاشة أسعار السوق القديمة كانت بتاخد منه).
   مفيش رقم بيتخزن ولا بيتحسب من بيانات المنتج: هو بيكتب المبلغ اللي لقاه، إحنا بنحوله. */
const FX_API_URL = "https://open.er-api.com/v6/latest/EUR";
const FX_CURRENCY_NAMES = { EUR: "يورو", USD: "دولار" };
function fxDateLabel(raw) {
  const parsed = new Date(String(raw || ""));
  if (isNaN(parsed.getTime())) return "";
  try {
    return new Intl.DateTimeFormat("ar-EG-u-nu-latn", { day: "numeric", month: "long", year: "numeric" }).format(parsed);
  } catch (_) { return parsed.toISOString().slice(0, 10); }
}
async function loadFxRates() {
  const response = await fetchWithTimeout(FX_API_URL, { cache: "no-store", headers: { accept: "application/json" } }, 12000);
  if (!response.ok) throw new Error("HTTP " + response.status);
  const data = await response.json();
  const egpPerEur = Number(data && data.rates && data.rates.EGP);
  const usdPerEur = Number(data && data.rates && data.rates.USD);
  if (!(egpPerEur > 0) || !(usdPerEur > 0)) throw new Error("no rate");
  return {
    EUR: egpPerEur,
    USD: egpPerEur / usdPerEur,
    dateLabel: fxDateLabel(data && data.time_last_update_utc)
  };
}
function fxSheetHtml() {
  return '<div class="psheet-backdrop" id="fxSheet">' +
    '<div class="psheet" role="dialog" aria-modal="true" aria-labelledby="fxSheetTitle">' +
      '<div class="psheet-head"><b id="fxSheetTitle">حوّل السعر للجنيه</b><button class="psheet-x" type="button" data-fx-close aria-label="إغلاق">✕</button></div>' +
      '<p class="hint">اكتب المبلغ اللي لقيته في بحث جوجل، واختار عملته، والرقم بالجنيه بيظهر على طول. مفيش حاجة بتتحفظ.</p>' +
      '<label class="flabel" for="fxAmount">المبلغ</label>' +
      '<input class="finput" id="fxAmount" type="number" inputmode="decimal" min="0" step="0.01" placeholder="مثال: 89.90" dir="ltr">' +
      '<label class="flabel" for="fxCur">العملة</label>' +
      '<select class="finput" id="fxCur"><option value="EUR">يورو (EUR)</option><option value="USD">دولار (USD)</option></select>' +
      '<div class="fx-result" id="fxResult"><p class="status">بجيب سعر الصرف…</p></div>' +
    '</div></div>';
}
let fxRatesCache = null;
function fxRender() {
  const box = document.getElementById("fxResult");
  if (!box) return;
  if (!fxRatesCache) { box.innerHTML = '<p class="status">بجيب سعر الصرف…</p>'; return; }
  const amount = Number(String((document.getElementById("fxAmount") || {}).value || "").replace(",", "."));
  const currency = String((document.getElementById("fxCur") || {}).value || "EUR");
  const rate = Number(fxRatesCache[currency] || 0);
  /* سعر الصرف بخانتين عشريتين: تقريبه لجنيه كامل بيفرق في الحسبة. */
  let rateText = "";
  try { rateText = new Intl.NumberFormat("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(rate); }
  catch (_) { rateText = String(rate); }
  const rateLine = "سعر الصرف: 1 " + (FX_CURRENCY_NAMES[currency] || currency) + " = " + rateText + " ج.م" +
    (fxRatesCache.dateLabel ? " · تحديث " + fxRatesCache.dateLabel : "");
  if (!(amount > 0)) {
    box.innerHTML = '<p class="hint">' + esc(rateLine) + "</p>";
    return;
  }
  box.innerHTML = '<div class="fx-egp">' + esc(money(Math.round(amount * rate))) + ' ج.م</div>' +
    '<p class="hint">' + esc(rateLine) + "</p>";
}
async function openFxSheet() {
  if (document.getElementById("fxSheet")) return;
  document.body.insertAdjacentHTML("beforeend", fxSheetHtml());
  const sheet = document.getElementById("fxSheet");
  const close = () => { if (sheet && sheet.parentNode) sheet.parentNode.removeChild(sheet); };
  if (sheet) sheet.addEventListener("click", event => { if (event.target === sheet || event.target.closest("[data-fx-close]")) close(); });
  document.getElementById("fxAmount").addEventListener("input", fxRender);
  document.getElementById("fxCur").addEventListener("change", fxRender);
  try {
    fxRatesCache = await loadFxRates();
  } catch (error) {
    fxRatesCache = null;
    const box = document.getElementById("fxResult");
    if (box) box.innerHTML = '<div class="err">السعر مش متاح دلوقتي. جرّب تاني بعد شوية.</div>';
    return;
  }
  fxRender();
}

/* لوحة الإدارة — الدولي
   A second, mobile-first admin page beside /admin. It reads the catalogue from the same
   products.json the shop serves and writes through the same Firestore documents and the
   same worker endpoints as /admin, so nothing here needs the old panel to change.

   Firebase is imported lazily: on a slow phone the three SDK modules from gstatic take a
   while, and the page must paint something before they arrive. */

let initializeApp, getApps, getAuth, onAuthStateChanged, signInWithEmailAndPassword, signOut,
    setPersistence, browserLocalPersistence, getFirestore, initializeFirestore,
    doc, getDoc, getDocs, setDoc, updateDoc, deleteDoc, collection, query, orderBy,
    limit, writeBatch, runTransaction, serverTimestamp, increment;

const FIREBASE_VERSION = "13.2.0";
async function loadFirebase() {
  const base = "https://www.gstatic.com/firebasejs/" + FIREBASE_VERSION + "/";
  const [appMod, authMod, fsMod] = await Promise.all([
    import(base + "firebase-app.js"),
    import(base + "firebase-auth.js"),
    import(base + "firebase-firestore.js")
  ]);
  ({ initializeApp, getApps } = appMod);
  ({ getAuth, onAuthStateChanged, signInWithEmailAndPassword, signOut, setPersistence, browserLocalPersistence } = authMod);
  ({ getFirestore, initializeFirestore, doc, getDoc, getDocs, setDoc, updateDoc, deleteDoc,
     collection, query, orderBy, limit, writeBatch, runTransaction, serverTimestamp, increment } = fsMod);
}

const AUTH_HINT_KEY = "aldawly_panel_auth_v1";
const PANEL_APP_NAME = "aldawly-panel";
const ADMIN_LOGIN_EMAIL = "elgoharemahmoud@gmail.com";
const ADMIN_EMAILS = new Set(["elgoharemahmoud@gmail.com", "ahmedelgohare90@gmail.com"]);

const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));

const state = {
  user: null,
  authReady: false,
  tab: "home",
  /* الرسمة بتفتح على 7 أيام: ده اللي بيتقرا في ثانية على الفون. */
  visitsRange: 7,
  /* #products/<id> مقروء من العنوان قبل أي كتابة في الهاش: اللينك بيفضل محفوظ لحد ما الكتالوج
     يتحمّل، حتى لو الـauth رد مرتين أو syncPanelURL كتب العنوان من تاني. */
  pendingProductId: "",
  sort: "name",
  askKey: null,
  codeDrafts: {},
  products: [],
  staticIds: new Set(),
  /* «حفظ المنتجات»: النسخ المحفوظة من الكتالوج، ولوحة عرضها مفتوحة ولا لأ. */
  backupsView: false,
  backups: [],
  backupsReady: false,
  backupsLoading: false,
  backupsBusy: "",
  backupsError: "",
  q: "",
  gap: "all",
  cat: "all",
  brand: "all",
  ready: false,
  error: null,
  orders: [],
  codes: [],
  codesReady: false,
  autoDiscounts: null,
  autoDiscountsReady: false,
  adDraft: null,
  ordersReady: false,
  ordersError: null,
  customers: [],
  customersReady: false,
  customersError: null,
  customerQ: "",
  ordersMirrorError: false,
  pollBusy: false,
  reviews: [],
  reviewsReady: false,
  reviewsError: null,
  numbers: null,
  numbersReady: false,
  numbersError: null,
  smart: null,
  smartError: null,
  live: null,
  storeState: null,
  storeStateReady: false,
  storeStateError: null,
  storeConfirm: false,
  storeBusy: false,
  cartEvents: [],
  cartToday: null,
  cartTotal: 0,
  askKey: null,
  cartNext: null,
  cartReady: false,
  cartError: null,
  cartLoadingMore: false,
  pdQuery: "",
  geo: null,
  geoDays: "7",
  geoOpen: null,
  geoLoading: false,
  geoError: null,
  editor: null,
  busy: false
};

let app, auth, db;
let cartInFlight = false;
let ordersPollTimer = null;

/* ---------------- helpers ---------------- */

const AR_MAP = { "أ": "ا", "إ": "ا", "آ": "ا", "ٱ": "ا", "ة": "ه", "ى": "ي", "ئ": "ي", "ؤ": "و" };
function norm(value) {
  return String(value == null ? "" : value)
    .replace(/[\u064B-\u0652\u0670\u0640]/g, "")
    .replace(/[أإآٱةىئؤ]/g, ch => AR_MAP[ch] || ch)
    .toLowerCase().replace(/\s+/g, " ").trim();
}
/* Names reach the panel typed by hand, so "بوكليز 150" and "بوكليز. ١٥٠" have to look the
   same before they can be compared: the Arabic letters are unified, the Arabic-Indic digits
   become Latin, the punctuation and the extra spaces go. */
const AR_DIGITS = "٠١٢٣٤٥٦٧٨٩";
function dupKey(value) {
  return norm(String(value == null ? "" : value)
    .replace(/[٠-٩]/g, digit => String(AR_DIGITS.indexOf(digit)))
    .replace(/[۰-۹]/g, digit => String("۰۱۲۳۴۵۶۷۸۹".indexOf(digit))))
    .replace(/[^a-z0-9\u0600-\u06FF ]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/* The model number as it is written in the name: "PEG 312" is one model, "312" alone is not
   enough to call two products the same, and a bare "5" never counts. A number followed by a
   unit is a measurement ("150 مم"), not a model, so two products of the same brand are not
   called duplicates just because they are both 150 mm long. */
const DUP_UNITS = new Set(["مم", "ملم", "ملي", "ملى", "مل", "سم", "متر", "لتر", "بوصه", "بوص", "كجم", "كيلو", "جرام", "وات", "فولت", "امبير", "بار", "قطعه", "قطع", "حبه", "عدد", "طن"]);
function dupModels(name) {
  const tokens = dupKey(name).split(" ").filter(Boolean);
  const models = new Set();
  tokens.forEach((token, index) => {
    if (!/\d/.test(token) || !/^[a-z0-9-]+$/.test(token)) return;
    const letters = /[a-z]/.test(token);
    const digits = token.replace(/[^0-9]/g, "");
    if (!letters && digits.length < 3) return;
    if (token.length < 3) return;
    const previous = tokens[index - 1] || "";
    const next = tokens[index + 1] || "";
    if (letters && /^[a-z][a-z0-9-]*$/.test(previous)) models.add(previous + token);
    if (!letters && DUP_UNITS.has(next)) return;
    models.add(token);
  });
  return models;
}

/* Anything that looks like the same product: the same normalised name, a name that contains
   the whole other name, or the same model number under the same brand. */
function findDuplicateProducts(candidate) {
  const nameKey = dupKey(candidate && candidate.name);
  const brandKey = dupKey(candidate && candidate.brand);
  const models = dupModels(candidate && candidate.name);
  const ownId = String((candidate && candidate.id) || "");
  const found = [];
  state.products.forEach(product => {
    if (idOf(product) === ownId) return;
    const productName = dupKey(product.name);
    const reasons = [];
    if (nameKey && productName && productName === nameKey) reasons.push("نفس الاسم");
    else if (nameKey && nameKey.split(" ").length >= 3 && productName.includes(nameKey)) reasons.push("الاسم جوّه اسم منتج موجود");
    else if (nameKey && productName.split(" ").length >= 3 && nameKey.includes(productName)) reasons.push("اسم منتج موجود جوّه الاسم الجديد");
    const productModels = dupModels(product.name);
    let shared = "";
    models.forEach(model => { if (!shared && productModels.has(model)) shared = model; });
    if (shared && brandKey && dupKey(product.brand) === brandKey) reasons.push("نفس الموديل " + shared + " ونفس الماركة");
    if (!reasons.length) return;
    const productBarcode = String(product.barcode || "").trim();
    const candidateBarcode = String(candidate && candidate.barcode || "").trim();
    if (productBarcode && candidateBarcode && productBarcode === candidateBarcode) reasons.push("نفس الباركود");
    found.push({ product: product, reasons: reasons });
  });
  return found.slice(0, 3);
}

/* ---------------- the brand, read from the product name ---------------- */

/* Every brand the shop carries, with the spellings he and his customers actually type:
   the Latin name, the Arabic transliteration, and the misspellings that turn up. The first
   entry is the brand written the way the shop writes it, and page is the brand page when one
   exists. Nothing is invented here: the logo is whatever the site already stores for that
   brand. */
const BRAND_ALIASES = [
  { brand: "WÜRTH", page: "/brands/wurth.html", words: ["wurth", "würth", "wuerth", "wuert", "wirth", "worth", "wurthg", "ويرث", "ورث", "ويرت", "فيرث", "ورثة", "ويرثة", "وورث", "وارث", "ورز"] },
  { brand: "KNIPEX", page: "/brands/knipex.html", words: ["knipex", "knipx", "knipes", "knipex", "نيبكس", "كنيبكس", "كنيكس", "نيبيكس", "نبكس", "نوبكس", "كنبكس", "نيبكيس", "كليبكس"] },
  { brand: "BOSCH", page: "/brands/bosch.html", words: ["bosch", "bosh", "boshe", "بوش", "بوشة", "بوشه", "بوشي", "بوشك"] },
  { brand: "HAZET", page: "/brands/hazet.html", words: ["hazet", "hazzet", "hazit", "هازيت", "هازت", "هزيت", "هزت", "حازيت"] },
  { brand: "GESIPA", page: "/brands/gesipa.html", words: ["gesipa", "gesiba", "gespa", "جيسيبا", "جيسبا", "جسيبا", "جسبا", "جيسيپا"] },
  { brand: "KOKEN", page: "/brands/koken.html", words: ["koken", "kokin", "كوكين", "كوكن", "كوكينج", "كوكِن"] },
  { brand: "WERA", page: "/brands/wera.html", words: ["wera", "vera", "ويرا", "فيرا", "ويره", "فيرا"] },
  { brand: "BAHCO", page: "/brands/bahco.html", words: ["bahco", "baco", "bahko", "باهكو", "باهكوا", "بهكو", "باهكو"] },
  { brand: "BETA", page: "/brands/beta.html", words: ["beta", "بيتا", "بيته", "بيتا"] },
  { brand: "USAG", page: "/brands/usag.html", words: ["usag", "يوساج", "اوساج", "يوزاج", "اوساك"] },
  { brand: "ELORA", page: "/brands/elora.html", words: ["elora", "الورا", "ايلورا", "الورى", "ايلورى"] },
  { brand: "RISS", page: "/brands/riss.html", words: ["riss", "ريس", "ريز", "ريسا"] },
  { brand: "NORMEX", page: "/brands/normex.html", words: ["normex", "نورمكس", "نورميكس", "نورمس"] },
  { brand: "MODECO", page: "/brands/modeco.html", words: ["modeco", "موديكو", "مودكو", "موديكوا"] },
  { brand: "OZITO", page: "/brands/ozito.html", words: ["ozito", "اوزيتو", "أوزيتو", "اوزيتوا", "اوزيتو"] },
  { brand: "NES", page: "/brands/nes.html", words: ["nes", "نيس", "نيسة", "نيسه"] },
  { brand: "SWAG", page: "/brands/swag.html", words: ["swag", "سواج", "سواب", "سواج", "سواق"] },
  { brand: "T&E TOOLS", page: "/brands/te-tools.html", words: ["t&e", "te tools", "t and e", "تي اند اي", "تى اند اى", "تي أند إي"] },
  { brand: "Lux tools", page: "/brands/lux-tools.html", words: ["lux tools", "lux", "لوكس", "لوكس تولز", "لوكستولز"] },
  { brand: "WORKPRO", page: "/brands/workpro.html", words: ["workpro", "ورك برو", "وركبرو", "ورك برو"] },
  { brand: "NISSAD", page: "/brands/nissad.html", words: ["nissad", "nissat", "نيساد", "نساد", "نيساد"] }
];

/* The brand whose name appears in the product name, as a whole word, or glued to it when the
   spelling is long enough to be safe. Nothing is returned when nothing matches: a guess is
   worse than an empty field. */
function detectBrandInName(name) {
  const flat = " " + dupKey(name) + " ";
  if (!flat.trim()) return null;
  let best = null;
  BRAND_ALIASES.forEach(entry => {
    entry.words.forEach(word => {
      const alias = dupKey(word);
      if (!alias) return;
      const hit = flat.includes(" " + alias + " ") || (alias.length >= 5 && flat.includes(alias));
      if (!hit) return;
      if (!best || alias.length > best.length) best = { entry: entry, length: alias.length };
    });
  });
  return best ? best.entry : null;
}

/* The logo the site already keeps for a brand, shown the moment the brand is filled in. */
function refreshLogoPreview(brand) {
  const img = $("#logoPreview");
  const hint = $("#logoHint");
  const src = brand ? logoPreviewSrc(brand) : "";
  if (img) {
    if (src) { img.src = src; img.style.display = ""; }
    else { img.removeAttribute("src"); img.style.display = "none"; }
  }
  if (hint) hint.textContent = src ? "فيه لوجو محفوظ للماركة دي." : "مفيش لوجو محفوظ للماركة دي لسه.";
}

function showBrandChip(match) {
  const chip = $("#brandAuto");
  if (!chip) return;
  const logo = logoPreviewSrc(match.brand);
  chip.innerHTML = '<span class="ba-logo">' + (logo ? '<img src="' + esc(logo) + '" alt="">' : "") + "</span>" +
    '<span class="ba-text">الماركة من الاسم: <b>' + esc(match.brand) + "</b></span>" +
    (match.page ? '<a class="ba-link" href="' + esc(match.page) + '" target="_blank" rel="noopener">صفحة الماركة</a>' : "") +
    '<button class="ba-clear" type="button" id="brandAutoClear">مسح</button>';
  chip.hidden = false;
}

function hideBrandChip() {
  const chip = $("#brandAuto");
  if (chip) { chip.hidden = true; chip.innerHTML = ""; }
}

/* Fills the brand from the name while he types, without ever overwriting a brand he chose
   himself: only an empty field, or one this detector filled a moment ago, is written to. */
function applyDetectedBrand(name) {
  const editor = state.editor;
  const field = $("#eBrand");
  if (!editor || !field) return;
  const current = String(field.value || "").trim();
  const auto = String(editor.brandAuto || "");
  const mayFill = !current || (auto && norm(current) === norm(auto));
  const match = detectBrandInName(name);
  if (match && mayFill) {
    if (norm(current) !== norm(match.brand)) field.value = match.brand;
    editor.brandAuto = match.brand;
    showBrandChip(match);
    refreshLogoPreview(match.brand);
    return;
  }
  if (!match && auto && norm(current) === norm(auto)) {
    field.value = "";
    editor.brandAuto = "";
    refreshLogoPreview("");
  }
  if (!match) hideBrandChip();
}

function esc(value) {
  return String(value == null ? "" : value)
    .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;").replace(/'/g, "&#39;");
}
/* Prices reach this panel from three places: products.json, the Firestore copy, and the
   site's own order log, and the last one writes them in Arabic digits ("٧٬١٥٠ ج.م").
   Everything is normalised to ASCII digits before it is parsed, or a real order prints
   a dash where its price should be. */
function toAsciiDigits(value) {
  return String(value == null ? "" : value)
    .replace(/[\u0660-\u0669]/g, function (digit) { return String("\u0660\u0661\u0662\u0663\u0664\u0665\u0666\u0667\u0668\u0669".indexOf(digit)); })
    .replace(/[\u06F0-\u06F9]/g, function (digit) { return String("\u06F0\u06F1\u06F2\u06F3\u06F4\u06F5\u06F6\u06F7\u06F8\u06F9".indexOf(digit)); });
}
function digits(value) {
  const raw = toAsciiDigits(value).replace(/[^\d.]/g, "");
  if (!raw) return null;
  const num = Number(raw);
  return Number.isFinite(num) && num > 0 ? num : null;
}
/* أرقام لاتينية في اللوحة كلها: 4950 مش ٤٬٩٥٠. المتجر بيعرض العربي، والإدارة بتتعامل باللاتيني. */
function money(num) {
  return DP.money(num, "en-US");
}
function priceOf(product) {
  const base = digits(product.price);
  const percent = Math.max(0, Math.min(90, Number(product.discountPercent) || 0));
  if (base == null) return { kind: "inquiry" };
  if (percent > 0) return { kind: "sale", base, after: DP.after(base, percent), percent };
  return { kind: "fixed", base };
}
const PLACEHOLDER = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(
  '<svg xmlns="http://www.w3.org/2000/svg" width="128" height="128"><rect width="128" height="128" fill="#f1efeb"/><path d="M42 84l18-22 14 16 10-12 16 18z" fill="#dcd8d1"/><circle cx="48" cy="46" r="8" fill="#dcd8d1"/></svg>');
/* صورة الكارت في اللستة: المصغّر (320 بكسل) مش الأصل (700 بكسل). الكارت نفسه 64 بكسل،
   و245 صورة بالأصل معناها مئات الميجابايت في ذاكرة الموبايل. المصغّر بيرجع للأصل لو
   مفيش مصغّر للصورة دي. */
function thumbFor(product) {
  const ids = [];
  if (Array.isArray(product.imageIds)) ids.push(...product.imageIds);
  if (product.imageId) ids.push(product.imageId);
  for (const id of ids) {
    const key = String(id || "").trim();
    if (key && state.staticIds.has(key)) return "/assets/products/thumbs/" + encodeURIComponent(key) + ".webp";
  }
  return "";
}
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
function idOf(product) { return String(product._docId || product.id || ""); }
function dateText(value) {
  if (!value) return "";
  let date = value;
  if (value && typeof value === "object" && value.seconds) date = new Date(value.seconds * 1000);
  else date = new Date(value);
  if (!Number.isFinite(date.getTime())) return "";
  return date.toLocaleString("ar-EG-u-nu-latn", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
}

let toastTimer = null;
function toast(text, kind) {
  const node = $("#toast");
  if (!node) return;
  node.textContent = text;
  node.className = "toast show" + (kind ? " " + kind : "");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { node.className = "toast"; }, 3200);
}
function setSync(kind) {
  const dot = $("#syncDot");
  if (!dot) return;
  dot.className = "syncedot" + (kind ? " " + kind : "");
}

/* ---------------- auth ---------------- */

async function token() {
  if (!auth || !auth.currentUser) throw new Error("انتهت الجلسة. سجّل الدخول من جديد.");
  return auth.currentUser.getIdToken();
}

/* A forced refresh, for the second try after a 401 or a timeout. */
async function freshToken() {
  if (!auth) throw new Error("انتهت الجلسة. سجّل الدخول من جديد.");
  if (!auth.currentUser && auth.authStateReady) { try { await auth.authStateReady(); } catch (_) {} }
  if (!auth.currentUser) throw new Error("انتهت الجلسة. سجّل الدخول من جديد.");
  return auth.currentUser.getIdToken(true);
}

/* A dead or slow endpoint should not leave a screen stuck on skeleton cards. */
function fetchWithTimeout(url, options, ms) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), ms || 8000);
  return fetch(url, Object.assign({}, options, { signal: controller.signal }))
    .finally(() => clearTimeout(timer));
}

function renderLogin(messageText, busy) {
  $("#view").innerHTML = '<section class="wrap login-wrap">' +
    '<div class="login-card">' +
      '<div class="login-head"><span class="mark">الدولي</span><small>لوحة الإدارة</small></div>' +
      '<p class="login-note">سجّل الدخول بنفس حساب الإدارة اللي بتستخدمه في اللوحة القديمة.</p>' +
      '<form id="loginForm" class="login-form">' +
        '<label class="flabel" for="adminUsername">اسم المستخدم</label>' +
        '<input class="finput" id="adminUsername" name="username" value="admin" autocomplete="username" autocapitalize="none">' +
        '<label class="flabel" for="adminPassword">كلمة المرور</label>' +
        '<input class="finput" id="adminPassword" name="password" type="password" autocomplete="current-password" placeholder="••••••••">' +
        '<button class="btn primary wide" id="loginBtn" type="submit"' + (busy ? " disabled" : "") + '>' + (busy ? "جارٍ التحقق…" : "دخول") + "</button>" +
      "</form>" +
      '<p class="login-status" id="loginStatus">' + esc(messageText || "") + "</p>" +
      '<p class="login-note">أو ادخل من <a href="/door.html">باب الإدارة</a>.</p>' +
    "</div>" +
  "</section>";
  const form = $("#loginForm");
  form.addEventListener("submit", async event => {
    event.preventDefault();
    const username = String($("#adminUsername").value || "").trim().toLowerCase();
    const password = $("#adminPassword").value;
    if (username !== "admin") { $("#loginStatus").textContent = "اسم المستخدم غير صحيح."; return; }
    if (!password) { $("#loginStatus").textContent = "اكتب كلمة المرور أولًا."; return; }
    $("#loginBtn").disabled = true;
    $("#loginStatus").textContent = "جارٍ التحقق…";
    try {
      await signInWithEmailAndPassword(auth, ADMIN_LOGIN_EMAIL, password);
    } catch (error) {
      const map = {
        "auth/invalid-credential": "كلمة المرور غير صحيحة.",
        "auth/wrong-password": "كلمة المرور غير صحيحة.",
        "auth/too-many-requests": "محاولات كثيرة. استنى شوية وحاول تاني.",
        "auth/network-request-failed": "مشكلة في الاتصال بالإنترنت."
      };
      $("#loginStatus").textContent = map[error.code] || ("تعذر الدخول: " + (error.code || error.message));
      $("#loginBtn").disabled = false;
    }
  });
}

function onSignedIn(user) {
  const email = String(user && user.email || "").toLowerCase();
  /* A user object can arrive without its email for a moment (a refresh event before the
     profile is re-read). Signing out on that turned a blink into a lost session, so only a
     confirmed wrong account is signed out; a missing email just waits. */
  if (!email) { state.user = user; render(); return; }
  if (!ADMIN_EMAILS.has(email)) {
    state.user = null;
    signOut(auth);
    renderLogin("الحساب ده مش من حسابات الإدارة.");
    return;
  }
  state.user = user;
  try { localStorage.setItem(AUTH_HINT_KEY, "1"); } catch (_) {}
  /* His own browser is not a visitor: mark it once here so the server stops counting this
     device's page views, whether he is in the panel or on the store. */
  markOwnerDevice();
  applyPanelHash();
  /* Stamp the first entry too, so the back gesture always has a panel screen to
     land on instead of an address with no hash in it. */
  syncPanelURL(false);
  const name = String(user.email || "").split("@")[0];
  const avatar = $("#avatar");
  if (avatar) avatar.textContent = name.slice(0, 1).toUpperCase();
  render();
  applyQuotaState();
  loadProducts();
  loadHomeData();
  flushPendingCatalogueSync();
  if (!flushPendingCatalogueSync.timer) {
    flushPendingCatalogueSync.timer = setInterval(() => { flushPendingCatalogueSync(); }, 120000);
  }
}

/* The counter is written by the worker before any page script runs, so the device has to
   say who it is on every request: a signed cookie minted here for the owner's session. */
let ownerDeviceMarked = false;
async function markOwnerDevice() {
  if (ownerDeviceMarked) return;
  ownerDeviceMarked = true;
  try {
    const response = await fetch("/api/admin/owner-device", {
      method: "POST",
      headers: { accept: "application/json", authorization: "Bearer " + await token() },
      cache: "no-store"
    });
    if (!response.ok) ownerDeviceMarked = false;
  } catch (_) { ownerDeviceMarked = false; }
}

async function bootAuth() {
  const config = window.DAWLY_FIREBASE_CONFIG;
  if (!config || !config.apiKey) {
    $("#view").innerHTML = '<section class="wrap"><div class="err">إعدادات Firebase مش موجودة على الصفحة.</div></section>';
    return;
  }
  try { await loadFirebase(); }
  catch (error) {
    $("#view").innerHTML = '<section class="wrap"><div class="err">تعذر تحميل خدمة الدخول. راجع الاتصال وحاول تاني.<br><button type="button" onclick="location.reload()">إعادة التحميل</button></div></section>';
    return;
  }
  /* The panel keeps its session in its own named Firebase app, which stores it under its own
     key. The storefront's scripts, and any older copy of this panel still open in another
     tab, all share the default app on this origin; a tab running the old sign-out rule was
     able to end the session for every tab at once. A named app is out of their reach. */
  app = getApps().find(entry => entry.name === PANEL_APP_NAME) || initializeApp(config, PANEL_APP_NAME);
  auth = getAuth(app);
  try { db = initializeFirestore(app, { experimentalForceLongPolling: true }); }
  catch (_) { db = getFirestore(app); }
  /* The saved session lives in local storage, so wait for that to be switched on before asking
     who is signed in. Registering the listener first made Firebase answer "nobody" and the login
     form appeared for ten seconds on a slow phone even though he was signed in. */
  try { await setPersistence(auth, browserLocalPersistence); } catch (_) {}
  /* authStateReady resolves once Firebase has finished restoring the saved session, so the
     answer below is the real one instead of "nobody yet". */
  try { await auth.authStateReady(); } catch (_) {}
  let remembered = false;
  try { remembered = localStorage.getItem(AUTH_HINT_KEY) === "1"; } catch (_) {}
  if (remembered) $("#view").innerHTML = '<section class="wrap">' + skeleton(6) + "</section>";
  let loginTimer = null;
  onAuthStateChanged(auth, user => {
    state.authReady = true;
    clearTimeout(loginTimer);
    if (!user) {
      state.user = null;
      /* A null here is often a blink, not a sign-out: the SDK re-reads the saved session and
         fires again a moment later. Give it a real grace period before showing the login
         form, and never wipe the memory of the session on a blink. */
      loginTimer = setTimeout(() => {
        if (state.user) return;
        renderLogin(remembered ? "الجلسة محتاجة تسجيل دخول تاني." : "");
      }, 8000);
      return;
    }
    onSignedIn(user);
  });
}

/* ---------------- catalogue ---------------- */

async function loadStaticIndex() {
  try {
    const response = await fetch("/assets/products/index.json", { cache: "force-cache" });
    if (!response.ok) return;
    const payload = await response.json();
    const list = Array.isArray(payload) ? payload : (payload && Array.isArray(payload.images) ? payload.images : []);
    state.staticIds = new Set(list.map(String));
  } catch (_) { /* images fall back to the worker proxy */ }
}

const CACHE_KEY = "aldawly_panel_catalog_v1";

function readCache() {
  try {
    const raw = localStorage.getItem(CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || !Array.isArray(parsed.products) || !parsed.products.length) return null;
    return parsed;
  } catch (_) { return null; }
}
function writeCache(products) {
  try { localStorage.setItem(CACHE_KEY, JSON.stringify({ savedAt: Date.now(), products })); } catch (_) {}
}

async function loadProducts() {
  setSync("busy");
  try {
    const response = await fetch("/products.json", { cache: "default", headers: { accept: "application/json" } });
    if (!response.ok) throw new Error("HTTP " + response.status);
    const list = await response.json();
    if (!Array.isArray(list)) throw new Error("bad payload");
    state.products = list.filter(item => item && String(item.name || "").trim());
    state.error = null;
    writeCache(state.products);
    setSync("ok");
  } catch (error) {
    state.error = error && error.message ? error.message : "تعذر التحميل";
    setSync("err");
  } finally {
    state.ready = true;
    render();
    /* #products/<id> وصل قبل ما الكتالوج يتحمّل: بنفتح المحرّر دلوقتي. */
    const wanted = state.pendingProductId || state.openProductId;
    state.pendingProductId = "";
    state.openProductId = "";
    if (wanted && !state.editor) {
      const found = state.products.find(item => String(idOf(item)) === String(wanted));
      if (found) { openEditor(found); syncPanelURL(false); }
    }
  }
}

/* ---------------- products screen ---------------- */

function categories() {
  const counts = new Map();
  for (const product of state.products) {
    const cat = String(product.cat || "").trim() || "بدون قسم";
    counts.set(cat, (counts.get(cat) || 0) + 1);
  }
  return Array.from(counts.entries()).sort((a, b) => b[1] - a[1]).map(([name, count]) => ({ name, count }));
}
function brands() {
  const set = new Map();
  for (const product of state.products) {
    const brand = String(product.brand || "").trim();
    if (brand) set.set(norm(brand), brand);
  }
  return Array.from(set.values()).sort((a, b) => a.localeCompare(b, "ar"));
}
/* One brand, one chip: WÜRTH, Wurth and wurth are the same brand however the
   catalogue spells it, so the key drops case, accents and punctuation. */
function brandKey(value) {
  return String(value || "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9\u0600-\u06ff]+/g, "");
}
function brandsWithCounts() {
  const counts = new Map();
  for (const product of state.products) {
    const brand = String(product.brand || "").trim();
    if (!brand) continue;
    const key = brandKey(brand);
    if (!key) continue;
    const row = counts.get(key);
    if (row) { row.count += 1; if (brand.length < row.name.length) row.name = brand; }
    else counts.set(key, { name: brand, count: 1 });
  }
  return Array.from(counts.values()).sort((a, b) => b.count - a.count || a.name.localeCompare(b.name, "ar"));
}
function hasProductImage(product) { return imageFor(product) !== PLACEHOLDER; }

/* منتجات نايمة: ظاهرة للعميل ومحدش شافها من 14 يوم على الأقل، أو عمرها ما
   اتشافت من ساعة ما قياس المشاهدات بدأ من 30 يوم على الأقل. اللي قياسه لسه
   جديد ما بيتحكمش عليه إنه نايم. */
function sleepingProducts() {
  const smart = state.smart;
  if (!smart || !Array.isArray(smart.lastViews)) return null;
  const lastById = new Map(smart.lastViews.map(row => [String(row.productId), row]));
  const todayMs = Date.now();
  const dayMs = 24 * 60 * 60 * 1000;
  const sinceMs = smart.viewsSince ? new Date(smart.viewsSince + "T00:00:00").getTime() : NaN;
  const measuringLongEnough = Number.isFinite(sinceMs) && todayMs - sinceMs >= 30 * dayMs;
  const rows = [];
  for (const product of state.products || []) {
    if (!product || product.hiddenFromStore || !String(product.name || "").trim()) continue;
    const seen = lastById.get(String(idOf(product)));
    if (!seen) {
      if (measuringLongEnough) rows.push({ product, lastDay: "", days: null, views90: 0 });
      continue;
    }
    const lastMs = new Date(seen.lastDay + "T00:00:00").getTime();
    if (!Number.isFinite(lastMs)) continue;
    const days = Math.floor((todayMs - lastMs) / dayMs);
    if (days >= 14) rows.push({ product, lastDay: seen.lastDay, days, views90: Number(seen.views90) || 0 });
  }
  rows.sort((a, b) => (b.days == null ? 9999 : b.days) - (a.days == null ? 9999 : a.days));
  return rows;
}
function filtered() {
  const q = norm(state.q);
  const rows = state.products.filter(product => {
    if (state.cat !== "all") {
      const cat = String(product.cat || "").trim() || "بدون قسم";
      if (cat !== state.cat) return false;
    }
    if (state.brand !== "all" && brandKey(product.brand) !== brandKey(state.brand)) return false;
    if (state.gap === "noprice" && priceOf(product).kind !== "inquiry") return false;
    if (state.gap === "noimage" && hasProductImage(product)) return false;
    if (state.gap === "sleeping") {
      const sleeping = sleepingProducts();
      if (!sleeping || !sleeping.some(row => idOf(row.product) === idOf(product))) return false;
    }
    if (!q) return true;
    const hay = norm([product.name, product.brand, product.cat, product.catGroup, product.barcode, product.id]
      .filter(Boolean).join(" "));
    return q.split(" ").every(part => hay.includes(part));
  });
  /* ترتيب واحد في كل مرة: الاسم، السعر، الكمية، أو الأحدث تعديلاً. */
  const sorted = rows.slice();
  if (state.sort === "price") sorted.sort((a, b) => (digits(a.price) || 0) - (digits(b.price) || 0));
  else if (state.sort === "stock") sorted.sort((a, b) => (Number(a.stock) || 0) - (Number(b.stock) || 0));
  else if (state.sort === "newest") sorted.sort((a, b) => String(b.updatedAt || "").localeCompare(String(a.updatedAt || "")));
  else sorted.sort((a, b) => String(a.name || "").localeCompare(String(b.name || ""), "ar"));
  return sorted;
}
/* واحد لكل الصفوف اللي فيها حذف: نفس الشكل في السلة والأكواد والتقييمات، والسؤال في مكان الزرار
   نفسه مش في نافذة من المتصفح. */
function askBlock(key, triggerHtml, verb) {
  if (state.askKey !== key) return triggerHtml;
  return '<span class="rowask"><span>متأكد؟</span>' +
    '<button class="btn danger small" type="button" data-ask-yes="' + esc(key) + '">' + (verb || "حذف") + "</button>" +
    '<button class="btn ghost small" type="button" data-ask-no="1">إلغاء</button></span>';
}

function productCard(product) {
  const price = priceOf(product);
  const brand = String(product.brand || "").trim();
  const cat = String(product.cat || "").trim();
  const stock = product.stock == null ? null : Number(product.stock);
  const flags = [];
  if (product.hiddenFromStore) flags.push('<span class="pflag gone">مخفي</span>');
  if (stock != null && stock <= 0) flags.push('<span class="pflag stock0">نفد</span>');
  let priceHtml;
  if (price.kind === "inquiry") priceHtml = '<span class="pprice inq">السعر عند الاستفسار</span>';
  else if (price.kind === "sale") priceHtml = '<span class="pprice">' + money(price.after) + '<small>ج.م</small></span><span class="pold">' + money(price.base) + '</span><span class="poff">-' + price.percent + '%</span>';
  else priceHtml = '<span class="pprice">' + money(price.base) + '<small>ج.م</small></span>';
  const tags = [];
  const pinnedTag = product.offerSlot === "day" ? '<span class="tag" style="background:#c40010;color:#fff">عرض اليوم · ثابت</span>' : (product.offerSlot === "week" ? '<span class="tag" style="background:#c40010;color:#fff">عرض أسبوعي · ثابت</span>' : "");
  if (brand) tags.push('<span class="tag brand">' + esc(brand) + "</span>");
  if (cat) tags.push('<span class="tag">' + esc(cat) + "</span>");
  if (stock != null && stock > 0) tags.push('<span class="tag">الكمية ' + stock + "</span>");
  return '<div class="pcard-wrap">' +
    '<button class="pcard' + (product.hiddenFromStore ? " is-hidden" : "") + '" type="button" data-edit="' + esc(idOf(product)) + '">' +
    '<img class="pthumb" src="' + esc(thumbFor(product) || imageFor(product)) + '" data-full="' + esc(imageFor(product)) + '" alt="" loading="lazy" decoding="async" onerror="if(this.dataset.full&&this.src.indexOf(this.dataset.full)<0){this.src=this.dataset.full}else{this.onerror=null;this.src=\'' + PLACEHOLDER + '\'}">' +
    '<div class="pbody"><div class="pname">' + esc(panelProductName(product.name)) + "</div>" +
      '<div class="prow">' + priceHtml + flags.join("") + "</div>" +
      '<div class="ptags">' + pinnedTag + tags.join("") + "</div>" +
    "</div><span class=\"pchev\" aria-hidden=\"true\">›</span></button>" +
    '<div class="pquick-row">' +
      '<button class="pquick-price" type="button" data-price-edit="' + esc(idOf(product)) + '">تعديل السعر</button>' +
      '<button class="pquick-price" type="button" data-offer-assign="' + esc(idOf(product)) + '" data-offer-slot="week" style="' + (product.offerSlot === "week" ? "background:#c40010;color:#fff" : "") + '">عرض أسبوعي</button>' +
      '<button class="pquick-price" type="button" data-offer-assign="' + esc(idOf(product)) + '" data-offer-slot="day" style="' + (product.offerSlot === "day" ? "background:#c40010;color:#fff" : "") + '">عرض يومي</button>' +
      (product.offerSlot ? '<button class="pquick-price" type="button" data-offer-assign="' + esc(idOf(product)) + '" data-offer-slot="">شيل من العرض</button>' : "") +
      googleSearchLink(product) +
      '<button class="pquick-price" type="button" data-fx-open>حوّل سعر</button>' +
      '<button class="pquick-price" type="button" data-print-barcode="' + esc(productBarcode(product)) + '"' +
        ' data-product-id="' + esc(idOf(product)) + '"' +
        ' data-product-name="' + esc(panelProductName(product.name)) + '"' +
        ' data-product-url="' + esc(productQrUrl(product)) + '"' +
        ' aria-label="باركود و QR المنتج" title="باركود و QR المنتج">QR</button>' +
    "</div>" +
    "</div>";
}

/* تعديل السعر من غير ما يفتح المنتج: شيت صغير فيه السعر الحالي وخانة والحفظ.
   الحفظ بيمشي على نفس مسار الباتش بتاع الكتالوج، وبيحدّث نسخة قاعدة البيانات كمان،
   فالسعر يتغير في اللستة وفي المتجر مرة واحدة. */
function priceSheetHtml(product) {
  const price = priceOf(product);
  const current = price.kind === "inquiry" ? "السعر عند الاستفسار" : money(price.base) + " ج.م";
  return '<div class="psheet-backdrop" id="priceSheet">' +
    '<div class="psheet" role="dialog" aria-modal="true" aria-labelledby="psheetTitle">' +
      '<div class="psheet-head"><b id="psheetTitle">تعديل السعر والكمية</b><button class="psheet-x" type="button" data-price-close aria-label="إغلاق">✕</button></div>' +
      '<p class="psheet-name">' + esc(panelProductName(product.name)) + "</p>" +
      '<p class="psheet-now">السعر الحالي: <b>' + esc(current) + "</b> · الكمية الحالية: <b>" + esc(product.stock == null ? "غير محددة" : String(product.stock)) + "</b></p>" +
      '<label class="flabel" for="psheetPrice">السعر الجديد (ج.م)</label>' +
      '<input class="finput" id="psheetPrice" type="number" min="1" step="1" inputmode="numeric" value="' + esc(price.kind === "inquiry" ? "" : price.base) + '">' +
      '<label class="flabel" for="psheetStock">الكمية</label>' +
      '<input class="finput" id="psheetStock" type="number" min="0" step="1" inputmode="numeric" value="' + esc(product.stock == null ? "" : String(product.stock)) + '">' +
      '<button class="btn ghost wide" id="psheetInquiry" type="button">السعر عند الاستفسار</button>' +
      '<p class="status" id="psheetStatus"></p>' +
      '<div class="psheet-actions"><button class="btn primary wide" type="button" data-price-save="' + esc(idOf(product)) + '">حفظ السعر والكمية</button></div>' +
    "</div></div>";
}


function closeOfferSheet() { document.getElementById("offerSheet")?.remove(); }
function openOfferSheet(id, slot) {
  const product = state.products.find(item => idOf(item) === String(id));
  if (!product) return;
  closeOfferSheet();
  const price = priceOf(product);
  const leftDays = typeof offerDaysLeft === "function" ? offerDaysLeft(product) : null;
  const selDays = leftDays != null && leftDays > 0 ? [1, 2, 3, 7].reduce((best, c) => Math.abs(c - leftDays) < Math.abs(best - leftDays) ? c : best, 7) : (slot === "day" ? 1 : 7);
  const slotName = slot === "day" ? "عرض اليوم" : "عروض الأسبوع";
  document.body.insertAdjacentHTML("beforeend",
    '<div class="psheet-backdrop" id="offerSheet"><div class="psheet" role="dialog" aria-modal="true">' +
    '<div class="psheet-head"><b>' + (slot ? "حط المنتج في " + slotName : "شيل المنتج من العرض") + '</b><button class="psheet-x" type="button" data-offer-close aria-label="إغلاق">✕</button></div>' +
    '<p class="psheet-name">' + esc(panelProductName(product.name)) + '</p>' +
    (slot ?
      '<label class="flabel">مكانه فين؟<select class="finput" id="offerSheetSlot"><option value="week"' + (slot === "week" ? " selected" : "") + '>عروض الأسبوع</option><option value="day"' + (slot === "day" ? " selected" : "") + '>عرض اليوم (بيظهر أول الرئيسية)</option></select></label>' +
      '<label class="flabel">السعر قبل الخصم (ج.م)<input class="finput" id="offerSheetPrice" type="number" min="0" inputmode="decimal" value="' + esc(price.kind === "inquiry" ? "" : price.base) + '" placeholder="فاضي = على واتساب"></label>' +
      '<label class="flabel">نسبة الخصم %<input class="finput" id="offerSheetPct" type="number" min="0" max="90" inputmode="numeric" value="' + esc(price.kind === "sale" ? price.percent : (Number(product.discountPercent) || 0)) + '"></label>' +
      '<label class="flabel">السعر بعد الخصم<input class="finput" id="offerSheetAfter" type="text" readonly></label>' +
      '<span class="flabel">يقعد قد إيه؟</span>' + offerDaysChips(selDays, 'data-offer-days id="offerSheetDays"') +
      '<p class="hint">المنتج بيثبت في العرض وما بيتبدلش لوحده، وتقدر تشيله أو تبدله في أي وقت.</p>'
      : '<p class="hint">هيتشال من العرض ويرجع منتج عادي.</p>') +
    '<p class="status" id="offerSheetStatus"></p>' +
    '<div class="psheet-actions"><button class="btn primary wide" type="button" id="offerSheetSave">' + (slot ? "احفظ في العرض" : "شيله من العرض") + '</button></div>' +
    '</div></div>');
  const sheetEl = document.getElementById("offerSheet");
  sheetEl.addEventListener("click", event => {
    if (event.target === sheetEl || event.target.closest("[data-offer-close]")) closeOfferSheet();
  });
  const sync = () => {
    const after = document.getElementById("offerSheetAfter");
    if (!after) return;
    const base = Number(document.getElementById("offerSheetPrice").value) || 0;
    const pct = Math.max(0, Math.min(90, Number(document.getElementById("offerSheetPct").value) || 0));
    after.value = base > 0 ? money(Math.round(base * (100 - pct) / 100)) + " ج.م" : "اسأل عن سعر العرض على واتساب";
  };
  document.getElementById("offerSheetPrice")?.addEventListener("input", sync);
  document.getElementById("offerSheetPct")?.addEventListener("input", sync);
  wireOfferChips(sheetEl);
  sync();
  document.getElementById("offerSheetSave").addEventListener("click", async e => {
    if (state.busy) return;
    const status = document.getElementById("offerSheetStatus");
    let fields;
    if (!slot) fields = { offerSlot: null };
    else {
      const chosenSlot = document.getElementById("offerSheetSlot").value;
      const priceRaw = String(document.getElementById("offerSheetPrice").value || "").trim();
      const pct = Math.max(0, Math.min(90, Math.round(Number(document.getElementById("offerSheetPct").value) || 0)));
      const days = offerChosenDays(sheetEl, chosenSlot === "day" ? 1 : 7);
      const endIso = offerEndFromDays(days);
      fields = {
        offerSlot: chosenSlot,
        price: priceRaw === "" ? "" : String(Number(priceRaw) || ""),
        discountPercent: pct,
        bulkDiscountStartsAt: null,
        bulkDiscountEndsAt: endIso,
        offerTimerEnabled: true,
        offerEndsAt: endIso
      };
      slot = chosenSlot;
    }
    state.busy = true; e.target.disabled = true; status.textContent = "جارٍ الحفظ…";
    try {
      await commitCatalogueUpdate({ patches: [{ id: String(id), fields: fields }], message: slot ? "Pin product " + id + " to " + slot + " offer from products list" : "Remove product " + id + " from offers from products list" });
      try { await updateDoc(doc(db, "products", String(id)), Object.assign({}, fields, { updatedAt: serverTimestamp() })); } catch (err) { console.warn("Firestore mirror skipped", err); }
      try { await markCatalogChanged(true); } catch (_) {}
      state.products = state.products.map(pr => idOf(pr) === String(id) ? Object.assign({}, pr, fields) : pr);
      closeOfferSheet();
      toast(slot === "day" ? "اتحط في عرض اليوم وهيظهر أول الرئيسية" : slot === "week" ? "اتحط في عروض الأسبوع وثابت" : "اتشال المنتج من العرض", "ok");
    } catch (err) {
      status.textContent = "تعذر الحفظ: " + errorText(err);
    } finally { state.busy = false; render(); }
  });
}

function openPriceSheet(id) {
  const product = state.products.find(item => idOf(item) === String(id));
  if (!product) return;
  closePriceSheet();
  document.body.insertAdjacentHTML("beforeend", priceSheetHtml(product));
  const sheet = document.getElementById("priceSheet");
  const input = document.getElementById("psheetPrice");
  sheet.addEventListener("click", event => {
    if (event.target === sheet || event.target.closest("[data-price-close]")) closePriceSheet();
  });
  const save = sheet.querySelector("[data-price-save]");
  save.addEventListener("click", () => savePrice(id, save));
  /* الرجوع لـ«السعر عند الاستفسار» من نفس الشيت، بضغطة، من غير ما يمسح رقم بنفسه. */
  const inq = sheet.querySelector("#psheetInquiry");
  if (inq) inq.addEventListener("click", () => {
    if (!input) return;
    input.dataset.inquiry = "1";
    input.value = "";
    input.placeholder = "السعر عند الاستفسار";
    inq.classList.add("is-on");
    input.focus();
  });
  if (input) input.addEventListener("input", () => {
    delete input.dataset.inquiry;
    if (inq) inq.classList.remove("is-on");
  });
  if (input) {
    input.focus();
    input.select();
    input.addEventListener("keydown", event => { if (event.key === "Enter") { event.preventDefault(); savePrice(id, save); } });
  }
}

/* زرار «سجّل المقترح» على كارت المنتج من غير سعر (review-prices.js): بيفتح
   شيت السعر مليان بالمقترح ويمشي على نفس حفظ السعر، فالتأكيد الواضح بالاسم
   والسعر بيظهر قبل أي حفظ، ومفيش تسجيل تلقائي. */
window.addEventListener("dawly-apply-suggested-price", event => {
  const detail = (event && event.detail) || {};
  const id = String(detail.id || "");
  const value = Math.round(Number(detail.value) || 0);
  const product = state.products.find(item => idOf(item) === id);
  if (!product || !(value > 0)) return;
  openPriceSheet(id);
  const input = document.getElementById("psheetPrice");
  const save = document.querySelector("[data-price-save]");
  if (!input || !save) return;
  delete input.dataset.inquiry;
  input.value = String(value);
  input.dispatchEvent(new Event("input", { bubbles: true }));
  savePrice(id, save);
});

function closePriceSheet() {
  const sheet = document.getElementById("priceSheet");
  if (sheet) sheet.remove();
}

/* حذف كود خصم: نفس المسار اللي كان جوّه الزرار، بس دلوقتي بيتنادى من سؤال الحذف الموحّد. */
async function deleteDiscountCode(code) {
  try {
    const response = await fetch("/api/admin/discount-codes?code=" + encodeURIComponent(code), {
      method: "DELETE",
      headers: { authorization: "Bearer " + await token() }
    });
    if (!response.ok) throw new Error("HTTP " + response.status);
    loadCodes();
  } catch (_) {
    const status = $("#codeStatus");
    if (status) { status.textContent = "تعذر حذف الكود."; status.className = "status err"; }
  }
}

async function savePrice(id, button) {
  const input = document.getElementById("psheetPrice");
  const status = document.getElementById("psheetStatus");
  const say = (text, kind) => { if (status) { status.textContent = text || ""; status.className = "status" + (kind ? " " + kind : ""); } };
  const product = state.products.find(item => idOf(item) === String(id));
  if (!product) { say("المنتج مش موجود.", "err"); return; }
  const currentPrice = priceOf(product);
  const priceRaw = String(input && input.value || "").replace(/[^0-9.]/g, "");
  const value = Math.round(Number(priceRaw));
  const toInquiry = !!(input && input.dataset && input.dataset.inquiry === "1");
  /* الكمية بتسافر مع السعر في نفس الشيت، وفاضي معناها «سيب الكمية زي ما هي». */
  const stockBox = document.getElementById("psheetStock");
  const stockRaw = String(stockBox && stockBox.value || "").replace(/[^0-9]/g, "");
  const stockValue = stockRaw === "" ? null : Math.max(0, Math.floor(Number(stockRaw)));
  if (stockRaw !== "" && !Number.isFinite(stockValue)) { say("اكتب كمية صحيحة.", "err"); return; }
  /* السعر بيتحقق منه بس لو اتلمس فعلاً: منتج «السعر عند الاستفسار» بيتحفظ له الكمية لوحدها. */
  const priceTouched = toInquiry || priceRaw !== "";
  if (!toInquiry && priceTouched && !(value > 0)) { say("اكتب سعر أكبر من صفر.", "err"); return; }
  if (!priceTouched && currentPrice.kind !== "inquiry") { say("اكتب السعر، أو اضغط «السعر عند الاستفسار».", "err"); return; }
  if (!priceTouched && stockValue === null) { say("مفيش حاجة تتغير: اكتب سعر أو كمية.", "err"); return; }
  const priceSummary = toInquiry ? "السعر عند الاستفسار" : (priceTouched ? money(value) + " ج.م" : "السعر زي ما هو");
  if (!window.confirm("تأكيد الحفظ؟\n\n" + product.name + "\n" + priceSummary + (stockValue !== null ? "\nالكمية: " + stockValue : ""))) return;
  if (button) { button.disabled = true; button.textContent = "بيحفظ…"; }
  say("جارٍ حفظ السعر…");
  try {
    const fields = {};
    if (toInquiry) fields.price = "السعر عند الاستفسار";
    else if (priceTouched) fields.price = String(value);
    if (stockValue !== null) fields.stock = stockValue;
    if (!Object.keys(fields).length) { say("مفيش حاجة تتغير.", "err"); return; }
    await commitCatalogueUpdate({ patches: [{ id: String(id), fields }] });
    /* The admin copy is the mirror: a failure there must not look like a failed save. */
    let warning = "";
    try { await setDoc(doc(db, "products", String(id)), fields, { merge: true }); }
    catch (error) { warning = "اتحفظ في المتجر، لكن نسخة قاعدة البيانات ما اتحدثتش."; }
    state.products = state.products.map(item => idOf(item) === String(id) ? Object.assign({}, item, fields) : item);
    closePriceSheet();
    const parts = [];
    if (fields.price === "السعر عند الاستفسار") parts.push("السعر بقى عند الاستفسار");
    else if (fields.price) parts.push("السعر بقى " + money(value) + " ج.م");
    if (stockValue !== null) parts.push("الكمية " + stockValue);
    toast(parts.join(" · "), warning ? "err" : "ok");
    render();
    if (warning) setTimeout(() => toast(warning, "err"), 3400);
  } catch (error) {
    say("تعذر حفظ السعر: " + (error && error.message ? error.message : "خطأ"), "err");
    if (button) { button.disabled = false; button.textContent = "حفظ السعر"; }
  }
}

/* One number for several products at once: the same patch path a single save uses, so the
   shop and the admin copy move together. Only what is on screen is touched. */
async function saveBulkStock(button) {
  const box = document.getElementById("bulkStock");
  const raw = String(box && box.value || "").replace(/[^0-9]/g, "");
  const value = Math.max(0, Math.floor(Number(raw)));
  if (raw === "" || !Number.isFinite(value)) { toast("اكتب كمية صحيحة.", "err"); return; }
  const rows = filtered();
  if (!rows.length) { toast("مفيش منتجات معروضة تحط عليها الكمية.", "err"); return; }
  /* What each row held before, so the same tap can be undone for half a minute. */
  const before = rows.map(row => ({ id: String(idOf(row)), stock: row.stock == null ? null : Number(row.stock) }));
  if (button) { button.disabled = true; button.textContent = "بيحفظ…"; }
  try {
    await commitCatalogueUpdate({ patches: rows.map(row => ({ id: String(idOf(row)), fields: { stock: value } })) });
    const ids = new Set(rows.map(row => String(idOf(row))));
    state.products = state.products.map(item => ids.has(String(idOf(item))) ? Object.assign({}, item, { stock: value }) : item);
    state.bulkUndo = { at: Date.now(), entries: before };
    toast("الكمية " + value + " اتحطت على " + rows.length + " منتج. عندك نص دقيقة ترجعها.", "ok");
    render();
    clearTimeout(saveBulkStock.timer);
    saveBulkStock.timer = setTimeout(() => {
      if (state.bulkUndo && Date.now() - state.bulkUndo.at >= 29000) {
        state.bulkUndo = null;
        if (!state.editor) render();
      }
    }, 31000);
  } catch (error) {
    toast("تعذر الحفظ: " + (error && error.message ? error.message : "خطأ"), "err");
    const node = document.getElementById("bulkStockSave");
    if (node) { node.disabled = false; node.textContent = "حفظ للكل (" + rows.length + ")"; }
  }
}

/* رجوع بضغطة واحدة: كل منتج يرجع لقيمته اللي كانت قبل «حفظ للكل». */
async function undoBulkStock(button) {
  const undo = state.bulkUndo;
  if (!undo || !undo.entries.length) return;
  if (button) { button.disabled = true; button.textContent = "بيرجع…"; }
  try {
    await commitCatalogueUpdate({ patches: undo.entries.map(entry => ({ id: entry.id, fields: { stock: entry.stock } })) });
    const map = new Map(undo.entries.map(entry => [entry.id, entry.stock]));
    state.products = state.products.map(item => map.has(String(idOf(item))) ? Object.assign({}, item, { stock: map.get(String(idOf(item))) }) : item);
    state.bulkUndo = null;
    clearTimeout(saveBulkStock.timer);
    toast("رجعت الكميات زي ما كانت.", "ok");
    render();
  } catch (error) {
    toast("تعذر الرجوع: " + (error && error.message ? error.message : "خطأ"), "err");
    const node = document.getElementById("bulkUndo");
    if (node) { node.disabled = false; node.textContent = "رجوع"; }
  }
}

/* ---------- the same name rule the storefront uses ----------
   A product name is shown whole. It is never clipped with "...": when the full name will
   not fit, the brand phrase goes (every card labels the brand on its own), then the text
   stops at a comma or a dash, or failing that at a word boundary, and a dangling word is
   dropped. This is the panel's copy of the rule in store.js and index.html, so a product
   reads the same in the panel and in the shop. */
const NAME_LIMIT = 50;
const NAME_DANGLING = new Set(["في", "من", "على", "مع", "إلى", "الى", "و", "أو", "او", "عن", "بفضل", "حتى", "تحت", "فوق", "التي", "الذي", "بشكل", "بجودة", "بأداء", "لأعمال", "للحصول", "للوصول", "وتديك", "عليه", "أقل", "بعد", "متعدد", "ومياه", "بكل", "عبر", "خلال", "يضمن", "توفر", "يمنح", "ثم"]);
function tidyPanelName(text) {
  const words = String(text == null ? "" : text).replace(/^[\s.،—–|:]+|[\s.،—–|:]+$/g, "").split(/\s+/);
  while (words.length && (NAME_DANGLING.has(words[words.length - 1]) || !/[\u0600-\u06FFA-Za-z0-9]/.test(words[words.length - 1]))) words.pop();
  return words.join(" ").replace(/^[\s.،—–|:]+|[\s.،—–|:]+$/g, "");
}
function panelProductName(value) {
  let text = String(value == null ? "" : value)
    .replace(/[\u200B-\u200F\u2060\uFEFF]/g, " ")
    .replace(/[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{2B00}-\u{2BFF}\u{FE0F}\u{200D}\u{20E3}\u{FFFD}]/gu, " ")
    .replace(/[\u{1F1E6}-\u{1F1FF}]/gu, " ")
    .replace(/\s*…\s*/g, "، ")
    .replace(/\s*\*+\s*/g, " ")
    .replace(/\s*\.\s*/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  text = text
    .replace(/\s+من\s+(?:شرك[هة]\s+)?\S+(?:\s+\S+)?\s+ال[\u0623\u0627]لماني[\u0647\u0629]/giu, " ")
    .replace(/\s+من\s+\S+\s+ال[\u0623\u0627]لماني[\u0647\u0629]/giu, " ")
    .replace(/\s+من\s+شرك[هة]\s+\S+\s*$/giu, "")
    .replace(/\s+من\s+[A-Za-z\u00C0-\u024F][\w.&\-\u00C0-\u024F]*\s*$/giu, "")
    .replace(/\s{2,}/g, " ")
    .trim();
  text = text.replace(/^.*?(?:يبقى لازم تجرّب|يبقى لازم تجرب)\s+/u, "");
  if (text.length <= NAME_LIMIT) return tidyPanelName(text);
  const separators = [];
  for (let index = 0; index < text.length; index++) if ("،—–|".indexOf(text.charAt(index)) >= 0) separators.push(index);
  for (let index = separators.length - 1; index >= 0; index--) {
    if (separators[index] > NAME_LIMIT) continue;
    const head = tidyPanelName(text.slice(0, separators[index]));
    if (head.length >= 28) return head;
    break;
  }
  let kept = "";
  for (const word of text.split(" ")) {
    const next = kept ? kept + " " + word : word;
    if (next.length > NAME_LIMIT) break;
    kept = next;
  }
  return tidyPanelName(kept) || tidyPanelName(text.slice(0, NAME_LIMIT));
}

function skeleton(count = 8) {
  return Array.from({ length: count }, () => '<div class="sk"><i class="th"></i><div><i class="l1"></i><i class="l2"></i><i class="l3"></i></div></div>').join("");
}
/* The brands bar: every brand that is actually in the catalogue, with how many
   products it has, pinned so it stays reachable while the list scrolls. Tapping a
   brand filters; tapping the same one again, or «كل الماركات», clears it. */
function brandChips() {
  const list = brandsWithCounts();
  if (!list.length) return "";
  const all = '<button class="chip brandchip' + (state.brand === "all" ? " is-on" : "") + '" type="button" data-brand="all">كل الماركات <b>' + state.products.length + "</b></button>";
  return all + list.map(brand => '<button class="chip brandchip' + (state.brand === brand.name ? " is-on" : "") + '" type="button" data-brand="' + esc(brand.name) + '">' + esc(brand.name) + " <b>" + brand.count + "</b></button>").join("");
}

/* اللستة بتترسم على دُفعات: 40 كارت الأول و«عرض المزيد» للباقي. 245 كارت مرة واحدة
   مع صورهم هو اللي كان بيوقّع التاب على الموبايل. */
const LIST_PAGE = 40;
function listHtml(rows) {
  if (!rows.length) return '<div class="empty"><b>مفيش نتائج</b>جرّب كلمة تانية أو اختار قسم مختلف.</div>';
  const limit = state.listLimit || LIST_PAGE;
  const shown = rows.slice(0, limit);
  let html = shown.map(productCard).join("");
  if (rows.length > shown.length) {
    html += '<button class="btn ghost wide listmore" type="button" id="listMore">عرض المزيد · باقي ' + (rows.length - shown.length) + ' منتج</button>';
  }
  return html;
}

function productsScreen() {
  const cats = categories();
  const rows = filtered();
  const total = state.products.length;
  const chips = ['<button class="chip' + (state.cat === "all" ? " is-on" : "") + '" type="button" data-cat="all">الكل <b>' + total + "</b></button>"]
    .concat(cats.map(cat => '<button class="chip' + (state.cat === cat.name ? " is-on" : "") + '" type="button" data-cat="' + esc(cat.name) + '">' + esc(cat.name) + " <b>" + cat.count + "</b></button>"))
    .join("");
  let body;
  if (!state.ready) body = skeleton();
  else if (state.error) body = '<div class="err">تعذر تحميل المنتجات (' + esc(state.error) + ').<br><button type="button" id="retryBtn">حاول تاني</button></div>';
  else if (!rows.length) body = '<div class="empty"><b>مفيش نتائج</b>جرّب كلمة تانية أو اختار قسم مختلف.</div>';
  else body = listHtml(rows);
  const meta = state.ready && !state.error
    ? "<span><strong>" + rows.length + "</strong>" + (rows.length === total ? " منتج" : " من " + total) + "</span>"
    : "<span>جارٍ التحميل…</span>";
  return '<section class="wrap">' +
    '<div class="screen-head"><h1>المنتجات</h1><p>كل منتجات المتجر: تعديل، سعر، كمية، وإضافة منتج جديد.</p></div>' +
    backupsEntry() +
    '<div class="listpin"><div class="search' + (state.q ? " has-value" : "") + '">' +
      '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="7" fill="none" stroke="currentColor" stroke-width="2"/><path d="m16.5 16.5 4 4" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>' +
      '<input id="q" type="search" inputmode="search" autocomplete="off" placeholder="ابحث باسم المنتج أو الماركة أو الكود" value="' + esc(state.q) + '">' +
      '<button class="clear" id="clearQ" type="button" aria-label="مسح البحث">✕</button></div>' +
    '<div class="brandbar" id="brandbar"><div class="brandbar-in">' + brandChips() + "</div></div>" +
    "</div>" +
    '<div class="chips" id="chips">' + chips + "</div>" +
    '<div class="chips" id="gapChips">' +
      '<button class="chip' + (state.gap === "all" ? " is-on" : "") + '" type="button" data-gap="all">كل المنتجات</button>' +
      '<button class="chip' + (state.gap === "noprice" ? " is-on" : "") + '" type="button" data-gap="noprice">من غير سعر <b>' + state.products.filter(item => priceOf(item).kind === "inquiry").length + "</b></button>" +
      '<button class="chip' + (state.gap === "noimage" ? " is-on" : "") + '" type="button" data-gap="noimage">من غير صورة <b>' + state.products.filter(item => !hasProductImage(item)).length + "</b></button>" +
      (sleepingProducts() ? '<button class="chip' + (state.gap === "sleeping" ? " is-on" : "") + '" type="button" data-gap="sleeping">نايمة <b>' + sleepingProducts().length + "</b></button>" : "") +
    "</div>" +
    '<div class="listmeta"><span>' + meta + '</span><label class="sortline">ترتيب <select id="productSort">' +
      '<option value="name"' + (state.sort === "name" ? " selected" : "") + '>الاسم</option>' +
      '<option value="price"' + (state.sort === "price" ? " selected" : "") + '>السعر</option>' +
      '<option value="stock"' + (state.sort === "stock" ? " selected" : "") + '>الكمية</option>' +
      '<option value="newest"' + (state.sort === "newest" ? " selected" : "") + '>الأحدث</option>' +
    '</select></label></div>' +
    '<div class="stockbulk" id="stockBulk">' +
      '<label for="bulkStock">الكمية للمنتجات المعروضة</label>' +
      '<input id="bulkStock" type="number" min="0" step="1" inputmode="numeric" value="" placeholder="—">' +
      '<button class="btn" id="bulkStockSave" type="button" disabled>حفظ للكل (' + rows.length + ')</button>' +
      (state.bulkUndo ? '<button class="btn ghost" id="bulkUndo" type="button">رجوع</button>' : '') +
    '</div>' +
    '<div class="plist" id="plist">' + body + "</div>" +
    '<div class="tab-primary"><button class="btn primary wide" id="addProduct" type="button">منتج جديد</button></div>' +
  "</section>";
}

/* ---------------- أسعار السوق ----------------
   سؤاله: القطعة دي بتتباع بكام بره؟ اللوحة بتسأل السيرفر، والسيرفر بيقرا صفحة المتجر ويرجّع
   اللي مكتوب فيها بالحرف. مفيش سعر من عندنا، ومفيش نتيجة معناها «مفيش نتيجة» بصراحة. */

/* الكلمة اللي بتتبعت للمتجر: الماركة والاسم والموديل، من غير زخرفة ولا إيموجي. */
function marketQueryFor(product) {
  const brand = String(product.brand || "").trim();
  const name = String(panelProductName(product.name || "") || "");
  const parts = [];
  const push = token => {
    const clean = String(token || "").trim();
    if (!clean || clean.length < 2) return;
    if (parts.some(existing => existing.toLowerCase() === clean.toLowerCase())) return;
    parts.push(clean);
  };
  push(brand);
  /* أكواد الموديل الأول: هي اللي بتفرّق القطعة عن اللي شبهها في المتاجر الأوروبية. */
  Array.from(dupModels(name)).forEach(push);
  /* بعدين الكلمات اللاتينية (أسماء الموديلات إنجليزي)، لأن المتاجر الأوروبية بتدور بيها. */
  (name.match(/[A-Za-z][A-Za-z0-9./-]*/g) || []).forEach(word => { if (parts.length < 7) push(word); });
  /* كلمات عربي في البحث بتضيّع النتيجة في المتاجر الأوروبية، فبنبعتها بس لما مفيش ولا كلمة لاتينية. */
  /* العربي بس لما مفيش ولا كلمة لاتينية خالص: ماركة لوحدها بتدور أحسن من ماركة وكلام عربي معاها. */
  if (!parts.length) {
    name.replace(/[^\u0600-\u06FF0-9\s]+/g, " ").trim().split(/\s+/).slice(0, 4).forEach(push);
  }
  return parts.join(" ").replace(/\s+/g, " ").slice(0, 110);
}
function marketKey(text) {
  return String(text || "").toLowerCase().replace(/[^\u0600-\u06FF0-9a-z]+/g, " ").trim();
}
/* نفس القطعة ولا حاجة شبهها؟ رقم موديل من اسمه لازم يكون ظاهر في عنوان النتيجة.
   model: نفس الموديل · brand: نفس الماركة بس موديل مختلف · other: ماركة تانية خالص. */
function marketMatch(product, item) {
  const title = marketKey(item.title);
  const models = Array.from(dupModels(String(product.name || ""))).map(marketKey)
    .filter(token => token.length > 2)
    /* رقم لوحده (400) مش موديل: لازم الكود يبقى فيه حروف وأرقام مع بعض، أو رقم طويل. */
    .filter(token => /[a-z]/.test(token) && /\d/.test(token) ? true : /\d{5,}/.test(token));
  if (models.some(token => title.indexOf(token) !== -1)) return "model";
  const brand = marketKey(product.brand || "");
  if (brand.length > 2 && title.indexOf(brand) !== -1) return "brand";
  return "other";
}
/* الترتيب اللي طلبه: نفس الموديل الأول، وبعدين المتجر الحقيقي قبل موقع مقارنة الأسعار،
   وبعدين الأرخص. موقع مقارنة أسعار ما يتقدّمش على متجر بيبيع القطعة بنفسه. */
const MARKET_MATCH_RANK = { model: 0, brand: 1, other: 2 };
const MARKET_KIND_RANK = { retailer: 0, aggregator: 1 };
function marketSort(items) {
  return items.slice().sort((a, b) =>
    (MARKET_MATCH_RANK[a.match] - MARKET_MATCH_RANK[b.match]) ||
    ((MARKET_KIND_RANK[a.kind] || 0) - (MARKET_KIND_RANK[b.kind] || 0)) ||
    (a.price - b.price));
}
function marketOwnPrice(product) {
  const price = priceOf(product);
  if (price.kind === "inquiry") return { kind: "inquiry", value: 0, text: "السعر عند الاستفسار" };
  const value = price.kind === "sale" ? price.after : price.base;
  return { kind: price.kind, value: value, text: money(value) + " ج.م" };
}
/* السعر زي ما المتجر الأوروبي كاتبه، وجنبه مقابل بالجنيه المصري بسعر الصرف الرسمي. */
function marketPriceText(item) {
  const symbol = item.currency === "GBP" ? "£" : "€";
  let amount = "";
  try {
    amount = new Intl.NumberFormat("de-DE", { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(Number(item.price) || 0);
  } catch (_) { amount = String(item.price || 0); }
  const egp = Number(item.priceEgp) > 0 ? money(item.priceEgp) + " ج.م" : "";
  return { main: amount + " " + symbol, egp: egp };
}
function marketSheetHtml(product) {
  const own = marketOwnPrice(product);
  return '<div class="psheet-backdrop" id="marketSheet">' +
    '<div class="psheet" role="dialog" aria-modal="true" aria-labelledby="marketSheetTitle">' +
      '<div class="psheet-head"><b id="marketSheetTitle">أسعار السوق</b><button class="psheet-x" type="button" data-market-close aria-label="إغلاق">✕</button></div>' +
      '<p class="psheet-name">' + esc(panelProductName(product.name)) + "</p>" +
      '<p class="psheet-now">سعرك: <b>' + esc(own.text) + "</b></p>" +
      '<div id="marketBody"><p class="status">بيدوّر…</p></div>' +
      '<p class="hint">الأرقام دي من صفحات متاجر أوروبية وقت البحث، باليورو، ومقابلها بالجنيه بسعر الصرف الرسمي. مفيش أي سعر من متجر مصري. افتح الرابط تشوف السعر بنفسك.</p>' +
    "</div></div>";
}
function marketResultsHtml(product, data) {
  const own = marketOwnPrice(product);
  const graded = marketSort((data.items || []).map(item => Object.assign({}, item, { match: marketMatch(product, item) })));
  const exact = graded.filter(item => item.match === "model");
  /* سطر الملخص بيتكلم عن أقرب حاجة ليها معنى: نفس الموديل، وإلا نفس الماركة، وإلا اللي فيها.
     من غير كده أرخص حاجة في الصفحة (قطعة غيار بـ1,83€) بتاخد السطر وتضلّل. */
  const sameBrand = graded.filter(item => item.match === "brand");
  const pool = exact.length ? exact : (sameBrand.length ? sameBrand : graded);
  let head = "";
  if (!pool.length) {
    const brand = String(product.brand || "").toLowerCase();
    const wuerth = brand.indexOf("wurth") !== -1 || brand.indexOf("würth") !== -1 || /w[uü]rth/i.test(String(product.name || ""));
    const answered = (data.noPriceSources || []);
    const refused = (data.blockedSources || []);
    head = '<div class="err"><b>مفيش سعر معلن لـ «' + esc(data.query) + '».</b><br>' +
      "دوّرت في " + esc((data.checkedShops || []).length ? String((data.checkedShops || []).length) + " متجر" : "المتاجر المعتمدة") +
      " ومفيش متجر نشر سعر للقطعة دي، ومش هخمّن رقم." +
      (wuerth ? "<br>منتج Würth: متجر Würth الألماني بيخفي كل سعر ورا تسجيل دخول التجار، وأغلب موزّعيه في ألمانيا زيهم — عشان كده منتج Würth غالبًا بيرجع من غير سعر معلن." : "") +
      (answered.length ? "<br>ردّوا من غير سعر: " + esc(answered.join(" · ")) : "") +
      (refused.length ? "<br>رفضوا البحث دلوقتي: " + esc(refused.join(" · ")) : "") +
      "</div>";
  } else {
    const cheapest = pool.reduce((best, item) => item.price < best.price ? item : best, pool[0]);
    /* المقارنة بسعرك بتتحسب بس لما يكون فيه نفس الموديل. منتج قريب سعره مش مقارنة عادلة،
       فبتتعرض كأقرب سعر ومكتوب جنبها إنها مش نفس القطعة. */
    const cheap = marketPriceText(cheapest);
    const cheapText = "<b>" + esc(cheap.main) + "</b>" + (cheap.egp ? " (" + esc(cheap.egp) + ")" : "") +
      (cheapest.vatAdded ? ' <span class="mkt-b vat">شامل الضريبة 19٪</span>' : "");
    let line;
    if (exact.length && own.value > 0 && cheapest.priceEgp > 0) {
      const diff = Math.round(((own.value - cheapest.priceEgp) / cheapest.priceEgp) * 100);
      const compare = diff >= 1 ? "سعرك أعلى " + Math.abs(diff) + "٪"
        : diff <= -1 ? "سعرك أقل " + Math.abs(diff) + "٪"
        : "سعرك زي أرخص نتيجة";
      line = "أرخص نفس الموديل: " + cheapText + " · " + esc(compare);
    } else if (exact.length) {
      line = "أرخص نفس الموديل: " + cheapText;
    } else if (cheapest.match === "brand") {
      line = "مفيش نفس الموديل — أقرب سعر من نفس الماركة (موديل مختلف): " + cheapText + " — مش نفس القطعة، فمش مقارنة بسعرك";
    } else {
      line = "مفيش نفس الموديل — أرخص سعر معروض ماركة تانية: " + cheapText + " — مش نفس القطعة، فمش مقارنة بسعرك";
    }
    const fx = data.fx && Number(data.fx.rate) > 0 ? "سعر اليورو النهاردة: " + Number(data.fx.rate).toFixed(2) + " ج.م" : "سعر الصرف مش راجع دلوقتي، فالسعر باليورو بس";
    head = '<div class="mkt-sum">' +
      '<b>' + (exact.length ? "نفس الموديل: " + exact.length + " نتيجة" : "مفيش نتيجة بنفس الموديل — دي منتجات قريبة") + "</b>" +
      "<span>" + line + "</span>" +
      '<span class="mkt-q">بحث: «' + esc(data.query) + "» في " + esc((data.sources || []).join(" · ") || "المتاجر المعتمدة") + " · " + esc(fx) + "</span>" +
      "</div>";
  }
  const rows = graded.map(item => {
    const badge = item.match === "model" ? '<span class="mkt-b same">نفس الموديل</span>'
      : item.match === "brand" ? '<span class="mkt-b brand">نفس الماركة — موديل مختلف</span>'
      : '<span class="mkt-b other">ماركة تانية — مش نفس القطعة</span>';
    const kindTag = item.kind === "aggregator" ? '<span class="mkt-b">مقارنة أسعار</span>' : "";
    const vatTag = item.vatAdded ? '<span class="mkt-b vat">شامل الضريبة 19٪</span>' : "";
    const shown = marketPriceText(item);
    return '<a class="mkt-row" href="' + esc(item.url) + '" target="_blank" rel="noopener">' +
      '<span class="mkt-main"><b>' + esc(String(item.title || "").slice(0, 96)) + "</b>" +
        "<small>" + esc(item.shop || "") + badge + kindTag + "</small></span>" +
      '<b class="mkt-price">' + esc(shown.main) + (shown.egp ? "<small>≈ " + esc(shown.egp) + "</small>" : "") + vatTag + "</b>" +
      "</a>";
  }).join("");
  return head + (rows ? '<div class="mkt-list">' + rows + "</div>" : "") +
    '<label class="flabel" for="marketQ">دوّر بكلمة تانية</label>' +
    '<input class="finput" id="marketQ" value="' + esc(data.query || "") + '">' +
    '<div class="psheet-actions" style="display:grid;grid-template-columns:1fr 1fr;gap:8px">' +
      '<button class="btn ghost wide" type="button" data-market-search="' + esc(idOf(product)) + '">دوّر تاني</button>' +
      '<button class="btn ghost wide" type="button" data-market-refresh="' + esc(idOf(product)) + '">حدّث النتائج</button>' +
    "</div>";
}
/* الاسم عربي ومفيش موديل لاتيني: البحث بمجرد الماركة بيرجّع كلام مالوش علاقة مرتّب بالسعر،
   وده أسوأ من إننا نسأله. بنسأله رقم القطعة وبندور بيه. */
function marketNeedsModel(product) {
  const name = String(panelProductName(product.name || "") || "");
  const brand = String(product.brand || "").trim();
  const latin = name.match(/[A-Za-z][A-Za-z0-9./-]{1,}/g) || [];
  const flat = text => String(text || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();
  const beyondBrand = latin.filter(word => flat(word) !== flat(brand));
  return !beyondBrand.length;
}
function marketAskHtml(product) {
  return '<div class="mkt-ask"><b>الاسم عربي ومفيش موديل — اكتب رقم القطعة</b>' +
    '<p class="hint">بمجرد الماركة المتاجر بترجّع حاجات مالهاش علاقة، وأرقام مرتّبة بالسعر مش مقارنة. اكتب رقم القطعة أو الموديل اللي مكتوب على العلبة.</p>' +
    '<label class="flabel" for="marketQ">رقم القطعة</label>' +
    '<input class="finput" id="marketQ" placeholder="مثال: 87 01 250" dir="ltr">' +
    '<div class="psheet-actions"><button class="btn primary wide" type="button" data-market-search="' + esc(idOf(product)) + '">دوّر بالرقم ده</button></div></div>';
}
async function loadMarket(id, options) {
  const product = state.products.find(item => idOf(item) === String(id));
  const body = document.getElementById("marketBody");
  if (!product || !body) return;
  if (!(options && options.query) && marketNeedsModel(product)) { body.innerHTML = marketAskHtml(product); return; }
  const query = String((options && options.query) || marketQueryFor(product) || "").trim();
  if (query.length < 3) { body.innerHTML = marketAskHtml(product); return; }
  body.innerHTML = '<p class="status">بيدوّر على «' + esc(query) + '»…</p>';
  try {
    const response = await fetchWithTimeout("/api/admin/market?q=" + encodeURIComponent(query) + (options && options.force ? "&force=1" : ""),
      { headers: { authorization: "Bearer " + await token() } }, 25000);
    if (!response.ok) throw new Error("HTTP " + response.status);
    const data = await response.json();
    body.innerHTML = marketResultsHtml(product, data);
  } catch (error) {
    body.innerHTML = '<div class="err">تعذر جلب أسعار السوق (' + esc(error && error.message ? error.message : "خطأ") + ').<br>' +
      '<button class="btn ghost small" type="button" data-market-refresh="' + esc(idOf(product)) + '">حاول تاني</button></div>';
  }
}
function openMarketSheet(id) {
  /* الباب الوحيد للشاشة دي: لو الزرار مش موجود، الشاشة مش بتتفتح من أي مكان تاني. */
  if (!MARKET_PRICES_ENABLED) return;
  const product = state.products.find(item => idOf(item) === String(id));
  if (!product) return;
  closeMarketSheet();
  document.body.insertAdjacentHTML("beforeend", marketSheetHtml(product));
  const sheet = document.getElementById("marketSheet");
  if (!sheet) return;
  /* الشيت بيتحط على الصفحة نفسها مش جوه اللوحة، فبياخد ضغطاته بنفسه. */
  sheet.addEventListener("click", event => {
    if (event.target === sheet || event.target.closest("[data-market-close]")) { closeMarketSheet(); return; }
    const search = event.target.closest("[data-market-search]");
    if (search) { const box = document.getElementById("marketQ"); loadMarket(search.dataset.marketSearch, { query: String(box && box.value || "") }); return; }
    const refresh = event.target.closest("[data-market-refresh]");
    if (refresh) { loadMarket(refresh.dataset.marketRefresh, { force: true }); return; }
  });
  loadMarket(id);
}
function closeMarketSheet() {
  const sheet = document.getElementById("marketSheet");
  if (sheet) sheet.remove();
}

/* ---------------- product editor ---------------- */

/* The warning he sees before a duplicate would be published: what already exists, why it
   matched, and the three ways out. Nothing has been written at this point. */
function dupWarning(editor) {
  const duplicates = editor && editor.duplicates;
  if (!duplicates || !duplicates.length) return "";
  const rows = duplicates.map(entry => {
    const product = entry.product;
    const price = priceOf(product);
    const priceText = price.kind === "inquiry" ? "عند الاستفسار" : money(price.base) + " ج.م";
    const models = Array.from(dupModels(product.name)).slice(0, 2).join(" · ");
    const live = !product.hiddenFromStore;
    return '<div class="dup-row">' +
      '<div class="dup-main">' +
        '<b>' + esc(String(product.name || "").slice(0, 70)) + "</b>" +
        '<span class="dup-meta">' + [product.brand ? esc(String(product.brand).slice(0, 20)) : "", models ? esc(models) : "", priceText].filter(Boolean).join(" · ") + "</span>" +
        '<span class="dup-why">' + esc(entry.reasons.join(" · ")) + "</span>" +
        '<span class="dup-badge ' + (live ? "is-live" : "is-hidden") + '">' + (live ? "ظاهر في المتجر" : "مخفي من المتجر") + "</span>" +
      "</div>" +
      '<div class="dup-actions">' +
        '<button class="btn ghost small" type="button" data-dup-open="' + esc(idOf(product)) + '">افتحه وعدّله</button>' +
        '<button class="btn ghost small" type="button" data-dup-price="' + esc(idOf(product)) + '">حدّث سعره</button>' +
      "</div></div>";
  }).join("");
  return '<div class="card-block dup-warn" id="dupWarn">' +
    '<h2>المنتج ده موجود بالفعل</h2>' +
    '<p class="hint">لقيت منتج قريب من اللي بتضيفه. راجعه قبل النشر عشان مايبقاش عندك نسختين. مفيش حاجة اتنشرت لحد دلوقتي.</p>' +
    '<div class="dup-list">' + rows + "</div>" +
    '<button class="btn primary wide" type="button" data-dup-publish>انشر برغم كده (منتج مختلف)</button>' +
  "</div>";
}

function editorScreen() {
  const editor = state.editor;
  if (!editor) return "";
  const product = editor.product || {};
  const isNew = !editor.id;
  const catOptions = categories().map(cat => cat.name);
  if (product.cat && !catOptions.includes(String(product.cat))) catOptions.push(String(product.cat));
  const brandList = brands();
  const imageIds = editor.images || [];
  const thumbs = imageIds.map((id, index) =>
    '<div class="thumb" data-main-image="' + esc(id) + '" title="اضغط تخليها الرئيسية"><img src="' + esc(imageFor({ imageIds: [id], imageId: id })) + '" alt="" onerror="this.src=\'' + PLACEHOLDER + '\'">' +
    '<button type="button" class="thumb-x" data-drop-image="' + esc(id) + '" aria-label="مسح الصورة">✕</button>' +
    (index === 0 ? '<span class="thumb-main">الرئيسية</span>' : '<span class="thumb-make">خليها الرئيسية</span>') + "</div>").join("");
  const newThumbs = (editor.files || []).map((file, index) =>
    '<div class="thumb new" data-main-file="' + index + '" title="اضغط تخليها الرئيسية"><img src="' + esc(editor.previewUrls[index] || PLACEHOLDER) + '" alt="">' +
    '<button type="button" class="thumb-x" data-drop-file="' + index + '" aria-label="مسح الصورة">✕</button>' +
    (index === 0 && !imageIds.length ? '<span class="thumb-main">الرئيسية</span>' : "") + "</div>").join("");
  const percent = Math.max(0, Math.min(90, Number(product.discountPercent) || 0));
  const preview = priceOf({ price: product.price, discountPercent: percent });

  return '<section class="wrap editor">' +
    '<div class="editor-head">' +
      '<button class="back" type="button" id="closeEditor" aria-label="رجوع للوحة"><span aria-hidden="true">‹</span><b>رجوع</b></button>' +
      '<h1>' + (isNew ? "منتج جديد" : "تعديل المنتج") + "</h1>" +
      (isNew ? "" : googleSearchLink(product, "btn ghost small")) +
      '<button class="btn ghost small" type="button" data-fx-open>حوّل سعر</button>' +
      (isNew ? "" : '<button class="danger-text" type="button" id="deleteProduct">حذف</button>') +
    "</div>" +
    /* A fixed twin of that button: it appears the moment the header scrolls out of view,
       so the way back is on screen at any scroll position, whatever the page's layout does. */
    '<button class="back-fab" type="button" id="backFab" aria-label="رجوع للوحة"><span aria-hidden="true">‹</span><b>رجوع</b></button>' +

    dupWarning(editor) +
    '<div class="editor-cols">' +
      '<nav class="step-rail" aria-label="أقسام المنتج">' +
        ["data|البيانات", "price|السعر والكمية", "images|الصور", "video|الفيديو", "desc|الوصف", "vis|الظهور"]
          .map((pair, index) => { const [block, label] = pair.split("|");
            return '<button type="button" class="step" data-step="' + block + '"><b>' + (index + 1) + "</b><span>" + label + "</span></button>"; }).join("") +
      "</nav>" +
      '<div class="form-col' + (isNew ? " is-new" : "") + '">' +
    '<div class="card-block import-card" data-block="import">' +
      '<h2>جيب البيانات من لينك</h2>' +
      '<p class="hint">حط لينك صفحة المنتج من أي متجر، أو لينك ملف PDF (كتالوج أو داتاشيت)، وهنجيب الاسم ورقم القطعة والصور والوصف والمواصفات ونحطهم في الخانات الفاضية بس. اللي كتبته بنفسك مش بيتغير. ملف الـPDF بيترجم كمان: العربي بيتحط في الخانات، والأصل بتلاقيه تحت.</p>' +
      '<p class="hint">افتح صفحة المنتج في المتصفح، اضغط Ctrl+A بعدين Ctrl+C، والصقها تحت. أو حط اللينك على طول لو الصفحة بتفتح.</p>' +
      '<label class="flabel" for="impUrl">رابط المنتج أو ملف PDF</label>' +
      '<input class="finput ltr" id="impUrl" dir="ltr" inputmode="url" autocomplete="off" placeholder="https://..." value="' + esc(editor.url || "") + '">' +
      '<label class="flabel" for="impPaste">أو الصق صفحة المنتج</label>' +
      '<textarea class="finput" id="impPaste" rows="3" placeholder="الصق هنا بالـ Ctrl+V"></textarea>' +
      '<div class="import-actions">' +
        '<button class="btn ghost" id="importBtn" type="button">هات البيانات</button>' +
        '<button class="btn ghost" id="translateBtn" type="button">ترجم للعربي</button>' +
      '</div>' +
      '<p class="status" id="importStatus"></p>' +
      (editor.imported.length ? '<div class="imp-imgs">' + editor.imported.map((src, index) =>
        '<button type="button" class="imp-img' + (editor.imageUrl === src ? " picked" : "") + '" data-imp-img="' + index + '"><img src="' + esc(src) + '" alt="" loading="lazy"></button>').join("") + "</div>" : "") +
      (editor.original ? '<button class="linkbtn" type="button" id="showOriginal">شوف النص الأصلي قبل الترجمة</button>' +
        '<pre class="orig hidden" id="originalBox">' + esc(editor.original) + "</pre>" : "") +
      (editor.translatedText ? '<button class="linkbtn" type="button" id="showTranslated">شوف الترجمة العربية</button>' +
        '<pre class="orig hidden" id="translatedBox">' + esc(editor.translatedText) + "</pre>" : "") +
    "</div>" +

    '<div class="card-block" data-block="images"><h2>الصور</h2>' +
      '<div class="thumbs">' + thumbs + newThumbs +
        '<label class="thumb add"><input id="imageInput" type="file" accept="image/*" multiple hidden><span>+</span><small>إضافة صور</small></label>' +
        '<button type="button" class="thumb add paste-thumb" id="imagePaste"><span aria-hidden="true">⧉</span><small>الصق صورة</small></button>' +
      "</div><p class=\"hint\">الصق صورة من فيسبوك أو من الشاشة (Ctrl+V) وهي بتنزل هنا على طول، من غير ما تختار ملف. أول صورة هي اللي تظهر في المتجر، واضغط على أي صورة تخليها الرئيسية. لحد 8 صور.</p></div>" +
    videoCard(product, editor) +

    '<div class="card-block" data-block="data"><h2>البيانات</h2>' +
      '<label class="flabel" for="eName">اسم المنتج</label>' +
      '<textarea class="finput" id="eName" rows="2" placeholder="اسم واضح للمنتج">' + esc(product.name || "") + "</textarea>" +
      '<div class="grid2">' +
        '<div><label class="flabel" for="eBrand">الماركة</label><input class="finput" id="eBrand" list="brandList" value="' + esc(product.brand || "") + '" placeholder="WÜRTH">' +
          '<datalist id="brandList">' + brandList.map(brand => '<option value="' + esc(brand) + '">').join("") + "</datalist>" +
          '<p class="brand-auto" id="brandAuto" hidden></p></div>' +
        '<div><label class="flabel" for="eCat">القسم</label><select class="finput" id="eCat">' +
          '<option value="">بدون قسم</option>' + catOptions.map(cat => '<option value="' + esc(cat) + '"' + (String(product.cat || "") === cat ? " selected" : "") + ">" + esc(cat) + (editor.newCategory === cat ? " (قسم جديد)" : "") + "</option>").join("") +
        "</select></div>" +
      "</div>" +
      '<div><label class="flabel" for="eCondition">حالة المنتج</label><select class="finput" id="eCondition">' +
        CONDITION_OPTIONS.map(option => '<option value="' + esc(option.value) + '"' + (conditionValue(product, editor) === option.value ? " selected" : "") + ">" + esc(option.label) + "</option>").join("") +
      '</select><p class="hint">بتظهر شيب صغير جنب السعر في صفحة المنتج. «بدون» معناها مفيش شيب.</p></div>' +
    "</div>" +

    '<details class="card-block fold logo-card"><summary>لوجو الماركة</summary>' +
      '<p class="hint">اللوجو بيتحفظ للماركة نفسها، فكل منتجاتها بتاخده. أفضل نتيجة بصورة بخلفية شفافة PNG.</p>' +
      '<div class="logo-row">' +
        '<div class="logo-box"><img id="logoPreview" alt="" src="' + esc(logoPreviewSrc(product.brand)) + '" onerror="this.style.display=\'none\'"></div>' +
        '<div class="logo-side">' +
          '<label class="btn ghost small" for="logoInput">اختر صورة اللوجو</label>' +
          '<input id="logoInput" type="file" accept="image/png,image/webp,image/jpeg" hidden>' +
          '<small class="hint" id="logoHint">' + (logoPreviewSrc(product.brand) ? "فيه لوجو محفوظ للماركة دي." : "مفيش لوجو محفوظ للماركة دي لسه.") + "</small>" +
        "</div>" +
      "</div>" +
      '<label class="flabel" for="logoScale">حجم اللوجو في الشريط: <b id="logoScaleValue">34</b> px</label>' +
      '<input class="range" id="logoScale" type="range" min="16" max="100" step="1" value="34">' +
      '<button class="btn ghost wide" id="saveLogo" type="button">حفظ اللوجو</button>' +
      '<p class="status" id="logoStatus"></p>' +
    "</details>" +

    '<div class="card-block" data-block="price"><h2>السعر والكمية</h2>' +
      '<label class="switch"><input type="checkbox" id="eInquiry"' + (product.price && digits(product.price) ? "" : " checked") + '><span></span><b>سعر عند الاستفسار</b></label>' +
      '<p class="hint">لما يكون مفعّل، السعر مش بيظهر في المتجر: الكارت وصفحة المنتج بيقولوا «السعر عند الاستفسار»، وزر الطلب بيبقى «اسأل عن السعر» بدل ما يتحسب بسعر قديم.</p>' +
      '<div class="grid2">' +
        '<div><label class="flabel" for="ePrice">السعر (ج.م)</label><input class="finput" id="ePrice" inputmode="numeric" value="' + esc(product.price && digits(product.price) ? String(digits(product.price)) : "") + '" placeholder="اكتب السعر بالجنيه"></div>' +
        '<div><label class="flabel" for="eStock">الكمية</label><input class="finput" id="eStock" inputmode="numeric" value="' + esc(product.stock == null ? "" : product.stock) + '" placeholder="فاضي = غير محدد"></div>' +
      "</div>" +
      '<label class="flabel" for="eDiscount">نسبة الخصم: <b id="eDiscountValue">' + percent + "%</b></label>" +
      '<input class="range" id="eDiscount" type="range" min="0" max="90" step="1" value="' + percent + '">' +
      '<div class="price-preview" id="pricePreview">' + previewHtml(preview) + "</div>" + intlPriceBlock(product) + "</div>" +

    '<div class="card-block" data-block="desc"><h2>الوصف والمواصفات</h2>' +
      '<label class="flabel" for="eDesc">الوصف</label>' +
      '<textarea class="finput" id="eDesc" rows="5" placeholder="اكتب وصف المنتج">' + esc(product.desc || "") + "</textarea>" +
      '<label class="flabel" for="eSpecs">المواصفات</label>' +
      '<textarea class="finput" id="eSpecs" rows="3" placeholder="كل مواصفة في سطر">' + esc(product.specs || "") + "</textarea>" +
      /* الرقم اللي بيتعرف بيه المنتج بره المتجر: رقم المصنع والباركود الدولي.
         الاتنين اختياريين، ولو فاضيين مفيش حاجة بتظهر على صفحة المنتج. */
      '<div class="num-fields">' +
        '<label class="flabel" for="ePartNumber">رقم المصنع (Part number)</label>' +
        '<input class="finput" id="ePartNumber" dir="ltr" placeholder="مثال: 071461 12" value="' + esc(product.partNumber || "") + '">' +
        '<label class="flabel" for="eEan">الباركود الدولي (EAN)</label>' +
        '<input class="finput" id="eEan" dir="ltr" inputmode="numeric" placeholder="13 رقم" maxlength="13" value="' + esc(product.ean || "") + '">' +
        '<div class="num-hint">الأرقام دي بتظهر للعميل كشرائح تحت اسم المنتج، وبتساعد جوجل يعرف المنتج برقمه.</div>' +
      "</div></div>" +

    '<div class="card-block" data-block="vis"><h2>الظهور</h2>' +
      '<label class="flabel">حالة التوفر</label>' +
      '<div class="avail-pick" id="eAvailPick">' +
        '<button type="button" class="avail-btn" data-avail="available">متاح</button>' +
        '<button type="button" class="avail-btn" data-avail="unavailable">غير متاح</button>' +
      "</div>" +
      '<p class="hint">«غير متاح» بيسيب المنتج ظاهر في المتجر لكن بيمنع طلبه: شارة «غير متاح» على الكارت وفي صفحته، وزر الطلب بيقف.</p>' +
      '<label class="switch"><input type="checkbox" id="eVisible"' + (product.hiddenFromStore ? "" : " checked") + '><span></span><b>ظاهر في المتجر</b></label>' +
      '<label class="switch"><input type="checkbox" id="eFeatured"' + (product.featured ? " checked" : "") + '><span></span><b>منتج مميز</b></label>' +
    "</div>" +

    '<div class="card-block" data-block="bw"><h2>عادة ما يتم شراؤه معًا</h2>' +
      '<p class="hint">اختار لحد منتجين يظهروا جنب المنتج ده في صفحته، بعلامة اختيار وإجمالي وزر واحد يضيفهم للسلة. من غير اختيار، الموقع بيجيب منتجات نفس الفكرة تلقائيًا.</p>' +
      '<div class="bw-head"><span>المختار</span><b id="bwCount">0 من 2</b></div>' +
      '<div class="bw-picked" id="bwPicked"></div>' +
      '<input class="finput" id="bwSearch" type="search" autocomplete="off" placeholder="ابحث باسم المنتج أو الماركة">' +
      '<div class="bw-list" id="bwList"></div>' +
      '<p class="status" id="bwStatus"></p>' +
    "</div>" +

    '<div class="leave-ask" id="leaveAsk" hidden><p>فيه تعديلات لسه متحفظتش.</p>' +
      '<div class="leave-ask-row"><button class="btn ghost" type="button" id="leaveStay">كمّل</button>' +
      '<button class="btn danger" type="button" id="leaveGo">سيب التعديل</button></div></div>' +
    '<div class="save-dock" id="saveDock"><button class="btn primary wide" id="saveProduct" type="button">' +
      (isNew ? "إضافة المنتج" : "حفظ التعديلات") + '<i class="save-dot" id="saveDot" hidden aria-hidden="true"></i></button></div>' +
    '<p class="quota-note" id="quotaNote" hidden></p>' +
    '<p class="status" id="editorStatus"></p>' +
    "</div>" +
    '<aside class="preview-col">' + previewCard(product, editor) +
      '<button class="btn ghost wide" type="button" id="openPreview">معاينة زي الزبون</button>' +
      '<p class="hint">بتفتح صفحة المنتج الحقيقية بكل اللي في الخانات دلوقتي، من غير حفظ. أي تعديل هناك بيرجع هنا.</p>' +
    "</aside>" +
    "</div>" +
  "</section>";
}
/* ---------------- فيديو المنتج ----------------
   اللوحة بتقرا اسم المنتج والماركة ورقم القطعة، وبتسأل السيرفر يجيب فيديو من يوتيوب.
   الفيديو بيظهر هنا كنُص معاينة، ومش بيتنشر على صفحة المنتج غير لما هو يعتمده. */
function videoEmbedUrl(url) {
  const id = (String(url || "").match(/(?:v=|youtu\.be\/|embed\/)([A-Za-z0-9_-]{6,})/) || [])[1] || "";
  return id ? "https://www.youtube-nocookie.com/embed/" + id + "?rel=0" : "";
}
function videoQueryFor(product, override) {
  if (override !== undefined && override !== null) return String(override);
  const brand = String(product.brand || "").trim();
  const part = String(product.partNumber || "").trim();
  const hay = [product.name, product.specs, product.desc].filter(Boolean).join(" ");
  /* رقم القطعة أو موديل لاتيني هو أقوى كلمة في البحث؛ الاسم العربي لوحده بيجيب نتائج بعيدة. */
  const latin = String((hay.match(/\b[A-Z]{1,5}[\s-]?\d{2,}[\w\s./-]{0,12}/) || [])[0] || "")
    .replace(/https?:?/gi, " ").replace(/\s+/g, " ").trim();
  const bits = [brand, part, latin].map(value => String(value || "").trim()).filter(Boolean);
  /* مفيش رقم ولا موديل لاتيني؟ الاسم العربي بيدخل البحث، وأول نتيجة بتتعرض معاينة برضه. */
  if (!part && !latin) {
    const words = String(product.name || "").replace(/[\u064B-\u0652]/g, "").split(/\s+/).filter(Boolean).slice(0, 7).join(" ");
    if (words) bits.push(words);
  }
  const query = bits.join(" ").replace(/\s+/g, " ").trim();
  return query || String(product.name || "").trim();
}
function videoLooksExact(query, candidate) {
  const tokens = String(query || "").toLowerCase().match(/[a-z0-9]{3,}/g) || [];
  if (!tokens.length) return false;
  const hay = (String(candidate.title || "") + " " + String(candidate.channel || "")).toLowerCase();
  return tokens.every(token => hay.indexOf(token) !== -1);
}
function videoPlayerHtml(video) {
  const src = String((video && video.embedUrl) || "").trim() || videoEmbedUrl(video && video.url);
  if (!src) return "";
  return '<div class="vframe"><iframe src="' + esc(src) + '" title="' + esc(String(video.title || "فيديو المنتج")) +
    '" loading="lazy" allow="accelerometer; encrypted-media; gyroscope; picture-in-picture" allowfullscreen></iframe></div>';
}
/* لينك جاهز: بنعرضه زي ما هيظهر على صفحة المنتج بالظبط — لاعب لو المنصة بتسمح،
   ولو لأ: صورتها ولينك يفتحها بره، مكتوب عليه إنها مش بتشتغل جوه الصفحة. */
function videoLinkPreview(editor) {
  const link = editor.videoLink || null;
  if (!link) return "";
  const label = link.platformLabel || "الموقع";
  const head = '<div class="vmeta"><b>' + esc(link.title || link.url) + '</b><span>' + esc(label) + "</span></div>";
  if (link.embeddable && link.embedUrl) {
    return '<div class="vprev is-link"><span class="vtag">من ' + esc(label) + "</span>" +
      '<div class="vframe"><iframe src="' + esc(link.embedUrl) + '" title="' + esc(link.title || "فيديو المنتج") + '" loading="lazy" allow="accelerometer; clipboard-write; encrypted-media; gyroscope; picture-in-picture; fullscreen" allowfullscreen></iframe></div>' +
      head +
      '<div class="vrow"><span class="vbadge ok">هيتحط جوه صفحة المنتج زي ما هو</span>' +
      '<button class="btn primary small" type="button" data-video-link-approve="1">اعتمد اللينك ده</button></div></div>';
  }
  return '<div class="vprev is-link"><span class="vtag warn">مش بيتعرض جوه الصفحة</span>' +
    (link.thumbnail ? '<a class="vthumb" href="' + esc(link.url) + '" target="_blank" rel="noopener"><img src="' + esc(link.thumbnail) + '" alt="' + esc(link.title || "") + '" loading="lazy"></a>' : "") +
    head +
    '<p class="hint">' + (/(?:^|\.)tiktok\.com/i.test(String(link.url || "")) && !link.videoId
      ? "اللينك القصير بتاع تيك توك مش بيتقري من السيرفر. افتح الفيديو في تيك توك، اختار «نسخ اللينك» الكامل اللي فيه ‎/video/‎، والصقه هنا — ده بيشتغل على طول."
      : "الموقع ده مش بيسمح إن الفيديو يشتغل جوه صفحتنا. هنعرض صورته ولينك يفتحه في تاب جديد — أحسن من صندوق فاضي.") + "</p>" +
    '<div class="vrow"><a class="btn ghost small" href="' + esc(link.url) + '" target="_blank" rel="noopener">افتح اللينك</a>' +
    '<button class="btn primary small" type="button" data-video-link-approve="1">اعتمد الصورة واللينك</button></div></div>';
}
/* نفس سؤال أسعار السوق: الاسم عربي ومفيش موديل لاتيني، فالبحث بالعربي في يوتيوب وديلي موشن
   بيرجّع صفر. بنسأله رقم القطعة الأول، ولينك اللزق تحت متاح برضه. */
function sameWord(a, b) {
  const flat = text => String(text || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();
  return flat(a) === flat(b);
}
function videoNeedsModel(product) {
  const name = String(panelProductName(product.name || "") || "");
  const brand = String(product.brand || "").trim();
  const latin = name.match(/[A-Za-z][A-Za-z0-9./-]{1,}/g) || [];
  return !latin.filter(word => !sameWord(word, brand)).length;
}
/* السعر العالمي: من سحب الـ158 صف. الرقم والجار اللي نشره بنفسه، ومفيش تخمين. وقراره
   (وافقت / رفضت) بيتسجل على المنتج نفسه، مش زرار بيخفي الكلام. */
function intlPriceBlock(product) {
  const table = state.intlPrices || {};
  const row = table[String(idOf(product))];
  const decision = product.intlDecision || null;
  if (!row && !decision) return "";
  const egp = row && row.egp ? money(row.egp) + " ج.م" : "";
  const head = row
    ? '<div class="intl-row"><b>' + esc(row.price) + "</b>" + (egp ? '<span>≈ ' + esc(egp) + "</span>" : "") +
      '<span class="intl-shop">من ' + esc(row.shop || "متجر أوروبي") + "</span></div>" +
      (row.note ? '<p class="hint">' + esc(row.note) + "</p>" : "")
    : '<p class="hint">مفيش سعر عالمي مسجل للمنتج ده في السحب.</p>';
  const decided = decision
    ? '<p class="intl-decided ' + (decision.state === "accepted" ? "ok" : "no") + '">' +
        (decision.state === "accepted" ? "وافقت على السعر العالمي" : "رفضت السعر العالمي") +
        (decision.price ? " (" + esc(decision.price) + ")" : "") +
        (decision.at ? " · " + esc(new Date(decision.at).toLocaleDateString("ar-EG-u-nu-latn")) : "") +
      "</p>"
    : "";
  return '<div class="intl-box"><h3>السعر العالمي</h3>' + head + decided +
    (row ? '<div class="intl-actions">' +
      '<button class="btn ' + (decision && decision.state === "accepted" ? "primary" : "ghost") + ' small" type="button" data-intl="accepted">أوافق على السعر ده</button>' +
      '<button class="btn ' + (decision && decision.state === "rejected" ? "danger" : "ghost") + ' small" type="button" data-intl="rejected">أرفضه</button>' +
    "</div>" : "") +
    '<p class="hint">المصدر: أسعار المتاجر الأوروبية اللي اتسحبت في 14 ديسمبر 2026. القرار بيتسجل على المنتج.</p></div>';
}

function videoCard(product, editor) {
  const approved = editor.video || null;
  const candidates = Array.isArray(editor.videoCandidates) ? editor.videoCandidates : [];
  const busy = !!editor.videoBusy;
  const error = editor.videoError || "";
  const query = editor.videoQuery !== undefined ? editor.videoQuery : videoQueryFor(product);
  const candidateHtml = candidates.map((candidate, index) =>
    '<div class="vprev"><span class="vtag">' + (candidate.platformLabel ? candidate.platformLabel + " · " : "") + (index === 0 ? "الاقتراح الأول" : "بديل " + index) + "</span>" +
      videoPlayerHtml(candidate) +
      '<div class="vmeta"><b>' + esc(candidate.title) + "</b>" + (candidate.channel ? "<span>قناة " + esc(candidate.channel) + "</span>" : "") + "</div>" +
      '<div class="vrow"><span class="vbadge ' + (candidate.exact ? "ok" : "warn") + '">' + (candidate.exact ? "مطابق للقطعة" : "مش متأكد إنه نفس القطعة — راجعه") + "</span>" +
        '<button class="btn primary small" type="button" data-video-approve="' + index + '">اعتمد الفيديو ده</button></div>' +
    "</div>").join("");
  return '<div class="card-block" data-block="video"><h2>فيديو</h2>' +
    '<p class="hint">بنقرا اسم المنتج والماركة ورقم القطعة وندور على فيديو من قناة الشركة. الفيديو مش بيظهر على صفحة المنتج غير لما تعتمده.</p>' +
    (approved
      ? (videoPlayerHtml(approved)
        ? '<div class="vprev is-live"><span class="vtag live">المنشور دلوقتي</span>' + videoPlayerHtml(approved) +
            '<div class="vmeta"><b>' + esc(approved.title || "") + "</b>" + (approved.channel ? "<span>" + esc(approved.channel) + "</span>" : "") + "</div>" +
            '<div class="vrow"><span class="vbadge live">ظاهر على صفحة المنتج</span>' +
            '<button class="btn ghost small" type="button" data-video-remove="1">شيل الفيديو</button></div></div>'
        /* محفوظ بس مش بيتعرض: بنقولها بصراحة بدل ما نعلّق علامة خضراء على حاجة فاضية. */
        : '<div class="vprev is-broken"><span class="vtag warn">الفيديو المحفوظ مش بيتعرض</span>' +
            '<p class="hint">اللينك المحفوظ للمنتج ده هو <bdi dir="ltr">' + esc(String(approved.url || "")) + '</bdi> والموقع مش بيسمح إنه يشتغل جوه صفحتنا، ومفيش صورة محفوظة له. يعني الصفحة بتطلع من غير فيديو دلوقتي.</p>' +
            '<div class="vrow"><button class="btn primary small" type="button" data-video-repair="1">صلّح العرض</button>' +
            '<a class="btn ghost small" href="' + esc(String(approved.url || "")) + '" target="_blank" rel="noopener">افتح اللينك</a>' +
            '<button class="btn ghost small" type="button" data-video-remove="1">شيل الفيديو</button></div></div>')
      : '<p class="vbadge draft">معاينة — مفيش فيديو على صفحة المنتج لحد ما تعتمد</p>') +
    '<div class="vlink">' +
      '<label class="flabel" for="videoUrl">أو الصق لينك الفيديو</label>' +
      '<div class="vlinkrow"><input class="finput" id="videoUrl" type="url" inputmode="url" dir="ltr" placeholder="https://..." value="' + esc(editor.videoUrl || "") + '">' +
      '<button class="btn ghost small" id="videoLinkCheck" type="button"' + (editor.videoLinkBusy ? " disabled" : "") + ">" + (editor.videoLinkBusy ? "بنتأكد…" : "اعرف اللينك") + "</button></div>" +
      videoLinkPreview(editor) +
    "</div>" +
    (videoNeedsModel(product) && editor.videoQuery === undefined && !candidates.length
      ? '<div class="mkt-ask"><b>الاسم عربي ومفيش موديل — اكتب رقم القطعة</b>' +
        '<p class="hint">يوتيوب وديلي موشن مابيدوّروش بالعربي، فالاسم لوحده بيرجّع صفر. اكتب رقم القطعة أو الموديل اللي على العلبة، أو الصق لينك فوق.</p>' +
        '<label class="flabel" for="videoQuery">رقم القطعة</label>' +
        '<input class="finput" id="videoQuery" type="text" value="" placeholder="مثال: 87 01 250" dir="ltr">' +
        '<button class="btn primary wide" id="videoFind" type="button"' + (busy ? " disabled" : "") + ">" + (busy ? "بندور…" : "هات الفيديو") + "</button></div>"
      : '<label class="flabel" for="videoQuery">أو بندور بإيه</label>' +
        '<input class="finput" id="videoQuery" type="text" value="' + esc(query) + '" placeholder="ماركة ورقم القطعة">' +
        '<button class="btn ' + (candidates.length || approved ? "ghost" : "primary") + ' wide" id="videoFind" type="button"' + (busy ? " disabled" : "") + ">" +
          (busy ? "بندور…" : (candidates.length || approved ? "دور على فيديو تاني" : "هات الفيديو")) + "</button>") +
    (error ? '<p class="status err">' + esc(error) + "</p>" : "") +
    candidateHtml +
    (candidates.length ? '<p class="hint">الاقتراحات دي من يوتيوب زي ما هي. اختار اللي يطابق القطعة بالظبط؛ اللي مش متأكد منه مكتوب عليه.</p>' : "") +
  "</div>";
}

/* The live preview: the same fields the customer sees on the product page, filled from the
   form as he types, so a wrong price or a missing category shows up before he saves. */
function previewCard(product, editor) {
  const image = editor.imageUrl ? editor.imageUrl
    : (editor.images && editor.images.length ? imageFor({ imageIds: [editor.images[0]], imageId: editor.images[0] })
    : PLACEHOLDER);
  return '<div class="pv-card">' +
    '<div class="pv-head"><span>معاينة مباشرة</span><small>زي ما العميل هيشوفها</small></div>' +
    '<div class="pv-body">' +
      '<div class="pv-imgwrap"><img id="pvImage" src="' + esc(image) + '" alt="" onerror="this.src=\'' + PLACEHOLDER + '\'"></div>' +
      '<div class="pv-brand" id="pvBrand"></div>' +
      '<h3 class="pv-name" id="pvName"></h3>' +
      '<div class="pv-price" id="pvPrice"></div>' +
      '<div class="pv-tags"><span class="tag" id="pvCat"></span><span class="tag" id="pvAvail"></span></div>' +
      '<p class="pv-desc" id="pvDesc"></p>' +
      '<ul class="pv-specs" id="pvSpecs"></ul>' +
    "</div></div>";
}

const AVAIL_LABELS = { available: "متاح", unavailable: "غير متاح", preorder: "تحت الطلب" };

function updatePreview() {
  if (!state.editor) return;
  const name = String($("#eName")?.value || "").trim();
  /* The brand is read from the name before the preview is drawn, so a name he types fills the
     brand and its logo in the same keystroke. */
  applyDetectedBrand(name);
  const brand = String($("#eBrand")?.value || "").trim();
  const cat = String($("#eCat")?.value || "").trim();
  const priceText = String($("#ePrice")?.value || "").trim();
  const percent = Number($("#eDiscount")?.value) || 0;
  const availability = String((state.editor && state.editor.availability) || "available");
  const desc = String($("#eDesc")?.value || "").trim();
  const specs = String($("#eSpecs")?.value || "").trim();

  const nameNode = $("#pvName");
  /* the preview is what the customer will see, so it carries the same shortened name */
  if (nameNode) nameNode.textContent = name ? panelProductName(name) : "اسم المنتج";
  const brandNode = $("#pvBrand");
  if (brandNode) { brandNode.textContent = brand; brandNode.style.display = brand ? "" : "none"; }
  const priceNode = $("#pvPrice");
  if (priceNode) priceNode.innerHTML = previewHtml(priceOf({ price: priceText, discountPercent: percent }));
  const catNode = $("#pvCat");
  if (catNode) { catNode.textContent = cat; catNode.style.display = cat ? "" : "none"; }
  const availNode = $("#pvAvail");
  if (availNode) availNode.textContent = AVAIL_LABELS[availability] || "متاح";
  const descNode = $("#pvDesc");
  if (descNode) descNode.textContent = desc ? desc.slice(0, 180) + (desc.length > 180 ? "…" : "") : "";
  const specsNode = $("#pvSpecs");
  if (specsNode) {
    const lines = specs.split("\n").map(line => line.trim()).filter(Boolean).slice(0, 4);
    specsNode.innerHTML = lines.map(line => {
      const parts = line.split(":");
      const label = parts.length > 1 ? parts[0].trim() : "";
      const value = parts.length > 1 ? parts.slice(1).join(":").trim() : line;
      return "<li>" + (label ? "<b>" + esc(label) + "</b> " : "") + esc(value) + "</li>";
    }).join("");
  }
  const imageNode = $("#pvImage");
  if (imageNode) {
    const editor = state.editor;
    const source = editor.imageUrl ? editor.imageUrl
      : (editor.images && editor.images.length ? imageFor({ imageIds: [editor.images[0]], imageId: editor.images[0] })
      : (editor.files && editor.files.length ? editor.previewUrls[0] : PLACEHOLDER));
    if (imageNode.getAttribute("src") !== source) imageNode.src = source;
  }
}

/* Brand logos live per brand, not per product: the id is brand_logo_<slug> and the shop
   resolves the brands without a static file through /fb-product-image?id=<that id>. */
const STATIC_LOGO_BRANDS = new Set(["bahco", "beta", "bosch", "elora", "hazet", "knipex", "luxtools", "nes", "riss", "usag", "wera", "wurth", "knipx"]);
function brandSlug(brand) {
  return String(brand || "").trim().toLowerCase()
    .normalize("NFKD").replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "_").replace(/^_+|_+$/g, "").slice(0, 40);
}
function logoIdFor(brand) {
  const slug = brandSlug(brand);
  return slug ? "brand_logo_" + slug : "";
}
function logoPreviewSrc(brand) {
  const id = logoIdFor(brand);
  if (!id) return "";
  const slug = brandSlug(brand);
  if (STATIC_LOGO_BRANDS.has(slug)) return "/assets/products/" + id + ".webp";
  return "/fb-product-image?id=" + encodeURIComponent(id);
}

function compressLogo(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const image = new Image();
      image.onload = () => {
        const max = 400;
        const scale = Math.min(1, max / Math.max(image.naturalWidth, image.naturalHeight));
        const canvas = document.createElement("canvas");
        canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
        canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
        const context = canvas.getContext("2d");
        context.clearRect(0, 0, canvas.width, canvas.height);
        context.drawImage(image, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL("image/png"));
      };
      image.onerror = () => reject(new Error("صيغة الصورة غير مدعومة."));
      image.src = reader.result;
    };
    reader.onerror = () => reject(new Error("تعذر قراءة الصورة."));
    reader.readAsDataURL(file);
  });
}

function previewHtml(preview) {
  if (preview.kind === "inquiry") return '<span class="pprice inq">السعر عند الاستفسار</span>';
  if (preview.kind === "sale") return '<span class="pprice">' + money(preview.after) + '<small>ج.م</small></span><span class="pold">' + money(preview.base) + '</span><span class="poff">-' + preview.percent + '%</span>';
  return '<span class="pprice">' + money(preview.base) + '<small>ج.م</small></span>';
}
/* جدول الأسعار العالمية بيتقرا مرة واحدة ويقعد في الذاكرة. */
async function loadIntlPrices() {
  if (state.intlPrices) return state.intlPrices;
  try {
    const response = await fetch("/intl-prices.json", { cache: "default" });
    const data = await response.json();
    state.intlPrices = (data && data.items) || {};
  } catch (_) { state.intlPrices = {}; }
  return state.intlPrices;
}
function openEditor(product) {
  loadIntlPrices();
  state.editor = {
    id: product ? idOf(product) : null,
    dirty: false,
    leaveOk: false,
    video: product && product.video && String(product.video.url || "").trim() ? Object.assign({}, product.video) : null,
    videoCandidates: [],
    videoQuery: undefined,
    videoBusy: false,
    videoError: "",
    product: product ? Object.assign({}, product) : {},
    images: product ? Array.from(new Set([...(Array.isArray(product.imageIds) ? product.imageIds : []), ...(product.imageId ? [product.imageId] : [])].map(String))).filter(Boolean) : [],
    files: [],
    previewUrls: [],
    imageUrl: product ? String(product.image || "") : "",
    imported: [],
    pastedHtml: "",
    original: null,
    duplicates: null,
    dupAck: false,
    brandAuto: "",
    boughtWith: product && Array.isArray(product.boughtWith)
      ? product.boughtWith.map(String).filter(Boolean).slice(0, 2)
      : [],
    availability: product ? String(product.availability || "available") : "available"
  };
  /* One history entry per open editor: the phone's back button then returns to the panel
     instead of leaving the page. closeEditor() consumes it, so the two never fight. */
  editorHistory = true;
  try { history.pushState({ panelEditor: 1 }, ""); } catch (_) {}
  render();
  window.scrollTo({ top: 0 });
}
function closeEditor(fromPopState) {
  if (state.editor && state.editor.previewUrls) state.editor.previewUrls.forEach(url => URL.revokeObjectURL(url));
  state.editor = null;
  if (!fromPopState && editorHistory) {
    editorHistory = false;
    try { history.back(); } catch (_) {}
  }
  render();
}

function showLeaveAsk() {
  const ask = document.getElementById("leaveAsk");
  if (ask) ask.hidden = false;
}

/* The hardware/gesture back press closes the editor instead of leaving the panel, and asks
   first when something typed is not saved yet. */
window.addEventListener("popstate", () => {
  if (state.editor) {
    if (state.editor.dirty && !state.editor.leaveOk) {
      editorHistory = true;
      try { history.pushState({ editor: true }, ""); } catch (_) {}
      showLeaveAsk();
      return;
    }
    editorHistory = false;
    closeEditor(true);
    return;
  }
  if (applyPanelHash()) render();
});

/* The editor's own header sticks right under whatever is pinned at the top of the page:
   the panel's top bar, plus the tab bar when it is pinned there (the /admin page pins it),
   so the way back never scrolls out of reach. */
function editorStickyTop() {
  let bottom = 0;
  [".topbar", "#tabbar"].forEach(selector => {
    const node = document.querySelector(selector);
    if (!node || node.hidden) return;
    const rect = node.getBoundingClientRect();
    if (rect.height && rect.top < window.innerHeight * 0.4) bottom = Math.max(bottom, rect.bottom);
  });
  return Math.max(0, Math.round(bottom));
}
function syncEditorSticky() {
  document.documentElement.style.setProperty("--editor-sticky-top", editorStickyTop() + "px");
}

/* ---------------- editor behaviour ---------------- */

function wireEditor() {
  const editor = state.editor;
  if (!editor) return;
  const requestClose = () => {
    if (state.editor && state.editor.dirty && !state.editor.leaveOk) { showLeaveAsk(); return; }
    closeEditor();
  };
  $("#closeEditor")?.addEventListener("click", requestClose);
  $("#backFab")?.addEventListener("click", requestClose);
  $("#leaveStay")?.addEventListener("click", () => { const ask = $("#leaveAsk"); if (ask) ask.hidden = true; });
  $("#leaveGo")?.addEventListener("click", () => { if (state.editor) state.editor.leaveOk = true; closeEditor(); });
  /* Show the floating twin only once the real header is scrolled away. */
  const head = document.querySelector(".editor-head");
  const fab = $("#backFab");
  if (head && fab && "IntersectionObserver" in window) {
    new IntersectionObserver(entries => {
      entries.forEach(entry => fab.classList.toggle("is-on", !entry.isIntersecting));
    }, { rootMargin: "-4px 0px 0px 0px" }).observe(head);
  } else if (fab) {
    fab.classList.add("is-on");
  }
  const dupWarn = $("#dupWarn");
  if (dupWarn) {
    dupWarn.addEventListener("click", event => {
      const open = event.target.closest("[data-dup-open]");
      if (open) {
        const existing = state.products.find(product => idOf(product) === open.dataset.dupOpen);
        if (existing) openEditor(existing);
        return;
      }
      const price = event.target.closest("[data-dup-price]");
      if (price) { adoptDuplicatePrice(price.dataset.dupPrice); return; }
      if (event.target.closest("[data-dup-publish]")) {
        if (!state.editor) return;
        state.editor.dupAck = true;
        state.editor.duplicates = null;
        const save = $("#saveProduct");
        if (save) save.click();
        else { render(); }
        return;
      }
    });
  }
  const status = $("#editorStatus");
  const setStatus = (text, kind) => {
    if (!status) return;
    status.textContent = text || "";
    status.className = "status" + (kind ? " " + kind : "");
  };

  /* كل تعديل بيولّع نقطة على زرار الحفظ، والخروج بيسأل قبل ما يرميه. */
  /* البحث عن فيديو: الاسم والماركة ورقم القطعة بيسافروا للسيرفر، والنتايج بتتعرض معاينة بس.
     مفيش حاجة بتتنشر على صفحة المنتج غير لما يعتمد فيديو. */
  const videoStatus = () => { render(); };
  $("#videoFind")?.addEventListener("click", async () => {
    if (!state.editor || state.editor.videoBusy) return;
    const box = $("#videoQuery");
    const typed = String(box && box.value || "").trim();
    if (!typed && videoNeedsModel(state.editor.product || {})) {
      state.editor.videoError = "اكتب رقم القطعة الأول، أو الصق لينك الفيديو.";
      render();
      return;
    }
    const query = typed || videoQueryFor(state.editor.product || {});
    state.editor.videoQuery = query;
    state.editor.videoBusy = true;
    state.editor.videoError = "";
    render();
    try {
      const response = await fetch("/api/admin/video-search?q=" + encodeURIComponent(query), {
        headers: { authorization: "Bearer " + await token() }
      });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload && payload.error ? payload.error : "HTTP " + response.status);
      const items = Array.isArray(payload.items) ? payload.items : [];
      if (!state.editor) return;
      state.editor.videoCandidates = items.map(item => ({
        url: item.url || ("https://www.youtube.com/watch?v=" + item.id),
        title: item.title,
        channel: item.channel,
        platform: item.platform || "youtube",
        platformLabel: item.platformLabel || "يوتيوب",
        embedUrl: item.embedUrl || "",
        thumbnail: item.thumbnail || "",
        exact: videoLooksExact(query, item)
      }));
      if (!items.length) {
        const refused = (payload.blockedSources || []).join(" و");
        state.editor.videoError = payload.blocked
          ? (refused || "المنصات") + " مش راضية ترد دلوقتي. جرّب تاني."
          : "مفيش نتايج للبحث ده. عدّل الكلمة وجرّب.";
      }
    } catch (error) {
      if (state.editor) state.editor.videoError = "تعذر البحث: " + (error && error.message ? error.message : "خطأ");
    } finally {
      if (state.editor) state.editor.videoBusy = false;
      videoStatus();
    }
  });
  $$("[data-intl]").forEach(button => button.addEventListener("click", async () => {
    if (!state.editor) return;
    const id = state.editor.id;
    const row = (state.intlPrices || {})[String(id)] || null;
    const decision = {
      state: button.dataset.intl === "accepted" ? "accepted" : "rejected",
      price: row ? row.price : "", egp: row ? row.egp : 0, shop: row ? row.shop : "", at: Date.now()
    };
    button.disabled = true;
    try {
      await commitCatalogueUpdate({ patches: [{ id: String(id), fields: { intlDecision: decision } }], message: "International price " + decision.state + " on product " + id });
      state.products = state.products.map(item => String(idOf(item)) === String(id) ? Object.assign({}, item, { intlDecision: decision }) : item);
      if (state.editor) state.editor.product = Object.assign({}, state.editor.product, { intlDecision: decision });
      render();
      toast(decision.state === "accepted" ? "سجلنا إنك وافقت على السعر العالمي." : "سجلنا إنك رفضت السعر العالمي.", "ok");
    } catch (error) {
      toast("تعذر تسجيل القرار: " + (error && error.message ? error.message : "خطأ"), "err");
      button.disabled = false;
    }
  }));
  $("#videoLinkCheck")?.addEventListener("click", async () => {
    if (!state.editor || state.editor.videoLinkBusy) return;
    const box = $("#videoUrl");
    const url = String(box && box.value || "").trim();
    if (!/^https?:\/\//i.test(url)) { state.editor.videoError = "الصق لينك كامل يبدأ بـ https."; render(); return; }
    state.editor.videoUrl = url;
    state.editor.videoLinkBusy = true;
    state.editor.videoError = "";
    render();
    try {
      const response = await fetch("/api/admin/video-link?url=" + encodeURIComponent(url), { headers: { authorization: "Bearer " + await token() } });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload && payload.error ? payload.error : "HTTP " + response.status);
      if (!state.editor) return;
      state.editor.videoLink = payload;
    } catch (error) {
      if (state.editor) { state.editor.videoLink = null; state.editor.videoError = "تعذر قراءة اللينك: " + (error && error.message ? error.message : "خطأ"); }
    } finally {
      if (state.editor) state.editor.videoLinkBusy = false;
      render();
    }
  });
  $$("[data-video-link-approve]").forEach(button => button.addEventListener("click", async () => {
    if (!state.editor) return;
    const link = state.editor.videoLink;
    if (!link) return;
    const id = state.editor.id;
    state.editor.video = {
      url: link.url,
      title: link.title || "",
      channel: link.platformLabel || "",
      platform: link.platform || "",
      embedUrl: link.embeddable ? link.embedUrl : "",
      thumbnail: link.thumbnail || ""
    };
    state.editor.videoCandidates = [];
    state.editor.dirty = true;
    if (!id) { render(); toast("الفيديو هينشر مع حفظ المنتج.", "ok"); return; }
    button.disabled = true;
    button.textContent = "بيتنشر…";
    try {
      await commitCatalogueUpdate({ patches: [{ id: String(id), fields: { video: state.editor.video } }], message: "Video link on product " + id });
      state.products = state.products.map(item => String(idOf(item)) === String(id) ? Object.assign({}, item, { video: state.editor.video }) : item);
      if (state.editor) state.editor.dirty = false;
      render();
      toast("الفيديو بقى ظاهر على صفحة المنتج.", "ok");
    } catch (error) {
      if (state.editor) state.editor.videoError = "تعذر نشر الفيديو: " + (error && error.message ? error.message : "خطأ");
      render();
    }
  }));
  $$("[data-video-approve]").forEach(button => button.addEventListener("click", async () => {
    if (!state.editor) return;
    const index = Number(button.dataset.videoApprove);
    const candidate = (state.editor.videoCandidates || [])[index];
    if (!candidate) return;
    const id = state.editor.id;
    state.editor.video = {
      url: candidate.url, title: candidate.title, channel: candidate.channel,
      platform: candidate.platform || "", embedUrl: candidate.embedUrl || "", thumbnail: candidate.thumbnail || ""
    };
    state.editor.videoCandidates = [];
    state.editor.dirty = true;
    if (!id) { render(); toast("الفيديو هينشر مع حفظ المنتج.", "ok"); return; }
    button.disabled = true;
    button.textContent = "بيتنشر…";
    try {
      await commitCatalogueUpdate({ patches: [{ id: String(id), fields: { video: state.editor.video } }], message: "Video on product " + id });
      state.products = state.products.map(item => String(idOf(item)) === String(id) ? Object.assign({}, item, { video: state.editor.video }) : item);
      if (state.editor) state.editor.dirty = false;
      render();
      toast("الفيديو بقى ظاهر على صفحة المنتج.", "ok");
    } catch (error) {
      if (state.editor) state.editor.videoError = "تعذر نشر الفيديو: " + (error && error.message ? error.message : "خطأ");
      render();
    }
  }));
  $$("[data-video-repair]").forEach(button => button.addEventListener("click", async () => {
    if (!state.editor || !state.editor.video) return;
    const id = state.editor.id;
    button.disabled = true;
    button.textContent = "بنصلّح…";
    try {
      const saved = state.editor.video;
      const response = await fetch("/api/admin/video-link?url=" + encodeURIComponent(String(saved.url || "")), { headers: { authorization: "Bearer " + await token() } });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload && payload.error ? payload.error : "HTTP " + response.status);
      if (!payload.embeddable && !payload.thumbnail) {
        if (state.editor) state.editor.videoError = /(?:^|\.)tiktok\.com/i.test(String(saved.url || ""))
          ? "اللينك القصير بتاع تيك توك مش بيتقري من السيرفر. الصق اللينك الكامل اللي فيه ‎/video/‎ في خانة اللينك فوق، وده بيتحول للاعب على طول."
          : "الموقع ده مش بيسمح بعرض الفيديو جوه الصفحة ومفيش صورة نعرضها. الأحسن تشيله أو تحط لينك يوتيوب.";
        render();
        return;
      }
      const repaired = Object.assign({}, saved, {
        platform: payload.platform || saved.platform || "",
        embedUrl: payload.embeddable ? payload.embedUrl : "",
        thumbnail: payload.thumbnail || saved.thumbnail || "",
        title: payload.title || saved.title || "",
        channel: payload.platformLabel || saved.channel || ""
      });
      await commitCatalogueUpdate({ patches: [{ id: String(id), fields: { video: repaired } }], message: "Video repaired on product " + id });
      state.products = state.products.map(item => String(idOf(item)) === String(id) ? Object.assign({}, item, { video: repaired }) : item);
      if (state.editor) { state.editor.video = repaired; state.editor.dirty = false; }
      render();
      toast("الفيديو بقى بيتعرض على صفحة المنتج.", "ok");
    } catch (error) {
      if (state.editor) state.editor.videoError = "تعذر إصلاح الفيديو: " + (error && error.message ? error.message : "خطأ");
      render();
    }
  }));
  $$("[data-video-remove]").forEach(button => button.addEventListener("click", async () => {
    if (!state.editor) return;
    const id = state.editor.id;
    state.editor.video = null;
    state.editor.dirty = true;
    if (!id) { render(); return; }
    button.disabled = true;
    try {
      await commitCatalogueUpdate({ patches: [{ id: String(id), fields: { video: null } }], message: "Video removed from product " + id });
      state.products = state.products.map(item => String(idOf(item)) === String(id) ? Object.assign({}, item, { video: null }) : item);
      if (state.editor) state.editor.dirty = false;
      render();
      toast("الفيديو اتشال من صفحة المنتج.", "ok");
    } catch (error) {
      if (state.editor) state.editor.videoError = "تعذر شيل الفيديو: " + (error && error.message ? error.message : "خطأ");
      render();
    }
  }));

  const formCol = document.querySelector(".form-col");
  const markDirty = () => {
    if (!state.editor) return;
    state.editor.dirty = true;
    const dot = document.getElementById("saveDot");
    if (dot) dot.hidden = false;
  };
  if (formCol) {
    formCol.addEventListener("input", markDirty, true);
    formCol.addEventListener("change", markDirty, true);
    formCol.addEventListener("click", event => {
      if (event.target.closest("[data-drop-image],[data-drop-file],[data-main-image],[data-main-file],[data-avail],#importBtn")) markDirty();
    }, true);
  }

  /* صورة واحدة بضغطة تبقى الرئيسية: بنعيد ترتيب نفس القائمة، مفيش حذف ولا رفع تاني. */
  document.querySelector(".thumbs")?.addEventListener("click", event => {
    if (!state.editor) return;
    if (event.target.closest(".thumb-x") || event.target.closest(".thumb.add")) return;
    const saved = event.target.closest("[data-main-image]");
    if (saved) {
      const id = saved.dataset.mainImage;
      if (!id) return;
      state.editor.images = [id].concat(state.editor.images.filter(item => item !== id));
      state.editor.imageUrl = "";
      render();
      return;
    }
    const fresh = event.target.closest("[data-main-file]");
    if (fresh) {
      const index = Number(fresh.dataset.mainFile);
      const files = state.editor.files.slice();
      const urls = state.editor.previewUrls.slice();
      if (!(index > 0) || index >= files.length) return;
      files.unshift(files.splice(index, 1)[0]);
      urls.unshift(urls.splice(index, 1)[0]);
      state.editor.files = files;
      state.editor.previewUrls = urls;
      render();
    }
  });

  /* لصق صورة من الكليبورد: نفس مسار اختيار الملف، بس من غير ملف. */
  const takeClipboardImage = items => {
    const image = Array.from(items || []).find(item => item && item.kind === "file" && /^image\//.test(item.type || ""));
    if (!image) return false;
    const file = image.getAsFile();
    if (!file) return false;
    const room = 8 - editor.images.length - editor.files.length;
    if (room <= 0) { setStatus("الحد الأقصى 8 صور للمنتج.", "err"); return true; }
    editor.files.push(file);
    editor.previewUrls.push(URL.createObjectURL(file));
    render();
    toast("الصورة نزلت من الكليبورد.", "ok");
    return true;
  };
  const pasteZone = $("#imagePaste");
  if (pasteZone) {
    pasteZone.addEventListener("click", async () => {
      try {
        const items = await navigator.clipboard.read();
        for (const entry of items) {
          const type = (entry.types || []).find(name => /^image\//.test(name));
          if (!type) continue;
          const blob = await entry.getType(type);
          const room = 8 - editor.images.length - editor.files.length;
          if (room <= 0) { setStatus("الحد الأقصى 8 صور للمنتج.", "err"); return; }
          const file = new File([blob], "pasted-" + Date.now() + ".png", { type: blob.type || "image/png" });
          editor.files.push(file);
          editor.previewUrls.push(URL.createObjectURL(file));
          render();
          toast("الصورة نزلت من الكليبورد.", "ok");
          return;
        }
        setStatus("مفيش صورة في الكليبورد. انسخ الصورة الأول وبعدين اضغط تاني.", "err");
      } catch (_) {
        setStatus("المتصفح مش سامح بالوصول للكليبورد. اضغط Ctrl+V جوه الصفحة.", "err");
      }
    });
  }
  /* Ctrl+V في أي مكان في المحرّر: لو الكليبورد فيه صورة بقت صورة منتج. */
  document.addEventListener("paste", event => {
    if (!state.editor) return;
    const items = event.clipboardData && event.clipboardData.items;
    if (!items) return;
    const inField = event.target && (event.target.tagName === "TEXTAREA" || event.target.tagName === "INPUT");
    if (inField) return;
    if (takeClipboardImage(items)) event.preventDefault();
  });
  /* لصق نص في الوصف: النص بيدخل زي ما هو، والـ HTML بيتحوّل نص عادي. */
  $("#eDesc")?.addEventListener("paste", event => {
    const data = event.clipboardData;
    if (!data) return;
    const text = data.getData("text/plain");
    if (!text) return;
    event.preventDefault();
    const box = event.target;
    const start = box.selectionStart || 0;
    const end = box.selectionEnd || 0;
    box.value = box.value.slice(0, start) + text + box.value.slice(end);
    box.selectionStart = box.selectionEnd = start + text.length;
    box.dispatchEvent(new Event("input", { bubbles: true }));
  });
  $$("[data-step]").forEach(button => button.addEventListener("click", () => {
    const block = document.querySelector('.form-col > [data-block="' + button.dataset.step + '"]');
    if (block) block.scrollIntoView({ behavior: "smooth", block: "start" });
    $$("[data-step]").forEach(peer => peer.classList.toggle("on", peer === button));
  }));
  $("#imageInput")?.addEventListener("change", event => {
    const files = Array.from(event.target.files || []);
    if (!files.length) return;
    const room = 8 - editor.images.length - editor.files.length;
    if (files.length > room) { setStatus("الحد الأقصى 8 صور للمنتج.", "err"); }
    const accepted = files.slice(0, Math.max(0, room));
    for (const file of accepted) {
      if (!/^image\//.test(file.type)) continue;
      editor.files.push(file);
      editor.previewUrls.push(URL.createObjectURL(file));
    }
    render();
  });

  const discount = $("#eDiscount");
  discount?.addEventListener("input", () => {
    const percent = Number(discount.value) || 0;
    const valueNode = $("#eDiscountValue");
    if (valueNode) valueNode.textContent = percent + "%";
    const preview = $("#pricePreview");
    const price = digits($("#ePrice")?.value);
    if (preview) preview.innerHTML = previewHtml(priceOf({ price: price || "", discountPercent: percent }));
  });
  function syncInquiry() {
    const box = $("#eInquiry");
    const field = $("#ePrice");
    if (!box || !field) return;
    field.disabled = box.checked;
    field.style.opacity = box.checked ? ".5" : "";
    const preview = $("#pricePreview");
    if (preview) preview.innerHTML = previewHtml(priceOf({ price: box.checked ? "" : field.value, discountPercent: Number($("#eDiscount")?.value) || 0 }));
  }
  $("#eInquiry")?.addEventListener("change", syncInquiry);
  syncInquiry();
  function paintAvailability() {
    const pick = $("#eAvailPick");
    if (!pick) return;
    pick.querySelectorAll("[data-avail]").forEach(button => {
      const on = button.dataset.avail === (state.editor ? state.editor.availability : "available");
      button.classList.toggle("is-on", on);
      button.setAttribute("aria-pressed", on ? "true" : "false");
    });
  }
  $("#eAvailPick")?.addEventListener("click", event => {
    const button = event.target.closest("[data-avail]");
    if (!button || !state.editor) return;
    state.editor.availability = button.dataset.avail === "unavailable" ? "unavailable" : "available";
    paintAvailability();
  });
  paintAvailability();

  $("#ePrice")?.addEventListener("input", () => {
    const preview = $("#pricePreview");
    if (preview) preview.innerHTML = previewHtml(priceOf({ price: $("#ePrice").value, discountPercent: Number(discount?.value) || 0 }));
  });

  const importStatus = $("#importStatus");
  const setImportStatus = (text, kind) => {
    if (!importStatus) return;
    importStatus.textContent = text || "";
    importStatus.className = "status" + (kind ? " " + kind : "");
  };
  const pasteField = $("#impPaste");
  pasteField?.addEventListener("paste", event => {
    try {
      const data = event.clipboardData || window.clipboardData;
      const html = data && data.getData ? data.getData("text/html") : "";
      if (html && html.length > 200) editor.pastedHtml = html;
    } catch (_) {}
  });
  pasteField?.addEventListener("input", () => { if (!String(pasteField.value || "").trim()) editor.pastedHtml = ""; });
  $("#impUrl")?.addEventListener("input", event => { editor.url = event.target.value; });
  $("#importBtn")?.addEventListener("click", () => runImport(setImportStatus));
  $("#translateBtn")?.addEventListener("click", () => runTranslate(setImportStatus));
  $("#openPreview")?.addEventListener("click", () => openProductPreview());
  $("#showOriginal")?.addEventListener("click", () => $("#originalBox")?.classList.toggle("hidden"));
  $("#showTranslated")?.addEventListener("click", () => $("#translatedBox")?.classList.toggle("hidden"));
  $$("[data-imp-img]").forEach(button => button.addEventListener("click", () => {
    const index = Number(button.dataset.impImg);
    editor.imageUrl = editor.imported[index] || "";
    $$("[data-imp-img]").forEach(item => item.classList.toggle("picked", item === button));
    setImportStatus("الصورة دي هتكون الصورة الرئيسية للمنتج.", "ok");
  }));

  ["#eName", "#eBrand", "#eCat", "#ePrice", "#eStock", "#eDesc", "#eSpecs", "#eDiscount", "#eVisible", "#eFeatured", "#eCondition"]
    .forEach(selector => {
      const node = $(selector);
      if (!node) return;
      node.addEventListener("input", updatePreview);
      node.addEventListener("change", updatePreview);
    });
  updatePreview();

  $("#brandAuto")?.addEventListener("click", event => {
    if (!event.target.closest("#brandAutoClear")) return;
    const field = $("#eBrand");
    if (field) field.value = "";
    if (state.editor) state.editor.brandAuto = "";
    hideBrandChip();
    refreshLogoPreview("");
    updatePreview();
  });

  const logoStatus = $("#logoStatus");
  const setLogoStatus = (text, kind) => { if (logoStatus) { logoStatus.textContent = text || ""; logoStatus.className = "status" + (kind ? " " + kind : ""); } };
  let logoData = "";
  $("#logoScale")?.addEventListener("input", event => {
    const value = $("#logoScaleValue");
    if (value) value.textContent = event.target.value;
  });
  $("#logoInput")?.addEventListener("change", async event => {
    const file = (event.target.files || [])[0];
    if (!file) return;
    try {
      logoData = await compressLogo(file);
      const preview = $("#logoPreview");
      if (preview) { preview.src = logoData; preview.style.display = ""; }
      setLogoStatus("الصورة جاهزة. اضغط حفظ اللوجو.");
    } catch (error) {
      setLogoStatus(error && error.message ? error.message : "تعذر قراءة الصورة.", "err");
    }
  });
  $("#saveLogo")?.addEventListener("click", async () => {
    const brand = String($("#eBrand")?.value || "").trim();
    const id = logoIdFor(brand);
    if (!brand || !id) { setLogoStatus("اكتب اسم الماركة بالإنجليزي الأول.", "err"); return; }
    if (!logoData) { setLogoStatus("اختار صورة اللوجو الأول.", "err"); return; }
    const scale = Number($("#logoScale")?.value) || 34;
    const button = $("#saveLogo");
    if (button) button.disabled = true;
    setLogoStatus("جارٍ حفظ اللوجو…");
    try {
      const response = await fetch("/api/admin/brand-logo", {
        method: "POST",
        headers: { "content-type": "application/json", authorization: "Bearer " + await token() },
        body: JSON.stringify({ id, dataUrl: logoData, scale })
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok || !result.ok) throw new Error(result.error || ("HTTP " + response.status));
      state.editor.product.brandLogoImageId = id;
      const hint = $("#logoHint");
      if (hint) hint.textContent = "تم حفظ اللوجو للماركة " + brand + ".";
      setLogoStatus("تم حفظ اللوجو. هيظهر في شريط الماركات وفي صفحة المنتج بعد نشر المنتج.", "ok");
    } catch (error) {
      setLogoStatus("تعذر حفظ اللوجو: " + (error && error.message ? error.message : "خطأ غير معروف"), "err");
    } finally {
      if (button) button.disabled = false;
    }
  });

  /* «عادة ما يتم شراؤه معًا»: his manual picks here always win. With none set, the
     storefront falls back to the same kind of tool only, never a broad category/brand. */
  const bundleStatus = $("#bwStatus");
  const setBundleStatus = (text, kind) => {
    if (!bundleStatus) return;
    bundleStatus.textContent = text || "";
    bundleStatus.className = "status" + (kind ? " " + kind : "");
  };
  function bundleCandidates(term) {
    const self = editor.id ? String(editor.id) : "";
    const picked = editor.boughtWith || [];
    const q = String(term || "").trim().toLowerCase();
    return state.products.filter(product => {
      const id = idOf(product);
      if (!id || id === self || picked.indexOf(id) !== -1) return false;
      if (!q) return true;
      return (String(product.name || "") + " " + String(product.brand || "") + " " + id).toLowerCase().indexOf(q) !== -1;
    }).sort((a, b) => String(a.name || "").localeCompare(String(b.name || ""), "ar")).slice(0, 8);
  }
  function drawBundle() {
    const picked = editor.boughtWith || [];
    const chips = $("#bwPicked");
    if (chips) {
      chips.innerHTML = picked.length
        ? picked.map(id => {
            const product = state.products.find(item => idOf(item) === id);
            /* The photo is what he recognises; the name is only there to confirm it. */
            const chipImage = product ? imageFor({ imageIds: Array.isArray(product.imageIds) ? product.imageIds : [], imageId: product.imageId || "" }) : PLACEHOLDER;
            return '<span class="bw-chip"><img class="bw-thumb" src="' + esc(chipImage) + '" alt="" loading="lazy" onerror="this.src=\'' + PLACEHOLDER + '\'">' +
              '<b>' + esc(product ? String(product.name || "").slice(0, 34) : "منتج " + id) + "</b>" +
              '<button type="button" class="bw-x" data-bw-drop="' + esc(id) + '" aria-label="شيل المنتج">✕</button></span>';
          }).join("")
        : '<p class="bw-empty">مفيش اختيار يدوي — الموقع هيجيب منتجات نفس الفكرة تلقائيًا.</p>';
    }
    const list = $("#bwList");
    if (list) {
      const candidates = bundleCandidates($("#bwSearch")?.value || "");
      list.innerHTML = picked.length >= 2
        ? '<p class="bw-empty">اخترت منتجين، وده الحد الأقصى.</p>'
        : candidates.length
          ? candidates.map(product => {
              const price = priceOf(product);
              const meta = [product.brand ? String(product.brand) : "", price.kind === "inquiry" ? "عند الاستفسار" : money(price.base) + " ج.م"].filter(Boolean).join(" · ");
              const pickImage = imageFor({ imageIds: Array.isArray(product.imageIds) ? product.imageIds : [], imageId: product.imageId || "" });
              return '<button type="button" class="bw-pick" data-bw-add="' + esc(idOf(product)) + '">' +
                '<img class="bw-thumb" src="' + esc(pickImage) + '" alt="" loading="lazy" onerror="this.src=\'' + PLACEHOLDER + '\'">' +
                '<span class="bw-pick-txt"><b>' + esc(String(product.name || "").slice(0, 46)) + "</b><small>" + esc(meta) + "</small></span></button>";
            }).join("")
          : '<p class="bw-empty">مفيش منتج بالاسم ده.</p>';
    }
    const counter = $("#bwCount");
    if (counter) counter.textContent = picked.length + " من 2";
  }
  $("#bwList")?.addEventListener("click", event => {
    const add = event.target.closest("[data-bw-add]");
    if (!add || !state.editor) return;
    const id = String(add.dataset.bwAdd || "");
    const picked = state.editor.boughtWith || [];
    if (!id || picked.length >= 2 || picked.indexOf(id) !== -1) return;
    state.editor.boughtWith = picked.concat([id]);
    setBundleStatus("اتضاف. اضغط حفظ التعديلات عشان ينشر.", "ok");
    drawBundle();
  });
  $("#bwPicked")?.addEventListener("click", event => {
    const drop = event.target.closest("[data-bw-drop]");
    if (!drop || !state.editor) return;
    state.editor.boughtWith = (state.editor.boughtWith || []).filter(id => id !== String(drop.dataset.bwDrop || ""));
    setBundleStatus("اتشال. اضغط حفظ التعديلات عشان ينشر.", "ok");
    drawBundle();
  });
  $("#bwSearch")?.addEventListener("input", drawBundle);
  drawBundle();

  $("#saveProduct")?.addEventListener("click", () => saveEditor(setStatus));
  $("#deleteProduct")?.addEventListener("click", () => removeProduct(editor.id, setStatus));
}

async function compressImage(file) {
  const source = await new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(new Error("تعذر قراءة الصورة."));
    reader.readAsDataURL(file);
  });
  const picture = await new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error("صيغة الصورة غير مدعومة."));
    image.src = source;
  });
  const maxDimension = 900;
  const scale = Math.min(1, maxDimension / Math.max(picture.naturalWidth, picture.naturalHeight));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(picture.naturalWidth * scale));
  canvas.height = Math.max(1, Math.round(picture.naturalHeight * scale));
  const context = canvas.getContext("2d", { alpha: false });
  context.fillStyle = "#ffffff";
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.drawImage(picture, 0, 0, canvas.width, canvas.height);
  const webp = canvas.toDataURL("image/webp", 0.82);
  if (webp.startsWith("data:image/webp,")) return webp;
  return canvas.toDataURL("image/jpeg", 0.82);
}

/* New ids come from the catalogue file, not from a Firestore counter: products.json is what
   the shop serves and what a save commits, so it is the only place an id can be checked
   without a Firestore round trip. Two panels saving at once can pick the same number; the
   worker answers the second with id-taken and saveEditor retries with the next id. */
function nextProductId(after) {
  let top = 0;
  for (const product of state.products) {
    const value = Number(idOf(product));
    if (Number.isFinite(value) && value > top) top = value;
  }
  return Math.max(top, Number(after) || 0) + 1;
}

/* QR المنتج: نفس اللي كان في اللوحة القديمة — رابط قصير /go/<id> هو اللي بيتحوّل
   لباركود و QR على الملصق، مش رابط الصفحة الطويل. */
function productQrUrl(product) {
  /* صفحة المنتج نفسها، مش رابط تحويل: المسح بيفتح المنتج على طول، ومفيش تحويل
     يقدر أي نسخة service worker قديمة توقفه. */
  /* الدومين الرسمي ثابت: لو اللوحة مفتوحة على الدومين القديم، الـQR المطبوع
     لازم يودي للدومين الجديد برضه، مش لعنوان اللوحة الحالي. */
  const numericId = String((product && product.id) || idOf(product)).replace(/^DL0*/i, "");
  return "https://aldawly.dpdns.org/product?id=" + encodeURIComponent(numericId);
}
function productBarcode(product) {
  const own = String(product && product.barcode || "").trim();
  return own || makeBarcode(idOf(product));
}
function makeBarcode(id) {
  return "DL" + String(id).replace(/[^0-9]/g, "").padStart(8, "0");
}

const CATEGORY_GROUPS = {
  "العدد اليدوية": ["مفاتيح وأدوات ربط", "بنس وقواطع وكماشات", "أطقم عدد يدوية", "عدد يدوية متنوعة", "مطارق ومناشير يدوية", "مفكات وأدوات شد"],
  "العدد الهوائية": ["عدد هوائية أخرى", "دباسات ومسدسات هواء"],
  "العدد الكهربائية": ["عدد كهربائية", "مناشير كهربائية", "صواريخ وجلخ وقطع"],
  "أدوات القياس": ["أجهزة قياس متنوعة", "أجهزة القياس الكهربائية", "أجهزة قياس الأبعاد الدقيقة"],
  "مستلزمات العدد والورش": ["ملحقات العدد", "بنط وريش تخريم", "تجهيزات ومستلزمات الورش", "أقراص قطع وتجليخ وصنفرة"],
  "السلامة المهنية": ["معدات الوقاية الشخصية"]
};
function categoryGroupFor(cat) {
  for (const group of Object.keys(CATEGORY_GROUPS)) {
    if (CATEGORY_GROUPS[group].includes(cat)) return group;
  }
  return "";
}

async function commitToRepo(product, options) {
  const payload = Object.assign({}, product);
  payload.updatedAt = new Date().toISOString();
  const body = { product: payload };
  if (options && options.expectNew) body.expectNew = true;
  /* A commit to the repository can take a while, but it must not be able to hang the screen
     for ever: after 90 seconds the request is cut and the panel says what to check. */
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 90000);
  const response = await fetch("/api/admin/catalog-product", {
    method: "POST",
    headers: { "content-type": "application/json", authorization: "Bearer " + await token() },
    body: JSON.stringify(body),
    signal: controller.signal
  }).finally(() => clearTimeout(timer));
  const result = await response.json().catch(() => ({}));
  if (response.status === 409) {
    const conflict = new Error(result.error || "conflict");
    conflict.code = result.code || "conflict";
    throw conflict;
  }
  if (!response.ok || !result.ok) throw new Error(result.error || ("HTTP " + response.status));
  return result;
}

/* A delete or a bulk change travels exactly like a single save: products.json first. */
async function commitCatalogueUpdate(update) {
  const response = await fetch("/api/admin/catalog-update", {
    method: "POST",
    headers: { "content-type": "application/json", authorization: "Bearer " + await token() },
    body: JSON.stringify(update)
  });
  const result = await response.json().catch(() => ({}));
  if (!response.ok || !result.ok) throw new Error(result.error || ("HTTP " + response.status));
  return result;
}

/* An uploaded image becomes a real .webp file in the repository (plus the D1 copy the proxy
   reads), never a Firestore document, so an upload cannot fail on a Firestore quota and the
   home page's static image URL keeps working. */
async function uploadProductImage(imageId, dataUrl) {
  const response = await fetch("/api/admin/product-image", {
    method: "POST",
    headers: { "content-type": "application/json", authorization: "Bearer " + await token() },
    body: JSON.stringify({ id: imageId, dataUrl })
  });
  const result = await response.json().catch(() => ({}));
  if (!response.ok || !result.ok) throw new Error(result.error || ("HTTP " + response.status));
  return result;
}
async function discardProductImage(imageId) {
  try {
    await fetch("/api/admin/product-image?id=" + encodeURIComponent(imageId), {
      method: "DELETE",
      headers: { authorization: "Bearer " + await token() }
    });
  } catch (_) {}
}
/* Firestore is a mirror here, so a failure is a warning, never a failed save: the change is
   already committed to products.json by the time this runs. Returns a warning to show, or "". */
/* The save is only "live" once the shop itself serves the new price. Read the public
   catalogue back through the same route the storefront uses, and let the panel say plainly
   when the site has not caught up yet instead of showing a saved price that nobody can buy. */
async function verifyLivePrice(id, price) {
  const response = await fetch("/api/catalog?t=" + Date.now(), {cache: "no-store", headers: {accept: "application/json"}});
  if (!response.ok) return {ok:false, shown:"", error:"HTTP " + response.status};
  const payload = await response.json().catch(() => null);
  const list = payload && Array.isArray(payload.products) ? payload.products : [];
  const item = list.find(entry => String(entry.id) === String(id));
  if (!item) return {ok:false, shown:"", error:"missing"};
  const shown = String(item.price == null ? "" : item.price).trim();
  const wanted = String(price == null ? "" : price).trim();
  return {ok: shown === wanted, shown, error:""};
}
async function markCatalogChanged(skipPurge, options) {
  let warning = "";
  try {
    await setDoc(doc(db, "storeMeta", "catalog"), { initialized: true, updatedAt: serverTimestamp(), version: increment(1) }, { merge: true });
  } catch (error) {
    warning = "اتحفظ ونُشر في المتجر، لكن نسخة الإدارة في Firestore ما اتحدثتش.";
  }
  if (skipPurge) return warning;
  try {
    const removed = (options && Array.isArray(options.removed)) ? options.removed.map(String) : [];
    const response = await fetch("/api/admin/catalog-purge", {
      method: "POST",
      headers: { "content-type": "application/json", authorization: "Bearer " + await token() },
      body: JSON.stringify({ removed })
    });
    const payload = await response.json().catch(() => ({}));
    if (!response.ok || !payload.ok) throw new Error(payload.error || ("HTTP " + response.status));
  } catch (error) {
    warning = warning || "تم الحفظ، لكن تحديث كاش المتجر اتأخر شوية.";
  }
  return warning;
}

/* Same job the old panel does: read a product page and prefill what it publishes.
   Nothing is saved here; the owner reviews every field and presses save himself. */
function captureForm() {
  const editor = state.editor;
  if (!editor) return;
  const product = editor.product || (editor.product = {});
  product.name = String($("#eName").value || "");
  product.brand = String($("#eBrand").value || "");
  product.cat = String($("#eCat").value || "");
  product.price = String($("#ePrice").value || "");
  product.stock = String($("#eStock").value || "");
  product.desc = String($("#eDesc").value || "");
  product.specs = String($("#eSpecs").value || "");
  product.partNumber = String($("#ePartNumber") ? $("#ePartNumber").value : "").trim().replace(/\s+/g, " ");
  product.ean = String($("#eEan") ? $("#eEan").value : "").replace(/[^0-9]/g, "").slice(0, 13);
  product.discountPercent = Number($("#eDiscount").value) || 0;
  product.hiddenFromStore = !$("#eVisible").checked;
  product.featured = $("#eFeatured").checked;
  product.availability = String((state.editor && state.editor.availability) || product.availability || "available");
  if ($("#eCondition")) product.condition = String($("#eCondition").value || "");
}

function tidyDescription(raw) {
  return String(raw || "")
    .replace(/\r/g, "")
    .split("\n")
    .map(line => line.replace(/\s+/g, " ").trim())
    .map(line => (/^[•\-*·]\s*/.test(line) ? "* " + line.replace(/^[•\-*·]\s*/, "") : line))
    .filter(Boolean)
    .join("\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

/* المعاينة: نفس صفحة المنتج الحقيقية، بس ببيانات الفورم اللي لسه ماحفظهاش.
   البيانات بتتبعت للتاب الجديد في localStorage، وأي تعديل هناك بيرجع هنا على نفس الخانات. */
const PREVIEW_DRAFT_KEY = "dawly_preview_draft";

/* حالة المنتج: اختيارية. الجديد بيبدأ «جديد»، والمنتج القديم بيفضل «بدون» لحد ما هو يختار،
   فمفيش شيب بيظهر على منتج قديم من غير ما يطلبه. */
const CONDITION_OPTIONS = [
  { value: "", label: "بدون" },
  { value: "جديد", label: "جديد" },
  { value: "لايك نيو", label: "لايك نيو" }
];

function conditionValue(product, editor) {
  const saved = String((product && product.condition) || "").trim();
  if (saved) return CONDITION_OPTIONS.some(option => option.value === saved) ? saved : "";
  return editor && !editor.id ? "جديد" : "";
}

function previewDraftFields(product, editor) {
  return {
    name: String(product.name || ""),
    brand: String(product.brand || ""),
    cat: String(product.cat || ""),
    price: String(product.price || ""),
    stock: String(product.stock || ""),
    desc: String(product.desc || ""),
    specs: String(product.specs || ""),
    partNumber: String(product.partNumber || ""),
    ean: String(product.ean || ""),
    availability: String(product.availability || "available"),
    image: String((editor && editor.imageUrl) || product.image || ""),
    imageIds: Array.isArray(editor && editor.imported) ? editor.imported.slice(0, 8) : []
  };
}

function openProductPreview() {
  const editor = state.editor;
  if (!editor) return;
  captureForm();
  const product = editor.product || {};
  const draft = { id: String(idOf(product) || "preview"), fields: previewDraftFields(product, editor) };
  try { localStorage.setItem(PREVIEW_DRAFT_KEY, JSON.stringify(draft)); } catch (error) { /* ignore */ }
  window.open("/product?id=" + encodeURIComponent(draft.id) + "&preview=1", "_blank");
}

function applyPreviewDraft(draft) {
  const editor = state.editor;
  if (!editor || !draft || !draft.fields) return;
  const fields = draft.fields;
  const targets = { name: "#eName", desc: "#eDesc", specs: "#eSpecs", partNumber: "#ePartNumber", ean: "#eEan" };
  let changed = false;
  Object.keys(targets).forEach(key => {
    if (typeof fields[key] !== "string") return;
    const node = $(targets[key]);
    if (!node) return;
    if (node.value !== fields[key]) { node.value = fields[key]; changed = true; }
    editor.product[key] = fields[key];
  });
  if (changed) { markDirty(); render(); }
}

/* التعديل في تاب المعاينة بيوصل من المسودة المحفوظة (storage) أو من رسالة مباشرة،
   والاتنين بيكتبوا في نفس الخانات. */
window.addEventListener("storage", event => {
  if (event.key !== PREVIEW_DRAFT_KEY || !event.newValue) return;
  try { applyPreviewDraft(JSON.parse(event.newValue)); } catch (error) { /* ignore */ }
});
window.addEventListener("message", event => {
  if (event.origin !== location.origin) return;
  const data = event.data || {};
  if (data.source !== "dawly-preview") return;
  applyPreviewDraft(data.draft);
});



/* «ترجم للعربي»: بياخد اللي مكتوب في الخانات دلوقتي (أي لغة) ويرجّعه عربي في طلب واحد.
   بيملأ الخانات الفاضية بس، والنص العربي بيتعرض كمان تحت عشان ينسخ منه. */
async function runTranslate(setStatus) {
  const editor = state.editor;
  if (!editor || state.busy) return;
  captureForm();
  const product = editor.product || {};
  const payload = {
    name: String(product.name || "").trim(),
    description: String(product.desc || "").trim(),
    specs: String(product.specs || "").trim()
  };
  if (!payload.name && !payload.description && !payload.specs) {
    setStatus("اكتب اسم المنتج أو وصفه الأول، وبعدين اضغط «ترجم للعربي».", "err");
    return;
  }
  state.busy = true;
  const button = $("#translateBtn");
  if (button) button.disabled = true;
  setStatus("جارٍ الترجمة…");
  try {
    const response = await fetch("/api/translate-product", {
      method: "POST",
      headers: { "content-type": "application/json", authorization: "Bearer " + await token() },
      body: JSON.stringify(payload)
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok || !data.ok) throw new Error(data.error || "تعذرت الترجمة.");
    const out = data.product || {};
    const filled = [];
    if (!String(product.name || "").trim() && out.nameArabic) { product.name = out.nameArabic; filled.push("الاسم"); }
    if (!String(product.desc || "").trim() && out.descriptionArabic) { product.desc = tidyDescription(out.descriptionArabic); filled.push("الوصف"); }
    if (!String(product.specs || "").trim() && Array.isArray(out.specsArabic) && out.specsArabic.length) {
      product.specs = out.specsArabic.map(item => String(item.label || "مواصفة") + ": " + String(item.value || "")).join("\n");
      filled.push("المواصفات");
    }
    editor.translatedText = [out.nameArabic, out.descriptionArabic]
      .concat((out.specsArabic || []).map(item => String(item.label || "") + ": " + String(item.value || "")))
      .filter(Boolean).join("\n");
    render();
    const seconds = data.ms ? Math.round(data.ms / 1000) : 0;
    const message = (filled.length ? "تم جلب العربي: " + filled.join(" و") + ". " : "الخانات مليانة، فالعربي اتحط تحت. ")
      + "الترجمة العربية جاهزة تحت في «شوف الترجمة العربية»." + (seconds ? " (أخدت " + seconds + " ثانية)" : "");
    /* render() بيعمل خانات جديدة، فالرسالة بتتكتب في الخانة اللي على الشاشة دلوقتي. */
    const fresh = document.getElementById("importStatus");
    if (fresh) { fresh.textContent = message; fresh.className = "status ok"; }
    else setStatus(message, "ok");
  } catch (error) {
    setStatus(error && error.message ? error.message : "تعذرت الترجمة.", "err");
  } finally {
    state.busy = false;
    const node = $("#translateBtn");
    if (node) node.disabled = false;
  }
}

async function runImport(setStatus) {
  const editor = state.editor;
  if (!editor || state.busy) return;
  captureForm();
  const url = String($("#impUrl")?.value || "").trim();
  const pasted = String($("#impPaste")?.value || "").trim();
  let body = null;
  if (pasted.length >= 40) {
    body = editor.pastedHtml && editor.pastedHtml.length > 200 ? { html: editor.pastedHtml, text: pasted } : { text: pasted };
    if (url) body.url = url;
  } else if (url) {
    body = { url };
  } else {
    setStatus("حط لينك المنتج، أو افتح صفحة المنتج واعمل Ctrl+A ثم Ctrl+C والصقها هنا.", "err");
    return;
  }
  /* أقسامه هو بتروح مع الطلب، والموديل يختار منها أو يقترح جديد — مفيش قسم بيتعمل هنا. */
  if (body) body.categories = categories().map(item => item.name).filter(name => name && name !== "بدون قسم");
  state.busy = true;
  const button = $("#importBtn");
  if (button) button.disabled = true;
  setStatus(body.html ? "جارٍ قراءة الصفحة الملصوقة…" : body.text ? "جارٍ قراءة النص الملصوق…" : "جارٍ فتح اللينك وجلب البيانات…");
  try {
    const response = await fetch("/api/import-product-link", {
      method: "POST",
      headers: { "content-type": "application/json", authorization: "Bearer " + await token() },
      body: JSON.stringify(body)
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok || !data.ok) throw new Error(data.error || "تعذر جلب بيانات المنتج.");
    const imported = data.product || {};
    const product = editor.product;
    const filled = [];
    if (!String(product.name || "").trim() && (imported.nameArabic || imported.name)) { product.name = imported.nameArabic || imported.name; filled.push("الاسم"); }
    if (!String(product.brand || "").trim() && imported.brand) { product.brand = imported.brand; filled.push("الماركة"); }
    /* سعر المتجر التاني مش سعره هو: بنقوله الرقم بس، ومش بنحطه في خانة السعر. */

    const description = imported.descriptionArabic || imported.description || "";
    if (description && !String(product.desc || "").trim()) { product.desc = tidyDescription(description); filled.push("الوصف"); }
    const specs = (imported.specsArabic && imported.specsArabic.length ? imported.specsArabic : imported.specs) || [];
    if (specs.length && !String(product.specs || "").trim()) {
      product.specs = specs.map(item => String(item.label || "مواصفة") + ": " + String(item.value || "")).join("\n");
      filled.push("المواصفات");
    }
    if (!String(product.partNumber || "").trim() && imported.sku && $("#ePartNumber")) { product.partNumber = String(imported.sku).trim(); filled.push("رقم القطعة"); }
    if (Array.isArray(imported.images) && imported.images.length) {
      editor.imported = imported.images.slice(0, 8);
      if (!editor.imageUrl) editor.imageUrl = editor.imported[0];
      filled.push("الصور");
    }
    editor.original = String(data.originalText || "").trim() || [imported.name, imported.description].filter(Boolean).join("\n\n");
    editor.translatedText = String(data.translatedText || "").trim();
    if (!String(product.cat || "").trim() && data.category && data.category.name) {
      product.cat = String(data.category.name);
      editor.newCategory = data.category.isNew ? product.cat : "";
      filled.push("القسم");
    }
    editor.url = url;
    render();
    const node = $("#importStatus");
    const parts = [];
    parts.push(filled.length ? "تم جلب: " + filled.join(" و") + ". راجع كل خانة قبل الحفظ." : "الصفحة اتقرأت بس مفيش بيانات جديدة تتضاف للخانات الفاضية.");
    if (data.category && data.category.name) {
      parts.push("القسم: " + data.category.name + (data.category.isNew ? " (قسم جديد، هيتضاف لما تحفظ)" : "") + " — تقدر تغيّره من القائمة في البيانات.");
    }
    if (data.kind === "pdf") {
      parts.unshift("الملف اتقرأ من PDF.");
      if (data.pdf && data.pdf.confident === false) parts.push("الملف مش صفحة منتج واحدة منظمة، فمليت الخانات اللي أنا متأكد منها بس. الترجمة العربية موجودة تحت في «شوف الترجمة العربية»، وتقدر تنسخ منها اللي يعجبك.");
      if (data.translatedText) parts.push("الترجمة العربية للنص جاهزة تحت.");
    }
    if (data.translation && data.translation.ok === false) parts.push("الترجمة مش متاحة دلوقتي، فالنص الأصلي اتحط زي ما هو.");
    if (imported.price) parts.push("السعر على الصفحة: " + imported.price + " — سعر المتجر صاحب الصفحة، مش سعرك، فمش اتحط في خانة السعر.");
    else parts.push("السعر مش منشور على الصفحة.");
    if (node) { node.textContent = parts.join(" "); node.className = "status ok"; }
  } catch (error) {
    setStatus(error && error.message ? error.message : "تعذر جلب البيانات.", "err");
  } finally {
    state.busy = false;
    const node = $("#importBtn");
    if (node) node.disabled = false;
  }
}


/* ---------- when the database refuses the write ----------
   Firestore's free plan carries a daily allowance of document writes. Once it is spent
   every write comes back "Quota exceeded." - after the SDK has retried for about half a
   minute. The panel used to sit on "جارٍ الحفظ…" for that whole time and then answer in
   English, which reads as "the button does nothing". Now the refusal is named in Arabic,
   it says when the allowance comes back, and the actions that cannot land stop offering
   themselves until then. */
const QUOTA_KEY = "dawly:quotaUntil";
const CATALOG_PENDING_KEY = "dawly:catalogSyncPending";
let quotaBlockedUntil = 0;
try { const saved = Number(localStorage.getItem(QUOTA_KEY) || 0); if (saved > Date.now()) quotaBlockedUntil = saved; } catch (_) {}

/* The allowance resets around midnight Pacific time; the owner reads Cairo time. */
function quotaResetAt() {
  const now = new Date();
  let secondsToday = 0;
  try {
    const parts = new Intl.DateTimeFormat("en-GB", {timeZone: "America/Los_Angeles", hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: false}).formatToParts(now);
    const pick = type => Number((parts.find(part => part.type === type) || {}).value || 0);
    secondsToday = pick("hour") * 3600 + pick("minute") * 60 + pick("second");
  } catch (_) { secondsToday = 0; }
  return new Date(now.getTime() + Math.max(60, 86400 - secondsToday) * 1000);
}
function quotaResetLabel(date) {
  try {
    return new Intl.DateTimeFormat("ar-EG-u-nu-latn", {timeZone: "Africa/Cairo", hour: "2-digit", minute: "2-digit", hour12: true}).format(date);
  } catch (_) { return ""; }
}
function isQuotaError(error) {
  const code = String((error && error.code) || "");
  const message = String((error && error.message) || "");
  return /resource-exhausted/i.test(code) || /quota exceeded|quota_exceeded/i.test(message);
}
function errorText(error) {
  return (error && error.message) ? error.message : "خطأ غير معروف";
}
function quotaBlockMessage(action) {
  const label = quotaResetLabel(new Date(quotaBlockedUntil || quotaResetAt().getTime()));
  return "مش قادر " + (action || "أحفظ") + " دلوقتي: حصة الكتابة اليومية في قاعدة البيانات خلصت." +
    (label ? " بتتجدد حوالي " + label + " بتوقيت القاهرة." : "");
}
function blockOnQuota(error, action) {
  quotaBlockedUntil = quotaResetAt().getTime();
  try { localStorage.setItem(QUOTA_KEY, String(quotaBlockedUntil)); } catch (_) {}
  if (error && !isQuotaError(error)) console.warn("Write refused", errorText(error));
  applyQuotaState();
  return quotaBlockMessage(action);
}
function quotaIsBlocked() { return quotaBlockedUntil > Date.now(); }
/* Every place that writes to the database asks this first, so a known-spent allowance
   costs one second instead of thirty. */
function refuseIfQuota(setStatus) {
  if (!quotaIsBlocked()) return false;
  if (setStatus) setStatus(quotaBlockMessage(), "err");
  applyQuotaState();
  return true;
}
function applyQuotaState() {
  const blocked = quotaIsBlocked();
  /* Saving and deleting no longer depend on Firestore, so a spent allowance is information
     now, not a reason to disable the buttons. */
  const note = $("#quotaNote");
  if (note) {
    note.hidden = !blocked;
    note.textContent = blocked ? "حصة الكتابة اليومية في قاعدة البيانات خلصت — الحفظ والنشر في المتجر شغالين، بس نسخة الإدارة في قاعدة البيانات هتتأخر لحد ما الحصة تتجدد." : "";
  }
}
/* Firestore retries a refused write for about half a minute. That is too long to look
   like nothing is happening, so the status line admits it is still trying. */
/* زرار الحفظ بيعدّ الثواني على نفسه. على الموبايل الشريط اللي تحت هو اللي قدام عينه،
   وسطر الحالة الصغير فوق مش باين، فالحفظ كان بيبان كأنه علّق وهو شغال. */
function startSaveProgress(button, label) {
  if (!button) return () => {};
  const originalHtml = button.innerHTML;
  const started = Date.now();
  const tick = () => {
    const seconds = Math.round((Date.now() - started) / 1000);
    button.textContent = label + (seconds >= 1 ? "… " + seconds + " ث" : "…");
  };
  tick();
  const timer = setInterval(tick, 1000);
  return () => { clearInterval(timer); button.innerHTML = originalHtml; };
}

function slowHint(setStatus, ms) {
  const timer = setTimeout(() => {
    try { setStatus("الكتابة واخدة وقت — لسه بحاول…"); } catch (_) {}
  }, ms || 5000);
  return () => clearTimeout(timer);
}

/* ---------- the catalogue file is a second, retryable step ----------
   Firestore holds the products; products.json is the file the shop actually serves.
   Writing the file can fail on its own (the API, the network, the repository). Once the
   database has accepted a change, a file failure is NOT a failed save or a failed
   delete - it is a file that still has to catch up, so it is retried and never reported
   as if the change had not happened. */
async function syncCatalogueFile(setStatus, options) {
  for (let attempt = 1; attempt <= 4; attempt++) {
    try {
      await markCatalogChanged(false, options);
      try { localStorage.removeItem(CATALOG_PENDING_KEY); } catch (_) {}
      return true;
    } catch (error) {
      if (attempt === 4) {
        try { localStorage.setItem(CATALOG_PENDING_KEY, "1"); } catch (_) {}
        return false;
      }
      if (setStatus) setStatus("بحاول أحدّث ملف المتجر تاني (" + attempt + ")…");
      await new Promise(resolve => setTimeout(resolve, 1200 * attempt));
    }
  }
  return false;
}
async function flushPendingCatalogueSync() {
  let pending = false;
  try { pending = localStorage.getItem(CATALOG_PENDING_KEY) === "1"; } catch (_) {}
  if (!pending) return;
  const synced = await syncCatalogueFile(null);
  if (synced) toast("تم تحديث ملف المتجر", "ok");
}

/* "حدّث سعره": the price he typed in the new draft is written onto the product that already
   exists, through the same catalogue path as every other save. The draft stays open and is not
   published, so nothing is duplicated. */
async function adoptDuplicatePrice(id) {
  const editor = state.editor;
  if (!editor || state.busy) return;
  const status = $("#editorStatus");
  const setStatus = (text, kind) => { if (status) { status.textContent = text || ""; status.className = "status" + (kind ? " " + kind : ""); } };
  const existing = state.products.find(product => idOf(product) === id);
  if (!existing) return;
  const priceText = String($("#ePrice")?.value || "").trim().replace(/[^0-9]/g, "");
  if (!priceText) { setStatus("اكتب السعر الجديد في خانة السعر الأول، وبعدين اضغط حدّث سعره.", "err"); return; }
  const oldPrice = priceOf(existing);
  const label = "أحدّث سعر «" + String(existing.name || "").slice(0, 40) + "» من " +
    (oldPrice.kind === "inquiry" ? "عند الاستفسار" : money(oldPrice.base) + " ج.م") + " إلى " + money(Number(priceText)) + " ج.م؟";
  if (!window.confirm(label)) return;
  state.busy = true;
  setStatus("جارٍ تحديث السعر…");
  try {
    await commitCatalogueUpdate({ patches: [{ id: id, fields: { price: priceText } }], message: "Price update on existing product " + id });
    try {
      const batch = writeBatch(db);
      batch.update(doc(db, "products", id), { price: priceText, updatedAt: serverTimestamp() });
      await batch.commit();
    } catch (error) { console.warn("Firestore mirror skipped for price update", error); }
    try { await markCatalogChanged(true); } catch (_) {}
    state.products = state.products.map(product => idOf(product) === id ? Object.assign({}, product, { price: priceText }) : product);
    if (state.editor) state.editor.duplicates = null;
    render();
    toast("اتحدّث سعر المنتج الموجود", "ok");
  } catch (error) {
    setStatus("تعذر تحديث السعر: " + errorText(error), "err");
  } finally {
    state.busy = false;
  }
}

async function saveEditor(setStatus) {
  const editor = state.editor;
  if (!editor || state.busy) return;
  const name = String($("#eName").value || "").trim();
  if (!name) { setStatus("اكتب اسم المنتج أولًا.", "err"); $("#eName").focus(); return; }
  const brand = String($("#eBrand").value || "").trim();
  /* Before a new product is published it is checked against the whole catalogue. The check
     warns and stops the publish, it never blocks his work: he can open the product that is
     already there, update its price, or publish anyway in one tap. */
  if (!editor.id && !editor.dupAck) {
    const duplicates = findDuplicateProducts({ name: name, brand: brand, id: "" });
    if (duplicates.length) {
      state.editor.duplicates = duplicates;
      render();
      const warn = $("#dupWarn");
      if (warn && warn.scrollIntoView) { try { warn.scrollIntoView({ block: "start", behavior: "smooth" }); } catch (_) {} }
      setStatus("");
      return;
    }
  }

  const savePriceText = $("#eInquiry") && $("#eInquiry").checked ? "السعر عند الاستفسار" : (String($("#ePrice").value || "").trim() || "السعر عند الاستفسار");
  if (!window.confirm((editor.id ? "تأكيد حفظ التعديلات؟" : "تأكيد إضافة المنتج؟") + "\n\n" + name + "\n" + savePriceText)) return;
  state.busy = true;
  const button = $("#saveProduct");
  if (button) button.disabled = true;
  const stopProgress = startSaveProgress(button, editor.id ? "بنحفظ التعديلات" : "بنضيف المنتج");
  setStatus("جارٍ الحفظ…");
  const stopHint = slowHint(setStatus);
  let storedInDatabase = false;
  const previous = editor.id ? state.products.find(product => idOf(product) === String(editor.id)) : null;
  const uploadedIds = [];
  try {
    let id = editor.id ? Number(editor.id) : nextProductId();
    let imageIds = editor.images.slice();
    let image = String(editor.imageUrl !== undefined && editor.imageUrl !== null ? editor.imageUrl : (previous && previous.image) || "").trim();
    if (editor.files.length) {
      for (let index = 0; index < editor.files.length; index++) {
        /* The image id no longer embeds the product id: a new product may be retried with the
           next id, and the image must not have to be uploaded again when that happens. */
        const imageId = "img_" + Date.now() + "_" + index + "_" + Math.random().toString(36).slice(2, 8);
        setStatus("جارٍ رفع الصورة " + (index + 1) + " من " + editor.files.length + "…");
        const data = await compressImage(editor.files[index]);
        await uploadProductImage(imageId, data);
        uploadedIds.push(imageId);
        imageIds.push(imageId);
      }
      image = "";
    }
    const priceText = String($("#ePrice").value || "").trim();
    const stockText = String($("#eStock").value || "").trim();
    const cat = String($("#eCat").value || "").trim();
    /* The trade and family are read from the product as it is being saved, with the same rules
       the storefront uses, so a product added tomorrow is classified with nothing typed for it. */
    const toolFamily = (window.DAWLY_TOOL_FAMILIES && typeof window.DAWLY_TOOL_FAMILIES.classify === "function")
      ? window.DAWLY_TOOL_FAMILIES.classify({
          name: $("#eName") ? $("#eName").value : (previous && previous.name) || "",
          cat: $("#eCat") ? $("#eCat").value : (previous && previous.cat) || "",
          catGroup: $("#eCatGroup") ? $("#eCatGroup").value : (previous && previous.catGroup) || "",
          brand: $("#eBrand") ? $("#eBrand").value : (previous && previous.brand) || ""
        })
      : { trade: "", family: "" };
    const product = {
      id,
      barcode: previous && String(previous.barcode || "").trim() ? String(previous.barcode).trim() : makeBarcode(id),
      name,
      brand,
      brandLogoImageId: editor.product.brandLogoImageId || (previous && previous.brandLogoImageId) || logoIdFor(brand) || null,
      cat,
      catGroup: categoryGroupFor(cat),
      desc: String($("#eDesc").value || "").trim(),
      specs: String($("#eSpecs").value || "").trim(),
      price: $("#eInquiry") && $("#eInquiry").checked ? "السعر عند الاستفسار" : (priceText || "السعر عند الاستفسار"),
      stock: stockText === "" ? null : Math.max(0, Math.floor(Number(stockText) || 0)),
      discountPercent: Math.max(0, Math.min(90, Number($("#eDiscount").value) || 0)),
      bulkDiscountStartsAt: previous && previous.bulkDiscountStartsAt ? previous.bulkDiscountStartsAt : null,
      bulkDiscountEndsAt: previous && previous.bulkDiscountEndsAt ? previous.bulkDiscountEndsAt : null,
      offerTimerEnabled: previous ? !!previous.offerTimerEnabled : false,
      offerEndsAt: previous && previous.offerEndsAt ? previous.offerEndsAt : "",
      icon: previous && previous.icon ? previous.icon : "🔧",
      featured: $("#eFeatured").checked,
      availability: String(editor.availability || (previous && previous.availability) || "available") === "unavailable" ? "unavailable" : "available",
      condition: (function () {
        const picked = String(($("#eCondition") && $("#eCondition").value) || "").trim();
        return CONDITION_OPTIONS.some(option => option.value === picked) ? picked : "";
      })(),
      hiddenFromStore: !$("#eVisible").checked,
      featuredOrder: previous && previous.featuredOrder ? previous.featuredOrder : 0,
      image,
      imageId: imageIds[0] || null,
      imageIds,
      video: editor.video && String(editor.video.url || "").trim() ? editor.video : null,
      tasks: previous && Array.isArray(previous.tasks) ? previous.tasks : [],
      /* An empty pick is a real answer ("none beside this product"), so it must be written
         as empty, never filled back from the previous copy. */
      boughtWith: Array.isArray(editor.boughtWith)
        ? editor.boughtWith.map(String).filter(Boolean).slice(0, 2)
        : (previous && Array.isArray(previous.boughtWith) ? previous.boughtWith : []),
      /* What the tool is, derived at save by the same rules the storefront reads, so a product
         added tomorrow is classified with nothing typed for it. Empty means the rules could not
         place it, and the page then shows no pair rather than a guess. */
      toolTrade: toolFamily.trade,
      toolFamily: toolFamily.family,
      updatedAt: serverTimestamp()
    };
    /* The commit is the save. Firestore is written afterwards and only best-effort: a quota
       problem costs the admin copy, never the save, and can never look like a product that
       was saved but never reached the shop. */
    setStatus("جارٍ نشر المنتج في المتجر…");
    let committed = null;
    for (let attempt = 0; attempt < 5 && !committed; attempt++) {
      const barcode = previous && String(previous.barcode || "").trim() ? String(previous.barcode).trim() : makeBarcode(id);
      try {
        committed = await commitToRepo(Object.assign({}, product, { id, barcode, _docId: String(id) }), { expectNew: !editor.id });
      } catch (error) {
        if (!editor.id && error && error.code === "id-taken") { id = nextProductId(id); continue; }
        throw error;
      }
    }
    if (!committed) throw new Error("تعذر تخصيص رقم للمنتج، جرّب تاني.");
    let warning = "";
    try {
      await setDoc(doc(db, "products", String(id)), Object.assign({}, product, { id }));
      storedInDatabase = true;
    } catch (error) {
      warning = isQuotaError(error)
        ? "اتحفظ ونُشر في المتجر، لكن نسخة الإدارة في قاعدة البيانات ما اتحدثتش (الحصة خلصت)."
        : "اتحفظ ونُشر في المتجر، لكن نسخة الإدارة في قاعدة البيانات ما اتحدثتش.";
    }
    try { const extra = await markCatalogChanged(true); if (extra) warning = warning || extra; } catch (_) {}
    /* refresh the local copy from what was actually committed, so the list never shows a row
       the file does not have */
    const stored = Object.assign({}, product, { id, barcode: previous && String(previous.barcode || "").trim() ? String(previous.barcode).trim() : makeBarcode(id), _docId: String(id), updatedAt: new Date().toISOString() });
    state.products = state.products.filter(item => idOf(item) !== String(id)).concat([stored])
      .sort((a, b) => String(a.name).localeCompare(String(b.name), "ar"));
    state.editor = null;
    render();
    toast(previous ? "تم تحديث المنتج ونشره" : "تمت إضافة المنتج ونشره", "ok");
    if (warning) setStatus(warning, "err");
    /* Say when the shop is still showing the old numbers: a saved price that no customer can
       buy yet must never look like a finished change. */
    try {
      /* A hidden product is not on the shop at all, so "the site still shows the old price"
         would be a false alarm: there is no price on the site to compare against. */
      const live = stored.hiddenFromStore === true ? {ok:true} : await verifyLivePrice(String(id), product.price);
      if (!live.ok) {
        setStatus("اتحفظ في المتجر، لكن الموقع لسه بيوري " + (live.shown ? "«" + live.shown + "»" : "سعر قديم") + ". حدّث الصفحة بعد لحظة، ولو فضل زي ما هو قوللي.", "err");
      }
    } catch (_) {}
  } catch (error) {
    /* An image uploaded for a product that was never saved is dead weight; an image
       belonging to a product that IS saved must stay. */
    if (!storedInDatabase) {
      for (const imageId of uploadedIds) await discardProductImage(imageId);
    }
    if (error && (error.name === "AbortError" || error.name === "TimeoutError")) {
      /* The commit may already have landed when the connection stalled, so he must look
         before saving again: a second save of the same name is refused as a duplicate. */
      setStatus("السيرفر بطّأ أكتر من دقيقة والاتصال قطع. افتح المنتجات وشوف المنتج اتحفظ ولا لأ قبل ما تحاول تاني — لو موجود يبقى خلص.", "err");
    } else if (isQuotaError(error)) setStatus(blockOnQuota(error), "err");
    else if (storedInDatabase) setStatus("المنتج اتحفظ في قاعدة البيانات، لكن ملف المتجر لسه ما اتحدثش: " + errorText(error), "err");
    else setStatus("تعذر الحفظ: " + errorText(error), "err");
  } finally {
    stopHint();
    stopProgress();
    state.busy = false;
    const node = $("#saveProduct");
    if (node) node.disabled = false;
    applyQuotaState();
  }
}

async function removeProduct(id, setStatus) {
  const product = state.products.find(item => idOf(item) === String(id));
  if (!product) return;
  if (!window.confirm("تأكيد حذف المنتج نهائيًا؟\n\n" + product.name + "\n\nهيتحذف من المتجر وصوره. لو محتاج ترجّعه بعدين، بياناته بترجع من «حفظ المنتجات»، لكن صوره مش بترجع.")) return;
  setStatus("جارٍ الحذف…");
  const stopHint = slowHint(setStatus);
  let removedFromDatabase = false;
  try {
    const imageIds = Array.from(new Set([...(Array.isArray(product.imageIds) ? product.imageIds : []), ...(product.imageId ? [product.imageId] : [])].map(String).filter(Boolean)));
    /* The file goes first: the shop stops selling the product the moment that commit lands,
       and a Firestore failure afterwards can neither bring it back nor take another product
       with it. */
    await commitCatalogueUpdate({ deletes: [String(id)], message: "Delete product " + id + ": " + String(product.name || "").slice(0, 60) });
    state.products = state.products.filter(item => idOf(item) !== String(id));
    state.editor = null;
    render();
    setStatus("اتحذف من المتجر — بمسح نسخة الإدارة…");
    try {
      const batch = writeBatch(db);
      batch.delete(doc(db, "products", String(id)));
      imageIds.forEach(imageId => batch.delete(doc(db, "productImages", imageId)));
      await batch.commit();
      removedFromDatabase = true;
    } catch (error) {
      console.warn("Firestore mirror skipped for delete", error);
    }
    try { await markCatalogChanged(true); } catch (_) {}
    setStatus("تم حذف المنتج من المتجر.", "ok");
    toast("تم حذف المنتج", "ok");
  } catch (error) {
    if (isQuotaError(error)) setStatus(blockOnQuota(error), "err");
    else if (removedFromDatabase) setStatus("المنتج اتحذف من قاعدة البيانات، لكن ملف المتجر لسه ما اتحدثش: " + errorText(error), "err");
    else setStatus("تعذر الحذف: " + errorText(error), "err");
  } finally {
    stopHint();
    applyQuotaState();
  }
}

/* ---------------- discounts ---------------- */

const discountDraft = { percent: 10, scope: "all", startsAt: "", endsAt: "" };

function pricedProducts() {
  return state.products.filter(product => digits(product.price) != null);
}
function discountTargets() {
  const pool = discountDraft.scope === "all" ? pricedProducts()
    : pricedProducts().filter(product => String(product.cat || "").trim() === discountDraft.scope);
  return pool;
}

/* ---------------- a discount on one product at a time ---------------- */

/* He sets these himself, product by product: the field shows the value the shop has now, and
   nothing is written until he saves. Several rows can be edited and saved in one pass, and the
   screen never reloads between them. */
const pdEdits = new Map();

function pdPreview(product, percent) {
  const price = priceOf({ price: product.price, discountPercent: percent });
  if (price.kind === "inquiry") return "عند الاستفسار";
  if (price.kind === "sale") return "<s>" + money(price.base) + "</s> " + money(price.after) + " ج.م";
  return money(price.base) + " ج.م";
}

function pdProducts() {
  const query = String(state.pdQuery || "").trim().toLowerCase();
  const priced = pricedProducts();
  const pool = query
    ? priced.filter(product => (String(product.name || "") + " " + String(product.brand || "") + " " + String(product.cat || "")).toLowerCase().includes(query))
    : priced;
  /* Products that already carry a discount come first: they are the ones he is most likely to
     come back to change. */
  return pool.slice().sort((a, b) => {
    const diff = (Number(b.discountPercent) || 0) - (Number(a.discountPercent) || 0);
    return diff !== 0 ? diff : String(a.name || "").localeCompare(String(b.name || ""), "ar");
  });
}

function pdRow(product) {
  const id = idOf(product);
  const current = Number(product.discountPercent) || 0;
  const draft = pdEdits.has(id) ? pdEdits.get(id) : current;
  const endsAt = product.bulkDiscountEndsAt ? Date.parse(product.bulkDiscountEndsAt) : 0;
  const windowNote = endsAt && endsAt > Date.now() ? ' · مجدول حتى ' + esc(dateText(product.bulkDiscountEndsAt)) : "";
  return '<div class="pd-row' + (pdEdits.has(id) ? " is-dirty" : "") + '" data-pd-id="' + esc(id) + '">' +
    '<img class="pd-thumb" src="' + esc(imageFor(product)) + '" alt="" loading="lazy" decoding="async" onerror="this.onerror=null;this.src=\'' + PLACEHOLDER + '\'">' +
    '<div class="pd-main">' +
      '<span class="pd-name">' + esc(String(product.name || "").slice(0, 70)) + "</span>" +
      '<span class="pd-price">' + (current > 0 ? '<b class="pd-now">حاليًا ' + money(current) + "٪</b> " : "") + '<span class="pd-prev">' + pdPreview(product, draft) + "</span>" + windowNote + "</span>" +
    "</div>" +
    '<div class="pd-ctrl">' +
      '<span class="pd-field"><input class="pd-input" type="number" inputmode="numeric" pattern="[0-9]*" min="0" max="90" step="1" value="' + draft + '" aria-label="نسبة الخصم على ' + esc(String(product.name || "").slice(0, 40)) + '"><i>٪</i></span>' +
      '<button class="pd-save" type="button" data-pd-save="' + esc(id) + '"' + (pdEdits.has(id) ? "" : " hidden") + ">حفظ</button>" +
    "</div>" +
  "</div>";
}

function pdCard() {
  const list = pdProducts();
  const shown = list.slice(0, 40);
  const rows = shown.map(pdRow).join("");
  const changed = pdEdits.size;
  return '<div class="card-block" id="pdCard">' +
    '<div class="dhead"><h2>خصم لكل منتج</h2><span class="hint">' + money(list.length) + " منتج مسعّر</span></div>" +
    '<p class="hint">النسبة دي على المنتج لوحده. اكتب النسبة جنب أي منتج واحفظ، وتقدر تعدّل كذا منتج وتحفظهم مرة واحدة.</p>' +
    '<input class="finput pd-search" id="pdQuery" type="search" placeholder="دوّر على منتج أو ماركة…" value="' + esc(state.pdQuery || "") + '">' +
    '<div class="pd-list">' + (rows || '<p class="hint">مفيش منتج بالاسم ده.</p>') + "</div>" +
    (list.length > shown.length ? '<p class="hint">بنعرض ' + shown.length + " من " + money(list.length) + "، دوّر بالاسم توصل لباقيهم.</p>" : "") +
    '<button class="btn primary wide pd-save-all" id="pdSaveAll" type="button"' + (changed ? "" : " disabled") + ">" + (changed ? "حفظ التعديلات (" + changed + ")" : "حفظ التعديلات") + "</button>" +
  "</div>";
}

/* The row's own price preview and save button, updated in place so typing never re-renders the
   screen and never loses the caret. */
function pdRefreshRow(id) {
  const row = document.querySelector('.pd-row[data-pd-id="' + String(id).replace(/"/g, "") + '"]');
  if (!row) return;
  const product = state.products.find(item => idOf(item) === id);
  if (!product) return;
  const draft = pdEdits.has(id) ? pdEdits.get(id) : (Number(product.discountPercent) || 0);
  const prev = row.querySelector(".pd-prev");
  if (prev) prev.innerHTML = pdPreview(product, draft);
  row.classList.toggle("is-dirty", pdEdits.has(id));
  const save = row.querySelector(".pd-save");
  if (save) save.hidden = !pdEdits.has(id);
}

function pdRefreshBar() {
  const button = $("#pdSaveAll");
  if (!button) return;
  const changed = pdEdits.size;
  button.textContent = changed ? "حفظ التعديلات (" + changed + ")" : "حفظ التعديلات";
  button.disabled = !changed || state.busy;
}

async function savePerProductDiscounts(setStatus, ids) {
  if (state.busy) return;
  const wanted = (Array.isArray(ids) && ids.length ? ids : Array.from(pdEdits.keys())).filter(id => pdEdits.has(id));
  if (!wanted.length) return;
  const patches = [];
  const changes = [];
  for (const id of wanted) {
    const product = state.products.find(item => idOf(item) === id);
    if (!product) continue;
    const percent = Math.max(0, Math.min(90, Math.round(Number(pdEdits.get(id)) || 0)));
    const fields = { discountPercent: percent };
    /* A discount window that has already ended would swallow the new percentage, so it goes
       with the save. A window that is still running is left exactly as it is. */
    const endsAt = product.bulkDiscountEndsAt ? Date.parse(product.bulkDiscountEndsAt) : 0;
    if (endsAt && endsAt < Date.now()) { fields.bulkDiscountStartsAt = null; fields.bulkDiscountEndsAt = null; }
    patches.push({ id: id, fields: fields });
    changes.push({ id: id, percent: percent, fields: fields });
  }
  if (!patches.length) return;
  state.busy = true;
  pdRefreshBar();
  setStatus("جارٍ حفظ خصم " + patches.length + " منتج…");
  try {
    for (let index = 0; index < patches.length; index += 400) {
      await commitCatalogueUpdate({
        patches: patches.slice(index, index + 400),
        message: "Per-product discount on " + patches.length + " products"
      });
    }
    try {
      for (let index = 0; index < changes.length; index += 400) {
        const batch = writeBatch(db);
        changes.slice(index, index + 400).forEach(change => {
          batch.update(doc(db, "products", change.id), Object.assign({}, change.fields, { updatedAt: serverTimestamp() }));
        });
        await batch.commit();
      }
    } catch (error) { console.warn("Firestore mirror skipped for per-product discounts", error); }
    try { await markCatalogChanged(true); } catch (_) {}
    const byId = new Map(changes.map(change => [change.id, change]));
    state.products = state.products.map(product => {
      const change = byId.get(idOf(product));
      return change ? Object.assign({}, product, change.fields) : product;
    });
    changes.forEach(change => pdEdits.delete(change.id));
    setStatus("");
    toast("اتحفظ خصم " + changes.length + (changes.length === 1 ? " منتج" : " منتجات"), "ok");
  } catch (error) {
    setStatus("تعذر حفظ الخصم: " + errorText(error), "err");
  } finally {
    state.busy = false;
    render();
  }
}

/* أكواد الخصم: هو اللي بيعملها، والبورد ده مجرد أداة. الكود بيتخزن على السيرفر، والعميل
   بيكتبه في السلة فيتحسب على طول، والكود بيمشي في رسالة واتساب. */
async function loadCodes() {
  try {
    const response = await fetchWithTimeout("/api/admin/discount-codes", {
      cache: "no-store",
      headers: { accept: "application/json", authorization: "Bearer " + await token() }
    }, 7000);
    const payload = await response.json().catch(() => ({}));
    state.codes = Array.isArray(payload.items) ? payload.items : [];
  } catch (_) {
    state.codes = [];
  }
  state.codesReady = true;
  render();
}

/* ---------------- الخصومات التلقائية ----------------
   From his voice note, as controls: quantity tiers (2 / 3 / 4+ items) and one cart-total tier.
   Every field starts empty and every switch off, so the card exists without changing a single
   cart until he types a percentage and turns that rule on himself. */
function adEmpty() {
  return {
    qty: [
      { items: 2, percent: 0, enabled: false },
      { items: 3, percent: 0, enabled: false },
      { items: 4, percent: 0, enabled: false }
    ],
    total: { minAmount: 0, percent: 0, enabled: false }
  };
}
function adCopy(settings) {
  const base = adEmpty();
  const source = settings && typeof settings === "object" ? settings : {};
  const qty = Array.isArray(source.qty) ? source.qty : [];
  base.qty = base.qty.map(tier => {
    const found = qty.filter(entry => entry && Number(entry.items) === tier.items)[0] || {};
    return { items: tier.items, percent: Math.max(0, Math.min(90, Number(found.percent) || 0)), enabled: !!found.enabled };
  });
  const total = source.total && typeof source.total === "object" ? source.total : {};
  base.total = {
    minAmount: Math.max(0, Math.round(Number(total.minAmount) || 0)),
    percent: Math.max(0, Math.min(90, Number(total.percent) || 0)),
    enabled: !!total.enabled
  };
  return base;
}
async function loadAutoDiscounts() {
  try {
    const response = await fetchWithTimeout("/api/admin/auto-discounts", {
      cache: "no-store",
      headers: { accept: "application/json", authorization: "Bearer " + await token() }
    }, 7000);
    const payload = await response.json().catch(() => ({}));
    state.autoDiscounts = adCopy(payload.settings);
  } catch (_) {
    state.autoDiscounts = adEmpty();
  }
  state.adDraft = adCopy(state.autoDiscounts);
  state.autoDiscountsReady = true;
  render();
}
function adSummary(draft) {
  const parts = [];
  (draft.qty || []).forEach(tier => {
    if (!tier.enabled || !(Number(tier.percent) > 0)) return;
    const label = tier.items === 2 ? "٢ قطع" : tier.items === 3 ? "٣ قطع" : "٤ قطع وأكتر";
    parts.push(label + " ← خصم " + tier.percent + "٪");
  });
  if (draft.total && draft.total.enabled && Number(draft.total.percent) > 0) {
    parts.push("أكتر من " + money(draft.total.minAmount) + " ج.م ← خصم " + draft.total.percent + "٪");
  }
  return parts;
}
function autoDiscountsCard() {
  const draft = state.adDraft || adCopy(state.autoDiscounts);
  const active = adSummary(draft);
  const summary = active.length
    ? "شغّال دلوقتى: " + active.join(" · ")
    : "مفيش خصم تلقائى شغّال دلوقتى: كل الحقول فاضية وكل المفاتيح مقفولة، والسلة ما بتتغيرش خالص.";
  const tierRow = tier => {
    const label = tier.items === 2 ? "٢ قطع" : tier.items === 3 ? "٣ قطع" : "٤ قطع وأكتر";
    return '<div class="adrow"><span class="adname">' + label + "</span>" +
      '<span class="adfield"><input class="finput ad-pct" type="number" min="1" max="90" step="1" inputmode="numeric" data-ad-qty="' + tier.items + '" value="' + (tier.percent ? tier.percent : "") + '"><span class="adunit">٪</span></span>' +
      '<button class="switchish" type="button" data-ad-toggle="qty:' + tier.items + '" data-on="' + (tier.enabled ? "1" : "0") + '">' + (tier.enabled ? "شغّال" : "موقوف") + "</button></div>";
  };
  const total = draft.total || { minAmount: 0, percent: 0, enabled: false };
  const head = '<div class="card-block"><div class="dhead"><h2>الخصومات التلقائية</h2><span class="hint">بتشتغل لوحدها في السلة</span></div>';
  /* Nothing to type into until the saved numbers are in: a card that paints first and reloads a
     second later would swallow a percentage he started typing. */
  if (!state.autoDiscountsReady) return head + '<p class="hint">بنجيب الإعدادات…</p></div>';
  return head +
    '<p class="ad-summary' + (active.length ? "" : " is-off") + '">' + esc(summary) + "</p>" +
    '<p class="flabel">خصم حسب عدد القطع</p>' +
    draft.qty.map(tierRow).join("") +
    '<p class="flabel">خصم حسب إجمالى السلة</p>' +
    '<div class="adrow"><span class="adname">أكتر من</span>' +
      '<span class="adfield"><input class="finput ad-min" id="adTotalMin" type="number" min="0" step="1" inputmode="numeric" value="' + (total.minAmount ? total.minAmount : "") + '"><span class="adunit">ج.م</span></span>' +
      '<span class="adfield"><input class="finput ad-pct" id="adTotalPct" type="number" min="1" max="90" step="1" inputmode="numeric" value="' + (total.percent ? total.percent : "") + '"><span class="adunit">٪</span></span>' +
      '<button class="switchish" type="button" data-ad-toggle="total" data-on="' + (total.enabled ? "1" : "0") + '">' + (total.enabled ? "شغّال" : "موقوف") + "</button></div>" +
    '<p class="hint">القاعدة مش بتشتغل غير لما تحط النسبة وتفتح المفتاح. لو العميل كتب كود خصم، الأعلى بس بين الكود والخصم التلقائى هو اللى بيتطبق — مش الاتنين مع بعض، والسلة بتقول أنهى واحد اشتغل. والإجمالى عمره ما ينزل لصفر: أقصى خصم بيوصّل الإجمالى لجنيه واحد.</p>' +
    '<div class="editor-actions"><button class="btn primary wide" id="saveAutoDiscounts" type="button">حفظ الخصومات التلقائية</button></div>' +
    '<p class="status" id="adStatus"></p></div>';
}

function codesCard() {
  const rows = (state.codes || []).map(entry => {
    const value = entry.kind === "percent" ? entry.value + "٪" : money(entry.value) + " ج.م";
    const limits = [
      entry.minOrder ? "أقل طلب " + money(entry.minOrder) + " ج.م" : "",
      entry.expiresOn ? "لحد " + entry.expiresOn : "",
      entry.usageLimit ? entry.used + " من " + entry.usageLimit + " استخدام" : (entry.used ? entry.used + " استخدام" : "")
    ].filter(Boolean).join(" · ");
    const drafted = Object.prototype.hasOwnProperty.call(state.codeDrafts, entry.code);
    const enabled = drafted ? !!state.codeDrafts[entry.code] : !!entry.enabled;
    return '<div class="coderow"><b class="ccode">' + esc(entry.code) + "</b>" +
      '<span class="cval">' + esc(value) + "</span>" +
      '<span class="clim">' + esc(limits || "من غير حدود") + "</span>" +
      '<button class="switchish' + (drafted ? " is-draft" : "") + '" type="button" data-code-toggle="' + esc(entry.code) + '" data-on="' + (enabled ? "1" : "0") + '">' + (enabled ? "شغّال" : "موقوف") + "</button>" +
      askBlock("code:" + String(entry.code), '<button class="cdel" type="button" data-ask="code:' + esc(entry.code) + '">حذف</button>') + "</div>";
  }).join("");
  return '<div class="card-block"><div class="dhead"><h2>أكواد الخصم</h2><span class="hint">العميل بيكتبه في السلة</span></div>' +
    (state.codesReady ? (rows || '<p class="hint">مفيش أكواد لسه.</p>') : '<p class="hint">بنجيب الأكواد…</p>') +
    (state.codesReady ? '<div class="editor-actions"><button class="btn primary wide" id="codesSave" type="button"' + (Object.keys(state.codeDrafts).length ? "" : " disabled") + ">" +
      (Object.keys(state.codeDrafts).length ? "حفظ التعديلات (" + Object.keys(state.codeDrafts).length + ")" : "حفظ التعديلات") + "</button></div>" : "") +
    '<div class="code-simple">' +
      '<label class="flabel" for="codeText">الكود</label>' +
      '<div class="codegen-row"><input class="finput" id="codeText" type="text" placeholder="مثال: ALDAWLY-4821" maxlength="24" autocomplete="off">' +
      '<button class="btn ghost" id="genCode" type="button" title="كود جاهز تقدر تعدله">توليد كود</button></div>' +
    '</div>' +
    '<div class="grid2"><div><label class="flabel" for="codeKind">النوع</label><select class="finput" id="codeKind"><option value="percent">نسبة ٪</option><option value="amount">مبلغ ثابت ج.م</option></select></div>' +
      '<div><label class="flabel" for="codeValue">القيمة</label><input class="finput" id="codeValue" type="number" min="1" step="1" inputmode="numeric" placeholder="10"></div></div>' +
    '<div class="code-duration"><span class="flabel">المدة</span>' +
      '<div class="durrow">' +
        '<button class="durbtn" type="button" data-days="1">يوم</button>' +
        '<button class="durbtn" type="button" data-days="3">٣ أيام</button>' +
        '<button class="durbtn" type="button" data-days="7">أسبوع</button>' +
        '<button class="durbtn" type="button" data-days="30">شهر</button>' +
        '<button class="durbtn is-on" type="button" data-days="0">من غير حد</button>' +
      '</div>' +
      '<input type="hidden" id="codeExpiry" value="">' +
      '<p class="hint" id="codeDurationNote" style="margin:6px 0 0">الكود شغّال من غير تاريخ انتهاء.</p>' +
    '</div>' +
    '<details class="moreopts"><summary>خيارات أكتر</summary>' +
      '<div class="grid2"><div><label class="flabel" for="codeMin">أقل طلب (اختياري)</label><input class="finput" id="codeMin" type="number" min="0" step="1" inputmode="numeric"><p class="hint">أقل مبلغ لازم يكون فى السلة عشان الكود يشتغل.</p></div>' +
      '<div><label class="flabel" for="codeLimit">أقصى استخدام (اختياري)</label><input class="finput" id="codeLimit" type="number" min="1" step="1" inputmode="numeric"><p class="hint">عدد المرات اللى الكود يشتغل فيها وبعدها يقف لوحده.</p></div></div>' +
    '</details>' +
    '<div class="editor-actions"><button class="btn primary wide" id="addCode" type="button">أضف الكود</button></div>' +
    '<p class="status" id="codeStatus"></p></div>';
}

async function saveCode() {
  const status = $("#codeStatus");
  const say = (text, kind) => { if (status) { status.textContent = text || ""; status.className = "status" + (kind ? " " + kind : ""); } };
  const code = String($("#codeText")?.value || "").trim().toUpperCase();
  const kind = String($("#codeKind")?.value || "percent");
  const value = Number($("#codeValue")?.value);
  if (!code) return say("اكتب الكود الأول.", "err");
  if (!(value > 0)) return say("اكتب قيمة الخصم.", "err");
  try {
    const response = await fetch("/api/admin/discount-codes", {
      method: "POST",
      headers: { "content-type": "application/json", authorization: "Bearer " + await token() },
      body: JSON.stringify({
        code: code, kind: kind, value: value,
        minOrder: $("#codeMin")?.value || null,
        expiresOn: $("#codeExpiry")?.value || "",
        usageLimit: $("#codeLimit")?.value || null
      })
    });
    const result = await response.json().catch(() => ({}));
    if (!response.ok || !result.ok) throw new Error(result.error || ("HTTP " + response.status));
    say("الكود " + code + " اتحفظ.", "ok");
    ["#codeText", "#codeValue", "#codeMin", "#codeExpiry", "#codeLimit"].forEach(id => { const el = $(id); if (el) el.value = ""; });
    loadCodes();
  } catch (error) {
    say("تعذر حفظ الكود: " + (error && error.message ? error.message : "خطأ غير معروف"), "err");
  }
}

function discountsScreen() {
  const targets = discountTargets();
  const cats = categories().filter(cat => cat.name !== "بدون قسم");
  const sample = targets.slice(0, 6);
  const rows = sample.map(product => {
    const price = priceOf({ price: product.price, discountPercent: discountDraft.percent });
    return '<div class="drow"><img src="' + esc(imageFor(product)) + '" alt="" onerror="this.src=\'' + PLACEHOLDER + '\'">' +
      '<span class="dname">' + esc(String(product.name || "").slice(0, 60)) + "</span>" +
      '<span class="dprice">' + (price.kind === "sale" ? money(price.after) + " ج.م" : "—") + "</span></div>";
  }).join("");
  return '<section class="wrap">' +
    '<div class="screen-head"><h1>الخصومات</h1><p>خصم على منتج واحد، أو خصم واحد على كل المنتجات أو قسم. السعر الأصلي مش بيتغير، والعميل بيشوف القديم مشطوب.</p></div>' +
    autoDiscountsCard() +
    codesCard() +
    pdCard() +
    '<div class="card-block"><div class="dhead"><h2>خصم جماعي</h2><span class="hint">قسم واحد أو الكل</span></div>' +
      '<label class="flabel">نسبة الخصم: <b id="dPercentValue">' + discountDraft.percent + "%</b></label>" +
      '<input class="range" id="dPercent" type="range" min="1" max="90" step="1" value="' + discountDraft.percent + '">' +
      '<label class="flabel" for="dScope">يطبق على</label>' +
      '<select class="finput" id="dScope"><option value="all"' + (discountDraft.scope === "all" ? " selected" : "") + ">كل المنتجات المسعّرة (" + pricedProducts().length + ")</option>" +
        cats.map(cat => '<option value="' + esc(cat.name) + '"' + (discountDraft.scope === cat.name ? " selected" : "") + ">" + esc(cat.name) + " (" + cat.count + ")</option>").join("") +
      "</select>" +
      '<div class="grid2"><div><label class="flabel" for="dStart">يبدأ (اختياري)</label><input class="finput" id="dStart" type="datetime-local" value="' + esc(discountDraft.startsAt) + '"></div>' +
      '<div><label class="flabel" for="dEnd">ينتهي (اختياري)</label><input class="finput" id="dEnd" type="datetime-local" value="' + esc(discountDraft.endsAt) + '"></div></div>' +
    "</div>" +
    '<div class="card-block"><div class="dhead"><h2>هيتطبق على ' + targets.length + " منتج</h2><span class=\"hint\">أول 6 كمعاينة</span></div>" +
      (rows || '<p class="hint">مفيش منتجات مسعّرة في الاختيار ده.</p>') + "</div>" +
    '<div class="editor-actions"><button class="btn primary wide" id="applyDiscount" type="button"' + (targets.length ? "" : " disabled") + ">تفعيل الخصم</button>" +
      '<button class="btn ghost wide" id="clearDiscount" type="button">إزالة كل الخصومات</button></div>' +
    '<p class="status" id="discountStatus"></p>' +
  "</section>";
}

/* The card's own wiring. Typing only touches the draft, so a half-typed number is never saved;
   a switch flips only when there is a percentage behind it, which is the same rule the server
   enforces. */
function wireAutoDiscounts() {
  const status = $("#adStatus");
  const say = (text, kind) => { if (status) { status.textContent = text || ""; status.className = "status" + (kind ? " " + kind : ""); } };
  const draft = () => { if (!state.adDraft) state.adDraft = adCopy(state.autoDiscounts); return state.adDraft; };
  const clamp = value => Math.max(0, Math.min(90, Math.round(Number(String(value).replace(/[^0-9]/g, "")) || 0)));
  /* A rule whose percentage is taken away stops being on, and the row has to say so at once
     instead of waiting for the next render. */
  const paint = () => {
    const current = draft();
    const running = adSummary(current);
    const summary = document.querySelector(".ad-summary");
    if (summary) {
      summary.textContent = running.length
        ? "شغّال دلوقتى: " + running.join(" · ")
        : "مفيش خصم تلقائى شغّال دلوقتى: كل الحقول فاضية وكل المفاتيح مقفولة، والسلة ما بتتغيرش خالص.";
      summary.classList.toggle("is-off", !running.length);
    }
    $$("[data-ad-toggle]").forEach(button => {
      const key = String(button.dataset.adToggle || "");
      let on = false;
      if (key === "total") on = !!(current.total && current.total.enabled);
      else {
        const items = Number(key.split(":")[1]);
        const tier = current.qty.filter(entry => Number(entry.items) === items)[0];
        on = !!(tier && tier.enabled);
      }
      button.dataset.on = on ? "1" : "0";
      button.textContent = on ? "شغّال" : "موقوف";
    });
  };
  $$("[data-ad-qty]").forEach(input => input.addEventListener("input", () => {
    const items = Number(input.dataset.adQty);
    const tier = draft().qty.filter(entry => Number(entry.items) === items)[0];
    if (!tier) return;
    tier.percent = clamp(input.value);
    /* Typing a percentage is him asking for that discount: the row switches itself on, so a
       saved number can never sit there doing nothing while he thinks it is working. Taking the
       number away switches it off again. */
    tier.enabled = tier.percent > 0;
    paint();
  }));
  $("#adTotalMin")?.addEventListener("input", event => {
    const total = draft().total;
    total.minAmount = Math.max(0, Math.round(Number(String(event.target.value).replace(/[^0-9]/g, "")) || 0));
    total.enabled = total.percent > 0 && total.minAmount > 0;
    paint();
  });
  $("#adTotalPct")?.addEventListener("input", event => {
    const total = draft().total;
    total.percent = clamp(event.target.value);
    /* The total rule needs both numbers, so it switches on only when it has them. */
    total.enabled = total.percent > 0 && total.minAmount > 0;
    paint();
  });
  $$("[data-ad-toggle]").forEach(button => button.addEventListener("click", () => {
    const key = String(button.dataset.adToggle || "");
    const current = draft();
    if (key === "total") {
      if (!(Number(current.total.percent) > 0) || !(Number(current.total.minAmount) > 0)) {
        return say("اكتب أقل مبلغ والنسبة الأول، وبعدها شغّل القاعدة.", "err");
      }
      current.total.enabled = !current.total.enabled;
    } else {
      const items = Number(key.split(":")[1]);
      const tier = current.qty.filter(entry => Number(entry.items) === items)[0];
      if (!tier) return;
      if (!(Number(tier.percent) > 0)) return say("اكتب النسبة الأول، وبعدها شغّل القاعدة.", "err");
      tier.enabled = !tier.enabled;
    }
    render();
  }));
  $("#saveAutoDiscounts")?.addEventListener("click", async () => {
    const wanted = draft();
    try {
      const response = await fetch("/api/admin/auto-discounts", {
        method: "POST",
        headers: { "content-type": "application/json", authorization: "Bearer " + await token() },
        body: JSON.stringify({ settings: wanted })
      });
      const payload = await response.json().catch(() => ({}));
      if (!response.ok || !payload.ok) throw new Error(payload.error || ("HTTP " + response.status));
      state.autoDiscounts = adCopy(payload.settings || wanted);
      state.adDraft = adCopy(state.autoDiscounts);
      render();
      const fresh = $("#adStatus");
      if (fresh) {
        const running = adSummary(state.autoDiscounts);
        fresh.textContent = running.length
          ? "اتحفظت: " + running.join(" · ") + ". السلة بتطبّقها من دلوقتى."
          : "اتحفظت، وكل المفاتيح مقفولة: مفيش خصم بيتطبق على أى سلة.";
        fresh.className = "status ok";
      }
    } catch (error) {
      say(String(error && error.message ? error.message : "تعذر الحفظ."), "err");
    }
  });
}

function wireDiscounts() {
  wireAutoDiscounts();
  if (!state.autoDiscountsReady) loadAutoDiscounts();
  else if (!state.adDraft) state.adDraft = adCopy(state.autoDiscounts);
  $("#addCode")?.addEventListener("click", saveCode);
  $("#genCode")?.addEventListener("click", () => {
    const field = $("#codeText");
    if (!field) return;
    /* the shop's name first, then four digits, so he can read it out on the phone.
       Nothing is saved here; he can edit the text before pressing «أضف الكود». */
    const taken = new Set((state.codes || []).map((entry) => String(entry.code || "").toUpperCase()));
    const digits = "0123456789";
    let code = "";
    const bytes = new Uint8Array(4);
    for (let attempt = 0; attempt < 40; attempt += 1) {
      let tail = "";
      (window.crypto || {}).getRandomValues ? window.crypto.getRandomValues(bytes) : bytes.set([3, 7, 11, 19]);
      for (let i = 0; i < 4; i += 1) tail += digits[bytes[i] % digits.length];
      code = "ALDAWLY-" + tail;
      if (!taken.has(code)) break;
    }
    field.value = code;
    field.focus();
    field.select?.();
  });
  document.querySelectorAll(".durbtn").forEach((button) => {
    button.addEventListener("click", () => {
      const days = Number(button.dataset.days || 0);
      document.querySelectorAll(".durbtn").forEach((other) => other.classList.toggle("is-on", other === button));
      const field = $("#codeExpiry");
      const note = $("#codeDurationNote");
      if (field) {
        if (!days) field.value = "";
        else {
          const until = new Date(Date.now() + days * 24 * 60 * 60 * 1000);
          field.value = until.toISOString().slice(0, 10);
        }
      }
      if (note) {
        note.textContent = !days
          ? "الكود شغّال من غير تاريخ انتهاء."
          : (days === 1 ? "الكود شغّال لحد بكره." : days === 3 ? "الكود شغّال 3 أيام من النهاردة." : days === 7 ? "الكود شغّال أسبوع من النهاردة." : "الكود شغّال شهر من النهاردة.");
      }
    });
  });
  /* المفتاح هنا بقى مسودة زي الخصومات التلقائية: مفيش كتابة على السيرفر غير بزرار الحفظ بتاع الكارت. */
  $$("[data-code-toggle]").forEach(button => button.addEventListener("click", () => {
    const code = button.dataset.codeToggle;
    const enable = button.dataset.on !== "1";
    state.codeDrafts[code] = enable;
    render();
  }));

  $("#codesSave")?.addEventListener("click", async event => {
    const button = event.currentTarget;
    const codes = Object.keys(state.codeDrafts);
    if (!codes.length) return;
    button.disabled = true;
    button.textContent = "بيحفظ…";
    const status = $("#codeStatus");
    try {
      for (const code of codes) {
        const response = await fetch("/api/admin/discount-codes", {
          method: "PATCH",
          headers: { "content-type": "application/json", authorization: "Bearer " + await token() },
          body: JSON.stringify({ code: code, enabled: !!state.codeDrafts[code] })
        });
        if (!response.ok) throw new Error("HTTP " + response.status);
      }
      state.codeDrafts = {};
      if (status) { status.textContent = "اتحفظت حالة " + codes.length + " كود."; status.className = "status ok"; }
      loadCodes();
    } catch (_) {
      if (status) { status.textContent = "تعذر حفظ حالة الأكواد."; status.className = "status err"; }
      button.disabled = false;
      button.textContent = "حفظ التعديلات (" + codes.length + ")";
    }
  });
  const status = $("#discountStatus");
  const setStatus = (text, kind) => { if (status) { status.textContent = text || ""; status.className = "status" + (kind ? " " + kind : ""); } };
  $("#dPercent")?.addEventListener("input", event => {
    discountDraft.percent = Number(event.target.value) || 1;
    render();
  });
  $("#dScope")?.addEventListener("change", event => { discountDraft.scope = event.target.value; render(); });
  $("#dStart")?.addEventListener("change", event => { discountDraft.startsAt = event.target.value; });
  $("#dEnd")?.addEventListener("change", event => { discountDraft.endsAt = event.target.value; });
  const card = $("#pdCard");
  if (card) {
    card.addEventListener("input", event => {
      const input = event.target.closest(".pd-input");
      if (!input) return;
      const row = input.closest(".pd-row");
      const id = row ? row.dataset.pdId : "";
      const product = state.products.find(item => idOf(item) === id);
      if (!product) return;
      const raw = String(input.value || "").replace(/[^0-9]/g, "");
      const value = Math.max(0, Math.min(90, Number(raw) || 0));
      if (value === (Number(product.discountPercent) || 0)) pdEdits.delete(id);
      else pdEdits.set(id, value);
      pdRefreshRow(id);
      pdRefreshBar();
    });
    card.addEventListener("click", event => {
      const save = event.target.closest("[data-pd-save]");
      if (save) { savePerProductDiscounts(setStatus, [save.dataset.pdSave]); return; }
    });
  }
  $("#pdSaveAll")?.addEventListener("click", () => savePerProductDiscounts(setStatus));
  $("#pdQuery")?.addEventListener("input", event => {
    state.pdQuery = event.target.value;
    render();
    /* Rendering the list again replaces the field, so the caret is put back where it was. */
    const field = $("#pdQuery");
    if (field) {
      field.focus();
      try { field.setSelectionRange(field.value.length, field.value.length); } catch (_) {}
    }
  });
  $("#applyDiscount")?.addEventListener("click", () => applyDiscount(setStatus, false));
  $("#clearDiscount")?.addEventListener("click", () => applyDiscount(setStatus, true));
}

async function applyDiscount(setStatus, clear) {
  if (state.busy) return;
  const targets = clear ? state.products.filter(product => Number(product.discountPercent) > 0) : discountTargets();
  if (!targets.length) { setStatus(clear ? "مفيش منتجات عليها خصم." : "مفيش منتجات مسعّرة في الاختيار ده.", "err"); return; }
  const percent = clear ? 0 : discountDraft.percent;
  const label = clear ? "إزالة الخصم من " + targets.length + " منتج؟" : "تطبيق خصم " + percent + "% على " + targets.length + " منتج؟";
  if (!window.confirm(label)) return;
  state.busy = true;
  const button = $("#applyDiscount");
  if (button) button.disabled = true;
  setStatus("جارٍ التطبيق…");
  try {
    const startsAt = clear || !discountDraft.startsAt ? null : new Date(discountDraft.startsAt).toISOString();
    const endsAt = clear || !discountDraft.endsAt ? null : new Date(discountDraft.endsAt).toISOString();
    const historyRef = doc(db, "storeMeta", "bulkDiscountHistory");
    const previousHistory = await getDoc(historyRef).catch(() => null);
    if (previousHistory && previousHistory.exists() && previousHistory.data().status === "applying") {
      throw new Error("فيه عملية خصم سابقة لسه مكتملتش. استنى دقيقة وجرب تاني.");
    }
    await setDoc(historyRef, {
      status: "applying", scope: clear ? "clear" : discountDraft.scope, percent,
      startsAt, endsAt, createdAt: serverTimestamp(), createdBy: auth.currentUser.email,
      changes: targets.map(product => ({ id: idOf(product), oldPercent: Number(product.discountPercent) || 0, newPercent: percent }))
    }).catch(() => {});
    /* Discounts are published through the file, in chunks, before Firestore is touched: a
       Firestore failure can then neither block the run nor overwrite the file with an older
       catalogue. */
    const patchFields = { discountPercent: percent, bulkDiscountStartsAt: startsAt, bulkDiscountEndsAt: endsAt };
    if (clear) { patchFields.offerTimerEnabled = false; patchFields.offerEndsAt = null; }
    setStatus("جارٍ تحديث المتجر…");
    for (let index = 0; index < targets.length; index += 400) {
      const chunk = targets.slice(index, index + 400);
      await commitCatalogueUpdate({
        patches: chunk.map(product => ({ id: idOf(product), fields: patchFields })),
        message: (clear ? "Clear discounts on " : "Bulk discount " + percent + "% on ") + chunk.length + " products"
      });
    }
    try {
      for (let index = 0; index < targets.length; index += 400) {
        const batch = writeBatch(db);
        targets.slice(index, index + 400).forEach(product => {
          batch.update(doc(db, "products", idOf(product)), Object.assign({}, patchFields, { updatedAt: serverTimestamp() }));
        });
        await batch.commit();
      }
    } catch (error) { console.warn("Firestore mirror skipped for discounts", error); }
    try { await markCatalogChanged(true); } catch (_) {}
    await updateDoc(historyRef, { status: "completed", completedAt: serverTimestamp() });
    const byId = new Map(targets.map(product => [idOf(product), product]));
    state.products = state.products.map(product => {
      const target = byId.get(idOf(product));
      if (!target) return product;
      return Object.assign({}, product, {
        discountPercent: percent, bulkDiscountStartsAt: startsAt, bulkDiscountEndsAt: endsAt,
        offerTimerEnabled: clear ? false : product.offerTimerEnabled, offerEndsAt: clear ? null : product.offerEndsAt
      });
    });
    render();
    toast(clear ? "تمت إزالة الخصومات" : "تم تفعيل الخصم على " + targets.length + " منتج", "ok");
  } catch (error) {
    try { await updateDoc(doc(db, "storeMeta", "bulkDiscountHistory"), { status: "failed", failedAt: serverTimestamp(), error: String(error && error.message || error).slice(0, 200) }); } catch (_) {}
    setStatus("تعذر إكمال العملية: " + (error && error.message ? error.message : "خطأ غير معروف"), "err");
  } finally {
    state.busy = false;
    const node = $("#applyDiscount");
    if (node) node.disabled = false;
  }
}

/* ---------------- orders ---------------- */

const ORDER_LABELS = { new: "جديد", confirmed: "تم التأكيد", shipped: "تم الشحن", delivered: "تم التسليم", cancelled: "ملغي" };
let orderFilter = "all";

function sortOrdersDesc(list) {
  return list.sort((a, b) => {
    const at = a.createdAt && a.createdAt.seconds ? a.createdAt.seconds * 1000 : new Date(a.createdAt || 0).getTime();
    const bt = b.createdAt && b.createdAt.seconds ? b.createdAt.seconds * 1000 : new Date(b.createdAt || 0).getTime();
    return (bt || 0) - (at || 0);
  });
}

async function loadOrders() {
  state.ordersError = null;
  state.ordersMirrorError = false;
  /* The site's own order log comes first, on its own: the worker writes it the moment the
     customer hands the order to WhatsApp, so it does not depend on Firebase at all. A
     Firebase problem must never leave this screen empty. */
  let logRows = [];
  let logOk = false;
  /* One retry: a cold worker, a slow D1 table create or a token that is just past its hour
     must not turn into "the log is missing". Only a second real failure shows the notice. */
  for (let attempt = 0; attempt < 2 && !logOk; attempt++) {
    try {
      const bearer = attempt === 0 ? await token() : await freshToken();
      const response = await fetchWithTimeout("/api/admin/orders", {
        cache: "no-store",
        headers: { accept: "application/json", authorization: "Bearer " + bearer }
      }, attempt === 0 ? 7000 : 10000);
      const isJson = String(response.headers.get("content-type") || "").includes("json");
      if (response.ok && isJson) {
        const payload = await response.json();
        logRows = Array.isArray(payload.items) ? payload.items : [];
        logOk = true;
      } else {
        await new Promise(resolve => setTimeout(resolve, 800));
      }
    } catch (_) {
      await new Promise(resolve => setTimeout(resolve, 800));
    }
  }
  state.ordersLogMissing = !logOk;
  const fromLog = logRows.map(order => Object.assign({}, order, { id: "d1-" + order.orderNumber, d1Only: true }));
  state.orders = sortOrdersDesc(fromLog.slice());
  state.ordersReady = true;
  render();
  try {
    const snapshot = await getDocs(query(collection(db, "orders"), orderBy("createdAt", "desc"), limit(200)));
    const firestoreOrders = snapshot.docs.map(item => Object.assign({ id: item.id }, item.data()));
    const seen = new Set(firestoreOrders.map(order => String(order.orderNumber || "")));
    const extras = fromLog.filter(order => !seen.has(String(order.orderNumber || "")));
    /* The site's own log is the record: an order that exists in both copies keeps the log's
       items and prices (the ones the customer actually saw, discounts included) and the status
       he set there. Firebase only adds what the log does not carry: its document id and the
       inventory flags. */
    const logByNumber = new Map(fromLog.map(order => [String(order.orderNumber), order]));
    state.orders = sortOrdersDesc(firestoreOrders.concat(extras)).map(order => {
      const key = String(order.orderNumber || "");
      const logged = logByNumber.get(key);
      if (!logged) return order;
      return Object.assign({}, logged, {
        id: order.id,
        hasLog: true,
        logStatus: String(logged.status || "new"),
        inventoryDeducted: order.inventoryDeducted,
        inventoryRestored: order.inventoryRestored
      });
    });

    /* TEMP cleanup test orders 2027-01-02: delete Firestore copies when admin opens */
    try {
      const tempTargets = ["DW-76812829","DW-96366465","DW-15001727","DW-15948251"];
      const present = state.orders.filter(o => tempTargets.includes(String(o.orderNumber || "")));
      if (present.length && !window.__tempCleanupDone) {
        window.__tempCleanupDone = true;
        for (const o of present) {
          try { await deleteDoc(doc(db, "orders", String(o.orderNumber))); } catch (_) {}
          if (o.id && !String(o.id).startsWith("d1-") && String(o.id) !== String(o.orderNumber)) {
            try { await deleteDoc(doc(db, "orders", String(o.id))); } catch (_) {}
          }
        }
        state.orders = state.orders.filter(o => !tempTargets.includes(String(o.orderNumber || "")));
        render();
      }
    } catch (_) {}
  } catch (error) {
    if (!logOk) state.ordersError = error && error.message ? error.message : "تعذر تحميل الطلبات";
    else state.ordersMirrorError = true;
  } finally {
    state.ordersReady = true;
    render();
  }
}

/* The status he should see and change: the log's when the order is in the log, otherwise the
   Firebase copy's. */
function orderStatusOf(order) {
  if (order.hasLog) return String(order.logStatus || order.status || "new");
  return String(order.status || "new");
}

/* A total that is lower than the lines has to say why. The site sends the code on each
   line it discounted and the final total as a sentence, so the difference is the discount:
   shown as its own row, the card adds up instead of looking wrong. */
function discountRow(order, items) {
  const total = digits(String(order.totalText || "").replace(/^[^\d\u0660-\u0669]*/, ""));
  if (total == null) return "";
  const lines = items.reduce((sum, item) => {
    const unit = itemPrice(item);
    const qty = Math.max(1, Number(item.qty) || 1);
    return unit != null ? sum + unit * qty : sum;
  }, 0);
  const off = Math.round((lines - total) * 100) / 100;
  if (!(off > 0.5)) return "";
  const code = (items.map(item => String(item.code || "").trim()).find(Boolean) || "").trim();
  return '<div class="ototal odiscount"><span>' + (code ? "خصم كود " + esc(code) : "خصم") + "</span><b>− " + esc(money(off)) + " ج.م</b></div>";
}

function orderCard(order) {
  const items = Array.isArray(order.items) ? order.items : [];
  /* Every order on this site finishes in WhatsApp; the flag says so on the card. */
  const fromWhatsApp = order.source === "whatsapp" || !!order.whatsappStatus;
  /* Each line carries its own arithmetic: the unit price, the original struck through when the
     line had a discount, the discount percentage, and the line total, so the card adds up
     visibly to the total at the bottom. */
  const rows = items.map(item => {
    const qty = Math.max(1, Number(item.qty) || 1);
    const unit = itemPrice(item);
    const baseRaw = Number(item.unitBasePrice);
    const base = Number.isFinite(baseRaw) && baseRaw > 0 ? baseRaw : null;
    const percent = Math.max(0, Math.min(90, Number(item.discountPercent) || 0));
    const lineTotal = unit != null ? unit * qty : null;
    const lineBase = base != null ? base * qty : null;
    const unitText = unit != null ? money(unit) : "عند الاستفسار";
    const lineText = lineTotal != null ? money(lineTotal) + " ج.م" : "عند الاستفسار";
    return '<li class="oitem">' +
      orderLineThumb(item) +
      '<div class="oitem-main">' +
        '<div class="oitem-top"><span class="oitem-name">' + esc(item.name || ("منتج " + (item.id || ""))) + "</span>" +
          '<b class="oitem-line">' + lineText + "</b></div>" +
        '<div class="oitem-sub"><span>' + esc(qty) + " × " + unitText + "</span>" +
          (percent > 0 && lineBase != null ? "<s>" + money(lineBase) + "</s>" + '<i class="odisc">خصم ' + money(percent) + "٪</i>" : "") +
        "</div>" +
      "</div></li>";
  }).join("");
  const phone = String(order.customerPhone || "").replace(/[^0-9]/g, "");
  const waNumber = whatsappNumberFor(phone);
  const wa = waNumber ? "https://wa.me/" + waNumber : "";
  const currentStatus = orderStatusOf(order);
  const options = Object.keys(ORDER_LABELS).map(key => '<option value="' + key + '"' + (currentStatus === key ? " selected" : "") + ">" + ORDER_LABELS[key] + "</option>").join("");
  return '<article class="ocard">' +
    '<div class="ohead"><div><strong>' + esc(order.orderNumber || order.id) + "</strong><small>" + esc(dateText(order.createdAt)) + "</small></div>" +
      '<span class="osource' + (fromWhatsApp ? " is-wa" : "") + '">' + (fromWhatsApp ? "جاي من واتساب" : "من الموقع") + "</span>" +
      '<span class="pill ' + esc(currentStatus) + '">' + esc(ORDER_LABELS[currentStatus] || "جديد") + "</span></div>" +
    '<div class="ocustomer"><span>الاسم: ' + esc(order.customerName || "بدون اسم") + "</span>" +
      (phone ? '<a href="tel:' + esc(phone) + '">الموبايل: ' + esc(phone) + "</a>" : "<span>الموبايل: مش مكتوب</span>") + "</div>" +
    (order.customerAddress ? '<p class="oaddr">العنوان: ' + esc(order.customerAddress) + "</p>" : "") +
    '<p class="oaddr">المنتجات: ' + items.length + " · الإجمالي: " + esc(order.totalText || "يحدد عند التأكيد") + "</p>" +
    (rows ? '<ul class="oitems">' + rows + "</ul>" : "") +
    discountRow(order, items) +
    '<div class="ototal"><span>الإجمالي</span><b>' + esc(order.totalText || "يحدد عند التأكيد") + "</b></div>" +
    (order.notes ? '<p class="onote">' + esc(order.notes) + "</p>" : "") +
    '<div class="oactions">' +
      (order.d1Only || order.hasLog
        ? '<select class="finput ostatus" data-order-log-status="' + esc(order.orderNumber || "") + '">' + options + "</select>"
        : '<select class="finput ostatus" data-order-status="' + esc(order.id) + '">' + options + "</select>") +
      '<button class="btn ghost small" type="button" data-print-order="' + esc(order.id) + '">اطبع للعميل</button>' +
      (wa ? whatsappMenuHtml(order) : '<span class="btn ghost small is-off" title="رقم الموبايل المخزن مش مكتمل، فمفيش محادثة تفتح عليه.">رقم الواتساب ناقص</span>') +
      (currentStatus === "delivered" ? '<button class="btn primary small" type="button" data-review-ask="' + esc(order.orderNumber || order.id) + '">اطلب تقييم</button>' : "") +
      '<button class="btn danger small del-order" type="button" data-delete-order="' + esc(order.id) + '">حذف الطلب</button>' +
    "</div></article>";
}

/* wa.me takes the country code and the number without its leading zero. An Egyptian mobile
   is 11 digits starting 010, 011, 012 or 015; anything else has no chat to open, so the card
   says so instead of opening a link that goes nowhere. */
function whatsappNumberFor(value) {
  const digits = String(value || "").replace(/[^0-9]/g, "");
  if (!digits) return "";
  const local = digits.replace(/^0+/, "");
  return /^1[0125][0-9]{8}$/.test(local) ? "20" + local : "";
}

/* The واتساب button offers the four ready messages, so he can write to the customer whatever
   status the order is already in: choosing the status he is on fires no change, and the
   customer still needs the line. Each row is a plain link, so nothing depends on a pop-up. */
function whatsappMenuHtml(order) {
  const key = String(order.orderNumber || order.id || "");
  const rows = ["confirmed", "shipped", "delivered", "cancelled"].map(status => {
    const url = statusWhatsAppUrl(order, status);
    return url ? '<a href="' + esc(url) + '" target="_blank" rel="noopener" data-wa-pick="' + esc(key) + '">' + esc(ORDER_LABELS[status] || status) + "</a>" : "";
  }).join("");
  if (!rows) return "";
  return '<button class="btn ghost small wabtn" type="button" data-wa-menu="' + esc(key) + '" aria-haspopup="true" aria-expanded="false">واتساب</button>' +
    '<div class="wamenu" hidden>' + rows + "</div>";
}

/* «اطلب تقييم» على طلب متسلّم: بيجهّز اللينك على السيرفر، وبيفتح واتساب العميل بالرسالة
   جاهزة. هو اللي بيبعت، ومفيش رسالة بتخرج لوحدها. */
async function askForReview(orderNumber) {
  const order = state.orders.find(item => String(item.orderNumber || item.id) === String(orderNumber));
  if (!order) return;
  /* An order line carries the product's code, its picture id and the name the customer saw.
     Any of the three is enough to know which product was bought, so a line still resolves when
     the name was tidied on its way into the order. */
  const flat = value => String(value || "").replace(/[^\p{L}\p{N}]+/gu, "").toLowerCase();
  const items = (Array.isArray(order.items) ? order.items : []).map(item => {
    const code = String(item.code || "").trim();
    const imageId = String(item.imageId || "").trim();
    const name = String(item.name || "").trim();
    const product = state.products.find(product => {
      const codes = [product.sku, product.code, product.model, product.partNumber].map(value => String(value || "").trim()).filter(Boolean);
      if (code && codes.indexOf(code) !== -1) return true;
      if (imageId && String(product.imageId || "").trim() === imageId) return true;
      return !!name && flat(product.name) === flat(name);
    });
    return product ? { id: String(product.id), name: name || String(product.name || "") } : null;
  }).filter(Boolean);
  if (!items.length) { toast("مش لاقي منتجات الطلب في الكتالوج، فمفيش تقييم يتعلق بيها.", "err"); return; }
  try {
    const response = await fetch("/api/admin/review-link", {
      method: "POST",
      headers: { "content-type": "application/json", authorization: "Bearer " + await token() },
      body: JSON.stringify({ orderNumber: String(orderNumber), phone: order.customerPhone, name: order.customerName, items: items })
    });
    const payload = await response.json().catch(() => ({}));
    if (!response.ok || !payload.ok) throw new Error(payload.error || ("HTTP " + response.status));
    if (!payload.whatsapp) { toast("رقم الموبايل المخزن مش مكتمل، فمفيش محادثة واتساب تفتح عليه.", "err"); return; }
    window.open(payload.whatsapp, "_blank", "noopener");
    toast(payload.alreadyRated
      ? "العميل قيّم الطلب قبل كده، واللينك هو نفسه — لو حب يعدّل تقييمه."
      : "اتفتح واتساب برسالة التقييم واللينك — ابعت الرسالة بنفسك.", "ok");
  } catch (error) {
    toast("تعذر تجهيز لينك التقييم: " + (error && error.message ? error.message : "خطأ"), "err");
  }
}

function orderChipsHtml() {
  const counts = { all: state.orders.length };
  Object.keys(ORDER_LABELS).forEach(key => { counts[key] = state.orders.filter(order => orderStatusOf(order) === key).length; });
  return ['<button class="chip' + (orderFilter === "all" ? " is-on" : "") + '" type="button" data-ofilter="all">الكل <b>' + counts.all + "</b></button>"]
    .concat(Object.keys(ORDER_LABELS).map(key => '<button class="chip' + (orderFilter === key ? " is-on" : "") + '" type="button" data-ofilter="' + key + '">' + ORDER_LABELS[key] + " <b>" + counts[key] + "</b></button>")).join("");
}

/* A new order lands in the open list without a refresh: the new card is inserted above the
   others and the chips are recounted, so the rows he is reading keep their place and their
   scroll position. */
function renderOrdersInPlace(fresh) {
  const chips = document.querySelector(".chips");
  if (chips) chips.innerHTML = orderChipsHtml();
  const list = document.querySelector(".olist");
  if (!list) return;
  /* Only the new orders that belong to the filter he is looking at go in; the chips are
     recounted either way, so the counts never disagree with the rows. */
  const visible = fresh.filter(order => orderFilter === "all" || orderStatusOf(order) === orderFilter);
  if (!visible.length) return;
  /* The first order of the day lands in a list that is still showing the empty state, so
     that message goes before the card is inserted. */
  const empty = list.querySelector(".empty");
  if (empty) empty.remove();
  const before = list.getBoundingClientRect().height;
  list.insertAdjacentHTML("afterbegin", visible.map(orderCard).join(""));
  const after = list.getBoundingClientRect().height;
  const grew = after - before;
  if (grew > 0 && window.scrollY > 8) window.scrollBy(0, grew);
}

/* A light poll of the orders log while this tab is on screen. It stops when the tab is
   hidden or another tab is open, and it stands aside while a field or a status dropdown is
   focused so nothing is pulled from under him. */
async function pollOrders() {
  if (state.tab !== "orders" || document.hidden || state.pollBusy || state.busy || !state.user) return;
  const active = document.activeElement;
  if (active && (active.tagName === "SELECT" || active.tagName === "INPUT" || active.tagName === "TEXTAREA" || active.isContentEditable)) return;
  state.pollBusy = true;
  try {
    const response = await fetchWithTimeout("/api/admin/orders", {
      cache: "no-store",
      headers: { accept: "application/json", authorization: "Bearer " + await token() }
    }, 6000);
    if (!response.ok) return;
    const payload = await response.json().catch(() => ({}));
    const rows = Array.isArray(payload.items) ? payload.items : [];
    const known = new Set(state.orders.map(order => String(order.orderNumber || "")));
    const fresh = rows.filter(row => !known.has(String(row.orderNumber)))
      .map(row => Object.assign({}, row, { id: "d1-" + row.orderNumber, d1Only: true, hasLog: true, logStatus: String(row.status || "new") }));
    if (!fresh.length) return;
    state.orders = sortOrdersDesc(fresh.concat(state.orders));
    renderOrdersInPlace(fresh);
    toast(fresh.length === 1 ? "طلب جديد وصل" : fresh.length + " طلبات جديدة وصلت", "ok");
  } catch (_) {
    /* a poll that fails is silent; the next one tries again */
  } finally {
    state.pollBusy = false;
  }
}

function startOrdersPoll() {
  if (ordersPollTimer) return;
  ordersPollTimer = setInterval(pollOrders, 4000);
}
function stopOrdersPoll() {
  if (ordersPollTimer) { clearInterval(ordersPollTimer); ordersPollTimer = null; }
}
function ensureOrdersLive() {
  if (state.tab !== "orders") { stopOrdersPoll(); return; }
  if (!ordersPollTimer) { startOrdersPoll(); pollOrders(); }
}
document.addEventListener("visibilitychange", () => {
  if (document.hidden) { stopOrdersPoll(); return; }
  if (state.tab === "orders") { startOrdersPoll(); pollOrders(); }
});

function ordersScreen() {
  const list = orderFilter === "all" ? state.orders : state.orders.filter(order => orderStatusOf(order) === orderFilter);
  const chips = orderChipsHtml();
  let body;
  if (!state.ordersReady) body = skeleton(4);
  else if (state.ordersError) body = '<div class="err">تعذر تحميل الطلبات (' + esc(state.ordersError) + ').<br><button type="button" id="retryOrders">حاول تاني</button></div>';
  else if (!list.length) body = '<div class="empty"><b>مفيش طلبات هنا</b>أول ما يجي طلب من الموقع هيظهر في القائمة دي.</div>';
  else body = list.map(orderCard).join("");
  return '<section class="wrap">' +
    '<div class="screen-head"><h1>الطلبات</h1><p>الطلبات اللي جاية من الموقع، وحالتها.</p></div>' +
    '<div class="chips">' + chips + "</div>" +
    '<div class="listmeta"><span><strong>' + list.length + "</strong> طلب</span><span>اضغط على الطلب تفتحه</span></div>" +
    (state.ordersLogMissing ? '<p class="hint olog">سجل طلبات الموقع مش متاح دلوقتي، فالقائمة دي من قاعدة البيانات بس. الطلبات اللي جاية من الموقع هتظهر أول ما الخدمة ترجع.</p>' : "") +
    (state.ordersMirrorError ? '<p class="hint olog">نسخة Firebase مش مقروءة دلوقتي، فالقائمة دي من سجل الموقع نفسه. الطلبات مش ضايعة.</p>' : "") +
    '<div class="olist">' + body + "</div></section>";
}

/* ---------------- A4 sheet for the customer ---------------- */

function itemPrice(item) {
  if (!item) return null;
  /* The site's order log stores a numeric unitPriceAmount next to the formatted text,
     so use it first and only fall back to parsing the text. */
  const direct = Number(item.unitPriceAmount);
  if (Number.isFinite(direct) && direct > 0) return direct;
  return digits(item.price != null ? item.price : (item.unitPrice != null ? item.unitPrice : item.priceText));
}

/* The product picture on the printed line: small, on a white tile, and in print it is pulled
   towards grey so a dark tool photo does not print as a blob. */
/* The picture the customer saw on the line, from the order itself: the address the product
   page used, or the image id looked up against the catalogue. Empty when the line has none. */
function lineImageSrc(item) {
  const direct = String((item && item.image) || "").trim();
  const imageId = String((item && item.imageId) || "").trim();
  if (direct && /^(https?:)?\/\//.test(direct)) return direct;
  if (direct && direct.startsWith("/")) return direct;
  if (imageId) return imageFor({ imageIds: [imageId], imageId: imageId });
  return "";
}

/* Small square photo on the order card, so he sees at a glance what was ordered. A line with
   no picture gets a neutral tile instead of a hole. */
function orderLineThumb(item) {
  const src = lineImageSrc(item);
  if (!src) return '<span class="oitem-thumb is-empty" aria-hidden="true"></span>';
  return '<img class="oitem-thumb" src="' + esc(src) + '" alt="" loading="lazy" decoding="async" onerror="this.onerror=null;this.src=\'' + PLACEHOLDER + '\'">';
}

function sheetThumb(item) {
  const src = lineImageSrc(item);
  if (!src) return '<span class="c-thumb is-empty" aria-hidden="true"></span>';
  return '<img class="c-thumb" src="' + esc(src) + '" alt="" loading="lazy" decoding="async" onerror="this.style.visibility=\'hidden\'">';
}

function sheetHtml(order) {
  const items = Array.isArray(order.items) ? order.items : [];
  /* Every line is printed with its arithmetic: the unit price before the discount, the
     percentage, the money the discount took off, and the line total after it. */
  const lineOf = item => {
    const qty = Math.max(1, Number(item.qty) || 1);
    const unit = itemPrice(item);
    const baseRaw = Number(item.unitBasePrice);
    const base = Number.isFinite(baseRaw) && baseRaw > 0 ? baseRaw : null;
    const percent = Math.max(0, Math.min(90, Number(item.discountPercent) || 0));
    const before = base != null ? base : unit;
    const lineTotal = unit != null ? unit * qty : null;
    const lineBefore = before != null ? before * qty : null;
    const saved = lineBefore != null && lineTotal != null ? Math.max(0, lineBefore - lineTotal) : 0;
    return { qty: qty, unit: unit, base: before, percent: percent, lineTotal: lineTotal, lineBefore: lineBefore, saved: saved };
  };
  const rows = items.map((item, index) => {
    const line = lineOf(item);
    return "<tr>" +
      '<td class="c-num">' + (index + 1) + "</td>" +
      '<td class="c-name"><div class="c-name-in">' + sheetThumb(item) + "<span>" + esc(item.name || ("منتج " + (item.id || ""))) + "</span></div></td>" +
      '<td class="c-qty">' + esc(line.qty) + "</td>" +
      '<td class="c-before">' + (line.base != null ? money(line.base) : "—") + "</td>" +
      '<td class="c-pct">' + (line.percent > 0 ? money(line.percent) + "٪" : "—") + "</td>" +
      '<td class="c-saved">' + (line.saved > 0 ? money(line.saved) : "—") + "</td>" +
      '<td class="c-total">' + (line.lineTotal != null ? money(line.lineTotal) : "عند الاستفسار") + "</td>" +
    "</tr>";
  }).join("");
  const totals = items.reduce((sum, item) => {
    const line = lineOf(item);
    if (line.lineTotal != null) sum.total += line.lineTotal;
    if (line.lineBefore != null) sum.before += line.lineBefore;
    sum.saved += line.saved;
    return sum;
  }, { total: 0, before: 0, saved: 0 });
  /* The site writes the total as a sentence ("إجمالي المنتجات: ٧٬٥٩١ ج.م"); the sheet has its
     own label for that row, so keep only the amount. */
  const rawTotal = String(order.totalText || "").trim();
  const totalMatch = rawTotal.match(/إجمالي المنتجات\s*:\s*(.+)$/);
  const totalText = totalMatch ? totalMatch[1].trim() : (rawTotal || (totals.total ? money(totals.total) + " ج.م" : "يحدد عند التأكيد"));
  const phone = String(order.customerPhone || "").replace(/[^0-9]/g, "");
  return '<div class="sheet-tools"><button class="btn primary" type="button" id="doPrint">اطبع</button><button class="btn ghost" type="button" id="closeSheet">إغلاق</button><span>معاينة الورقة زي ما هتطلع على A4</span></div>' +
    '<article class="sheet' + (items.length > 12 ? " dense" : "") + '" dir="rtl">' +
      '<header class="sheet-head">' +
        '<div class="sheet-brand"><span class="sheet-mark">الدولي</span><small>أدوات ألمانية أصلية</small>' +
          '<span class="sheet-shop-phone">ت: <span class="num-ltr" dir="ltr">01024787222</span>' +
            '<span class="num-sep" aria-hidden="true">·</span>' +
            '<span class="num-ltr" dir="ltr">01002878301</span></span></div>' +
        '<div class="sheet-meta"><b>ملخص طلب</b><span>رقم الطلب: <span class="num-ltr" dir="ltr">' + esc(order.orderNumber || order.id) + '</span></span><span>التاريخ: ' + esc(dateText(order.createdAt)) + "</span></div>" +
      "</header>" +
      '<section class="sheet-customer">' +
        '<div><small>العميل</small><b>' + esc(order.customerName || "بدون اسم") + "</b></div>" +
        '<div><small>الهاتف</small><b><span class="num-ltr" dir="ltr">' + (esc(phone) || "—") + "</span></b></div>" +
        (order.customerAddress ? '<div class="wide"><small>العنوان</small><b>' + esc(order.customerAddress) + "</b></div>" : "") +
      "</section>" +
      '<table class="sheet-table"><thead><tr>' +
        '<th class="c-num">#</th><th class="c-name">المنتج</th><th class="c-qty">الكمية</th>' +
        '<th class="c-before">السعر قبل الخصم</th><th class="c-pct">الخصم</th><th class="c-saved">قيمة الخصم</th><th class="c-total">الإجمالي بعد الخصم</th>' +
      "</tr></thead><tbody>" +
        (rows || '<tr><td colspan="7">مفيش أصناف مسجلة على الطلب.</td></tr>') +
      "</tbody></table>" +
      '<div class="sheet-total"><div class="sheet-sum"><span>قبل الخصم</span><b>' + money(totals.before) + " ج.م</b></div>" +
        '<div class="sheet-sum is-saved"><span>وفّرت بالخصم</span><b>' + money(totals.saved) + " ج.م</b></div>" +
        '<div class="sheet-sum is-grand"><span>الإجمالي</span><b>' + esc(totalText) + "</b></div></div>" +
      '<section class="sheet-thanks"><b>شكرًا لثقتك في الدولي.</b>' +
        "<p>طلبك وصلنا، وهنراجعه ونكلمك لتأكيد التفاصيل والتوصيل. لو محتاج أي مساعدة في التركيب أو الاستخدام، إحنا موجودين.</p></section>" +
      '<footer class="sheet-foot">الأسعار بالجنيه المصري.</footer>' +
    "</article>";
}

function openSheet(order) {
  closeSheet();
  const overlay = document.createElement("div");
  overlay.className = "print-overlay";
  overlay.id = "printOverlay";
  overlay.innerHTML = sheetHtml(order);
  document.body.appendChild(overlay);
  document.body.classList.add("sheet-open");
  $("#doPrint").addEventListener("click", () => window.print());
  $("#closeSheet").addEventListener("click", closeSheet);
  overlay.addEventListener("click", event => { if (event.target === overlay) closeSheet(); });
}

function closeSheet() {
  const overlay = $("#printOverlay");
  if (overlay) overlay.remove();
  document.body.classList.remove("sheet-open");
}

/* ---------------- order actions ---------------- */

/* The message he sends the customer after moving an order along, in his voice, with what the
   customer actually ordered: one bullet per line, the product name as it stands on the order and
   its quantity, and the shop's closing line last. «جديد» has no message: a new order is answered
   from the WhatsApp order itself. An order with no readable lines falls back to the plain line
   rather than sending an empty list. */
const STATUS_MESSAGES = {
  confirmed: { head: order => "طلبك رقم " + order + " اتأكد وهنبدأ نجهزه", close: "شكراً لتواصلك معانا — الدولي" },
  shipped: { head: order => "طلبك رقم " + order + " اتشحن النهاردة وهيبقى معاك قريب", close: "شكراً لتواصلك معانا — الدولي" },
  delivered: { head: order => "طلبك رقم " + order + " وصل", close: "شكراً لتواصلك معانا، ونتمنى يعجبك — الدولي" },
  cancelled: { head: order => "طلبك رقم " + order + " اتلغى", close: "لو احتجت أى حاجة احنا تحت أمرك — الدولي" }
};

/* One bullet per ordered line: the name exactly as the order carries it, and the quantity. */
function statusMessageLines(order) {
  const items = Array.isArray(order && order.items) ? order.items : [];
  return items.map(item => {
    const name = String((item && item.name) || "").trim();
    if (!name) return "";
    const qty = Math.max(1, Number(item && item.qty) || 1);
    return "• " + name + " × " + qty;
  }).filter(Boolean);
}

function statusMessageFor(order, status) {
  const message = STATUS_MESSAGES[String(status || "")];
  if (!message) return "";
  const number = String((order && (order.orderNumber || order.id)) || "").trim();
  if (!number) return "";
  const lines = statusMessageLines(order);
  const head = message.head(number);
  return lines.length ? head + ":\n" + lines.join("\n") + "\n" + message.close : head + ". " + message.close;
}

/* The chat with the message ready to send. Empty when the status has no message or the stored
   number cannot be dialled, so nothing opens on a number that goes nowhere. */
function statusWhatsAppUrl(order, status) {
  const text = statusMessageFor(order, status);
  const number = whatsappNumberFor(order && order.customerPhone);
  if (!text || !number) return "";
  return "https://wa.me/" + number + "?text=" + encodeURIComponent(text);
}

/* Send him to the customer's chat once the change is saved. A window the browser refused is
   reported instead of silently doing nothing, and a number that cannot be dialled says so. */
function openStatusChat(tab, url, dialable, statusValue) {
  if (statusValue === "new") return;
  if (!url) {
    if (!dialable) toast("اتحفظت الحالة، بس رقم الواتساب ناقص فمفيش رسالة تفتح.", "err");
    return;
  }
  if (tab && !tab.closed) { try { tab.location.href = url; return; } catch (_) {} }
  const opened = window.open(url, "_blank");
  if (!opened) toast("اتحفظت الحالة. المتصفح منع فتح واتساب — دوس زر واتساب جنب الطلب.", "err");
}

/* An order that lives in the site's own log only: its status is written back to the same log,
   so the dropdown works with no Firebase copy involved. Inventory is not touched here, because
   the log does not carry product ids. */
async function changeLogOrderStatus(select) {
  const orderNumber = select.dataset.orderLogStatus;
  const statusValue = select.value;
  const order = state.orders.find(item => String(item.orderNumber) === String(orderNumber));
  if (!order) return;
  /* The control saves on a click, not only on a change, so merely opening the dropdown used
     to write the status it already had. Nothing is written unless it really changed. */
  if (statusValue === String(order.logStatus || order.status || "new")) return;
  /* The chat window is opened now, while the change still counts as his own tap; it is pointed
     at WhatsApp only after the status is saved, so a blocked window can never cost the change. */
  const waUrl = statusWhatsAppUrl(order, statusValue);
  const waTab = waUrl ? window.open("about:blank", "_blank") : null;
  const dialable = !!whatsappNumberFor(order.customerPhone);
  select.disabled = true;
  let saved = false;
  try {
    const response = await fetchWithTimeout("/api/admin/order-status", {
      method: "POST",
      cache: "no-store",
      headers: { "content-type": "application/json", accept: "application/json", authorization: "Bearer " + await token() },
      body: JSON.stringify({ orderNumber: orderNumber, status: statusValue })
    }, 10000);
    const payload = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(payload.error || ("HTTP " + response.status));
    state.orders = state.orders.map(item => String(item.orderNumber) === String(orderNumber) ? Object.assign({}, item, { status: statusValue, logStatus: statusValue }) : item);
    saved = true;
    toast("اتحفظت حالة الطلب " + orderNumber + " — " + (ORDER_LABELS[statusValue] || statusValue), "ok");
  } catch (error) {
    toast("تعذر حفظ حالة الطلب: " + errorText(error), "err");
  } finally {
    if (!saved && waTab) { try { waTab.close(); } catch (_) {} }
    if (saved) openStatusChat(waTab, waUrl, dialable, statusValue);
    render();
  }
}

async function changeOrderStatus(select) {
  const id = select.dataset.orderStatus;
  const statusValue = select.value;
  const order = state.orders.find(item => item.id === id);
  if (!order) return;
  const previousStatus = order.status || "new";
  /* The control is bound to a click, so opening the menu used to rewrite the status it
     already had — including on an order nobody touched. Only a real change is saved. */
  if (statusValue === previousStatus) return;
  const needsDeduction = statusValue === "confirmed" && previousStatus !== "confirmed" && (!order.inventoryDeducted || order.inventoryRestored);
  const needsRestock = statusValue === "cancelled" && previousStatus === "confirmed" && order.inventoryDeducted && !order.inventoryRestored;
  if (needsDeduction && !window.confirm("تأكيد الطلب هيقلّل الكمية. نكمل؟")) { render(); return; }
  if (needsRestock && !window.confirm("إلغاء الطلب هيرجع الكميات للمخزون. نكمل؟")) { render(); return; }
  /* Same as the log path: the chat window is opened while his tap still counts, and pointed at
     WhatsApp only after the status is written, so a blocked window never costs the change. */
  const waUrl = statusWhatsAppUrl(order, statusValue);
  const waTab = waUrl ? window.open("about:blank", "_blank") : null;
  const dialable = !!whatsappNumberFor(order.customerPhone);
  select.disabled = true;
  let saved = false;
  try {
    if (needsDeduction || needsRestock) {
      await runTransaction(db, async transaction => {
        const orderRef = doc(db, "orders", id);
        const orderSnap = await transaction.get(orderRef);
        if (!orderSnap.exists()) throw new Error("الطلب غير موجود.");
        const data = orderSnap.data();
        const items = Array.isArray(data.items) ? data.items : [];
        if (!items.length) throw new Error("الطلب مفيهوش منتجات.");
        const deduct = statusValue === "confirmed";
        if (deduct && data.inventoryDeducted && !data.inventoryRestored) { transaction.update(orderRef, { status: "confirmed", updatedAt: serverTimestamp() }); return; }
        if (!deduct && (!data.inventoryDeducted || data.inventoryRestored)) { transaction.update(orderRef, { status: "cancelled", updatedAt: serverTimestamp() }); return; }
        const reads = [];
        for (const item of items) {
          const productId = String(item.id || "");
          const qty = Number(item.qty);
          if (!productId || !Number.isInteger(qty) || qty < 1) throw new Error("بيانات كمية غير صحيحة في الطلب.");
          const ref = doc(db, "products", productId);
          const snap = await transaction.get(ref);
          if (!snap.exists()) throw new Error("المنتج رقم " + productId + " مش موجود في المنتجات.");
          reads.push({ ref, data: snap.data(), qty, id: productId });
        }
        reads.forEach(entry => {
          const stock = entry.data.stock;
          if (Number.isInteger(stock) && stock >= 0) {
            if (deduct && stock < entry.qty) throw new Error("الكمية مش كافية للمنتج رقم " + entry.id + ". المتاح " + stock + " والمطلوب " + entry.qty + ".");
            transaction.update(entry.ref, { stock: deduct ? stock - entry.qty : stock + entry.qty, updatedAt: serverTimestamp() });
          }
        });
        transaction.update(orderRef, deduct
          ? { status: "confirmed", inventoryDeducted: true, inventoryRestored: false, inventoryDeductedAt: serverTimestamp(), updatedAt: serverTimestamp() }
          : { status: "cancelled", inventoryRestored: true, inventoryRestoredAt: serverTimestamp(), updatedAt: serverTimestamp() });
      });
    } else {
      await updateDoc(doc(db, "orders", id), { status: statusValue, updatedAt: serverTimestamp() });
    }
    order.status = statusValue;
    saved = true;
    render();
    toast("تم تحديث حالة الطلب", "ok");
  } catch (error) {
    toast("تعذر تحديث الحالة: " + (error && error.message ? error.message : "خطأ"), "err");
  } finally {
    if (!saved && waTab) { try { waTab.close(); } catch (_) {} }
    if (saved) openStatusChat(waTab, waUrl, dialable, statusValue);
    render();
  }
}

async function deleteOrder(id) {
  const order = state.orders.find(item => item.id === id);
  if (!order) return;
  const number = String(order.orderNumber || "");
  if (!window.confirm("حذف الطلب " + (number || id) + "؟")) return;
  try {
    /* The site's own log is deleted first and its answer is checked: a delete that did not
       happen must not disappear from the screen only to come back on the next reload. */
    if (number) {
      const response = await fetchWithTimeout("/api/admin/order?number=" + encodeURIComponent(number), {
        method: "DELETE",
        cache: "no-store",
        headers: { accept: "application/json", authorization: "Bearer " + await token() }
      }, 10000);
      const payload = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(payload.error || ("HTTP " + response.status));
    }
    /* The Firebase copy is the mirror: it goes too when there is one, and a failure there is
       reported rather than hidden. */
    if (!String(id).startsWith("d1-")) {
      await deleteDoc(doc(db, "orders", id));
    } else if (number) {
      /* The D1 copy is the site's own record, but the Firestore document written by the
         checkout is still there and the panel merges both — so deleting only the D1 row
         made the order come back on the next reload. */
      await deleteDoc(doc(db, "orders", number));
    }
    state.orders = state.orders.filter(item => item.id !== id);
    render();
    toast("تم حذف الطلب " + (number || ""), "ok");
  } catch (error) {
    if (isQuotaError(error)) toast(blockOnQuota(error, "أحذف الطلب"), "err");
    else toast("تعذر حذف الطلب: " + (error && error.message ? error.message : "خطأ"), "err");
  }
}

/* ---------------- reviews ---------------- */

async function loadReviews() {
  state.reviewsError = null;
  try {
    const snapshot = await getDocs(query(collection(db, "pendingReviews"), orderBy("createdAt", "desc"), limit(60)));
    state.reviews = snapshot.docs.map(item => Object.assign({ pendingId: item.id }, item.data()));
  } catch (error) {
    const code = error && error.code ? String(error.code) : "";
    state.reviewsError = /permission|insufficient/i.test(code + " " + (error && error.message || "")) ? "rules"
      : (error && error.message ? error.message : "تعذر تحميل التقييمات");
  } finally {
    state.reviewsReady = true;
    render();
  }
}

function stars(rating) {
  const value = Math.max(0, Math.min(5, Number(rating) || 0));
  return '<span class="stars" aria-label="' + value + ' من 5">' + "★".repeat(value) + '<i>' + "★".repeat(5 - value) + "</i></span>";
}

function reviewCard(review) {
  const product = state.products.find(item => idOf(item) === String(review.productId));
  return '<article class="rcard">' +
    '<div class="rhead">' + stars(review.rating) + "<small>" + esc(dateText(review.createdAt)) + "</small></div>" +
    '<p class="rtext">' + esc(review.text || "بدون نص") + "</p>" +
    '<div class="rmeta"><b>' + esc(review.name || "عميل") + "</b><span>" + esc(product ? String(product.name).slice(0, 48) : "منتج رقم " + review.productId) + "</span></div>" +
    '<div class="oactions"><button class="btn primary small" type="button" data-approve-review="' + esc(review.pendingId) + '">انشر التقييم</button>' +
      askBlock("review:" + String(review.pendingId), '<button class="btn ghost small danger-text" type="button" data-ask="review:' + esc(review.pendingId) + '">حذف</button>') + "</div>" +
  "</article>";
}

function reviewsScreen() {
  let body;
  if (!state.reviewsReady) body = skeleton(3);
  else if (state.reviewsError === "rules") body = '<div class="rules-note"><b>التقييمات المستنية مش مسموح تقراها لسه</b>' +
      "قواعد Firebase المنشورة مش فيها صلاحية قراءة التقييمات المستنية، فالصفحة مش شايفاها. القواعد الجاهزة موجودة في ملف <code>firebase-security-rules.txt</code> في المستودع بس لسه متنشرتش." +
      "<ol><li>افتح Firebase Console ← Firestore ← Rules</li><li>الصق محتوى الملف</li><li>اضغط Publish</li></ol>" +
      "بعد النشر، التقييمات هتظهر هنا وهتقدر تنشرها أو تحذفها.</div>";
  else if (state.reviewsError) body = '<div class="err">تعذر تحميل التقييمات (' + esc(state.reviewsError) + ').<br><button type="button" id="retryReviews">حاول تاني</button></div>';
  else if (!state.reviews.length) body = '<div class="empty"><b>مفيش تقييمات مستنية</b>أي تقييم جديد من عميل هيقف هنا لحد ما توافق عليه.</div>';
  else body = state.reviews.map(reviewCard).join("");
  return '<section class="wrap">' +
    '<div class="screen-head"><h1>التقييمات</h1><p>التقييمات اللي مستنية موافقتك. مش بتظهر في المتجر غير لما تنشرها.</p></div>' +
    '<div class="listmeta"><span><strong>' + (state.reviewsReady ? state.reviews.length : 0) + "</strong> تقييم مستني</span><span>مفيش حذف من غير سؤال</span></div>" +
    '<div class="olist">' + body + "</div></section>";
}

async function decideReview(pendingId, approve) {
  const review = state.reviews.find(item => item.pendingId === pendingId);
  if (!review) return;
  try {
    if (approve) {
      await updateDoc(doc(db, "productReviews", String(review.productId), "reviews", String(review.reviewId)), { approved: true });
    } else {
      await deleteDoc(doc(db, "productReviews", String(review.productId), "reviews", String(review.reviewId)));
    }
    await deleteDoc(doc(db, "pendingReviews", pendingId));
    state.reviews = state.reviews.filter(item => item.pendingId !== pendingId);
    render();
    toast(approve ? "تم نشر التقييم" : "تم حذف التقييم", "ok");
  } catch (error) {
    if (isQuotaError(error)) toast(blockOnQuota(error, "أنفذ الطلب"), "err");
    else toast("تعذر تنفيذ الطلب: " + (error && error.message ? error.message : "خطأ"), "err");
  }
}

/* ---------------- numbers ---------------- */

function shiftDay(day, offset) {
  const date = new Date(day + "T12:00:00Z");
  date.setUTCDate(date.getUTCDate() + offset);
  return date.toISOString().slice(0, 10);
}

async function loadNumbers() {
  state.numbersError = null;
  try {
    const headers = { accept: "application/json", authorization: "Bearer " + await token() };
    const visitsResponse = await fetchWithTimeout("/api/admin/visits", { cache: "no-store", headers }, 9000);
    if (!visitsResponse.ok) throw new Error("HTTP " + visitsResponse.status);
    const visits = await visitsResponse.json();
    /* الزيارات بترجع الأول: الرئيسية تعرض أرقامها من غير ما تستنى النداءات التانية. */
    state.numbers = { visits, sources: (state.numbers || {}).sources || [], views: (state.numbers || {}).views || [], events: (state.numbers || {}).events || [] };
    state.numbersReady = true;
    state.numbersFromCache = 0;
    state.numbersFreshAt = Date.now();
    render();
    saveHomeSnapshot();
    const today = visits.today || new Date().toISOString().slice(0, 10);
    const from = shiftDay(today, -29);
    const [sourcesResponse, viewsResponse, eventsResponse, smartResponse, liveResponse] = await Promise.all([
      fetchWithTimeout("/api/traffic-source?from=" + from + "&to=" + today, { cache: "no-store", headers }, 8000),
      fetchWithTimeout("/api/product-view-count?from=" + from + "&to=" + today, { cache: "no-store", headers: { accept: "application/json" } }, 8000),
      fetchWithTimeout("/api/store-events?from=" + from + "&to=" + today, { cache: "no-store", headers }, 8000),
      fetchWithTimeout("/api/admin/smart-numbers", { cache: "no-store", headers }, 9000).catch(() => null),
      fetchWithTimeout("/api/admin/live-visitors", { cache: "no-store", headers }, 8000).catch(() => null)
    ]);
    if (smartResponse && smartResponse.ok) {
      state.smart = await smartResponse.json().catch(() => null);
      state.smartError = state.smart ? null : "تعذر تحميل الأرقام الذكية";
    } else {
      state.smartError = "تعذر تحميل الأرقام الذكية";
    }
    if (liveResponse && liveResponse.ok) state.live = await liveResponse.json().catch(() => state.live);
    const sources = sourcesResponse.ok ? await sourcesResponse.json() : { items: [] };
    const views = viewsResponse.ok ? await viewsResponse.json() : { items: [] };
    const events = eventsResponse.ok ? await eventsResponse.json() : { items: [] };
    const clearsResponse = await fetchWithTimeout("/api/store-events-clear", { cache: "no-store", headers }, 8000);
    const clears = clearsResponse.ok ? await clearsResponse.json() : { items: [] };
    state.numbers = { visits, sources: sources.items || [], views: views.items || [], events: events.items || [] };
    state.eventsReady = true;
    state.clears = clears.items || [];
    saveHomeSnapshot();
  } catch (error) {
    state.numbersError = error && error.message ? error.message : "تعذر تحميل الأرقام";
  } finally {
    state.numbersReady = true;
    render();
    if (!state.geo && !state.geoLoading) loadVisitGeo();
  }
}

/* ---------------- visits: where from ----------------
   The geography is read from the same pageview table the visits block above uses, through
   its own owner-only endpoint, so the two blocks always describe the same visits. The
   period is a switch rather than a second screen: he reads this on a phone, in one thumb. */

const GEO_PERIODS = [["1", "اليوم"], ["7", "7 أيام"], ["30", "30 يوم"]];

/* A country outside Egypt is shown by its name, in Arabic, without a table to maintain. */
function countryName(code) {
  try {
    const names = new Intl.DisplayNames(["ar"], {type: "region"});
    return names.of(String(code || "")) || String(code || "");
  } catch (_) {
    return String(code || "");
  }
}

function geoAreaLabel(area) {
  if (!area) return "";
  /* Two rows are not places: the visits recorded before the place columns existed, and the
     long tail of small places folded together so the list stays readable. */
  if (area.key === "unknown") return "مكان غير معروف";
  if (area.key === "more") return "أماكن تانية";
  if (area.egypt) return area.label || "مصر — محافظة غير معروفة";
  return countryName(area.country);
}

/* A Cairo day key ("2026-12-13") reads badly inside Arabic text, where it reverses on screen.
   The panel says the day in the same words it says everything else. */
function arabicDay(day) {
  const match = String(day || "").match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!match) return String(day || "");
  try {
    return new Intl.DateTimeFormat("ar-EG-u-nu-latn", {day: "numeric", month: "long", year: "numeric"})
      .format(new Date(match[1] + "-" + match[2] + "-" + match[3] + "T12:00:00Z"));
  } catch (_) {
    return String(day || "");
  }
}

async function loadVisitGeo() {
  if (state.geoLoading) return;
  state.geoLoading = true;
  state.geoError = null;
  try {
    const headers = {accept: "application/json", authorization: "Bearer " + await token()};
    const response = await fetchWithTimeout("/api/admin/visit-geo?days=" + encodeURIComponent(String(state.geoDays || "7")), {cache: "no-store", headers}, 9000);
    if (!response.ok) throw new Error("HTTP " + response.status);
    state.geo = await response.json();
  } catch (error) {
    state.geoError = error && error.message ? error.message : "تعذر تحميل أماكن الزيارات";
  } finally {
    state.geoLoading = false;
    render();
  }
}

function setGeoPeriod(value) {
  const next = String(value || "7");
  if (String(state.geoDays) === next) return;
  state.geoDays = next;
  state.geoOpen = null;
  state.geo = null;
  loadVisitGeo();
  render();
}

function toggleGeoArea(key) {
  const areas = state.geo && Array.isArray(state.geo.areas) ? state.geo.areas : [];
  const area = areas.find(item => item.key === key);
  if (!area || !Array.isArray(area.cities) || !area.cities.length) return;
  state.geoOpen = state.geoOpen === key ? null : key;
  render();
}

function visitGeoBlock() {
  const days = String(state.geoDays || "7");
  const switcher = '<div class="geoswitch" role="group" aria-label="المدة">' +
    GEO_PERIODS.map(item => '<button type="button"' + (days === item[0] ? ' class="is-on"' : "") +
      ' data-geo-period="' + item[0] + '" aria-pressed="' + (days === item[0] ? "true" : "false") + '">' + item[1] + "</button>").join("") +
    "</div>";
  /* The block says what its numbers are, in the block itself: "governorate" reads as exact
     to someone who does not know the data comes from the visitor's network. */
  const note = '<p class="hint">الأماكن دي تقريبية من شبكة الزائر: البلد والمحافظة والمدينة اللي شبكة الدخول متسجلة عليها، مش GPS ومش عنوان. الزائر بيتحسب مرة واحدة في اليوم.</p>' +
    /* He will compare this total with the visits tile above it. They are the same visits, so
       say which pages they are, or the two numbers will look like they disagree. */
    '<p class="hint">والعدّ بيمشي على صفحات المتجر الحقيقية: الرئيسية والمنتجات وصفحة المنتج والماركات والمفضلة، وبيستبعد الروبوتات وزياراتك انت.</p>' +
    /* What the figure is, in the same breath as the figure: a visitor once a day, not a
       page opening, and not one person followed across days. */
    '<p class="hint">الرقم جنب كل محافظة هو عدد الزوار: الزائر بيتحسب مرة واحدة في اليوم، فلو رجع يوم تاني بيتعد تاني. مش عدد فتحات الصفحات.</p>';
  const head = '<div class="block-head"><h2>زيارات الموقع — من أين</h2></div>';
  if (state.geoError) return head + switcher + '<div class="err">أماكن الزيارات مش راجعة دلوقتي.<br><button type="button" id="retryGeo">حاول تاني</button></div>' + note;
  const geo = state.geo;
  if (!geo) return head + switcher + skeleton(3) + note;
  if (geo.ready === false) return head + switcher + '<div class="err">تسجيل أماكن الزيارة مش شغال على قاعدة البيانات دي دلوقتي، فالبلوك فاضي. الزيارات نفسها بتتحسب عادي فوق.</div>' + note;
  const areas = Array.isArray(geo.areas) ? geo.areas : [];
  if (!areas.length) {
    return head + switcher +
      '<div class="empty"><b>لسه مفيش زيارات متسجلة</b>العدّ بدأ من دلوقتي. أول ما حد يفتح الموقع هيتكتب هنا المحافظة اللي دخل منها.</div>' + note;
  }
  const rows = areas.map(area => {
    const cities = Array.isArray(area.cities) ? area.cities : [];
    const open = state.geoOpen === area.key;
    /* The bar is the same number as the share beside it, so the two cannot disagree. */
    const width = Math.max(4, Number(area.share) || 0);
    const rowHead = '<button type="button" class="geohead" data-geo-area="' + esc(area.key) + '"' +
        (cities.length ? ' aria-expanded="' + (open ? "true" : "false") + '"' : ' tabindex="-1"') + ">" +
        '<span class="geoname">' + esc(geoAreaLabel(area)) + "</span>" +
        '<span class="geonum">' + money(area.visitors) + "</span>" +
        '<span class="geoshare">' + (Number(area.share) || 0) + "%</span>" +
        '<i class="geocaret" aria-hidden="true">' + (cities.length ? (open ? "▴" : "▾") : "") + "</i>" +
      "</button>";
    const cityList = open && cities.length ? '<div class="geocities">' + cities.map(city =>
      '<div class="geocity"><span>' + esc(city.name) + '</span><b>' + money(city.visitors) + ' <i class="unit">زائر</i></b></div>').join("") + "</div>" : "";
    return '<div class="georow' + (open ? " is-open" : "") + '">' + rowHead +
      '<div class="geobar"><i style="width:' + width + '%"></i></div>' + cityList + "</div>";
  }).join("");
  const foot = '<div class="geofoot"><span>إجمالي الزوار في الفترة</span><b>' + money(geo.total) + "</b></div>";
  const since = geo.since ? '<p class="hint">العدّ شغال من يوم ' + esc(arabicDay(geo.since)) + "، وأي زيارة قبله مش محسوبة هنا.</p>" : "";
  /* The «مكان غير معروف» row is part of the total, so it is explained as a row, not as a
     number hanging beside it. With no such visits there is nothing to explain. */
  const missing = Number(geo.missing) > 0
    ? '<p class="hint">و«مكان غير معروف» دول زيارات اتسجلت قبل ما الفصل ده يتشغّل، فمكانهم مش متسجل — محسوبين في الإجمالي.</p>'
    : "";
  /* The three numbers in each row are named once above them, so nothing needs explaining:
     the governorate, its visitors, and its share of all visitors. */
  const columns = '<div class="geocols" aria-hidden="true"><span>المكان</span><span>زائر</span><span>من الإجمالي</span><i></i></div>';
  return head + switcher + columns + '<div class="geolist">' + rows + "</div>" + foot + since + missing + note;
}

/* Clearing asks first, and says what it does and does not touch. It hides numbers from the
   cut-off on; it never deletes events, orders, products or anyone's cart. */
async function clearAnalyticsReport(report, productName) {
  const label = CLEAR_REPORT_LABELS[report] || report;
  const scope = productName ? "أرقام «" + productName + "» في تقرير «" + label + "»" : "تقرير «" + label + "» كله";
  const ok = window.confirm(
    "هيتم إخفاء " + scope + " من أول دلوقتي.\n\n" +
    "الزيارات والطلبات والمنتجات وسلال العملاء مش هيتأثروا، ومفيش أي بيانات بتتمسح.\n" +
    "تقدر ترجّع الأرقام في أي وقت من زرار «استرجاع» تحت نفس التقرير.\n\nنكمل؟"
  );
  if (!ok) return;
  try {
    const response = await fetch("/api/store-events-clear", {
      method: "POST",
      headers: { "content-type": "application/json", accept: "application/json", authorization: "Bearer " + await token() },
      body: JSON.stringify({ report, productName: productName || "" })
    });
    if (!response.ok) throw new Error("HTTP " + response.status);
    toast("اتظبط. الأرقام دي مش هتتحسب من دلوقتي، والبيانات لسه موجودة.", "ok");
  } catch (error) {
    toast("مقدرتش أنفذ المسح. جرّب تاني.", "err");
  }
  loadNumbers();
}

async function restoreAnalyticsClear(ids) {
  const list = String(ids || "").split(",").map(item => item.trim()).filter(Boolean);
  if (!list.length) return;
  try {
    for (const id of list) {
      const response = await fetch("/api/store-events-clear?id=" + encodeURIComponent(id), {
        method: "DELETE",
        headers: { accept: "application/json", authorization: "Bearer " + await token() }
      });
      if (!response.ok) throw new Error("HTTP " + response.status);
    }
    toast("رجعت الأرقام زي ما كانت.", "ok");
  } catch (error) {
    toast("مقدرتش أرجّع الأرقام. جرّب تاني.", "err");
  }
  loadNumbers();
}

const SOURCE_LABELS = {
  google: "جوجل", facebook: "فيسبوك", instagram: "إنستجرام", whatsapp: "واتساب",
  tiktok: "تيك توك", youtube: "يوتيوب", chatgpt: "شات جي بي تي", bing: "بينج",
  direct: "دخول مباشر", other: "أخرى"
};
/* An unknown host is stored as «other.<host>», so the block can still say «أخرى» while the
   host itself is kept in the data and can be named once it matters. */
function sourceLabelOf(key) {
  const name = String(key || "");
  if (SOURCE_LABELS[name]) return SOURCE_LABELS[name];
  if (name.indexOf("other.") === 0) return SOURCE_LABELS.other;
  return name;
}
function sourceIsOther(key) { return String(key || "").indexOf("other") === 0; }

/* The two report blocks carry their own clear controls. A clear hides numbers from a cut-off
   on, it never deletes anything, and every clear can be undone from the same block. */
const CLEAR_REPORT_LABELS = { cart: "إضافة للسلة", whatsapp: "ضغطات واتساب" };

function blockHead(report, title) {
  return '<div class="block-head"><h2>' + title + "</h2>" +
    '<button class="clearall" type="button" data-clear-report="' + report + '">مسح التقرير</button></div>';
}

/* آخر يوم اتسحب منه تقرير: منه الرقم اللي فوق بيقول «من أول اليوم ده» بدل «آخر 30 يوم»،
   عشان الرقم يفسر نفسه من غير ما تحتاج تفتكر إنك مسحت التقرير. */
function latestClearDay(report) {
  /* المسح على منتج واحد بيخفي سطره هو بس، فمش المفروض يغيّر جملة الرقم اللي فوق.
     الجملة دي بتتغير لما التقرير كله يتسحب. */
  const days = (state.clears || []).filter(row => row.report === report && !String(row.productName || "").trim())
    .map(row => String(row.clearedBefore || "").slice(0, 10)).filter(Boolean).sort();
  return days.length ? days[days.length - 1] : "";
}

function clearsFoot(report) {
  const rows = (state.clears || []).filter(row => row.report === report);
  /* المسح الواحد ممكن يتضغط أكتر من مرة على نفس الحاجة، وآخر مرة هي اللي شغالة. فالقائمة
     بتعرض سطر واحد لكل حاجة مع تاريخه وعدد مرات المسح، بدل حيطة من نفس السطر متكرر.
     و«استرجاع» بيرجّع كل المسحات اللي على السطر ده مرة واحدة. */
  const groups = new Map();
  rows.forEach(row => {
    const key = String(row.productName || "");
    const entry = groups.get(key) || { key, ids: [], count: 0, latest: "" };
    entry.ids.push(String(row.id));
    entry.count += 1;
    const at = String(row.clearedBefore || row.createdAt || "");
    if (at > entry.latest) entry.latest = at;
    groups.set(key, entry);
  });
  const list = Array.from(groups.values())
    .sort((a, b) => String(b.latest).localeCompare(String(a.latest)))
    .map(entry =>
      '<div class="lrow"><span>' + (entry.key && !/^منتج من غير اسم/.test(entry.key) ? "منتج «" + esc(entry.key) + "»" : entry.key ? "منتج من غير اسم" : "التقرير كله") + "</span>" +
      "<small>مخفي من أول " + esc(arabicDay(String(entry.latest).slice(0, 10))) +
      (entry.count > 1 ? " · " + money(entry.count) + " مرات" : "") + "</small>" +
      '<button class="clearrow" type="button" data-restore-clear="' + esc(entry.ids.join(",")) + '">استرجاع</button></div>'
    ).join("");
  return '<div class="clears">' +
    '<p class="hint">' + (rows.length ? "الأرقام دي مستخبية من التقرير، والبيانات نفسها موجودة:" : "مفيش أرقام مستخبية في التقرير ده.") + "</p>" +
    list + "</div>";
}

/* ---------------- cart adds (السلة) ---------------- */

/* Every add-to-cart is its own row on the server, so this screen shows the real date and
   the exact time (to the minute) of each one, newest first, and pages further back. */
function cartStamp(value) {
  const date = new Date(value);
  if (!date || isNaN(date.getTime())) return "";
  try {
    return new Intl.DateTimeFormat("ar-EG-u-nu-latn", {
      timeZone: "Africa/Cairo", weekday: "short", day: "numeric", month: "long", hour: "numeric", minute: "2-digit"
    }).format(date);
  } catch (_) {
    return date.toISOString().slice(0, 16).replace("T", " ");
  }
}

async function loadCartEvents(more) {
  if (more && (!state.cartNext || state.cartLoadingMore)) return;
  if (more) state.cartLoadingMore = true;
  else state.cartError = null;
  if (!more) state.cartReady = false;
  render();
  try {
    const params = new URLSearchParams({ limit: "40" });
    if (more && state.cartNext) {
      params.set("before", state.cartNext.before);
      params.set("beforeId", state.cartNext.id);
    }
    const response = await fetchWithTimeout("/api/admin/cart-events?" + params.toString(), {
      cache: "no-store",
      headers: { accept: "application/json", authorization: "Bearer " + await token() }
    }, 9000);
    const payload = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(payload.error || ("HTTP " + response.status));
    const rows = Array.isArray(payload.rows) ? payload.rows : [];
    state.cartEvents = more ? state.cartEvents.concat(rows) : rows;
    state.cartToday = payload.today || { count: 0, visitors: 0 };
    state.cartTotal = Number(payload.total) || 0;
    state.cartNext = payload.nextBefore ? { before: payload.nextBefore, id: payload.nextBeforeId || "" } : null;
  } catch (error) {
    if (!more) state.cartError = errorText(error);
    else toast("تعذر تحميل الأقدم: " + errorText(error), "err");
  } finally {
    state.cartReady = true;
    state.cartLoadingMore = false;
    render();
  }
}

/* Did this cart become an order? The only thing that identifies the same shopper on both
   sides is the browser's own visitor id, which the storefront now sends with the order and
   which the cart log already writes. Nothing else is used: the cart log carries no name and
   no phone, so a time window or a product name would be a guess. When either side has no
   visitor id the answer is «مش واضح», never a made-up «بقى طلب». */
function cartOrderState(row) {
  const visitor = String((row && row.visitor) || "");
  const orders = Array.isArray(state.orders) ? state.orders : [];
  if (!visitor) return { kind: "unknown" };
  /* The order must come after the add: a row cannot have become an order placed before it. */
  const rowAt = new Date(row.createdAt || 0).getTime() || 0;
  const hit = orders.find(order => String(order.visitorId || "").slice(0, 8) === visitor &&
    (new Date(order.createdAt || 0).getTime() || 0) >= rowAt);
  if (hit) return { kind: "order", number: String(hit.orderNumber || hit.id || "") };
  /* An order placed before this build has no visitor id at all, so a cart row cannot be
     cleared of it. Only say «لسه» when every order in the window can be compared. */
  const comparable = orders.some(order => String(order.visitorId || ""));
  return comparable ? { kind: "none" } : { kind: "unknown" };
}

function cartStateBadge(row) {
  const found = cartOrderState(row);
  if (found.kind === "order") return '<span class="ce-state is-order">بقى طلب ' + esc(found.number) + "</span>";
  if (found.kind === "none") return '<span class="ce-state is-pending">لسه</span>';
  /* «قديم» reads as a fact about the row, not a question he has to answer: the add is older
     than the day orders started carrying a visitor id. */
  return '<span class="ce-state is-unknown" title="الصف ده أقدم من التتبع الجديد: مفيش رقم زائر على الطلب اللي جنبه، فمش ممكن نتأكد لو بقى طلب.">قديم</span>';
}

/* A stored page path, in words a shop owner reads without asking. Anything that is not
   named here is folded into «صفحات أخرى» rather than shown as a raw file path. */
function pageNameFor(path) {
  const raw = String(path || "").split("#")[0].split("?")[0].trim();
  const trimmed = raw.replace(/\/+$/, "").replace(/\.html$/i, "");
  const key = (trimmed || "/").toLowerCase();
  if (key === "/" || key === "/index" || key === "/home") return "الرئيسية";
  if (key === "/products") return "المنتجات";
  if (key === "/product") return "صفحة منتج";
  if (/^\/product\/[^/]+$/.test(key)) {
    const id = key.split("/").pop();
    const found = (state.products || []).find(item => String(item.id) === String(id));
    return found && found.name ? "صفحة منتج — " + String(found.name).slice(0, 34) : "صفحة منتج";
  }
  if (key === "/ai-catalog" || key === "/catalog") return "الكتالوج";
  if (key === "/favorites") return "المفضلة";
  if (key === "/cart") return "السلة";
  if (key === "/admin" || key === "/panel") return "لوحة الإدارة";
  if (key === "/brands") return "الماركات";
  if (/^\/brands\/[^/]+$/.test(key)) return "صفحة ماركة";
  if (key === "/stock") return "الكمية";
  if (key === "/offers-share") return "صفحة العروض";
  if (key === "/assistant" || key === "/advisor") return "المساعد";
  if (key === "/scan") return "المسح";
  return "";
}

/* Deleting one add-to-cart row: he confirms on the row itself, the row goes, and the two
   counters above are corrected so they match what is left. Nothing else is touched. */
async function deleteCartEvent(id) {
  const row = (state.cartEvents || []).find(item => String(item.id) === String(id));
  if (!row) return;
  try {
    const response = await fetchWithTimeout("/api/admin/cart-event?id=" + encodeURIComponent(String(id)), {
      method: "DELETE",
      cache: "no-store",
      headers: { accept: "application/json", authorization: "Bearer " + await token() }
    }, 10000);
    const payload = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(payload.error || ("HTTP " + response.status));
    state.cartEvents = state.cartEvents.filter(item => String(item.id) !== String(id));
    state.cartTotal = Math.max(0, (Number(state.cartTotal) || 0) - 1);
    const day = cairoDayOf(row.createdAt);
    if (state.cartToday && day === state.cartToday.day) {
      state.cartToday = Object.assign({}, state.cartToday, { count: Math.max(0, (Number(state.cartToday.count) || 0) - 1) });
    }
    toast("اتحذف الصف من سجل السلة", "ok");
  } catch (error) {
    toast("تعذر حذف الصف: " + errorText(error), "err");
  } finally {
    state.askKey = null;
    render();
  }
}

/* The Cairo day a stored timestamp falls on, so «إضافات النهاردة» stays right after a delete. */
function cairoDayOf(value) {
  const when = new Date(value || 0);
  if (isNaN(when.getTime())) return "";
  const parts = new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Cairo", year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(when);
  const part = type => (parts.find(item => item.type === type) || {}).value || "";
  return part("year") + "-" + part("month") + "-" + part("day");
}

function cartScreen() {
  const head = '<div class="screen-head"><h1>السلة</h1><p>كل مرة حد يضيف منتج للسلة، بتاريخها وساعتها. التوقيت بتوقيت القاهرة.</p></div>';
  if (!state.cartReady) return '<section class="wrap">' + head + skeleton(4) + "</section>";
  if (state.cartError) {
    return '<section class="wrap">' + head +
      '<div class="err"><b>إضافات السلة مش راجعة دلوقتي.</b><br>' + esc(state.cartError) +
      '<br><button type="button" id="retryCart">حاول تاني</button></div></section>';
  }
  const today = state.cartToday || { count: 0, visitors: 0 };
  const metric = (label, value, note) => '<div class="metric"><span>' + label + "</span><strong>" + value + "</strong>" + (note ? "<small>" + note + "</small>" : "") + "</div>";
  const rows = state.cartEvents.map(row => {
    const name = String(row.productName || "").trim() || ("منتج " + (row.productId || ""));
    return '<div class="ce-row">' +
      '<div class="ce-main"><b>' + esc(name.slice(0, 90)) + '</b><span class="ce-qty">×' + money(row.itemCount || 1) + "</span></div>" +
      '<div class="ce-meta"><span class="ce-stamp">' + esc(cartStamp(row.createdAt)) + "</span>" +
        cartStateBadge(row) +
        (row.brand ? '<span class="ce-brand">' + esc(String(row.brand).slice(0, 24)) + "</span>" : "") +
        (row.visitor ? '<span class="ce-visitor">زائر ' + esc(row.visitor) + "</span>" : "") +
        askBlock("cart:" + String(row.id), '<button type="button" class="ce-del" data-ask="cart:' + esc(row.id) + '">حذف</button>') +
      "</div></div>";
  }).join("");
  const empty = state.cartEvents.length
    ? ""
    : '<p class="hint">مفيش إضافات للسلة متسجلة لسه. أول ما حد يضيف منتج هتلاقيه هنا بتاريخه وساعته.</p>';
  const more = state.cartNext
    ? '<button class="btn ghost ce-more" type="button" id="cartMore"' + (state.cartLoadingMore ? " disabled" : "") + ">" + (state.cartLoadingMore ? "بنجيب الأقدم…" : "شوف الأقدم") + "</button>"
    : (state.cartEvents.length ? '<p class="hint">دي كل الإضافات المسجلة.</p>' : "");
  return '<section class="wrap">' + head +
    '<div class="metrics">' +
      metric("إضافات النهاردة", money(today.count || 0), today.visitors ? today.visitors + " زائر" : "") +
      metric("إجمالي المسجّل", money(state.cartTotal || 0)) +
    "</div>" +
    '<div class="listmeta"><span><strong>' + (state.cartEvents.length || 0) + "</strong> إضافة معروضة</span><span>الأحدث فوق</span></div>" +
    '<div class="card-block"><h2>آخر الإضافات</h2>' + rows + empty + more + "</div>" +
  "</section>";
}

/* المفتاح بيكتب علامة على الجهاز ده وحده، ومفيش أي بصمة أو تخمين لأجهزة تانية. */
function toggleMyVisits() {
  let hidden = false;
  try { hidden = localStorage.getItem("dawly_hide_my_visits_v1") === "1"; } catch (_) {}
  try {
    if (hidden) localStorage.removeItem("dawly_hide_my_visits_v1");
    else localStorage.setItem("dawly_hide_my_visits_v1", "1");
  } catch (_) {}
  /* The pageviews he reads in الأرقام are counted on the server, before any page script runs,
     so the device has to say so on every request: a first-party cookie does that, and the
     worker skips counting any request that carries it. */
  try {
    document.cookie = hidden
      ? "dawly_no_count=; path=/; max-age=0; samesite=lax"
      : "dawly_no_count=1; path=/; max-age=31536000; samesite=lax";
  } catch (_) {}
  render();
  toast(hidden ? "الجهاز ده هيرجع يتحدد في الزيارات." : "الجهاز ده مش هيتحسب في الزيارات من دلوقتي.", "ok");
}

/* ---------------- الأرقام الذكية ----------------
   مدة الزائر، جديد/راجع، قمع الطلب، أحسن وقت، منتجات بتتشاف ومش بتتطلب،
   والمقارنات. البيانات من /api/admin/smart-numbers، واللي لسه بيتجمع بيقول
   كده بصراحة بدل رقم مخترع. */
function smartDurationText(sec) {
  const value = Math.max(0, Math.round(Number(sec) || 0));
  if (value < 60) return value + " ثانية";
  const minutes = Math.floor(value / 60);
  const rest = value % 60;
  return minutes + (minutes === 1 ? " دقيقة" : minutes === 2 ? " دقيقتين" : " دقايق") + (rest ? " و" + rest + " ثانية" : "");
}
function smartDelta(item, label) {
  if (!item) return "";
  const arrow = item.pct == null ? "" : item.pct > 0 ? "▲ " + item.pct + "%" : item.pct < 0 ? "▼ " + Math.abs(item.pct) + "%" : "زي ما هو";
  const cls = item.pct == null ? "" : item.pct > 0 ? " is-up" : item.pct < 0 ? " is-down" : "";
  return '<div class="lrow"><span>' + esc(label) + '</span><b>' + money(item.now) + '</b><small class="smart-delta' + cls + '">' +
    esc(arrow || ("قبلها " + money(item.before))) + "</small></div>";
}
function smartHourLabel(hour) {
  const h = Number(hour) || 0;
  const suffix = h < 12 ? "صباحًا" : "مساءً";
  const shown = h % 12 === 0 ? 12 : h % 12;
  return shown + " " + suffix;
}
let liveTimerStarted = false;
function startLiveTimer() {
  if (liveTimerStarted) return;
  liveTimerStarted = true;
  setInterval(async () => {
    if (!location.hash.includes("numbers") || document.hidden) return;
    try {
      const headers = { accept: "application/json", authorization: "Bearer " + await token() };
      const response = await fetchWithTimeout("/api/admin/live-visitors", { cache: "no-store", headers }, 8000);
      if (response.ok) { state.live = await response.json(); render(); }
    } catch (_) {}
  }, 60000);
}
/* أهم خطوة الأسبوع الجاي من بيانات حقيقية: أسعار ناقصة الأول، بعدها نايمة،
   بعدها نشر الأقوى. */
function weeklyNextStep(sleeping) {
  const noPrice = (state.products || []).filter(item => !item.hiddenFromStore && priceOf(item).kind === "inquiry").length;
  if (noPrice) return "سجّل أسعار المنتجات اللي من غير سعر، أولهم اللي الناس بتشوفه كتير.";
  if (sleeping && sleeping.length) return "انشر المنتجات النايمة واحد واحد أو غيّر صورهم.";
  const bp = (state.smart || {}).bestPost;
  if (bp) {
    const product = (state.products || []).find(item => idOf(item) === String(bp.productId));
    if (product) return "كمل نشر على «" + String(product.name).slice(0, 40) + "» وهو الأقوى دلوقتي.";
  }
  return "كمل نشر منتجات الأسبوع في وقت الذروة.";
}
function smartBlocks() {
  startLiveTimer();
  const smart = state.smart;
  if (!smart) {
    return '<div class="card-block" id="stat-smart"><h2>أرقام ذكية</h2>' +
      (state.smartError
        ? '<p class="hint">الأرقام الذكية مش راجعة دلوقتي، وباقي الأرقام شغالة عادي تحت.</p>'
        : '<p class="hint">بنجمع الأرقام الذكية دلوقتي…</p>') + "</div>";
  }
  const d = smart.duration || {};
  const durationBlock = '<div class="card-block" id="stat-duration"><h2>مدة الزائر تقريبًا</h2>' +
    (d.collecting
      ? '<p class="hint">قياس المدة بدأ من دلوقتي، فلسه مفيش رقم صادق أعرضه. أول ما زوار يقعدوا في الموقع هيظهر هنا متوسط قعدتهم.</p>'
      : '<div class="metrics smart-metrics">' +
        '<div class="metric"><span>متوسط قعدة الزائر</span><strong>' + esc(smartDurationText(d.avgSec)) + '</strong><small>آخر 30 يوم · ' + money(d.sessions) + ' جلسة</small></div>' +
        '<div class="metric"><span>متوسط مشاهدة المنتج</span><strong>' + (d.productSessions ? esc(smartDurationText(d.productAvgSec)) : "—") + '</strong><small>' + (d.productSessions ? money(d.productSessions) + " جلسة شافت منتج" : "بيتجمع من دلوقتي") + "</small></div>" +
        "</div>") +
    '<p class="hint">المدة تقريبية: من أول ما الزائر يفتح لآخر حركة منه، واللي فتح صفحة واحدة وخرج على طول ما بيتحسبش.' +
    (d.since ? " القياس شغال من يوم " + esc(arabicDay(d.since)) + "." : "") + "</p></div>";

  const nr = smart.newReturning || {};
  const freshPct = nr.total ? Math.round(nr.fresh / nr.total * 100) : 0;
  const newReturningBlock = '<div class="card-block" id="stat-new-returning"><h2>زائر جديد ولا راجع</h2>' +
    (nr.total
      ? '<div class="smart-split"><i style="width:' + Math.max(3, freshPct) + '%"></i></div>' +
        '<div class="lrow"><span>أول مرة</span><b>' + money(nr.fresh) + '</b><small>' + freshPct + "%</small></div>" +
        '<div class="lrow"><span>راجع تاني</span><b>' + money(nr.returning) + '</b><small>' + (100 - freshPct) + "%</small></div>" +
        '<p class="hint">من ' + money(nr.total) + ' زائر دخلوا آخر 30 يوم. الراجع معناه نفس المتصفح دخل قبل كده.</p>'
      : '<p class="hint">لسه مفيش زيارات متسجلة كفاية للفصل ده.</p>') + "</div>";

  const f = smart.funnel || {};
  const funnelRow = (label, value, base, note) => {
    const pct = base ? Math.round(value / base * 100) : 0;
    return '<div class="smart-funnel-row"><div class="smart-funnel-head"><span>' + esc(label) + '</span><b>' + money(value) + "</b>" +
      (base ? '<small>' + pct + "%</small>" : "") + '</div><div class="smart-funnel-bar"><i style="width:' + Math.max(3, base ? pct : 100) + '%"></i></div>' +
      (note ? '<p class="hint">' + esc(note) + "</p>" : "") + "</div>";
  };
  const funnelBlock = '<div class="card-block" id="stat-funnel"><h2>قمع الطلب — آخر 30 يوم</h2>' +
    funnelRow("شاف منتج", f.viewers || 0, 0, money(f.views || 0) + " مشاهدة منتج") +
    funnelRow("حط في السلة", f.cartVisitors || 0, f.viewers || 0, money(f.cartAdds || 0) + " إضافة للسلة") +
    funnelRow("طلب فعلًا", f.orderVisitors || 0, f.viewers || 0, money(f.orders || 0) + " طلب مسجل من الموقع") +
    '<p class="hint">النسبة من اللي شافوا منتج. الطلب هنا اللي اتسجل من الموقع واتحول لواتساب.</p>' +
    (latestClearDay("cart") ? '<p class="hint">القمع بيعد كل اللي حصل في الفترة، وكمان اللي ممسوح من تقرير «إضافة للسلة» تحت.</p>' : "") + "</div>";

  const hours = Array.isArray(smart.hours) ? smart.hours : [];
  const maxHour = Math.max(1, ...hours.map(row => Number(row.views) || 0));
  const hourBars = hours.map(row =>
    '<div class="bar" title="' + esc(smartHourLabel(row.hour)) + ': ' + money(row.views) + '"><i style="height:' +
    Math.max(2, Math.round((Number(row.views) || 0) / maxHour * 100)) + '%"></i><span>' + (Number(row.hour) % 3 === 0 ? Number(row.hour) : "") + "</span></div>"
  ).join("");
  const hoursBlock = '<div class="card-block" id="stat-hours"><h2>أحسن وقت للزيارات</h2>' +
    (smart.bestHour
      ? '<p class="smart-best">أكتر نشاط حوالين الساعة <b>' + esc(smartHourLabel(smart.bestHour.hour)) + "</b> — ده أحسن وقت تنشر فيه بوستاتك.</p>" +
        '<div class="chart smart-hours">' + hourBars + "</div>" +
        '<p class="hint">نشاط مشاهدة المنتجات آخر 30 يوم، بتوقيت القاهرة. الرقم تحت كل عمود هو الساعة.</p>'
      : '<p class="hint">لسه مفيش نشاط كفاية عشان نحدد أحسن ساعة.</p>') + "</div>";

  const viewed = Array.isArray(smart.viewedNotOrdered) ? smart.viewedNotOrdered : [];
  const viewedRows = viewed.map(row => {
    const product = (state.products || []).find(item => idOf(item) === String(row.productId));
    const name = product ? String(product.name).slice(0, 42) : "منتج " + row.productId;
    const noPrice = product && priceOf(product).kind === "inquiry";
    return '<div class="lrow"><span>' + esc(name) + (noPrice ? ' <small class="smart-tag">من غير سعر</small>' : "") +
      '</span><b>' + money(row.views) + '</b><small>مشاهدة</small></div>';
  }).join("");
  const viewedBlock = '<div class="card-block" id="stat-viewed-not-ordered"><h2>بتتشاف ومش بتتطلب</h2>' +
    (viewedRows
      ? viewedRows + '<p class="hint">دي أكتر منتجات الناس اتفرجت عليها آخر 30 يوم من غير ما حد يحطها في السلة أو يطلبها. غالبًا محتاجة سعر مكتوب أو بوست يشرحها.</p>'
      : '<p class="hint">مفيش منتج اتشاف كتير من غير طلب آخر 30 يوم.</p>') + "</div>";

  const c = smart.comparisons || {};
  const compareBlock = '<div class="card-block" id="stat-compare"><h2>مقارنة سريعة</h2>' +
    smartDelta(c.visitsToday, "زيارات النهاردة قدام إمبارح") +
    smartDelta(c.visitsWeek, "زيارات آخر 7 أيام قدام اللي قبلهم") +
    smartDelta(c.ordersToday, "طلبات النهاردة قدام إمبارح") +
    smartDelta(c.ordersWeek, "طلبات آخر 7 أيام قدام اللي قبلهم") +
    smartDelta(c.cartWeek, "إضافات السلة آخر 7 أيام قدام اللي قبلهم") +
    "</div>";

  const productName = id => {
    const product = (state.products || []).find(item => idOf(item) === String(id));
    return product ? String(product.name).slice(0, 42) : "منتج " + id;
  };
  const live = state.live || {};
  const watchingRows = (Array.isArray(live.watching) ? live.watching : []).filter(row => row.productId).slice(0, 6).map(row =>
    '<div class="lrow"><span>' + esc(productName(row.productId)) + '</span><b>' + money(row.sessions) + '</b><small>بيشوفه دلوقتي</small></div>').join("");
  const liveBlock = '<div class="card-block" id="stat-live"><h2><i class="live-dot"></i>الزوار دلوقتي</h2>' +
    '<div class="metrics smart-metrics"><div class="metric"><span>في الموقع الآن</span><strong>' + money(live.visitors || 0) + '</strong><small>آخر 5 دقايق · ' + money(live.sessions || 0) + ' جلسة</small></div></div>' +
    (watchingRows || '<p class="hint">مفيش حد بيتصفح منتج بعينه اللحظة دي. الرقم بيتحدث كل دقيقة وانت فاتح الأرقام.</p>') + "</div>";

  const misses = smart.searchMisses || {};
  const missRows = (Array.isArray(misses.rows) ? misses.rows : []).map(row =>
    '<div class="lrow"><span>«' + esc(row.term) + '»</span><b>' + money(row.searches) + '</b><small>بحث من غير نتيجة</small></div>').join("");
  const missBlock = '<div class="card-block" id="stat-search-miss"><h2>بحثوا وملقوش</h2>' +
    (missRows ? missRows + '<p class="hint">دي كلمات الناس دورت بيها في الموقع وملقتش منتج. ممكن تكون منتجات ناقصاك أو أسماء محتاجة تتظبط.</p>'
      : '<p class="hint">' + (misses.collecting ? "قياس البحث اللي من غير نتيجة بدأ من دلوقتي، وأول كلمات هتظهر هنا." : "مفيش بحث من غير نتيجة آخر 30 يوم.") + "</p>") + "</div>";

  const scoreRow = row => '<div class="smart-funnel-row"><div class="smart-funnel-head"><span>' + esc(productName(row.productId)) +
    '</span><b>' + money(row.score) + '</b><small>من 100</small></div><div class="smart-funnel-bar"><i style="width:' + Math.max(3, row.score) + '%"></i></div>' +
    '<p class="hint">' + money(row.views) + " مشاهدة · " + money(row.whatsapp) + " واتساب · " + money(row.cart) + " سلة</p></div>";
  const scores = Array.isArray(smart.productScores) ? smart.productScores : [];
  const weakest = Array.isArray(smart.weakestScores) ? smart.weakestScores : [];
  const scoreBlock = '<div class="card-block" id="stat-scores"><h2>درجة المنتج من 100</h2>' +
    (scores.length ? scores.slice(0, 6).map(scoreRow).join("") +
      (weakest.length ? '<p class="smart-best">أضعف اللي اتشافوا: ' + weakest.map(row => esc(productName(row.productId)) + " (" + money(row.score) + ")").join("، ") + "</p>" : "") +
      '<p class="hint">الدرجة من مشاهدات واتساب وسلة آخر 30 يوم، وأقوى منتج واخد 100 والباقي منسوب ليه.</p>'
      : '<p class="hint">لسه مفيش نشاط كفاية لحساب الدرجات.</p>') + "</div>";

  const waRows = (Array.isArray(smart.whatsappTop) ? smart.whatsappTop : []).map(row =>
    '<div class="lrow"><span>' + esc(productName(row.productId)) + '</span><b>' + money(row.whatsapp) + '</b><small>ضغطة واتساب · ' + money(row.views) + " مشاهدة</small></div>").join("");
  const waBlock = '<div class="card-block" id="stat-whatsapp-top"><h2>بيخلي الناس تكلمك واتساب</h2>' +
    (waRows || '<p class="hint">لسه مفيش ضغطات واتساب على منتجات آخر 30 يوم.</p>') + "</div>";

  const ab = smart.abandoned || {};
  const abandonedBlock = '<div class="card-block" id="stat-abandoned"><h2>سلة اتسابت — آخر 30 يوم</h2>' +
    '<div class="lrow"><span>حطوا في السلة</span><b>' + money(ab.cartVisitors || 0) + '</b><small>زائر</small></div>' +
    '<div class="lrow"><span>كملوا وطلبوا</span><b>' + money(ab.orderedVisitors || 0) + '</b><small>زائر</small></div>' +
    '<div class="lrow"><span>سابوا السلة ومشيوا</span><b>' + money(ab.abandonedVisitors || 0) + '</b><small>' +
    (ab.cartVisitors ? Math.round((ab.abandonedVisitors || 0) / ab.cartVisitors * 100) + "%" : "—") + "</small></div>" +
    '<p class="hint">اللي ساب السلة غالبًا وقف عند السعر أو الشحن. سعر مكتوب ودفع واضح بيقللوا الرقم ده.</p></div>';

  const fc = smart.forecast || {};
  const forecastBlock = '<div class="card-block" id="stat-forecast"><h2>توقع بكرة تقريبي</h2>' +
    (fc.visits == null ? '<p class="hint">لسه بنجمع أيام كفاية عشان التوقع يبقى صادق.</p>'
      : '<div class="metrics smart-metrics">' +
        '<div class="metric"><span>زيارات متوقعة</span><strong>' + money(fc.visits) + '</strong><small>توقع تقريبي</small></div>' +
        '<div class="metric"><span>طلبات متوقعة</span><strong>' + esc(String(fc.orders == null ? "—" : fc.orders)) + '</strong><small>توقع تقريبي</small></div></div>' +
        (fc.bestToPost ? '<p class="smart-best">أحسن منتج تنشره النهاردة: <b>' + esc(productName(fc.bestToPost)) + "</b> — هو الأقوى في الدرجة دلوقتي.</p>" : "") +
        '<p class="hint">التوقع من آخر ' + money(fc.basedOnDays || 0) + ' أيام ونفس يوم الأسبوع اللي فات، فهو تقريبي مش وعد.</p>') + "</div>";

  const catViews = new Map();
  for (const row of ((state.numbers || {}).views || [])) {
    const product = (state.products || []).find(item => idOf(item) === String(row.productId));
    const cat = product ? (String(product.catGroup || product.cat || "").trim() || "بدون قسم") : "بدون قسم";
    catViews.set(cat, (catViews.get(cat) || 0) + (Number(row.total) || 0));
  }
  const catRows = Array.from(catViews.entries()).sort((a, b) => b[1] - a[1]);
  const maxCat = Math.max(1, ...catRows.map(row => row[1]));
  const heatBlock = '<div class="card-block" id="stat-heat"><h2>خريطة اهتمام الأقسام</h2>' +
    (catRows.length && catRows[0][1] > 0
      ? '<div class="heat-grid">' + catRows.map(([cat, views]) => {
          const heat = Math.round(views / maxCat * 100);
          return '<div class="heat-cell" style="--heat:' + heat + '"><span>' + esc(cat) + "</span><b>" + money(views) + "</b><small>مشاهدة</small></div>";
        }).join("") + '</div><p class="hint">الأحمر الأقوى اهتمامًا آخر 30 يوم، والباهت هو القسم النايم اللي محتاج بوستات.</p>'
      : '<p class="hint">لسه مفيش مشاهدات كفاية لرسم الخريطة.</p>') + "</div>";

  const bpRaw = smart.bestPost || null;
  /* الدرجة بتتحسب على أعلى منتج، فلو مفيش ولا مشاهدة في الفترة بيطلع 100 من غير أي نشاط.
     الرقم ده مش ترشيح، فالبلوك بيقول إن مفيش نشاط كفاية بدل ما يعرض 100 على صفر. */
  const bp = bpRaw && ((Number(bpRaw.views7) || 0) + (Number(bpRaw.whatsapp7) || 0) + (Number(bpRaw.todayViews) || 0)) > 0 ? bpRaw : null;
  const bestPostBlock = '<div class="card-block" id="stat-best-post"><h2>أحسن منتج لبوست النهاردة</h2>' +
    (bp ? '<p class="smart-best"><b>' + esc(productName(bp.productId)) + "</b></p>" +
      '<p class="hint">' + (bp.reason === "spike"
        ? "زياراته عليت فجأة النهاردة (" + money(bp.todayViews) + " مشاهدة)، فانشره وهو سخن."
        : bp.reason === "whatsapp"
          ? "أقوى منتج آخر 7 أيام وبيخلي الناس تكلمك واتساب (" + money(bp.whatsapp7) + " ضغطة و" + money(bp.views7) + " مشاهدة)."
          : "أقوى منتج آخر 7 أيام بدرجة " + money(bp.score) + " من 100 (" + money(bp.views7) + " مشاهدة).") + "</p>"
      : '<p class="hint">لسه مفيش نشاط كفاية عشان نرشح منتج لبوست النهاردة.</p>') + "</div>";

  const sleeping = sleepingProducts();
  const sleepingRows = (sleeping || []).slice(0, 8).map(row =>
    '<div class="lrow"><span>' + esc(String(row.product.name).slice(0, 42)) + '</span><b>' +
    (row.days == null ? "ما اتشافش" : money(row.days) + " يوم") + '</b><small>' +
    (row.lastDay ? "آخر مشاهدة " + esc(arabicDay(row.lastDay)) : "من ساعة ما القياس بدأ") + "</small></div>").join("");
  const sleepingBlock = '<div class="card-block" id="stat-sleeping"><h2>منتجات نايمة</h2>' +
    (sleeping == null
      ? '<p class="hint">بنجمع آخر مشاهدة لكل منتج دلوقتي…</p>'
      : sleepingRows
        ? sleepingRows + '<p class="hint">' + money(sleeping.length) + ' منتج محدش شافه من 14 يوم على الأقل. انشرهم واحد واحد أو غيّر صورهم، وفلتر «نايمة» في المنتجات بيجمعهم لك.</p>'
        : '<p class="hint">مفيش منتجات نايمة: كل الظاهر اتشاف قريب.</p>') + "</div>";

  const wk = smart.weeklySummary || null;
  const weeklyBlock = '<div class="card-block" id="stat-weekly"><h2>ملخص الأسبوع — آخر 7 أيام</h2>' +
    (wk ? '<div class="metrics smart-metrics">' +
        '<div class="metric"><span>زيارات الأسبوع</span><strong>' + money(wk.visits7) + '</strong><small>' + money(wk.visitors7) + ' زائر</small></div>' +
        '<div class="metric"><span>طلبات الأسبوع</span><strong>' + money(wk.orders7) + '</strong><small>من الموقع</small></div></div>' +
      (wk.bestProduct && ((Number(wk.bestProduct.views7) || 0) + (Number(wk.bestProduct.whatsapp7) || 0)) > 0 ? '<p class="smart-best">أحسن منتج: <b>' + esc(productName(wk.bestProduct.productId)) + "</b> بدرجة " + money(wk.bestProduct.score) + " (" + money(wk.bestProduct.views7) + " مشاهدة و" + money(wk.bestProduct.whatsapp7) + " واتساب).</p>" : "") +
      (wk.bestDay ? '<p class="hint">أحسن يوم كان ' + esc(arabicDay(wk.bestDay.day)) + " بـ" + money(wk.bestDay.pageviews) + " زيارة و" + money(wk.bestDay.orders) + " طلب.</p>" : "") +
      '<p class="hint">أهم حاجة الأسبوع الجاي: ' + esc(weeklyNextStep(sleeping)) + "</p>"
      : '<p class="hint">لسه بنجمع بيانات الأسبوع…</p>') + "</div>";

  return liveBlock + weeklyBlock + bestPostBlock + durationBlock + scoreBlock + waBlock + missBlock + abandonedBlock + forecastBlock + heatBlock +
    sleepingBlock + newReturningBlock + funnelBlock + hoursBlock + viewedBlock + compareBlock;
}

function numbersScreen() {
  if (!state.numbersReady) return '<section class="wrap"><div class="screen-head"><h1>الأرقام</h1></div>' + skeleton(4) + "</section>";
  if (state.numbersError) return '<section class="wrap"><div class="screen-head"><h1>الأرقام</h1></div><div class="err"><b>الأرقام مش راجعة دلوقتي.</b><br>خدمة العدّ مش بترد حاليًا، فمفيش أرقام أعرضها. البيانات نفسها مش ضايعة، وهترجع تظهر لوحدها أول ما الخدمة ترجع.<br><button type="button" id="retryNumbers">حاول تاني</button></div></section>';
  const data = state.numbers || {};
  const visits = data.visits || {};
  const stats = visits.stats || {};
  const daily = Array.isArray(visits.daily) ? visits.daily : [];
  /* الرسمة: 7 أيام أو 30، والنهاردة وإمبارح متعلم عليهم بلون واسم. الأرقام كلها من نفس
     الرد المخزّن، فمفيش قراءة زيادة على قاعدة البيانات لما يبدّل بين المدتين. */
  const visitsRange = state.visitsRange === 30 ? 30 : 7;
  const slice = daily.slice(-visitsRange);
  const peak = Math.max(1, ...slice.map(day => Number(day.pageviews) || 0));
  const todayKey = String(visits.today || "");
  const yesterdayKey = String(visits.yesterday || "");
  const bars = slice.map((day, index) => {
    const value = Number(day.pageviews) || 0;
    const key = String(day.day);
    const isToday = key === todayKey;
    const isYesterday = key === yesterdayKey;
    /* 30 عمود مش فيهم مكان لـ30 اسم يوم، فأسماء الأيام بتظهر في عرض الـ7 أيام بس،
       وفي الـ30 بيبقى النهاردة وإمبارح، وفوق الرسمة سطر بيقول الفترة من كام لكام. */
    const showLabel = isToday || isYesterday || visitsRange === 7;
    const label = isToday ? "النهاردة" : isYesterday ? "إمبارح" : showLabel ? esc(String(key).slice(8)) : "";
    return '<div class="bar' + (isToday ? " is-today" : isYesterday ? " is-yest" : "") + '">' +
      '<i style="height:' + Math.max(2, Math.round(value / peak * 100)) + '%"></i><span>' + label + "</span></div>";
  }).join("");
  const firstDayKey = slice.length ? String(slice[0].day) : "";
  const lastDayKey = slice.length ? String(slice[slice.length - 1].day) : "";
  const visitsSpan = firstDayKey && lastDayKey
    ? '<p class="visits-span">من ' + esc(arabicDay(firstDayKey)) + " لحد " + esc(arabicDay(lastDayKey)) + "</p>"
    : "";
  const current = visitsRange === 30 ? stats.last30 : stats.last7;
  const previous = visitsRange === 30 ? stats.previous30 : stats.previous7;
  const currentViews = Number(current && current.pageviews) || 0;
  const currentVisitors = Number(current && current.visits) || 0;
  const previousViews = Number(previous && previous.pageviews) || 0;
  /* المقارنة بتظهر بس لو الفترة اللي قبلها كانت متسجلة من أولها. العدّ بدأ يوم
     «since»، وأي فترة قبل كده ناقصة، فمقارنتها بتطلّع فرق كبير وهو مش نمو حقيقي. */
  /* المقارنة بتظهر بس لو كل أيام الفترة اللي قبلهم فيها عدّ. في أيام في النص العدّ وقف
     (أو المتجر كان مقفول)، والفرق معاها بيبان نمو وهو مش نمو. */
  const previousWindow = daily.slice(-visitsRange * 2, -visitsRange);
  const previousTracked = previousWindow.length === visitsRange &&
    previousWindow.every(day => (Number(day.pageviews) || 0) > 0);
  const visitsCompare = (() => {
    const span = visitsRange === 30 ? "آخر 30 يوم" : "آخر 7 أيام";
    if (!currentViews) return "لسه مفيش زيارات متسجلة في الفترة دي.";
    const head = span + ": " + money(currentViews) + " زيارة من " + money(currentVisitors) + " زائر.";
    if (!previousTracked) {
      return head + " مفيش مقارنة بالفترة اللي قبلهم لسه: العدّ ما كانش شغال على طول الفترة اللي قبلها، فالفرق مش هيكون حقيقي.";
    }
    if (!previousViews) return head + " الفترة اللي قبلهم مكنش فيها زيارات متسجلة، فمفيش مقارنة.";
    const diff = currentViews - previousViews;
    if (!diff) return head + " زي اللي قبلهم بالظبط (" + money(previousViews) + " زيارة).";
    return head + " " + (diff > 0 ? "أكتر من اللي قبلهم بـ" : "أقل من اللي قبلهم بـ") +
      money(Math.abs(diff)) + " زيارة (كانوا " + money(previousViews) + ").";
  })();
  const metric = (label, value, note) => '<div class="metric"><span>' + label + "</span><strong>" + value + "</strong>" + (note ? "<small>" + note + "</small>" : "") + "</div>";
  const sources = Array.isArray(data.sources) ? data.sources : [];
  const viewList = Array.isArray(data.views) ? data.views : [];
  const eventList = Array.isArray(data.events) ? data.events : [];
  const sourceTotal = sources.reduce((sum, row) => sum + (Number(row.count) || 0), 0);
  /* One row per named source, ordered by count. Every unknown host is folded into a single
     «أخرى» row so the list stays compact, and the share is of all visits. */
  const sourceTotals = new Map();
  sources.forEach(row => {
    const key = sourceIsOther(row.source) ? "other" : String(row.source || "other");
    sourceTotals.set(key, (sourceTotals.get(key) || 0) + (Number(row.count) || 0));
  });
  const sourceOrders = new Map(((state.smart || {}).sources || []).map(row => [String(row.source), Number(row.orders) || 0]));
  const sourceRows = Array.from(sourceTotals.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 10)
    .map(entry => {
      const orders = sourceOrders.get(entry[0]) || 0;
      return '<div class="lrow"><span>' + esc(sourceLabelOf(entry[0])) + (orders ? ' <small class="smart-tag">' + money(orders) + " طلب</small>" : "") +
        "</span><b>" + money(entry[1]) + "</b><small>" + (sourceTotal ? Math.round(entry[1] / sourceTotal * 100) : 0) + "%</small></div>";
    }).join("");
  const viewRows = viewList.slice().sort((a, b) => (Number(b.total) || 0) - (Number(a.total) || 0)).slice(0, 6).map(row => {
    const product = state.products.find(item => idOf(item) === String(row.productId));
    return '<div class="lrow"><span>' + esc(product ? String(product.name).slice(0, 42) : "منتج " + row.productId) + "</span><b>" + money(Number(row.total) || 0) + "</b></div>";
  }).join("");
  const cartAdds = eventList.filter(event => event.eventType === "add_to_cart").reduce((sum, event) => sum + (Number(event.count) || 0), 0);
  const whatsappOrders = eventList.filter(event => event.eventType === "whatsapp_order").reduce((sum, event) => sum + (Number(event.count) || 0), 0);
  const productRows = type => eventList
    .filter(event => event.eventType === type)
    .sort((a, b) => (Number(b.count) || 0) - (Number(a.count) || 0))
    .slice(0, 12)
    .map(event => {
      const name = String(event.productName || "من غير منتج محدد").slice(0, 40);
      return '<div class="lrow"><span>' + esc(name) + "</span><b>" + money(Number(event.count) || 0) + "</b>" +
        '<button class="clearrow" type="button" data-clear-report="' + (type === "add_to_cart" ? "cart" : "whatsapp") + '" data-clear-name="' + esc(name) + '">مسح</button></div>';
    })
    .join("");
  const cartRows = productRows("add_to_cart");
  const whatsappRows = productRows("whatsapp_order");
  /* Named pages first, ordered by how often they were opened; whatever cannot be named is
     summed into one «صفحات أخرى» row, with the raw paths kept in its tooltip so they can be
     named next instead of guessed at. */
  const pageGroups = new Map();
  (visits.topPages || []).forEach(page => {
    const label = pageNameFor(page.path);
    const key = label || "صفحات أخرى";
    const entry = pageGroups.get(key) || { label: key, opens: 0, raws: [] };
    entry.opens += Number(page.pageviews) || 0;
    if (!label && entry.raws.length < 8) entry.raws.push(String(page.path || "").split("#")[0]);
    pageGroups.set(key, entry);
  });
  const pageList = Array.from(pageGroups.values()).sort((a, b) => b.opens - a.opens).slice(0, 8);
  const pageHead = '<div class="lrow is-head"><span>الصفحة</span><b>فتحات</b></div>';
  const pageRows = pageList.length ? pageHead + pageList.map(entry =>
    '<div class="lrow"' + (entry.raws && entry.raws.length ? ' title="' + esc(entry.raws.join(" · ")) + '"' : "") + '>' +
      "<span>" + esc(entry.label) + "</span><b>" + money(entry.opens) + "</b></div>").join("") : "";
  /* «متحسبش زياراتى»: علامة على الجهاز ده وحده، فكل جهاز بيتظبط لوحده (تليفونه، الخط التاني،
     اللابتوب). مسجل الدخول أصلاً مستثنى من العدّ؛ المفتاح ده بيغطي الجهاز اللي بيفتح فيه
     المتجر من غير تسجيل دخول. */
  const selfHidden = (() => { try { return localStorage.getItem("dawly_hide_my_visits_v1") === "1"; } catch (_) { return false; } })();
  /* The device mark and the cookie that stops the server-side count must never disagree: a
     mark written before this update, or a cookie the phone dropped, would leave him counted
     while the switch says otherwise. Opening الأرقام puts the two back in step. */
  try {
    const hasCookie = document.cookie.indexOf("dawly_no_count=1") > -1;
    if (selfHidden && !hasCookie) document.cookie = "dawly_no_count=1; path=/; max-age=31536000; samesite=lax";
    else if (!selfHidden && hasCookie) document.cookie = "dawly_no_count=; path=/; max-age=0; samesite=lax";
  } catch (_) {}
  const selfCard = '<div class="card-block selfvisits"><div class="dhead"><h2>متحسبش زياراتى</h2>' +
    '<button class="switchish" type="button" id="hideMyVisits" data-on="' + (selfHidden ? "1" : "0") + '">' + (selfHidden ? "الجهاز ده مش بيتحسب" : "الجهاز ده بيتحسب") + "</button></div>" +
    '<p class="hint">' + (selfHidden
      ? "الجهاز اللي بتفتح منه اللوحة دلوقتي مش بيتحسب في الزيارات. لو عايزه يرجع يتحدد، اضغط المفتاح تاني."
      : "ده جهازك إنت: اضغط المفتاح عشان زياراتك منه ما تتحسبش في الأرقام. كل جهاز بيتظبط لوحده — تليفونك، الخط التاني، واللابتوب.") +
    "</p></div>";
  return '<section class="wrap">' +
    '<div class="screen-head"><h1>الأرقام</h1><p>آخر 30 يوم. اليوم بيتحسب بتوقيت القاهرة.</p></div>' +
    selfCard +
    '<div class="metrics">' +
      metric("زيارات النهاردة", money(stats.today ? stats.today.pageviews : 0), stats.today ? money(stats.today.visits) + " زائر" : "") +
      metric("إمبارح", money(stats.yesterday ? stats.yesterday.pageviews : 0)) +
      metric("آخر 7 أيام", money(stats.last7 ? stats.last7.pageviews : 0)) +
      metric("آخر 30 يوم", money(stats.last30 ? stats.last30.pageviews : 0)) +
      metric("كل الوقت", money(stats.allTime ? stats.allTime.pageviews : 0)) +
      metric("زوار مختلفين", money(stats.last30 ? stats.last30.visits : 0), "آخر 30 يوم") +
      metric("إضافة للسلة", money(cartAdds), latestClearDay("cart") ? "من أول " + arabicDay(latestClearDay("cart")) : "آخر 30 يوم") +
      metric("ضغطات واتساب", money(whatsappOrders), latestClearDay("whatsapp") ? "من أول " + arabicDay(latestClearDay("whatsapp")) : "آخر 30 يوم") +
    "</div>" +
    '<div class="card-block" id="stat-visits"><h2>الزيارات</h2>' +
      '<div class="chips visits-chips">' +
        '<button class="chip' + (visitsRange === 7 ? " is-on" : "") + '" type="button" data-visits-range="7">آخر 7 أيام</button>' +
        '<button class="chip' + (visitsRange === 30 ? " is-on" : "") + '" type="button" data-visits-range="30">آخر 30 يوم</button>' +
      "</div>" +
      (bars ? '<div class="chart visits-chart' + (visitsRange === 30 ? " is-wide" : "") + '">' + bars + "</div>" : '<p class="hint">مفيش بيانات بعد.</p>') +
      visitsSpan +
      '<p class="visits-compare">' + visitsCompare + "</p>" +
      '<p class="hint">العمود الملوّن هو النهاردة، واللي جانبه إمبارح. الرقم فوق كل عمود هو عدد فتحات الصفحات في اليوم ده، والزوار بيتحسبوا مرة واحدة في اليوم.</p></div>' +
    '<div class="trio-head"><h2>الناس بتشوف إيه وبتعمل إيه</h2>' +
      '<p class="hint">مشاهدة المنتج، والحط في السلة، والضغط على واتساب — كل رقم بعدد مراته آخر 30 يوم.</p></div>' +
    '<div class="card-block" id="stat-views"><h2>أكتر منتجات اتشافت</h2>' + (viewRows || '<p class="hint">مفيش بيانات.</p>') + "</div>" +
    '<div class="card-block" id="stat-cart">' + blockHead("cart", "إضافة للسلة — آخر 30 يوم") +
      '<p class="hint">أي منتج الناس بتحطه في السلة، وعدد المرات.</p>' +
      (cartRows || '<p class="hint">مفيش بيانات.</p>') + clearsFoot("cart") + "</div>" +
    '<div class="card-block" id="stat-whatsapp">' + blockHead("whatsapp", "ضغطات واتساب — آخر 30 يوم") +
      /* A press on the WhatsApp button is not an order. Saying so here is the whole point of
         this block: the number above it counts presses, and a press only becomes an order
         when the customer actually sends the message and the shop confirms it. */
      '<p class="hint">دي ضغطات على زرار واتساب، مش طلبات مؤكدة. الطلب بيبقى طلب لما العميل يبعته ويتأكد من اللوحة.</p>' +
      (whatsappRows || '<p class="hint">مفيش بيانات.</p>') + clearsFoot("whatsapp") + "</div>" +
    smartBlocks() +
    '<div class="card-block" id="stat-geo">' + visitGeoBlock() + "</div>" +
    '<div class="card-block"><h2>مصادر الزيارات</h2>' + (sourceRows || '<p class="hint">مفيش بيانات.</p>') +
      '<p class="hint">مصدر ' + money(sourceTotal) + ' زيارة من ' + money(stats.last30 ? stats.last30.visits : 0) + ' زيارة آخر 30 يوم معروف. الباقي دخل من غير ما مصدره يتسجل. الزائر بيتحسب مرة واحدة في اليوم وتحت أول مصدر جاب الزائر، والنسبة جنب كل مصدر من اللي مصدره معروف. و«طلب» معناها طلبات جت من زوار دخلوا منه.</p></div>' +
    '<div class="card-block"><h2>أكتر صفحات</h2>' +
      '<p class="hint">الرقم جنب كل صفحة هو عدد مرات فتحها.</p>' +
      (pageRows || '<p class="hint">مفيش بيانات.</p>') + "</div>" +
  "</section>";
}

/* ---------------- home ---------------- */

/* The first screen he lands on: today's numbers, the two things he does most, what is
   waiting for an answer, and the last orders. Everything here reads state that the other
   screens already load, so opening home does not add a second copy of any request. */
const homeInFlight = new Set();
let editorHistory = false;

function loadHomeData() {
  const urgent = [["storeState", loadStoreState], ["orders", loadOrders]];
  const later = [["customers", loadCustomers], ["reviews", loadReviews], ["numbers", loadNumbers], ["discounts", loadCodes]];
  const run = pairs => pairs.forEach(pair => {
    const key = pair[0];
    const loader = pair[1];
    /* لقطة الرئيسية بتخلي numbersReady صح من غير ما يكون فيه أرقام حقيقية (ولا مصادر
       ولا مسحات)، فلازم الأرقام تتجاب من الشبكة رغم إنها "جاهزة". */
    const staleNumbers = key === "numbers" && state.numbersFromCache;
    if ((state[key + "Ready"] && !staleNumbers) || homeInFlight.has(key)) return;
    homeInFlight.add(key);
    Promise.resolve(loader()).catch(() => {}).finally(() => homeInFlight.delete(key));
  });
  run(urgent);
  const loadLater = () => later.reduce((chain, pair) => chain.then(() => new Promise(resolve => {
    run([pair]);
    const wait = () => homeInFlight.has(pair[0]) ? setTimeout(wait, 120) : resolve();
    wait();
  })), Promise.resolve());
  if ("requestIdleCallback" in window) requestIdleCallback(loadLater, { timeout: 1800 });
  else setTimeout(loadLater, 700);
}

/* ---------------- store open / closed ---------------- */

/* The switch he uses to close the shop while he works on the site. It is stored on the
   server, so it holds for every visitor and for as long as he leaves it on; this panel is
   never closed by it, which is how he opens the shop again. */
/* الحالة اللي الموقع نفسه بيشتغل بيها فعليًا — من غير كاش ولا نسخة قديمة. */
async function publicStoreState() {
  const response = await fetchWithTimeout("/api/store-status?t=" + Date.now(), {
    cache: "no-store",
    headers: { accept: "application/json" }
  }, 8000);
  const payload = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(payload.error || ("HTTP " + response.status));
  return { closed: !!payload.closed, until: Number(payload.until) || 0, updatedAt: Number(payload.updatedAt) || 0 };
}

async function loadStoreState() {
  state.storeStateError = null;
  try {
    const response = await fetchWithTimeout("/api/admin/store-status?t=" + Date.now(), {
      cache: "no-store",
      headers: { accept: "application/json", authorization: "Bearer " + await token() }
    }, 8000);
    const payload = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(payload.error || ("HTTP " + response.status));
    state.storeState = { closed: !!payload.closed, until: Number(payload.until) || 0, updatedAt: Number(payload.updatedAt) || 0 };
  } catch (error) {
    state.storeStateError = errorText(error);
  } finally {
    state.storeStateReady = true;
    render();
  }
}

/* مفيش "اتقفل" قبل ما الموقع يبقى مقفول فعلًا: بنسجّل الحالة، وبعدين بنسأل الرابط العام
   (من غير كاش) لحد ما يجاوب بالحالة الجديدة، والشريط بيفضل على "بيتغيّر" في الوقت ده. */
async function setStoreClosed(closed, untilMs) {
  if (state.storeBusy) return;
  state.storeBusy = true;
  state.storePending = { closed: !!closed, until: closed && untilMs ? Number(untilMs) : 0 };
  state.storeSheet = false;
  render();
  let served = null;
  try {
    const response = await fetchWithTimeout("/api/admin/store-status?t=" + Date.now(), {
      method: "POST",
      cache: "no-store",
      headers: { "content-type": "application/json", accept: "application/json", authorization: "Bearer " + await token() },
      body: JSON.stringify({ closed: closed, until: closed && untilMs ? Number(untilMs) : null })
    }, 12000);
    const payload = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(payload.error || ("HTTP " + response.status));
    for (let i = 0; i < 14; i++) {
      try { served = await publicStoreState(); } catch (_) { served = null; }
      if (served && served.closed === !!closed) break;
      await new Promise(resolve => setTimeout(resolve, 400));
    }
    state.storeConfirm = false;
    if (served && served.closed === !!closed) {
      state.storeState = served;
      state.storeStateError = null;
      toast(closed ? "المتجر مقفول دلوقتي — الموقع بيقول كده" : "المتجر رجع يفتح — الموقع بيقول كده", closed ? "err" : "ok");
    } else {
      if (served) state.storeState = served;
      state.storeStateError = "الحالة اتسجلت بس الموقع لسه بيرد بالحالة القديمة";
      toast("اتسجلت، بس الموقع لسه بيجيب الحالة القديمة", "err");
    }
    scheduleStoreTicker();
  } catch (error) {
    toast("تعذر تغيير حالة المتجر: " + errorText(error), "err");
  } finally {
    state.storePending = null;
    state.storeBusy = false;
    state.storeStateReady = true;
    render();
  }
}

/* شريط حالة المتجر: سطر واحد رفيع في أول اللوحة، بنقطة ملوّنة، بيقرا نفس الحالة اللي
   الموقع بيشتغل بيها فعليًا. الضغط عليه بيفتح شيت بالقفل والفتح. */
function adigits(value) {
  try { return new Intl.NumberFormat("ar-EG-u-nu-latn", { maximumFractionDigits: 0, useGrouping: false }).format(Number(value) || 0); }
  catch (_) { return String(value); }
}
function arabicMinutes(n) {
  return adigits(n) + (n === 1 ? " دقيقة" : n === 2 ? " دقيقتين" : n <= 10 ? " دقايق" : " دقيقة");
}
function storeTimeLeft() {
  const info = state.storeState || {};
  if (!info.closed || !info.until) return "";
  const left = Number(info.until) - Date.now();
  if (left <= 0) return "";
  const mins = Math.ceil(left / 60000);
  if (mins < 60) return "هيفتح بعد " + arabicMinutes(mins);
  const hours = Math.floor(mins / 60), rest = mins % 60;
  return "هيفتح بعد " + adigits(hours) + (hours === 1 ? " ساعة" : " ساعات") + (rest ? " و" + arabicMinutes(rest) : "");
}
function storeStrip() {
  const info = state.storeState;
  const known = state.storeStateReady || !!state.storeStateError;
  const closed = !!(info && info.closed);
  const pending = state.storePending;
  const dot = pending ? "#c98a12" : !known ? "#8b96a2" : closed ? "#d71920" : "#16834a";
  const text = pending
    ? (pending.closed ? "بنقفل المتجر…" : "بنفتح المتجر…") + " بنتأكد من الموقع"
    : !known
    ? "بنجيب حالة المتجر…"
    : closed
      ? "المتجر مقفول — " + (info && info.until ? (storeTimeLeft() || "هيفتح دلوقتي") : "مقفول لحد ما تفتحه")
      : "المتجر شغال";
  return '<button type="button" id="storeStrip" aria-label="حالة المتجر" style="display:flex;align-items:center;gap:9px;width:100%;margin:0 0 12px;padding:11px 14px;border-radius:14px;border:1px solid ' + (closed ? "#f1c5c8" : "#d6e6db") + ";background:" + (closed ? "#fff5f5" : "#f3faf5") + ';font:900 13.5px Cairo,Arial,sans-serif;color:#17191d;text-align:start;cursor:pointer">' +
    '<span style="width:10px;height:10px;border-radius:50%;flex:0 0 auto;background:' + dot + '"></span>' +
    '<span style="flex:1 1 auto;min-width:0">' + esc(text) + "</span>" +
    '<span style="flex:0 0 auto;color:#6b7684;font-weight:800;font-size:12px">تغيير</span>' +
  "</button>";
}
function storeSheet() {
  if (!state.storeSheet) return "";
  const info = state.storeState || {};
  const closed = !!info.closed;
  const option = (label, attrs) => '<button type="button" ' + attrs + ' style="display:block;width:100%;margin:0 0 8px;padding:13px 14px;border-radius:12px;border:1px solid #dfe3e8;background:#fff;font:900 14px Cairo,Arial,sans-serif;color:#17191d;text-align:start;cursor:pointer">' + label + "</button>";
  return '<div id="storeSheetWrap" style="position:fixed;inset:0;z-index:9999;background:rgba(12,16,22,.55);display:flex;align-items:flex-end;justify-content:center">' +
    '<div style="width:100%;max-width:520px;background:#fff;border-radius:18px 18px 0 0;padding:16px 16px calc(16px + env(safe-area-inset-bottom,0px));font-family:Cairo,Arial,sans-serif">' +
      '<div style="display:flex;align-items:center;justify-content:space-between;margin:0 0 12px"><b style="font-size:15px">المتجر</b><button type="button" id="storeSheetClose" aria-label="إغلاق" style="border:0;background:transparent;font-size:20px;line-height:1;color:#6b7684;cursor:pointer">✕</button></div>' +
      (closed ? option("افتح دلوقتى", 'data-store-open="1"') : "") +
      option("اقفل ساعة", 'data-store-close="60"') +
      option("اقفل ٣ ساعات", 'data-store-close="180"') +
      option("اقفل لحد بكرة الصبح ٨", 'data-store-close="tomorrow8"') +
      option("اقفل لحد ما أفتحه", 'data-store-close="manual"') +
      (state.storeStateError ? '<p style="margin:6px 0 0;font:800 12px Cairo,Arial;color:#b70e1b">' + esc(state.storeStateError) + "</p>" : "") +
    "</div></div>";
}
/* العدّاد بيتحدّث كل ٣٠ ثانية وهو مقفول، ويسأل السيرفر تاني أول ما وقت الفتح يخلص. */
let storeTicker = null;
function scheduleStoreTicker() {
  if (storeTicker) { clearInterval(storeTicker); storeTicker = null; }
  const info = state.storeState;
  if (!info || !info.closed) return;
  storeTicker = setInterval(function () {
    if (state.storeSheet) return;
    if (info.until && Date.now() >= Number(info.until)) { loadStoreState(); return; }
    render();
  }, 30000);
}

/* إشعارات الموبايل: هو اللي بيلزق مفتاح OneSignal بنفسه، ويجرّب الإشعار، ويشوف حالة الجهاز.
   المفتاح بيتخزن على السيرفر (D1) وبيتبعت للمخدم لما يبعت إشعار. */
/* حالة الإشعارات المقروءة آخر مرة في هذه الزيارة. */
const pushStatus = { at: 0, cached: null, promise: null };

function pushCard() {
  return '<div class="card-block" id="pushCard">' +
    '<div class="dhead"><h2>إشعارات الموبايل</h2><span class="hint">OneSignal</span></div>' +
    '<p class="hint" id="pushStatus">بنجيب حالة الإشعارات…</p>' +
    '<label class="flabel" for="pushKey">مفتاح OneSignal (App API key)</label>' +
    '<div class="codegen-row"><input class="finput" id="pushKey" type="password" placeholder="os_v2_app_…" autocomplete="off" spellcheck="false">' +
      '<button class="btn ghost" id="savePushKey" type="button">حفظ المفتاح</button></div>' +
    '<p class="hint">المفتاح ده هو اللي بيخلي الموقع يبعت الإشعار على تليفونك. مفيش حد يقدر يقراه بعد الحفظ، لا أنا ولا إنت.</p>' +
    '<p class="hint">التنبيهات اللي بتتبعت لوحدها: طلب جديد، ومنتج زياراته عليت فجأة (مرة واحدة في اليوم لكل منتج). دي بتوصل بس لو المفتاح محفوظ وجهازك مفعّل من الزرار اللي تحت.</p>' +
    '<div class="editor-actions"><button class="btn ghost" id="testPush" type="button">إرسال إشعار تجريبي</button>' +
      '<a class="btn ghost" href="/push-optin.html" target="_blank" rel="noopener">فعّل الإشعارات على الجهاز ده</a></div>' +
    '<p class="status" id="pushResult"></p></div>';
}

function wirePush() {
  const status = $("#pushStatus");
  const result = $("#pushResult");
  const say = (node, text, kind) => { if (node) { node.textContent = text || ""; if (kind) node.className = "status " + kind; } };
  /* الحالة بتتقرأ مرة واحدة في الزيارة: الرندر بيعيد تركيب الكارت مع كل وصول بيانات،
     وكان بيسأل السيرفر وOneSignal من جديد في كل مرة (٣ نداءات في تحميل واحد). */
  async function refreshStatus(force) {
    if (!status) return;
    if (!force && pushStatus.cached && Date.now() - pushStatus.at < 10 * 60 * 1000) {
      say(status, pushStatus.cached.text, pushStatus.cached.kind);
      return;
    }
    /* الرندر بيعيد النداء قبل ما الأول يخلص: بنستنى نفس النداء بدل ما نفتح واحد جديد. */
    if (!force && pushStatus.promise) {
      await pushStatus.promise;
      if (pushStatus.cached) say(status, pushStatus.cached.text, pushStatus.cached.kind);
      return;
    }
    pushStatus.promise = pushStatusLoad(say, status);
    try { await pushStatus.promise; } finally { pushStatus.promise = null; }
  }
  async function pushStatusLoad(say, status) {
    try {
      const response = await fetchWithTimeout("/api/admin/onesignal-key?diag=1", {
        cache: "no-store",
        headers: { accept: "application/json", authorization: "Bearer " + await token() }
      }, 9000);
      const data = await response.json().catch(() => ({}));
      if (data && data.error) { say(status, "مش قادر أقرا الحالة: " + data.error); return; }
      if (!data || !data.configured) {
        say(status, "مفيش مفتاح محفوظ. الصق المفتاح من OneSignal تحت واحفظه.");
        pushStatus.cached = { text: "مفيش مفتاح محفوظ. الصق المفتاح من OneSignal تحت واحفظه.", kind: "" };
        pushStatus.at = Date.now();
        return;
      }
      const answer = data.appRead && data.appRead.status;
      const verdict = answer === 200
        ? "OneSignal قابلة المفتاح ✅"
        : answer
          ? "OneSignal رفضت المفتاح (رد " + answer + ") — اعمل مفتاح جديد والصقه هنا."
          : "معرفتش أسأل OneSignal دلوقتي.";
      /* The key being accepted does not mean a phone is listening: OneSignal takes the
         notification and delivers it to nothing when no live device carries the tag. So the
         card says how many devices actually receive it, in words he can act on. */
      let devices = null;
      try {
        const subs = await fetchWithTimeout("/api/admin/onesignal-key?diag=1&subs=1", {
          cache: "no-store",
          headers: { accept: "application/json", authorization: "Bearer " + await token() }
        }, 9000);
        const subsData = await subs.json().catch(() => ({}));
        devices = subsData && subsData.devices || null;
      } catch (_) { devices = null; }
      let deviceText = "";
      let deviceKind = "";
      if (devices && typeof devices.live === "number") {
        if (devices.live > 0) {
          /* «بيوصل ٢ أجهزة» مش كفاية لو الاتنين كمبيوتر والتليفون بطل: بنقولها صريحة. */
          const liveMobile = (devices.models || []).some(model => /arm|android|iphone|ipad|mobile/i.test(String(model)));
          deviceText = "الإشعارات بتوصل " + devices.live + (devices.live === 1 ? " جهاز" : " أجهزة") +
            (liveMobile ? "." : " (كمبيوتر بس — مفيش تليفون بيستلم). اضغط «فعّل الإشعارات على الجهاز ده» من تليفونك.");
          deviceKind = liveMobile ? "" : "err";
        } else if (devices.tagged > 0) {
          deviceText = "مفيش جهاز بيستلم دلوقتي: " + devices.tagged + " جهاز مسجّل بس كله بطل شغّال. افتح اللوحة من تليفونك واضغط «فعّل الإشعارات على الجهاز ده».";
          deviceKind = "err";
        } else {
          deviceText = "مفيش جهاز مفعّل للإشعارات. اضغط «فعّل الإشعارات على الجهاز ده» من تليفونك مرة واحدة.";
          deviceKind = "err";
        }
      }
      const line = "مفتاح محفوظ بيبدأ بـ " + String(data.keyPrefix || "") + "… — " + verdict + (deviceText ? " " + deviceText : "");
      say(status, line, deviceKind);
      pushStatus.cached = { text: line, kind: deviceKind };
      pushStatus.at = Date.now();
    } catch (error) {
      say(status, "تعذر قراءة حالة الإشعارات.");
    }
  }
  $("#savePushKey")?.addEventListener("click", async () => {
    const field = $("#pushKey");
    const key = String(field && field.value || "").trim();
    if (!key) { say(result, "الصق المفتاح الأول.", "err"); return; }
    say(result, "بنجرب المفتاح ونحفظه…");
    try {
      const response = await fetchWithTimeout("/api/admin/onesignal-key", {
        method: "POST",
        headers: { "content-type": "application/json", accept: "application/json", authorization: "Bearer " + await token() },
        body: JSON.stringify({ key })
      }, 12000);
      const data = await response.json().catch(() => ({}));
      if (!response.ok || !data.ok) { say(result, "المفتاح مش مقبول: " + (data.error || ("رد " + response.status)), "err"); return; }
      if (field) field.value = "";
      say(result, "اتحفظ المفتاح. بجرب الإشعار…", "ok");
      const test = await fetchWithTimeout("/api/admin/onesignal-key", {
        method: "POST",
        headers: { "content-type": "application/json", accept: "application/json", authorization: "Bearer " + await token() },
        body: JSON.stringify({ test: true })
      }, 12000);
      const sent = await test.json().catch(() => ({}));
      const push = sent && sent.push || {};
      say(result, push.sent
        ? "الإشعار التجريبي اتبعت. لو مش وصل، اضغط «فعّل الإشعارات على الجهاز ده» الأول."
        : "المفتاح اتحفظ بس الإرسال فشل: " + (push.reason || "سبب غير معروف"), push.sent ? "ok" : "err");
      refreshStatus(true);
    } catch (error) {
      say(result, "تعذر حفظ المفتاح دلوقتي.", "err");
    }
  });
  $("#testPush")?.addEventListener("click", async () => {
    say(result, "بيبعت إشعار تجريبي…");
    try {
      const response = await fetchWithTimeout("/api/admin/onesignal-key", {
        method: "POST",
        headers: { "content-type": "application/json", accept: "application/json", authorization: "Bearer " + await token() },
        body: JSON.stringify({ test: true })
      }, 12000);
      const data = await response.json().catch(() => ({}));
      const push = data && data.push || {};
      say(result, push.sent ? "الإشعار التجريبي اتبعت." : "الإرسال فشل: " + (push.reason || "سبب غير معروف"), push.sent ? "ok" : "err");
    } catch (error) {
      say(result, "تعذر إرسال الإشعار التجريبي.", "err");
    }
  });
  refreshStatus();
}

/* أرقام الرئيسية من آخر قراءة: أول ما اللوحة تفتح بتتعرض الأرقام اللي شافها آخر مرة
   بدل «—»، وبنحدّثها في نفس اللحظة ورا الكواليس. السطر تحت بيقول إنها آخر قراءة. */
const HOME_SNAP_KEY = "aldawly_panel_home_numbers_v1";
function saveHomeSnapshot() {
  try {
    const data = state.numbers || {};
    if (!data.visits) return;
    sessionStorage.setItem(HOME_SNAP_KEY, JSON.stringify({
      at: Date.now(),
      visits: data.visits,
      events: data.events || []
    }));
  } catch (_) {}
}
function restoreHomeSnapshot() {
  try {
    const raw = sessionStorage.getItem(HOME_SNAP_KEY);
    if (!raw) return;
    const snap = JSON.parse(raw);
    if (!snap || !snap.visits) return;
    if (state.numbersReady) return;
    /* اللقطة دي للكارت في الرئيسية بس: مفيش فيها مصادر ولا مشاهدات ولا مسحات.
       من غير السطور دي شاشة الأرقام كانت بتقع وهي بتقرا القوايم الفاضية. */
    state.numbers = { visits: snap.visits, events: snap.events || [], sources: [], views: [], clears: [] };
    state.numbersReady = true;
    state.eventsReady = true;
    state.numbersFromCache = Number(snap.at) || 0;
  } catch (_) {}
}
/* ---------------- visits card ----------------
   The three numbers he asks for, then the week day by day. Same endpoint as the numbers
   screen (/api/admin/visits), so the card and the screen can never disagree. The card says
   where the numbers come from: they are the store's own counter, not the host's analytics,
   and the count covers product pages only. */
function visitDayLabel(day) {
  const match = String(day || "").match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!match) return String(day || "");
  try {
    return new Intl.DateTimeFormat("ar-EG-u-nu-latn", {weekday: "long", day: "numeric", month: "numeric"})
      .format(new Date(match[1] + "-" + match[2] + "-" + match[3] + "T12:00:00Z"));
  } catch (_) {
    return String(day || "");
  }
}

function visitsCard() {
  const visits = (state.numbers || {}).visits || {};
  const stats = visits.stats || {};
  const known = state.numbersReady && !state.numbersError && !!stats.today;
  const cell = (label, slot) =>
    '<div class="vcell"><span>' + label + "</span>" +
      '<strong>' + (known && slot ? money(slot.pageviews) : "—") + "</strong>" +
      "<small>" + (known && slot ? money(slot.visits) + " زائر" : "لسه") + "</small></div>";
  const daily = Array.isArray(visits.daily) ? visits.daily.slice(-7) : [];
  const max = daily.reduce((top, row) => Math.max(top, Number(row.pageviews) || 0), 0);
  const rows = daily.length
    ? daily.map(row => {
        const views = Number(row.pageviews) || 0;
        const width = max ? Math.max(views ? 4 : 0, Math.round((views / max) * 100)) : 0;
        return '<div class="vday"><span class="vdate">' + esc(visitDayLabel(row.day)) + "</span>" +
          '<span class="vbar" aria-hidden="true"><i style="width:' + width + '%"></i></span>' +
          '<b class="vnum">' + money(views) + "</b></div>";
      }).join("")
    : '<p class="hint">لسه مفيش أيام متسجلة.</p>';
  return '<div class="card-block vcard">' +
    '<div class="vhead"><h2>زيارات الموقع</h2><button class="linklike" type="button" data-goto-tab="numbers">كل الأرقام</button></div>' +
    '<div class="vcells">' + cell("اليوم", stats.today) + cell("أمس", stats.yesterday) + cell("آخر 30 يوم", stats.last30) + "</div>" +
    '<p class="hint">الرقم الكبير عدد فتحات الصفحة، وتحته عدد الزوار. آخر 7 أيام:</p>' +
    '<div class="vdays">' + rows + "</div>" +
    '<p class="hint">الأرقام دي من عدّاد الموقع نفسه: بيتسجل من متصفح الزائر على صفحات المنتجات بس، مش من تحليلات الاستضافة. الزائر بيتحسب مرة واحدة في اليوم بتوقيت القاهرة، وجهازك مش محسوب.</p>' +
  "</div>";
}

function homeScreen() {
  const data = state.numbers || {};
  const stats = (data.visits || {}).stats || {};
  const events = data.events || [];
  const countEvents = type => events.filter(event => event.eventType === type).reduce((sum, event) => sum + (Number(event.count) || 0), 0);
  const numbersKnown = state.numbersReady && !state.numbersError;
  /* Each of the three numbers opens the detail behind it. The card is a button so the
     whole tile is the tap target, and the arrow says it leads somewhere. */
  const tile = (label, value, note, stat) => '<button class="metric metric-btn" type="button" data-stat="' + stat + '"><span>' + label + '</span><strong>' + value + "</strong>" + (note ? "<small>" + note + "</small>" : "") + '<em class="metric-go" aria-hidden="true">‹</em></button>';
  const numbersRow = numbersKnown
    ? tile("زيارات النهاردة", money(stats.today ? stats.today.pageviews : 0), stats.today ? stats.today.visits + " زائر" : "", "visits") +
      tile("إضافة للسلة", state.eventsReady ? money(countEvents("add_to_cart")) : "…", "آخر 30 يوم", "cart") +
      tile("ضغطات واتساب", state.eventsReady ? money(countEvents("whatsapp_order")) : "…", "آخر 30 يوم", "whatsapp")
    : tile("زيارات النهاردة", "—", "الأرقام لسه", "visits") + tile("إضافة للسلة", "—", "آخر 30 يوم", "cart") + tile("ضغطات واتساب", "—", "آخر 30 يوم", "whatsapp");

  const newOrders = (state.orders || []).filter(order => (order.status || "new") === "new");
  const pendingReviews = state.reviews || [];
  const ordersValue = state.ordersReady ? String(newOrders.length) : "…";
  const reviewsValue = state.reviewsReady ? (state.reviewsError ? "!" : String(pendingReviews.length)) : "…";
  const replyRows = '<button class="rrow" type="button" data-goto-tab="orders"><span>طلبات جديدة محتاجة تأكيد</span><b class="' + (newOrders.length ? "hot" : "") + '">' + ordersValue + "</b></button>" +
    '<button class="rrow" type="button" data-goto-tab="reviews"><span>تقييمات مستنية موافقتك</span><b class="' + (pendingReviews.length ? "hot" : "") + '">' + reviewsValue + "</b></button>";
  const nothingWaiting = state.ordersReady && state.reviewsReady && !state.reviewsError && !newOrders.length && !pendingReviews.length;

  const latest = (state.orders || []).slice(0, 3);
  const latestRows = latest.length
    ? latest.map(order => {
        const st = orderStatusOf(order);
        const first = (Array.isArray(order.items) && order.items[0]) ? String(order.items[0].name || "") : "";
        return '<div class="olrow modern"><div class="olmain"><b>' + esc(first || order.customerName || "طلب") + '</b><span dir="ltr">' + esc(order.orderNumber || order.id) + '</span>' +
          '<em>' + esc(order.totalText || "عند الاستفسار") + '</em></div>' +
          '<div class="olside"><span class="pill ' + esc(st) + '">' + esc(ORDER_LABELS[st] || "جديد") + '</span>' +
          '<button class="btn danger small del-order" type="button" data-delete-order="' + esc(order.id) + '">حذف الطلب</button></div></div>';
      }).join("")
    : (state.ordersReady ? '<p class="hint">مفيش طلبات لسه. أول ما يجي طلب هيظهر هنا.</p>' : skeleton(2));
  const hour = Number(new Intl.DateTimeFormat("en-GB", { hour: "numeric", hour12: false, timeZone: "Africa/Cairo" }).format(new Date()));
  const greeting = hour < 12 ? "صباح الخير يا محمود" : "مساء الخير يا محمود";
  const visitsToday = numbersKnown && stats.today ? money(stats.today.pageviews) : "—";
  const statCards =
    '<button class="mstat" type="button" data-goto-tab="orders"><span>طلبات جديدة</span><strong class="red">' + ordersValue + '</strong></button>' +
    '<button class="mstat" type="button" data-goto-tab="products"><span>منتجات</span><strong>' + money((state.products || []).length) + '</strong></button>' +
    '<button class="mstat" type="button" data-stat="visits"><span>زيارات اليوم</span><strong>' + visitsToday + '</strong></button>';
  const tool = (tab, icon, label, cls) => '<button class="tool-tile ' + (cls || "") + '" type="button" data-goto-tab="' + tab + '"><i>' + icon + '</i><b>' + label + '</b></button>';
  const toolsGrid = '<div class="tools-grid">' +
    tool("home", "⌂", "الرئيسية") + tool("products", "☰", "المنتجات") +
    tool("orders", "✓", "الطلبات", "is-red") +
    tool("customers", "👥", "العملاء") +
    tool("discounts", "%", "الخصومات") + tool("offers", "🏷", "الصفقات والعروض") + tool("cart", "◎", "السلة") +
    tool("reviews", "★", "التقييمات") + tool("numbers", "↗", "الأرقام") + '</div>';


  /* ---------------- مساعد المحل ----------------
     أول حاجة محمود يشوفها: المساعد بيقوله أهم حاجات يعملها دلوقتي من بيانات
     اللوحة الحقيقية (طلبات مستنية، تقييمات، منتجات من غير سعر بيع، عملاء
     جداد، زيارات اليوم)، وكل كارت بيفتح القسم بتاعه. مفيش أرقام توضيحية. */
  const noPriceCount = (state.products || []).filter(item => !item.hiddenFromStore && priceOf(item).kind === "inquiry").length;
  const weekAgo = Date.now() - 7 * 24 * 60 * 60 * 1000;
  const newCustomers = state.customersReady && !state.customersError
    ? (state.customers || []).filter(customer => {
        const raw = customer.createdAt;
        const when = raw && typeof raw === "object" && raw.seconds ? raw.seconds * 1000 : new Date(raw).getTime();
        return Number.isFinite(when) && when >= weekAgo;
      }).length
    : null;
  const suggestions = [];
  if (state.ordersReady && newOrders.length) suggestions.push({
    tag: "طلبات مستنية", title: newOrders.length + (newOrders.length === 1 ? " طلب جديد" : " طلبات جديدة") + " محتاجة تأكيدك",
    text: "افتح الطلبات وراجعها وأكّد اللي جاهز منها.", action: "orders", btn: "افتح الطلبات" });
  if (state.reviewsReady && !state.reviewsError && pendingReviews.length) suggestions.push({
    tag: "تقييمات", title: pendingReviews.length + (pendingReviews.length === 1 ? " تقييم مستني" : " تقييمات مستنية") + " موافقتك",
    text: "راجع التقييمات ووافق على اللي ينفع يظهر للعملاء.", action: "reviews", btn: "افتح التقييمات" });
  /* تنبيهات الأرقام الذكية: منتج زياراته عليت فجأة، أو طلبات/زيارات قلت عن المعتاد. */
  const smartAlerts = (state.smart && Array.isArray(state.smart.alerts)) ? state.smart.alerts : [];
  smartAlerts.forEach(alert => {
    if (alert.kind === "product_spike") {
      const product = (state.products || []).find(item => idOf(item) === String(alert.productId));
      const name = product ? String(product.name).slice(0, 40) : "منتج " + alert.productId;
      suggestions.push({
        tag: "تنبيه ذكي", title: "«" + name + "» اتشاف " + money(alert.todayViews) + " مرة النهاردة",
        text: "ده أعلى بكتير من معدله اليومي (" + money(Math.round(alert.avgPrev)) + "). استغل الزخم وانشره أو سجّل سعره.",
        action: "numbers", btn: "افتح الأرقام" });
    } else if (alert.kind === "orders_drop") {
      suggestions.push({
        tag: "تنبيه ذكي", title: "طلبات آخر 7 أيام " + money(alert.now) + " قدام " + money(alert.before) + " قبلهم",
        text: "الطلبات قلت عن المعتاد. راجع الأسعار الناقصة وانشر منتجات الأسبوع.",
        action: "numbers", btn: "افتح الأرقام" });
    } else if (alert.kind === "visits_drop") {
      suggestions.push({
        tag: "تنبيه ذكي", title: "زيارات آخر 7 أيام قلت عن اللي قبلهم",
        text: "الزيارات نزلت من " + money(alert.before) + " لـ" + money(alert.now) + ". بوستات جديدة في وقت الذروة هترجعها.",
        action: "numbers", btn: "افتح الأرقام" });
    }
  });
  if (state.ready && noPriceCount) suggestions.push({
    tag: "أسعار ناقصة", title: money(noPriceCount) + " منتج من غير سعر بيع",
    text: "المنتج اللي له سعر بيظهر في جوجل والعميل يطلب على طول. سجّل أسعار اللي تقدر عليه.", action: "noprice", btn: "شوف المنتجات دي" });
  if (newCustomers) suggestions.push({
    tag: "عملاء جداد", title: newCustomers + (newCustomers === 1 ? " عميل جديد" : " عملاء جداد") + " عملوا حساب آخر 7 أيام",
    text: "افتح العملاء وشوف مين دخل جديد وطلباته.", action: "customers", btn: "افتح العملاء" });
  if (numbersKnown && stats.today) suggestions.push({
    tag: "زيارات اليوم", title: money(stats.today.pageviews) + " زيارة لصفحات المنتجات النهاردة",
    text: (stats.today.visits ? money(stats.today.visits) + " زائر. " : "") + "افتح الأرقام وشوف الناس بتتفرج على إيه.", action: "numbers", btn: "افتح الأرقام" });
  /* عميل رجع: حساب قديم (أكتر من أسبوع) ودخل تاني آخر 48 ساعة. */
  const returning = state.customersReady && !state.customersError
    ? (state.customers || []).filter(customer => {
        const created = customer.createdAt && typeof customer.createdAt === "object" && customer.createdAt.seconds
          ? customer.createdAt.seconds * 1000 : new Date(customer.createdAt).getTime();
        const login = Number(customer.lastLoginAt) || new Date(customer.lastLoginAt).getTime();
        return Number.isFinite(created) && Number.isFinite(login) &&
          created < Date.now() - 7 * 24 * 60 * 60 * 1000 && login >= Date.now() - 48 * 60 * 60 * 1000;
      }).sort((a, b) => (Number(b.lastLoginAt) || 0) - (Number(a.lastLoginAt) || 0))
    : [];
  if (returning.length) {
    const customer = returning[0];
    suggestions.push({
      tag: "عميل رجع", title: "«" + String(customer.name || "عميل").slice(0, 30) + "» دخل الموقع تاني",
      text: (customer.lastOrderNumber
        ? "آخر طلب ليه " + customer.lastOrderNumber + (customer.lastOrderAt ? " يوم " + arabicDay(new Date(customer.lastOrderAt).toISOString().slice(0, 10)) : "") + ". "
        : "لسه ما طلبش من الموقع. ") +
        (returning.length > 1 ? "وفيه " + (returning.length - 1) + " عملاء قدام رجعوا كمان. " : "") +
        "افتح العملاء وشوف حسابه.",
      action: "customers", btn: "افتح العملاء" });
  }
  const bestPost = (state.smart || {}).bestPost;
  if (bestPost) {
    const product = (state.products || []).find(item => idOf(item) === String(bestPost.productId));
    if (product) suggestions.push({
      tag: "بوست النهاردة", title: "انشر «" + String(product.name).slice(0, 40) + "» النهاردة",
      text: bestPost.reason === "spike"
        ? "زياراته عليت فجأة النهاردة (" + money(bestPost.todayViews) + " مشاهدة)، فانشره وهو سخن."
        : bestPost.reason === "whatsapp"
          ? "أقوى منتج آخر 7 أيام وبيخلي الناس تكلمك واتساب (" + money(bestPost.whatsapp7) + " ضغطة)."
          : "أقوى منتج آخر 7 أيام بدرجة " + money(bestPost.score) + " من 100.",
      action: "numbers", btn: "افتح الأرقام" });
  }
  const sleepingNow = sleepingProducts();
  if (sleepingNow && sleepingNow.length) suggestions.push({
    tag: "منتجات نايمة", title: money(sleepingNow.length) + " منتج محدش شافه من زمان",
    text: "أقدمهم «" + String(sleepingNow[0].product.name).slice(0, 40) + "». انشرهم واحد واحد أو غيّر صورهم.",
    action: "sleeping", btn: "شوف النايمة" });
  const weekly = (state.smart || {}).weeklySummary;
  if (weekly && (weekly.visits7 || weekly.orders7)) {
    const bestProduct = weekly.bestProduct
      ? (state.products || []).find(item => idOf(item) === String(weekly.bestProduct.productId)) : null;
    suggestions.push({
      tag: "ملخص الأسبوع", title: "الأسبوع: " + money(weekly.visits7) + " زيارة و" + money(weekly.orders7) + " طلب",
      text: (bestProduct ? "أحسن منتج «" + String(bestProduct.name).slice(0, 40) + "». " : "") +
        (weekly.bestDay ? "أحسن يوم " + arabicDay(weekly.bestDay.day) + ". " : "") +
        "أهم حاجة الأسبوع الجاي: " + weeklyNextStep(sleepingNow),
      action: "numbers", btn: "افتح الأرقام" });
  }
  const daily = (state.smart && state.smart.dailyReport) || null;
  if (daily && (daily.yesterdayVisits || daily.yesterdayOrders)) {
    const topProduct = daily.topProductId ? (state.products || []).find(item => idOf(item) === String(daily.topProductId)) : null;
    suggestions.unshift({
      tag: "تقرير اليوم",
      title: "إمبارح: " + money(daily.yesterdayVisits) + " زيارة و" + money(daily.yesterdayOrders) + " طلب",
      text: (topProduct ? "أقوى منتج دلوقتي «" + String(topProduct.name).slice(0, 40) + "». " : "") +
        (daily.bestHour != null ? "أحسن وقت تنشر فيه حوالين الساعة " + smartHourLabel(daily.bestHour) + "." : "افتح الأرقام وشوف التفاصيل."),
      action: "numbers", btn: "افتح الأرقام" });
  }
  const topSuggestions = suggestions.slice(0, 4);
  const assistantReady = state.ordersReady && state.reviewsReady && state.ready;
  const speech = !assistantReady
    ? "لحظة واحدة يا محمود، بجمع أرقام المحل دلوقتي…"
    : topSuggestions.length
      ? "أهم حاجة تعملها دلوقتي: <b><bdi>" + esc(topSuggestions[0].title) + "</bdi></b>" +
        (topSuggestions[1] ? "، وبعدها <b><bdi>" + esc(topSuggestions[1].title) + "</bdi></b>" : "") +
        (topSuggestions[2] ? "، وكمان <b><bdi>" + esc(topSuggestions[2].title) + "</bdi></b>" : "") + "."
      : "كله تمام يا محمود، مفيش حاجة مستنية ردك دلوقتي. المحل شغال وانت مرتاح.";
  const suggestionCards = topSuggestions.map(item =>
    '<article class="asst-card"><span class="asst-tag">' + esc(item.tag) + '</span>' +
    '<h3>' + esc(item.title) + '</h3><p>' + esc(item.text) + '</p>' +
    '<button type="button" data-assistant-action="' + esc(item.action) + '">' + esc(item.btn) + '</button></article>'
  ).join("");
  const assistantHtml =
    '<div class="assistant">' +
      '<div class="asst-head"><div class="asst-orb" aria-hidden="true"><i class="asst-ring"></i><i class="asst-core"></i></div>' +
      '<div><h1>' + greeting + '</h1><p class="asst-who">أنا مساعد المحل، هرتب لك أهم حاجات تعملها دلوقتي</p></div></div>' +
      '<div class="asst-speech">' + speech + '</div>' +
      (suggestionCards ? '<div class="asst-suggest">' + suggestionCards + '</div>' : "") +
      '<div class="asst-ask"><input id="assistantQ" type="search" placeholder="اسأل المساعد: طلبات، منتجات، اسم منتج…" aria-label="اسأل المساعد">' +
      '<button type="button" id="assistantGo">اسأل</button></div>' +
    '</div>';

  return '<section class="wrap home modern-home">' +
    assistantHtml +
    '<div class="mstats">' + statCards + "</div>" +
    '<h2 class="sec-title">الأدوات</h2>' + toolsGrid +
    (state.numbersFromCache && !state.numbersFreshAt ? '<p class="hint" id="homeNumbersStamp">أرقام آخر قراءة ' + esc(new Date(state.numbersFromCache).toLocaleString("ar-EG-u-ca-gregory", { hour: "2-digit", minute: "2-digit", day: "numeric", month: "short", timeZone: "Africa/Cairo" })) + " — بنحدّث دلوقتي.</p>" : "") +
    (state.numbersError ? '<p class="hint"><button class="linklike" type="button" data-goto-tab="numbers">الأرقام مش راجعة دلوقتي</button> — البيانات مش ضايعة.</p>' : "") +
    visitsCard() +
    '<div class="quick">' +
      '<button class="qtile is-primary" type="button" id="homeAddProduct"><b>أضف منتج</b><span>صور وسعر ووصف، وينزل المتجر</span></button>' +
      '<button class="qtile" type="button" data-goto-tab="discounts"><b>أضف خصم</b><span>خصم على ماركة أو قسم</span></button>' +
    "</div>" +
    '<div class="card-block"><h2>محتاج رد منك</h2><div class="rlist">' + replyRows + "</div>" +
      (nothingWaiting ? '<p class="hint">مفيش حاجة مستنية ردك دلوقتي.</p>' : "") +
      (state.reviewsError ? '<p class="hint">التقييمات مش مقروءة لسه: قواعد Firebase محتاجة تنشر.</p>' : "") + "</div>" +
    '<div class="latest-head"><h2 class="sec-title">آخر الطلبات</h2><button class="all-orders" type="button" data-goto-tab="orders">كل الطلبات</button></div>' +
    '<div class="olist-home">' + latestRows + "</div>" +
    pushCard() +
  "</section>";
}


/* ---------------- عروض الأسبوع ----------------
   نفس اختيار المعاينة الحديثة بالحرف (modern-preview): 12 منتج بيتختاروا ببذرة
   تاريخ نهاية الأسبوع (السبت بالليل)، موزعين على الأقسام بالتناوب، فاللي محمود
   شايفه هنا هو اللي العميل شايفه في عروض الأسبوع. مفيش سعر عرض مخترع: اللي له
   سعر مكتوب بيظهر بسعره، والباقي سعر العرض بيتأكد على واتساب. */
function weeklyOfferEnd() {
  const d = new Date();
  const end = new Date(d.getFullYear(), d.getMonth(), d.getDate(), 23, 59, 59);
  let add = (6 - end.getDay() + 7) % 7;
  if (add === 0 && d > end) add = 7;
  end.setDate(end.getDate() + add);
  return end;
}
function weeklyOffers() {
  const seen = new Set();
  const all = (state.products || []).filter(p => {
    if (!p || p.id == null || !p.name || p.hiddenFromStore || seen.has(String(p.id))) return false;
    seen.add(String(p.id)); return true;
  });
  const imgId = p => p.imageId || (Array.isArray(p.imageIds) && p.imageIds[0]) || "";
  const pool = all.filter(p => imgId(p) && String(p.brand || "").trim() && String(p.desc || "").length > 20);
  const src = (pool.length >= 12 ? pool : all.filter(p => imgId(p))).slice();
  const end = weeklyOfferEnd();
  let seed = end.getFullYear() * 10000 + (end.getMonth() + 1) * 100 + end.getDate();
  const rnd = () => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; };
  for (let i = src.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); const t = src[i]; src[i] = src[j]; src[j] = t; }
  const pinned = all.filter(pr => pr.offerSlot === "week" && (!pr.offerEndsAt || Date.parse(pr.offerEndsAt) > Date.now()));
  const catKeys = ["العدد اليدوية", "مستلزمات العدد والورش", "أدوات القياس", "العدد الهوائية", "العدد الكهربائية", "السلامة المهنية"];
  const groups = catKeys.map(k => src.filter(p => p.catGroup === k)).filter(g => g.length);
  const out = pinned.slice(0, 12);
  for (let round = 0; out.length < 12; round++) {
    let added = false;
    for (const g of groups) { if (g[round] && out.length < 12 && !out.some(x => String(x.id) === String(g[round].id))) { out.push(g[round]); added = true; } }
    if (!added) break;
  }
  return out;
}

/* مدة العرض باختيار سريع: يوم / يومين / ٣ أيام / أسبوع، من غير تاريخ.
   التاريخ بيتحسب لوحده من عدد الأيام. */
const OFFER_DAY_CHOICES = [[1, "يوم"], [2, "يومين"], [3, "٣ أيام"], [7, "أسبوع"]];
function offerEndFromDays(days) {
  const d = new Date();
  d.setDate(d.getDate() + Math.max(1, Number(days) || 1));
  d.setHours(23, 59, 59, 0);
  return d.toISOString();
}
function offerDaysLeft(product) {
  const endRaw = product && (product.offerEndsAt || product.bulkDiscountEndsAt);
  const end = endRaw ? Date.parse(endRaw) : NaN;
  if (!isFinite(end)) return null;
  return Math.ceil((end - Date.now()) / 86400000);
}
function offerLeftText(product, fallback) {
  const left = offerDaysLeft(product);
  if (left == null) return fallback || "";
  if (left <= 0) return "العرض خلص";
  if (left === 1) return "فاضل يوم واحد";
  if (left === 2) return "فاضل يومين";
  return "فاضل " + left + " أيام";
}
function offerDaysChips(selected, attr) {
  const sel = OFFER_DAY_CHOICES.some(c => c[0] === Number(selected)) ? Number(selected) : 7;
  return '<div class="offer-chips" ' + (attr || "data-offer-days") + '>' +
    OFFER_DAY_CHOICES.map(c => '<button type="button" data-days="' + c[0] + '"' + (c[0] === sel ? ' class="on"' : "") + '>' + c[1] + "</button>").join("") +
    "</div>";
}
function offerChosenDays(scope, fallback) {
  const on = scope && (scope.querySelector("[data-offer-days] button.on") || (scope.matches && scope.matches("[data-offer-days]") ? scope.querySelector("button.on") : null));
  return on ? Number(on.dataset.days) || fallback : fallback;
}
function wireOfferChips(scope) {
  (scope || document).querySelectorAll("[data-offer-days]").forEach(group => {
    group.querySelectorAll("button[data-days]").forEach(btn => btn.addEventListener("click", () => {
      group.querySelectorAll("button").forEach(b => b.classList.remove("on"));
      btn.classList.add("on");
    }));
  });
}
function offerCardHtml(product, slot, i) {
  const price = priceOf(product);
  const priceHtml = price.kind === "inquiry"
    ? '<span class="pprice inq">اسأل عن سعر العرض على واتساب</span>'
    : (price.kind === "sale"
      ? '<span class="pprice">' + money(price.after) + '<small>ج.م</small></span><span class="pold">' + money(price.base) + '</span><span class="poff">خصم ' + price.percent + '%</span>'
      : '<span class="pprice">' + money(price.base) + '<small>ج.م</small></span>');
  const tags = [];
  if (String(product.brand || "").trim()) tags.push('<span class="tag brand">' + esc(String(product.brand).trim()) + "</span>");
  if (String(product.catGroup || "").trim()) tags.push('<span class="tag">' + esc(String(product.catGroup).trim()) + "</span>");
  const pinned = product.offerSlot === slot;
  const pinnedTag = pinned ? '<span class="tag" style="background:#c40010;color:#fff">انت اللي ضفته · ثابت</span>' : '<span class="tag">بيتملى لوحده</span>';
  const baseVal = price.kind === "inquiry" ? "" : price.base;
  const pctVal = price.kind === "sale" ? price.percent : (Number(product.discountPercent) || 0);
  const afterVal = price.kind === "sale" ? money(price.after) + " ج.م" : (price.kind === "fixed" ? money(price.base) + " ج.م" : "اسأل عن سعر العرض على واتساب");
  const left = offerDaysLeft(product);
  const selDays = left != null && left > 0 ? OFFER_DAY_CHOICES.reduce((best, c) => Math.abs(c[0] - left) < Math.abs(best - left) ? c[0] : best, 7) : (slot === "day" ? 1 : 7);
  const leftText = offerLeftText(product, slot === "day" ? "شغال النهاردة" : "شغال لحد آخر الأسبوع");
  return '<div class="pcard-wrap offer-admin-wrap">' +
    '<div class="pcard offer-admin-card">' +
    '<img class="pthumb" src="' + esc(thumbFor(product) || imageFor(product)) + '" data-full="' + esc(imageFor(product)) + '" alt="" loading="lazy" decoding="async" onerror="if(this.dataset.full&&this.src.indexOf(this.dataset.full)<0){this.src=this.dataset.full}else{this.onerror=null;this.src=\'' + PLACEHOLDER + '\'}">' +
    '<div class="pbody"><div class="pname">' + esc(panelProductName(product.name)) + "</div>" +
    '<div class="prow">' + priceHtml + "</div>" +
    '<p class="offer-left">' + esc(leftText) + "</p>" +
    '<div class="ptags">' + pinnedTag + tags.join("") + "</div>" +
    '<div class="offer-rowbtns">' +
    '<button class="btn ghost small" type="button" data-offer-edit-toggle="' + esc(idOf(product)) + '">عدّله</button>' +
    (pinned ? '<button class="btn ghost small" type="button" data-offer-remove="' + esc(idOf(product)) + '">شيله</button>' : "") +
    "</div>" +
    '<div class="offer-edit" data-offer-edit="' + esc(idOf(product)) + '" data-offer-slot="' + slot + '" hidden>' +
    '<label>السعر قبل الخصم (ج.م)<input class="finput" type="number" min="0" inputmode="decimal" data-offer-price value="' + esc(baseVal) + '" placeholder="فاضي = على واتساب"></label>' +
    '<label>نسبة الخصم %<input class="finput" type="number" min="0" max="90" inputmode="numeric" data-offer-pct value="' + esc(pctVal) + '"></label>' +
    '<label>السعر بعد الخصم<input class="finput" type="text" readonly data-offer-after value="' + esc(afterVal) + '"></label>' +
    '<label>يقعد قد إيه؟' + offerDaysChips(selDays) + "</label>" +
    '<button class="btn primary small" type="button" data-offer-save="' + esc(idOf(product)) + '">احفظ العرض</button>' +
    '<button class="btn ghost small" type="button" data-edit="' + esc(idOf(product)) + '">عدّل المنتج كله</button>' +
    '<p class="hint" data-offer-status></p></div>' +
    "</div></div></div>";
}

function offersScreen() {
  const head = '<div class="screen-head"><h1>الصفقات والعروض</h1>' +
    '<p>دي الصفقات اللي بتظهر للعميل في بند «صفقات الدولي» في أول الرئيسية، لحد ٢٤ صفقة. ضيف صفقة جديدة في ٤ خطوات واحدة واحدة، والمدة باختيار سريع من غير ما تكتب تاريخ. المنتج اللي تضيفه بنفسك بيثبت وما بيتبدلش لوحده، والسعر والنسبة انت اللي تدخلهم. لو مفيش صفقات معيّنة، البند مش بيظهر على الموقع خالص.</p></div>' +
    '<div class="card-block offer-steps-card"><h2>ضيف صفقة جديدة</h2>' +
    '<p class="hint">٤ خطوات بس، كل خطوة في مكانها، وبعد الحفظ الصفقة تظهر تحت وفي أول الرئيسية.</p>' +
    '<div class="offer-steps"><span class="on">١ المنتج</span><span>٢ المكان</span><span>٣ السعر</span><span>٤ المدة</span></div>' +
    '<label class="offer-step-label">١ — اختار المنتج<input class="finput" type="search" id="offerAddSearch" placeholder="ابحث بالاسم أو الماركة أو الكود"></label>' +
    '<div id="offerAddResults" style="margin:10px 0"></div>' +
    '<p class="hint" id="offerAddChosen">لسه ما اخترتش منتج.</p>' +
    '<span class="offer-step-label">٢ — مكانه فين؟</span>' +
    '<div class="offer-pick" id="offerAddSlot"><button type="button" data-slot="day" class="on">🔥 عرض اليوم</button><button type="button" data-slot="week">عروض الأسبوع</button></div>' +
    '<p class="hint">الاتنين بيظهروا في بند «صفقات الدولي» في أول الرئيسية، وصفقة اليوم بتتقدم الأول.</p>' +
    '<div class="offer-grid2">' +
    '<label class="offer-step-label">٣ — السعر قبل الخصم (ج.م)<input class="finput" type="number" min="0" inputmode="decimal" id="offerAddPrice" placeholder="فاضي = على واتساب"></label>' +
    '<label class="offer-step-label">نسبة الخصم %<input class="finput" type="number" min="0" max="90" inputmode="numeric" id="offerAddPct" value="0"></label>' +
    "</div>" +
    '<label class="offer-step-label">السعر بعد الخصم<input class="finput" type="text" readonly id="offerAddAfter" value="اسأل عن سعر العرض على واتساب"></label>' +
    '<span class="offer-step-label">٤ — يقعد قد إيه؟</span>' +
    offerDaysChips(1, 'data-offer-days id="offerAddDays"') +
    '<button class="btn primary" type="button" id="offerAddSave" style="width:100%;padding:15px;font-size:17px;margin-top:14px">احفظ الصفقة</button>' +
    '<p class="hint" id="offerAddStatus"></p></div>';
  if (!state.ready) return '<section class="wrap">' + head + skeleton(3) + "</section>";
  const dayList = (state.products || []).filter(pr => pr && pr.offerSlot === "day" && !pr.hiddenFromStore && (!pr.offerEndsAt || Date.parse(pr.offerEndsAt) > Date.now()));
  const weekPinned = (state.products || []).filter(pr => pr && pr.offerSlot === "week" && !pr.hiddenFromStore && (!pr.offerEndsAt || Date.parse(pr.offerEndsAt) > Date.now()));
  const dealsCount = Math.min(24, dayList.length + weekPinned.length);
  const dealsHtml = '<div class="card-block"><h2>🏷 بند «صفقات الدولي» على الموقع</h2>' +
    (dealsCount
      ? '<p class="hint">شغال دلوقتي بـ' + dealsCount + ' صفقة من اللي عيّنتها (' + dayList.length + ' صفقة اليوم + ' + weekPinned.length + ' صفقة الأسبوع)، وبيظهر في أول الرئيسية. <a class="linklike" href="/home.html?v=dealslive1" target="_blank" rel="noopener">شوفه زي العميل</a></p>'
      : '<p class="hint">مفيش صفقات معيّنة دلوقتي، فالبند مش ظاهر على الموقع. عيّن صفقة من الخطوات اللي فوق وهيظهر على طول في أول الرئيسية.</p>') + "</div>";
  const weekList = weeklyOffers();
  const dayHtml = '<div class="card-block"><h2>🔥 عرض اليوم</h2>' +
    '<p class="hint">بيظهر للعميل أول ما يدخل الرئيسية.</p>' +
    (dayList.length
      ? '<div class="plist offer-admin-list">' + dayList.map((pr, i) => offerCardHtml(pr, "day", i)).join("") + "</div>"
      : '<p class="hint">مفيش منتج في عرض اليوم دلوقتي. اختار منتج فوق وحط مكانه «عرض اليوم».</p>') + "</div>";
  const weekHtml = '<div class="card-block"><h2>عروض الأسبوع</h2>' +
    '<p class="hint">المنتجات اللي انت ضفتها ثابتة، وباقي الأماكن بتتملى لوحدها من الأقسام وبتتغير كل سبت بالليل. <a class="linklike" href="/home.html#/offers" target="_blank" rel="noopener">شوف عروض الأسبوع زي العميل</a></p>' +
    (weekList.length
      ? '<div class="plist offer-admin-list">' + weekList.map((pr, i) => offerCardHtml(pr, "week", i)).join("") + "</div>"
      : '<p class="hint">مفيش منتجات جاهزة لعروض الأسبوع دلوقتي.</p>') + "</div>";
  return '<section class="wrap">' + head +
    '<div class="screen-head"><h1>الصفقات الشغالة دلوقتي</h1><p>صفقة اليوم الأول، وبعدها صفقات الأسبوع، وكلهم في بند الصفقات أول الرئيسية.</p></div>' +
    dealsHtml + dayHtml + weekHtml + "</section>";
}

function wireOffers() {
  let chosenId = "";
  wireOfferChips(document);
  const slotPick = document.getElementById("offerAddSlot");
  slotPick?.querySelectorAll("button[data-slot]").forEach(btn => btn.addEventListener("click", () => {
    slotPick.querySelectorAll("button").forEach(b => b.classList.remove("on"));
    btn.classList.add("on");
    const days = btn.dataset.slot === "day" ? 1 : 7;
    document.querySelectorAll("#offerAddDays button").forEach(b => b.classList.toggle("on", Number(b.dataset.days) === days));
  }));
  const syncAfter = () => {
    const base = Number(document.getElementById("offerAddPrice").value) || 0;
    const pct = Math.max(0, Math.min(90, Number(document.getElementById("offerAddPct").value) || 0));
    document.getElementById("offerAddAfter").value = base > 0 ? money(Math.round(base * (100 - pct) / 100)) + " ج.م" : "اسأل عن سعر العرض على واتساب";
  };
  document.getElementById("offerAddPrice")?.addEventListener("input", syncAfter);
  document.getElementById("offerAddPct")?.addEventListener("input", syncAfter);
  document.getElementById("offerAddSearch")?.addEventListener("input", e => {
    const q = norm(e.target.value || "");
    const box = document.getElementById("offerAddResults");
    if (!q) { box.innerHTML = ""; return; }
    const hits = (state.products || []).filter(pr => pr && !pr.hiddenFromStore && norm([pr.name, pr.brand, pr.barcode, pr.id].join(" ")).includes(q)).slice(0, 12);
    box.innerHTML = hits.length ? hits.map(pr => '<button class="btn ghost" type="button" data-offer-pick="' + esc(idOf(pr)) + '" style="display:block;width:100%;text-align:start;margin:6px 0">' + esc(panelProductName(pr.name)) + (pr.brand ? " · " + esc(pr.brand) : "") + (pr.offerSlot ? " · في العرض أصلًا" : "") + "</button>").join("") : '<p class="hint">مفيش منتج بالاسم ده.</p>';
    box.querySelectorAll("[data-offer-pick]").forEach(b => b.addEventListener("click", () => {
      chosenId = b.dataset.offerPick;
      const pr = (state.products || []).find(x => idOf(x) === chosenId);
      document.getElementById("offerAddChosen").textContent = "المنتج المختار: " + (pr ? panelProductName(pr.name) : "");
      const price = pr ? priceOf(pr) : { kind: "inquiry" };
      document.getElementById("offerAddPrice").value = price.kind === "inquiry" ? "" : price.base;
      document.getElementById("offerAddPct").value = price.kind === "sale" ? price.percent : (Number(pr && pr.discountPercent) || 0);
      if (pr && pr.offerSlot && slotPick) slotPick.querySelectorAll("button").forEach(x => x.classList.toggle("on", x.dataset.slot === pr.offerSlot));
      syncAfter();
    }));
  });
  document.getElementById("offerAddSave")?.addEventListener("click", async e => {
    const status = document.getElementById("offerAddStatus");
    if (!chosenId) { status.textContent = "اختار المنتج الأول من خطوة ١."; return; }
    if (state.busy) return;
    const slotBtn = slotPick && slotPick.querySelector("button.on");
    const slot = slotBtn ? slotBtn.dataset.slot : "day";
    const priceRaw = String(document.getElementById("offerAddPrice").value || "").trim();
    const pct = Math.max(0, Math.min(90, Math.round(Number(document.getElementById("offerAddPct").value) || 0)));
    const days = offerChosenDays(document.getElementById("offerAddDays"), slot === "day" ? 1 : 7);
    const endIso = offerEndFromDays(days);
    const fields = {
      offerSlot: slot,
      price: priceRaw === "" ? "" : String(Number(priceRaw) || ""),
      discountPercent: pct,
      bulkDiscountStartsAt: null,
      bulkDiscountEndsAt: endIso,
      offerTimerEnabled: true,
      offerEndsAt: endIso
    };
    state.busy = true; e.target.disabled = true; status.textContent = "جارٍ الحفظ…";
    try {
      await commitCatalogueUpdate({ patches: [{ id: chosenId, fields: fields }], message: "Pin product " + chosenId + " to " + slot + " offer" });
      try { await updateDoc(doc(db, "products", chosenId), Object.assign({}, fields, { updatedAt: serverTimestamp() })); } catch (err) { console.warn("Firestore mirror skipped", err); }
      try { await markCatalogChanged(true); } catch (_) {}
      state.products = state.products.map(pr => idOf(pr) === chosenId ? Object.assign({}, pr, fields) : pr);
      toast(slot === "day" ? "اتضافت الصفقة لعرض اليوم وهتظهر في بند الصفقات أول الرئيسية" : "اتضافت الصفقة لعروض الأسبوع وهتظهر في بند الصفقات أول الرئيسية", "ok");
    } catch (err) {
      status.textContent = "تعذر الحفظ: " + errorText(err);
    } finally { state.busy = false; render(); }
  });
  $$("[data-offer-edit-toggle]").forEach(btn => btn.addEventListener("click", () => {
    const box = document.querySelector('[data-offer-edit="' + btn.dataset.offerEditToggle + '"]');
    if (box) box.hidden = !box.hidden;
  }));
  $$("[data-offer-remove]").forEach(btn => btn.addEventListener("click", async () => {
    if (state.busy) return;
    const id = btn.dataset.offerRemove;
    const fields = { offerSlot: null };
    state.busy = true; btn.disabled = true;
    try {
      await commitCatalogueUpdate({ patches: [{ id: id, fields: fields }], message: "Remove product " + id + " from offers" });
      try { await updateDoc(doc(db, "products", id), Object.assign({}, fields, { updatedAt: serverTimestamp() })); } catch (err) { console.warn("Firestore mirror skipped", err); }
      try { await markCatalogChanged(true); } catch (_) {}
      state.products = state.products.map(pr => idOf(pr) === id ? Object.assign({}, pr, fields) : pr);
      toast("اتشال المنتج من العرض", "ok");
    } catch (err) {
      toast("تعذر الشيل: " + errorText(err), "err");
    } finally { state.busy = false; render(); }
  }));
  $$("[data-offer-edit]").forEach(box => {
    const priceIn = box.querySelector("[data-offer-price]");
    const pctIn = box.querySelector("[data-offer-pct]");
    const afterIn = box.querySelector("[data-offer-after]");
    const sync = () => {
      const base = Number(priceIn.value) || 0;
      const pct = Math.max(0, Math.min(90, Number(pctIn.value) || 0));
      afterIn.value = base > 0 ? money(Math.round(base * (100 - pct) / 100)) + " ج.م" : "اسأل عن سعر العرض على واتساب";
    };
    priceIn?.addEventListener("input", sync);
    pctIn?.addEventListener("input", sync);
  });
  $$("[data-offer-save]").forEach(btn => btn.addEventListener("click", async () => {
    if (state.busy) return;
    const id = btn.dataset.offerSave;
    const box = btn.closest("[data-offer-edit]");
    const status = box.querySelector("[data-offer-status]");
    const slot = box.dataset.offerSlot || "week";
    const priceRaw = String(box.querySelector("[data-offer-price]").value || "").trim();
    const pct = Math.max(0, Math.min(90, Math.round(Number(box.querySelector("[data-offer-pct]").value) || 0)));
    const days = offerChosenDays(box, slot === "day" ? 1 : 7);
    const endIso = offerEndFromDays(days);
    const fields = {
      offerSlot: slot,
      price: priceRaw === "" ? "" : String(Number(priceRaw) || ""),
      discountPercent: pct,
      bulkDiscountStartsAt: null,
      bulkDiscountEndsAt: endIso,
      offerTimerEnabled: true,
      offerEndsAt: endIso
    };
    state.busy = true; btn.disabled = true; status.textContent = "جارٍ حفظ العرض…";
    try {
      await commitCatalogueUpdate({ patches: [{ id: id, fields: fields }], message: "Offer price/discount on product " + id });
      try {
        await updateDoc(doc(db, "products", id), Object.assign({}, fields, { updatedAt: serverTimestamp() }));
      } catch (e) { console.warn("Firestore mirror skipped for offer", e); }
      try { await markCatalogChanged(true); } catch (_) {}
      state.products = state.products.map(pr => idOf(pr) === id ? Object.assign({}, pr, fields) : pr);
      toast("اتحفظ العرض وهيظهر على الموقع بنفس السعر والنسبة", "ok");
    } catch (e) {
      status.textContent = "تعذر حفظ العرض: " + errorText(e);
    } finally { state.busy = false; render(); }
  }));
}

/* شريط «اسأل المساعد»: بحث وتنقل حقيقي جوه اللوحة. كلمة قسم تفتح القسم،
   واسم منتج أو ماركة يفتح المنتجات مفلترة بيه، واسم عميل يفتح العملاء. */
function assistantAsk() {
  const box = document.getElementById("assistantQ");
  const raw = String(box && box.value || "").trim();
  if (!raw) { if (box) box.focus(); return; }
  const q = norm(raw);
  const go = tab => switchTab(tab);
  if (/طلب/.test(q)) return go("orders");
  if (/تقييم/.test(q)) return go("reviews");
  if (/صفقات|صفقة|عروض|عرض/.test(q)) return go("offers");
  if (/خصم/.test(q)) return go("discounts");
  if (/سله|سلال/.test(q)) return go("cart");
  if (/ارقام|زيارات|احصائ/.test(q)) return go("numbers");
  if (/تكاليف|تكلفه/.test(q)) { window.location.href = "/panel/prices.html"; return; }
  if (/سعر|اسعار/.test(q)) { state.gap = "noprice"; state.q = ""; state.listLimit = LIST_PAGE; return go("products"); }
  if (/عميل|عملاء/.test(q)) { state.customerQ = ""; return go("customers"); }
  if (/منتج|منتجات/.test(q)) { state.gap = "all"; state.q = ""; state.listLimit = LIST_PAGE; return go("products"); }
  const productHit = (state.products || []).some(item => norm([item.name, item.brand, item.barcode].join(" ")).includes(q));
  if (productHit) { state.gap = "all"; state.q = raw; state.listLimit = LIST_PAGE; return go("products"); }
  const customerHit = (state.customers || []).some(item => norm([item.name, item.phone, item.email].join(" ")).includes(q));
  if (customerHit) { state.customerQ = raw; return go("customers"); }
  toast("مش لاقي «" + raw + "» في اللوحة. جرّب: طلبات، منتجات، عملاء، أو اسم منتج.", "err");
}
document.addEventListener("keydown", event => {
  if (event.key === "Enter" && event.target && event.target.id === "assistantQ") {
    event.preventDefault();
    assistantAsk();
  }
});

/* ---------------- render + wiring ---------------- */

const TAB_TITLES = { home: "الرئيسية", products: "المنتجات", discounts: "الخصومات", offers: "الصفقات والعروض", orders: "الطلبات", customers: "العملاء", cart: "السلة", reviews: "التقييمات", numbers: "الأرقام" };

/* A tab opened straight from the address (a deep link, or the back gesture) has no tap to
   start its load, so rendering asks for it once. */
function ensureCartLoaded() {
  if (state.tab !== "cart" || state.cartReady || cartInFlight) return;
  cartInFlight = true;
  Promise.resolve(loadCartEvents(false)).catch(() => {}).finally(() => { cartInFlight = false; });
}

/* اللي بيكتبه في الخانات عايش في الصفحة لحد ما يحفظ، وأي إعادة رسم — وأشهرها لما يحط
   صورة — كانت بتعيد بناء الشاشة من نسخة قديمة، فيلاقي الاسم والوصف والسعر رجعوا فاضيين
   والحفظ يقول «اكتب اسم المنتج أولًا». بناخد نسخة من المكتوب قبل أي رسم. */
function captureEditorFields() {
  const editor = state.editor;
  if (!editor) return;
  const product = editor.product || (editor.product = {});
  const fields = { eName: "name", eBrand: "brand", eCat: "cat", eCatGroup: "catGroup", eDesc: "desc",
    eSpecs: "specs", ePrice: "price", eStock: "stock", ePartNumber: "partNumber", eEan: "ean", eCondition: "condition" };
  for (const id of Object.keys(fields)) {
    const node = document.getElementById(id);
    if (node) product[fields[id]] = node.value;
  }
  const inquiry = document.getElementById("eInquiry");
  if (inquiry) editor.inquiry = !!inquiry.checked;
  const visible = document.getElementById("eVisible");
  if (visible) editor.visible = !!visible.checked;
  const featured = document.getElementById("eFeatured");
  if (featured) editor.featured = !!featured.checked;
  const discount = document.getElementById("eDiscount");
  if (discount) editor.discountPercent = Number(discount.value) || 0;
}

function render() {
  captureEditorFields();
  const view = $("#view");
  if (!view) return;
  if (!state.user) return;
  ensureCartLoaded();
  ensureOrdersLive();
  const finishRender = () => { try { applyQuotaState(); } catch (_) {} };
  const tabbar = $("#tabbar");
  if (state.editor) {
    /* The tab bar stays put while the editor is open: with it pinned at the top it is the
       most obvious way back, and tapping a tab now leaves the editor. */
    if (tabbar) tabbar.hidden = false;
    view.innerHTML = editorScreen();
    syncEditorSticky();
    wireEditor();
    finishRender();
    return;
  }
  if (tabbar) tabbar.hidden = false;
  if (state.tab === "home") { view.innerHTML = homeScreen(); wirePush(); }
  else if (state.tab === "products") {
    view.innerHTML = state.backupsView ? backupsScreen() : productsScreen();
    if (!state.backupsView) syncEditorSticky();
  }
  else if (state.tab === "discounts") { view.innerHTML = discountsScreen(); wireDiscounts(); }
  else if (state.tab === "offers") { view.innerHTML = offersScreen(); wireOffers(); }
  else if (state.tab === "orders") view.innerHTML = ordersScreen();
  else if (state.tab === "customers") view.innerHTML = customersScreen();
  else if (state.tab === "cart") view.innerHTML = cartScreen();
  else if (state.tab === "reviews") view.innerHTML = reviewsScreen();
  else view.innerHTML = numbersScreen();
  $$(".tab").forEach(button => button.classList.toggle("is-on", button.dataset.tab === state.tab));
  try {
    const strip = document.getElementById("storeStrip");
    if (strip) strip.outerHTML = storeStrip();
    else view.insertAdjacentHTML("afterbegin", storeStrip());
    const existing = document.getElementById("storeSheetWrap");
    if (existing) existing.remove();
    const sheet = storeSheet();
    if (sheet) document.body.insertAdjacentHTML("beforeend", sheet);
  } catch (_) {}
  syncBrandbarTop();
  wireProducts();
  wireBackups();
  if (state.tab === "products" && !state.editor) ensureBackups();
  finishRender();
  focusStatBlock();
}

/* A card on the home screen opened its detail: put that block in front of him instead of
   leaving him at the top of the numbers screen to hunt for it. The numbers screen paints a
   skeleton first, so the block may only exist on a later render; the focus waits for it. */
function focusStatBlock() {
  if (!state.statFocus) return;
  const focus = document.getElementById("stat-" + state.statFocus);
  if (!focus) return;
  state.statFocus = null;
  setTimeout(() => { try { focus.scrollIntoView({ block: "start", behavior: "smooth" }); focus.classList.add("is-focus"); } catch (_) {} }, 60);
}

/* The brand bar sticks right under the top bar, whatever height that bar has today. */
function syncBrandbarTop() {
  const bar = document.querySelector(".topbar");
  if (bar) document.documentElement.style.setProperty("--tb", bar.offsetHeight + "px");
}
window.addEventListener("resize", syncBrandbarTop);

function wireProducts() {
  if (state.tab !== "products" || state.editor) return;
  const input = $("#q");
  if (input) {
    input.addEventListener("input", event => {
      state.q = event.target.value;
      const rows = filtered();
      const list = $("#plist");
      state.listLimit = LIST_PAGE;
      if (list) list.innerHTML = listHtml(rows);
      const meta = $(".listmeta span");
      if (meta) meta.innerHTML = "<strong>" + rows.length + "</strong>" + (rows.length === state.products.length ? " منتج" : " من " + state.products.length);
      input.closest(".search")?.classList.toggle("has-value", !!state.q);
      const bulk = $("#bulkStockSave");
      if (bulk) bulk.textContent = "حفظ للكل (" + rows.length + ")";
      syncPanelURL(false);
    });
  }
  /* زرار الحفظ للكل مقفول لحد ما يكتب رقم: مفيش دوسة واحدة تحط رقم على الكتالوج كله بالغلط. */
  const bulkBox = $("#bulkStock");
  const bulkSave = $("#bulkStockSave");
  if (bulkBox && bulkSave) {
    const syncBulk = () => { bulkSave.disabled = String(bulkBox.value || "").replace(/[^0-9]/g, "") === ""; };
    bulkBox.addEventListener("input", syncBulk);
    syncBulk();
  }
}

/* ---------- the address bar remembers the panel ----------
   The tab, and the products screen's filters, live in the hash. Every tab change
   writes a history entry and every filter rewrites the current one, so the back
   gesture walks the panel instead of dropping out of it, and a reload lands on the
   same screen. */
function panelHash() {
  /* المحرّر المفتوح له لينكات خاصة بيه: #products/<id>. */
  if (state.editor && state.editor.id) return "#products/" + encodeURIComponent(String(state.editor.id));
  /* شاشة النسخ المحفوظة ليها عنوانها: #products/backups. */
  if (state.backupsView && state.tab === "products") return "#products/backups";
  /* لينك منتج لسه مستنّي الكتالوج: العنوان ما يضيّعوش في الوقت ده. */
  if (state.pendingProductId && state.tab === "products") return "#products/" + encodeURIComponent(String(state.pendingProductId));
  let hash = "#" + state.tab;
  if (state.tab === "products") {
    const params = new URLSearchParams();
    if (state.cat && state.cat !== "all") params.set("cat", state.cat);
    if (state.brand && state.brand !== "all") params.set("brand", state.brand);
    if (state.q) params.set("q", state.q);
    const query = params.toString();
    if (query) hash += "?" + query;
  }
  return hash;
}
function syncPanelURL(push) {
  try {
    const next = location.pathname + location.search + panelHash();
    if (push) history.pushState({ panelTab: state.tab }, "", next);
    else history.replaceState(history.state, "", next);
  } catch (_) {}
}
function applyPanelHash() {
  const raw = String(location.hash || "").replace(/^#/, "");
  /* An entry with no hash is the panel's own front door: home. */
  if (!raw) { state.tab = "home"; return true; }
  /* لينك لمنتج واحد: #products/<id> بيفتح محرّره على طول، عشان يتبعت له مباشرة. */
  const [tabRaw, query] = raw.split("?");
  const openId = tabRaw.indexOf("products/") === 0 ? decodeURIComponent(tabRaw.slice("products/".length)) : "";
  const backupsView = openId === "backups";
  const tab = openId ? "products" : tabRaw;
  const tabs = ["home", "products", "discounts", "offers", "orders", "customers", "cart", "reviews", "numbers"];
  if (!tabs.includes(tab)) return false;
  state.tab = tab;
  state.backupsView = backupsView;
  state.openProductId = backupsView ? "" : (openId || "");
  if (tab === "products") {
    const params = new URLSearchParams(query || "");
    state.cat = params.get("cat") || "all";
    state.brand = params.get("brand") || "all";
    state.q = params.get("q") || "";
  }
  return true;
}

function switchTab(tab) {
  /* A pinned tab bar is the obvious way out of the editor, so tapping a tab leaves it
     instead of doing nothing. */
  if (state.editor) {
    if (state.editor.previewUrls) state.editor.previewUrls.forEach(url => URL.revokeObjectURL(url));
    state.editor = null;
    editorHistory = false;
  }
  state.tab = tab;
  state.openProductId = "";
  state.pendingProductId = "";
  state.backupsView = false;
  render();
  syncPanelURL(true);
  window.scrollTo({ top: 0 });
  if (tab === "home") loadHomeData();
  if (tab === "orders" && !state.ordersReady) loadOrders();
  if (tab === "customers" && !state.customersReady) loadCustomers();
  /* The cart log says whether a row became an order, so the orders are read too: without
     them every row would read «مش واضح». */
  if (tab === "cart" && !state.ordersReady) loadOrders();
  if (tab === "cart" && !state.cartReady) loadCartEvents();
  if (tab === "reviews" && !state.reviewsReady) loadReviews();
  if (tab === "numbers" && (!state.numbersReady || state.numbersFromCache)) loadNumbers();
}

/* شيت حالة المتجر بيتحط في <body> مش جوّه #view، فلازم ليه مستمع على المستند كله. */
document.addEventListener("click", event => {
  const target = event.target;
  if (!target || !target.closest) return;
  if (target.id === "storeSheetWrap" || target.closest("#storeSheetClose")) { state.storeSheet = false; render(); return; }
  const closeFor = target.closest("[data-store-close]");
  if (closeFor) {
    if (state.storeBusy) return;
    const kind = closeFor.dataset.storeClose;
    let until = 0;
    if (kind === "tomorrow8") {
      const d = new Date();
      d.setDate(d.getDate() + 1);
      d.setHours(8, 0, 0, 0);
      until = d.getTime();
    } else if (kind !== "manual") {
      until = Date.now() + Number(kind) * 60000;
    }
    setStoreClosed(true, until);
    return;
  }
  if (target.closest("[data-store-open]")) { if (!state.storeBusy) setStoreClosed(false); return; }
});

$("#view").addEventListener("click", event => {
  const target = event.target;
  const asstAction = target.closest("[data-assistant-action]");
  if (asstAction) {
    const act = asstAction.dataset.assistantAction;
    if (act === "noprice") { state.gap = "noprice"; state.q = ""; state.listLimit = LIST_PAGE; switchTab("products"); }
    else if (act === "sleeping") { state.gap = "sleeping"; state.q = ""; state.listLimit = LIST_PAGE; switchTab("products"); }
    else switchTab(act);
    return;
  }
  if (target.closest("#assistantGo")) { assistantAsk(); return; }

  if (target.closest("[data-fx-open]")) { openFxSheet(); return; }
  const marketOpen = target.closest("[data-market]");
  if (marketOpen) { openMarketSheet(marketOpen.dataset.market); return; }
  if (target.closest("[data-market-close]")) { closeMarketSheet(); return; }
  const marketSearch = target.closest("[data-market-search]");
  if (marketSearch) { const box = document.getElementById("marketQ"); loadMarket(marketSearch.dataset.marketSearch, { query: String(box && box.value || "") }); return; }
  const marketRefresh = target.closest("[data-market-refresh]");
  if (marketRefresh) { loadMarket(marketRefresh.dataset.marketRefresh, { force: true }); return; }
  const priceEdit = target.closest("[data-price-edit]");
  if (priceEdit) { openPriceSheet(priceEdit.dataset.priceEdit); return; }
  const offerAssign = target.closest("[data-offer-assign]");
  if (offerAssign) { openOfferSheet(offerAssign.dataset.offerAssign, offerAssign.dataset.offerSlot || ""); return; }
  const edit = target.closest("[data-edit]");
  if (edit) {
    const product = state.products.find(item => idOf(item) === edit.dataset.edit);
    if (product) openEditor(product);
    return;
  }
  if (target.closest("#storeStrip")) { if (state.storeBusy) return; state.storeSheet = !state.storeSheet; render(); return; }
  if (target.closest("#storeRetry")) { state.storeStateReady = false; state.storeStateError = null; render(); loadStoreState(); return; }
  if (target.closest("#addProduct") || target.closest("#homeAddProduct")) { openEditor(null); return; }
  const goto = target.closest("[data-goto-tab]");
  if (goto) { switchTab(goto.dataset.gotoTab); return; }
  const stat = target.closest("[data-stat]");
  if (stat) { state.statFocus = stat.dataset.stat; switchTab("numbers"); return; }
  const clearBtn = target.closest("[data-clear-report]");
  if (clearBtn) { clearAnalyticsReport(clearBtn.dataset.clearReport, clearBtn.dataset.clearName || ""); return; }
  const restoreBtn = target.closest("[data-restore-clear]");
  if (restoreBtn) { restoreAnalyticsClear(restoreBtn.dataset.restoreClear); return; }
  const more = target.closest("#listMore");
  if (more) {
    state.listLimit = (state.listLimit || LIST_PAGE) + LIST_PAGE;
    const list = $("#plist");
    if (list) list.innerHTML = listHtml(filtered());
    return;
  }
  const gap = target.closest("[data-gap]");
  if (gap) { state.gap = gap.dataset.gap; state.listLimit = LIST_PAGE; render(); return; }
  const cat = target.closest("[data-cat]");
  if (cat) { state.cat = cat.dataset.cat; state.listLimit = LIST_PAGE; render(); syncPanelURL(false); return; }
  const brand = target.closest("[data-brand]");
  if (brand) {
    const next = brand.dataset.brand;
    state.brand = (next === "all" || state.brand === next) ? "all" : next;
    state.listLimit = LIST_PAGE;
    render();
    syncPanelURL(false);
    return;
  }
  if (target.closest("#clearQ")) { state.q = ""; render(); $("#q")?.focus(); return; }
  if (target.closest("#bulkStockSave")) { saveBulkStock(target.closest("#bulkStockSave")); return; }
  if (target.closest("#bulkUndo")) { undoBulkStock(target.closest("#bulkUndo")); return; }
  if (target.closest("#retryBtn")) { loadProducts(); return; }
  if (target.closest("#retryOrders")) { state.ordersReady = false; loadOrders(); return; }
  if (target.closest("#retryCustomers")) { state.customersReady = false; loadCustomers(); return; }
  const customerAction = target.closest("[data-customer-action]");
  if (customerAction) { customerAdminAction(customerAction.dataset.customerAction, customerAction.dataset.customerId); return; }
  /* سؤال الحذف: زرار واحد بيفتح السؤال، وزرارين بيقفلوه — نفس المسار لكل الصفوف. */
  const askOpen = target.closest("[data-ask]");
  if (askOpen) { state.askKey = String(askOpen.dataset.ask); render(); return; }
  if (target.closest("[data-ask-no]")) { state.askKey = null; render(); return; }
  const askYes = target.closest("[data-ask-yes]");
  if (askYes) {
    const key = String(askYes.dataset.askYes);
    const cut = key.indexOf(":");
    const kind = cut > 0 ? key.slice(0, cut) : key;
    const value = cut > 0 ? key.slice(cut + 1) : "";
    state.askKey = null;
    if (kind === "cart") { deleteCartEvent(value); return; }
    if (kind === "code") { deleteDiscountCode(value); return; }
    if (kind === "review") { decideReview(value, false); return; }
  }
  if (target.closest("#cartMore")) { loadCartEvents(true); return; }
  if (target.closest("#retryCart")) { loadCartEvents(false); return; }
  if (target.closest("#retryReviews")) { state.reviewsReady = false; loadReviews(); return; }
  const rangeBtn = target.closest("[data-visits-range]");
  if (rangeBtn) {
    const next = Number(rangeBtn.dataset.visitsRange) === 30 ? 30 : 7;
    if (next !== state.visitsRange) { state.visitsRange = next; render(); }
    return;
  }
  if (target.closest("#retryNumbers")) { state.numbersReady = false; loadNumbers(); return; }
  if (target.closest("#retryGeo")) { loadVisitGeo(); return; }
  const geoPeriod = target.closest("[data-geo-period]");
  if (geoPeriod) { setGeoPeriod(geoPeriod.dataset.geoPeriod); return; }
  const geoArea = target.closest("[data-geo-area]");
  if (geoArea) { toggleGeoArea(geoArea.dataset.geoArea); return; }
  const ofilter = target.closest("[data-ofilter]");
  if (ofilter) { orderFilter = ofilter.dataset.ofilter; render(); return; }
  const dropImage = target.closest("[data-drop-image]");
  if (dropImage) {
    state.editor.images = state.editor.images.filter(id => id !== dropImage.dataset.dropImage);
    render();
    return;
  }
  const dropFile = target.closest("[data-drop-file]");
  if (dropFile) {
    const index = Number(dropFile.dataset.dropFile);
    URL.revokeObjectURL(state.editor.previewUrls[index]);
    state.editor.files.splice(index, 1);
    state.editor.previewUrls.splice(index, 1);
    render();
    return;
  }
  const printOrderButton = target.closest("[data-print-order]");
  if (printOrderButton) {
    const order = state.orders.find(item => String(item.id) === printOrderButton.dataset.printOrder);
    if (order) openSheet(order);
    return;
  }
  const waButton = target.closest("[data-wa-menu]");
  if (waButton) {
    const card = waButton.closest(".ocard");
    const menu = card && card.querySelector(".wamenu");
    if (menu) {
      const willOpen = menu.hidden;
      document.querySelectorAll(".wamenu").forEach(other => { other.hidden = true; });
      menu.hidden = !willOpen;
      waButton.setAttribute("aria-expanded", String(willOpen));
    }
    return;
  }
  const waPick = target.closest("[data-wa-pick]");
  if (waPick) { document.querySelectorAll(".wamenu").forEach(other => { other.hidden = true; }); return; }
  document.querySelectorAll(".wamenu").forEach(other => { other.hidden = true; });
  const deleteOrderButton = target.closest("[data-delete-order]");
  if (deleteOrderButton) { deleteOrder(deleteOrderButton.dataset.deleteOrder); return; }
  const reviewAsk = target.closest("[data-review-ask]");
  if (reviewAsk) { askForReview(reviewAsk.dataset.reviewAsk); return; }
  if (target.closest("#hideMyVisits")) { toggleMyVisits(); return; }
  const approve = target.closest("[data-approve-review]");
  if (approve) { decideReview(approve.dataset.approveReview, true); return; }

});

$("#view").addEventListener("change", event => {
  const sort = event.target.closest("#productSort");
  if (sort) { state.sort = sort.value || "name"; state.listLimit = LIST_PAGE; render(); return; }
  const status = event.target.closest("[data-order-status]");
  if (status && status.tagName === "SELECT") { changeOrderStatus(status); return; }
  const logStatus = event.target.closest("[data-order-log-status]");
  if (logStatus && logStatus.tagName === "SELECT") changeLogOrderStatus(logStatus);
});

$("#tabbar")?.addEventListener("click", event => {
  const tab = event.target.closest("[data-tab]");
  if (tab) switchTab(tab.dataset.tab);
});

$("#refreshBtn")?.addEventListener("click", async event => {
  const button = event.currentTarget;
  button.classList.add("spin");
  await loadProducts();
  if (state.tab === "home") {
    state.ordersReady = false; state.reviewsReady = false; state.numbersReady = false; state.storeStateReady = false;
    loadHomeData();
  }
  if (state.tab === "orders") { state.ordersReady = false; await loadOrders(); pollOrders(); }
  if (state.tab === "customers") { state.customersReady = false; await loadCustomers(); }
  if (state.tab === "cart") { state.cartReady = false; state.cartNext = null; await loadCartEvents(false); }
  if (state.tab === "reviews") { state.reviewsReady = false; await loadReviews(); }
  if (state.tab === "numbers") { state.numbersReady = false; await loadNumbers(); }
  setTimeout(() => button.classList.remove("spin"), 400);
});

window.addEventListener("resize", () => { if (state.editor) syncEditorSticky(); });

$("#signOutBtn")?.addEventListener("click", () => { try { localStorage.removeItem(AUTH_HINT_KEY); } catch (_) {} if (auth) signOut(auth); });

/* ---------------- حفظ المنتجات: نسخة من الكتالوج والرجوع ليها ----------------
   طلبه: «بند حفظ المنتجات علشان لو حابب ارجعها فى اى وقت». النسخة بتتاخد من الكتالوج اللي
   المتجر بيخدمه فعلاً: السيرفر بيقرا products.json من المستودع ويحفظه، فالسعر والاسم والصورة
   اللي بترجع هي اللي كانت في المتجر بالحرف. النسخة بتتحفظ في D1 (مش في Firestore اللي حصته
   بتخلص في يوم شغل تقيل)، والموبايل مش بيطلع ولا بينزّل الكتالوج كله: بيطلب حفظ أو رجوع،
   والسيرفر بيتصرف. والرجوع بيحفظ الوضع الحالي قبله عشان يترجع بنفس الزرار. */

const BACKUP_TIMEOUT_MS = 90000;

function backupWhen(record) {
  const when = record && record.savedAt ? new Date(record.savedAt) : null;
  if (!when || isNaN(when.getTime())) return "نسخة محفوظة";
  try {
    return new Intl.DateTimeFormat("ar-EG-u-nu-latn", {
      timeZone: "Africa/Cairo", day: "numeric", month: "long", hour: "2-digit", minute: "2-digit", hour12: true
    }).format(when);
  } catch (_) {
    return when.toISOString().slice(0, 16).replace("T", " ");
  }
}

async function backupRequest(method, body) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), BACKUP_TIMEOUT_MS);
  try {
    const response = await fetch("/api/admin/catalog-backup", {
      method,
      cache: "no-store",
      signal: controller.signal,
      headers: Object.assign({ accept: "application/json", authorization: "Bearer " + await token() },
        body ? { "content-type": "application/json" } : {}),
      body: body ? JSON.stringify(body) : undefined
    });
    const payload = await response.json().catch(() => ({}));
    if (!response.ok || !payload.ok) throw new Error(payload.error || ("HTTP " + response.status));
    return payload;
  } catch (error) {
    if (error && error.name === "AbortError") throw new Error("الطلب واخد وقت كبير — جرّب تاني.");
    throw error;
  } finally {
    clearTimeout(timer);
  }
}

async function loadBackups() {
  try {
    const payload = await backupRequest("GET");
    state.backups = Array.isArray(payload.backups) ? payload.backups : [];
    state.backupsError = "";
  } catch (error) {
    state.backupsError = errorText(error);
  }
  state.backupsReady = true;
  render();
}

function ensureBackups() {
  if (state.backupsReady || state.backupsLoading) return;
  state.backupsLoading = true;
  loadBackups().finally(() => { state.backupsLoading = false; });
}

async function saveBackupNow() {
  if (state.backupsBusy) return;
  state.backupsBusy = "save";
  render();
  try {
    const payload = await backupRequest("POST", { action: "save" });
    if (Array.isArray(payload.backups)) state.backups = payload.backups;
    const count = Number(payload.backup && payload.backup.count) || 0;
    toast("اتحفظت نسخة من " + count + " منتج", "ok");
  } catch (error) {
    toast("تعذر حفظ النسخة: " + errorText(error), "err");
  } finally {
    state.backupsBusy = "";
    render();
  }
}

async function deleteBackup(record) {
  if (state.backupsBusy) return;
  if (!window.confirm("تمسح النسخة دي؟\n\n" + backupWhen(record) + " · " + (Number(record.count) || 0) + " منتج\n\nمش هينفع ترجّعها تاني.")) return;
  state.backupsBusy = record.id;
  render();
  try {
    const payload = await backupRequest("POST", { action: "delete", id: record.id });
    if (Array.isArray(payload.backups)) state.backups = payload.backups;
    else state.backups = state.backups.filter(item => item.id !== record.id);
    toast("اتمسحت النسخة", "ok");
  } catch (error) {
    toast("تعذر مسح النسخة: " + errorText(error), "err");
  } finally {
    state.backupsBusy = "";
    render();
  }
}

/* بعد الاسترجاع القائمة بتتقرا من الكتالوج اللي المتجر بيخدمه دلوقتي، مش من ملف المتصفح. */
async function reloadCatalogueNow() {
  let loaded = false;
  try {
    /* products.json, not /api/catalog: the public catalogue leaves out unpublished products,
       and the panel must still list them so one flip brings them back. */
    const response = await fetch("/products.json?t=" + Date.now(), { cache: "no-store", headers: { accept: "application/json" } });
    const payload = await response.json().catch(() => null);
    const list = Array.isArray(payload) ? payload : (payload && Array.isArray(payload.products) ? payload.products : null);
    if (list && list.length) {
      state.products = list.filter(item => item && String(item.name || "").trim());
      writeCache(state.products);
      state.error = null;
      loaded = true;
    }
  } catch (_) {}
  if (!loaded) { await loadProducts(); return; }
  state.ready = true;
  render();
}

async function restoreBackup(record) {
  if (state.backupsBusy) return;
  const summary = backupWhen(record) + " · " + (Number(record.count) || 0) + " منتج";
  if (!window.confirm("هترجّع المنتجات من النسخة دي:\n" + summary + "\n\nالوضع الحالي هيتحفظ كنسخة قبل الاسترجاع، والمنتجات اللي اتضافت بعد النسخة مش هتتمسح.\n\nنكمّل؟")) return;
  state.backupsBusy = record.id;
  render();
  try {
    const payload = await backupRequest("POST", { action: "restore", id: record.id });
    await reloadCatalogueNow();
    await loadBackups();
    toast(payload.added || payload.updated
      ? "رجعت النسخة: " + (Number(payload.added) || 0) + " منتج رجع، و" + (Number(payload.updated) || 0) + " اتحدّث"
      : "مفيش حاجة اتغيرت — الكتالوج زي ما هو في النسخة دي", "ok");
  } catch (error) {
    toast("تعذر الاسترجاع: " + errorText(error), "err");
  } finally {
    state.backupsBusy = "";
    render();
  }
}

function backupsEntry() {
  const last = state.backups && state.backups.length ? state.backups[0] : null;
  const sub = last
    ? "آخر نسخة " + backupWhen(last) + " · " + (Number(last.count) || 0) + " منتج"
    : "نسخة كاملة، ترجّعها في أي وقت";
  return '<button class="bk-entry" id="openBackups" type="button">' +
    '<span class="bk-ic" aria-hidden="true"><svg viewBox="0 0 24 24" width="20" height="20">' +
      '<path d="M12 4v9.6m0 0-3.4-3.4M12 13.6l3.4-3.4" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>' +
      '<path d="M5.2 15.4V18a2 2 0 0 0 2 2h9.6a2 2 0 0 0 2-2v-2.6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>' +
    '</svg></span>' +
    '<span class="bk-tx"><b>حفظ المنتجات</b><i>' + esc(sub) + '</i></span>' +
    '<span class="bk-go" aria-hidden="true">فتح</span>' +
  '</button>';
}

function backupRow(record) {
  const count = Number(record.count) || 0;
  const busy = state.backupsBusy === record.id;
  const locked = state.backupsBusy ? " disabled" : "";
  return '<div class="bk-row">' +
    '<div class="bk-row-tx"><b>' + esc(backupWhen(record)) + '</b>' +
      '<i>' + esc(String(count)) + ' منتج' + (record.label ? " · " + esc(String(record.label)) : "") + '</i></div>' +
    '<button class="btn small primary" type="button" data-restore="' + esc(record.id) + '"' + locked + '>' + (busy ? "برجّع…" : "رجّع") + '</button>' +
    '<button class="bk-del" type="button" data-delbackup="' + esc(record.id) + '" aria-label="مسح النسخة"' + locked + '>✕</button>' +
  '</div>';
}

function backupsScreen() {
  const busy = !!state.backupsBusy;
  let body;
  if (!state.backupsReady) body = skeleton(3);
  else if (state.backupsError) body = '<div class="err">تعذر تحميل النسخ (' + esc(state.backupsError) + ').</div>';
  else if (!state.backups.length) body = '<div class="empty"><b>مفيش نسخ محفوظة لسه</b>اضغط «حفظ نسخة دلوقتي» وهتلاقي كل نسخة هنا، ترجّعها بضغطة.</div>';
  else body = state.backups.map(backupRow).join("");
  return '<section class="wrap">' +
    '<div class="bk-head"><button class="back" type="button" id="closeBackups"><span aria-hidden="true">›</span><b>رجوع</b></button></div>' +
    '<div class="screen-head"><h1>حفظ المنتجات</h1><p>نسخة كاملة من الكتالوج، ترجّعها في أي وقت.</p></div>' +
    '<button class="btn primary wide" id="saveBackup" type="button"' + (busy ? " disabled" : "") + '>' +
      (state.backupsBusy === "save" ? "بحفظ النسخة…" : "حفظ نسخة دلوقتي") + '</button>' +
    '<div class="bk-note">الاسترجاع بيرجّع المنتجات اللي في النسخة ويحدّث اللي اتغير. المنتجات اللي اتضافت بعد النسخة مش بتتمسح، وصور أي منتج اتحذف مش بترجع. وكل استرجاع بيحفظ نسخة من الوضع الحالي قبله.</div>' +
    '<div class="bk-list">' + body + '</div>' +
  '</section>';
}

function wireBackups() {
  const open = $("#openBackups");
  if (open) open.addEventListener("click", () => {
    state.backupsView = true;
    render();
    syncPanelURL(true);
    window.scrollTo({ top: 0 });
  });
  const close = $("#closeBackups");
  if (close) close.addEventListener("click", () => {
    state.backupsView = false;
    render();
    syncPanelURL(false);
    window.scrollTo({ top: 0 });
  });
  const save = $("#saveBackup");
  if (save) save.addEventListener("click", saveBackupNow);
  $$("[data-restore]").forEach(button => button.addEventListener("click", () => {
    const record = state.backups.find(item => item.id === button.dataset.restore);
    if (record) restoreBackup(record);
  }));
  $$("[data-delbackup]").forEach(button => button.addEventListener("click", () => {
    const record = state.backups.find(item => item.id === button.dataset.delbackup);
    if (record) deleteBackup(record);
  }));
}

/* ---------------- boot ---------------- */

/* Paint the last catalogue we saw straight away: on a slow phone products.json can take
   twenty seconds, and the owner should not stare at a skeleton when a copy exists. The
   fresh file replaces it as soon as it arrives. */
const cached = readCache();
if (cached) {
  state.products = cached.products;
  state.ready = true;
}
/* آخر أرقام شافها في الرئيسية: بتتعرض فورًا، والتحميل الحقيقي بيصحّحها. */
restoreHomeSnapshot();

/* Something on screen immediately: the SDK modules are the slowest thing on this page.
   A visitor who never signed in here gets the plain answer (the panel needs the owner's
   login, and the door is one tap away) instead of skeletons that look like loading forever.
   The device that remembers a session keeps the skeletons, because it really is loading. */
if (!state.user) {
  const view = $("#view");
  let rememberedHere = false;
  try { rememberedHere = localStorage.getItem(AUTH_HINT_KEY) === "1"; } catch (_) {}
  if (view) view.innerHTML = rememberedHere
    ? '<section class="wrap">' + skeleton(6) + "</section>"
    : '<section class="wrap"><div class="login-card">' +
        '<div class="login-head"><span class="mark">الدولي</span><small>لوحة الإدارة</small></div>' +
        '<p class="login-note">الصفحة دي محتاجة تسجيل دخول بحساب المالك. نموذج الدخول بيظهر تحت، أو ادخل من باب الإدارة.</p>' +
        '<a class="btn primary wide" href="/door.html">الدخول للإدارة</a>' +
      "</div></section>";
}
/* لينك منتج في العنوان (#products/<id>): بنقراه هنا، قبل ما الـauth ولا syncPanelURL يكتبوا
   في الهاش، عشان اللينك يفتح المحرّر من أول مرة. */
const bootLink = String(location.hash || "").match(/^#products\/([^?]+)/);
if (bootLink && decodeURIComponent(bootLink[1]) !== "backups") {
  state.tab = "products";
  try { state.pendingProductId = decodeURIComponent(bootLink[1]); } catch (_) { state.pendingProductId = bootLink[1]; }
}
bootAuth();
if ("requestIdleCallback" in window) requestIdleCallback(loadStaticIndex, { timeout: 3000 }); else setTimeout(loadStaticIndex, 1500);


/* ---------------- customers ---------------- */
async function loadCustomers() {
  state.customersError = null;
  try {
    const response = await fetchWithTimeout("/api/admin/customers", {
      cache: "no-store",
      headers: { accept: "application/json", authorization: "Bearer " + await token() }
    }, 9000);
    const payload = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(payload.error || ("HTTP " + response.status));
    state.customers = Array.isArray(payload.items) ? payload.items : [];
  } catch (error) {
    state.customersError = error && error.message ? error.message : "تعذر تحميل العملاء";
  } finally {
    state.customersReady = true;
    if (state.tab === "customers" || state.tab === "home") render();
  }
}

function customersScreen() {
  const q = norm(state.customerQ);
  const list = state.customers.filter(customer => {
    if (!q) return true;
    return norm([customer.name, customer.phone, customer.email].join(" ")).includes(q);
  });
  let body;
  if (!state.customersReady) body = skeleton(4);
  else if (state.customersError) body = '<div class="err">تعذر تحميل العملاء (' + esc(state.customersError) + ').<br><button type="button" id="retryCustomers">حاول تاني</button></div>';
  else if (!list.length) body = '<div class="empty"><b>' + (state.customers.length ? "مفيش عميل مطابق للبحث" : "مفيش حسابات عملاء لسه") + '</b>' +
    (state.customers.length ? "جرّب اسم أو رقم أو بريد تاني." : "أول ما عميل يعمل حساب من صفحة الدخول هيظهر هنا.") + '</div>';
  else body = list.map(customer => {
    const disabled = customer.status !== "active";
    const waPhone = String(customer.phone || "").replace(/\D/g, "").replace(/^0/, "20");
    return '<article class="card-block" style="margin:0">' +
      '<div style="display:flex;justify-content:space-between;gap:10px;align-items:flex-start">' +
        '<div><h2 style="margin:0">' + esc(customer.name || "عميل") + '</h2>' +
        '<div style="color:var(--muted);font-size:13px;font-weight:700;line-height:1.8">' +
          '<span dir="ltr">' + esc(customer.phone || "") + '</span><br><span dir="ltr">' + esc(customer.email || "") + '</span>' +
        '</div></div>' +
        '<span class="tag" style="' + (disabled ? "color:#b00020" : "color:#087f3d") + '">' + (disabled ? "موقوف" : "نشط") + '</span>' +
      '</div>' +
      '<p class="hint" style="line-height:1.9">الحساب اتعمل: ' + esc(dateText(customer.createdAt) || "—") +
        '<br>آخر دخول: ' + esc(dateText(customer.lastLoginAt) || "—") +
        '<br>طلبات الموقع: <strong>' + Number(customer.ordersCount || 0) + '</strong>' +
        (customer.lastOrderNumber ? ' · آخر طلب ' + esc(customer.lastOrderNumber) + (customer.lastOrderAt ? ' · ' + esc(dateText(customer.lastOrderAt)) : '') : '') +
      '</p>' +
      '<div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:10px">' +
        '<a class="btn small" style="text-decoration:none" target="_blank" rel="noopener" href="https://wa.me/' + esc(waPhone) + '">واتساب</a>' +
        '<a class="btn ghost small" style="text-decoration:none" href="tel:' + esc(customer.phone || "") + '">اتصال</a>' +
        '<button class="btn ghost small" type="button" data-customer-action="reset-password" data-customer-id="' + esc(customer.id) + '">كلمة سر مؤقتة</button>' +
        '<button class="btn ' + (disabled ? '' : 'danger ') + 'small" type="button" data-customer-action="' + (disabled ? 'enable' : 'disable') + '" data-customer-id="' + esc(customer.id) + '">' + (disabled ? 'تفعيل الحساب' : 'إيقاف الحساب') + '</button>' +
        '<button class="btn danger small" type="button" data-customer-action="delete" data-customer-id="' + esc(customer.id) + '">مسح العضو</button>' +
      '</div></article>';
  }).join("");
  return '<section class="wrap">' +
    '<div class="screen-head"><h1>العملاء</h1><p>حسابات العملاء اللي اتعملت من صفحة دخول الدولي، وطلبات كل عميل.</p></div>' +
    '<input class="finput" id="customerQ" type="search" placeholder="ابحث بالاسم أو رقم الموبايل أو البريد" value="' + esc(state.customerQ) + '" style="margin-bottom:12px">' +
    '<div class="listmeta"><span><strong>' + list.length + '</strong> عميل</span><span>قاعدة بيانات العملاء</span></div>' +
    '<div class="olist">' + body + '</div></section>';
}

async function customerAdminAction(action, id) {
  const customer = state.customers.find(item => String(item.id) === String(id));
  if (!customer) return;
  let password = "";
  if (action === "disable" && !confirm("إيقاف حساب " + (customer.name || customer.phone) + "؟")) return;
  if (action === "delete" && !confirm("مسح العضو " + (customer.name || customer.phone) + " نهائيًا؟\n\nحسابه هيتمسح ومش هيقدر يدخل تاني، وطلباته القديمة هتفضل في سجل الطلبات. المسح ده ما بيترجعش.")) return;
  if (action === "reset-password") {
    password = prompt("اكتب كلمة سر مؤقتة للعميل (8 على الأقل)، وابعتها له بنفسك:", "");
    if (password == null) return;
    if (String(password).length < 8) { toast("كلمة السر المؤقتة لازم تكون 8 على الأقل", "err"); return; }
  }
  try {
    const response = await fetchWithTimeout("/api/admin/customers", {
      method: "POST",
      headers: { "content-type": "application/json", accept: "application/json", authorization: "Bearer " + await token() },
      body: JSON.stringify({ id, action, password })
    }, 9000);
    const payload = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(payload.error || ("HTTP " + response.status));
    toast(action === "reset-password" ? "اتعملت كلمة السر المؤقتة" : action === "disable" ? "تم إيقاف الحساب" : action === "delete" ? "اتمسح العضو نهائيًا" : "تم تفعيل الحساب", "ok");
    state.customersReady = false;
    await loadCustomers();
  } catch (error) {
    toast(error && error.message ? error.message : "تعذر تنفيذ الإجراء", "err");
  }
}

document.addEventListener("input", event => {
  if (!event.target || event.target.id !== "customerQ") return;
  state.customerQ = event.target.value;
  const start = event.target.selectionStart;
  render();
  const input = $("#customerQ");
  if (input) { input.focus(); try { input.setSelectionRange(start, start); } catch (_) {} }
});
