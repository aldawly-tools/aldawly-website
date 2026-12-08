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

  function money(value) {
    const n = Number(String(value == null ? "" : value).replace(/[^0-9.]/g, ""));
    return Number.isFinite(n) && n > 0 ? new Intl.NumberFormat("ar-EG").format(n) + " ج.م" : "للاستفسار عن السعر";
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
      return '<article class="product-card popular-product-card">' +
        '<a class="product-visual product-open-link" href="' + href + '">' + image + '<span class="popular-view-badge">الأكثر مشاهدة</span></a>' +
        '<div class="product-info"><span class="product-category">' + esc(brand) + '</span>' +
        '<h3 class="product-name"><a class="product-name-link" href="' + href + '">' + esc(name) + '</a></h3>' +
        '<span class="product-price">' + money(product.price) + '</span>' +
        '<small class="popular-view-count">👁 ' + new Intl.NumberFormat("ar-EG").format(total) + ' مشاهدة</small></div></article>';
    }).join("");

    if (typeof window.DAWLY_LOAD_PRODUCT_IMAGE === "function") {
      host.querySelectorAll("[data-popular-image]").forEach(function (img) {
        window.DAWLY_LOAD_PRODUCT_IMAGE(img.dataset.popularImage).then(function (url) {
          if (url && img.isConnected) img.src = url;
        }).catch(function () {});
      });
    }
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
