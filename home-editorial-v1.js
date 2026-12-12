/* prices: one shared rule, see price-format.js - whole pounds, no fractions */
var DP = window.DawlyPrice || { money: function (n, l) { return new Intl.NumberFormat(l || "en-US", { maximumFractionDigits: 0 }).format(Math.round(Number(n) || 0)); }, after: function (b, p) { var q = Math.max(0, Math.min(90, Number(p) || 0)); return q ? Math.round(Number(b) * (1 - q / 100)) : Number(b); } };
/* Preview: editorial block home page. Additive, preview route only. */
(function () {
  var A = function (list) { return Array.prototype.slice.call(list); };
  function catalog() { return Array.isArray(window.DAWLY_PRODUCTS) ? window.DAWLY_PRODUCTS : []; }

  function num(v) {
    if (typeof v === 'number') return isFinite(v) ? v : null;
    var t = String(v == null ? '' : v).replace(/[^\d.]/g, '');
    if (!t) return null;
    var n = Number(t);
    return isFinite(n) && n > 0 ? n : null;
  }
  function money(n) {
    return DP.money(n, "ar-EG") + ' ج.م';
  }
  function ar(n) {
    return new Intl.NumberFormat('ar-EG', { maximumFractionDigits: 0 }).format(Number(n) || 0);
  }
  function imgOf(p) {
    if (p && p.image) return String(p.image);
    var id = p && (p.imageId || (Array.isArray(p.imageIds) ? p.imageIds.filter(Boolean)[0] : ''));
    return id ? '/fb-product-image?id=' + encodeURIComponent(String(id)) : '';
  }
  function pricing(p) {
    var base = num(p && p.price);
    var now = Date.now();
    var hasBulk = !!(p && p.bulkDiscountStartsAt && p.bulkDiscountEndsAt);
    var bs = hasBulk ? Date.parse(p.bulkDiscountStartsAt) : NaN;
    var be = hasBulk ? Date.parse(p.bulkDiscountEndsAt) : NaN;
    var notStarted = hasBulk && (!isFinite(bs) || now < bs);
    var expired = hasBulk && (!isFinite(be) || now >= be);
    var timer = p && p.offerTimerEnabled === true;
    var oe = timer ? Date.parse(p.offerEndsAt || '') : NaN;
    var offerOver = timer && (!isFinite(oe) || oe <= now);
    var pct = (notStarted || expired || offerOver) ? 0 : Math.max(0, Math.min(90, Number(p && p.discountPercent) || 0));
    var end = (hasBulk && !notStarted && !expired) ? be : (isFinite(oe) && !offerOver ? oe : 0);
    return { base: base, pct: pct, end: end };
  }
  function brandOf(p) {
    return String((p && (p.brand || p.brandName || p.manufacturer || p.brand_name)) || '').trim();
  }
  function norm(s) {
    var t = String(s || '');
    try { t = t.normalize('NFD').replace(/[\u0300-\u036f]/g, ''); } catch (e) {}
    return t.replace(/[أإآ]/g, 'ا').replace(/\s+/g, ' ').trim().toUpperCase();
  }
  function brandKey(p) { return norm(brandOf(p)).replace(/[^A-Z0-9\u0600-\u06FF]/g, ''); }

  var brandAlt = {};
  function collectBrandNames() {
    A(document.querySelectorAll('img[alt]')).forEach(function (img) {
      var a = String(img.getAttribute('alt') || '').trim();
      if (!a || a.length > 24) return;
      var k = norm(a).replace(/[^A-Z0-9\u0600-\u06FF]/g, '');
      if (k && !brandAlt[k]) brandAlt[k] = a;
    });
  }
  function prettyBrand(raw, key) {
    if (brandAlt[key]) return brandAlt[key];
    var t = String(raw || '').trim();
    if (!t) return '';
    if (/^[\x20-\x7E]+$/.test(t)) {
      t = t.toUpperCase().replace(/WUERTH|WURTH/g, 'W\u00dcRTH');
    }
    return t;
  }

  var css = ''
    + 'html.hdk main[data-page="home"] > *:not(.ed-wrap){display:none!important}'
    + 'html.hdk .ed-wrap{max-width:1240px!important;margin:0 auto!important;padding:18px 16px 130px!important}'
    + 'html.hdk .ed-strip{display:flex!important;align-items:center!important;justify-content:center!important;gap:8px!important;margin:2px 0 16px!important;padding:9px 14px!important;border-radius:999px!important;background:rgba(255,255,255,.09)!important;border:1px solid rgba(255,255,255,.16)!important;color:#eef2f6!important;-webkit-text-fill-color:#eef2f6!important;font-size:14.5px!important;font-weight:900!important;padding:12px 16px!important;letter-spacing:.2px!important;text-align:center!important}'
    + 'html.hdk .ed-band{position:relative!important;border-radius:26px!important;background:linear-gradient(165deg,#1b1e25 0%,#121419 100%)!important;border:1px solid rgba(255,255,255,.08)!important;padding:24px 18px 20px!important;margin:0 0 24px!important;overflow:hidden!important}'
    + 'html.hdk .ed-top{display:grid!important;grid-template-columns:1fr!important;gap:18px!important;align-items:center!important}'
    + 'html.hdk .ed-kick{display:inline-flex!important;align-items:center!important;gap:8px!important;padding:7px 14px!important;border-radius:999px!important;background:rgba(216,31,54,.16)!important;border:1px solid rgba(216,31,54,.34)!important;color:#ff6b7c!important;font-size:12px!important;font-weight:900!important;letter-spacing:.2px!important;-webkit-text-fill-color:#ff6b7c!important}'
    + 'html.hdk .ed-title{margin:14px 0 0!important;font-size:29px!important;line-height:1.2!important;font-weight:900!important;color:#fff!important;-webkit-text-fill-color:#fff!important;letter-spacing:0!important}'
    + 'html.hdk .ed-sub{margin:10px 0 0!important;font-size:14px!important;line-height:1.85!important;color:#a9b2bd!important;-webkit-text-fill-color:#a9b2bd!important;font-weight:600!important}'
    + 'html.hdk .ed-lead{border-radius:22px!important;background:#f3f5f8!important;overflow:hidden!important;aspect-ratio:16/9!important;display:flex!important;align-items:center!important;justify-content:center!important;box-shadow:inset 0 0 0 1px rgba(0,0,0,.07)!important}'
    + 'html.hdk .ed-lead img{width:100%!important;height:100%!important;object-fit:contain!important;padding:16px!important;display:block!important}'
    + 'html.hdk .ed-line{display:grid!important;grid-template-columns:repeat(2,minmax(0,1fr))!important;gap:10px!important;margin-top:20px!important}'
    + 'html.hdk .ed-tile{display:flex!important;flex-direction:column!important;background:#f3f5f8!important;border-radius:16px!important;overflow:hidden!important;text-decoration:none!important;border:0!important}'
    + 'html.hdk .ed-tile .ed-ph{aspect-ratio:1/1!important;background:#fff!important;display:flex!important;align-items:center!important;justify-content:center!important;padding:8px!important}'
    + 'html.hdk .ed-tile .ed-ph img{max-width:100%!important;max-height:100%!important;width:auto!important;height:auto!important;object-fit:contain!important;display:block!important;border-radius:0!important;aspect-ratio:auto!important}'
    + 'html.hdk .ed-tile .ed-cap{padding:8px 10px 11px!important;display:block!important}'
    + 'html.hdk .ed-tile .ed-nm{display:-webkit-box!important;-webkit-line-clamp:2!important;-webkit-box-orient:vertical!important;overflow:hidden!important;font-size:12px!important;line-height:1.55!important;font-weight:800!important;color:#1b1f26!important;-webkit-text-fill-color:#1b1f26!important;margin:0!important}'
    + 'html.hdk .ed-tile .ed-pr{display:block!important;margin-top:6px!important;font-size:13px!important;font-weight:900!important;color:#c8172c!important;-webkit-text-fill-color:#c8172c!important}'
    + 'html.hdk .ed-tile .ed-pr del{color:#8b939d!important;-webkit-text-fill-color:#8b939d!important;font-size:11px!important;font-weight:700!important;margin-inline-start:6px!important}'
    + 'html.hdk .ed-foot{margin-top:20px!important;display:flex!important;justify-content:flex-start!important}'
    + 'html.hdk .ed-all{display:inline-flex!important;align-items:center!important;gap:10px!important;padding:14px 26px!important;border-radius:999px!important;background:#d81f36!important;color:#fff!important;-webkit-text-fill-color:#fff!important;font-weight:900!important;font-size:14.5px!important;text-decoration:none!important}'
    + 'html.hdk .ed-v2{background:linear-gradient(165deg,#1f222a 0%,#14161b 100%)!important;border-color:rgba(224,163,37,.28)!important}'
    + 'html.hdk .ed-v3{background:linear-gradient(165deg,#201a1a 0%,#14161b 100%)!important;border-color:rgba(255,255,255,.14)!important}'
    + 'html.hdk .ed-v4{background:linear-gradient(165deg,#16211c 0%,#14161b 100%)!important;border-color:rgba(31,170,83,.26)!important}'
    + 'html.hdk .ed-v2 .ed-kick{background:rgba(224,163,37,.16)!important;border-color:rgba(224,163,37,.34)!important;color:#f0bb52!important;-webkit-text-fill-color:#f0bb52!important}'
    + 'html.hdk .ed-v3 .ed-kick{background:rgba(255,255,255,.10)!important;border-color:rgba(255,255,255,.22)!important;color:#fff!important;-webkit-text-fill-color:#fff!important}'
    + 'html.hdk .ed-v4 .ed-kick{background:rgba(31,170,83,.16)!important;border-color:rgba(31,170,83,.34)!important;color:#4fd486!important;-webkit-text-fill-color:#4fd486!important}'
    + 'html.hdk .ed-v2 .ed-lead{aspect-ratio:4/3!important}'
    + 'html.hdk .ed-v3 .ed-lead{aspect-ratio:1/1!important;background:#f7f8fa!important}'
    + 'html.hdk .ed-tile .ed-add{display:block!important;width:100%!important;margin-top:8px!important;border:0!important;border-radius:10px!important;padding:9px 8px!important;background:#d81f36!important;color:#fff!important;-webkit-text-fill-color:#fff!important;font-size:11.5px!important;font-weight:900!important;cursor:pointer!important}'
    + 'html.hdk .ed-tile .ed-wa{display:block!important;text-align:center!important;margin-top:8px!important;border-radius:10px!important;padding:9px 8px!important;background:#1faa53!important;color:#fff!important;-webkit-text-fill-color:#fff!important;font-size:11.5px!important;font-weight:900!important;text-decoration:none!important}'
    + 'html body#v3root#v3root .masthead{padding:6px 0 0!important}'
    + 'html body#v3root#v3root .masthead .masthead-grid{gap:6px!important}'
    + 'html body#v3root#v3root .masthead .nav-row{min-height:38px!important;gap:2px!important;flex-wrap:nowrap!important;overflow-x:auto!important;overflow-y:hidden!important}@media (max-width:600px){html body#v3root#v3root .masthead .nav-row{display:flex!important;flex-wrap:nowrap!important;grid-template-columns:none!important;overflow-x:auto!important;overflow-y:hidden!important;gap:4px!important;min-height:34px!important;padding:0!important}html body#v3root#v3root .masthead .nav-row::-webkit-scrollbar{display:none}html body#v3root#v3root .masthead .nav-row>*{flex:0 0 auto!important;min-width:0!important}html body#v3root#v3root .masthead .nav-row>*{scroll-snap-align:start}html body#v3root#v3root .masthead .nav-link{padding:5px 7px!important;font-size:12.5px!important;min-height:32px!important;gap:4px!important}html body#v3root#v3root .masthead .nav-link svg{width:15px!important;height:15px!important}html body#v3root#v3root .masthead .main-nav{min-height:0!important;padding:0!important}}html body#v3root#v3root .masthead .nav-row::-webkit-scrollbar{display:none}html body#v3root#v3root .masthead .nav-link{white-space:nowrap!important;flex:0 0 auto!important}html body#v3root#v3root .masthead .main-nav{min-height:0!important;padding:0!important}'
    + 'html body#v3root#v3root .masthead .nav-link{font-size:11.5px!important;padding:5px 7px!important;gap:4px!important}'
    + 'html body#v3root#v3root .masthead .nav-link svg{width:14px!important;height:14px!important}'
    + 'html body#v3root#v3root .masthead .search-form input{height:38px!important;font-size:13px!important}'
    + 'html body#v3root#v3root .masthead .brand-lockup img,html body#v3root#v3root .masthead .logo img{height:38px!important}'
    + '@media (max-width:600px){html body#v3root#v3root .masthead .nav-row{overflow-x:auto!important}html.hdk .ed-band{padding:16px 14px 16px!important}html.hdk .ed-title{font-size:25px!important;margin-top:10px!important}html.hdk .ed-sub{margin-top:6px!important}html.hdk .ed-line{margin-top:14px!important}html.hdk .ed-wrap{padding:10px 12px 120px!important}}'
    + '@media (min-width:760px){html.hdk .ed-band{padding:32px 30px 26px!important}html.hdk .ed-title{font-size:38px!important}html.hdk .ed-sub{font-size:15px!important}html.hdk .ed-line{grid-template-columns:repeat(4,minmax(0,1fr))!important;gap:14px!important}html.hdk .ed-top{grid-template-columns:1.05fr .95fr!important;gap:34px!important}html.hdk .ed-lead{aspect-ratio:1/0.86!important}}'
    + '@media (min-width:1100px){html.hdk .ed-title{font-size:44px!important}html.hdk .ed-band{padding:40px 40px 30px!important}}';

  var style = document.createElement('style');
  style.textContent = css;
  document.head.appendChild(style);

  var used = {};
  function eligible() {
    return catalog().filter(function (p) {
      return p && p.hiddenFromStore !== true && imgOf(p) && String(p.name || '').trim();
    });
  }
  var ratio = {};
  function knownRatio(src) {
    if (ratio[src] != null) return ratio[src];
    return null;
  }
  function harvestRatios() {
    A(document.images).forEach(function (img) {
      var src = img.getAttribute('src') || '';
      if (!src || ratio[src] != null) return;
      if (img.naturalWidth > 0 && img.naturalHeight > 0) ratio[src] = img.naturalWidth / img.naturalHeight;
    });
  }
  var white = {};
  function score(src) {
    return fetch(src, { cache: 'force-cache' }).then(function (r) { return r.blob(); }).then(function (b) {
      return createImageBitmap(b);
    }).then(function (bmp) {
      if (!ratio[src] && bmp.width && bmp.height) ratio[src] = bmp.width / bmp.height;
      var c = document.createElement('canvas');
      c.width = 24; c.height = 24;
      var g = c.getContext('2d');
      g.drawImage(bmp, 0, 0, 24, 24);
      var d = g.getImageData(0, 0, 24, 24).data, lit = 0, tot = 0;
      for (var i = 0; i < d.length; i += 4) {
        tot++;
        if (d[i] > 232 && d[i + 1] > 232 && d[i + 2] > 232) lit++;
      }
      if (tot) white[src] = lit / tot;
    }).catch(function () {});
  }
  function measure(list) {
    return Promise.all(list.map(function (src) {
      return score(src).then(function () { return null; });
    }));
  }
  function squareish(r) { return r != null && r >= 0.85 && r <= 1.2; }
  function pickFive(pool) {
    var picks = [], seen = {};
    function take(p) { seen[String(p.id)] = 1; picks.push(p); }
    function pass(test) {
      pool.forEach(function (p) {
        if (picks.length >= 5) return;
        var k = String(p.id);
        if (seen[k] || used[k]) return;
        var src = imgOf(p);
        if (!test(src)) return;
        take(p);
      });
    }
    pass(function (src) { return squareish(knownRatio(src)) && (white[src] == null || white[src] >= 0.45); });
    pass(function (src) { return white[src] == null || white[src] >= 0.45; });
    pass(function () { return true; });
    picks.forEach(function (p) { used[String(p.id)] = 1; });
    return picks;
  }
  function tile(p) {
    var pr = pricing(p);
    var id = encodeURIComponent(String(p.id));
    var name = String(p.name || '').replace(/[<>&]/g, ' ');
    var priceHtml = pr.base === null
      ? '<span class="ed-pr">السعر عند الاستفسار</span>'
      : pr.pct
        ? '<span class="ed-pr">' + money(DP.after(pr.base, pr.pct)) + '<del>' + money(pr.base) + '</del></span>'
        : '<span class="ed-pr">' + money(pr.base) + '</span>';
    var action = pr.base === null
      ? '<a class="ed-wa" href="https://wa.me/201024787222?text=' + encodeURIComponent('عايز أعرف سعر ' + name) + '" target="_blank" rel="noopener">اطلب على واتساب</a>'
      : '<button class="ed-add" type="button" data-add="' + String(p.id) + '">أضف إلى السلة</button>';
    return '<div class="ed-tile">'
      + '<a class="ed-ph" href="product.html?id=' + id + '"><img src="' + imgOf(p) + '" alt="" loading="lazy" decoding="async"></a>'
      + '<span class="ed-cap"><a class="ed-nm" href="product.html?id=' + id + '">' + name + '</a>' + priceHtml + action + '</span></div>';
  }
  function band(cfg) {
    var lead = cfg.picks[0];
    var tiles = cfg.picks.slice(1, 5);
    var sec = document.createElement('section');
    sec.className = 'ed-band ed-v' + (cfg.v || 1);
    sec.innerHTML = '<div class="ed-top"><div class="ed-copy">'
      + '<span class="ed-kick">' + cfg.kick + '</span>'
      + '<h2 class="ed-title">' + cfg.title + '</h2>'
      + '<p class="ed-sub">' + cfg.sub + '</p>'
      + '</div><div class="ed-lead"><img src="' + imgOf(lead) + '" alt="" loading="lazy" decoding="async"></div></div>'
      + '<div class="ed-line">' + tiles.map(tile).join('') + '</div>'
      + (cfg.all ? '<div class="ed-foot"><a class="ed-all" href="products.html">كل المنتجات ←</a></div>' : '');
    return sec;
  }

  function candidates() {
    var all = eligible();
    var list = [];

    var offers = all.filter(function (p) { return pricing(p).pct > 0; })
      .sort(function (a, b) { return pricing(b).pct - pricing(a).pct; });
    if (offers.length >= 5) {
      var maxPct = Math.max.apply(null, offers.slice(0, 12).map(function (p) { return pricing(p).pct; }));
      var ends = offers.slice(0, 12).map(function (p) { return pricing(p).end; }).filter(function (t) { return t > 0; });
      var sub = 'لفترة محدودة على مختارات من العدة';
      if (ends.length) {
        try {
          sub = 'ينتهي العرض ' + new Intl.DateTimeFormat('ar-EG', { day: 'numeric', month: 'long', timeZone: 'Africa/Cairo' }).format(new Date(Math.max.apply(null, ends)));
        } catch (e) {}
      }
      list.push({ v: 1, kick: 'عرض الأسبوع', title: 'خصم ' + ar(maxPct) + '٪ على مختارات', sub: sub, pool: offers });
    }

    var feat = all.filter(function (p) { return p.featured === true || p.isFeatured === true || p.weeklyPick === true; })
      .sort(function (a, b) { return (Number(a.featuredOrder) || 0) - (Number(b.featuredOrder) || 0) || Number(b.id || 0) - Number(a.id || 0); });
    if (feat.length >= 5) {
      list.push({ v: 2, kick: 'مختارات الداولي', title: 'العدة اللي بنرشحها لك', sub: 'منتجات بنعرف إنها بتشتغل مع الورشة يوم بيوم', pool: feat });
    }

    var counts = {}, order = [], display = {};
    all.forEach(function (p) {
      var k = brandKey(p);
      if (!k) return;
      if (!counts[k]) { counts[k] = []; order.push(k); display[k] = brandOf(p); }
      counts[k].push(p);
    });
    order.sort(function (a, b) { return counts[b].length - counts[a].length; });
    if (order.length && counts[order[0]].length >= 5) {
      var top = order[0];
      var bname = prettyBrand(display[top], top);
      list.push({ v: 3, kick: 'أكبر ماركة عندنا', title: 'عدة ' + bname + ' الألمانية', sub: ar(counts[top].length) + ' منتج من ' + bname + ' في المخزن', pool: counts[top] });
    }

    var cats = {}, corder = [];
    all.forEach(function (p) {
      var c = String(p.catGroup || p.cat || '').trim();
      if (!c) return;
      if (!cats[c]) { cats[c] = []; corder.push(c); }
      cats[c].push(p);
    });
    corder.sort(function (a, b) { return cats[b].length - cats[a].length; });
    for (var i = 0; i < corder.length; i++) {
      if (cats[corder[i]].length < 5) continue;
      list.push({ v: 4, kick: 'قسم', title: corder[i], sub: 'أدوات مختارة من القسم', pool: cats[corder[i]], all: true });
      break;
    }
    return list;
  }

  var built = false;
  function build() {
    if (built) return true;
    var main = document.querySelector('main[data-page="home"]');
    if (!main || eligible().length < 20) return false;
    collectBrandNames();
    harvestRatios();
    var cfgs = candidates();
    if (!cfgs.length) return false;
    var toMeasure = [], seenSrc = {};
    cfgs.forEach(function (c) {
      c.pool.slice(0, 14).forEach(function (p) {
        var src = imgOf(p);
        if (!seenSrc[src]) { seenSrc[src] = 1; toMeasure.push(src); }
      });
    });
    built = true;
    measure(toMeasure).then(function () {
      var blocks = [];
      cfgs.forEach(function (c) {
        var picks = pickFive(c.pool);
        if (picks.length < 5) return;
        c.picks = picks;
        blocks.push(c);
      });
      if (!blocks.length) return;
      if (!blocks[blocks.length - 1].all) blocks[blocks.length - 1].all = true;
      var wrap = document.createElement('div');
      wrap.className = 'ed-wrap';
      var strip = document.createElement('div');
      strip.className = 'ed-strip';
      strip.textContent = '\u0639\u062f\u0629 \u0623\u0635\u0644\u064a\u0629 \u0648\u0645\u0633\u062a\u0648\u0631\u062f\u0629 \u00b7 \u0636\u0645\u0627\u0646';
      wrap.appendChild(strip);
      blocks.forEach(function (b) { wrap.appendChild(band(b)); });
      main.appendChild(wrap);
      hideOthers();
      if (!observerOn) {
        observerOn = true;
        try { new MutationObserver(hideOthers).observe(main, { childList: true }); } catch (e) {}
      }
    });
    return true;
  }

  var observerOn = false;
  function hideOthers() {
    var main = document.querySelector('main[data-page="home"]');
    if (!main) return;
    A(main.children).forEach(function (c) {
      if (!c || !c.classList) return;
      if (c.classList.contains('ed-wrap')) return;
      c.style.setProperty('display', 'none', 'important');
    });
  }

  var tries = 0;
  function pump() {
    if (build()) return;
    if (++tries > 80) return;
    setTimeout(pump, 250);
  }
  document.addEventListener('DOMContentLoaded', function () { setTimeout(pump, 400); });
  window.addEventListener('dawly-catalog-ready', function () { setTimeout(pump, 300); });
  setTimeout(pump, 1500);
})();

