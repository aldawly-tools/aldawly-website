/* تقرير الأسعار — الدولي
   ---------------------------------------------------------------------------
   بيجاوب على سؤال واحد لكل صنف: «المفروض يتباع بكام؟» — التكلفة ÷ (1 − الهامش)،
   مقرّبة لفوق بخطوات زي تقرير التكلفة اللي اتعمل قبل كده. وبعدين يقول: سعره
   الحالى أقل من المفروض ولا لأ، وقبل كده: أقل من التكلفة نفسها ولا لأ.

   من فين بيجى كل رقم:
   - الأصناف وأسعارها: /api/catalog، نفس اللي المتجر بيبيعه بيه دلوقتى.
   - التكاليف: مستند Firestore اسمه storeMeta/costs. قواعد Firestore بتسمح
     للإدارة بس تقراه أو تكتبه، فالتكلفة عمرها ما بتوصل لمتصفح زائر ولا بتتحفظ
     فى الريبو (الريبو عام). كل تعديل من هنا بيتحفظ هناك على طول.
   - التكلفة التقديرية بتفضل متعلّمة «تقديري» لحد ما يكتب رقمه بنفسه.
   --------------------------------------------------------------------------- */
(function () {
  "use strict";

  var ADMIN_EMAILS = ["elgoharemahmoud@gmail.com", "ahmedelgohare90@gmail.com"];
  var ADMIN_LOGIN_EMAIL = "elgoharemahmoud@gmail.com";
  var PANEL_APP_NAME = "aldawly-panel";
  var MARGINS = [14, 10, 20];
  var COST_SOURCE = "18 سعر براند رسمي + باقي الأصناف تقديري - أقل سعر سوق، بدون شحن وجمارك 24-12-2026";
  var MARKET_SEED_VERSION = "2026-12-24-official-plus-market";
  /* 228 صنف: 18 بسعر البراند الرسمي العلني (OFFICIAL_SEED_IDS) والباقي بأقل سعر سوق أوروبي
     تقديري بعد مراجعة النوع/المقاس، بالجنيه بدون شحن/جمارك. مش تكلفة المحل الحقيقية.
     بتتزرع مرة واحدة عند دخول الإدارة في الأصناف اللي تكلفتها فاضية أو تقديرية بس،
     وأي رقم كتبه صاحب المحل بنفسه ما بيتلعبش فيه. */
  var MARKET_SEED = {"1":23017,"8":3748,"15":6055,"21":67722,"29":1068,"43":3551,"49":1483,"56":1920,"63":8199,"69":2807,"76":1073,"82":4764,"96":10081,"102":2548,"108":13272,"114":5543,"120":1324,"127":3806,"135":4728,"144":235,"150":958,"156":1727,"163":10380,"169":625,"177":4786,"184":20781,"190":17070,"196":25864,"202":8340,"208":10265,"215":3279,"221":1473,"233":54729,"240":1580,"246":21912,"252":14994,"258":1032,"3":23067,"9":2016,"16":2016,"24":12087,"30":7324,"36":2685,"44":8191,"50":3321,"57":559,"64":4602,"83":474,"90":2555,"97":807,"103":2201,"115":11529,"121":9170,"128":2034,"136":12978,"145":15084,"157":6012,"164":2117,"172":2698,"178":3339,"185":1730,"191":98690,"197":1206,"203":10682,"209":6205,"216":25915,"222":2882,"228":1915,"234":4502,"241":1153,"247":1480,"253":15084,"259":10834,"4":15398,"11":3183,"17":1237,"25":1638,"31":4499,"37":10415,"45":1339,"51":1148,"58":2216,"65":7875,"72":7287,"78":15859,"84":3458,"91":4941,"98":540,"104":864,"110":4369,"116":1975,"122":13033,"131":804,"138":634,"146":3403,"152":682,"159":1369,"165":5228,"173":3633,"179":715,"186":916,"192":1237,"198":1844,"204":622,"210":4369,"217":1020,"229":3290,"236":1674,"242":3325,"248":797,"260":855,"266":6577,"5":640,"18":4717,"26":3026,"32":3655,"38":2595,"46":11676,"52":1495,"59":5931,"66":1661,"73":760,"79":3281,"85":4382,"93":11420,"99":2254,"105":3460,"117":1986,"123":12720,"132":4371,"139":984,"147":29179,"153":1089,"160":1915,"166":1621,"174":3378,"180":621,"187":3979,"193":4269,"199":7411,"205":8068,"211":3343,"218":3501,"230":3988,"237":1326,"243":413,"249":1492,"255":3080,"261":7082,"267":13398,"6":8099,"13":12122,"19":1036,"27":98690,"33":2491,"40":1084,"47":50893,"53":4961,"60":5731,"67":35370,"74":4412,"80":5029,"86":824,"94":40738,"100":4498,"106":5244,"112":3333,"118":15344,"125":1305,"133":966,"140":1435,"148":4954,"154":4322,"161":8068,"167":1297,"175":623,"182":8987,"194":749,"200":2808,"206":7983,"212":2998,"219":10092,"225":1116,"231":2416,"238":768,"244":2015,"250":7499,"256":4325,"262":2710,"7":2284,"14":1839,"20":817,"28":4611,"34":51115,"41":6224,"48":6281,"54":1609,"62":2503,"68":1900,"75":1521,"81":10841,"87":27104,"95":1441,"101":26068,"107":2414,"113":1188,"119":6281,"126":3101,"134":1713,"141":2421,"155":5212,"162":3953,"168":836,"176":8997,"183":4035,"189":4642,"195":5720,"201":1268,"207":7042,"213":4563,"220":5104,"226":17529,"232":5075,"239":2203,"245":3056,"251":1210,"257":917,"263":918};
  var OFFICIAL_SEED_IDS = ["7", "20", "21", "27", "41", "47", "48", "60", "78", "101", "108", "119", "141", "146", "191", "196", "197", "226"];
  /* 16 صنف نوعها مش مؤكد: تتشال تكلفتها التقديرية القديمة وتتساب فاضية لحد تأكيد النوع. */
  var MARKET_SEED_BLANK = ["35", "88", "227", "264", "70", "77", "109", "151", "265", "223", "254", "12", "111", "224", "188", "149"];
  var COSTS_PATH = ["storeMeta", "costs"];

  var state = {
    user: null,
    authReady: false,
    products: [],
    costs: {},
    estimated: {},
    official: {},
    costsUpdatedAt: null,
    margin: 14,
    filter: "all",
    group: "product",
    expanded: {},
    q: "",
    staticIds: {},
    ready: false,
    error: "",
    saveState: ""
  };

  var app = null, auth = null, db = null;
  var fb = {};

  /* ---------------- helpers ---------------- */

  function $(id) { return document.getElementById(id); }

  function esc(value) {
    return String(value == null ? "" : value)
      .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function money(n) {
    if (n == null || !isFinite(n)) return "—";
    if (window.DawlyPrice && window.DawlyPrice.money) return window.DawlyPrice.money(n);
    return new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 }).format(Math.round(n));
  }

  var AR_DIGITS = "٠١٢٣٤٥٦٧٨٩";
  var FA_DIGITS = "۰۱۲۳۴۵۶۷۸۹";

  function toLatin(value) {
    return String(value == null ? "" : value)
      .replace(/[٠-٩]/g, function (d) { return String(AR_DIGITS.indexOf(d)); })
      .replace(/[۰-۹]/g, function (d) { return String(FA_DIGITS.indexOf(d)); });
  }

  /* A price in the catalogue is text: "4,950", or "استفسار" for a product he quotes by hand.
     Only a real number can be compared with a cost. */
  function parseMoney(value) {
    if (value == null) return null;
    var text = toLatin(value).trim();
    if (!text || text.indexOf("استفسار") >= 0) return null;
    var match = text.replace(/,/g, "").match(/-?\d+(\.\d+)?/);
    if (!match) return null;
    var n = parseFloat(match[0]);
    return isFinite(n) ? n : null;
  }

  /* Same rule as the cost report and the phone app: cost ÷ (1 − margin), rounded up to the
     next 25 / 50 / 100 / 250 so the price lands on a number he can say out loud. */
  function recommend(cost, margin) {
    var raw = cost / (1 - margin / 100);
    var step = raw < 3000 ? 25 : raw < 10000 ? 50 : raw < 50000 ? 100 : 250;
    return Math.ceil(raw / step) * step;
  }

  function marginPct(sell, cost) {
    if (!sell) return null;
    return (sell - cost) / sell * 100;
  }

  var AR_MAP = { "أ": "ا", "إ": "ا", "آ": "ا", "ٱ": "ا", "ة": "ه", "ى": "ي", "ئ": "ي", "ؤ": "و" };
  function norm(value) {
    return toLatin(String(value == null ? "" : value))
      .replace(/[\u064B-\u0652\u0670\u0640]/g, "")
      .replace(/[أإآٱةىئؤ]/g, function (ch) { return AR_MAP[ch] || ch; })
      .replace(/ü/g, "u").replace(/ö/g, "o").replace(/ä/g, "a").replace(/é/g, "e")
      .toLowerCase().replace(/[^a-z0-9\u0600-\u06FF ]+/g, " ")
      .replace(/\s+/g, " ").trim();
  }

  function brandName(raw) {
    var text = String(raw == null ? "" : raw).replace(/[()]/g, "").trim();
    if (!text) return "بدون ماركة";
    /* wurth and WÜRTH are the same brand, and splitting them split his biggest brand across
       two rows in the report. */
    var key = norm(text);
    if (key === "wurth" || key === "wuerth" || key === "ورث" || key === "ويرث") return "WÜRTH";
    if (key === "knipex") return "KNIPEX";
    if (key === "bosch") return "BOSCH";
    if (key === "gesipa") return "GESIPA";
    if (key === "hazet") return "HAZET";
    if (key === "koken") return "KOKEN";
    if (key === "wera") return "WERA";
    if (key === "bahco") return "BAHCO";
    if (key === "beta") return "BETA";
    if (key === "usag") return "USAG";
    if (key === "elora") return "ELORA";
    if (key === "riss") return "RISS";
    if (key === "normex") return "NORMEX";
    if (key === "modeco") return "MODECO";
    if (key === "ozito") return "OZITO";
    if (key === "lux tools" || key === "lux") return "LUX TOOLS";
    if (key === "t&e tools" || key === "t e tools" || key === "te tools") return "T&E TOOLS";
    return text;
  }

  function toast(message, kind) {
    var el = $("toast");
    if (!el) return;
    el.textContent = message;
    el.className = "toast show" + (kind ? " " + kind : "");
    clearTimeout(toast.timer);
    toast.timer = setTimeout(function () { el.className = "toast"; }, 2600);
  }

  function syncDot(kind) {
    var dot = $("syncDot");
    if (!dot) return;
    dot.className = "syncedot" + (kind ? " " + kind : "");
    dot.title = kind === "err" ? "مشكلة في التحميل أو الحفظ" : kind === "ok" ? "متزامن" : "جارٍ التحميل";
  }

  function stamp(value) {
    if (!value) return "";
    var date = value instanceof Date ? value : (value.toDate ? value.toDate() : new Date(value));
    if (!date || isNaN(date.getTime())) return "";
    function two(n) { return n < 10 ? "0" + n : String(n); }
    return two(date.getDate()) + "/" + two(date.getMonth() + 1) + " · " +
      two(date.getHours()) + ":" + two(date.getMinutes());
  }

  function todayStamp() {
    var d = new Date();
    function two(n) { return n < 10 ? "0" + n : String(n); }
    return d.getFullYear() + "-" + two(d.getMonth() + 1) + "-" + two(d.getDate());
  }

  /* صورة المنتج من كتالوج الموقع نفسه، زي لوحة الإدارة بالظبط: الصورة الثابتة
     تحت /assets/products/ لو موجودة في الفهرس، وإلا من وكيل الصور. والمنتج اللي
     من غير صورة بيظهر مكانه فاضي بسيط. */
  var PLACEHOLDER = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" width="128" height="128"><rect width="128" height="128" fill="#f1efeb"/><path d="M42 84l18-22 14 16 10-12 16 18z" fill="#dcd8d1"/><circle cx="48" cy="46" r="8" fill="#dcd8d1"/></svg>');

  function imageFor(product) {
    var direct = String(product.image || "").trim();
    if (/^(https?:)?\/\//.test(direct) || direct.charAt(0) === "/") return direct;
    var ids = [];
    if (Array.isArray(product.imageIds)) ids = ids.concat(product.imageIds);
    if (product.imageId) ids.push(product.imageId);
    for (var i = 0; i < ids.length; i++) {
      var key = String(ids[i] || "").trim();
      if (!key) continue;
      if (state.staticIds[key]) return "/assets/products/" + encodeURIComponent(key) + ".webp";
      return "/fb-product-image?id=" + encodeURIComponent(key);
    }
    return PLACEHOLDER;
  }

  /* ---------------- the rows ---------------- */

  function buildRows() {
    return state.products.map(function (product) {
      var id = String(product.id);
      var rawCost = state.costs[id];
      var cost = (rawCost === "" || rawCost == null) ? null : Number(rawCost);
      if (cost != null && !isFinite(cost)) cost = null;
      var base = parseMoney(product.price);
      var discount = Number(product.discountPercent) || 0;
      /* What he actually charges today: the catalogue price after any discount, the same
         figure the product card shows the customer. */
      var sell = base == null ? null : (window.DawlyPrice && window.DawlyPrice.after
        ? window.DawlyPrice.after(base, discount)
        : (discount ? Math.round(base * (1 - discount / 100)) : base));
      var should = cost ? recommend(cost, state.margin) : null;
      var status;
      if (cost == null) status = "nocost";
      else if (sell == null) status = "inquiry";
      else if (sell < cost) status = "under";
      else if (sell < should) status = "rise";
      else status = "ok";
      return {
        id: id,
        name: String(product.name || "").trim() || ("صنف " + id),
        brand: brandName(product.brand),
        brandKey: norm(brandName(product.brand)),
        cat: String(product.catGroup || product.cat || "").trim() || "بدون قسم",
        cost: cost,
        sell: sell,
        should: should,
        status: status,
        gap: (cost != null && sell != null) ? should - sell : null,
        underBy: (cost != null && sell != null) ? cost - sell : null,
        pct: (cost != null && sell != null) ? marginPct(sell, cost) : null,
        est: !!state.estimated[id],
        official: !!state.official[id],
        image: imageFor(product),
        discount: discount
      };
    });
  }

  function searchMatch(row) {
    if (!state.q) return true;
    var needle = norm(state.q);
    if (!needle) return true;
    return norm(row.name).indexOf(needle) >= 0 || norm(row.brand).indexOf(needle) >= 0 || row.id === state.q;
  }

  function passesFilter(row) {
    if (!searchMatch(row)) return false;
    if (state.filter === "rise") return row.gap != null && row.gap > 0;
    if (state.filter === "under") return row.status === "under";
    if (state.filter === "inquiry") return row.status === "inquiry";
    if (state.filter === "nocost") return row.status === "nocost";
    if (state.filter === "est") return row.est;
    return true;
  }

  function sortRows(rows) {
    return rows.slice().sort(function (a, b) {
      if (state.filter === "nocost") return a.name.localeCompare(b.name, "ar");
      if (state.filter === "inquiry") return (b.should || 0) - (a.should || 0);
      var ga = a.gap == null ? -Infinity : a.gap;
      var gb = b.gap == null ? -Infinity : b.gap;
      if (gb !== ga) return gb - ga;
      return a.name.localeCompare(b.name, "ar");
    });
  }

  /* ---------------- render ---------------- */

  function renderLogin(message) {
    $("view").innerHTML =
      '<section class="wrap login-wrap">' +
        '<div class="login-card">' +
          '<div class="login-head"><span class="mark">الدولي</span><span class="mark-sub">تقرير الأسعار</span></div>' +
          '<p class="login-note">دخول الإدارة عشان التكاليف تفضل بينك وبين نفسك.</p>' +
          '<form class="login-form" id="loginForm" autocomplete="on">' +
            '<label class="flabel" for="adminUsername">اسم المستخدم</label>' +
            '<input class="finput" id="adminUsername" name="username" type="text" autocomplete="username" value="admin" readonly>' +
            '<label class="flabel" for="adminPassword">كلمة المرور</label>' +
            '<input class="finput" id="adminPassword" name="password" type="password" autocomplete="current-password" placeholder="••••••••">' +
            '<button class="btn primary wide" id="loginBtn" type="submit">دخول</button>' +
          '</form>' +
          '<p class="login-status" id="loginStatus">' + esc(message || "") + "</p>" +
        "</div>" +
      "</section>";
    var form = $("loginForm");
    form.addEventListener("submit", async function (event) {
      event.preventDefault();
      var password = $("adminPassword").value;
      if (!password) { $("loginStatus").textContent = "اكتب كلمة المرور الأول."; return; }
      $("loginBtn").disabled = true;
      $("loginStatus").textContent = "جارٍ التحقق…";
      try {
        await fb.signInWithEmailAndPassword(auth, ADMIN_LOGIN_EMAIL, password);
      } catch (error) {
        var map = {
          "auth/invalid-credential": "كلمة المرور غير صحيحة.",
          "auth/wrong-password": "كلمة المرور غير صحيحة.",
          "auth/too-many-requests": "محاولات كثيرة. استنى شوية وحاول تاني.",
          "auth/network-request-failed": "مشكلة في الاتصال بالإنترنت."
        };
        $("loginStatus").textContent = map[error.code] || ("تعذر الدخول: " + (error.code || error.message));
        $("loginBtn").disabled = false;
      }
    });
  }

  function renderReport() {
    var rows = buildRows();
    var withCost = rows.filter(function (r) { return r.cost != null; });
    var priced = rows.filter(function (r) { return r.cost != null && r.sell != null; });
    var needRise = rows.filter(function (r) { return r.gap != null && r.gap > 0; });
    var under = rows.filter(function (r) { return r.status === "under"; });
    var inquiry = rows.filter(function (r) { return r.status === "inquiry"; });
    var nocost = rows.filter(function (r) { return r.status === "nocost"; });
    var est = rows.filter(function (r) { return r.est; });
    var official = rows.filter(function (r) { return r.official; });
    var totalShould = withCost.reduce(function (sum, r) { return sum + (r.should || 0); }, 0);
    var totalGap = needRise.reduce(function (sum, r) { return sum + r.gap; }, 0);

    var html = '<section class="wrap">';

    /* margin chips: one control drives every number on the screen */
    html += '<div class="chips" id="marginChips" role="group" aria-label="الهامش">';
    MARGINS.forEach(function (m) {
      html += '<button class="chip' + (m === state.margin ? " is-on" : "") + '" type="button" data-margin="' + m + '">هامش ' + m + "%</button>";
    });
    html += "</div>";

    html += '<div class="rp-hero">' +
      '<div class="lbl">إجمالى أسعار «المفروض» على كل الأصناف اللى عندها تكلفة</div>' +
      '<div class="num">' + money(totalShould) + ' <small>جنيه · هامش ' + state.margin + "%</small></div>" +
      '<div class="sub"><b>' + money(needRise.length) + '</b> صنف محتاج رفع سعر · ' +
        '<b>' + money(priced.length) + "</b> عندهم سعر من " + money(rows.length) + " · " +
        '<b>' + money(under.length) + "</b> تحت التكلفة · الفرق المطلوب <b>" + money(totalGap) + " جنيه</b></div>" +
      "</div>";

    if (!withCost.length) {
      html += '<div class="rp-note">مفيش تكاليف محفوظة لحد دلوقتى. اكتب تكلفة أى صنف فى الخانة بتاعته وهتتحفظ على طول.</div>';
    } else if (est.length) {
      html += '<div class="rp-note">' + money(official.length) + ' صنف بسعر البراند الرسمي، و' + money(est.length - official.length) + ' صنف تقديرى - أقل سعر سوق — وأول ما تكتب رقمك بتشيل العلامة.</div>';
    }

    html += '<div class="rp-boxes">' +
      box("under", "تحت التكلفة", under.length, "سعره أقل من تكلفته", state.filter === "under", "red") +
      box("rise", "محتاج رفع سعر", needRise.length, "أقل من المفروض", state.filter === "rise", "amber") +
      box("inquiry", "على الاستفسار", inquiry.length, "من غير سعر ثابت", state.filter === "inquiry", "grey") +
      box("nocost", "بدون تكلفة", nocost.length, "لسه محتاج تكلفة", state.filter === "nocost", "grey") +
      "</div>";

    html += '<input class="rp-search" id="searchBox" type="search" placeholder="دوّر باسم الصنف أو الماركة" value="' + esc(state.q) + '">';

    html += '<div class="rp-seg" id="groupSeg" role="group" aria-label="التجميع">' +
      seg("product", "صنف") + seg("brand", "ماركة") + seg("cat", "قسم") +
      "</div>";

    var visible = sortRows(rows.filter(passesFilter));
    var costsLine = state.costsUpdatedAt
      ? "آخر حفظ للتكاليف: " + stamp(state.costsUpdatedAt)
      : "التكاليف لسه محتاجة حفظ";
    html += '<div class="listmeta"><span>' + money(visible.length) + " صنف</span><span>" + esc(costsLine) + "</span></div>";
    html += '<div class="rp-save' + (state.saveState.indexOf("خطأ") === 0 ? " err" : state.saveState ? " ok" : "") + '" id="saveLine">' + esc(state.saveState) + "</div>";

    if (!visible.length) {
      html += '<div class="empty">مفيش أصناف فى الفلتر ده.</div>';
    } else if (state.group === "product") {
      html += '<div class="rp-list">' + visible.map(rowHtml).join("") + "</div>";
    } else {
      html += '<div class="rp-list">' + groupHtml(visible) + "</div>";
    }

    html += '<div class="rp-tools">' +
      '<button class="btn ghost" type="button" id="csvBtn">تنزيل CSV</button>' +
      '<button class="btn ghost" type="button" id="shareBtn">مشاركة التقرير</button>' +
      "</div>";

    html += '<p class="listmeta" style="padding-bottom:24px">المفروض = التكلفة ÷ (1 − الهامش)، مقرّبة لفوق. الأرقام دى اقتراح للبيع، مش تغيير تلقائى لأسعار المتجر.</p>';

    html += "</section>";
    $("view").innerHTML = html;
    bindReport(visible);
    syncDot("ok");
  }

  function box(filter, label, count, caption, on, tone) {
    return '<button class="rp-box ' + tone + (on ? " is-on" : "") + '" type="button" data-filter="' + filter + '">' +
      "<span>" + esc(label) + "</span><strong>" + money(count) + "</strong><small>" + esc(caption) + "</small></button>";
  }

  function seg(key, label) {
    return '<button type="button" data-group="' + key + '" class="' + (state.group === key ? "is-on" : "") + '">' + esc(label) + "</button>";
  }

  /* A number with a sign or a percent is Latin inside an Arabic line: left alone, the minus
     jumps to the wrong end of the figure and "-142%" reads as "142%-". */
  function num(value) {
    return '<span class="rp-num">' + esc(value) + "</span>";
  }

  function rowHtml(row) {
    var tag = '<span class="rp-tag ' + row.status + '">' +
      (row.status === "under" ? "تحت التكلفة" :
        row.status === "rise" ? "محتاج رفع" :
          row.status === "ok" ? "تمام" :
            row.status === "inquiry" ? "على الاستفسار" : "بدون تكلفة") + "</span>";
    var estTag = row.official ? '<span class="rp-tag est">سعر البراند الرسمي</span>'
      : row.est ? '<span class="rp-tag est">تقديري - أقل سعر سوق</span>' : "";
    var meta = esc(row.brand) + " · " + esc(row.cat) + (row.discount ? " · خصم " + row.discount + "%" : "");
    var costCell = '<label class="rp-cell"><span>التكلفة</span>' +
      '<input class="rp-cost' + (row.cost == null ? " empty" : "") + '" type="text" inputmode="numeric" ' +
      'data-id="' + esc(row.id) + '" value="' + (row.cost == null ? "" : esc(String(Math.round(row.cost)))) + '" ' +
      'placeholder="—" aria-label="تكلفة ' + esc(row.name) + '"></label>';
    var shouldCell = '<div class="rp-cell"><span>المفروض</span><b class="should">' + (row.should == null ? "—" : money(row.should)) + "</b></div>";
    var hisCell = '<div class="rp-cell"><span>سعره</span><b class="his' + (row.status === "under" ? " low" : "") + '">' +
      (row.sell == null ? "استفسار" : money(row.sell)) + "</b></div>";

    var gap;
    if (row.status === "nocost") {
      gap = '<span class="dim">اكتب التكلفة عشان يتحسب المفروض</span>';
    } else if (row.status === "inquiry") {
      gap = '<span class="dim">من غير سعر ثابت — المفروض ' + money(row.should) + " جنيه لما حد يسأل</span>";
    } else if (row.gap > 0) {
      gap = '<span class="' + (row.status === "under" ? "up" : "mid") + '">محتاج ' + num("+" + money(row.gap)) + " جنيه</span>" +
        (row.underBy > 0 ? '<span class="up">تحت التكلفة بـ ' + num(money(row.underBy)) + "</span>" : "") +
        '<span class="dim">هامش ' + num(Math.round(row.pct) + "%") + "</span>";
    } else {
      gap = '<span class="good">سعره أعلى من المفروض بـ ' + num(money(-row.gap)) + "</span>" +
        '<span class="dim">هامش ' + num(Math.round(row.pct) + "%") + "</span>";
    }

    return '<article class="rp-row st-' + row.status + '" data-row="' + esc(row.id) + '">' +
      '<div class="rp-head"><img class="rp-thumb" src="' + esc(row.image) + '" alt="" loading="lazy" ' +
      'onerror="this.onerror=null;this.src=\'' + PLACEHOLDER + '\'">' +
      '<div class="rp-head-main"><div class="rp-top"><h3 class="rp-name">' + esc(row.name) + "</h3><div style=\"display:flex;gap:4px;flex-wrap:wrap;justify-content:flex-end\">" + estTag + tag + "</div></div>" +
      '<div class="rp-meta">' + meta + "</div></div></div>" +
      '<div class="rp-strip">' + costCell + shouldCell + hisCell + "</div>" +
      '<div class="rp-gap">' + gap + "</div>" +
      "</article>";
  }

  function groupHtml(visible) {
    var key = state.group;
    var map = {};
    var order = [];
    visible.forEach(function (row) {
      var name = key === "brand" ? row.brand : row.cat;
      var id = norm(name) || name;
      if (!map[id]) { map[id] = { name: name, rows: [] }; order.push(id); }
      map[id].rows.push(row);
    });
    var groups = order.map(function (id) { return map[id]; });
    groups.sort(function (a, b) {
      var ga = a.rows.reduce(function (s, r) { return s + (r.gap > 0 ? r.gap : 0); }, 0);
      var gb = b.rows.reduce(function (s, r) { return s + (r.gap > 0 ? r.gap : 0); }, 0);
      if (gb !== ga) return gb - ga;
      return b.rows.length - a.rows.length;
    });
    return groups.map(function (group) {
      var gap = group.rows.reduce(function (s, r) { return s + (r.gap > 0 ? r.gap : 0); }, 0);
      var rise = group.rows.filter(function (r) { return r.gap != null && r.gap > 0; }).length;
      var under = group.rows.filter(function (r) { return r.status === "under"; }).length;
      var should = group.rows.reduce(function (s, r) { return s + (r.should || 0); }, 0);
      var open = !!state.expanded[key + ":" + norm(group.name)];
      var head = '<button class="rp-grp" type="button" data-open="' + esc(key + ":" + norm(group.name)) + '">' +
        '<div class="rp-grp-top"><span class="rp-grp-name">' + esc(group.name) + "</span>" +
        '<span class="rp-grp-should">' + money(should) + "</span></div>" +
        '<div class="rp-grp-meta">' + money(group.rows.length) + " صنف · " +
        (rise ? '<span class="mid">' + money(rise) + " محتاج رفع</span>" : "مفيش محتاج رفع") +
        (under ? ' · <span class="up">' + money(under) + " تحت التكلفة</span>" : "") +
        (gap ? " · ناقص " + money(gap) + " جنيه" : "") +
        "</div></button>";
      if (!open) return head;
      return head + '<div class="rp-list" style="margin:2px 0 4px">' + group.rows.map(rowHtml).join("") + "</div>";
    }).join("");
  }

  function bindReport(visible) {
    var chips = $("marginChips");
    if (chips) chips.addEventListener("click", function (event) {
      var chip = event.target.closest("[data-margin]");
      if (chip) {
        var m = parseInt(chip.getAttribute("data-margin"), 10);
        if (m && m !== state.margin) {
          state.margin = m;
          try { localStorage.setItem("aldawly_prices_margin", String(m)); } catch (_) {}
          renderReport();
        }
        return;
      }
      if (event.target.closest("#refreshBtn")) { return; }
    });

    var boxes = $("view").querySelector(".rp-boxes");
    if (boxes) boxes.addEventListener("click", function (event) {
      var target = event.target.closest("[data-filter]");
      if (!target) return;
      var next = target.getAttribute("data-filter");
      state.filter = state.filter === next ? "all" : next;
      renderReport();
    });

    var segEl = $("groupSeg");
    if (segEl) segEl.addEventListener("click", function (event) {
      var target = event.target.closest("[data-group]");
      if (!target) return;
      state.group = target.getAttribute("data-group");
      renderReport();
    });

    var search = $("searchBox");
    if (search) {
      var timer = null;
      search.addEventListener("input", function () {
        clearTimeout(timer);
        var value = search.value;
        timer = setTimeout(function () {
          state.q = value;
          renderReport();
          var box = $("searchBox");
          if (box) { box.focus(); box.setSelectionRange(box.value.length, box.value.length); }
        }, 220);
      });
    }

  }

  /* The list is redrawn on every margin, filter and cost change, so the handlers that must
     survive a redraw live on #view once, not once per render. */
  function bindOnce() {
    $("view").addEventListener("click", function (event) {
      var open = event.target.closest("[data-open]");
      if (open) {
        var key = open.getAttribute("data-open");
        state.expanded[key] = !state.expanded[key];
        renderReport();
        return;
      }
      if (event.target.closest("#csvBtn")) { downloadCsv(); return; }
      if (event.target.closest("#shareBtn")) { shareReport(); return; }
    });

    var refresh = $("refreshBtn");
    if (refresh) refresh.addEventListener("click", function () {
      state.saveState = "";
      loadData();
    });

    $("view").addEventListener("change", function (event) {
      var input = event.target.closest(".rp-cost");
      if (!input) return;
      setCost(input.getAttribute("data-id"), input.value);
    });
  }

  /* ---------------- saving ---------------- */

  var saveTimer = null;

  function setCost(id, rawValue) {
    var text = toLatin(rawValue).replace(/[^0-9.]/g, "");
    var value = text === "" ? null : Math.round(Number(text));
    if (value != null && (!isFinite(value) || value <= 0)) value = null;
    if (value == null) { delete state.costs[id]; delete state.estimated[id]; delete state.official[id]; }
    else state.costs[id] = value;
    /* His own number replaces an estimate: the tag goes away the moment he types over it. */
    if (value != null && state.estimated[id]) { delete state.estimated[id]; delete state.official[id]; }
    state.saveState = "جارٍ الحفظ…";
    renderReport();
    clearTimeout(saveTimer);
    saveTimer = setTimeout(saveCosts, 500);
  }

  async function saveCosts() {
    if (!db) return;
    try {
      /* mergeFields, not merge: a plain merge deep-merges the items map, so a cost he clears
         would come back on the next load. Replacing the field wholesale keeps the document
         equal to what is on screen. */
      await fb.setDoc(fb.doc(db, COSTS_PATH[0], COSTS_PATH[1]), {
        items: state.costs,
        estimated: Object.keys(state.estimated),
        official: Object.keys(state.official),
        source: COST_SOURCE,
        marketSeedVersion: MARKET_SEED_VERSION,
        updatedAt: fb.serverTimestamp()
      }, { mergeFields: ["items", "estimated", "official", "source", "marketSeedVersion", "updatedAt"] });
      state.saveState = "اتحفظ · " + stamp(new Date());
      state.costsUpdatedAt = new Date();
      syncDot("ok");
    } catch (error) {
      state.saveState = "خطأ فى الحفظ: " + (error && (error.code || error.message) || "مش معروف");
      syncDot("err");
      toast("التكلفة متحفظتش. جرّب تانى.", "err");
    }
    var line = $("saveLine");
    if (line) {
      line.textContent = state.saveState;
      line.className = "rp-save" + (state.saveState.indexOf("خطأ") === 0 ? " err" : " ok");
    }
  }

  /* ---------------- export ---------------- */

  function csvText() {
    var rows = sortRows(buildRows().filter(passesFilter));
    var lines = [["ID", "الصنف", "الماركة", "القسم", "سعره", "التكلفة", "المفروض", "الفرق", "الهامش %", "الحالة", "تقديرى"].join(",")];
    rows.forEach(function (row) {
      var statusText = row.status === "under" ? "تحت التكلفة" :
        row.status === "rise" ? "محتاج رفع" :
          row.status === "ok" ? "تمام" : row.status === "inquiry" ? "على الاستفسار" : "بدون تكلفة";
      lines.push([
        row.id,
        csvCell(row.name),
        csvCell(row.brand),
        csvCell(row.cat),
        row.sell == null ? "" : row.sell,
        row.cost == null ? "" : row.cost,
        row.should == null ? "" : row.should,
        row.gap == null ? "" : row.gap,
        row.pct == null ? "" : Math.round(row.pct),
        statusText,
        row.official ? "سعر البراند الرسمي" : row.est ? "تقديري - أقل سعر سوق" : ""
      ].join(","));
    });
    return lines.join("\r\n");
  }

  function csvCell(value) {
    var text = String(value == null ? "" : value).replace(/"/g, '""');
    return '"' + text + '"';
  }

  function downloadCsv() {
    var blob = new Blob(["\ufeff" + csvText()], { type: "text/csv;charset=utf-8" });
    var url = URL.createObjectURL(blob);
    var link = document.createElement("a");
    link.href = url;
    link.download = "aldawly-prices-" + todayStamp() + ".csv";
    document.body.appendChild(link);
    link.click();
    setTimeout(function () { URL.revokeObjectURL(url); link.remove(); }, 3000);
  }

  function shareReport() {
    var rows = sortRows(buildRows().filter(passesFilter));
    var needRise = rows.filter(function (r) { return r.gap != null && r.gap > 0; });
    var totalGap = needRise.reduce(function (s, r) { return s + r.gap; }, 0);
    var head = "تقرير الأسعار — الدولي\nهامش " + state.margin + "% · " +
      money(needRise.length) + " صنف محتاج رفع سعر · الفرق " + money(totalGap) + " جنيه";
    var lines = rows.slice(0, 60).map(function (row) {
      var line = row.name + " (" + row.brand + ")";
      if (row.cost == null) return line + " — بدون تكلفة";
      line += " · التكلفة " + money(row.cost) + " · المفروض " + money(row.should);
      if (row.sell == null) return line + " · على الاستفسار";
      line += " · سعره " + money(row.sell);
      if (row.gap > 0) line += " · محتاج +" + money(row.gap);
      return line + (row.official ? " · سعر البراند الرسمي" : row.est ? " · تقديري - أقل سعر سوق" : "");
    });
    var text = head + "\n\n" + lines.join("\n") +
      (rows.length > 60 ? "\n… وفيه " + money(rows.length - 60) + " صنف كمان فى الـCSV" : "");
    if (navigator.share) {
      navigator.share({ title: "تقرير الأسعار", text: text }).catch(function () { copyText(text); });
    } else {
      copyText(text);
    }
  }

  function copyText(text) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(function () {
        toast("التقرير اتنسخ", "ok");
      }, function () { toast("مش عارف أنسخ التقرير", "err"); });
    } else {
      toast("مش عارف أنسخ التقرير", "err");
    }
  }

  /* ---------------- data ---------------- */

  async function loadData() {
    syncDot();
    try {
      try {
        var indexResponse = await fetch("/assets/products/index.json", { cache: "force-cache" });
        if (indexResponse.ok) {
          var indexPayload = await indexResponse.json();
          var indexList = Array.isArray(indexPayload) ? indexPayload
            : (indexPayload && Array.isArray(indexPayload.images) ? indexPayload.images : []);
          state.staticIds = {};
          indexList.forEach(function (key) { state.staticIds[String(key)] = true; });
        }
      } catch (_) { /* الصور هتروح لوكيل الصور لو الفهرس ما اتحملش */ }
      var response = await fetch("/api/catalog", { cache: "no-store" });
      if (!response.ok) throw new Error("catalog " + response.status);
      var payload = await response.json();
      state.products = Array.isArray(payload.products) ? payload.products : [];
      var snapshot = await fb.getDoc(fb.doc(db, COSTS_PATH[0], COSTS_PATH[1]));
      var data = snapshot && snapshot.exists && snapshot.exists() ? snapshot.data() : {};
      state.costs = {};
      var items = data && data.items;
      if (items && typeof items === "object") {
        Object.keys(items).forEach(function (id) {
          var value = Number(items[id]);
          if (isFinite(value) && value > 0) state.costs[id] = Math.round(value);
        });
      }
      state.estimated = {};
      (Array.isArray(data && data.estimated) ? data.estimated : []).forEach(function (id) {
        if (state.costs[id] != null) state.estimated[String(id)] = true;
      });
      state.official = {};
      (Array.isArray(data && data.official) ? data.official : []).forEach(function (id) {
        if (state.estimated[String(id)]) state.official[String(id)] = true;
      });
      state.costsUpdatedAt = (data && data.updatedAt) || null;
      if (!data || data.marketSeedVersion !== MARKET_SEED_VERSION) {
        MARKET_SEED_BLANK.forEach(function (id) {
          if (state.estimated[id]) { delete state.costs[id]; delete state.estimated[id]; delete state.official[id]; }
        });
        Object.keys(MARKET_SEED).forEach(function (id) {
          if (state.costs[id] == null || state.estimated[id]) {
            state.costs[id] = MARKET_SEED[id];
            state.estimated[id] = true;
            if (OFFICIAL_SEED_IDS.indexOf(id) >= 0) state.official[id] = true;
            else delete state.official[id];
          }
        });
        state.saveState = "جارٍ إضافة أسعار التكاليف…";
        saveCosts();
      }
      state.error = "";
      state.ready = true;
      renderReport();
    } catch (error) {
      state.error = String(error && (error.message || error.code) || error);
      syncDot("err");
      $("view").innerHTML = '<section class="wrap"><div class="err">التقرير متحمّلش: ' + esc(state.error) +
        '<br><button class="btn ghost small" type="button" onclick="location.reload()" style="margin-top:10px">إعادة التحميل</button></div></section>';
    }
  }

  function onSignedIn(user) {
    var email = String(user && user.email || "").toLowerCase();
    if (!email) { state.user = user; return; }
    if (ADMIN_EMAILS.indexOf(email) < 0) {
      state.user = null;
      fb.signOut(auth);
      renderLogin("الحساب ده مش من حسابات الإدارة.");
      return;
    }
    state.user = user;
    var signOutBtn = $("signOutBtn");
    if (signOutBtn) {
      signOutBtn.hidden = false;
      signOutBtn.onclick = function () { fb.signOut(auth); };
    }
    var avatar = $("avatar");
    if (avatar) avatar.textContent = String(user.email || "").slice(0, 1).toUpperCase();
    loadData();
  }

  async function loadFirebase() {
    var base = "https://www.gstatic.com/firebasejs/13.2.0/";
    var modules = await Promise.all([
      import(base + "firebase-app.js"),
      import(base + "firebase-auth.js"),
      import(base + "firebase-firestore.js")
    ]);
    fb.initializeApp = modules[0].initializeApp;
    fb.getApps = modules[0].getApps;
    fb.getAuth = modules[1].getAuth;
    fb.onAuthStateChanged = modules[1].onAuthStateChanged;
    fb.signInWithEmailAndPassword = modules[1].signInWithEmailAndPassword;
    fb.signOut = modules[1].signOut;
    fb.setPersistence = modules[1].setPersistence;
    fb.browserLocalPersistence = modules[1].browserLocalPersistence;
    fb.getFirestore = modules[2].getFirestore;
    fb.initializeFirestore = modules[2].initializeFirestore;
    fb.doc = modules[2].doc;
    fb.getDoc = modules[2].getDoc;
    fb.setDoc = modules[2].setDoc;
    fb.serverTimestamp = modules[2].serverTimestamp;
  }

  async function boot() {
    var config = window.DAWLY_FIREBASE_CONFIG;
    if (!config || !config.apiKey) {
      $("view").innerHTML = '<section class="wrap"><div class="err">إعدادات Firebase مش موجودة على الصفحة.</div></section>';
      return;
    }
    try { await loadFirebase(); }
    catch (error) {
      $("view").innerHTML = '<section class="wrap"><div class="err">تعذر تحميل خدمة الدخول. راجع الاتصال وحاول تاني.</div></section>';
      return;
    }
    try { state.margin = parseInt(localStorage.getItem("aldawly_prices_margin"), 10) || 14; } catch (_) {}
    if (MARGINS.indexOf(state.margin) < 0) state.margin = 14;

    /* Same named app as the panel, so a session opened in /admin or /panel is already here. */
    app = fb.getApps().find(function (entry) { return entry.name === PANEL_APP_NAME; }) ||
      fb.initializeApp(config, PANEL_APP_NAME);
    auth = fb.getAuth(app);
    try { db = fb.initializeFirestore(app, { experimentalForceLongPolling: true }); }
    catch (_) { db = fb.getFirestore(app); }
    try { await fb.setPersistence(auth, fb.browserLocalPersistence); } catch (_) {}
    try { await auth.authStateReady(); } catch (_) {}

    var loginTimer = null;
    fb.onAuthStateChanged(auth, function (user) {
      state.authReady = true;
      clearTimeout(loginTimer);
      if (!user) {
        state.user = null;
        /* A null is often the SDK re-reading the saved session, so the login form waits a
           moment instead of flashing for a signed-in admin on a slow phone. */
        loginTimer = setTimeout(function () {
          if (state.user) return;
          renderLogin("");
        }, 3000);
        return;
      }
      onSignedIn(user);
    });
  }

  bindOnce();

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
  else boot();
})();
