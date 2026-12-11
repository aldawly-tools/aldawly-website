/* Preview: group the home page by brand. Additive, preview route only. */
(function () {
  var main = null;
  function cards() { return Array.prototype.slice.call(document.querySelectorAll('main .product-card')); }
  function catalog() { return Array.isArray(window.DAWLY_PRODUCTS) ? window.DAWLY_PRODUCTS : []; }
  var byId = {};
  function indexCatalog() {
    byId = {};
    catalog().forEach(function (p) { if (p && p.id != null) byId[String(p.id)] = p; });
  }
  function brandOf(card) {
    var id = (card.id || '').replace(/^product-/, '');
    try { id = decodeURIComponent(id); } catch (e) {}
    var it = byId[String(id)];
    if (!it) return '';
    var b = it.brand || it.brandName || it.manufacturer || it.brand_name || '';
    return String(b).trim();
  }
  function norm(s) {
    var t = String(s || '');
    try { t = t.normalize('NFD').replace(/[\u0300-\u036f]/g, ''); } catch (e) {}
    return t.replace(/[\u064B-\u065F\u0670]/g, '').replace(/[أإآ]/g, 'ا').replace(/\s+/g, ' ').trim().toUpperCase();
  }
  var altNames = {};
  function prettyName(b) {
    var k = norm(b).replace(/[^A-Z0-9\u0600-\u06FF]/g, '');
    return altNames[k] || String(b).trim();
  }
  var logos = {};
  function collectLogos() {
    document.querySelectorAll('.dy-brands img,.v2-brands img,.dawly-showcase-brands img,img[alt]').forEach(function (img) {
      var a = norm(img.getAttribute('alt'));
      var src = img.getAttribute('src');
      if (a && src && src.indexOf('data:') !== 0) {
        var k = a.replace(/[^A-Z0-9\u0600-\u06FF]/g, '');
        if (!logos[k]) logos[k] = src;
        if (!altNames[k]) altNames[k] = img.getAttribute('alt').trim();
      }
    });
  }
  function section(title, brandKey) {
    var s = document.createElement('section');
    s.className = 'hb-sec';
    var lk = norm(brandKey).replace(/[^A-Z0-9\u0600-\u06FF]/g, '');
    var logo = logos[lk];
    s.innerHTML = '<div class="hb-head">' + (logo ? '<img class="hb-logo" src="' + logo + '" alt="">' : '') +
      '<h2 class="hb-title">' + title + '</h2><span class="hb-count"></span></div>' +
      '<div class="hb-row"></div>';
    return s;
  }
  var css = ''
    + 'html.hdk main[data-page="home"] .hb-sec{padding:22px 0 6px!important}'
    + 'html.hdk main[data-page="home"] .hb-head{display:flex!important;align-items:center!important;gap:10px!important;padding:0 16px 10px!important;max-width:1240px!important;margin:0 auto!important}'
    + 'html.hdk main[data-page="home"] .hb-logo{width:auto!important;height:30px!important;max-width:96px!important;object-fit:contain!important;background:#f5f6f8!important;border-radius:10px!important;padding:5px 8px!important}'
    + 'html.hdk main[data-page="home"] .hb-title{font-size:20px!important;font-weight:900!important;color:#fff!important;margin:0!important;line-height:1.2!important}'
    + 'html.hdk main[data-page="home"] .hb-count{color:#8d97a3!important;font-size:12px!important;font-weight:800!important}'
    + 'html.hdk main[data-page="home"] .hb-row{display:flex!important;gap:12px!important;overflow-x:auto!important;scroll-snap-type:x mandatory!important;padding:2px 16px 10px!important;max-width:1240px!important;margin:0 auto!important;grid-template-columns:none!important}'
    + 'html.hdk main[data-page="home"] .hb-row::-webkit-scrollbar{display:none}'
    + 'html.hdk main[data-page="home"] .hb-row>*{flex:0 0 64%!important;max-width:230px!important;scroll-snap-align:start!important}'
    + 'html.hdk main[data-page="home"] .hb-row img{border-radius:18px!important;aspect-ratio:1/1.02!important;object-fit:cover!important;width:100%!important;height:auto!important}'
    + 'html.hdk .hb-all-wrap{display:flex!important;justify-content:center!important;padding:26px 16px 130px!important}'
    + 'html.hdk .hb-all{display:inline-flex!important;align-items:center!important;gap:10px!important;padding:15px 30px!important;border-radius:999px!important;background:#d81f36!important;color:#fff!important;font-weight:900!important;font-size:15px!important;text-decoration:none!important}'
    + '@media (min-width:1024px){html.hdk main[data-page="home"] .hb-row>*{flex:0 0 23%!important;max-width:260px!important}}'
    ;
  var st = document.createElement('style');
  st.textContent = css;
  document.head.appendChild(st);

  var built = false;
  function build() {
    if (built) return true;
    main = document.querySelector('main[data-page="home"]');
    if (!main) return false;
    indexCatalog();
    var seen = {}, all = [];
    cards().forEach(function (c) {
      var k = c.id || '';
      if (k && seen[k]) { var p = c.parentNode; if (p) p.removeChild(c); return; }
      if (k) seen[k] = 1;
      all.push(c);
    });
    if (all.length < 4) return false;
    collectLogos();
    var groups = {}, order = [], display = {};
    all.forEach(function (c) {
      var b = brandOf(c);
      if (!b) return;
      var k = norm(b).replace(/[^A-Z0-9\u0600-\u06FF]/g, '');
      if (!k) return;
      if (!groups[k]) { groups[k] = []; order.push(k); display[k] = prettyName(b); }
      groups[k].push(c);
    });
    if (!order.length) return false;
    order.sort(function (a, b) { return groups[b].length - groups[a].length; });
    Array.prototype.slice.call(main.children).forEach(function (ch) {
      if (ch.classList && ch.classList.contains('hdk-hero')) return;
      ch.style.setProperty('display', 'none', 'important');
    });
    var frag = document.createDocumentFragment();
    order.forEach(function (b) {
      var sec = section(display[b], display[b]);
      var row = sec.querySelector('.hb-row');
      sec.querySelector('.hb-count').textContent = groups[b].length + ' منتج';
      groups[b].forEach(function (c) { row.appendChild(c); });
      frag.appendChild(sec);
    });
    var wrap = document.createElement('div');
    wrap.className = 'hb-all-wrap';
    wrap.innerHTML = '<a class="hb-all" href="products.html">كل المنتجات ←</a>';
    frag.appendChild(wrap);
    main.appendChild(frag);
    built = true;
    return true;
  }

  var stall = 0, lastCount = 0;
  function pump(n) {
    if (built) return;
    var have = cards().length, target = catalog().length;
    var enough = target ? have >= target : have >= 60;
    if (have > lastCount) { lastCount = have; stall = 0; } else { stall++; }
    if (enough || stall >= 5 || n <= 0) { build(); return; }
    window.scrollTo(0, document.body.scrollHeight);
    setTimeout(function () { pump(n - 1); }, 500);
  }

  window.addEventListener('dawly-catalog-ready', function () { indexCatalog(); setTimeout(function () { pump(34); }, 600); });
  document.addEventListener('DOMContentLoaded', function () { setTimeout(function () { pump(34); }, 800); });
  setTimeout(function () { pump(6); }, 3500);
})();