/* Real customer reviews strip: reads the existing productReviews/{id}/reviews collection.
   Nothing is shown until at least one real review exists. */
(function () {
  if (window.__edReviewsStrip) return;
  window.__edReviewsStrip = true;
  var tries = 0;
  var timer = setInterval(function () {
    var tiles = document.querySelectorAll('.ed-tile');
    if (!tiles.length) { if (++tries > 40) clearInterval(timer); return; }
    clearInterval(timer);
    render(tiles);
  }, 400);

  function cfg() { return window.DAWLY_FIREBASE_CONFIG || {}; }

  function collect(tiles) {
    var byId = {};
    [].slice.call(tiles).forEach(function (tile) {
      var link = tile.querySelector('a[href*="id="]');
      var m = link ? String(link.getAttribute('href')).match(/[?&]id=([^&]+)/) : null;
      if (!m) return;
      var id = decodeURIComponent(m[1]);
      var nm = tile.querySelector('.ed-nm');
      byId[id] = nm ? nm.textContent.trim() : '';
    });
    return byId;
  }

  function parse(doc) {
    var f = (doc && doc.fields) || {};
    var rating = f.rating && (f.rating.integerValue || f.rating.doubleValue);
    return {
      rating: Number(rating || 0),
      name: (f.name && f.name.stringValue) || '',
      text: (f.text && f.text.stringValue) || '',
      at: (f.createdAt && f.createdAt.timestampValue) || ''
    };
  }

  function esc(v) {
    return String(v == null ? '' : v).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  function render(tiles) {
    var conf = cfg();
    if (!conf.apiKey || !conf.projectId) return;
    var byId = collect(tiles);
    var ids = Object.keys(byId).slice(0, 12);
    if (!ids.length) return;
    var base = 'https://firestore.googleapis.com/v1/projects/' + conf.projectId +
      '/databases/(default)/documents/productReviews/';
    var jobs = ids.map(function (id) {
      return fetch(base + encodeURIComponent(id) + '/reviews?pageSize=3&key=' + encodeURIComponent(conf.apiKey))
        .then(function (r) { return r.ok ? r.json() : { documents: [] }; })
        .then(function (j) {
          return (j.documents || []).filter(function (d) {
            /* Only approved reviews reach the home page. A document without the approved
               field predates moderation, so every existing review stays visible. */
            return !(d.fields && d.fields.approved && d.fields.approved.booleanValue === false);
          }).map(function (d) {
            var rev = parse(d);
            rev.productId = id;
            rev.productName = byId[id] || '';
            return rev;
          });
        })
        .catch(function () { return []; });
    });
    Promise.all(jobs).then(function (groups) {
      var all = [].concat.apply([], groups).filter(function (r) { return r.rating > 0; });
      if (!all.length) return;
      all.sort(function (a, b) { return String(b.at).localeCompare(String(a.at)); });
      var top = all.slice(0, 3);
      var wrap = document.querySelector('.ed-wrap');
      if (!wrap || document.getElementById('edReviewsStrip')) return;
      var section = document.createElement('section');
      section.className = 'ed-reviews';
      section.id = 'edReviewsStrip';
      section.innerHTML = '<div class="ed-reviews-head"><h2>تقييمات العملاء</h2><span>آراء حقيقية من عملاء اشتروا من الدولي</span></div>' +
        '<div class="ed-reviews-list">' + top.map(function (r) {
          var stars = '★★★★★'.slice(0, Math.max(1, Math.min(5, r.rating))) + '☆☆☆☆☆'.slice(0, 5 - Math.max(1, Math.min(5, r.rating)));
          return '<article class="ed-review"><div class="ed-review-stars" aria-label="' + r.rating + ' من 5">' + stars + '</div>' +
            (r.text ? '<p>' + esc(r.text) + '</p>' : '') +
            '<footer><strong>' + esc(r.name || 'عميل') + '</strong>' +
            (r.productId ? '<a href="product.html?id=' + encodeURIComponent(r.productId) + '">' + esc(r.productName) + '</a>' : '') +
            '</footer></article>';
        }).join('') + '</div>';
      var foot = wrap.querySelector('.ed-foot');
      if (foot) wrap.insertBefore(section, foot); else wrap.appendChild(section);
      if (!document.getElementById('edReviewsCss')) {
        var st = document.createElement('style');
        st.id = 'edReviewsCss';
        st.textContent = [
          'html.hdk .ed-reviews{margin:26px 0 10px;padding:18px 16px;border:1px solid rgba(255,255,255,.09);border-radius:18px;background:rgba(255,255,255,.03)}',
          'html.hdk .ed-reviews-head{display:flex;flex-direction:column;gap:4px;margin-bottom:12px}',
          'html.hdk .ed-reviews-head h2{margin:0;font-size:19px;color:#eef2f6!important;-webkit-text-fill-color:#eef2f6!important}',
          'html.hdk .ed-reviews-head span{font-size:12.5px;color:#9aa3ad!important;-webkit-text-fill-color:#9aa3ad!important}',
          'html.hdk .ed-reviews-list{display:grid;gap:10px}',
          '@media(min-width:760px){html.hdk .ed-reviews-list{grid-template-columns:repeat(3,minmax(0,1fr))}}',
          'html.hdk .ed-review{background:rgba(255,255,255,.04);border:1px solid rgba(255,255,255,.08);border-radius:14px;padding:12px}',
          'html.hdk .ed-review-stars{color:#f5a623!important;-webkit-text-fill-color:#f5a623!important;font-size:15px;letter-spacing:2px;direction:ltr;text-align:start}',
          'html.hdk .ed-review p{margin:8px 0;font-size:13px;line-height:1.8;color:#e6eaee!important;-webkit-text-fill-color:#e6eaee!important}',
          'html.hdk .ed-review footer{display:flex;justify-content:space-between;gap:8px;font-size:12px;color:#9aa3ad!important;-webkit-text-fill-color:#9aa3ad!important}',
          'html.hdk .ed-review footer a{color:#ff8a94!important;-webkit-text-fill-color:#ff8a94!important;text-decoration:none;font-weight:800}'
        ].join('');
        document.head.appendChild(st);
      }
    }).catch(function () {});
  }
})();
