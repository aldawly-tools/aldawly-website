/* معاينات تصاميم كروت المنتجات — سكربت مشترك للصفحات الثلاثة.
   بيقرأ المنتجات الحقيقية من /api/catalog ويرسمها بالتصميم اللي في data-design. */
(function () {
  "use strict";
  var WA = "201024787222";
  var FAV = "dawly_saved_products_v1";   /* نفس مفتاح المفضلة بتاع المتجر */
  var LIMIT = 18;
  var PRICE_TEXT = "السعر عند الاستفسار";

  var design = String(document.body.getAttribute("data-design") || "1");
  var grid = document.getElementById("grid");
  var items = {};
  var order = [];

  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  function heartSVG() {
    return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1.1-1.1a5.5 5.5 0 0 0-7.8 7.8l1.1 1.1L12 21.2l7.8-7.7 1.1-1.1a5.5 5.5 0 0 0-.1-7.8z"/></svg>';
  }
  function waSVG() {
    return '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M17.5 14.4c-.3-.2-1.8-.9-2.1-1-.3-.1-.5-.2-.7.1-.2.3-.8 1-.9 1.2-.2.2-.3.2-.6.1-.3-.2-1.3-.5-2.4-1.5-.9-.8-1.4-1.7-1.6-2-.2-.3 0-.5.1-.6l.5-.6c.1-.2.2-.3.3-.5.1-.2 0-.4 0-.5 0-.2-.7-1.6-.9-2.2-.2-.5-.4-.5-.6-.5h-.5c-.2 0-.5.1-.7.3-.2.3-.9.9-.9 2.2s.9 2.5 1 2.7c.2.2 1.8 2.8 4.4 3.9.6.3 1.1.4 1.5.5.6.2 1.2.2 1.6.1.5-.1 1.5-.6 1.7-1.2.2-.6.2-1.1.2-1.2-.1-.1-.3-.2-.6-.3z"/><path d="M12 2a10 10 0 0 0-8.5 15.2L2 22l4.9-1.4A10 10 0 1 0 12 2zm0 18.2c-1.5 0-3-.4-4.3-1.2l-.3-.2-3 .9.9-2.9-.2-.3A8.2 8.2 0 1 1 12 20.2z"/></svg>';
  }
  function arrowSVG() {
    return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14 5l-7 7 7 7"/></svg>';
  }

  function waLink(p) {
    var text = "السلام عليكم، عايز أستفسر عن: " + p.name +
      "\n" + location.origin + p.url +
      "\nالسعر كام والمتوفر منه كام؟ والشحن لكل محافظات مصر؟";
    return "https://wa.me/" + WA + "?text=" + encodeURIComponent(text);
  }

  /* ---------- المفضلة (نفس تخزين المتجر) ---------- */
  function favRead() {
    try {
      var v = JSON.parse(localStorage.getItem(FAV) || "[]");
      return Array.isArray(v) ? v : [];
    } catch (e) { return []; }
  }
  function favHas(id) {
    var s = String(id);
    return favRead().some(function (x) { return String(x && x.id) === s; });
  }
  function favToggle(p) {
    var s = String(p.id), had = favHas(s);
    var list = favRead().filter(function (x) { return String(x && x.id) !== s; });
    if (!had) {
      list.unshift({
        id: s, name: p.name, description: p.spec || "",
        price: PRICE_TEXT, image: p.img, url: p.url
      });
    }
    try { localStorage.setItem(FAV, JSON.stringify(list)); } catch (e) {}
    paintFav();
  }
  function paintFav() {
    var buttons = document.querySelectorAll("[data-fav]");
    for (var i = 0; i < buttons.length; i++) {
      var on = favHas(buttons[i].getAttribute("data-fav"));
      buttons[i].classList.toggle("is-saved", on);
      buttons[i].setAttribute("aria-pressed", on ? "true" : "false");
      buttons[i].setAttribute("aria-label", on ? "إزالة من المفضلة" : "حفظ المنتج في المفضلة");
      buttons[i].title = on ? "إزالة من المفضلة" : "احفظ المنتج للرجوع إليه";
    }
  }

  /* ---------- تجهيز المنتجات ---------- */
  function imageIdOf(p) {
    if (p && p.imageId) return String(p.imageId);
    if (p && Array.isArray(p.imageIds)) {
      for (var i = 0; i < p.imageIds.length; i++) {
        if (p.imageIds[i] && String(p.imageIds[i]).trim()) return String(p.imageIds[i]);
      }
    }
    return "";
  }
  function specOf(p) {
    if (Array.isArray(p.descRows) && p.descRows.length) {
      var row = p.descRows[0];
      if (row && row.value) return (row.label ? row.label + ": " : "") + String(row.value).trim();
    }
    var lines = String(p.desc || "").split(/\n+/);
    for (var i = 0; i < lines.length; i++) {
      if (lines[i].indexOf("•") !== -1) return lines[i].replace(/^[•\s]+/, "").trim();
    }
    return String(p.specs || "").replace(/\s+/g, " ").trim();
  }
  function model(p) {
    var id = String(p.id);
    var imgId = imageIdOf(p);
    var direct = String(p.image || "").trim();
    return {
      id: id,
      name: String(p.name || "منتج من الدولي").trim(),
      brand: String(p.brand || "").trim(),
      cat: String(p.cat || p.catGroup || "").trim(),
      cond: String(p.condition || "").trim(),
      img: imgId ? "/assets/products/thumbs/" + encodeURIComponent(imgId) + ".webp" : direct,
      imgId: imgId,
      spec: specOf(p),
      url: "/product?id=" + encodeURIComponent(id)
    };
  }
  function pick(list) {
    var vis = list.filter(function (p) { return p && p.id != null && !p.hiddenFromStore; });
    var groups = {}, keys = [];
    vis.slice().sort(function (a, b) { return Number(b.id) - Number(a.id); })
      .forEach(function (p) {
        var g = String(p.catGroup || "أخرى");
        if (!groups[g]) { groups[g] = []; keys.push(g); }
        groups[g].push(p);
      });
    var out = [], round = 0;
    while (out.length < LIMIT && round < 200) {
      var added = false;
      for (var k = 0; k < keys.length && out.length < LIMIT; k++) {
        var arr = groups[keys[k]];
        if (arr[round]) { out.push(arr[round]); added = true; }
      }
      if (!added) break;
      round++;
    }
    /* منتج واحد من غير صورة، عشان يبان شكل البديل */
    var noImg = null;
    for (var i = 0; i < vis.length; i++) { if (!imageIdOf(vis[i]) && !vis[i].image) noImg = vis[i]; }
    if (noImg && out.length > 10 && !out.some(function (p) { return p.id === noImg.id; })) {
      out.splice(9, 0, noImg);
    }
    return out.slice(0, LIMIT);
  }

  /* ---------- رسم الكروت ---------- */
  function imgTag(p, cls, alt) {
    var src = p.img ? esc(p.img) : "";
    if (!src) return '<span class="noimg ' + cls + '"></span>';
    return '<img class="' + cls + '" src="' + src + '" alt="' + esc(alt) + '" loading="lazy" decoding="async" data-imgid="' + esc(p.imgId) + '" onerror="window.__cardImgFallback(this)">';
  }
  function brandOrCat(p) { return p.brand || p.cat; }

  function card1(p) {
    return '<article class="c1">' +
      '<div class="c1-media">' +
        '<a href="' + esc(p.url) + '" aria-label="عرض تفاصيل ' + esc(p.name) + '">' + imgTag(p, "c1-img", p.name) + '</a>' +
        (brandOrCat(p) ? '<span class="c1-brand">' + esc(brandOrCat(p)) + '</span>' : '') +
        '<button type="button" class="fav c1-fav" data-fav="' + esc(p.id) + '">' + heartSVG() + '</button>' +
        (p.cond ? '<span class="cond c1-cond">' + esc(p.cond) + '</span>' : '') +
      '</div>' +
      '<div class="c1-body">' +
        '<h3 class="c1-name"><a href="' + esc(p.url) + '">' + esc(p.name) + '</a></h3>' +
        '<div class="c1-cat">' + esc(p.cat) + '</div>' +
        '<div class="c1-price">' + PRICE_TEXT + '</div>' +
        '<a class="c1-ask" href="' + esc(waLink(p)) + '" target="_blank" rel="noopener">' + waSVG() + 'اسأل عن السعر على واتساب</a>' +
      '</div>' +
    '</article>';
  }

  function row2(p) {
    var meta = [];
    if (p.brand) meta.push('<b>' + esc(p.brand) + '</b>');
    if (p.cat) meta.push('<span>' + esc(p.cat) + '</span>');
    if (p.cond) meta.push('<span class="cond">' + esc(p.cond) + '</span>');
    return '<article class="c2">' +
      '<a class="c2-thumb" href="' + esc(p.url) + '" aria-label="عرض تفاصيل ' + esc(p.name) + '">' + imgTag(p, "c2-img", p.name) + '</a>' +
      '<div class="c2-text">' +
        '<h3 class="c2-name"><a href="' + esc(p.url) + '">' + esc(p.name) + '</a></h3>' +
        '<div class="c2-meta">' + meta.join('<i class="sep"></i>') + '</div>' +
        '<div class="c2-price">' + PRICE_TEXT + '</div>' +
      '</div>' +
      '<div class="c2-acts">' +
        '<button type="button" class="fav c2-btn" data-fav="' + esc(p.id) + '">' + heartSVG() + '</button>' +
        '<a class="c2-btn wa" href="' + esc(waLink(p)) + '" target="_blank" rel="noopener" aria-label="اسأل عن السعر على واتساب" title="اسأل عن السعر على واتساب">' + waSVG() + '</a>' +
      '</div>' +
    '</article>';
  }

  function card3(p) {
    return '<article class="c3">' +
      '<div class="c3-top">' +
        '<span class="c3-brand">' + esc(brandOrCat(p) || "الدولي") + '</span>' +
        '<button type="button" class="fav c3-fav" data-fav="' + esc(p.id) + '">' + heartSVG() + '</button>' +
      '</div>' +
      '<a class="c3-shot" href="' + esc(p.url) + '" aria-label="عرض تفاصيل ' + esc(p.name) + '">' + imgTag(p, "c3-img", p.name) + '</a>' +
      '<h3 class="c3-name"><a href="' + esc(p.url) + '">' + esc(p.name) + '</a></h3>' +
      (p.spec ? '<p class="c3-spec">' + esc(p.spec) + '</p>' : '') +
      '<div class="c3-price">' + PRICE_TEXT + '</div>' +
      '<div class="c3-foot">' +
        '<div class="c3-tags">' +
          (p.cond ? '<span class="cond">' + esc(p.cond) + '</span>' : '') +
          '<span class="c3-cat">' + esc(p.cat) + '</span>' +
        '</div>' +
        '<a class="c3-ask" href="' + esc(waLink(p)) + '" target="_blank" rel="noopener">اسأل عن السعر' + arrowSVG() + '</a>' +
      '</div>' +
    '</article>';
  }

  window.__cardImgFallback = function (img) {
    var id = img.getAttribute("data-imgid") || "";
    var step = img.getAttribute("data-step") || "0";
    if (id && step === "0") {
      img.setAttribute("data-step", "1");
      img.src = "/fb-product-image?id=" + encodeURIComponent(id);
      return;
    }
    var box = img.parentNode;
    img.remove();
    if (box) box.classList.add("noimg");
  };

  function render(list) {
    var models = pick(list).map(model);
    models.forEach(function (p) { items[p.id] = p; order.push(p.id); });
    var html;
    if (design === "2") {
      html = '<div class="c2-list">' + models.map(row2).join("") + '</div>';
    } else if (design === "3") {
      html = models.map(card3).join("");
    } else {
      html = models.map(card1).join("");
    }
    grid.className = "g" + design;
    grid.innerHTML = html;
    paintFav();
    var count = document.getElementById("count");
    if (count) count.textContent = String(models.length);
  }

  grid.addEventListener("click", function (event) {
    var favBtn = event.target.closest("[data-fav]");
    if (favBtn) {
      event.preventDefault();
      var p = items[favBtn.getAttribute("data-fav")];
      if (p) favToggle(p);
    }
  });

  function fail(message) {
    grid.className = "g" + design;
    grid.innerHTML = '<div class="pv-empty">' + esc(message) + '</div>';
  }

  fetch("/api/catalog", { credentials: "omit" })
    .then(function (r) {
      if (!r.ok) throw new Error("HTTP " + r.status);
      return r.json();
    })
    .then(function (data) {
      var list = data && Array.isArray(data.products) ? data.products : [];
      if (!list.length) throw new Error("empty catalog");
      render(list);
    })
    .catch(function () {
      fail("مش قادر أحمّل المنتجات دلوقتي — اعمل تحديث للصفحة.");
    });
})();
