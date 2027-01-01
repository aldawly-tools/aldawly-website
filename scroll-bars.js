/* Aldawly: hide top/bottom bars while scrolling down; stay hidden until scroll up or top, no automatic return.
   Bottom bar idea 4 (Mahmoud's pick 2026-12-31): separate white cards,
   the selected card is red and raised above the rest. */
(function () {
  if (typeof document === 'undefined') return;
  if (/admin|panel|login/.test(location.pathname)) return;
  if (document.getElementById('dawlyScrollBars')) return;

  var css = document.createElement('style');
  css.id = 'dawlyScrollBars';
  css.textContent = [
    '.top,.masthead,.bottomNav,.dawly-app-dock{transition:transform .35s ease,opacity .35s ease;will-change:transform}',
    'body.dawly-bars-hidden .top,body.dawly-bars-hidden .masthead{transform:translateY(-115%);opacity:0;pointer-events:none}',
    'body.dawly-bars-hidden .bottomNav,body.dawly-bars-hidden .dawly-app-dock{transform:translateY(190%);opacity:0;pointer-events:none}',
    '.top,.masthead{background:#ffffff!important;backdrop-filter:none!important;-webkit-backdrop-filter:none!important;box-shadow:0 6px 24px rgba(16,24,32,.10)!important;border-bottom:1px solid #e8e2d8!important}',
    /* idea 4: separate cards, selected card red and raised */
    '.bottomNav,.dawly-app-dock{background:rgba(255,255,255,.96)!important;backdrop-filter:none!important;-webkit-backdrop-filter:none!important;border:1px solid rgba(16,24,32,.08)!important;border-radius:26px!important;box-shadow:0 18px 40px rgba(16,24,32,.16),inset 0 1px 0 #fff!important;overflow:visible!important;padding:6px!important}',
    '@media(max-width:900px){.bottomNav{bottom:calc(10px + env(safe-area-inset-bottom,0px))!important;inset-inline:12px!important;padding:6px!important;gap:6px!important}.dawly-app-dock{left:12px!important;right:12px!important;bottom:calc(10px + env(safe-area-inset-bottom,0px))!important;padding:6px!important;gap:6px!important;min-height:0!important}.bottomNav>a,.dawly-app-dock>a,.dawly-app-dock>button{overflow:visible!important;padding:9px 0 7px!important;font-size:10.5px!important;gap:3px!important}.bottomNav>a svg,.dawly-app-dock>a svg,.dawly-app-dock>button svg{width:20px!important;height:20px!important;overflow:visible!important}body{padding-bottom:92px!important}}',
    '.bottomNav>a,.dawly-app-dock>a,.dawly-app-dock>button{position:relative!important;z-index:2!important;flex:1!important;min-width:0!important;background:transparent!important;color:#63798a!important;box-shadow:none!important;border-radius:18px!important;transition:transform .35s cubic-bezier(.34,1.3,.4,1),background .35s ease,color .35s ease,box-shadow .35s ease!important}',
    '.bottomNav>a.on,.dawly-app-dock>a.is-active,.dawly-app-dock>button.is-active,.bottomNav>a.dawly-on,.dawly-app-dock>a.dawly-on,.dawly-app-dock>button.dawly-on{background:linear-gradient(160deg,#ff2a35,#e30613 60%,#a30410)!important;color:#fff!important;transform:translateY(-10px)!important;box-shadow:0 18px 30px rgba(227,6,19,.38)!important}',
    '.bottomNav>a svg,.dawly-app-dock>a svg,.dawly-app-dock>button svg{transition:none!important}',
    '.bottomNav>a.on svg,.bottomNav>a.dawly-on svg,.dawly-app-dock>a.is-active svg,.dawly-app-dock>a.dawly-on svg,.dawly-app-dock>button.is-active svg,.dawly-app-dock>button.dawly-on svg{transform:none!important;color:#fff!important}',
    '.bottomNav>a .dawly-nav-label,.dawly-app-dock>a>span,.dawly-app-dock>button>span{line-height:1.5!important;white-space:nowrap!important;transition:none!important}',
    '.bottomNav>a.on .dawly-nav-label,.bottomNav>a.dawly-on .dawly-nav-label,.dawly-app-dock>a.is-active>span,.dawly-app-dock>a.dawly-on>span,.dawly-app-dock>button.is-active>span,.dawly-app-dock>button.dawly-on>span{transform:none!important}',
    '.bottomNav b{top:-6px!important;transition:none!important;z-index:3!important}',
    '.bottomNav>a.on b,.bottomNav>a.dawly-on b{transform:none!important}',
    '.dawly-pill{display:none!important}',
    '#dawlyAsstBtn{position:fixed!important;left:14px!important;right:auto!important;inset-inline-start:auto!important;inset-inline-end:auto!important;bottom:22px!important;transform:none!important;opacity:1!important;transition:none!important}',
    '#dawlyAsst{left:12px!important;right:auto!important;inset-inline-start:auto!important;inset-inline-end:auto!important}',
    '.assistNudge{left:12px!important;right:auto!important;inset-inline-start:auto!important;inset-inline-end:auto!important}',
    '@media(max-width:900px){#dawlyAsstBtn{width:44px!important;height:44px!important;left:10px!important;right:auto!important;bottom:calc(92px + env(safe-area-inset-bottom,0px))!important;opacity:1!important}#dawlyAsstBtn svg{width:20px!important;height:20px!important}#dawlyAsst{left:12px!important;right:auto!important;bottom:calc(148px + env(safe-area-inset-bottom,0px))!important}}',
    'body.dawly-bars-hidden #dawlyAsstBtn{transform:none!important}',
    'body.dawly-scrolling #dawlyAsstBtn{opacity:1!important;transform:none!important}',
    'body.dawly-scrolling.dawly-bars-hidden #dawlyAsstBtn{opacity:1!important;transform:none!important}',
    '.assistNudge{left:12px!important;right:auto!important;bottom:88px!important}@media(max-width:900px){.assistNudge{bottom:calc(148px + env(safe-area-inset-bottom,0px))!important}}',
    '@media (prefers-reduced-motion: reduce){.top,.masthead,.bottomNav,.dawly-app-dock,#dawlyAsstBtn,.dawly-pill{transition:none!important}}'
  ].join('');
  document.head.appendChild(css);

  var lastY = window.scrollY || 0;
  var acc = 0;
  var scrollEndTimer = null;
  var ticking = false;

  function show() { document.body.classList.remove('dawly-bars-hidden'); }
  function hide() {
    var a = document.activeElement;
    if (a && /INPUT|TEXTAREA|SELECT/.test(a.tagName)) return;
    var asst = document.getElementById('dawlyAsst');
    if (asst && asst.classList.contains('open')) return;
    document.body.classList.add('dawly-bars-hidden');
  }

  function onScroll() {
    document.body.classList.add('dawly-scrolling');
    clearTimeout(scrollEndTimer);
    scrollEndTimer = setTimeout(function () { document.body.classList.remove('dawly-scrolling'); }, 350);
    if (ticking) return;
    ticking = true;
    requestAnimationFrame(function () {
      ticking = false;
      var y = window.scrollY || 0;
      var dy = y - lastY;
      lastY = y;
      if (y < 140) { acc = 0; show(); return; }
      if ((dy > 0 && acc < 0) || (dy < 0 && acc > 0)) acc = 0;
      acc += dy;
      if (acc > 70) { hide(); acc = 0; }
      else if (acc < -45) { show(); acc = 0; }
      /* No idle return: bars stay hidden while paused. */
    });
  }

  window.addEventListener('scroll', onScroll, { passive: true });

  /* Floating pill: slides to the selected item. The home SPA re-renders the
     bar on every route change, so a MutationObserver re-adds the pill at its
     previous spot and then slides it to the new selection. */
  function navItems(nav) {
    return Array.prototype.filter.call(nav.children, function (el) {
      return el.tagName === 'A' || el.tagName === 'BUTTON';
    });
  }
  function activeIndex(nav, items) {
    for (var i = 0; i < items.length; i++) {
      if (items[i].classList.contains('on') || items[i].classList.contains('is-active') ||
          items[i].classList.contains('dawly-on')) return i;
    }
    return -1;
  }
  function wrapLabels(items) {
    items.forEach(function (item) {
      Array.prototype.slice.call(item.childNodes).forEach(function (node) {
        if (node.nodeType === 3 && node.textContent.trim()) {
          var span = document.createElement('span');
          span.className = 'dawly-nav-label';
          span.textContent = node.textContent;
          item.replaceChild(span, node);
        }
      });
    });
  }
  function enhance(nav) {
    if (!nav || nav.dataset.dawlyPill) return;
    nav.dataset.dawlyPill = '1';
    var lastIndex = null;
    var busy = false;
    function place(animate) {
      if (busy) return;
      var items = navItems(nav);
      if (!items.length) return;
      busy = true;
      wrapLabels(items);
      var idx = activeIndex(nav, items);
      items.forEach(function (item, i) { item.classList.toggle('dawly-on', i === idx); });
      if (idx < 0) { lastIndex = null; busy = false; return; }
      var pill = nav.querySelector('.dawly-pill');
      if (!pill) {
        pill = document.createElement('div');
        pill.className = 'dawly-pill';
        pill.setAttribute('aria-hidden', 'true');
        pill.innerHTML = '<i></i>';
        nav.appendChild(pill);
      }
      var from = (animate && lastIndex !== null && lastIndex !== idx && items[lastIndex]) ? lastIndex : idx;
      pill.style.width = items[idx].offsetWidth + 'px';
      pill.style.transition = 'none';
      pill.style.transform = 'translateX(' + items[from].offsetLeft + 'px)';
      /* force reflow so the slide below actually animates */
      void pill.offsetWidth;
      pill.style.transition = '';
      pill.style.transform = 'translateX(' + items[idx].offsetLeft + 'px)';
      lastIndex = idx;
      busy = false;
    }
    nav.addEventListener('click', function (e) {
      var item = e.target.closest && e.target.closest('a,button');
      if (!item || item.parentNode !== nav) return;
      var items = navItems(nav);
      var idx = items.indexOf(item);
      if (idx < 0) return;
      /* SPA links re-render the bar; the observer slides the pill then.
         Plain buttons (categories/cart on legacy pages) slide right away. */
      if (item.tagName === 'BUTTON') {
        items.forEach(function (it, i) { it.classList.toggle('dawly-on', i === idx); });
        place(true);
      }
    });
    if (window.MutationObserver) {
      var queued = false;
      new MutationObserver(function () {
        if (busy || queued) return;
        if (nav.querySelector('.dawly-pill') && nav.querySelector('.dawly-nav-label,span')) {
          /* our own label/pill writes also trigger this; only react when the
             bar was re-rendered (pill gone) or selection class changed */
          var items = navItems(nav);
          if (activeIndex(nav, items) === lastIndex) return;
        }
        queued = true;
        requestAnimationFrame(function () { queued = false; place(true); });
      }).observe(nav, { childList: true, attributes: true, attributeFilter: ['class'] });
    }
    window.addEventListener('resize', function () { place(false); });
    place(false);
  }
  function enhanceAll() {
    document.querySelectorAll('.bottomNav,.dawly-app-dock').forEach(enhance);
  }
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', enhanceAll);
  } else {
    enhanceAll();
  }
  /* the SPA renders its bar after load; keep watching briefly for it */
  var tries = 0;
  var timer = setInterval(function () {
    enhanceAll();
    if (++tries > 20 || document.querySelector('.bottomNav .dawly-pill,.dawly-app-dock .dawly-pill')) {
      clearInterval(timer);
    }
  }, 300);
})();
