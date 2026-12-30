(function () {
  window.OneSignalDeferred = window.OneSignalDeferred || [];
  window.__oneSignalInstance = null;
  window.__oneSignalLoadError = null;
  window.__oneSignalCorrectOrigin = null;

  function initializeOneSignal() {
    if (window.__oneSignalScriptStarted) return;
    window.__oneSignalScriptStarted = true;

    // Notifications are useful, but they should not compete with the storefront's
    // first render, product catalog, or images.
    window.OneSignalDeferred.push(async function (OneSignal) {
      try {
        await OneSignal.init({
          appId: "d87b624d-3b5b-46a9-aac0-ff545ae24022",
          serviceWorkerPath: "push/OneSignalSDKWorker.js",
          serviceWorkerParam: { scope: "/push/" },
          // Without this the SDK ignores the two lines above and looks for its worker
          // at the app's default scope (/), where the storefront worker lives. It then
          // finds no registration of its own and subscription creation dies silently.
          serviceWorkerOverrideForTypical: true,
          notifyButton: { enable: false },
          // Never ask for notifications by itself: the dashboard's automatic
          // slide-down prompt used to drop in at the top of the page on its own,
          // in English, a few seconds after every visit. Opting in is now only
          // ever the result of a click (the ?push=1 bar or the admin panel).
          autoPrompt: false,
          promptOptions: {
            slidedown: { prompts: [{ type: "push", autoPrompt: false, enabled: false }] },
            native: { enabled: false, autoPrompt: false },
            fullscreen: { enabled: false },
            customlink: { enabled: false }
          }
        });
        window.__oneSignalInstance = OneSignal;
        // The dashboard's automatic slide-down prompt wins inside the SDK, so if it
        // still gets inserted, take it away before it can be seen: it is an English
        // "subscribe" bar that drops in at the top of the page by itself on a visit.
        // Subscribing still works from the ?push=1 bar and from the admin panel.
        if (window.MutationObserver) {
          new MutationObserver(function (records) {
            for (var i = 0; i < records.length; i++) {
              var added = records[i].addedNodes;
              for (var j = 0; j < added.length; j++) {
                var node = added[j];
                if (!node || node.nodeType !== 1) continue;
                var bar = node.id === "onesignal-slidedown-container"
                  ? node
                  : (node.querySelector ? node.querySelector("#onesignal-slidedown-container") : null);
                if (bar && bar.parentNode) bar.parentNode.removeChild(bar);
              }
            }
          }).observe(document.documentElement, { childList: true, subtree: true });
        }
      } catch (error) {
        window.__oneSignalLoadError = error && error.message ? error.message : String(error);
        /* The OneSignal app is bound to one site origin in its dashboard
           (Settings > Push & in-app setup > Web > Site URL) and the SDK
           refuses to start anywhere else with "Can only be used on: <origin>".
           The store moved domains, so remember that origin: the activation
           page sends the owner there, where activation works, until the
           dashboard Site URL is updated to the current domain. */
        var match = /Can only be used on:\s*(\S+)/.exec(window.__oneSignalLoadError);
        if (match) window.__oneSignalCorrectOrigin = match[1].replace(/\/$/, "");
        window.dispatchEvent(new CustomEvent("onesignal-load-error", {
          detail: { message: window.__oneSignalLoadError, correctOrigin: window.__oneSignalCorrectOrigin }
        }));
        console.warn("OneSignal initialization failed: " + window.__oneSignalLoadError);
      }
    });

    var script = document.createElement("script");
    script.src = "https://cdn.onesignal.com/sdks/web/v16/OneSignalSDK.page.js";
    script.async = true;
    script.onerror = function () {
      window.__oneSignalLoadError = "تعذر الوصول إلى cdn.onesignal.com";
      console.warn("OneSignal SDK could not be downloaded. Push registration is unavailable.");
    };
    document.head.appendChild(script);
  }

  function scheduleOneSignal() {
    if ("requestIdleCallback" in window) {
      window.requestIdleCallback(initializeOneSignal, { timeout: 5000 });
    } else {
      window.setTimeout(initializeOneSignal, 1800);
    }
  }

  if (document.readyState === "complete") {
    scheduleOneSignal();
  } else {
    window.addEventListener("load", scheduleOneSignal, { once: true });
    // Avoid waiting indefinitely on a slow third-party resource delaying window.load.
    window.setTimeout(scheduleOneSignal, 5000);
  }
})();
