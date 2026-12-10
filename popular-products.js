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
    return "EGP " + new Intl.NumberFormat("en-US", {maximumFractionDigits: 2}).format(amount);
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
    const current = base === null ? null : (percent ? Math.round(base * (1 - percent / 100) * 100) / 100 : base);
    return {base: base, current: current, percent: percent};
  }

  function priceMarkup(product) {
    const pricing = productPricing(product);
    if (pricing.current === null) return esc("للاستفسار عن السعر");
    if (!pricing.percent) return esc(money(pricing.current));
    return '<strong>' + esc(money(pricing.current)) + '</strong>' +
      '<del>' + esc(money(pricing.base)) + '</del>' +
      '<em class="product-discount">خصم ' + pricing.percent + '%</em>';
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
      if (label) label.textContent = soldOut ? "غير متاح حاليًا" : (inCart ? "مضافة بالفعل" : "أضف إلى السلة");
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
      const name = String(product.name || "منتج من الدولي");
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
      return '<article class="product-card popular-product-card">' +
        '<a class="product-visual product-open-link" href="' + href + '">' + image + '<span class="popular-view-badge">الأكثر مشاهدة</span></a>' +
        '<div class="product-info"><span class="product-category">' + esc(brand) + '</span>' +
        '<h3 class="product-name"><a class="product-name-link" href="' + href + '">' + esc(name) + '</a></h3>' +
        '<span class="product-price' + (productPricing(product).current === null ? ' price-on-request' : '') + '">' + priceMarkup(product) + '</span>' +
        '<small class="popular-view-count">👁 ' + new Intl.NumberFormat("ar-EG").format(total) + ' مشاهدة</small>' +
        '<div class="card-cart-actions"><button class="button-primary home-shelf-add product-add-cart-prominent' + (inCart ? ' is-in-cart' : '') + '" type="button" data-add="' + esc(String(product.id)) + '" data-soldout="' + (soldOut ? '1' : '0') + '"' + (inCart || soldOut ? ' disabled aria-disabled="true"' : '') + '><span class="add-cart-icon" aria-hidden="true">🛒</span><span>' + (soldOut ? 'غير متاح حاليًا' : inCart ? 'مضافة بالفعل' : 'أضف إلى السلة') + '</span></button></div>' +
        '</div></article>';
    }).join("");

    if (typeof window.DAWLY_LOAD_PRODUCT_IMAGE === "function") {
      host.querySelectorAll("[data-popular-image]").forEach(function (img) {
        window.DAWLY_LOAD_PRODUCT_IMAGE(img.dataset.popularImage).then(function (url) {
          if (url && img.isConnected) img.src = url;
        }).catch(function () {});
      });
    }
    watchCart();
    syncCartButtons();
    section.hidden = false;
  }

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

  if (catalog.length) load();
  else document.addEventListener("DOMContentLoaded", function () {
    if (Array.isArray(window.DAWLY_PRODUCTS) && window.DAWLY_PRODUCTS.length) {
      catalog = window.DAWLY_PRODUCTS;
      load();
    }
  }, {once:true});
})();
