/* الدولي — v2 · نواة المتجر
   بيانات من /products.json نفسه، سلة ومفضلة بمفاتيح الموقع الحي، من غير أسعار. */
(function () {
  "use strict";

  var WA_NUMBER = "201024787222";
  var V2_ROOT = "/v2/";

  var S = {
    all: [],
    live: [],
    byId: {},
    brands: [],
    groups: [],
    cats: [],
    cart: {},
    favs: {},
    loaded: false
  };

  /* ---------------- تخزين ---------------- */

  function readJSON(key, fallback) {
    try {
      var raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch (e) { return fallback; }
  }
  function writeJSON(key, value) {
    try { localStorage.setItem(key, JSON.stringify(value)); } catch (e) {}
  }

  /* السلة بتتقرا من نفس المفاتيح اللي الموقع الحي بيكتب فيها، وبتتكتب في نفس الشكل،
     عشان سلة الزبون تفضل موجودة لو الموقع اتبدّل. */
  function readCart() {
    var out = {};
    function add(id, qty) {
      var q = Math.floor(Number(qty) || 0);
      var n = Number(id);
      if (!isFinite(n) || n <= 0 || q <= 0) return;
      out[n] = Math.min(99, (out[n] || 0) + q);
    }
    try {
      var dev = localStorage.getItem("dawly_cart_device_v1");
      var raw = localStorage.getItem(dev ? "dawly_cart_v3_" + dev : "dawly_cart_v3_default");
      var arr = raw ? JSON.parse(raw) : null;
      if (Array.isArray(arr)) {
        arr.forEach(function (line) { if (line) add(line.id, line.qty); });
        if (Object.keys(out).length) return out;
      }
    } catch (e) {}
    var obj = readJSON("dawly-modern-cart", readJSON("modern-preview-cart", {}));
    if (obj && typeof obj === "object" && !Array.isArray(obj)) {
      Object.keys(obj).forEach(function (id) { add(id, obj[id]); });
    }
    return out;
  }

  function saveCart() {
    writeJSON("dawly-modern-cart", S.cart);
    var dev = null;
    try {
      dev = localStorage.getItem("dawly_cart_device_v1");
      if (!dev) {
        dev = (window.crypto && crypto.randomUUID) ? crypto.randomUUID()
          : "d" + Date.now().toString(36) + Math.random().toString(36).slice(2);
        localStorage.setItem("dawly_cart_device_v1", dev);
      }
      localStorage.setItem("dawly_cart_v3_" + dev, JSON.stringify(
        Object.keys(S.cart).map(function (id) { return { id: Number(id), qty: S.cart[id] }; })
      ));
      localStorage.setItem("dawly_cart_last_updated_v1", String(Date.now()));
    } catch (e) {}
    paintBadges();
  }

  function readFavs() {
    var ids = [];
    ["dawly-modern-favs", "modern-preview-favs", "dawly_saved_products_v1"].forEach(function (key) {
      var list = readJSON(key, []);
      if (!Array.isArray(list)) return;
      list.forEach(function (item) {
        var value = (item && typeof item === "object") ? item.id : item;
        var n = Number(value);
        if (isFinite(n) && n > 0) ids.push(n);
      });
    });
    var out = {};
    ids.forEach(function (id) { out[id] = 1; });
    return out;
  }

  function saveFavs() {
    var ids = Object.keys(S.favs).map(Number).filter(Boolean);
    writeJSON("dawly-modern-favs", ids);
    var rich = {};
    var saved = readJSON("dawly_saved_products_v1", []);
    if (Array.isArray(saved)) {
      saved.forEach(function (item) {
        if (item && typeof item === "object" && item.id != null) rich[String(Number(item.id))] = item;
      });
    }
    writeJSON("dawly_saved_products_v1", ids.map(function (id) {
      return rich[String(id)] || { id: String(id) };
    }));
    paintBadges();
  }

  /* ---------------- أدوات نص ---------------- */

  function esc(value) {
    return String(value == null ? "" : value).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }

  function norm(value) {
    return String(value || "").toLowerCase()
      .replace(/[٠-٩]/g, function (c) { return String("٠١٢٣٤٥٦٧٨٩".indexOf(c)); })
      .replace(/[۰-۹]/g, function (c) { return String("۰۱۲۳۴۵۶۷۸۹".indexOf(c)); })
      .replace(/[إأآ]/g, "ا").replace(/ة/g, "ه").replace(/ى/g, "ي")
      .replace(/ؤ/g, "و").replace(/ئ/g, "ي")
      .replace(/[ü]/g, "u").replace(/[ä]/g, "a").replace(/[ö]/g, "o").replace(/ß/g, "ss")
      .replace(/[\u064B-\u0652\u0640]/g, "")
      .replace(/\s+/g, " ")
      .trim();
  }

  /* ---------------- صور ---------------- */

  var PLACEHOLDER = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200"><rect width="200" height="200" fill="#0d1117"/>' +
    '<g fill="none" stroke="#2b3644" stroke-width="7" stroke-linecap="round"><path d="M62 58h76M62 100h76M62 142h46"/></g></svg>'
  );

  function imageIds(product) {
    var list = Array.isArray(product.imageIds) ? product.imageIds.filter(Boolean) : [];
    if (!list.length && product.imageId) list = [product.imageId];
    return list;
  }

  function imageUrl(product, index) {
    var ids = imageIds(product);
    if (!ids.length) return PLACEHOLDER;
    var id = ids[index || 0] || ids[0];
    return "/assets/products/" + encodeURIComponent(id) + ".webp";
  }

  /* شعارات الماركات ملفات حقيقية في /assets/products — نفس اللي الموقع الحي بيستخدمه.
     بنتحقق من الاسم الأول (من جدول الموقع)، وبعدها من اسم الماركة نفسه. */
  var BRAND_LOGO_IDS = {
    wurth: "brand_logo_wurth", knipex: "brand_logo_knipex", hazet: "brand_logo_hazet",
    bahco: "brand_logo_bahco", gesipa: "brand_logo_gesipa", bosch: "brand_logo_bosch",
    usag: "brand_logo_usag", riss: "brand_logo_riss", ozito: "brand_logo_ozito",
    elora: "brand_logo_elora", wera: "brand_logo_wera", beta: "brand_logo_beta",
    koken: "brand_logo_koken", luxtools: "brand_logo_luxtools", modeco: "brand_logo_modeco",
    nes: "brand_logo_nes", normex: "brand_logo_normex", swag: "brand_logo_swag",
    tetools: "brand_logo_te_tools"
  };
  var LOGO_FILES = {
    brand_logo_bahco: 1, brand_logo_beta: 1, brand_logo_bosch: 1, brand_logo_elora: 1,
    brand_logo_gesipa: 1, brand_logo_hazet: 1, brand_logo_knipex: 1, brand_logo_koken: 1,
    brand_logo_luxtools: 1, brand_logo_modeco: 1, brand_logo_nes: 1, brand_logo_normex: 1,
    brand_logo_ozito: 1, brand_logo_riss: 1, brand_logo_swag: 1, brand_logo_te_tools: 1,
    brand_logo_usag: 1, brand_logo_wera: 1, brand_logo_wurth: 1
  };

  function brandLogoId(brandName, productLogoId) {
    if (productLogoId && LOGO_FILES[productLogoId]) return productLogoId;
    var key = norm(brandName).replace(/[^a-z0-9]/g, "");
    return BRAND_LOGO_IDS[key] || "";
  }

  function brandLogoUrl(brandName, productLogoId) {
    var id = brandLogoId(brandName, productLogoId);
    return id ? "/assets/products/" + id + ".webp" : "";
  }

  function brandLogo(product) {
    return product ? brandLogoUrl(product.brand || "", product.brandLogoImageId) : "";
  }

  /* ---------------- روابط ---------------- */

  function productUrl(product) {
    return V2_ROOT + "product.html?id=" + product.id;
  }

  function askText(product) {
    var text = "عايز أعرف سعر: " + String(product.name || "").trim();
    if (product.brand) text += " — " + product.brand;
    if (product.partNumber) text += " (رقم القطعة: " + product.partNumber + ")";
    text += "\n" + location.origin + productUrl(product);
    return text;
  }

  function waLink(text) {
    return "https://wa.me/" + WA_NUMBER + "?text=" + encodeURIComponent(text);
  }

  /* ---------------- التوست ---------------- */

  var toastTimer = null;
  function toast(message) {
    var box = document.getElementById("toast");
    if (!box) {
      box = document.createElement("div");
      box.id = "toast";
      box.className = "toast";
      document.body.appendChild(box);
    }
    box.innerHTML = "<div>" + esc(message) + "</div>";
    box.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { box.classList.remove("show"); }, 2200);
  }

  /* ---------------- الهيدر والشريط السفلي ---------------- */

  var NAV = [
    { key: "index", href: V2_ROOT, label: "الرئيسية", icon: '<path d="M3 10.5 12 3l9 7.5"/><path d="M5 10v10h14V10"/>' },
    { key: "products", href: V2_ROOT + "products.html", label: "المنتجات", icon: '<path d="M4 7h16M4 12h16M4 17h16"/>' },
    { key: "brands", href: V2_ROOT + "brands.html", label: "الماركات", icon: '<path d="M12 3l2.6 5.6 6 .8-4.4 4.2 1.1 6-5.3-2.9-5.3 2.9 1.1-6L3.4 9.4l6-.8z"/>' },
    { key: "favorites", href: V2_ROOT + "favorites.html", label: "المفضلة", icon: '<path d="M12 20s-7-4.4-7-9a4 4 0 0 1 7-2.6A4 4 0 0 1 19 11c0 4.6-7 9-7 9z"/>', badge: "fav" },
    { key: "cart", href: V2_ROOT + "cart.html", label: "السلة", icon: '<path d="M3 4h2l2.4 11h10.2L20 7H6"/><circle cx="9" cy="19" r="1.4"/><circle cx="17" cy="19" r="1.4"/>', badge: "cart" }
  ];

  function shell() {
    var page = document.body.getAttribute("data-page") || "";
    var head = document.getElementById("siteHead");
    if (head) {
      head.innerHTML =
        '<div class="wrap bar">' +
          '<a class="logo" href="' + V2_ROOT + '">ال<b>دولي</b><small>عدد أصلية ومستوردة</small></a>' +
          '<nav class="headLinks">' + NAV.map(function (item) {
            return '<a href="' + item.href + '"' + (item.key === page ? ' class="on"' : "") + '>' + item.label + "</a>";
          }).join("") + "</nav>" +
          '<div class="headTools">' +
            '<a class="iconBtn" href="' + V2_ROOT + 'products.html" aria-label="ابحث في المنتجات">' +
              '<svg viewBox="0 0 24 24"><circle cx="11" cy="11" r="6.5"/><path d="M16 16l4.5 4.5"/></svg></a>' +
            '<a class="iconBtn" href="' + V2_ROOT + 'cart.html" aria-label="السلة">' +
              '<svg viewBox="0 0 24 24"><path d="M3 4h2l2.4 11h10.2L20 7H6"/><circle cx="9" cy="19" r="1.4"/><circle cx="17" cy="19" r="1.4"/></svg>' +
              '<span class="dot" id="cartCount" hidden>0</span></a>' +
          "</div>" +
        "</div>";
    }
    var dock = document.getElementById("dock");
    if (dock) {
      dock.innerHTML = NAV.map(function (item) {
        var badge = item.badge
          ? '<span class="dot" id="' + (item.badge === "cart" ? "cartCountDock" : "favCountDock") + '" hidden>0</span>'
          : "";
        return '<a href="' + item.href + '"' + (item.key === page ? ' class="on"' : "") + '>' +
          '<svg viewBox="0 0 24 24">' + item.icon + "</svg>" + item.label + badge + "</a>";
      }).join("");
    }
    paintBadges();
  }

  function paintBadges() {
    var cartCount = Object.keys(S.cart).reduce(function (sum, id) {
      return sum + (S.byId[id] ? S.cart[id] : 0);
    }, 0);
    var favCount = Object.keys(S.favs).filter(function (id) { return S.byId[id]; }).length;
    [["cartCount", cartCount], ["cartCountDock", cartCount]].forEach(function (pair) {
      var el = document.getElementById(pair[0]);
      if (!el) return;
      el.hidden = !pair[1];
      el.textContent = pair[1];
    });
    [["favCountDock", favCount]].forEach(function (pair) {
      var el = document.getElementById(pair[0]);
      if (!el) return;
      el.hidden = !pair[1];
      el.textContent = pair[1];
    });
  }

  /* ---------------- كروت ---------------- */

  function availability(product) {
    if (product.availability === "unavailable") return { text: "غير متوفر حاليًا", cls: "off" };
    if (product.availability === "available" || Number(product.stock) > 0) return { text: "متوفر", cls: "" };
    return { text: "اسأل عن التوفر", cls: "" };
  }

  function card(product) {
    var inCart = !!S.cart[product.id];
    var isFav = !!S.favs[product.id];
    var avail = availability(product);
    return '<article class="card" data-id="' + product.id + '">' +
      '<div class="shot">' +
        '<a href="' + productUrl(product) + '" aria-label="' + esc(product.name) + '">' +
          '<img src="' + imageUrl(product) + '" alt="' + esc(product.name) + '" loading="lazy" decoding="async" data-fallback>' +
        "</a>" +
        '<button class="heart' + (isFav ? " on" : "") + '" type="button" data-fav="' + product.id + '" aria-label="حفظ في المفضلة" aria-pressed="' + (isFav ? "true" : "false") + '">' +
          '<svg viewBox="0 0 24 24"><path d="M12 20s-7-4.4-7-9a4 4 0 0 1 7-2.6A4 4 0 0 1 19 11c0 4.6-7 9-7 9z"/></svg></button>' +
        (avail.cls ? '<span class="tag off">' + avail.text + "</span>" : (product.condition ? '<span class="tag">' + esc(product.condition) + "</span>" : "")) +
      "</div>" +
      '<div class="cbody">' +
        (product.brand ? '<span class="brandChip">' + esc(product.brand) + "</span>" : "") +
        "<h3><a href=\"" + productUrl(product) + "\">" + esc(product.name) + "</a></h3>" +
        '<p class="catLine">' + esc(product.cat || "") + "</p>" +
        '<p class="price">السعر عند الاستفسار</p>' +
        '<div class="crow">' +
          '<button class="ask" type="button" data-ask="' + product.id + '">' +
            '<svg viewBox="0 0 24 24"><path d="M21 11.5a8.5 8.5 0 0 1-12.3 7.6L3 21l1.9-5.7A8.5 8.5 0 1 1 21 11.5z"/></svg>اسأل عن السعر</button>' +
          '<button class="add' + (inCart ? " on" : "") + '" type="button" data-add="' + product.id + '" aria-label="أضف للسلة">' +
            '<svg viewBox="0 0 24 24"><path d="M12 5v14M5 12h14"/></svg></button>' +
        "</div>" +
      "</div>" +
    "</article>";
  }

  function renderGrid(container, list) {
    if (!container) return;
    if (!list.length) {
      container.innerHTML = '<div class="empty"><b>مفيش نتائج</b>جرّب كلمة تانية أو قسم مختلف</div>';
      return;
    }
    container.innerHTML = list.map(card).join("");
    fixBrokenImages(container);
  }

  function fixBrokenImages(root) {
    (root || document).querySelectorAll("img[data-fallback]").forEach(function (img) {
      img.addEventListener("error", function () {
        if (img.getAttribute("src") === PLACEHOLDER) return;
        img.setAttribute("src", PLACEHOLDER);
      }, { once: true });
    });
  }

  /* ---------------- أفعال الكارت ---------------- */

  function addToCart(id) {
    var product = S.byId[id];
    if (!product) return;
    var stock = Number(product.stock) || 0;
    var current = S.cart[id] || 0;
    if (stock > 0 && current >= stock) {
      toast("الكمية المتاحة " + stock + " بس");
      return;
    }
    S.cart[id] = Math.min(stock > 0 ? stock : 99, current + 1);
    saveCart();
    refreshCardState(id);
    toast("اتضاف للسلة ✓");
  }

  function removeFromCart(id) {
    delete S.cart[id];
    saveCart();
    refreshCardState(id);
  }

  function setQty(id, qty) {
    var product = S.byId[id];
    var stock = product ? (Number(product.stock) || 0) : 0;
    var next = Math.max(0, Math.min(stock > 0 ? stock : 99, Math.floor(qty)));
    if (next <= 0) { removeFromCart(id); return; }
    S.cart[id] = next;
    saveCart();
    refreshCardState(id);
  }

  function toggleFav(id) {
    if (S.favs[id]) delete S.favs[id]; else S.favs[id] = 1;
    saveFavs();
    refreshCardState(id);
    toast(S.favs[id] ? "اتحفظ في المفضلة ♥" : "اتشال من المفضلة");
  }

  function refreshCardState(id) {
    document.querySelectorAll('[data-fav="' + id + '"]').forEach(function (btn) {
      var on = !!S.favs[id];
      btn.classList.toggle("on", on);
      btn.setAttribute("aria-pressed", on ? "true" : "false");
    });
    document.querySelectorAll('[data-add="' + id + '"]').forEach(function (btn) {
      btn.classList.toggle("on", !!S.cart[id]);
    });
    paintBadges();
  }

  /* كل الضغطات على الكروت بتمر من هنا */
  document.addEventListener("click", function (event) {
    var target = event.target.closest ? event.target.closest("[data-fav],[data-add],[data-ask],[data-qty],[data-del]") : null;
    if (!target) return;
    if (target.hasAttribute("data-fav")) {
      event.preventDefault();
      toggleFav(Number(target.getAttribute("data-fav")));
    } else if (target.hasAttribute("data-add")) {
      event.preventDefault();
      addToCart(Number(target.getAttribute("data-add")));
    } else if (target.hasAttribute("data-ask")) {
      var product = S.byId[Number(target.getAttribute("data-ask"))];
      if (product) window.open(waLink(askText(product)), "_blank", "noopener");
    } else if (target.hasAttribute("data-qty")) {
      event.preventDefault();
      var id = Number(target.getAttribute("data-qty"));
      setQty(id, (S.cart[id] || 0) + Number(target.getAttribute("data-step") || 0));
      if (document.body.getAttribute("data-page") === "cart") document.dispatchEvent(new CustomEvent("v2:cart"));
    } else if (target.hasAttribute("data-del")) {
      event.preventDefault();
      removeFromCart(Number(target.getAttribute("data-del")));
      if (document.body.getAttribute("data-page") === "cart") document.dispatchEvent(new CustomEvent("v2:cart"));
    }
  });

  /* ---------------- تحميل البيانات ---------------- */

  function buildIndex() {
    S.live = S.all.filter(function (product) { return !product.hiddenFromStore; });
    S.byId = {};
    S.live.forEach(function (product) { S.byId[product.id] = product; });

    var brands = {};
    var groups = {};
    var cats = {};
    S.live.forEach(function (product) {
      var brand = String(product.brand || "").trim();
      if (brand) {
        if (!brands[brand]) brands[brand] = { name: brand, count: 0, logo: "" };
        brands[brand].count++;
        if (!brands[brand].logo) brands[brand].logo = brandLogoUrl(brand, product.brandLogoImageId);
      }
      var group = String(product.catGroup || "").trim();
      if (group) groups[group] = (groups[group] || 0) + 1;
      var cat = String(product.cat || "").trim();
      if (cat) cats[cat] = (cats[cat] || 0) + 1;
    });

    S.brands = Object.keys(brands).map(function (name) { return brands[name]; })
      .sort(function (a, b) { return b.count - a.count; });
    S.groups = Object.keys(groups).map(function (name) { return { name: name, count: groups[name] }; })
      .sort(function (a, b) { return b.count - a.count; });
    S.cats = Object.keys(cats).map(function (name) { return { name: name, count: cats[name] }; })
      .sort(function (a, b) { return b.count - a.count; });
  }

  var GROUP_IMAGES = {
    "العدد اليدوية": "/assets/cats/cat-hand.webp",
    "مستلزمات العدد والورش": "/assets/cats/cat-supplies.webp",
    "أدوات القياس": "/assets/cats/cat-measure.webp",
    "العدد الهوائية": "/assets/cats/cat-air.webp",
    "السلامة المهنية": "/assets/cats/cat-safety.webp",
    "العدد الكهربائية": "/assets/cats/cat-electric.webp"
  };

  function ready(callback) {
    if (S.loaded) { callback(S); return; }
    S.waiting = S.waiting || [];
    S.waiting.push(callback);
  }

  function load() {
    return fetch("/products.json", { credentials: "same-origin" })
      .then(function (response) {
        if (!response.ok) throw new Error("catalog " + response.status);
        return response.json();
      })
      .then(function (list) {
        S.all = Array.isArray(list) ? list : [];
        buildIndex();
        S.loaded = true;
        paintBadges();
        (S.waiting || []).forEach(function (fn) { fn(S); });
        S.waiting = [];
        return S;
      })
      .catch(function (error) {
        var grid = document.getElementById("grid") || document.querySelector(".grid");
        if (grid) grid.innerHTML = '<div class="empty"><b>الكتالوج مش راضي يحمّل</b>راجع الاتصال وحدّث الصفحة</div>';
        throw error;
      });
  }

  /* عدّاد الأرقام اللي بيعد */
  function countUp() {
    var nodes = document.querySelectorAll("[data-count]");
    if (!nodes.length) return;
    var reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    nodes.forEach(function (node) {
      var target = Number(node.getAttribute("data-count")) || 0;
      if (reduce) { node.textContent = target; return; }
      var start = null;
      function step(time) {
        if (start === null) start = time;
        var progress = Math.min(1, (time - start) / 900);
        node.textContent = Math.round(target * (1 - Math.pow(1 - progress, 3)));
        if (progress < 1) requestAnimationFrame(step);
      }
      requestAnimationFrame(step);
    });
  }

  window.V2 = {
    S: S,
    ready: ready,
    load: load,
    esc: esc,
    norm: norm,
    card: card,
    renderGrid: renderGrid,
    imageUrl: imageUrl,
    productUrl: productUrl,
    brandLogo: brandLogo,
    brandLogoUrl: brandLogoUrl,
    waLink: waLink,
    askText: askText,
    toast: toast,
    countUp: countUp,
    addToCart: addToCart,
    refreshBadges: paintBadges,
    toggleFav: toggleFav,
    setQty: setQty,
    removeFromCart: removeFromCart,
    groupImage: function (name) { return GROUP_IMAGES[name] || ""; },
    fixBrokenImages: fixBrokenImages
  };

  document.addEventListener("DOMContentLoaded", function () {
    S.cart = readCart();
    S.favs = readFavs();
    shell();
    load();
  });
})();
