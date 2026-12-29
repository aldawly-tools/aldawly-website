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
    '.trustBar{overflow:hidden;background:linear-gradient(90deg,#101820,#1d2a36);color:#fff;font-weight:800;font-size:13.5px}',
    '.trustTrack{display:flex;gap:0;width:max-content;animation:trustMove 36s linear infinite;padding:9px 0}',
    '.trustBar:hover .trustTrack{animation-play-state:paused}',
    '.trustTrack span{padding:0 26px;white-space:nowrap}.trustTrack i{color:#ffd166;font-style:normal}',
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
    '.dailyOffer .doOrder{background:#1faa55;color:#fff}.dailyOffer .doView{background:#101820;color:#fff}',
    '@media(max-width:700px){.dailyOffer{grid-template-columns:1fr}.dailyOffer .doImg{min-height:200px}}',
    '.quickOrderBtn{display:block;width:100%;margin-top:9px;padding:10px;border:0;border-radius:999px;background:#1faa55;color:#fff;font:inherit;font-weight:950;cursor:pointer}',
    '.quickOrderBtn:active{transform:scale(.98)}',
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
    '.assistNudge{position:fixed;inset-inline-end:12px;bottom:92px;z-index:9990;max-width:min(240px,calc(100vw - 90px));background:#fff;border:1px solid #10182014;border-radius:20px;box-shadow:0 18px 44px #1018202b;padding:14px 16px;padding-inline-start:40px;font-weight:800;line-height:1.7;animation:nudgeIn .45s ease}',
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
        '<span class="offerStamp" aria-hidden="true"><span class="ring"></span><span class="core">OFFER</span></span></div>' +
        '<div class="doBody"><span class="doKick">⭐ عرض اليوم من الدولي</span>' +
        '<h2>' + esc(p.name) + '</h2>' +
        (p.brand ? '<span class="doPrice">' + esc(String(p.brand).toUpperCase()) + '</span>' : '') +
        '<span class="doPrice">' + esc(priceText(p)) + (priceNum(p.price) ? '' : ' — سعر العرض على واتساب') + '</span>' +
        '<div class="doBtns"><a class="doOrder" target="_blank" rel="noopener" href="' + waLink(orderText(p)) + '">اطلب دلوقتي</a>' +
        '<a class="doView" href="/product?id=' + p.id + '" onclick="event.preventDefault();location.hash=\'#/product/' + p.id + '\'">شوف المنتج</a></div></div>';
      app.insertBefore(sec, app.firstChild);
    });
  }

  /* ---------- 3) طلب سريع بدوسة ---------- */
  function quickOrder() {
    catalog().then(function (list) {
      var byId = {};
      list.forEach(function (p) { byId[p.id] = p; });
      $$('.pcard').forEach(function (card) {
        if (card.querySelector('.quickOrderBtn')) return;
        var fav = card.querySelector('[data-fav]');
        var body = card.querySelector('.pbody');
        if (!fav || !body) return;
        var p = byId[fav.getAttribute('data-fav')];
        if (!p) return;
        var a = document.createElement('a');
        a.className = 'quickOrderBtn';
        a.target = '_blank'; a.rel = 'noopener';
        a.href = waLink(orderText(p));
        a.textContent = 'اطلب دلوقتي على واتساب';
        a.style.textDecoration = 'none'; a.style.textAlign = 'center';
        body.appendChild(a);
      });
      /* صفحة المنتج والمعاينة السريعة */
      $$('.dbtns').forEach(function (row) {
        if (row.querySelector('.quickOrderBtn')) return;
        var add = row.querySelector('[onclick*="addCart"]');
        var m = add && String(add.getAttribute('onclick')).match(/addCart\(event,(\d+)/);
        if (!m) return;
        var p = byId[m[1]];
        if (!p) return;
        var a = document.createElement('a');
        a.className = 'btn green quickOrderBtn';
        a.style.width = 'auto'; a.style.marginTop = '0';
        a.target = '_blank'; a.rel = 'noopener';
        a.href = waLink(orderText(p));
        a.textContent = 'اطلب دلوقتي';
        row.appendChild(a);
      });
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
    dailyOffer();
    quickOrder();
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
