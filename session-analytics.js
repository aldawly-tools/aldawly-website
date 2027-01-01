/* مدة الزائر تقريبًا: جلسة واحدة لكل تاب، نبضة خفيفة كل دقيقة وعند الخروج.
   مفيش بيانات شخصية: معرّف زائر عشوائي من المتصفح نفسه، ومدة القعدة، ومصدر الدخول.
   جهاز صاحب المحل (علامة «متحسبش زياراتى» أو كوكي المالك) ما بيتبعتلوش حاجة. */
(function () {
  try {
    if (window.__aldawlyAnalyticsExcluded) return;
    if (localStorage.getItem("dawly_hide_my_visits_v1") === "1") return;
    if (/(?:^|;\s*)dawly_(no_count|owner)=/.test(document.cookie || "")) return;
  } catch (e) { return; }

  function cairoDay() {
    try {
      var parts = new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Cairo", year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(new Date());
      var part = function (t) { return parts.find(function (i) { return i.type === t; }).value; };
      return part("year") + "-" + part("month") + "-" + part("day");
    } catch (e) { return new Date().toISOString().slice(0, 10); }
  }
  function newId() {
    return (window.crypto && crypto.randomUUID) ? crypto.randomUUID()
      : "v-" + Math.random().toString(36).slice(2) + Date.now().toString(36) + Math.random().toString(36).slice(2);
  }

  var visitorId = "";
  try { visitorId = localStorage.getItem("aldawly_visitor_id") || ""; } catch (e) {}
  if (!/^[A-Za-z0-9-]{16,80}$/.test(visitorId)) {
    visitorId = newId();
    try { localStorage.setItem("aldawly_visitor_id", visitorId); } catch (e) {}
  }

  var sessionId = "", startedAt = 0, pages = 0, productBase = 0;
  try {
    sessionId = sessionStorage.getItem("aldawly_session_id") || "";
    startedAt = Number(sessionStorage.getItem("aldawly_session_start")) || 0;
    pages = Number(sessionStorage.getItem("aldawly_session_pages")) || 0;
    productBase = Number(sessionStorage.getItem("aldawly_session_product_sec")) || 0;
  } catch (e) {}
  if (!/^[A-Za-z0-9-]{16,80}$/.test(sessionId) || !startedAt) {
    sessionId = newId(); startedAt = Date.now(); pages = 0; productBase = 0;
  }
  pages += 1;
  try {
    sessionStorage.setItem("aldawly_session_id", sessionId);
    sessionStorage.setItem("aldawly_session_start", String(startedAt));
    sessionStorage.setItem("aldawly_session_pages", String(pages));
  } catch (e) {}

  /* مصدر الدخول مرة واحدة في الجلسة، بنفس تصنيف traffic-analytics. */
  function classifySource() {
    var params = new URLSearchParams(location.search);
    var named = [
      ["google", /(^|\.)google\.[a-z]{2,}(\.[a-z]{2,})?$/], ["bing", /(^|\.)bing\.com$/],
      ["youtube", /(^|\.)youtube\.com$|(^|\.)youtu\.be$/],
      ["chatgpt", /(^|\.)chatgpt\.com$|(^|\.)openai\.com$/],
      ["facebook", /(^|\.)facebook\.com$|(^|\.)fb\.com$|(^|\.)fb\.me$|(^|\.)messenger\.com$/],
      ["instagram", /(^|\.)instagram\.com$/], ["whatsapp", /(^|\.)wa\.me$|(^|\.)whatsapp\.com$|(^|\.)whatsapp\.net$/],
      ["tiktok", /(^|\.)tiktok\.com$/]
    ];
    var tag = String(params.get("utm_source") || "").trim().toLowerCase();
    if (tag) {
      var tags = [["chatgpt", /chatgpt|openai/], ["bing", /bing/], ["youtube", /youtube|yt/],
        ["facebook", /facebook|fb|messenger/], ["instagram", /instagram|ig/],
        ["whatsapp", /whatsapp|wa/], ["tiktok", /tiktok/], ["google", /google|adwords|gads/]];
      for (var i = 0; i < tags.length; i++) if (tags[i][1].test(tag)) return tags[i][0];
      var safeTag = tag.replace(/[^a-z0-9.-]/g, "").slice(0, 28);
      return safeTag ? "other." + safeTag : "other";
    }
    if (document.referrer) {
      try {
        var host = new URL(document.referrer).hostname.replace(/^www\./, "").toLowerCase();
        if (host && host !== location.hostname) {
          for (var j = 0; j < named.length; j++) if (named[j][1].test(host)) return named[j][0];
          var safe = host.replace(/[^a-z0-9.-]/g, "").slice(0, 28);
          return safe ? "other." + safe : "other";
        }
      } catch (e) {}
    }
    return "direct";
  }
  var source = "";
  try { source = sessionStorage.getItem("aldawly_session_source") || ""; } catch (e) {}
  if (!source) {
    source = classifySource();
    try { sessionStorage.setItem("aldawly_session_source", source); } catch (e) {}
  }

  function currentProductId() {
    var hash = (location.hash || "").match(/^#\/product\/([A-Za-z0-9_-]+)/);
    if (hash) return hash[1];
    try { return new URLSearchParams(location.search).get("id") || ""; } catch (e) { return ""; }
  }
  function currentPage() {
    if (onProduct()) return "product";
    if (/products/.test(location.pathname)) return "products";
    if (/home/.test(location.pathname) || location.hash) return "home";
    return "welcome";
  }
  /* كلمة بحث من غير نتيجة: مرة واحدة لكل كلمة في الجلسة، والخادم بيمنع التكرار باليوم. */
  var sentMisses = {};
  window.__aldawlySearchMiss = function (term) {
    term = String(term || "").trim().slice(0, 60);
    if (term.length < 2 || sentMisses[term.toLowerCase()]) return;
    sentMisses[term.toLowerCase()] = 1;
    var body = JSON.stringify({ term: term, visitorId: visitorId, day: cairoDay() });
    try {
      if (navigator.sendBeacon && navigator.sendBeacon("/api/search-miss", new Blob([body], { type: "application/json" }))) return;
    } catch (e) {}
    fetch("/api/search-miss", { method: "POST", headers: { "content-type": "application/json" }, body: body, keepalive: true, cache: "no-store" }).catch(function () {});
  };
  function onProduct() {
    return /(?:^|\/)product(?:\.html)?\/?$/i.test(location.pathname) || /^#\/product\//.test(location.hash || "");
  }
  var segmentStart = (onProduct() && !document.hidden) ? Date.now() : 0;
  function productSeconds() {
    var extra = segmentStart ? Math.round((Date.now() - segmentStart) / 1000) : 0;
    return productBase + extra;
  }
  function foldSegment() {
    if (!segmentStart) return;
    productBase = productSeconds();
    segmentStart = 0;
    try { sessionStorage.setItem("aldawly_session_product_sec", String(productBase)); } catch (e) {}
  }
  document.addEventListener("visibilitychange", function () {
    if (document.hidden) { foldSegment(); ping(); }
    else if (onProduct() && !segmentStart) segmentStart = Date.now();
  });
  window.addEventListener("hashchange", function () { lastPingAt = 0; setTimeout(ping, 500);
    if (onProduct() && !document.hidden && !segmentStart) segmentStart = Date.now();
    else if (!onProduct()) foldSegment();
  });

  var lastPingAt = 0;
  function ping() {
    var now = Date.now();
    if (now - lastPingAt < 8000) return;
    lastPingAt = now;
    var body = JSON.stringify({
      sessionId: sessionId, visitorId: visitorId, day: cairoDay(), source: source,
      elapsedSec: Math.min(14400, Math.round((now - startedAt) / 1000)),
      productSec: Math.min(14400, productSeconds()),
      pages: Math.min(500, pages),
      currentProduct: currentProductId(), currentPage: currentPage()
    });
    try {
      if (navigator.sendBeacon && navigator.sendBeacon("/api/session-ping", new Blob([body], { type: "application/json" }))) return;
    } catch (e) {}
    fetch("/api/session-ping", { method: "POST", headers: { "content-type": "application/json" }, body: body, keepalive: true, cache: "no-store" }).catch(function () {});
  }
  setTimeout(ping, 3000);
  setInterval(function () { if (!document.hidden) ping(); }, 60000);
  window.addEventListener("pagehide", function () { foldSegment(); lastPingAt = 0; ping(); });
})();
