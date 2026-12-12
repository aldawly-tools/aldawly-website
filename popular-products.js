/* prices: one shared rule, see price-format.js - whole pounds, no fractions */
var DP = window.DawlyPrice || { money: function (n, l) { return new Intl.NumberFormat(l || "en-US", { maximumFractionDigits: 0 }).format(Math.round(Number(n) || 0)); }, after: function (b, p) { var q = Math.max(0, Math.min(90, Number(p) || 0)); return q ? Math.round(Number(b) * (1 - q / 100)) : Number(b); } };
(function () {
  "use strict";
  const section = document.getElementById("popularProductsSection");
  const host = document.getElementById("popularProductsGrid");
  if (!section || !host) return;

  let catalog = Array.isArray(window.DAWLY_PRODUCTS) ? window.DAWLY_PRODUCTS : [];
  let latestRequest = 0;

  function esc(value) {
    return String(value == null ? "" : value).replace(/[&<>"']/g, function (ch) {
      return {"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[ch];
    });
  }

  function parsePrice(value) {
    let text = String(value == null ? "" : value).trim();
    if (!text) return null;
    text = text
      .replace(/[٠-٩]/g, function (d) { return String("٠١٢٣٤٥٦٧٨٩".indexOf(d)); })
      .replace(/[۰-۹]/g, function (d) { return String("۰۱۲۳۴۵۶۷۸۹".indexOf(d)); })
      .replace(/(?:جنيه(?:\s*مصري)?|ج\.?م\.?|ج\.?|EGP|LE)/gi, "")
      .replace(/[\s,،٬]/g, "");
    if (!/^\d+(?:\.\d+)?$/.test(text)) return null;
    const amount = Number(text);
    return Number.isFinite(amount) && amount > 0 ? amount : null;
  }

  function money(amount) {
    return DP.money(amount, "ar-EG") + " \u062c.\u0645";
  }
  function arabicDigits(value) {
    return new Intl.NumberFormat("ar-EG", {maximumFractionDigits: 0, useGrouping: false}).format(Number(value) || 0);
  }
  function cleanSpecMarks(text) {
    return String(text == null ? "" : text)
      .replace(/^[\s*\u2022\u00b7\-.\u2013\u2014:]+/, "")
      .replace(/[\s*\u00b7.\-\u2013\u2014]+$/, "")
      .replace(/\s{2,}/g, " ")
      .trim();
  }


  function productPricing(item) {
    const base = parsePrice(item && item.price);
    const now = Date.now();
    const bulkStart = item && item.bulkDiscountStartsAt ? Date.parse(item.bulkDiscountStartsAt) : NaN;
    const bulkEnd = item && item.bulkDiscountEndsAt ? Date.parse(item.bulkDiscountEndsAt) : NaN;
    const hasBulkSchedule = !!(item && item.bulkDiscountStartsAt && item.bulkDiscountEndsAt);
    const bulkNotStarted = hasBulkSchedule && (!Number.isFinite(bulkStart) || now < bulkStart);
    const bulkExpired = hasBulkSchedule && (!Number.isFinite(bulkEnd) || now >= bulkEnd);
    const timerEnabled = item && item.offerTimerEnabled === true;
    const offerEnd = timerEnabled ? Date.parse(item.offerEndsAt || "") : NaN;
    const offerExpired = timerEnabled && (!Number.isFinite(offerEnd) || offerEnd <= now);
    const percent = (bulkNotStarted || bulkExpired || offerExpired) ? 0 : Math.max(0, Math.min(90, Number(item && item.discountPercent) || 0));
    const current = base === null ? null : (percent ? DP.after(base, percent) : base);
    return {base: base, current: current, percent: percent};
  }


  /* ---- product card v4 helpers (image badge, spec line, WhatsApp button) ---- */
  const DY_CARD_WA = "201024787222";
  const DY_WA_ICON = '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path fill="currentColor" d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413Z"/></svg>';
  function dyCardSpecs(item) {
    const raw = String((item && (item.desc || item.specs)) || "");
    const out = [];
    raw.split(/[\n\u2022]+/).forEach(function (line) {
      if (out.length >= 2) return;
      const text = cleanSpecMarks(String(line)
        .replace(/[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{FE0F}\u{2B00}-\u{2BFF}]/gu, " ")
        .replace(/\s+/g, " ").trim());
      const cut = text.indexOf(":");
      if (cut < 2 || cut > 24) return;
      const key = cleanSpecMarks(text.slice(0, cut));
      const value = cleanSpecMarks(text.slice(cut + 1));
      if (!key || !value || value.length > 34) return;
      out.push(key + ": " + value);
    });
    if (out.length) return out.join(" \u00b7 ");
    const fallback = String((item && (item.specs || item.cat)) || "").replace(/\s+/g, " ").trim();
    return fallback.length > 46 ? fallback.slice(0, 45) + "\u2026" : fallback;
  }
  function dyCardWa(item, name, priceText) {
    const message = "\u0623\u0646\u0627 \u0639\u0627\u064a\u0632 \u0623\u0637\u0644\u0628: " + name +
      (priceText ? " \u2014 " + priceText : "") + "\n" +
      location.origin + "/product?id=" + encodeURIComponent(String(item.id));
    return '<a class="dy-card-wa" href="https://wa.me/' + DY_CARD_WA + '?text=' + encodeURIComponent(message) +
      '" target="_blank" rel="noopener" aria-label="\u0627\u0637\u0644\u0628 \u0639\u0644\u0649 \u0648\u0627\u062a\u0633\u0627\u0628">' + DY_WA_ICON + '</a>';
  }

  function priceMarkup(product) {
    const pricing = productPricing(product);
    if (pricing.current === null) return esc("السعر عند الاستفسار");
    let html = '<strong>' + esc(money(pricing.current)) + '</strong>';
    if (pricing.percent && pricing.base > pricing.current) html += '<del>' + esc(money(pricing.base)) + '</del>';
    return html;
  }

  function badgeMarkup(product) {
    const pricing = productPricing(product);
    if (!pricing.percent || pricing.base === pricing.current) return '';
    return '<span class="dy-badge">خصم ' + arabicDigits(pricing.percent) + '٪</span>';
  }


  function cartIds() {
    try {
      var key = null;
      for (var i = 0; i < localStorage.length; i++) {
        var k = localStorage.key(i);
        if (k && k.indexOf("dawly_cart_v3_") === 0) { key = k; break; }
      }
      if (!key) return [];
      var raw = JSON.parse(localStorage.getItem(key) || "[]");
      return (Array.isArray(raw) ? raw : []).map(function (line) { return String(line && line.id); });
    } catch (_) { return []; }
  }

  function syncCartButtons() {
    if (!host) return;
    var ids = cartIds();
    host.querySelectorAll(".popular-product-card [data-add]").forEach(function (btn) {
      var inCart = ids.indexOf(String(btn.dataset.add)) >= 0;
      var soldOut = btn.dataset.soldout === "1";
      btn.classList.toggle("is-in-cart", inCart);
      btn.disabled = inCart || soldOut;
      if (inCart || soldOut) btn.setAttribute("aria-disabled", "true");
      else btn.removeAttribute("aria-disabled");
      var label = btn.querySelector("span:last-child");
      if (label) label.textContent = soldOut ? "غير متاح حاليًا" : (inCart ? "مضافة بالفعل" : "أكمل طلبك");
    });
  }

  function watchCart() {
    var counter = document.getElementById("cartCount");
    if (!counter || typeof MutationObserver !== "function" || counter.dataset.popularWatch === "1") return;
    counter.dataset.popularWatch = "1";
    new MutationObserver(syncCartButtons).observe(counter, {childList: true, characterData: true, subtree: true});
  }

  function render(items) {
    const byId = new Map(catalog.filter(p => p && p.id != null && p.hiddenFromStore !== true && p.availability !== "unavailable").map(p => [String(p.id), p]));
    const ranked = (Array.isArray(items) ? items : [])
      .map(row => ({product: byId.get(String(row.productId)), total: Number(row.total) || 0}))
      .filter(row => row.product && row.total > 0)
      .sort((a, b) => b.total - a.total)
      .slice(0, 8);

    if (!ranked.length) {
      section.hidden = true;
      return;
    }

    host.innerHTML = ranked.map(({product, total}) => {
      const name = String(product.name || "منتج من الدولي")
        .replace(/^[\s\u2022\u00b7\u25aa\u25cf\u2023\u2043\-\u2013\u2014*\u061f\u060c]+/u, "")
        .replace(/\s*\.\s*/g, " ")
        .replace(/[\s\u2022\u00b7\u25aa\u25cf\-\.]+$/u, "")
        .replace(/\s{2,}/g, " ").trim() || "منتج من الدولي";
      const href = "product.html?id=" + encodeURIComponent(String(product.id));
      let image = '<span class="product-placeholder" aria-hidden="true">' + esc(product.icon || "🔧") + '</span>';
      if (product.image) {
        image = '<img src="' + esc(product.image) + '" alt="' + esc(name) + '" width="300" height="300" loading="lazy" decoding="async">';
      } else if (product.imageId) {
        image = '<img data-popular-image="' + esc(product.imageId) + '" alt="' + esc(name) + '" width="300" height="300" loading="lazy" decoding="async">';
      }
      const brand = product.brand || product.brandName || product.cat || "منتجات الدولي";
      const stockNumber = Number(product.stock);
      const soldOut = product.availability === "unavailable" ||
        (product.availability !== "available" && Number.isInteger(stockNumber) && stockNumber === 0);
      const inCart = cartIds().indexOf(String(product.id)) >= 0;
      const pricing = productPricing(product);
      const specs = dyCardSpecs(product);
      const priceText = pricing.current === null ? "" : money(pricing.current);
      return '<article class="product-card dy-card popular-product-card">' +
        '<a class="product-visual product-open-link dy-card-media" href="' + href + '">' + image + badgeMarkup(product) + '</a>' +
        '<div class="product-info dy-card-body">' +
        '<h3 class="product-name"><a class="product-name-link" href="' + href + '">' + esc(name) + '</a></h3>' +
        '<p class="dy-card-specs">' + esc(specs) + '</p>' +
        '<span class="product-price' + (pricing.current === null ? ' price-on-request' : '') + '">' + priceMarkup(product) + '</span>' +
        '<div class="card-cart-actions dy-card-actions">' +
        '<button class="button-primary home-shelf-add product-add-cart-prominent dy-card-buy' + (inCart ? ' is-in-cart' : '') + '" type="button" data-add="' + esc(String(product.id)) + '" data-soldout="' + (soldOut ? '1' : '0') + '"' + (inCart || soldOut ? ' disabled aria-disabled="true"' : '') + '><span>' + (soldOut ? 'غير متاح حاليًا' : inCart ? 'مضافة بالفعل' : 'أكمل طلبك') + '</span></button>' +
        dyCardWa(product, name, priceText) +
        '</div></div></article>';
    }).join("");

    fillPopularImages(host);
    watchCart();
    syncCartButtons();
    section.hidden = false;
  }

  // The image loader is a module that can arrive after this shelf is painted, and a
  // first-visit image request can fail on a cold cache. Keep retrying both cases so
  // the "most viewed" cards never sit there blank.
  function fillPopularImages(host) {
    if (!host) return;
    host.querySelectorAll("[data-popular-image]").forEach(function (img) {
      if (img.getAttribute("src")) return;
      const id = img.dataset.popularImage;
      if (!id) return;
      const attempts = Number(img.dataset.popularAttempts || 0);
      if (!img.dataset.popularErrorBound) {
        img.dataset.popularErrorBound = "1";
        img.addEventListener("error", function () {
          if (!img.isConnected) return;
          const tries = Number(img.dataset.popularAttempts || 0);
          if (tries >= 3) return;
          img.dataset.popularAttempts = String(tries + 1);
          img.removeAttribute("src");
          window.setTimeout(function () { fillPopularImages(host); }, 800 * (tries + 1));
        });
      }
      if (typeof window.DAWLY_LOAD_PRODUCT_IMAGE !== "function") {
        if (attempts >= 8) return;
        img.dataset.popularAttempts = String(attempts + 1);
        window.setTimeout(function () { fillPopularImages(host); }, 400 * (attempts + 1));
        return;
      }
      window.DAWLY_LOAD_PRODUCT_IMAGE(id).then(function (url) {
        if (!url || !img.isConnected) return;
        img.dataset.popularAttempts = "0";
        img.src = url + (attempts ? ((url.indexOf("?") >= 0 ? "&" : "?") + "r=" + attempts) : "");
      }).catch(function () {
        if (attempts >= 3) return;
        img.dataset.popularAttempts = String(attempts + 1);
        window.setTimeout(function () { fillPopularImages(host); }, 800 * (attempts + 1));
      });
    });
  }

  window.addEventListener("dawly-product-image-loader-ready", function () {
    fillPopularImages(document.getElementById("popularProductsGrid"));
  });

  async function load() {
    const requestId = ++latestRequest;
    try {
      const response = await fetch("/api/product-view-count?top=30", {headers:{accept:"application/json"}, cache:"no-store"});
      if (!response.ok) throw new Error("popular products unavailable");
      const data = await response.json();
      if (requestId === latestRequest) render(data.items);
    } catch (_) {
      section.hidden = true;
    }
  }

  window.addEventListener("dawly-products-updated", function (event) {
    if (Array.isArray(event.detail)) {
      catalog = event.detail;
      load();
    }
  });
  window.addEventListener("dawly-catalog-ready", function () {
    if (Array.isArray(window.DAWLY_PRODUCTS) && window.DAWLY_PRODUCTS.length) catalog = window.DAWLY_PRODUCTS;
    load();
  });

  window.addEventListener("load", function () {
    [1500, 5000].forEach(function (delay) {
      window.setTimeout(function () {
        fillPopularImages(document.getElementById("popularProductsGrid"));
      }, delay);
    });
  });

  if (catalog.length) load();
  else document.addEventListener("DOMContentLoaded", function () {
    if (Array.isArray(window.DAWLY_PRODUCTS) && window.DAWLY_PRODUCTS.length) {
      catalog = window.DAWLY_PRODUCTS;
      load();
    }
  }, {once:true});
})();
