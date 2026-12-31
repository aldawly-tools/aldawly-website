/* الزائر يتفرّج ويتسوّق من غير حساب: الرئيسية والمنتجات وصفحة المنتج والأقسام
   والماركات والسلة كلها مفتوحة للزوار.
   الحساب مطلوب بس في الحاجات اللي بتحتاج هوية العميل: إتمام الطلب، المفضلة، وحسابي.
   بعد ما يسجّل الدخول يرجع لنفس الصفحة اللي كان رايح لها. */
(function () {
  "use strict";
  if (location.protocol === "file:") return;

  var ua = (navigator.userAgent || "").toLowerCase();
  if (/googlebot|bingbot|duckduckbot|yandex|baiduspider|applebot|facebookexternalhit|twitterbot|whatsapp|telegrambot|linkedinbot|slackbot|discordbot|crawler|spider|preview/.test(ua)) return;

  var state = "unknown";   /* unknown | in | out */
  var waiting = [];
  var checking = false;
  var leaving = false;

  var GATED_PATHS = ["/favorites", "/favorites.html", "/account", "/account.html"];
  var GATED_HASH = [/^#\/favorites(?:$|[/?])/, /^#\/account(?:$|[/?])/];

  function profile() {
    try {
      var c = JSON.parse(localStorage.getItem("dawly-customer-profile") || "null");
      if (c && (String(c.name || "").trim() || String(c.phone || "").trim() || String(c.email || "").trim())) return c;
    } catch (_) {}
    return null;
  }

  /* المسارات اللي لسه محتاجة حساب */
  function needsAccount() {
    var p = location.pathname || "/";
    if (GATED_PATHS.indexOf(p) > -1) return true;
    var h = location.hash || "";
    for (var i = 0; i < GATED_HASH.length; i++) if (GATED_HASH[i].test(h)) return true;
    return false;
  }

  function nextTarget() {
    var p = location.pathname || "/";
    if (p === "/" || p === "/index.html") return "home.html";
    return p.replace(/^\//, "") + (location.search || "") + (location.hash || "");
  }

  function goLogin(next) {
    if (leaving) return;
    leaving = true;
    try { sessionStorage.setItem("aldawly-entered", "1"); } catch (_) {}
    location.replace("/?next=" + encodeURIComponent(next || nextTarget()));
  }

  function settle(value) {
    state = value ? "in" : "out";
    var list = waiting;
    waiting = [];
    for (var i = 0; i < list.length; i++) { try { list[i](state === "in"); } catch (_) {} }
    if (state === "out" && needsAccount()) goLogin();
  }

  function verify() {
    if (checking) return;
    checking = true;
    if (!window.fetch) { settle(!!profile()); return; }
    fetch("/api/customer-auth/me", { credentials: "same-origin", cache: "no-store", headers: { "Accept": "application/json" } })
      .then(function (r) {
        if (r.status === 401) return { customer: null };
        return r.ok ? r.json() : null;
      })
      .then(function (data) {
        /* خطأ شبكة/خادم: البروفايل المحفوظ هو اللي بيقرر، وما بنطردش حد */
        if (!data) { settle(!!profile()); return; }
        if (data.customer) {
          try { localStorage.setItem("dawly-customer-profile", JSON.stringify(data.customer)); } catch (_) {}
          settle(true);
        } else {
          try { localStorage.removeItem("dawly-customer-profile"); } catch (_) {}
          settle(false);
        }
      })
      .catch(function () { settle(!!profile()); });
  }

  window.AldawlyGate = {
    signedIn: function () { return state === "in"; },
    /* true لو العميل مسجّل، ولو مش مسجّل بترجّعه لصفحة الدخول وترجع false */
    ensureSignedIn: function (next) {
      return new Promise(function (resolve) {
        if (state === "in") return resolve(true);
        var done = function (ok) {
          if (ok) return resolve(true);
          goLogin(next || nextTarget());
          resolve(false);
        };
        if (state === "out") return done(false);
        waiting.push(done);
        verify();
      });
    }
  };

  function check() {
    if (needsAccount()) {
      if (state === "in") return;
      if (state === "out") { goLogin(); return; }
      verify();   /* لسه مش عارفين: نستنى نتيجة /me وبعدها نقرر */
      return;
    }
    /* صفحة مفتوحة للزوار: نتأكد في الخلفية بس عشان البروفايل يفضل مظبوط */
    verify();
  }

  check();
  window.addEventListener("hashchange", check);
})();
