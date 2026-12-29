/* مساعد الدولي — شات العميل على الموقع.
   بيدور في كتالوج المنتجات الحقيقي (/products.json) وبيرد بالعربي المصري.
   مفيش أسعار مخترعة: السعر بيظهر بس لو متسجل رقم في الكتالوج،
   وغير كده «السعر عند الاستفسار» وتحويل لواتساب 01024787222. */
(function () {
  'use strict';
  var WA = '201024787222';
  var WA_DISPLAY = '01024787222';

  /* ---------- تطبيع وفهم الكلام ---------- */
  function norm(s) {
    return String(s || '').toLowerCase()
      .replace(/[٠-٩]/g, function (c) { return '٠١٢٣٤٥٦٧٨٩'.indexOf(c); })
      .replace(/[۰-۹]/g, function (c) { return '۰۱۲۳۴۵۶۷۸۹'.indexOf(c); })
      .replace(/[إأآ]/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي')
      .replace(/ؤ/g, 'و').replace(/ئ/g, 'ي')
      .replace(/ü/g, 'u').replace(/ä/g, 'a').replace(/ö/g, 'o').replace(/ß/g, 'ss')
      .replace(/[ً-ٰٟـ]/g, '')
      .replace(/[^a-z0-9؀-ۿ\/\.\- ]+/g, ' ')
      .replace(/\s+/g, ' ').trim();
  }
  var STOP = {};
  ('عاوز عايز عايزه بدور ادور دور على في من عندك عندكم عندكو عندي هل فيه فين ايه اي ' +
   'سعر بكام كام منتج اداه ادوات عده عدد حاجه حاجة لو سمحت ممكن اريد ابغى ابي ' +
   'the a an i want need looking for price how much is there do you have')
    .split(' ').forEach(function (w) { STOP[norm(w)] = 1; });
  /* كلمات العميل الشائعة ومقابلها في الكتالوج */
  var SYN = {
    'بوكليز': ['بوكليز', 'كاليبر'],
    'كاليبر': ['بوكليز', 'كاليبر'],
    'منجله': ['منجله', 'ملزمه'],
    'ملزمه': ['ملزمه', 'منجله'],
    'زراديه': ['بنس', 'زراديه'],
    'كماشه': ['بنس', 'كماشه'],
    'شنيور': ['مثقاب', 'شنيور', 'دريل'],
    'دريل': ['مثقاب', 'دريل'],
    'صاروخ': ['جلخ', 'قطع', 'اسطوانه'],
    'سوكت': ['لقم'],
    'لقمه': ['لقم'],
    'مفكات': ['مفك'],
    'مفاتيح': ['مفتاح'],
    'بنسات': ['بنس'],
    'فيرث': ['wurth'], 'ورث': ['wurth'], 'wuerth': ['wurth'],
    'كنيبكس': ['knipex'], 'هازت': ['hazet'], 'بوش': ['bosch'],
    'باهكو': ['bahco'], 'جيسيبا': ['gesipa'], 'ويرا': ['wera'],
    'ليزر': ['ليزر'],
    'هوا': ['هواء', 'هوائي'], 'هوائي': ['هواء'],
    'برشام': ['برشام'],
    'كبس': ['كبس'],
    'مواسير': ['مواسير', 'انابيب'],
    'كهربا': ['كهرباء'], 'كهرباء': ['كهرباء']
  };
  function tokens(q) {
    return norm(q).split(' ').filter(function (w) {
      return w.length >= 2 && !STOP[w];
    });
  }
  function expand(toks) {
    var out = [];
    toks.forEach(function (t) {
      out.push(t);
      (SYN[t] || []).forEach(function (s) { if (out.indexOf(s) < 0) out.push(s); });
      /* صيغ الجمع/المفرد البسيطة */
      if (t.length > 3 && /ات$/.test(t)) out.push(t.slice(0, -2));
      if (t.length > 3 && /ه$/.test(t)) out.push(t.slice(0, -1));
    });
    return out;
  }
  var GENERIC = {};
  'ماكينه ماكين جهاز طقم اداه ادا مجموعه مجموع وحده وحد قطعه قطع'.split(' ').forEach(function (w) { GENERIC[w] = 1; });
  function priceText(p) {
    var raw = p && p.price;
    var n = (typeof raw === 'number') ? raw : null;
    if (n == null && typeof raw === 'string') {
      var m = raw.replace(/,/g, '').match(/^\s*(\d+(?:\.\d+)?)\s*(جنيه|ج\.م|egp)?\s*$/i);
      if (m) n = parseFloat(m[1]);
    }
    if (n != null && isFinite(n) && n > 0) {
      return { priced: true, text: n.toLocaleString('ar-EG') + ' جنيه' };
    }
    return { priced: false, text: 'السعر عند الاستفسار' };
  }
  function searchProducts(catalog, query, limit) {
    var toks = tokens(query);
    if (!toks.length) return [];
    var ex = expand(toks);
    var qn = norm(query);
    var scored = [];
    (catalog || []).forEach(function (p) {
      if (!p || p.hiddenFromStore || p.availability === 'unavailable') return;
      var name = norm(p.name), brand = norm(p.brand),
          cat = norm((p.cat || '') + ' ' + (p.catGroup || '')),
          desc = norm((p.desc || '') + ' ' + (p.specs || '')),
          code = norm(p.barcode || '');
      var score = 0, strong = 0;
      if (code && qn.indexOf(code) >= 0) { score += 100; strong++; }
      ex.forEach(function (t) {
        var gen = !!GENERIC[t];
        if (name.indexOf(t) >= 0) { score += gen ? 3 : 10; if (!gen) strong++; }
        else if (brand && brand.indexOf(t) >= 0) { score += 8; strong++; }
        else if (cat.indexOf(t) >= 0) { score += gen ? 2 : 5; if (!gen) strong++; }
        else if (desc.indexOf(t) >= 0) { score += 2; }
      });
      /* كل كلمات العميل الأصلية موجودة في الاسم = تطابق أقوى */
      var allInName = toks.every(function (t) {
        return name.indexOf(t) >= 0 || (SYN[t] || []).some(function (s) { return name.indexOf(s) >= 0; });
      });
      if (allInName && toks.length > 1) score += 15;
      if (score > 0 && strong > 0) scored.push({ p: p, score: score });
    });
    scored.sort(function (a, b) { return b.score - a.score; });
    return scored.slice(0, limit || 4).map(function (x) { return x.p; });
  }
  function intent(q) {
    var s = ' ' + norm(q) + ' ';
    var has = function (arr) { return arr.some(function (w) { return s.indexOf(w) >= 0; }); };
    if (has(['شحن', 'توصيل', 'محافظه', 'محافظات', 'يوصل', 'هيوصل', 'بيوصل'])) return 'shipping';
    if (has(['دفع', 'ادفع', 'انستاباي', 'instapay', 'فودافون', 'vodafone', 'مقدم', 'عربون', 'كاش', 'تحويل', 'اقساط', 'تقسيط'])) return 'payment';
    if (has(['اطلب', 'طلب ازاي', 'اشتري', 'الشراء', 'اوردر', 'order'])) return 'order';
    if (has(['استرجاع', 'استبدال', 'ضمان', 'ارجع', 'رجوع'])) return 'returns';
    if (has(['عنوان', 'مكانكم', 'المحل فين', 'فين المحل', 'لوكيشن'])) return 'location';
    if (has(['سلام', 'اهلا', 'هاي', 'صباح', 'مساء', 'hello', 'hi '])) return 'greeting';
    if (has(['شكرا', 'متشكر', 'تسلم'])) return 'thanks';
    return 'product';
  }
  var ANSWERS = {
    shipping: 'الشحن لكل محافظات مصر 🚚 وبيوصل في حوالي 24 ساعة، وتكلفة الشحن حسب المحافظة وبتتأكد معاك على واتساب ' + WA_DISPLAY + ' قبل ما نأكد الطلب.',
    payment: 'الدفع متاح إنستاباي وفودافون كاش 💳\nمقدم تأكيد الطلب 300 جنيه، والباقي عند الاستلام. ولو حابب تدفع المبلغ كله مرة واحدة ده متاح بردو.\nتفاصيل التحويل بتوصلك على واتساب ' + WA_DISPLAY + ' وانت بتطلب.',
    order: 'تقدر تطلب بطريقتين 🛒\n1) من الموقع: حط المنتج في السلة وكمل خطوات الطلب.\n2) أو كلمنا واتساب ' + WA_DISPLAY + ' باسم المنتج واسمك وعنوانك ورقم موبايلك، واحنا نأكد معاك الطلب والشحن.',
    returns: 'تفاصيل الاسترجاع والضمان أكدها معانا على واتساب ' + WA_DISPLAY + ' قبل الطلب، عشان تاخد المعلومة الصح على المنتج اللي هتطلبه بالظبط.',
    location: 'كلمنا واتساب ' + WA_DISPLAY + ' وهنبعتلك كل التفاصيل، والشحن متاح لكل محافظات مصر 🚚',
    greeting: 'أهلاً بيك في الدولي 👋 أنا مساعد المحل، قولي بدور على عدة إيه وأنا أجيبهالك من منتجاتنا.',
    thanks: 'العفو، تحت أمرك في أي وقت 🙏 لو احتجت أي عدة تانية أنا موجود.'
  };

  /* للتجربة في Node من غير متصفح */
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = { norm: norm, tokens: tokens, searchProducts: searchProducts, intent: intent, priceText: priceText, ANSWERS: ANSWERS };
  }
  if (typeof document === 'undefined') return;
  if (/admin|panel|login/.test(location.pathname)) return;
  if (document.getElementById('dawlyAsstBtn')) return;

  /* ---------- الشكل ---------- */
  var css = document.createElement('style');
  css.textContent = [
    '#dawlyAsstBtn{position:fixed;z-index:139;bottom:22px;inset-inline-start:22px;display:flex;align-items:center;gap:9px;',
    'padding:13px 18px;border:0;border-radius:999px;cursor:pointer;color:#fff;font:900 15px/1 Tahoma,Arial,sans-serif;',
    'background:linear-gradient(135deg,#c20e1c,#8f0a15);box-shadow:0 14px 34px rgba(20,10,10,.35)}',
    '#dawlyAsstBtn svg{width:22px;height:22px;fill:none;stroke:#fff;stroke-width:2;stroke-linecap:round;stroke-linejoin:round}',
    '#dawlyAsstBtn .dot{width:9px;height:9px;border-radius:50%;background:#35d07f;box-shadow:0 0 0 3px rgba(53,208,127,.25)}',
    '#dawlyAsst{position:fixed;z-index:140;bottom:88px;inset-inline-start:22px;width:min(384px,calc(100vw - 24px));',
    'height:min(560px,calc(100dvh - 120px));display:none;flex-direction:column;overflow:hidden;border-radius:22px;',
    'background:#101820;color:#eef3f7;border:1px solid rgba(255,255,255,.14);box-shadow:0 28px 70px rgba(0,0,0,.5);',
    'font-family:Tahoma,Arial,sans-serif;direction:rtl;text-align:right}',
    '#dawlyAsst.open{display:flex}',
    '#dawlyAsst *{box-sizing:border-box;-webkit-user-select:text;user-select:text}',
    '.daHead{display:flex;align-items:center;gap:11px;padding:14px 16px;background:linear-gradient(135deg,#2a0d10,#101820);border-bottom:1px solid rgba(255,255,255,.1)}',
    '.daAvatar{flex:0 0 auto;width:42px;height:42px;border-radius:50%;display:grid;place-items:center;background:linear-gradient(135deg,#c20e1c,#8f0a15);font-size:21px}',
    '.daHead b{display:block;font-size:16px}.daHead small{color:#a9bcc9;font-size:12px;font-weight:700}',
    '.daClose{margin-inline-start:auto;border:0;background:rgba(255,255,255,.1);color:#fff;width:34px;height:34px;border-radius:50%;font-size:17px;cursor:pointer}',
    '.daMsgs{flex:1;overflow-y:auto;padding:14px;display:flex;flex-direction:column;gap:10px;background:#0c1219}',
    '.daMsg{max-width:88%;padding:10px 13px;border-radius:16px;font-size:14px;font-weight:700;line-height:1.75;white-space:pre-line;word-break:break-word}',
    '.daMsg.bot{align-self:flex-start;background:#1a2531;border:1px solid rgba(255,255,255,.08);border-bottom-inline-start-radius:5px}',
    '.daMsg.me{align-self:flex-end;background:linear-gradient(135deg,#c20e1c,#8f0a15);color:#fff;border-bottom-inline-end-radius:5px}',
    '.daCard{display:flex;gap:11px;align-self:flex-start;width:94%;padding:10px;border-radius:16px;background:#fff;color:#14202c;text-decoration:none}',
    '.daCard img{flex:0 0 auto;width:72px;height:72px;object-fit:contain;border-radius:11px;background:#f4f6f8}',
    '.daCard .noimg{flex:0 0 auto;width:72px;height:72px;display:grid;place-items:center;border-radius:11px;background:#f4f6f8;font-size:28px}',
    '.daCard b{display:block;font-size:13.5px;line-height:1.55}',
    '.daCard small{display:block;color:#63707c;font-size:11.5px;font-weight:800;margin-top:2px}',
    '.daCard .pr{display:block;color:#b30d1a;font-size:13px;font-weight:950;margin-top:4px}',
    '.daCard .acts{display:flex;gap:7px;margin-top:8px}',
    '.daCard .acts a{flex:1;text-align:center;padding:8px 6px;border-radius:10px;font-size:12px;font-weight:950;text-decoration:none}',
    '.daCard .acts .view{background:#14202c;color:#fff}.daCard .acts .ask{background:#1f9d55;color:#fff}',
    '.daChips{display:flex;flex-wrap:wrap;gap:7px;padding:10px 12px 2px;background:#0c1219}',
    '.daChips button{border:1px solid rgba(255,255,255,.18);background:#1a2531;color:#eef3f7;border-radius:999px;padding:8px 13px;font:900 12.5px Tahoma,Arial,sans-serif;cursor:pointer}',
    '.daFoot{padding:10px 12px 12px;background:#101820;border-top:1px solid rgba(255,255,255,.1)}',
    '.daWa{display:block;text-align:center;margin-bottom:9px;padding:11px;border-radius:13px;background:#1f9d55;color:#fff;font-size:14px;font-weight:950;text-decoration:none}',
    '.daRow{display:flex;gap:8px}',
    '.daRow input{flex:1;min-width:0;border:1px solid rgba(255,255,255,.18);background:#0c1219;color:#fff;border-radius:13px;padding:12px 13px;font:700 14px Tahoma,Arial,sans-serif;outline:none}',
    '.daRow input:focus{border-color:#c20e1c}',
    '.daRow button{flex:0 0 auto;border:0;border-radius:13px;padding:0 18px;background:linear-gradient(135deg,#c20e1c,#8f0a15);color:#fff;font:950 14px Tahoma,Arial,sans-serif;cursor:pointer}',
    '.daTyping{align-self:flex-start;color:#a9bcc9;font-size:13px;font-weight:800;padding:4px 8px}',
    '@media(max-width:900px){#dawlyAsstBtn{bottom:96px;inset-inline-start:14px;padding:12px 16px}',
    '#dawlyAsst{bottom:160px;inset-inline-start:12px;height:min(520px,calc(100dvh - 182px))}}'
  ].join('');
  document.head.appendChild(css);

  var btn = document.createElement('button');
  btn.id = 'dawlyAsstBtn';
  btn.type = 'button';
  btn.setAttribute('aria-label', 'مساعد الدولي — اسأل عن منتج');
  btn.innerHTML = '<svg viewBox="0 0 24 24"><path d="M21 11.5a8.5 8.5 0 0 1-12.4 7.5L3 21l2-5.4A8.5 8.5 0 1 1 21 11.5z"/></svg>' +
    '<span>مساعد الدولي</span><span class="dot"></span>';

  var box = document.createElement('section');
  box.id = 'dawlyAsst';
  box.setAttribute('aria-label', 'شات مساعد الدولي');
  box.innerHTML =
    '<div class="daHead"><span class="daAvatar">🤖</span>' +
    '<span><b>مساعد الدولي</b><small>بيساعدك تلاقي عدتك وتطلب</small></span>' +
    '<button type="button" class="daClose" aria-label="اقفل الشات">✕</button></div>' +
    '<div class="daMsgs" id="daMsgs"></div>' +
    '<div class="daChips">' +
      '<button type="button" data-q="بدور على منتج">بدور على منتج</button>' +
      '<button type="button" data-q="الشحن بكام">الشحن بكام</button>' +
      '<button type="button" data-q="الدفع إزاي">الدفع إزاي</button>' +
      '<button type="button" data-q="أطلب إزاي">أطلب إزاي</button>' +
    '</div>' +
    '<div class="daFoot">' +
      '<a class="daWa" target="_blank" rel="noopener" href="https://wa.me/' + WA + '?text=' +
        encodeURIComponent('أهلاً الدولي، عاوز أستفسر عن منتج') + '">كلمنا واتساب ' + WA_DISPLAY + '</a>' +
      '<div class="daRow"><input id="daInput" type="text" placeholder="اكتب اسم العدة أو سؤالك…" aria-label="اكتب سؤالك">' +
      '<button type="button" id="daSend">ابعت</button></div>' +
    '</div>';
  document.body.appendChild(btn);
  document.body.appendChild(box);

  var msgs = box.querySelector('#daMsgs');
  var input = box.querySelector('#daInput');
  var greeted = false, catalog = null, catalogLoading = null;

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function scrollDown() { msgs.scrollTop = msgs.scrollHeight; }
  function addMsg(text, who) {
    var d = document.createElement('div');
    d.className = 'daMsg ' + (who || 'bot');
    d.textContent = text;
    msgs.appendChild(d); scrollDown();
    return d;
  }
  function loadCatalog() {
    if (catalog) return Promise.resolve(catalog);
    if (!catalogLoading) {
      catalogLoading = fetch('/products.json')
        .then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); })
        .then(function (d) { catalog = Array.isArray(d) ? d : (d.products || []); return catalog; })
        .catch(function () { catalogLoading = null; return []; });
    }
    return catalogLoading;
  }
  function productCard(p) {
    var imgId = p.imageId || (Array.isArray(p.imageIds) && p.imageIds[0]) || '';
    var thumb = imgId ? '/assets/products/thumbs/' + encodeURIComponent(imgId) + '.webp' : '';
    var full = imgId ? '/assets/products/' + encodeURIComponent(imgId) + '.webp' : '';
    var link = '/product?id=' + encodeURIComponent(p.id);
    var pr = priceText(p);
    var waText = 'أهلاً الدولي، عاوز أستفسر عن: ' + p.name +
      (p.barcode ? ' (' + p.barcode + ')' : '') + '\n' + location.origin + link;
    var card = document.createElement('div');
    card.className = 'daCard';
    card.innerHTML =
      (thumb ? '<img loading="lazy" alt="" src="' + thumb + '" onerror="this.onerror=null;this.src=\'' + full + '\'">'
             : '<span class="noimg">🔧</span>') +
      '<span style="flex:1;min-width:0"><b>' + esc(p.name) + '</b>' +
      '<small>' + esc([p.brand, p.cat].filter(Boolean).join(' · ')) + '</small>' +
      '<span class="pr">' + esc(pr.text) + '</span>' +
      '<span class="acts"><a class="view" href="' + link + '">شوف المنتج</a>' +
      '<a class="ask" target="_blank" rel="noopener" href="https://wa.me/' + WA + '?text=' +
        encodeURIComponent(waText) + '">اسأل واتساب</a></span></span>';
    msgs.appendChild(card); scrollDown();
  }
  function reply(text) {
    var q = String(text || '').trim();
    if (!q) return;
    addMsg(q, 'me');
    var typing = document.createElement('div');
    typing.className = 'daTyping';
    typing.textContent = 'المساعد بيكتب…';
    msgs.appendChild(typing); scrollDown();
    var done = function (fn) {
      setTimeout(function () { typing.remove(); fn(); scrollDown(); }, 380);
    };
    if (norm(q) === norm('بدور على منتج')) {
      done(function () {
        addMsg('قولي اسم العدة أو الماركة اللي بدور عليها، زي «مفكات WÜRTH» أو «متر ليزر» أو «بنسة KNIPEX»، وأنا أجيبها لك من منتجاتنا على طول 🔧');
        input.focus();
      });
      return;
    }
    var it = intent(q);
    var toks = tokens(q);
    /* سؤال عام معروف ومن غير اسم منتج */
    if (it !== 'product' && toks.length <= 3) {
      done(function () { addMsg(ANSWERS[it]); });
      return;
    }
    loadCatalog().then(function (cat) {
      var found = searchProducts(cat, q, 4);
      done(function () {
        if (found.length) {
          var anyPriced = found.some(function (p) { return priceText(p).priced; });
          addMsg(found.length === 1
            ? 'لقيت لك ده عندنا 👇'
            : 'لقيت لك ' + found.length + ' منتجات قريبة من طلبك 👇');
          found.forEach(productCard);
          if (!anyPriced) {
            addMsg('السعر عند الاستفسار، دوس «اسأل واتساب» على المنتج اللي يعجبك وهنرد عليك بالسعر والتوفر على طول 📲');
          }
        } else if (it !== 'product') {
          addMsg(ANSWERS[it]);
        } else {
          addMsg('مش لاقي منتج بالاسم ده عندنا دلوقتي 🙏 جرّب تكتب اسم العدة أو الماركة بشكل تاني، أو كلمنا واتساب ' +
            WA_DISPLAY + ' وابعتلنا اسمها أو صورتها وهنساعدك على طول.');
        }
      });
    });
  }
  function openBox() {
    box.classList.add('open');
    loadCatalog();
    if (!greeted) {
      greeted = true;
      addMsg('أهلاً بيك في الدولي 👋\nأنا مساعد المحل، قولي بدور على عدة إيه أو اسألني عن الشحن والدفع والطلب، وأنا أرد عليك على طول.');
    }
    setTimeout(function () { input.focus(); }, 60);
  }
  btn.addEventListener('click', function () {
    if (box.classList.contains('open')) box.classList.remove('open');
    else openBox();
  });
  box.querySelector('.daClose').addEventListener('click', function () { box.classList.remove('open'); });
  box.querySelector('#daSend').addEventListener('click', function () {
    var v = input.value; input.value = ''; reply(v);
  });
  input.addEventListener('keydown', function (e) {
    if (e.key === 'Enter') { var v = input.value; input.value = ''; reply(v); }
  });
  box.querySelectorAll('.daChips button').forEach(function (b) {
    b.addEventListener('click', function () { reply(b.getAttribute('data-q')); });
  });
})();
