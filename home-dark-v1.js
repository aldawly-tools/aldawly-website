/* Dark home skin - additive: keeps every existing id, button and handler. */
(function () {
  var root = document.documentElement;
  root.classList.add('hdk');
  var css = ''
  + 'html.hdk{background:#0b0c0e!important}'
  + 'html.hdk body#v3root,html.hdk body.v3,html.hdk body{background:#0b0c0e!important;background-image:none!important;color:#e8ecf2!important}'
  + 'html.hdk body,html.hdk main[data-page="home"],html.hdk main[data-page="home"]>section,html.hdk main[data-page="home"] .container,html.hdk footer{background:transparent!important}'
  + 'html.hdk .masthead,html.hdk .masthead-grid,html.hdk .mobile-menu-drawer{background:#0b0c0e!important;border-color:rgba(255,255,255,.09)!important}'
  + 'html.hdk .masthead :is(a,button,span,strong,div){color:#e8ecf2!important}'
  + 'html.hdk .masthead input,html.hdk .masthead form{background:#15171c!important;color:#fff!important;border-color:rgba(255,255,255,.12)!important}'
  + 'html.hdk main[data-page="home"] :is(h1,h2,h3,h4,strong){color:#fff!important}'
  + 'html.hdk main[data-page="home"] :is(p,span,small,li,dt,dd,em){color:#c3cad4!important}'
  + 'html.hdk main[data-page="home"] :is(article,.product-card,.product-tile,button){background:transparent!important;border:0!important;box-shadow:none!important}'
  + 'html.hdk main[data-page="home"] :is(.section-title,.section-subtitle,.text-link){color:#fff!important}'
  + 'html.hdk main[data-page="home"] :is(.section-subtitle,p.section-subtitle){color:#9aa2ad!important}'
  + 'html.hdk main[data-page="home"] .product-card :is(strong,b){color:#f3f5f8!important}'
  + 'html.hdk main[data-page="home"] .product-card :is(del,.product-discount){color:#ff5c74!important}'
  + 'html.hdk main[data-page="home"] .product-card :is(img){border-radius:22px!important}'
  + 'html.hdk main[data-page="home"] .product-card :is(.button-primary,button){background:#d81f36!important;color:#fff!important;border-radius:999px!important;font-weight:900!important}'
  + 'html.hdk .hdk-hero{padding:14px 0 4px;overflow:hidden}'
  + 'html.hdk .hdk-shot{border-radius:26px;overflow:hidden;aspect-ratio:4/3.4;background:#16181d;margin:0 auto;max-width:640px;width:calc(100% - 36px)}'
  + 'html.hdk .hdk-shot img{width:100%;height:100%;object-fit:cover;display:block}'
  + 'html.hdk .hdk-in{padding:14px 20px 0;max-width:640px;margin:0 auto}'
  + 'html.hdk .hdk-eye{font-size:11.5px;font-weight:800;letter-spacing:.6px;color:#c9cfd8!important;margin:0;text-transform:uppercase}'
  + 'html.hdk .hdk-script{font-family:"Rakkas","Aref Ruqaa",serif;font-size:clamp(44px,13vw,74px);line-height:1.08;margin:-4px 0 0;transform:skewX(-6deg);color:#fff!important}'
  + 'html.hdk .hdk-title{margin:4px 0 0;font-size:clamp(19px,5.4vw,24px);font-weight:900;line-height:1.35;color:#fff!important}'
  + 'html.hdk .hdk-line{margin:6px 0 0;color:#9aa2ad!important;font-size:13.5px;line-height:1.8}'
  + 'html.hdk .hdk-pill{display:flex;align-items:center;justify-content:center;gap:10px;width:100%;padding:16px 20px;border-radius:999px;background:#128a4b;color:#fff!important;font-weight:900;font-size:15px;margin-top:14px}'
  + 'html.hdk .hdk-row{display:flex!important;gap:16px;overflow-x:auto;scroll-snap-type:x mandatory;padding:4px 18px 6px!important;grid-template-columns:none!important;max-width:1240px;margin:0 auto}'
  + 'html.hdk .hdk-row::-webkit-scrollbar{display:none}'
  + 'html.hdk .hdk-row>*{flex:0 0 76%;max-width:300px;scroll-snap-align:start}'
  + 'html.hdk .hdk-row img{border-radius:22px!important;aspect-ratio:1/1.06;object-fit:cover;width:100%;height:auto}'
  + 'html.hdk .hdk-nav{display:flex;align-items:center;justify-content:center;gap:16px;margin:16px 0 4px}'
  + 'html.hdk .hdk-circ{width:38px;height:38px;border-radius:50%;border:1px solid rgba(255,255,255,.28)!important;background:transparent!important;color:#fff!important;display:grid;place-items:center;font-size:15px;padding:0;cursor:pointer}'
  + 'html.hdk .hdk-caps{display:flex;align-items:center;gap:8px}'
  + 'html.hdk .hdk-caps i{display:block;width:8px;height:8px;border-radius:99px;background:rgba(255,255,255,.32)}'
  + 'html.hdk .hdk-caps i.on{width:30px;background:#fff}'
  + 'html.hdk main[data-page="home"] section{padding:40px 0 20px}'
  + 'html.hdk #dyHero,html.hdk #dyGallery,html.hdk #dyDeep,html.hdk #popularProductsSection,html.hdk #recentlyViewedSection,html.hdk .site-visitor-counter{display:none!important}'
  + 'html.hdk footer :is(a,span,strong,p){color:#9aa2ad!important}'
  + 'html.hdk header.masthead{background:#0b0c0e!important}' + 'html.hdk .search-form,html.hdk .dawly-search-enhanced{background:#15171c!important;border-color:rgba(255,255,255,.12)!important}' + 'html.hdk .search-form input,html.hdk #searchInput{color:#f3f5f8!important;background:transparent!important}' + 'html.hdk .dawly-app-dock{background:rgba(11,12,14,.96)!important;border-top:1px solid rgba(255,255,255,.08)!important}' + 'html.hdk .dawly-app-dock :is(a,span,button,div){color:#c3cad4!important}'
    ;
  var P = 'html body#v3root#v3root ';
  css += ''
  + P + 'header.masthead,' + P + 'header.masthead *,' + P + '.masthead-grid,' + P + '.main-nav,' + P + '.nav-row{background-color:transparent!important;background-image:none!important}'
  + P + '.search-form,' + P + '.dawly-search-enhanced{background:#15171c!important;border:1px solid rgba(255,255,255,.12)!important}'
  + P + 'main[data-page="home"] section,' + P + 'main[data-page="home"] .container,' + P + 'main[data-page="home"] div,' + P + 'main[data-page="home"] article,' + P + 'main[data-page="home"] button{background-color:transparent!important;background-image:none!important;box-shadow:none!important}'
  + P + 'main[data-page="home"] :is(h1,h2,h3,h4,strong,b){color:#fff!important}'
  + P + 'main[data-page="home"] :is(p,span,small,li,em,del,dt,dd,label){color:#c3cad4!important}'
  + P + 'main[data-page="home"] .product-discount,' + P + 'main[data-page="home"] .discount-badge{background:#d81f36!important;color:#fff!important}'
  + P + 'main[data-page="home"] .button-primary,' + P + 'main[data-page="home"] article button{background:#d81f36!important;color:#fff!important;border-radius:999px!important}'
  + P + 'main[data-page="home"] :is(article,.product-card){border:0!important;box-shadow:none!important;border-radius:0!important}'
  + P + '.dawly-app-dock{background:rgba(11,12,14,.97)!important;border-top:1px solid rgba(255,255,255,.08)!important}'
  + P + 'footer{background:#0b0c0e!important}'
  ;
  var N = 'html body#v3root#v3root#v3root ';
  css += ''
  + N + 'main[data-page="home"] *{background-color:transparent!important;background-image:none!important;box-shadow:none!important;color:#dfe4ea!important}'
  + N + 'main[data-page="home"] :is(h1,h2,h3,h4,h5,strong,b,.section-title,.product-title){color:#ffffff!important}'
  + N + 'main[data-page="home"] :is(.section-subtitle,p,small,em){color:#9aa2ad!important}'
  + N + 'main[data-page="home"] .product-discount,' + N + 'main[data-page="home"] .discount-badge{background:#d81f36!important;color:#fff!important}'
  + N + 'main[data-page="home"] :is(.button-primary,article button,.quick-shop,.add-to-cart){background:#d81f36!important;color:#fff!important;border-radius:999px!important}'
  + N + '.hdk-pill{background:#128a4b!important;color:#fff!important}'
  + N + '.hdk-shot{background:#16181d!important}'
  + N + 'header.masthead,' + N + 'header.masthead *{background-color:transparent!important;background-image:none!important}'
  + N + '.search-form,' + N + '.dawly-search-enhanced{background:#15171c!important}'
  + N + '.dawly-app-dock{background:rgba(11,12,14,.97)!important}'
  + N + 'footer,' + N + 'footer *{background-color:transparent!important}'
  ;
  css += ''
  + 'html.hdk #categoryTiles{display:flex!important;flex-wrap:nowrap!important;overflow-x:auto!important;gap:10px!important;margin:0!important;padding:4px 16px 10px!important;scroll-snap-type:x mandatory}'
  + 'html.hdk #categoryTiles>*{scroll-snap-align:start}'
  + 'html.hdk #categoryTiles>*{flex:0 0 auto!important;position:static!important;width:auto!important}'
  ;
  css += 'html.hdk,html.hdk body,html.hdk main{-webkit-text-fill-color:inherit}html.hdk body{color:#e7ecf2}';
  var st = document.createElement('style');
  css += ''
  + 'html.hdk .masthead .brand .lw1-name{color:#fff!important;-webkit-text-fill-color:#fff!important}'
  + 'html.hdk .masthead .brand .lw1-desc{color:#9aa2ad!important;-webkit-text-fill-color:#9aa2ad!important}'
  + 'html.hdk .masthead .brand .lw1-rule{background:#d81f36!important}'
  + 'html.hdk main[data-page="home"] a.text-link{border:0!important;background:transparent!important;box-shadow:none!important;padding:0!important;color:#fff!important;-webkit-text-fill-color:#fff!important;text-decoration:none!important;font-weight:800!important}'
  + 'html.hdk main[data-page="home"] :is(.dy-brands,.v2-brands,.dawly-showcase-brands){display:flex!important;gap:12px!important;overflow-x:auto!important;padding:4px 16px 10px!important;margin:0 auto!important;max-width:1240px!important}'
  + 'html.hdk main[data-page="home"] :is(.dy-brands,.v2-brands,.dawly-showcase-brands)>*{flex:0 0 auto!important;width:104px!important;height:62px!important;border:0!important;border-radius:16px!important;background:#f5f6f8!important;display:flex!important;align-items:center!important;justify-content:center!important;padding:8px!important;box-shadow:none!important}'
  + 'html.hdk main[data-page="home"] :is(.dy-brands,.v2-brands,.dawly-showcase-brands) img{max-height:34px!important;max-width:88px!important;width:auto!important;height:auto!important;object-fit:contain!important;border-radius:0!important}'
  + 'html.hdk .floating-home-cart{bottom:92px!important;right:16px!important}'
  + 'html.hdk .floating-contact-widget{bottom:22px!important;right:16px!important}'
  + '@media (min-width:1024px){html.hdk .hdk-shot{max-width:1120px;margin:0 auto}html.hdk .hdk-shot img{width:100%;height:auto;max-height:520px;object-fit:cover}html.hdk .hdk-in{text-align:center;max-width:1120px;margin:0 auto}html.hdk .masthead .masthead-grid{max-width:1180px;margin:0 auto}html.hdk .main-nav .nav-row{max-width:1180px;margin:0 auto}html.hdk .hdk-row>*{flex:0 0 23%;max-width:280px}}'
  + 'html.hdk footer,html.hdk .site-footer{background:#0b0c0e!important;margin-top:0!important;padding-top:20px!important;padding-bottom:110px!important}'
  + 'html.hdk footer :is(h1,h2,h3,h4,strong,b,summary){color:#ffffff!important;-webkit-text-fill-color:#ffffff!important}'
  + 'html.hdk footer :is(p,span,small,li,dd,dt,label,div){color:#c3ccd6!important;-webkit-text-fill-color:#c3ccd6!important}'
  + 'html.hdk footer a{color:#e9eff6!important;-webkit-text-fill-color:#e9eff6!important;text-decoration:none!important}'
  + 'html.hdk footer a:active,html.hdk footer a:hover{color:#ffffff!important}'
  + 'html.hdk footer a[href*="wa.me"],html.hdk .footer-whatsapp-row a,html.hdk .footer-whatsapp-row span{background:#22a259!important;color:#ffffff!important;-webkit-text-fill-color:#ffffff!important;border-radius:999px!important;padding:10px 16px!important;display:inline-block!important;font-weight:900!important}'
  + 'html.hdk footer :is(.footer-whatsapp-row,.footer-whatsapp-row *){background:#22a259!important;color:#ffffff!important;-webkit-text-fill-color:#ffffff!important;border:0!important;border-radius:999px!important}'
  + 'html.hdk footer .footer-whatsapp-row{gap:10px!important;padding:10px 14px!important;display:inline-flex!important;margin:8px 0 0!important}'
  + 'html.hdk footer section:empty,html.hdk footer div:empty{display:none!important}'
  + 'html.hdk .floating-home-cart{border:0!important;background:transparent!important;box-shadow:none!important;outline:0!important}'
  + 'html.hdk .floating-home-cart svg{color:#e9eff6!important;fill:none!important;stroke:#e9eff6!important}'
  + 'html.hdk .hdk-hero{padding-bottom:110px!important}'
  + 'html.hdk main[data-page="home"]{padding-bottom:110px!important}'
  + 'html.hdk .qs-features{display:flex!important;flex-wrap:wrap!important;gap:12px!important;padding:22px 16px 130px!important;max-width:1240px!important;margin:0 auto!important}'
  + 'html.hdk .qs-features>div{flex:1 1 220px!important;background:#15171c!important;border:1px solid rgba(255,255,255,.10)!important;border-radius:18px!important;padding:16px 14px!important;text-align:center!important;box-shadow:none!important}'
  + 'html.hdk .qs-features>div :is(b,strong){display:block!important;color:#ffffff!important;-webkit-text-fill-color:#ffffff!important;font-size:14.5px!important;font-weight:900!important;margin:0 0 5px!important}'
  + 'html.hdk .qs-features>div :is(small,p,span){display:block!important;color:#aab3bf!important;-webkit-text-fill-color:#aab3bf!important;font-size:12.5px!important;line-height:1.7!important}'
  + 'html body#v3root#v3root#v3root footer .footer-whatsapp-row a,html body#v3root#v3root#v3root footer a[href*="wa.me"]{background-color:#22a259!important;background-image:none!important;color:#ffffff!important;-webkit-text-fill-color:#ffffff!important;border:0!important;border-radius:999px!important;padding:10px 16px!important;display:inline-block!important;font-weight:900!important;box-shadow:none!important}'
  + 'html body#v3root#v3root#v3root footer .footer-whatsapp-row{display:flex!important;flex-wrap:wrap!important;gap:10px!important;padding:0!important;margin:10px 0 0!important;background-color:transparent!important}'
  + 'html body#v3root#v3root#v3root footer :is(.footer-social,.footer-social a,.social-row a){background-color:rgba(255,255,255,.10)!important;color:#ffffff!important;-webkit-text-fill-color:#ffffff!important;border-radius:12px!important}'
  + 'html body#v3root#v3root#v3root footer .container.footer-grid{background-color:transparent!important}'
  + 'html.hdk header .cart-button,html body#v3root#v3root#v3root header .cart-button{border:0!important;background:transparent!important;box-shadow:none!important;padding:8px 6px!important;color:#eef2f6!important;-webkit-text-fill-color:#eef2f6!important;gap:8px!important}'
  + 'html.hdk header .cart-button :is(span,strong,small,label){color:#eef2f6!important;-webkit-text-fill-color:#eef2f6!important}'
  + 'html.hdk header .cart-button :is(.cart-count,.cart-badge,[class*="count"],[class*="badge"]){background:#d81f36!important;color:#fff!important;-webkit-text-fill-color:#fff!important;border-radius:999px!important}'
  + 'html.hdk header .cart-button:hover{background:rgba(255,255,255,.07)!important}'
  + 'html.hdk #dawlyQuickMenu{bottom:160px!important;right:16px!important}'
  + 'html.hdk #floatingHomeCart{bottom:92px!important;right:16px!important}'
  + '@media (max-width:600px){html.hdk .hdk-shot{aspect-ratio:4/3!important}html.hdk .hdk-pill{margin-top:10px!important}}'
  + '@media (max-width:380px){html.hdk .hdk-hero{padding:6px 0 4px!important}html.hdk .hdk-shot{aspect-ratio:4/2.4!important}html.hdk .hdk-in{padding:8px 16px 0!important}html.hdk .hdk-script{font-size:38px!important}html.hdk .hdk-line{font-size:12.5px!important;line-height:1.7!important;margin-top:4px!important}html.hdk .hdk-pill{padding:13px 18px!important;margin-top:8px!important}}'
  st.textContent = css;
  document.head.appendChild(st);

  function ready(fn) { fn(); }
  function buildHero() {
    var main = document.querySelector('main[data-page="home"]');
    if (!main || main.querySelector('.hdk-hero')) return;
    var hero = document.createElement('section');
    hero.className = 'hdk-hero';
    hero.innerHTML = '<div class="hdk-shot"><img src="/assets/store-hero-sm.webp" alt="ورشة الدولي" width="1200" height="675" loading="eager" fetchpriority="high" decoding="async"></div>'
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

  function _lum(c) {
    var m = /rgba?\(([^)]+)\)/.exec(c || '');
    if (!m) return 1;
    var p = m[1].split(',').map(function (x) { return parseFloat(x); });
    if (p.length > 3 && p[3] < 0.15) return -1;
    return (0.2126 * p[0] + 0.7152 * p[1] + 0.0722 * p[2]) / 255;
  }
  function _bgDark(el) {
    var n = el;
    while (n && n !== document.documentElement) {
      var l = _lum(getComputedStyle(n).backgroundColor);
      if (l >= 0) return l < 0.45;
      n = n.parentElement;
    }
    return true;
  }
  function paintText() {
    var main = document.body;
    if (!main) return;
    var els = main.querySelectorAll('*');
    for (var i = 0; i < els.length; i++) {
      var el = els[i];
      var tag = el.tagName;
      if (tag === 'SCRIPT' || tag === 'STYLE' || tag === 'IMG' || tag === 'SVG' || tag === 'PATH') continue;
      var txt = false;
      for (var j = 0; j < el.childNodes.length; j++) {
        var n = el.childNodes[j];
        if (n.nodeType === 3 && n.textContent.trim()) { txt = true; break; }
      }
      if (!txt) { el.dataset.hdkC = '-'; continue; }
      var col = _bgDark(el) ? '#eef2f6' : '#12171c';
      if (el.dataset.hdkC === col) continue;
      el.style.setProperty('color', col, 'important');
      el.style.setProperty('-webkit-text-fill-color', col, 'important');
      el.dataset.hdkC = col;
    }
  }
  var tries = 0;
  function tick() {
    try { buildHero(); } catch (e) {}
    try { paintText(); } catch (e) {}
    ['featuredProductsGrid', 'homeOffersGrid', 'newArrivalsGrid', 'categoryTiles', 'popularProductsGrid'].forEach(function (id) {
      var el = document.getElementById(id);
      if (el && !el.dataset.hdkWired) wireRow(el);
    });
    document.querySelectorAll('main[data-page="home"] .product-grid, main[data-page="home"] [id$="Grid"]').forEach(function (g) {
      if (g && !g.dataset.hdkWired && g.children.length > 1) wireRow(g);
    });
  }
  ready(tick);
  var iv = setInterval(function () {
    tick();
    if (document.body.querySelector('*:not([data-hdk-c])')) { try { paintText(); } catch (e) {} }
  }, 1200);
  document.addEventListener('DOMContentLoaded', tick);
  window.addEventListener('load', tick);
})();
