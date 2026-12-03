/* Canonical storefront routing and Dawly installable app support. */
(function () {
  "use strict";
  var PRIMARY = "aldawly-website.pages.dev";
  var LEGACY = "aldawly-tools.github.io";
  var host = window.location.hostname.toLowerCase();

  if (host === LEGACY) {
    var path = window.location.pathname.replace(/^\\/aldawly-website(?=\\/|$)/, "") || "/";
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
      navigator.serviceWorker.register("/service-worker.js", { scope: "/" })
        .catch(function (error) { console.warn("Dawly app setup:", error); });
    });
  }

  // Native install prompt on supported Android/desktop browsers.
  var deferredInstallPrompt = null;
  var isStandalone = function () {
    return window.matchMedia("(display-mode: standalone)").matches ||
      window.navigator.standalone === true;
  };
  if (isStandalone()) return;

  function addInstallControl() {
    if (document.getElementById("dawly-install-app")) return;
    var style = document.createElement("style");
    style.textContent =
      "#dawly-install-app{position:fixed;z-index:9998;left:16px;bottom:calc(18px + env(safe-area-inset-bottom));display:flex;align-items:center;gap:9px;padding:11px 16px;border:0;border-radius:999px;background:#c8101e;color:#fff;font:800 14px Cairo,Arial,sans-serif;box-shadow:0 5px 20px #0003;cursor:pointer}" +
      "#dawly-install-app svg{width:19px;height:19px;flex:none}" +
      "#dawly-install-app:focus-visible{outline:3px solid #f5c542;outline-offset:3px}" +
      "@media(min-width:901px){#dawly-install-app{bottom:22px}}" +
      "@media(prefers-reduced-motion:no-preference){#dawly-install-app{animation:dawlyInstallIn .35s ease-out}}";
    document.head.appendChild(style);
    var button = document.createElement("button");
    button.id = "dawly-install-app";
    button.type = "button";
    button.setAttribute("aria-label", "تثبيت تطبيق الدولي على الموبايل");
    button.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="5" y="2" width="14" height="20" rx="2"/><path d="M12 18h.01M12 6v7m-3-3 3 3 3-3"/></svg><span>تثبيت تطبيق الدولي</span>';
    button.addEventListener("click", async function () {
      if (deferredInstallPrompt) {
        deferredInstallPrompt.prompt();
        try {
          var choice = await deferredInstallPrompt.userChoice;
          if (choice && choice.outcome === "accepted") button.remove();
        } catch (error) { console.warn("Install prompt:", error); }
        deferredInstallPrompt = null;
        return;
      }
      var isIOS = /iphone|ipad|ipod/i.test(navigator.userAgent) ||
        (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
      if (isIOS) {
        alert("لتثبيت تطبيق الدولي على iPhone أو iPad:\\n1. اضغط على زر المشاركة في Safari.\\n2. اختر «إضافة إلى الشاشة الرئيسية».\\n3. اضغط «إضافة».");
      } else {
        alert("لتثبيت تطبيق الدولي: افتح قائمة المتصفح (⋮) ثم اختر «تثبيت التطبيق» أو «إضافة إلى الشاشة الرئيسية».");
      }
    });
    document.body.appendChild(button);
  }

  window.addEventListener("beforeinstallprompt", function (event) {
    event.preventDefault();
    deferredInstallPrompt = event;
    addInstallControl();
  });
  window.addEventListener("appinstalled", function () {
    var button = document.getElementById("dawly-install-app");
    if (button) button.remove();
    deferredInstallPrompt = null;
  });
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", addInstallControl, { once: true });
  } else {
    addInstallControl();
  }
})();