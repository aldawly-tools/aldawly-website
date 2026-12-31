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
    return '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M17.47 14.38c-.3-.15-1.76-.87-2.03-.97-.27-.1-.47-.15-.67.15-.2.3-.77.97-.94 1.16-.17.2-.35.22-.64.08-.3-.15-1.26-.46-2.39-1.48-.88-.79-1.48-1.76-1.65-2.06-.17-.3-.02-.46.13-.6.13-.14.3-.35.45-.52.15-.18.2-.3.3-.5.1-.2.05-.37-.02-.52-.08-.15-.67-1.61-.92-2.2-.24-.58-.49-.5-.67-.51h-.57c-.2 0-.52.07-.79.37-.27.3-1.04 1.02-1.04 2.48s1.07 2.87 1.22 3.07c.15.2 2.09 3.2 5.07 4.49.71.3 1.26.49 1.69.62.71.23 1.36.2 1.87.12.57-.09 1.76-.72 2.01-1.41.25-.7.25-1.29.17-1.41-.07-.13-.27-.2-.57-.35M12.05 21.8h-.01a9.87 9.87 0 0 1-5.03-1.38l-.36-.21-3.74.98 1-3.65-.24-.37a9.86 9.86 0 0 1-1.51-5.26c0-5.45 4.44-9.88 9.89-9.88 2.64 0 5.12 1.03 6.99 2.9a9.83 9.83 0 0 1 2.89 6.99c0 5.45-4.44 9.88-9.89 9.88m8.41-18.3A11.82 11.82 0 0 0 12.05 0C5.5 0 .16 5.34.16 11.89c0 2.1.55 4.14 1.59 5.95L.06 24l6.3-1.65a11.88 11.88 0 0 0 5.69 1.45h.01c6.55 0 11.89-5.34 11.89-11.89 0-3.18-1.24-6.17-3.48-8.42z"/></svg>';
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
    var name = String(p.name || "").trim();
    var junk = /واتساب|للاستفسار|الاستفسار|للحجز|للطلب|تابعنا|كلمنا|اتصل|\d{11}|\d{4}\s?\d{4}|٠١٠|✅|🔥|⬇/;
    var lines = String(p.desc || "").split(/\n+/)
      .map(function (l) { return l.replace(/^[*•\s]+/, "").trim(); })
      .filter(function (l) { return l.length > 3 && !junk.test(l); });
    /* سطر فيه نقطتين غالبًا مواصفة حقيقية: «المقاس: 160 مم» */
    for (var i = 0; i < lines.length; i++) {
      if (lines[i].indexOf(":") !== -1 && lines[i].length <= 110) return lines[i];
    }
    for (var j = 0; j < lines.length; j++) {
      if (lines[j].indexOf("•") !== -1) return lines[j];
    }
    var specs = String(p.specs || "").replace(/\s+/g, " ").trim();
    if (specs) return specs;
    /* أي سطر مش مجرد إعادة للاسم */
    for (var k = 0; k < lines.length; k++) {
      var line = lines[k];
      if (name && (line === name || name.indexOf(line) === 0 || line.indexOf(name) === 0)) continue;
      if (line.length > 110) line = line.slice(0, 107).replace(/\s+\S*$/, "") + "…";
      return line;
    }
    return String(p.cat || "").trim();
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
        (p.img ? '<img class="c1-blur" src="' + esc(p.img) + '" alt="" aria-hidden="true" onerror="this.style.display=\'none\'">' : '') +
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
      /* الشاشة الكبيرة بتقسم القايمة لعمودين، والموبايل بيعرضهم تحت بعض */
      var half = Math.ceil(models.length / 2);
      html = '<div class="c2-list">' + models.slice(0, half).map(row2).join("") + '</div>' +
             '<div class="c2-list">' + models.slice(half).map(row2).join("") + '</div>';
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
