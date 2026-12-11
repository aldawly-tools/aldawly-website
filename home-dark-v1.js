/* Dark home skin - additive: keeps every existing id, button and handler. */
(function () {
  var root = document.documentElement;
  root.classList.add('hdk');
  var css = ''
  + '.hdk body{background:#0b0c0e!important;color:#f3f5f8}'
  + '.hdk main[data-page="home"]{background:#0b0c0e}'
  + '.hdk .hdk-hero{padding:16px 0 6px;overflow:hidden}'
  + '.hdk .hdk-shot{border-radius:26px;overflow:hidden;aspect-ratio:4/3.4;background:#16181d;margin:0 20px;max-width:640px}'
  + '.hdk .hdk-shot img{width:100%;height:100%;object-fit:cover;display:block}'
  + '.hdk .hdk-in{padding:16px 20px 0;max-width:640px}'
  + '.hdk .hdk-eye{font-size:11.5px;font-weight:800;letter-spacing:.6px;color:#c9cfd8;margin:0;text-transform:uppercase}'
  + '.hdk .hdk-script{font-family:"Rakkas","Aref Ruqaa",serif;font-size:clamp(44px,13vw,74px);line-height:1.08;margin:-4px 0 0;transform:skewX(-6deg);color:#fff}'
  + '.hdk .hdk-title{margin:4px 0 0;font-size:clamp(19px,5.4vw,24px);font-weight:900;line-height:1.35;color:#fff}'
  + '.hdk .hdk-line{margin:6px 0 0;color:#9aa2ad;font-size:13.5px;line-height:1.8}'
  + '.hdk .hdk-pill{display:flex;align-items:center;justify-content:center;gap:10px;width:100%;padding:16px 20px;border-radius:999px;background:#128a4b;color:#fff;font-weight:900;font-size:15px;margin-top:14px}'
  + '.hdk .hdk-row{display:flex!important;gap:16px;overflow-x:auto;scroll-snap-type:x mandatory;padding:4px 20px 6px!important;grid-template-columns:none!important;max-width:1240px;margin:0 auto}'
  + '.hdk .hdk-row::-webkit-scrollbar{display:none}'
  + '.hdk .hdk-row>*{flex:0 0 76%;max-width:300px;scroll-snap-align:start;background:transparent!important;border:0!important;box-shadow:none!important;border-radius:0!important;padding:0!important}'
  + '.hdk .hdk-row img{border-radius:22px!important;aspect-ratio:1/1.06;object-fit:cover;width:100%;height:auto}'
  + '.hdk .hdk-nav{display:flex;align-items:center;justify-content:center;gap:16px;margin:18px 0 6px}'
  + '.hdk .hdk-circ{width:38px;height:38px;border-radius:50%;border:1px solid rgba(255,255,255,.28);background:transparent;color:#fff;display:grid;place-items:center;font-size:15px;padding:0;cursor:pointer}'
  + '.hdk .hdk-caps{display:flex;align-items:center;gap:8px}'
  + '.hdk .hdk-caps i{display:block;width:8px;height:8px;border-radius:99px;background:rgba(255,255,255,.32)}'
  + '.hdk .hdk-caps i.on{width:30px;background:#fff}'
  + '.hdk main[data-page="home"] section{padding:44px 0 24px}'
  + '.hdk main[data-page="home"] .section-title,.hdk main[data-page="home"] h2,.hdk main[data-page="home"] h3{color:#fff!important}'
  + '.hdk main[data-page="home"] .section-subtitle,.hdk main[data-page="home"] p{color:#9aa2ad}'
  + '.hdk main[data-page="home"] .product-card,.hdk main[data-page="home"] .product-card *{background:transparent!important;border:0!important;box-shadow:none!important;color:#e8ecf2!important}'
  + '.hdk main[data-page="home"] .product-card .product-title,.hdk main[data-page="home"] .product-card h3{font-weight:800!important}'
  + '.hdk main[data-page="home"] .product-price,.hdk main[data-page="home"] .price{color:#c3cad4!important}'
  + '.hdk main[data-page="home"] .product-discount,.hdk main[data-page="home"] del{color:#ff5c74!important;background:transparent!important}'
  + '.hdk main[data-page="home"] .button-primary,.hdk main[data-page="home"] .product-card button{background:#d81f36!important;color:#fff!important;border-radius:999px!important;border:0!important;font-weight:900!important;padding:12px 16px!important;width:100%;margin-top:8px}'
  + '#dyHero,#dyGallery,#dyDeep,#popularProductsSection,#recentlyViewedSection,.site-visitor-counter{display:none!important}'
  ;
  var st = document.createElement('style');
  st.textContent = css;
  document.head.appendChild(st);

  function ready(fn) {
    if (document.readyState !== 'loading') fn();
    else document.addEventListener('DOMContentLoaded', fn);
  }

  function buildHero() {
    var main = document.querySelector('main[data-page="home"]');
    if (!main || main.querySelector('.hdk-hero')) return;
    var hero = document.createElement('section');
    hero.className = 'hdk-hero';
    hero.innerHTML = '<div class="hdk-shot"><img src="/assets/store-hero.png" alt="ورشة الدولي" loading="eager"></div>'
      + '<div class="hdk-in"><p class="hdk-eye">الدولي للعدد</p>'
      + '<p class="hdk-script">خُد العدة الصح</p>'
      + '<h2 class="hdk-title">العدة الأصلية والمستوردة</h2>'
      + '<p class="hdk-line">ماركات عالمية في طنطا، وضمان على كل قطعة</p>'
      + '<a class="hdk-pill" href="https://wa.me/201024787222"><span>←</span><span>كلّمنا على واتساب</span></a></div>';
    main.insertBefore(hero, main.firstChild);
  }

  function wireRow(row) {
    if (!row || row.dataset.hdkWired) return;
    row.dataset.hdkWired = '1';
    row.classList.add('hdk-row');
    var nav = document.createElement('div');
    nav.className = 'hdk-nav';
    var prev = document.createElement('button');
    prev.type = 'button'; prev.className = 'hdk-circ'; prev.setAttribute('aria-label', 'السابق'); prev.textContent = '›';
    var caps = document.createElement('div');
    caps.className = 'hdk-caps';
    var next = document.createElement('button');
    next.type = 'button'; next.className = 'hdk-circ'; next.setAttribute('aria-label', 'التالي'); next.textContent = '‹';
    nav.appendChild(prev); nav.appendChild(caps); nav.appendChild(next);
    row.parentNode.insertBefore(nav, row.nextSibling);
    function paint() {
      var n = Math.min(row.children.length, 8);
      if (n < 2) { nav.style.display = 'none'; return; }
      if (caps.children.length !== n) {
        caps.innerHTML = '';
        for (var i = 0; i < n; i++) caps.appendChild(document.createElement('i'));
      }
      var d = Math.max(1, row.scrollWidth - row.clientWidth);
      var idx = Math.round(Math.min(1, Math.max(0, row.scrollLeft / d)) * (n - 1));
      Array.prototype.forEach.call(caps.children, function (c, i) { c.className = i === idx ? 'on' : ''; });
    }
    row.addEventListener('scroll', function () { requestAnimationFrame(paint); }, { passive: true });
    prev.addEventListener('click', function () { row.scrollBy({ left: -Math.round(row.clientWidth * .8), behavior: 'smooth' }); });
    next.addEventListener('click', function () { row.scrollBy({ left: Math.round(row.clientWidth * .8), behavior: 'smooth' }); });
    paint();
    setTimeout(paint, 600); setTimeout(paint, 1800);
  }

  ready(function () {
    buildHero();
    var ids = ['featuredProductsGrid', 'homeOffersGrid', 'newArrivalsGrid', 'categoryTiles', 'popularProductsGrid'];
    ids.forEach(function (id) {
      var el = document.getElementById(id);
      if (el) wireRow(el);
    });
    var mo = new MutationObserver(function () {
      ids.forEach(function (id) { var el = document.getElementById(id); if (el && !el.dataset.hdkWired) wireRow(el); });
    });
    mo.observe(document.body, { childList: true, subtree: true });
  });
})();
