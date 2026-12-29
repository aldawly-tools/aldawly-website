/* Aldawly: hide top/bottom bars while scrolling down; stay hidden until scroll up or top, no automatic return */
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
    '.bottomNav,.dawly-app-dock{background:#101820!important;backdrop-filter:none!important;-webkit-backdrop-filter:none!important}',
    '#dawlyAsstBtn{transition:transform .35s ease,bottom .35s ease,opacity .35s ease;transform-origin:bottom center;left:14px!important;right:auto!important;inset-inline-start:auto!important;inset-inline-end:auto!important}',
    '#dawlyAsst{left:12px!important;right:auto!important;inset-inline-start:auto!important;inset-inline-end:auto!important}',
    '.assistNudge{inset-inline-end:auto!important;inset-inline-start:12px!important}',
    '@media(max-width:900px){#dawlyAsstBtn{width:44px!important;height:44px!important;left:12px!important;right:auto!important;bottom:92px!important}#dawlyAsstBtn svg{width:20px!important;height:20px!important}#dawlyAsst{left:12px!important;right:auto!important}}',
    'body.dawly-bars-hidden #dawlyAsstBtn{transform:translateY(70px)}',
    'body.dawly-scrolling #dawlyAsstBtn{opacity:.85;transform:scale(.92)}',
    'body.dawly-scrolling.dawly-bars-hidden #dawlyAsstBtn{opacity:.85;transform:translateY(70px) scale(.92)}',
    '@media (prefers-reduced-motion: reduce){.top,.masthead,.bottomNav,.dawly-app-dock,#dawlyAsstBtn{transition:none}}'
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
})();
