/* Aldawly: hide top/bottom bars while scrolling down; stay hidden until scroll up or top, no automatic return.
   Bottom bar shape 3 (Mahmoud's pick 2026-12-29): dark glass bar, selected icon
   floats above it in a red circle that slides smoothly between items. */
(function () {
  if (typeof document === 'undefined') return;
  if (/admin|panel|login/.test(location.pathname)) return;
  if (document.getElementById('dawlyScrollBars')) return;

  var css = document.createElement('style');
  css.id = 'dawlyScrollBars';
  css.textContent = [
    '.top,.masthead,.bottomNav,.dawly-app-dock{transition:transform .35s ease,opacity .35s ease;will-change:transform}',
    'body.dawly-bars-hidden .top,body.dawly-bars-hidden .masthead{transform:translateY(-115%);opacity:0;pointer-events:none}',
    'body.dawly-bars-hidden .bottomNav,body.dawly-bars-hidden .dawly-app-dock{transform:translateY(160%);opacity:0;pointer-events:none}',
    '.top,.masthead{background:#ffffff!important;backdrop-filter:none!important;-webkit-backdrop-filter:none!important;box-shadow:0 6px 24px rgba(16,24,32,.10)!important;border-bottom:1px solid #e8e2d8!important}',
    /* shape 3: dark glass bar + floating red circle over the selected icon */
    '.bottomNav,.dawly-app-dock{background:rgba(18,14,12,.58)!important;backdrop-filter:blur(18px) saturate(1.3)!important;-webkit-backdrop-filter:blur(18px) saturate(1.3)!important;border:1px solid rgba(255,255,255,.28)!important;border-radius:999px!important;box-shadow:0 14px 34px rgba(0,0,0,.42),inset 0 1px 0 rgba(255,255,255,.32)!important;overflow:visible!important}',
    '@media(max-width:900px){.bottomNav{bottom:8px!important;inset-inline:10px!important;padding:11px 4px 5px!important;gap:2px!important}.dawly-app-dock{left:10px!important;right:10px!important;bottom:8px!important;padding:11px 4px calc(5px + env(safe-area-inset-bottom,0px))!important;min-height:0!important}.bottomNav>a,.dawly-app-dock>a,.dawly-app-dock>button{overflow:visible!important;padding:5px 1px 3px!important;font-size:10px!important;gap:1px!important}.bottomNav>a svg,.dawly-app-dock>a svg,.dawly-app-dock>button svg{width:18px!important;height:18px!important;overflow:visible!important}body{padding-bottom:86px!important}}',
    '.bottomNav>a,.dawly-app-dock>a,.dawly-app-dock>button{position:relative!important;z-index:2!important;background:none!important;color:#cfc7bd!important;transition:color .35s ease!important}',
    '.bottomNav>a.on,.dawly-app-dock>a.is-active,.dawly-app-dock>button.is-active,.bottomNav>a.dawly-on,.dawly-app-dock>a.dawly-on,.dawly-app-dock>button.dawly-on{background:none!important;color:#fff!important}',
    '.bottomNav>a svg,.dawly-app-dock>a svg,.dawly-app-dock>button svg{transition:transform .45s cubic-bezier(.6,-.1,.2,1.3)!important}',
    '.bottomNav>a.on svg,.bottomNav>a.dawly-on svg,.dawly-app-dock>a.is-active svg,.dawly-app-dock>a.dawly-on svg,.dawly-app-dock>button.is-active svg,.dawly-app-dock>button.dawly-on svg{transform:translateY(-12px) scale(1.08)!important;color:#fff!important}',
    '.bottomNav>a .dawly-nav-label,.dawly-app-dock>a>span,.dawly-app-dock>button>span{transition:transform .4s ease!important}',
    '.bottomNav>a.on .dawly-nav-label,.bottomNav>a.dawly-on .dawly-nav-label,.dawly-app-dock>a.is-active>span,.dawly-app-dock>a.dawly-on>span,.dawly-app-dock>button.is-active>span,.dawly-app-dock>button.dawly-on>span{transform:translateY(-4px)!important}',
    '.bottomNav>a.on b,.bottomNav>a.dawly-on b{transform:translateY(-12px)!important}',
    '.bottomNav b{transition:transform .45s cubic-bezier(.6,-.1,.2,1.3)!important;z-index:3!important}',
    '.dawly-pill{position:absolute;top:6px;left:0;z-index:1;pointer-events:none;transition:transform .55s cubic-bezier(.6,-.1,.2,1.3)}',
    '.dawly-pill i{display:block;width:30px;height:30px;margin:0 auto;border-radius:50%;background:linear-gradient(160deg,#ff5a3c,#e30613 58%,#a30410);border:1px solid rgba(255,255,255,.4);box-shadow:0 8px 16px rgba(0,0,0,.45),0 0 0 4px rgba(227,6,19,.14)}',
    '@media(max-width:380px){.dawly-pill i{width:28px;height:28px}.dawly-pill{top:7px}}',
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
    return 0;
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
