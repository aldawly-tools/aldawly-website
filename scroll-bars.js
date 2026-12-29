/* Aldawly: hide top/bottom bars while scrolling down, show on scroll up or pause */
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
    '.top,.masthead{background:#ffffff!important;backdrop-filter:none!important;-webkit-backdrop-filter:none!important}',
    '.bottomNav,.dawly-app-dock{background:#101820!important;backdrop-filter:none!important;-webkit-backdrop-filter:none!important}',
    '#dawlyAsstBtn{transition:transform .35s ease,bottom .35s ease}',
    'body.dawly-bars-hidden #dawlyAsstBtn{transform:translateY(62px)}',
    '@media (prefers-reduced-motion: reduce){.top,.masthead,.bottomNav,.dawly-app-dock,#dawlyAsstBtn{transition:none}}'
  ].join('');
  document.head.appendChild(css);

  var lastY = window.scrollY || 0;
  var acc = 0;
  var idleTimer = null;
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
      clearTimeout(idleTimer);
      idleTimer = setTimeout(show, 4000);
    });
  }

  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('touchstart', function () { clearTimeout(idleTimer); }, { passive: true });
})();
