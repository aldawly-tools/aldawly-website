/* «اتشاف كام مرة وسألوا عليه كام» — أرقام حقيقية بس من بيانات الموقع:
   المشاهدات من product_views (زائر واحد في اليوم لكل منتج) و«سألوا عليه»
   من ضغطات زر واتساب على المنتج (whatsapp_ask، زائر واحد في اليوم).
   الرقم الصغير ما بيظهرش: المشاهدات من 15 و«سألوا» من 3، والسيرفر
   نفسه بيحجب اللي أقل من كده فمفيش رقم ضعيف يوصل للعميل أصلًا. */
(function () {
  "use strict";
  var data = null;

  function ownerDevice() {
    if (window.__aldawlyAnalyticsExcluded) return true;
    try {
      if (localStorage.getItem("dawly_hide_my_visits_v1") === "1") return true;
      if (/(?:^|;\s*)dawly_(no_count|owner)=/.test(document.cookie || "")) return true;
    } catch (e) {}
    return false;
  }

  function cairoDay() {
    try {
      var parts = new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Cairo", year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(new Date());
      var part = function (t) { return parts.find(function (i) { return i.type === t; }).value; };
      return part("year") + "-" + part("month") + "-" + part("day");
    } catch (e) { return new Date().toISOString().slice(0, 10); }
  }

  function visitorId() {
    var id = "";
    try { id = localStorage.getItem("aldawly_visitor_id") || ""; } catch (e) {}
    if (!/^[A-Za-z0-9-]{16,80}$/.test(id)) {
      id = (window.crypto && crypto.randomUUID) ? crypto.randomUUID()
        : "v-" + Math.random().toString(36).slice(2) + Date.now().toString(36) + Math.random().toString(36).slice(2);
      try { localStorage.setItem("aldawly_visitor_id", id); } catch (e) {}
    }
    return id;
  }

  /* تسجيل ضغطة «اسأل واتساب» على منتج بعينه، مرة واحدة في اليوم من نفس
     الجهاز، عشان الرقم يبقى ناس سألت فعلًا مش دوسات متكررة. */
  document.addEventListener("click", function (e) {
    try {
      var a = e.target && e.target.closest ? e.target.closest('a[href*="wa.me/"],a[href*="api.whatsapp.com"]') : null;
      if (!a || ownerDevice()) return;
      var id = "";
      var card = a.closest ? a.closest(".pcard") : null;
      var link = card ? card.querySelector('a[href*="/product?id="]') : null;
      var m = link && /[?&]id=(\d+)/.exec(link.getAttribute("href") || "");
      if (m) id = m[1];
      if (!id) {
        var href = decodeURIComponent(a.getAttribute("href") || "");
        m = /product\?id=(\d+)/.exec(href) || /DL0*(\d{1,8})\b/.exec(href);
        if (m) id = m[1];
      }
      if (!id) {
        m = /#\/product\/(\d+)/.exec(location.hash || "") || /[?&]id=(\d+)/.exec(location.search || "");
        if (m && /product/.test(location.pathname + location.hash)) id = m[1];
      }
      if (!id) return;
      var key = "dawly_wa_ask_" + id + "_" + cairoDay();
      try {
        if (localStorage.getItem(key) === "1") return;
        localStorage.setItem(key, "1");
      } catch (err) {}
      var name = "";
      var nameEl = card ? card.querySelector(".pname") : document.querySelector("h1");
      if (nameEl) name = (nameEl.textContent || "").trim().slice(0, 180);
      fetch("/api/store-events", {
        method: "POST",
        headers: { "content-type": "application/json" },
        keepalive: true,
        body: JSON.stringify({
          eventType: "whatsapp_ask",
          visitorId: visitorId(),
          day: cairoDay(),
          productId: String(id),
          productName: name,
          itemCount: 1
        })
      }).catch(function () {});
    } catch (err) {}
  }, true);

  function line(item) {
    if (!item) return "";
    var parts = [];
    if (item.views >= 15) parts.push("👁 اتشاف " + item.views + " مرة الشهر ده");
    if (item.asked >= 3) parts.push(item.asked + " سألوا عليه");
    return parts.join(" · ");
  }

  function paint() {
    if (!data) return;
    document.querySelectorAll(".pcard").forEach(function (card) {
      if (card.querySelector(".pinterest")) return;
      var link = card.querySelector('a[href*="/product?id="]');
      var m = link && /[?&]id=(\d+)/.exec(link.getAttribute("href") || "");
      if (!m) return;
      var text = line(data[m[1]]);
      if (!text) return;
      var price = card.querySelector(".pprice");
      if (!price) return;
      var el = document.createElement("div");
      el.className = "pinterest";
      el.textContent = text;
      price.insertAdjacentElement("afterend", el);
    });
    /* صفحة المنتج نفسها، سواء جوه الرئيسية أو صفحة لوحدها. */
    var m = /#\/product\/(\d+)/.exec(location.hash || "") || (/product/.test(location.pathname) ? /[?&]id=(\d+)/.exec(location.search || "") : null);
    if (m && !document.querySelector(".pinterestBig")) {
      var text = line(data[m[1]]);
      var anchor = document.querySelector(".dprice") || document.querySelector("h1");
      if (text && anchor) {
        var el = document.createElement("div");
        el.className = "pinterest pinterestBig";
        el.textContent = text;
        anchor.insertAdjacentElement("afterend", el);
      }
    }
  }

  function style() {
    if (document.getElementById("pinterestStyle")) return;
    var s = document.createElement("style");
    s.id = "pinterestStyle";
    s.textContent =
      ".pinterest{margin-top:5px;font-size:12px;font-weight:800;color:#7a8794;line-height:1.5}" +
      ".pinterestBig{font-size:13.5px;margin:8px 0 2px}";
    document.head.appendChild(s);
  }

  fetch("/api/product-interest", { headers: { accept: "application/json" } })
    .then(function (r) { return r.ok ? r.json() : null; })
    .then(function (payload) {
      if (!payload || !payload.items) return;
      data = {};
      payload.items.forEach(function (item) { data[String(item.productId)] = item; });
      style();
      paint();
      var timer = null;
      var observer = new MutationObserver(function () {
        if (timer) return;
        timer = setTimeout(function () { timer = null; paint(); }, 350);
      });
      observer.observe(document.body, { childList: true, subtree: true });
      window.addEventListener("hashchange", function () {
        document.querySelectorAll(".pinterestBig").forEach(function (el) { el.remove(); });
        setTimeout(paint, 400);
      });
    })
    .catch(function () {});
})();
