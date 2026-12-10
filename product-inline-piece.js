import { initializeApp, getApps } from "https://www.gstatic.com/firebasejs/13.2.0/firebase-app.js";
import { getAuth, onAuthStateChanged } from "https://www.gstatic.com/firebasejs/13.2.0/firebase-auth.js";
import { getFirestore, doc, updateDoc, serverTimestamp } from "https://www.gstatic.com/firebasejs/13.2.0/firebase-firestore.js";

/*
  Owner-only storefront editor.
  Adds a "تعديل السعر" button on every product card price, visible only after the
  signed-in account is confirmed to be a store owner. It edits the base price, the
  discount percent and the "متاح البيع بالقطعة" flag in one small sheet that works
  on a phone. Nothing is added to the DOM for a visitor who is not signed in.
*/
(function () {
  "use strict";

  const config = window.DAWLY_FIREBASE_CONFIG || {};
  if (!config.apiKey || !config.projectId) return;

  // Same two accounts the admin panel accepts (admin.html ADMIN_EMAILS).
  const OWNER_EMAILS = ["elgoharemahmoud@gmail.com", "ahmedelgohare90@gmail.com"];
  const CACHE_KEY = "aldawly_catalog_cache_v1";
  const PRICE_ON_REQUEST = "السعر عند الاستفسار";

  const app = getApps().length ? getApps()[0] : initializeApp(config);
  const auth = getAuth(app);
  const db = getFirestore(app);

  let owner = null;
  let scanQueued = false;
  let openOverlay = null;

  /* ---------- price helpers, same maths the storefront uses ---------- */

  function parsePrice(value) {
    if (typeof value === "number") return Number.isFinite(value) && value > 0 ? value : null;
    let text = String(value == null ? "" : value).trim();
    if (!text || /استفسار|حسب الطلب/i.test(text)) return null;
    text = text
      .replace(/[٠-٩]/g, function (digit) { return String("٠١٢٣٤٥٦٧٨٩".indexOf(digit)); })
      .replace(/[۰-۹]/g, function (digit) { return String("۰۱۲۳۴۵۶۷۸۹".indexOf(digit)); });
    text = text.replace(/(?:جنيه(?:\s*مصري)?|ج\.?م\.?|ج\.?|EGP|LE)/gi, "").replace(/[\s,،٬]/g, "");
    if (!/^\d+(?:\.\d+)?$/.test(text)) return null;
    const amount = Number(text);
    return Number.isFinite(amount) && amount > 0 ? amount : null;
  }

  function money(amount) {
    return "EGP " + new Intl.NumberFormat("en-US", { maximumFractionDigits: 2 }).format(amount);
  }

  function clampPercent(value) {
    const number = Number(value);
    if (!Number.isFinite(number)) return 0;
    return Math.max(0, Math.min(90, Math.round(number)));
  }

  // A discount only shows on the site while its schedule or offer timer is running.
  function activePercent(item, percent) {
    const value = clampPercent(percent);
    if (!value) return 0;
    const now = Date.now();
    if (item && item.bulkDiscountStartsAt && item.bulkDiscountEndsAt) {
      const start = Date.parse(item.bulkDiscountStartsAt);
      const end = Date.parse(item.bulkDiscountEndsAt);
      if (!Number.isFinite(start) || now < start) return 0;
      if (!Number.isFinite(end) || now >= end) return 0;
    }
    if (item && item.offerTimerEnabled === true) {
      const offerEnd = Date.parse(item.offerEndsAt || "");
      if (!Number.isFinite(offerEnd) || offerEnd <= now) return 0;
    }
    return value;
  }

  function effectivePrice(base, percent) {
    if (base === null) return null;
    if (!percent) return base;
    return Math.round(base * (1 - percent / 100) * 100) / 100;
  }

  /* ---------- product lookup ---------- */

  function productList() {
    return Array.isArray(window.DAWLY_PRODUCTS) ? window.DAWLY_PRODUCTS : [];
  }

  function findProduct(id) {
    if (id === null || id === undefined) return null;
    const wanted = String(id);
    return productList().find(function (item) {
      return String(item.id) === wanted || String(item._docId) === wanted;
    }) || null;
  }

  function cardId(card) {
    if (!card) return "";
    const add = card.querySelector("[data-add]");
    if (add && add.getAttribute("data-add")) return String(add.getAttribute("data-add"));
    const quick = card.querySelector("[data-quick-view]");
    if (quick && quick.getAttribute("data-quick-view")) return String(quick.getAttribute("data-quick-view"));
    const raw = String(card.id || "").replace(/^product-/, "");
    if (raw) {
      try { return decodeURIComponent(raw); } catch (_) { return raw; }
    }
    return "";
  }

  /* ---------- styles ---------- */

  const style = document.createElement("style");
  style.id = "dawly-owner-style";
  style.textContent = [
    // Kept from the previous version of this file so the "متاح البيع بالقطعة" note
    // looks the same on the home page as it does today.
    ".product-price-note{display:inline-flex!important;align-items:center;margin:5px 0 0 6px;padding:5px 9px;border:1px solid #f1c2c6;border-radius:8px;background:#fff2f3;color:#b20f1b!important;font-size:11px!important;font-weight:900!important;line-height:1.5;white-space:normal}",
    ".dawly-owner-edit{margin-inline-start:8px;padding:4px 9px;border:1px solid #d71920;border-radius:7px;background:#fff;color:#b9151d;font:800 11px Tahoma,Arial,sans-serif;line-height:1.7;cursor:pointer;vertical-align:middle}",
    ".dawly-owner-edit:active{background:#fdecec}",
    ".dawly-owner-overlay{position:fixed;inset:0;z-index:2147483000;display:flex;align-items:flex-end;justify-content:center;background:rgba(11,15,20,.55)}",
    ".dawly-owner-sheet{box-sizing:border-box;width:100%;max-width:540px;max-height:88vh;overflow:auto;padding:16px 16px 22px;border-radius:18px 18px 0 0;background:#fff;box-shadow:0 -8px 40px rgba(0,0,0,.25);direction:rtl;color:#101828;font-family:Tahoma,Arial,sans-serif}",
    "@media(min-width:640px){.dawly-owner-overlay{align-items:center}.dawly-owner-sheet{border-radius:18px}}",
    ".dawly-owner-head{display:flex;align-items:flex-start;justify-content:space-between;gap:10px}",
    ".dawly-owner-sheet h3{margin:0;font-size:16px;font-weight:900}",
    ".dawly-owner-close{border:0;background:#f1f3f6;color:#333;width:34px;height:34px;border-radius:10px;font-size:16px;font-weight:900;cursor:pointer;flex:none}",
    ".dawly-owner-name{margin:8px 0 14px;font-size:12.5px;font-weight:700;color:#5b6474;line-height:1.7;max-height:3.6em;overflow:hidden}",
    ".dawly-owner-field{display:block;margin:0 0 13px}",
    ".dawly-owner-field span{display:block;margin-bottom:6px;font-size:13px;font-weight:800}",
    ".dawly-owner-field small{display:block;margin-top:5px;font-size:11.5px;font-weight:700;color:#7a8494}",
    ".dawly-owner-field input{box-sizing:border-box;width:100%;min-height:52px;padding:12px 14px;border:1.5px solid #cfd6df;border-radius:12px;background:#fff;color:#101828;font:800 18px Tahoma,Arial,sans-serif;direction:ltr;text-align:right}",
    ".dawly-owner-field input:focus{outline:2px solid #f4b7bb;outline-offset:1px;border-color:#c8101e}",
    ".dawly-owner-check{display:flex;align-items:center;gap:9px;margin:0 0 14px;font-size:13px;font-weight:800}",
    ".dawly-owner-check input{width:22px;height:22px;accent-color:#c8101e}",
    ".dawly-owner-preview{margin:0 0 15px;padding:10px 12px;border:1px solid #eceef2;border-radius:12px;background:#f7f8fa;font-size:13px;font-weight:800;line-height:1.9}",
    ".dawly-owner-preview del{margin-inline-start:7px;color:#98a2b3;font-weight:700}",
    ".dawly-owner-preview em{display:inline-block;margin-inline-start:7px;padding:1px 8px;border-radius:20px;background:#fdecec;color:#b20f19;font-style:normal;font-size:11px;font-weight:900}",
    ".dawly-owner-actions{display:flex;gap:10px}",
    ".dawly-owner-actions button{flex:1;min-height:52px;border:0;border-radius:12px;font:900 15px Tahoma,Arial,sans-serif;cursor:pointer}",
    ".dawly-owner-save{background:#c8101e;color:#fff}",
    ".dawly-owner-save[disabled]{opacity:.6;cursor:default}",
    ".dawly-owner-cancel{background:#eef0f2;color:#333}",
    ".dawly-owner-status{margin:12px 0 0;min-height:20px;font-size:12.5px;font-weight:800;line-height:1.8;color:#5b6474}",
    ".dawly-owner-status.ok{color:#0a7d3c}",
    ".dawly-owner-status.err{color:#b20f19}"
  ].join("");
  document.head.appendChild(style);

  /* ---------- sheet ---------- */

  function closeSheet() {
    if (!openOverlay) return;
    openOverlay.remove();
    openOverlay = null;
    document.documentElement.style.removeProperty("overflow");
  }

  function digitsOnly(text) {
    return String(text == null ? "" : text)
      .replace(/[٠-٩]/g, function (digit) { return String("٠١٢٣٤٥٦٧٨٩".indexOf(digit)); })
      .replace(/[۰-۹]/g, function (digit) { return String("۰۱۲۳۴۵۶۷۸۹".indexOf(digit)); })
      .replace(/[\s,،٬]/g, "");
  }

  function applyLocalProduct(docId, patch) {
    const list = productList();
    const item = list.find(function (entry) {
      return String(entry._docId || entry.id) === String(docId) || String(entry.id) === String(docId);
    });
    if (item) Object.assign(item, patch, { updatedAt: new Date().toISOString() });
    try {
      const cached = JSON.parse(localStorage.getItem(CACHE_KEY) || "null");
      if (cached && Array.isArray(cached.products)) {
        cached.products = cached.products.map(function (entry) {
          return String(entry._docId || entry.id) === String(docId) || String(entry.id) === String(docId)
            ? Object.assign({}, entry, patch)
            : entry;
        });
        cached.savedAt = Date.now();
        localStorage.setItem(CACHE_KEY, JSON.stringify(cached));
      }
    } catch (_) {}
    try {
      if (list.length) window.dispatchEvent(new CustomEvent("dawly-products-updated", { detail: list }));
    } catch (_) {}
  }

  function openSheet(id, anchor) {
    if (!owner) return;
    const item = findProduct(id);
    if (!item) {
      alert("تعذر تحميل بيانات المنتج. حدّث الصفحة وجرب تاني.");
      return;
    }
    closeSheet();

    const docId = String(item._docId || item.id);
    const currentBase = parsePrice(item.price);
    const currentPercent = clampPercent(item.discountPercent);
    const currentPiece = item.saleByPiece === true;

    const overlay = document.createElement("div");
    overlay.className = "dawly-owner-overlay";
    const sheet = document.createElement("div");
    sheet.className = "dawly-owner-sheet";
    sheet.setAttribute("role", "dialog");
    sheet.setAttribute("aria-modal", "true");
    sheet.setAttribute("aria-label", "تعديل سعر المنتج");

    const head = document.createElement("div");
    head.className = "dawly-owner-head";
    const title = document.createElement("h3");
    title.textContent = "تعديل السعر";
    const closeButton = document.createElement("button");
    closeButton.type = "button";
    closeButton.className = "dawly-owner-close";
    closeButton.textContent = "✕";
    closeButton.setAttribute("aria-label", "إغلاق");
    head.append(title, closeButton);

    const nameLine = document.createElement("p");
    nameLine.className = "dawly-owner-name";
    nameLine.textContent = String(item.name || "منتج");

    const priceField = document.createElement("label");
    priceField.className = "dawly-owner-field";
    const priceLabel = document.createElement("span");
    priceLabel.textContent = "السعر الأساسي بالجنيه";
    const priceInput = document.createElement("input");
    priceInput.type = "text";
    priceInput.inputMode = "decimal";
    priceInput.autocomplete = "off";
    priceInput.placeholder = "مثال: 20000";
    priceInput.value = currentBase === null ? "" : String(currentBase);
    priceInput.setAttribute("aria-label", "السعر الأساسي بالجنيه");
    const priceHint = document.createElement("small");
    priceHint.textContent = "سيبها فاضية لو السعر عند الاستفسار. اكتب أرقام إنجليزي أو عربي.";
    priceField.append(priceLabel, priceInput, priceHint);

    const percentField = document.createElement("label");
    percentField.className = "dawly-owner-field";
    const percentLabel = document.createElement("span");
    percentLabel.textContent = "نسبة الخصم %";
    const percentInput = document.createElement("input");
    percentInput.type = "number";
    percentInput.inputMode = "numeric";
    percentInput.min = "0";
    percentInput.max = "90";
    percentInput.step = "1";
    percentInput.value = String(currentPercent);
    percentInput.setAttribute("aria-label", "نسبة الخصم");
    const percentHint = document.createElement("small");
    percentHint.textContent = "0 يعني بدون خصم. الخصم يظهر للعميل فقط أثناء جدول الخصم أو مؤقت العرض.";
    percentField.append(percentLabel, percentInput, percentHint);

    const pieceLabel = document.createElement("label");
    pieceLabel.className = "dawly-owner-check";
    const pieceInput = document.createElement("input");
    pieceInput.type = "checkbox";
    pieceInput.checked = currentPiece;
    const pieceText = document.createElement("span");
    pieceText.textContent = "متاح البيع بالقطعة";
    pieceLabel.append(pieceInput, pieceText);

    const preview = document.createElement("div");
    preview.className = "dawly-owner-preview";
    preview.setAttribute("aria-live", "polite");

    const actions = document.createElement("div");
    actions.className = "dawly-owner-actions";
    const saveButton = document.createElement("button");
    saveButton.type = "button";
    saveButton.className = "dawly-owner-save";
    saveButton.textContent = "حفظ التعديل";
    const cancelButton = document.createElement("button");
    cancelButton.type = "button";
    cancelButton.className = "dawly-owner-cancel";
    cancelButton.textContent = "إلغاء";
    actions.append(saveButton, cancelButton);

    const status = document.createElement("p");
    status.className = "dawly-owner-status";
    status.setAttribute("role", "status");

    function readPriceInput() {
      const raw = digitsOnly(priceInput.value);
      if (!raw) return { empty: true, value: null };
      if (!/^\d+(?:\.\d+)?$/.test(raw)) return { invalid: true, value: null };
      const value = Number(raw);
      if (!Number.isFinite(value) || value <= 0) return { invalid: true, value: null };
      if (value > 10000000) return { invalid: true, value: null };
      return { empty: false, value: Math.round(value * 100) / 100 };
    }

    function renderPreview() {
      const parsed = readPriceInput();
      const percent = clampPercent(percentInput.value);
      if (parsed.invalid) {
        preview.textContent = "السعر المكتوب غير صحيح.";
        return;
      }
      if (parsed.empty) {
        preview.textContent = "هيظهر للعميل: " + PRICE_ON_REQUEST;
        return;
      }
      const shownPercent = activePercent(item, percent);
      const finalPrice = effectivePrice(parsed.value, shownPercent);
      preview.textContent = "هيظهر للعميل: " + money(finalPrice);
      if (shownPercent) {
        const was = document.createElement("del");
        was.textContent = money(parsed.value);
        const badge = document.createElement("em");
        badge.textContent = "خصم " + shownPercent + "%";
        preview.append(was, badge);
      } else if (percent) {
        const note = document.createElement("small");
        note.style.cssText = "display:block;margin-top:4px;font-size:11.5px;font-weight:700;color:#7a8494";
        note.textContent = "الخصم " + percent + "% مش نشط دلوقتي (جدول الخصم انتهى أو لسه ما بدأش).";
        preview.appendChild(note);
      }
    }

    async function save() {
      const parsed = readPriceInput();
      if (parsed.invalid) {
        status.className = "dawly-owner-status err";
        status.textContent = "اكتب سعر صحيح أكبر من صفر، أو سيب الخانة فاضية.";
        priceInput.focus();
        return;
      }
      const rawPercent = String(percentInput.value || "0").trim();
      const percent = Number(rawPercent === "" ? 0 : rawPercent);
      if (!Number.isFinite(percent) || percent < 0 || percent > 90) {
        status.className = "dawly-owner-status err";
        status.textContent = "نسبة الخصم لازم تكون من 0 إلى 90.";
        percentInput.focus();
        return;
      }
      const nextPercent = clampPercent(percent);
      const nextPrice = parsed.empty ? PRICE_ON_REQUEST : String(parsed.value);
      const nextPiece = pieceInput.checked === true;

      const patch = {};
      const currentPriceText = item.price === null || item.price === undefined ? "" : String(item.price).trim();
      if (nextPrice !== currentPriceText) patch.price = nextPrice;
      if (nextPercent !== currentPercent) patch.discountPercent = nextPercent;
      if (nextPiece !== currentPiece) patch.saleByPiece = nextPiece;
      if (!Object.keys(patch).length) {
        status.className = "dawly-owner-status";
        status.textContent = "مفيش أي تغيير.";
        return;
      }

      saveButton.disabled = true;
      cancelButton.disabled = true;
      status.className = "dawly-owner-status";
      status.textContent = "جارٍ الحفظ…";
      try {
        await updateDoc(doc(db, "products", docId), Object.assign({}, patch, { updatedAt: serverTimestamp() }));
        applyLocalProduct(docId, patch);
        if (anchor && anchor.isConnected) {
          const detailValue = anchor.querySelector(".detail-price-value");
          const shownPercent = activePercent(item, nextPercent);
          if (detailValue) {
            const base = parsed.empty ? null : parsed.value;
            detailValue.textContent = base === null ? PRICE_ON_REQUEST : money(effectivePrice(base, shownPercent));
          }
        }
        status.className = "dawly-owner-status ok";
        status.textContent = "تم الحفظ. التعديل يظهر للعملاء خلال دقيقة تقريبًا.";
        saveButton.textContent = "تم الحفظ";
        window.setTimeout(closeSheet, 1400);
      } catch (error) {
        console.error("Owner price update failed", error);
        const code = error && error.code ? String(error.code) : "";
        status.className = "dawly-owner-status err";
        status.textContent = code === "permission-denied"
          ? "مفيش صلاحية للتعديل. اتأكد إنك مسجل دخول بحساب صاحب الموقع."
          : "تعذر الحفظ: " + (code || (error && error.message) || "خطأ غير معروف");
        saveButton.disabled = false;
        cancelButton.disabled = false;
      }
    }

    priceInput.addEventListener("input", renderPreview);
    percentInput.addEventListener("input", renderPreview);
    saveButton.addEventListener("click", save);
    cancelButton.addEventListener("click", closeSheet);
    closeButton.addEventListener("click", closeSheet);
    overlay.addEventListener("click", function (event) {
      if (event.target === overlay) closeSheet();
    });
    sheet.addEventListener("keydown", function (event) {
      if (event.key === "Escape") closeSheet();
    });
    sheet.append(head, nameLine, priceField, percentField, pieceLabel, preview, actions, status);
    overlay.appendChild(sheet);
    document.body.appendChild(overlay);
    document.documentElement.style.setProperty("overflow", "hidden");
    openOverlay = overlay;
    renderPreview();
    priceInput.focus();
    priceInput.select();
  }

  // The product page keeps its own button and calls this to reuse the same sheet.
  window.DawlyOwnerEdit = { open: openSheet };

  /* ---------- buttons on cards ---------- */

  function removeButtons() {
    document.querySelectorAll(".dawly-owner-edit").forEach(function (button) { button.remove(); });
    closeSheet();
  }

  function scan() {
    if (!owner) return;
    document.querySelectorAll(".product-card .product-price").forEach(function (node) {
      if (node.querySelector(".dawly-owner-edit")) return;
      const id = cardId(node.closest(".product-card"));
      if (!id) return;
      const button = document.createElement("button");
      button.type = "button";
      button.className = "dawly-owner-edit";
      button.textContent = "تعديل السعر";
      button.title = "تعديل السعر (يظهر لك فقط)";
      button.setAttribute("aria-label", "تعديل سعر هذا المنتج");
      button.addEventListener("click", function (event) {
        event.preventDefault();
        event.stopPropagation();
        openSheet(id, null);
      });
      node.appendChild(button);
    });
  }

  function queueScan() {
    if (scanQueued) return;
    scanQueued = true;
    window.requestAnimationFrame(function () {
      scanQueued = false;
      scan();
    });
  }

  // Same rule as admin.html: one of the owner emails, proven by a verified
  // email or by a Google sign-in on that account.
  function isOwner(user) {
    if (!user || !user.email) return false;
    if (OWNER_EMAILS.indexOf(String(user.email).toLowerCase()) === -1) return false;
    const google = Array.isArray(user.providerData) && user.providerData.some(function (provider) {
      return provider && provider.providerId === "google.com";
    });
    return user.emailVerified === true || google;
  }

  onAuthStateChanged(auth, function (user) {
    owner = isOwner(user) ? user : null;
    if (owner) queueScan();
    else removeButtons();
  });

  new MutationObserver(queueScan).observe(document.documentElement, { childList: true, subtree: true });
  window.addEventListener("dawly-products-updated", queueScan);
  window.addEventListener("dawly-catalog-ready", queueScan);
  queueScan();
})();
