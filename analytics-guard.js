/* Aldawly analytics guard: Muse/review automation, previews, tests and the
   owner/admin device are not customers and must never enter «الناس» numbers.
   Loaded before every tracker. It only sets local exclusion marks; it sends
   nothing and reads no customer data. */
(function () {
  "use strict";
  var ADMIN_EMAILS = ["elgoharemahmoud@gmail.com", "ahmedelgohare90@gmail.com"];
  var excluded = false;
  var reason = "";
  function mark(why, persistent) {
    excluded = true;
    reason = reason || why;
    try {
      sessionStorage.setItem("dawly_analytics_excluded_v1", "1");
      if (persistent) {
        localStorage.setItem("dawly_analytics_excluded_v1", "1");
        localStorage.setItem("dawly_hide_my_visits_v1", "1");
        document.cookie = "dawly_no_count=1; path=/; max-age=31536000; samesite=lax";
      }
    } catch (e) {}
  }
  try {
    var ua = String(navigator.userAgent || "");
    if (!ua.trim() || navigator.webdriver === true ||
        /(muse|hatch|instinct|playwright|puppeteer|selenium|webdriver|chromedriver|headless|phantom|electron|prerender|bot|crawl|spider|slurp|lighthouse|pagespeed|gtmetrix|pingdom|uptime|monitor|curl|wget|python|scrapy|postman|insomnia)/i.test(ua)) {
      mark("automation", true);
    }
    if (localStorage.getItem("dawly_analytics_excluded_v1") === "1" ||
        localStorage.getItem("dawly_hide_my_visits_v1") === "1" ||
        /(?:^|;\s*)dawly_(no_count|owner)=/.test(document.cookie || "")) {
      mark("owner-device", true);
    }
    /* A signed-in admin session on this browser (default app or aldawly-panel)
       means this is Mahmoud/Muse reviewing, even on the storefront. */
    for (var i = 0; i < localStorage.length; i++) {
      var key = String(localStorage.key(i) || "");
      if (key.indexOf("firebase:authUser:") !== 0) continue;
      var raw = String(localStorage.getItem(key) || "").toLowerCase();
      for (var j = 0; j < ADMIN_EMAILS.length; j++) {
        if (raw.indexOf(ADMIN_EMAILS[j]) > -1) mark("admin-session", true);
      }
    }
    var here = new URL(location.href);
    var ref = null;
    try { ref = document.referrer ? new URL(document.referrer) : null; } catch (e) {}
    [here, ref].forEach(function (u) {
      if (!u) return;
      var path = String(u.pathname || "").toLowerCase();
      var q = u.searchParams;
      var internalSource = /^(muse|test|monitor|preview|admin|internal)$/i.test(String(q.get("utm_source") || ""));
      if (/(^|\/)(admin|panel)(\/|$|\.html$)/.test(path) || /preview/.test(path) ||
          q.get("admin") === "1" || q.get("preview") === "1" || q.get("test") === "1" ||
          q.get("muse") === "1" || q.get("monitor") === "1" || q.get("debug") === "1" ||
          q.get("no_count") === "1" || q.get("analytics") === "off" || internalSource) {
        mark("preview-or-admin", true);
      }
    });
    if (sessionStorage.getItem("dawly_analytics_excluded_v1") === "1") {
      excluded = true;
      reason = reason || "session";
    }
  } catch (e) {
    /* If storage is unavailable we cannot prove this is a customer device on
       an admin/preview URL; the server-side checks still apply. */
  }
  window.__aldawlyAnalyticsExcluded = excluded;
  window.__aldawlyAnalyticsExcludeReason = reason;
  window.__aldawlyAnalyticsGuard = function () { return excluded; };
})();
