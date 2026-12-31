/* تسجيل الدخول إجباري: العميل اللي مش مسجّل يروح لصفحة تسجيل الدخول الأول،
   وبعد ما يسجّل يرجع لنفس الصفحة اللي كان رايح لها.
   لينكات المنتجات المباشرة (من واتساب وجوجل) تفضل مفتوحة للزوار،
   ومحركات البحث ومنصات المشاركة ما تتقفلش عليها الصفحات. */
(function () {
  "use strict";
  if (location.protocol === "file:") return;

  var ua = (navigator.userAgent || "").toLowerCase();
  if (/googlebot|bingbot|duckduckbot|yandex|baiduspider|applebot|facebookexternalhit|twitterbot|whatsapp|telegrambot|linkedinbot|slackbot|discordbot|crawler|spider|preview/.test(ua)) return;

  function isProductDirect() {
    var p = location.pathname || "/";
    if (p === "/product" || p === "/product.html" || p.indexOf("/go/") === 0 || /^\/DL[0-9]+/i.test(p)) return true;
    return /^#\/product\//.test(location.hash || "");
  }

  function profile() {
    try {
      var c = JSON.parse(localStorage.getItem("dawly-customer-profile") || "null");
      if (c && (String(c.name || "").trim() || String(c.phone || "").trim() || String(c.email || "").trim())) return c;
    } catch (_) {}
    return null;
  }

  function nextTarget() {
    var p = location.pathname || "/";
    if (p === "/" || p === "/index.html") return "home.html";
    return p.replace(/^\//, "") + (location.search || "") + (location.hash || "");
  }

  function goLogin() {
    try { sessionStorage.setItem("aldawly-entered", "1"); } catch (_) {}
    location.replace("/login.html?next=" + encodeURIComponent(nextTarget()));
  }

  var verified = false;
  function verify() {
    if (verified || !window.fetch) return;
    verified = true;
    fetch("/api/customer-auth/me", { credentials: "same-origin", cache: "no-store", headers: { "Accept": "application/json" } })
      .then(function (r) {
        if (r.status === 401) return { customer: null };
        return r.ok ? r.json() : null;
      })
      .then(function (data) {
        if (!data) return; /* خطأ شبكة/خادم: ما نطردش عميل مسجّل */
        if (data.customer) {
          try { localStorage.setItem("dawly-customer-profile", JSON.stringify(data.customer)); } catch (_) {}
        } else {
          try { localStorage.removeItem("dawly-customer-profile"); } catch (_) {}
          if (!isProductDirect()) goLogin();
        }
      })
      .catch(function () {});
  }

  function check() {
    if (isProductDirect()) { if (profile()) verify(); return; }
    if (!profile()) { goLogin(); return; }
    verify();
  }

  check();
  window.addEventListener("hashchange", check);
})();
