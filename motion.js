/* Aldawly smooth motion — reveal only, no layout or content change.
   Cards and sections fade up gently as they enter the screen, the same
   feel as the approved motion preview. Opacity/transform only, each
   element animates once, and everything stays still when the device
   asks for reduced motion. Elements that already reveal themselves
   (home .rv) are left alone so nothing animates twice. */
(function () {
  'use strict';
  if (!('IntersectionObserver' in window) || !document.body) return;
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  if (navigator.connection && navigator.connection.saveData) return;

  var SELECTOR = [
    /* entry + login */
    '.screen .hero', '.screen .idcard', '.screen .cta', '.screen .callnote',
    '.screen .feat .frow', '.screen .feat .chip', '.screen .panel',
    '.screen .cards .tile', '.screen .dock .tile', '.screen > .foot',
    /* home (SPA) — .rv sections already reveal, so only the rest */
    '.heroLightWrap', '.pcard', '.secHead:not(.rv)', '.scard:not(.rv)',
    '.tcard:not(.rv)', '.bcard:not(.rv)', '.card:not(.rv)',
    '.offersHero:not(.rv)', '.promise:not(.rv)', '.all:not(.rv)',
    /* catalog, brand and product pages */
    '.product-card', '.section-heading', '.brand-hero-head',
    '.brand-hero-facts', '.brands-hero', '.brands-index-tile', '.catalog-filters', '.footer-accordion-cell',
    '.product-detail-shell > *',
    /* favorites, advisor, install */
    '.favorites-head', '.favorites-grid > *', '.advisor .card',
    '.dawly-assistant-page .card', '.dawly-assistant-page .step',
    '.dawly-assistant-page .benefit', '.matched-item',
    'main .card', '.wrap > .card'
  ].join(',');
  var SKIP_INSIDE = 'header,nav,.masthead,.bottomNav,.mobile-menu-drawer,' +
    '.mobile-menu-overlay,#modal,.modal,[class*="drawer"],[class*="Drawer"],' +
    '.floating-actions,.assistant-widget,[id*="assistant"],.rv';

  var style = document.createElement('style');
  style.textContent =
    '.motion-pre{opacity:0;transform:translateY(26px)}' +
    '.motion-pre.motion-zoom{transform:scale(.94)}' +
    '.motion-in{opacity:1;transform:none;' +
    'transition:opacity .65s ease,transform .65s cubic-bezier(.22,.8,.3,1)}' +
    '@media print{.motion-pre{opacity:1;transform:none}}';
  document.head.appendChild(style);

  var seen = new WeakSet();
  /* Above-the-fold pieces animate on arrival (first load, or a home
     route change). Later re-renders, e.g. catalog filtering, show
     instantly instead of replaying. */
  var arrivalUntil = Date.now() + 3000;
  window.addEventListener('hashchange', function () {
    arrivalUntil = Date.now() + 1800;
  });

  function clean(el) {
    el.classList.remove('motion-pre', 'motion-in', 'motion-zoom');
    el.style.transitionDelay = '';
  }
  function reveal(el, delay) {
    el.style.transitionDelay = delay + 'ms';
    el.classList.add('motion-in');
    setTimeout(function () { clean(el); }, delay + 800);
  }
  var io = new IntersectionObserver(function (entries) {
    var hits = entries.filter(function (e) { return e.isIntersecting; });
    hits.sort(function (a, b) {
      var ra = a.boundingClientRect, rb = b.boundingClientRect;
      return (ra.top - rb.top) || (rb.left - ra.left);
    });
    hits.forEach(function (e, i) {
      io.unobserve(e.target);
      reveal(e.target, Math.min(i, 4) * 70);
    });
  }, { threshold: 0.06, rootMargin: '100000px 0px -32px 0px' });

  function eligible(el) {
    if (seen.has(el) || el.classList.contains('rv')) return false;
    if (el.closest(SKIP_INSIDE)) return false;
    var pos = getComputedStyle(el).position;
    if (pos === 'fixed' || pos === 'sticky') return false;
    var r = el.getBoundingClientRect();
    if (r.width < 40 || r.height < 24) return false;
    return true;
  }
  function watch(el) {
    if (!eligible(el)) return;
    /* Never nest: a section that holds animated cards stays still,
       and a card inside an animated section is not animated again. */
    if (el.parentElement && el.parentElement.closest('.motion-pre,.motion-in')) return;
    seen.add(el);
    var r = el.getBoundingClientRect();
    if (r.top < window.innerHeight - 24) {
      if (Date.now() > arrivalUntil) return; /* already on screen: leave as is */
      el.animate(
        [{ opacity: 0, transform: 'translateY(22px)' },
         { opacity: 1, transform: 'none' }],
        { duration: 620, easing: 'cubic-bezier(.22,.8,.3,1)', fill: 'backwards' }
      );
      return;
    }
    if (el.matches('.bcard,.chip,.screen .cards .tile,.screen .dock .tile')) {
      el.classList.add('motion-zoom');
    }
    el.classList.add('motion-pre');
    io.observe(el);
  }
  function scan(root) {
    if (!root || root.nodeType !== 1) return;
    if (root.matches && root.matches(SELECTOR)) watch(root);
    if (root.querySelectorAll) {
      root.querySelectorAll(SELECTOR).forEach(watch);
    }
  }

  scan(document.body);

  var queued = [];
  var scheduled = false;
  new MutationObserver(function (muts) {
    muts.forEach(function (m) {
      m.addedNodes.forEach(function (n) {
        if (n.nodeType === 1) queued.push(n);
      });
    });
    if (!queued.length || scheduled) return;
    scheduled = true;
    requestAnimationFrame(function () {
      scheduled = false;
      var batch = queued; queued = [];
      batch.forEach(scan);
    });
  }).observe(document.body, { childList: true, subtree: true });
})();
