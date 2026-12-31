/* الدولي — إضافات الموقع: شريط ثقة، عرض اليوم، طلب سريع، بحث بالصورة،
   حركة صورة المنتج، ورسالة المساعد الهادية. خفيف ومن غير مكتبات. */
(function () {
  'use strict';
  var WA = '201024787222';
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var esc = function (t) { return String(t == null ? '' : t).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  var waLink = function (t) { return 'https://wa.me/' + WA + '?text=' + encodeURIComponent(t); };
  var imgId = function (p) { return p.imageId || (Array.isArray(p.imageIds) && p.imageIds[0]) || ''; };
  var thumb = function (p) { return imgId(p) ? '/assets/products/thumbs/' + encodeURIComponent(imgId(p)) + '.webp' : ''; };
  var priceNum = function (v) { var m = String(v == null ? '' : v).match(/\d[\d,]*(?:\.\d+)?/); if (!m) return null; var n = parseFloat(m[0].replace(/,/g, '')); return isFinite(n) && n > 0 ? n : null; };
  var priceText = function (p) { var n = priceNum(p && p.price); return n ? 'EGP ' + Math.round(n).toLocaleString('en-US') : 'السعر عند الاستفسار'; };
  var orderText = function (p) {
    return 'أهلاً الدولي، عاوز أطلب دلوقتي: ' + p.name +
      (p.barcode ? '\nالكود: ' + p.barcode : '') +
      (priceNum(p.price) ? '\nالسعر: ' + priceText(p) : '') +
      '\n' + location.origin + '/product?id=' + p.id;
  };

  /* ---------- الكتالوج (بيتحمل مرة واحدة عند الحاجة) ---------- */
  var catalogP = null;
  function catalog() {
    if (!catalogP) catalogP = fetch('/products.json', { credentials: 'same-origin' })
      .then(function (r) { return r.json(); })
      .then(function (list) { return (Array.isArray(list) ? list : []).filter(function (p) { return p && !p.hiddenFromStore; }); })
      .catch(function () { return []; });
    return catalogP;
  }

  /* ---------- الشكل ---------- */
  var css = document.createElement('style');
  css.textContent = [
    '.trustBar{overflow:hidden;background:linear-gradient(90deg,#101820,#1d2a36);color:#fff;font-weight:800;font-size:13px;-webkit-mask-image:linear-gradient(90deg,transparent,#000 6%,#000 94%,transparent);mask-image:linear-gradient(90deg,transparent,#000 6%,#000 94%,transparent)}',
    '.trustTrack{display:flex;gap:0;width:max-content;animation:trustMove 36s linear infinite;padding:9px 0}',
    '.trustBar:hover .trustTrack{animation-play-state:paused}',
    '.trustTrack span{padding:0 18px;white-space:nowrap}.trustTrack i{color:#ffd166;font-style:normal}',
    '@keyframes trustMove{to{transform:translateX(50%)}}',
    '@media(prefers-reduced-motion:reduce){.trustTrack{animation:none}}',
    '.dailyOffer{margin:18px 0 6px;border-radius:30px;overflow:hidden;background:linear-gradient(135deg,#fff,#fff4f2);border:1px solid #f3d9d4;box-shadow:0 18px 44px #10182014;display:grid;grid-template-columns:1fr 1fr;align-items:stretch}',
    '.dailyOffer .doImg{position:relative;background:#fff;min-height:240px;display:grid;place-items:center;padding:18px}',
    '.dailyOffer .doImg img{max-width:100%;max-height:300px;object-fit:contain;transition:transform .5s ease}',
    '.dailyOffer:hover .doImg img{transform:scale(1.05) rotate(-1deg)}',
    '.dailyOffer .doBody{padding:26px;display:flex;flex-direction:column;justify-content:center;gap:10px}',
    '.dailyOffer .doKick{color:#c40010;font-weight:950;font-size:13px;letter-spacing:.02em}',
    '.dailyOffer h2{margin:0;font-size:clamp(20px,3vw,30px);line-height:1.45;font-weight:950}',
    '.dailyOffer .doPrice{font-weight:900;color:#43535f}',
    '.dailyOffer .doBtns{display:flex;gap:10px;flex-wrap:wrap;margin-top:6px}',
    '.dailyOffer .doBtns a{padding:12px 20px;border-radius:999px;font-weight:950;text-decoration:none}',
    '.dailyOffer .doView{background:#101820;color:#fff}',
    '@media(max-width:700px){.dailyOffer{grid-template-columns:1fr}.dailyOffer .doImg{min-height:200px}}',
    '.pimg img{transition:transform .45s ease}',
    '@media(hover:hover){.pcard:hover .pimg img{transform:scale(1.15) rotate(-2deg)}}',
    '.pcard:active .pimg img{transform:scale(1.11) rotate(-1deg)}',
    '.gmain{overflow:hidden}.gmain img{transition:transform .45s ease;cursor:zoom-in}',
    '.gmain img.zoomed{transform:scale(1.7);cursor:zoom-out}',
    '.imgSearchChip{margin-top:12px;display:inline-flex;align-items:center;gap:8px;padding:11px 18px;border-radius:999px;border:1px solid #10182022;background:#fff;font:inherit;font-weight:950;cursor:pointer;box-shadow:0 10px 26px #10182012}',
    '.imgModal{position:fixed;inset:0;z-index:9998;background:#101820b8;display:none;place-items:end center;padding:0}',
    '.imgModal.open{display:grid}',
    '.imgSheet{background:#fff;width:min(680px,100%);max-height:88vh;overflow:auto;border-radius:28px 28px 0 0;padding:24px}',
    '@media(min-width:700px){.imgModal{place-items:center;padding:20px}.imgSheet{border-radius:28px}}',
    '.imgSheet h2{margin:0 0 6px;font-size:22px;font-weight:950}',
    '.imgSheet p{color:#43535f;font-weight:700;line-height:1.8;margin:0 0 14px}',
    '.imgPick{display:block;text-align:center;padding:26px;border:2px dashed #10182033;border-radius:22px;font-weight:950;cursor:pointer;background:#fafbfc}',
    '.imgGrid{display:grid;grid-template-columns:repeat(3,1fr);gap:12px;margin-top:16px}',
    '@media(max-width:560px){.imgGrid{grid-template-columns:repeat(2,1fr)}}',
    '.imgCard{border:1px solid #10182014;border-radius:18px;padding:10px;text-align:center;background:#fff}',
    '.imgCard img{width:100%;height:110px;object-fit:contain}',
    '.imgCard b{display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;font-size:13.5px;line-height:1.5;margin:8px 0 4px}',
    '.imgCard span{font-size:12.5px;color:#43535f;font-weight:800}',
    '.imgCard a{display:block;margin-top:8px;padding:9px;border-radius:999px;background:#101820;color:#fff;text-decoration:none;font-weight:950;font-size:13px}',
    '.imgWa{display:block;text-align:center;margin-top:16px;padding:13px;border-radius:999px;background:#1faa55;color:#fff;text-decoration:none;font-weight:950}',
    '.imgClose{float:left;border:0;background:#1018200d;width:38px;height:38px;border-radius:50%;font-size:17px;cursor:pointer}',
    '.assistNudge{position:fixed;left:12px;right:auto;bottom:88px;z-index:9990;max-width:min(240px,calc(100vw - 90px));background:#fff;border:1px solid #10182014;border-radius:20px;box-shadow:0 18px 44px #1018202b;padding:14px 16px;padding-inline-start:40px;font-weight:800;line-height:1.7;animation:nudgeIn .45s ease}',
    '@keyframes nudgeIn{from{opacity:0;transform:translateY(12px)}to{opacity:1;transform:none}}',
    '.assistNudge a{display:inline-block;margin-top:9px;padding:9px 16px;border-radius:999px;background:#1faa55;color:#fff;text-decoration:none;font-weight:950}',
    '.assistNudge button{position:absolute;top:8px;inset-inline-start:8px;width:26px;height:26px;border-radius:50%;border:0;background:#1018200d;font-size:15px;cursor:pointer;color:#8a94a0}'
  ].join('\n');
  document.head.appendChild(css);

  /* ---------- 6) شريط الثقة المتحرك ---------- */
  function trustBar() {
    if ($('.trustBar')) return;
    var items = ['عدد أصلية ومستوردة', 'شحن لكل محافظات مصر', 'مقدم تأكيد الطلب 300 جنيه والباقي عند الاستلام', 'الدفع إنستاباي وفودافون كاش'];
    var half = items.map(function (t) { return '<span><i>✦</i> ' + esc(t) + '</span>'; }).join('');
    var bar = document.createElement('div');
    bar.className = 'trustBar';
    bar.setAttribute('aria-label', items.join('، '));
    bar.innerHTML = '<div class="trustTrack" aria-hidden="true">' + half + half + half + half + '</div>';
    var header = $('header.top') || $('header');
    if (header && header.parentNode) header.parentNode.insertBefore(bar, header.nextSibling);
    else document.body.insertBefore(bar, document.body.firstChild);
  }

  /* ---------- 5) عرض اليوم ---------- */
  function dailyOffer() {
    var app = $('#app');
    if (!app || $('.dailyOffer')) return;
    var h = location.hash || '';
    if (!(h === '' || h === '#' || h === '#/')) return;
    if (!app.children.length) return;
    catalog().then(function (list) {
      if ($('.dailyOffer') || !list.length) return;
      var pool = list.filter(function (p) { return imgId(p); });
      var featured = pool.filter(function (p) { return p.featured; });
      if (featured.length >= 7) pool = featured;
      if (!pool.length) return;
      var now = new Date();
      var day = Math.floor((now - new Date(now.getFullYear(), 0, 0)) / 864e5);
      var p = pool[(day * 7 + now.getFullYear()) % pool.length];
      var sec = document.createElement('section');
      sec.className = 'dailyOffer';
      sec.setAttribute('aria-label', 'عرض اليوم');
      sec.innerHTML =
        '<div class="doImg"><img src="' + esc(thumb(p)) + '" alt="' + esc(p.name) + '" onerror="this.src=\'/assets/products/' + encodeURIComponent(imgId(p)) + '.webp\'">' +
        '<span class="offerStamp" aria-hidden="true"><span class="ring"></span><span class="core">عرض</span></span></div>' +
        '<div class="doBody"><span class="doKick">⭐ عرض اليوم من الدولي</span>' +
        '<h2>' + esc(p.name) + '</h2>' +
        (p.brand ? '<span class="doPrice">' + esc(String(p.brand).toUpperCase()) + '</span>' : '') +
        '<span class="doPrice">' + esc(priceText(p)) + (priceNum(p.price) ? '' : ' — سعر العرض على واتساب') + '</span>' +
        '<div class="doBtns"><a class="doView" href="/product?id=' + p.id + '" onclick="event.preventDefault();location.hash=\'#/product/' + p.id + '\'">شوف المنتج</a></div></div>';
      var anchor = app.querySelector('.marquee') || app.querySelector('.promise');
      if (anchor) app.insertBefore(sec, anchor);
      else app.appendChild(sec);
    });
  }


  /* ---------- 4) صورة المنتج بتتحرك / تكبر ---------- */
  document.addEventListener('click', function (e) {
    var img = e.target.closest && e.target.closest('.gmain img');
    if (!img) return;
    var r = img.getBoundingClientRect();
    img.style.transformOrigin = ((e.clientX - r.left) / r.width * 100) + '% ' + ((e.clientY - r.top) / r.height * 100) + '%';
    img.classList.toggle('zoomed');
  });

  /* ---------- 2) المساعد يكلم العميل الأول ---------- */
  var nudgeTimer = null;
  function productIdHere() {
    var m = (location.hash || '').match(/#\/product\/(\d+)/);
    if (m) return m[1];
    if (/product\.html$/.test(location.pathname)) {
      var q = new URLSearchParams(location.search).get('id');
      if (q && /^\d+$/.test(q)) return q;
    }
    return null;
  }
  function armNudge() {
    clearTimeout(nudgeTimer);
    var id = productIdHere();
    if (!id) return;
    try { if (sessionStorage.getItem('dawly-nudge') === '1') return; } catch (e) {}
    nudgeTimer = setTimeout(function () {
      if (productIdHere() !== id || $('.assistNudge')) return;
      catalog().then(function (list) {
        var p = list.filter(function (x) { return String(x.id) === String(id); })[0];
        if (!p || $('.assistNudge')) return;
        try { sessionStorage.setItem('dawly-nudge', '1'); } catch (e) {}
        var box = document.createElement('div');
        box.className = 'assistNudge';
        box.innerHTML = '<button type="button" aria-label="اقفل">✕</button>' +
          'أهلًا بيك في الدولي 👋<br>محتاج تعرف سعر «' + esc(p.name) + '»؟' +
          '<br><a target="_blank" rel="noopener" href="' + waLink('أهلاً الدولي، عاوز أعرف سعر: ' + p.name + (p.barcode ? '\nالكود: ' + p.barcode : '') + '\n' + location.origin + '/product?id=' + p.id) + '">اسأل على واتساب</a>';
        box.querySelector('button').onclick = function () { box.remove(); };
        document.body.appendChild(box);
        setTimeout(function () { if (box.parentNode) box.remove(); }, 30000);
      });
    }, 25000);
  }

  /* ---------- 1) بحث بالصورة ---------- */
  function signature(img) {
    var S = 32, c = document.createElement('canvas'); c.width = S; c.height = S;
    var x = c.getContext('2d', { willReadFrequently: true });
    var side = Math.min(img.naturalWidth || img.width, img.naturalHeight || img.height);
    if (!side) return null;
    x.drawImage(img, (img.naturalWidth - side) / 2, (img.naturalHeight - side) / 2, side, side, 0, 0, S, S);
    var d;
    try { d = x.getImageData(0, 0, S, S).data; } catch (e) { return null; }
    var gray = new Float32Array(S * S), hist = new Float32Array(64), kept = 0;
    for (var i = 0; i < S * S; i++) {
      var r = d[i * 4], g = d[i * 4 + 1], b = d[i * 4 + 2];
      gray[i] = 0.299 * r + 0.587 * g + 0.114 * b;
      if (r > 242 && g > 242 && b > 242) continue; /* الخلفية البيضا بره الحساب */
      hist[((r >> 6) << 4) | ((g >> 6) << 2) | (b >> 6)]++; kept++;
    }
    if (kept) for (var j = 0; j < 64; j++) hist[j] /= kept;
    /* بصمة شكل 16×15 من فروق الإضاءة */
    var hash = [];
    for (var yy = 0; yy < 15; yy++) for (var xx = 0; xx < 15; xx++) {
      var a = gray[Math.floor(yy * S / 15) * S + Math.floor(xx * S / 16)];
      var bb = gray[Math.floor(yy * S / 15) * S + Math.floor((xx + 1) * S / 16)];
      hash.push(a > bb ? 1 : 0);
    }
    return { hash: hash, hist: hist, kept: kept / (S * S) };
  }
  function distance(a, b) {
    var hd = 0;
    for (var i = 0; i < a.hash.length; i++) if (a.hash[i] !== b.hash[i]) hd++;
    hd /= a.hash.length;
    var cd = 0;
    for (var j = 0; j < 64; j++) cd += Math.abs(a.hist[j] - b.hist[j]);
    return hd * 0.62 + (cd / 2) * 0.38;
  }
  var sigCache = {};
  function productSig(p) {
    if (sigCache[p.id]) return sigCache[p.id];
    sigCache[p.id] = new Promise(function (res) {
      var img = new Image();
      img.onload = function () { res(signature(img)); };
      img.onerror = function () { res(null); };
      img.src = thumb(p);
    });
    return sigCache[p.id];
  }
  function searchByImage(file, out) {
    out.innerHTML = '<p>بندور في الكتالوج على أقرب منتجات شبه صورتك…</p>';
    var url = URL.createObjectURL(file);
    var img = new Image();
    img.onload = function () {
      var mine = signature(img);
      if (!mine) { out.innerHTML = '<p>الصورة دي مقدرناش نقراها، جرّب صورة تانية أو ابعتها واتساب.</p>' + waPhotoBtn(file); return; }
      catalog().then(function (list) {
        var pool = list.filter(function (p) { return imgId(p); });
        var i = 0, scored = [];
        function next() {
          if (i >= pool.length) return finish();
          var batch = pool.slice(i, i + 14); i += 14;
          Promise.all(batch.map(function (p) {
            return productSig(p).then(function (s) { if (s) scored.push({ p: p, d: distance(mine, s) }); });
          })).then(next);
        }
        function finish() {
          scored.sort(function (a, b) { return a.d - b.d; });
          var top = scored.slice(0, 6);
          var weak = !top.length || top[0].d > 0.42;
          var html = '<p><b>أقرب منتجات شبه صورتك</b> — دي مقارنة بصرية تقريبية، مش تطابق أكيد. لو مش هو اللي بدور عليه ابعت الصورة واتساب وهنأكد لك.</p>';
          if (weak) html += '<p>النتيجة ضعيفة شوية، فالأضمن تبعت الصورة على واتساب.</p>';
          html += '<div class="imgGrid">' + top.map(function (s) {
            return '<div class="imgCard"><img loading="lazy" src="' + esc(thumb(s.p)) + '" alt="">' +
              '<b>' + esc(s.p.name) + '</b><span>' + esc(priceText(s.p)) + '</span>' +
              '<a href="/product?id=' + s.p.id + '">شوف المنتج</a></div>';
          }).join('') + '</div>' + waPhotoBtn(file);
          out.innerHTML = html;
          URL.revokeObjectURL(url);
        }
        next();
      });
    };
    img.onerror = function () { out.innerHTML = '<p>الصورة دي مقدرناش نقراها، جرّب صورة تانية أو ابعتها واتساب.</p>' + waPhotoBtn(file); };
    img.src = url;
  }
  function waPhotoBtn(file) {
    return '<a class="imgWa" href="#" data-wa-photo>ابعت الصورة على واتساب 01024787222</a>';
  }
  function openImageSearch() {
    var modal = $('.imgModal');
    if (!modal) {
      modal = document.createElement('div');
      modal.className = 'imgModal';
      modal.innerHTML = '<div class="imgSheet" role="dialog" aria-label="بحث بالصورة">' +
        '<button type="button" class="imgClose" aria-label="اقفل">✕</button>' +
        '<h2>📷 بحث بالصورة</h2><p>صوّر العدة أو ارفع صورتها، وهنوريك أقرب منتجات شبهها من كتالوج الدولي.</p>' +
        '<label class="imgPick">دوس هنا تصوّر أو تختار صورة<input type="file" accept="image/*" capture="environment" hidden></label>' +
        '<div class="imgOut"></div></div>';
      document.body.appendChild(modal);
      modal.querySelector('.imgClose').onclick = function () { modal.classList.remove('open'); };
      modal.addEventListener('click', function (e) { if (e.target === modal) modal.classList.remove('open'); });
      modal.querySelector('input[type=file]').addEventListener('change', function (e) {
        var f = e.target.files && e.target.files[0];
        if (f) searchByImage(f, modal.querySelector('.imgOut'));
      });
      modal.addEventListener('click', function (e) {
        var btn = e.target.closest && e.target.closest('[data-wa-photo]');
        if (!btn) return;
        e.preventDefault();
        var input = modal.querySelector('input[type=file]');
        var f = input.files && input.files[0];
        if (f && navigator.canShare && navigator.canShare({ files: [f] })) {
          navigator.share({ files: [f], text: 'أهلاً الدولي، بدور على العدة اللي في الصورة دي' }).catch(function () {});
        } else {
          window.open(waLink('أهلاً الدولي، بدور على عدة وهبعت صورتها هنا'), '_blank');
        }
      });
    }
    modal.classList.add('open');
  }
  function imageSearchChip() {
    if ($('.imgSearchChip')) return;
    var anchor = $('.heroSearch');
    var btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'imgSearchChip';
    btn.textContent = '📷 بحث بالصورة — صوّر العدة وهنلاقيها';
    btn.onclick = openImageSearch;
    if (anchor && anchor.parentNode) anchor.parentNode.insertBefore(btn, anchor.nextSibling);
  }
  window.aldawlyImageSearch = openImageSearch;

  /* ---------- تشغيل ومراقبة تغيّر الصفحة ---------- */
  var queued = false;
  function enhance() {
    trustBar();
    /* daily offer: home shows the assigned one only, no invented offer */
    imageSearchChip();
  }
  function queue() {
    if (queued) return; queued = true;
    setTimeout(function () { queued = false; enhance(); }, 250);
  }
  new MutationObserver(queue).observe(document.documentElement, { childList: true, subtree: true });
  addEventListener('hashchange', function () { queue(); armNudge(); });
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', function () { enhance(); armNudge(); });
  else { enhance(); armNudge(); }
})();

/* الدولي — زر واتساب عائم + شريط عروض متحرك + تنبيه سلة متروكة.
   العروض من تعيين محمود بس (offerSlot) ومن غير أسعار مخترعة. */
(function () {
  'use strict';
  if (window.__dawlyFeatures) return; window.__dawlyFeatures = 1;
  var WA = '201024787222';
  var esc = function (t) { return String(t == null ? '' : t).replace(/[&<>\"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '\"': '&quot;', "'": '&#39;' }[c]; }); };
  var route = function () { var m = (location.hash || '').match(/^#\/([a-z]+)/); return m ? m[1] : 'home'; };
  var isHome = function () { return route() === 'home' && (/home\.html$/.test(location.pathname) || location.pathname === '/'); };

  var css = document.createElement('style');
  css.id = 'dawly-features-css';
  css.textContent = [
    '.dawlyWaFloat{position:fixed;z-index:138;right:16px;left:auto;bottom:22px;width:52px;height:52px;border-radius:50%;background:#1faa55;color:#fff;display:grid;place-items:center;box-shadow:0 14px 32px rgba(20,120,60,.42);opacity:0;pointer-events:none;transform:translateY(8px) scale(.95);transition:opacity .3s ease,transform .3s ease;text-decoration:none}',
    '.dawlyWaFloat.show{opacity:1;pointer-events:auto;transform:none}',
    '.dawlyWaFloat svg{width:28px;height:28px;fill:#fff}',
    '.dawlyWaFloat:active{transform:scale(.94)}',
    '@media(max-width:900px){.dawlyWaFloat{right:10px;left:auto;bottom:calc(92px + env(safe-area-inset-bottom,0px));width:46px;height:46px}.dawlyWaFloat svg{width:25px;height:25px}}',
    '.offersTicker{overflow:hidden;background:linear-gradient(90deg,#8f0410,#e30613 55%,#b00510);color:#fff;font-weight:900;font-size:13.5px;border-radius:16px;margin:0 0 16px;-webkit-mask-image:linear-gradient(90deg,transparent,#000 4%,#000 96%,transparent);mask-image:linear-gradient(90deg,transparent,#000 4%,#000 96%,transparent)}',
    '.offersTickerTrack{display:flex;width:max-content;animation:offersTickerMove 30s linear infinite;padding:10px 0}',
    '.offersTicker:hover .offersTickerTrack,.offersTicker:focus-within .offersTickerTrack,.offersTicker:active .offersTickerTrack{animation-play-state:paused}',
    '.offersTicker a{color:#fff;text-decoration:none;padding:0 20px;white-space:nowrap}',
    '.offersTicker i{color:#ffd166;font-style:normal}',
    '@keyframes offersTickerMove{to{transform:translateX(50%)}}',
    '.cartNudge{position:fixed;z-index:137;inset-inline:12px;bottom:calc(150px + env(safe-area-inset-bottom,0px));max-width:430px;margin:0 auto;background:#101820;color:#fff;border-radius:20px;box-shadow:0 20px 46px rgba(16,24,32,.4);padding:14px 16px;display:flex;gap:12px;align-items:center;animation:nudgeIn .45s ease}',
    '@media(min-width:901px){.cartNudge{bottom:86px;right:16px;left:auto;margin:0}}',
    '.cartNudge b{display:block;font-size:15px;line-height:1.6}',
    '.cartNudge span{display:block;font-size:13px;opacity:.85;font-weight:700;line-height:1.6}',
    '.cartNudge .go{flex:none;background:#e30613;color:#fff;text-decoration:none;font-weight:950;padding:11px 16px;border-radius:999px}',
    '.cartNudge .x{flex:none;width:28px;height:28px;border-radius:50%;border:0;background:rgba(255,255,255,.14);color:#fff;cursor:pointer;font-size:14px}',
    '@media(prefers-reduced-motion:reduce){.offersTickerTrack{animation:none}.offersTicker{overflow-x:auto}.dawlyWaFloat,.cartNudge{transition:none;animation:none}}'
  ].join('\n');
  document.head.appendChild(css);

  /* ---------- 1) زر واتساب عائم ----------
     بيظهر بس بعد ما الشريط اللي فوق يختفي مع السكرول، وبيختفي في
     صفحة المنتج والسلة عشان واتساب ما يتكررش في نفس الصفحة. */
  var waBtn = document.createElement('a');
  waBtn.className = 'dawlyWaFloat';
  waBtn.href = 'https://wa.me/' + WA + '?text=' + encodeURIComponent('أهلاً الدولي، عاوز أستفسر عن منتج');
  waBtn.target = '_blank'; waBtn.rel = 'noopener';
  waBtn.setAttribute('aria-label', 'كلمنا على واتساب 01024787222');
  waBtn.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M17.5 14.4c-.3-.15-1.76-.87-2.03-.97-.27-.1-.47-.15-.67.15-.2.3-.77.97-.94 1.17-.17.2-.35.22-.65.07-.3-.15-1.25-.46-2.39-1.47-.88-.79-1.47-1.76-1.64-2.06-.17-.3-.02-.46.13-.61.13-.13.3-.35.45-.52.15-.17.2-.3.3-.5.1-.2.05-.37-.02-.52-.08-.15-.67-1.62-.92-2.22-.24-.58-.49-.5-.67-.51h-.57c-.2 0-.52.07-.8.35-.27.28-1.04 1.02-1.04 2.5 0 1.47 1.07 2.9 1.22 3.1.15.2 2.11 3.22 5.11 4.51.71.31 1.27.49 1.7.63.72.23 1.37.2 1.89.12.57-.09 1.76-.72 2.01-1.41.25-.7.25-1.29.17-1.41-.07-.13-.27-.2-.57-.35M12.04 21.79h-.01a9.87 9.87 0 0 1-5.03-1.38l-.36-.21-3.74.98 1-3.65-.24-.37a9.83 9.83 0 0 1-1.51-5.26c0-5.44 4.43-9.86 9.88-9.86a9.82 9.82 0 0 1 9.85 9.87c0 5.44-4.43 9.88-9.84 9.88m8.42-18.3A11.82 11.82 0 0 0 12.04 0C5.5 0 .16 5.34.16 11.9c0 2.1.55 4.14 1.59 5.95L.06 24l6.3-1.65a11.9 11.9 0 0 0 5.68 1.45h.01c6.55 0 11.89-5.34 11.89-11.9 0-3.18-1.24-6.16-3.48-8.41"/></svg>';
  document.body.appendChild(waBtn);
  function waVisibility() {
    var r = route();
    var legacyProduct = /\/product(\.html)?$/.test(location.pathname);
    var foot = document.querySelector('.foot,.footer');
    var footVisible = !!(foot && foot.getBoundingClientRect().top < window.innerHeight - 40);
    var barsShown = !document.body.classList.contains('dawly-bars-hidden');
    var headerWa = document.querySelector('.top .act.wa,.masthead .act.wa');
    var hide = r === 'product' || r === 'cart' || legacyProduct || footVisible ||
      (barsShown && headerWa && window.scrollY > 320) ||
      document.querySelector('.assistNudge') ||
      (document.querySelector('.modal') && getComputedStyle(document.querySelector('.modal')).display !== 'none' && document.querySelector('.modalBox') && document.querySelector('.modalBox').children.length);
    waBtn.classList.toggle('show', !hide && window.scrollY > 320);
  }
  addEventListener('scroll', waVisibility, { passive: true });
  addEventListener('hashchange', function () { setTimeout(waVisibility, 60); });
  setInterval(waVisibility, 1500);

  /* ---------- 2) شريط العروض المتحرك فوق الرئيسية ----------
     عروض محمود المعيّنة بس (عرض اليوم / عرض الأسبوع)، ولو مفيش
     عروض معيّنة الشريط ما يظهرش خالص. */
  var offersCache = null;
  function assignedOffers() {
    if (offersCache) return offersCache;
    offersCache = fetch('/products.json', { credentials: 'same-origin' })
      .then(function (r) { return r.json(); })
      .then(function (list) {
        return (Array.isArray(list) ? list : []).filter(function (p) {
          return p && !p.hiddenFromStore && p.availability !== 'unavailable' &&
            (p.offerSlot === 'day' || p.offerSlot === 'week') &&
            (!p.offerEndsAt || Date.parse(p.offerEndsAt) > Date.now());
        });
      })
      .catch(function () { return []; });
    return offersCache;
  }
  function priceOf(p) {
    var m = String(p.price == null ? '' : p.price).match(/\d[\d,]*(?:\.\d+)?/);
    if (!m) return null;
    var n = parseFloat(m[0].replace(/,/g, ''));
    return isFinite(n) && n > 0 ? n : null;
  }
  function ticker() {
    if (!isHome() || document.querySelector('.offersTicker')) return;
    var app = document.getElementById('app');
    if (!app || !app.children.length || app.querySelector('.loading')) return;
    assignedOffers().then(function (list) {
      if (!list.length || !isHome() || document.querySelector('.offersTicker')) return;
      var app2 = document.getElementById('app');
      if (!app2 || !app2.children.length) return;
      var items = list.map(function (p) {
        var price = priceOf(p);
        var pct = Math.max(0, Math.min(90, Number(p.discountPercent) || 0));
        var tail = price ? ' — EGP ' + Math.round(pct ? price * (1 - pct / 100) : price).toLocaleString('en-US') + (pct ? ' (خصم ' + pct + '٪)' : '')
                         : ' — سعر العرض على واتساب';
        return '<a href="#/product/' + p.id + '"><i>🔥</i> ' + (p.offerSlot === 'day' ? 'عرض اليوم' : 'عرض الأسبوع') + ': ' + esc(p.name) + esc(tail) + '</a>';
      }).join('');
      var bar = document.createElement('div');
      bar.className = 'offersTicker';
      bar.setAttribute('aria-label', 'عروض الدولي');
      bar.innerHTML = '<div class="offersTickerTrack">' + items + items + '</div>';
      app2.insertBefore(bar, app2.firstChild);
    });
  }

  /* ---------- 3) تنبيه السلة المتروكة ----------
     لو في منتجات في السلة والعميل ما كملش، نفكره مرة واحدة في
     الجلسة، وقفل التنبيه بيوقفه لحد ما السلة تتغير. */
  function cartCount() {
    try {
      var dev = localStorage.getItem('dawly_cart_device_v1');
      var raw = localStorage.getItem(dev ? 'dawly_cart_v3_' + dev : 'dawly_cart_v3_default');
      if (raw) {
        var arr = JSON.parse(raw);
        if (Array.isArray(arr)) return arr.reduce(function (a, l) { return a + (l && +l.qty > 0 ? +l.qty : 0); }, 0);
      }
      var c = JSON.parse(localStorage.getItem('dawly-modern-cart') || '{}');
      if (c && typeof c === 'object') return Object.keys(c).reduce(function (a, k) { return a + (+c[k] > 0 ? +c[k] : 0); }, 0);
    } catch (e) {}
    return 0;
  }
  function cartSig() {
    try {
      var dev = localStorage.getItem('dawly_cart_device_v1');
      return localStorage.getItem(dev ? 'dawly_cart_v3_' + dev : 'dawly_cart_v3_default') ||
             localStorage.getItem('dawly-modern-cart') || '';
    } catch (e) { return ''; }
  }
  var cartTimer = null;
  function armCartNudge() {
    clearTimeout(cartTimer);
    var count = cartCount();
    if (!count || route() === 'cart') return;
    var sig = cartSig();
    try {
      if (localStorage.getItem('dawly-cart-nudge-off') === sig) return;
      if (sessionStorage.getItem('dawly-cart-nudge') === sig) return;
    } catch (e) {}
    var last = 0;
    try { last = +localStorage.getItem('dawly_cart_last_updated_v1') || 0; } catch (e) {}
    var oldCart = last && (Date.now() - last > 2 * 60 * 60 * 1000);
    cartTimer = setTimeout(function () {
      if (!cartCount() || route() === 'cart' || document.querySelector('.cartNudge')) return;
      try { sessionStorage.setItem('dawly-cart-nudge', sig); } catch (e) {}
      var n = cartCount();
      var box = document.createElement('div');
      box.className = 'cartNudge';
      box.setAttribute('role', 'status');
      box.innerHTML = '<div style="flex:1;min-width:0"><b>🛒 سلتك مستنياك</b><span>في ' +
        (n === 1 ? 'منتج واحد' : n === 2 ? 'منتجان' : n + ' منتجات') +
        ' في السلة، كمّل طلبك بمقدم تأكيد الطلب والباقي عند الاستلام.</span></div>' +
        '<a class="go" href="#/cart">أكمل الطلب</a>' +
        '<button type="button" class="x" aria-label="اقفل التنبيه">✕</button>';
      box.querySelector('.x').onclick = function () {
        try { localStorage.setItem('dawly-cart-nudge-off', sig); } catch (e) {}
        box.remove();
      };
      box.querySelector('.go').onclick = function () { box.remove(); };
      document.body.appendChild(box);
      setTimeout(function () { if (box.parentNode) box.remove(); }, 45000);
    }, oldCart ? 5000 : 30000);
  }
  addEventListener('hashchange', function () {
    var old = document.querySelector('.cartNudge'); if (old && route() === 'cart') old.remove();
    setTimeout(function () { ticker(); armCartNudge(); }, 80);
  });
  addEventListener('storage', function () { armCartNudge(); });
  new MutationObserver(function () { ticker(); }).observe(document.getElementById('app') || document.body, { childList: true });
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', function () { ticker(); armCartNudge(); waVisibility(); });
  else { ticker(); armCartNudge(); waVisibility(); }
})();
