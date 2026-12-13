/* Canonical storefront routing and Dawly installable app support. */
(function () {
  "use strict";
  var PRIMARY = "aldawly-website.pages.dev";
  var LEGACY = "aldawly-tools.github.io";
  var host = window.location.hostname.toLowerCase();

  if (host === LEGACY) {
    var path = window.location.pathname.replace(/^\/aldawly-website(?=\/|$)/, "") || "/";
    var params = new URLSearchParams(window.location.search);
    params.delete("__dawly_cart");
    var target = "https://" + PRIMARY + path +
      (params.toString() ? "?" + params.toString() : "") + window.location.hash;
    window.location.replace(target);
    return;
  }

  if (host === PRIMARY && window.location.search.indexOf("__dawly_cart") !== -1) {
    var current = new URL(window.location.href);
    current.searchParams.delete("__dawly_cart");
    window.history.replaceState({}, document.title,
      current.pathname + (current.searchParams.toString() ? "?" + current.searchParams.toString() : "") + current.hash);
  }

  // Register the offline-capable app worker on every storefront page.
  if ("serviceWorker" in navigator && location.protocol === "https:") {
    window.addEventListener("load", function () {
      navigator.serviceWorker.register("/service-worker.js", { scope: "/", updateViaCache: "none" })
        /* بنسأل عن نسخة جديدة من الوركر في كل فتحة: أي إصلاح في المتجر (زي بوابة القفل)
           بيوصل الموبايل في أول تحميل، مش بعد يوم. */
        .then(function (registration) { try { registration.update(); } catch (_) {} })
        .catch(function (error) { console.warn("Dawly app setup:", error); });
    });
  }

  // The floating "install the app" pill is not created any more. It was added on
  // every page load and then hidden again by a text-matching script in the page,
  // which made it flash at the corner of the screen on each refresh. Browsers that
  // can install the storefront still offer it from their own menu.
})();