/* Aldawly admin: review prices on product cards.
   Reads the private Firestore cost document after admin sign-in and shows the
   reference cost plus a suggested selling price for review only. It never
   writes a catalogue price; Mahmoud still has to apply and save a price. */
(function () {
  "use strict";

  var FIREBASE_VERSION = "13.2.0";
  var PANEL_APP_NAME = "aldawly-panel";
  var state = {
    ready: false,
    loading: false,
    error: "",
    costs: {},
    estimated: {},
    official: {},
    catalogIds: null,
    margin: 14
  };
  var renderQueued = false;

  try {
    var savedMargin = Number(localStorage.getItem("aldawly_prices_margin"));
    if (savedMargin > 0 && savedMargin < 90) state.margin = savedMargin;
  } catch (_) {}

  function lang() {
    try {
      return (localStorage.getItem("dawly_site_lang") || localStorage.getItem("dawly_cart_lang")) === "en" ? "en" : "ar";
    } catch (_) {
      return document.documentElement.lang === "en" ? "en" : "ar";
    }
  }

  function t(ar, en) { return lang() === "en" ? en : ar; }

  function money(value) {
    var n = Math.round(Number(value) || 0);
    return new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 }).format(n);
  }

  function recommend(cost) {
    var raw = Number(cost) / (1 - state.margin / 100);
    var step = raw < 3000 ? 25 : raw < 10000 ? 50 : raw < 50000 ? 100 : 250;
    return Math.ceil(raw / step) * step;
  }

  function sourceLabel(id) {
    if (state.official[id]) return t("سعر البراند الرسمي", "Official brand price");
    if (state.estimated[id]) return t("تقديري · أقل سعر سوق", "Estimate · lowest market");
    return t("رقمك المحفوظ", "Your saved figure");
  }

  function reviewFor(id) {
    var key = String(id || "");
    var cost = Number(state.costs[key]);
    if (!(cost > 0)) return null;
    return {
      id: key,
      cost: Math.round(cost),
      suggested: recommend(cost),
      source: sourceLabel(key),
      estimated: !!state.estimated[key],
      official: !!state.official[key]
    };
  }

  function addStyles() {
    if (document.getElementById("reviewPricesStyle")) return;
    var style = document.createElement("style");
    style.id = "reviewPricesStyle";
    style.textContent = [
      ".review-price-line{display:flex;align-items:center;gap:6px;flex-wrap:wrap;margin-top:7px;padding:7px 8px;border-radius:10px;background:#fff7e8;border:1px solid #f0dfbd;color:#5f4700;font-size:11.5px;font-weight:700;line-height:1.35}",
      ".review-price-line b{color:#141414;font-size:12.5px;white-space:nowrap}",
      ".review-price-line .review-source{color:#8a5a00;background:#fff;border:1px solid #f0dfbd;border-radius:999px;padding:1px 6px;font-size:10px;white-space:nowrap}",
      ".review-price-line.missing{background:#f6f5f2;border-color:#e9e7e2;color:#82827c}",
      ".review-price-summary{margin:0 0 12px;padding:12px 14px;border-radius:16px;background:#fff7e8;border:1px solid #f0dfbd;color:#5f4700;font-size:12.5px;font-weight:700;line-height:1.65}",
      ".review-price-summary b{color:#141414}",
      ".review-price-summary a{color:#c8101e;font-weight:800}",
      ".review-price-box{margin:10px 0;padding:12px;border-radius:14px;background:#fff7e8;border:1px solid #f0dfbd;color:#5f4700;font-size:12.5px;font-weight:700;line-height:1.65}",
      ".review-price-box b{color:#141414}",
      ".review-price-box .btn{margin-top:9px;background:#fff;color:#a10c17;border:1px solid #e7b8bb}",
      ".review-price-box small{display:block;margin-top:7px;color:#7a6428;font-weight:600}",
      ".suggested-apply{display:inline-flex;align-items:center;gap:4px;margin-inline-start:auto;padding:5px 10px;border-radius:999px;background:#a10c17;color:#fff;font-size:11.5px;font-weight:800;cursor:pointer;white-space:nowrap}",
      ".suggested-apply:active{transform:scale(.97)}"
    ].join("\n");
    document.head.appendChild(style);
  }

  function lineHtml(review, id, inquiry) {
    if (!state.ready) {
      return '<span>' + t("سعر المراجعة بيتحمّل…", "Loading review price…") + "</span>";
    }
    if (state.error) {
      return '<span>' + t("سعر المراجعة مش متاح دلوقتي", "Review price unavailable") + "</span>";
    }
    if (!review) {
      return '<span>' + t("محتاج سعر مراجعة", "Needs a review price") + "</span>";
    }
    return '<span>' + t("للمراجعة:", "Review:") + '</span>' +
      '<b>' + money(review.cost) + ' ' + t("ج.م", "EGP") + '</b>' +
      '<span>' + t("المقترح", "Suggested") + '</span>' +
      '<b>' + money(review.suggested) + ' ' + t("ج.م", "EGP") + '</b>' +
      '<span class="review-source">' + review.source + "</span>" +
      (inquiry
        ? '<span class="suggested-apply" role="button" tabindex="0" data-apply-suggested="' + id +
          '" data-value="' + review.suggested + '">' +
          t("سجّل المقترح ", "Save suggested ") + money(review.suggested) + " " + t("ج.م", "EGP") + "</span>"
        : "");
  }

  function decorateCards() {
    document.querySelectorAll(".pcard[data-edit]").forEach(function (card) {
      var id = card.getAttribute("data-edit");
      var body = card.querySelector(".pbody");
      if (!body) return;
      var line = body.querySelector(".review-price-line");
      if (!line) {
        line = document.createElement("div");
        line.className = "review-price-line";
        line.setAttribute("data-no-lang", "1");
        var row = body.querySelector(".prow");
        if (row && row.nextSibling) body.insertBefore(line, row.nextSibling);
        else body.appendChild(line);
      }
      var review = reviewFor(id);
      var inquiry = !!card.querySelector(".pprice.inq");
      var signature = [lang(), state.ready, state.error, inquiry ? "inq" : "priced", review ? review.cost + ":" + review.suggested + ":" + review.source : "none"].join("|");
      if (line.dataset.signature !== signature) {
        line.dataset.signature = signature;
        line.classList.toggle("missing", state.ready && !state.error && !review);
        line.innerHTML = lineHtml(review, id, inquiry);
      }
    });
  }

  function decorateSummary() {
    var list = document.querySelector(".plist");
    if (!list || !list.parentNode) return;
    var box = document.querySelector(".review-price-summary");
    if (!box) {
      box = document.createElement("div");
      box.className = "review-price-summary";
      box.setAttribute("data-no-lang", "1");
      list.parentNode.insertBefore(box, list);
    }

    var html;
    if (!state.ready) {
      html = t("بجهّز أسعار المراجعة…", "Preparing review prices…");
    } else if (state.error) {
      html = t("أسعار المراجعة ما اتحمّلتش. افتح صفحة التكاليف مرة واحدة وبعدين ارجع هنا: ",
        "Review prices did not load. Open the costs page once, then come back: ") +
        '<a href="/panel/prices.html">' + t("صفحة التكاليف", "Costs page") + "</a>";
    } else {
      var ids = state.catalogIds || [];
      var priced = 0, official = 0, estimated = 0;
      ids.forEach(function (id) {
        if (Number(state.costs[id]) > 0) {
          priced += 1;
          if (state.official[id]) official += 1;
          else if (state.estimated[id]) estimated += 1;
        }
      });
      var missing = Math.max(0, ids.length - priced);
      html = '<b>' + t("أسعار للمراجعة في الإدارة بس", "Review prices — admin only") + "</b><br>" +
        t("ظاهرة على ", "Shown on ") + "<b>" + money(priced) + "</b> " +
        t("من ", "of ") + "<b>" + money(ids.length) + "</b> " + t("منتج", "products") +
        " · " + t("رسمي", "official") + " <b>" + money(official) + "</b>" +
        " · " + t("تقديري", "estimated") + " <b>" + money(estimated) + "</b>" +
        " · " + t("من غير سعر", "without a price") + " <b>" + money(missing) + "</b><br>" +
        t("المقترح محسوب بهامش ", "Suggested prices use a ") + money(state.margin) + "%" +
        t("، ومش بيتنشر للعملاء إلا لما تختاره وتحفظه بنفسك. التقديري من غير شحن وجمارك.",
          " margin and are not published to customers unless you choose and save one yourself. Estimates exclude shipping and customs.");
      if (!priced) {
        html += '<br><a href="/panel/prices.html">' + t("افتح صفحة التكاليف لتحميل الأسعار", "Open the costs page to load prices") + "</a>";
      }
    }
    if (box.dataset.html !== html) {
      box.dataset.html = html;
      box.innerHTML = html;
    }
  }

  function fillSuggested(input, value) {
    if (!input) return;
    input.value = String(value);
    delete input.dataset.inquiry;
    input.dispatchEvent(new Event("input", { bubbles: true }));
    input.dispatchEvent(new Event("change", { bubbles: true }));
    input.focus();
    if (input.select) input.select();
  }

  function reviewBox(review, input) {
    var box = document.createElement("div");
    box.className = "review-price-box";
    box.setAttribute("data-no-lang", "1");
    if (!state.ready) {
      box.textContent = t("سعر المراجعة بيتحمّل…", "Loading review price…");
      return box;
    }
    if (state.error || !review) {
      box.innerHTML = t("مفيش سعر مراجعة محفوظ للمنتج ده لسه. تقدر تضيفه من ",
        "No review price is saved for this product yet. Add one from the ") +
        '<a href="/panel/prices.html">' + t("صفحة التكاليف", "costs page") + "</a>.";
      return box;
    }
    box.innerHTML =
      '<div>' + t("سعر المراجعة:", "Review price:") + ' <b>' + money(review.cost) + ' ' + t("ج.م", "EGP") + '</b> · ' + review.source + "</div>" +
      '<div>' + t("السعر المقترح بهامش ", "Suggested price at ") + money(state.margin) + '%: <b>' +
        money(review.suggested) + ' ' + t("ج.م", "EGP") + "</b></div>" +
      '<button class="btn ghost small" type="button">' + t("حط السعر المقترح في الخانة", "Put suggested price in the field") + "</button>" +
      '<small>' + t("ده للمراجعة في الإدارة بس. مش هيتنشر إلا لما تضغط حفظ بنفسك." +
        (review.estimated ? " التقديري من غير شحن وجمارك." : ""),
        "Admin review only. It will not be published unless you press save yourself." +
        (review.estimated ? " The estimate excludes shipping and customs." : "")) + "</small>";
    box.querySelector("button").addEventListener("click", function () {
      fillSuggested(input, review.suggested);
    });
    return box;
  }

  function decoratePriceSheet() {
    var sheet = document.getElementById("priceSheet");
    if (!sheet || sheet.querySelector(".review-price-box")) return;
    var save = sheet.querySelector("[data-price-save]");
    var input = document.getElementById("psheetPrice");
    if (!save || !input) return;
    var box = reviewBox(reviewFor(save.getAttribute("data-price-save")), input);
    var label = sheet.querySelector('label[for="psheetPrice"]');
    if (label && label.parentNode) label.parentNode.insertBefore(box, label);
    else sheet.querySelector(".psheet").appendChild(box);
  }

  function editorProductId() {
    var match = String(location.hash || "").match(/#products\/([^/?#]+)/);
    return match ? decodeURIComponent(match[1]) : "";
  }

  function decorateEditor() {
    var input = document.getElementById("ePrice");
    if (!input) return;
    var block = input.closest('[data-block="price"]') || input.parentNode;
    if (!block || block.querySelector(".review-price-box")) return;
    var id = editorProductId();
    if (!id) return;
    var box = reviewBox(reviewFor(id), input);
    var preview = document.getElementById("pricePreview");
    if (preview && preview.parentNode === block) block.insertBefore(box, preview);
    else block.appendChild(box);
    var button = box.querySelector("button");
    if (button) {
      button.addEventListener("click", function () {
        var inquiry = document.getElementById("eInquiry");
        if (inquiry && inquiry.checked) {
          inquiry.checked = false;
          inquiry.dispatchEvent(new Event("change", { bubbles: true }));
        }
      });
    }
  }

  /* دوسة «سجّل المقترح» على كارت من غير سعر: بنبعت للوحة تفتح شيت السعر
     مليان بالمقترح، والتأكيد الواضح بالاسم والسعر بيظهر قبل الحفظ هناك.
     مفيش أي تسجيل تلقائي. الكارت نفسه زرار، فبنوقف الدوسة عن فتح المنتج. */
  document.addEventListener("click", function (event) {
    var btn = event.target && event.target.closest ? event.target.closest("[data-apply-suggested]") : null;
    if (!btn) return;
    event.preventDefault();
    event.stopPropagation();
    window.dispatchEvent(new CustomEvent("dawly-apply-suggested-price", {
      detail: { id: btn.getAttribute("data-apply-suggested"), value: Number(btn.getAttribute("data-value")) || 0 }
    }));
  }, true);

  function render() {
    addStyles();
    decorateSummary();
    decorateCards();
    decoratePriceSheet();
    decorateEditor();
  }

  function queueRender() {
    if (renderQueued) return;
    renderQueued = true;
    requestAnimationFrame(function () {
      renderQueued = false;
      render();
    });
  }

  async function loadCatalogIds() {
    try {
      var response = await fetch("/products.json", { cache: "no-store", headers: { accept: "application/json" } });
      if (!response.ok) throw new Error("HTTP " + response.status);
      var list = await response.json();
      state.catalogIds = (Array.isArray(list) ? list : [])
        .filter(function (item) { return item && String(item.name || "").trim(); })
        .map(function (item) { return String(item.id); });
    } catch (_) {
      state.catalogIds = [];
    }
  }

  async function waitForPanelApp(appMod) {
    for (var i = 0; i < 160; i += 1) {
      var app = appMod.getApps().find(function (entry) { return entry.name === PANEL_APP_NAME; });
      if (app) return app;
      await new Promise(function (resolve) { setTimeout(resolve, 250); });
    }
    return null;
  }

  async function loadCosts() {
    if (state.loading || state.ready) return;
    state.loading = true;
    try {
      var base = "https://www.gstatic.com/firebasejs/" + FIREBASE_VERSION + "/";
      var mods = await Promise.all([
        import(base + "firebase-app.js"),
        import(base + "firebase-auth.js"),
        import(base + "firebase-firestore.js")
      ]);
      var app = await waitForPanelApp(mods[0]);
      if (!app) throw new Error("panel app unavailable");
      var auth = mods[1].getAuth(app);
      var db;
      try { db = mods[2].getFirestore(app); }
      catch (_) { db = mods[2].initializeFirestore(app, { experimentalForceLongPolling: true }); }

      await new Promise(function (resolve) {
        var done = false;
        var unsubscribe = mods[1].onAuthStateChanged(auth, function (user) {
          if (user && !done) {
            done = true;
            unsubscribe();
            resolve(user);
          }
        });
      });

      var snapshot = await mods[2].getDoc(mods[2].doc(db, "storeMeta", "costs"));
      var data = snapshot && snapshot.exists && snapshot.exists() ? snapshot.data() : {};
      var items = data && data.items && typeof data.items === "object" ? data.items : {};
      Object.keys(items).forEach(function (id) {
        var value = Number(items[id]);
        if (isFinite(value) && value > 0) state.costs[String(id)] = Math.round(value);
      });
      (Array.isArray(data && data.estimated) ? data.estimated : []).forEach(function (id) {
        if (state.costs[String(id)] != null) state.estimated[String(id)] = true;
      });
      (Array.isArray(data && data.official) ? data.official : []).forEach(function (id) {
        if (state.estimated[String(id)]) state.official[String(id)] = true;
      });
      state.ready = true;
      state.error = "";
    } catch (error) {
      state.ready = true;
      state.error = String(error && (error.code || error.message) || error);
    } finally {
      state.loading = false;
      queueRender();
    }
  }

  function start() {
    addStyles();
    render();
    loadCatalogIds().then(queueRender);
    loadCosts();
    new MutationObserver(queueRender).observe(document.body, { childList: true, subtree: true });
    new MutationObserver(queueRender).observe(document.documentElement, { attributes: true, attributeFilter: ["lang", "dir"] });
    window.addEventListener("hashchange", queueRender);
    window.addEventListener("storage", queueRender);
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start);
  else start();
})();
