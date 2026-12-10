/* Storefront push opt-in bar.
   Only appears when the page is opened with ?push=1, so nothing changes for real
   visitors until that flag is dropped. It sits in the page flow under the header, so
   it never covers the header, the cart or the product grid.

   Tapping it rebuilds the OneSignal subscription from scratch: a subscription left over
   from a previous OneSignal app cannot be adopted by the new one, and the SDK then
   resolves optIn() without creating anything. */
(function () {
  "use strict";

  if (!/[?&]push=1(&|$)/.test(window.location.search)) return;

  var BAR_ID = "dawlyPushBar";

  function text(node, value) {
    if (node) node.textContent = value;
  }

  function errorText(error) {
    if (!error) return "unknown";
    return (error.name ? error.name + ": " : "") + (error.message || String(error));
  }

  function subscriptionOf(OneSignal) {
    try {
      if (!OneSignal || !OneSignal.User) return null;
      return OneSignal.User.PushSubscription || OneSignal.User.pushSubscription || null;
    } catch (error) {
      return null;
    }
  }

  function hasId(OneSignal) {
    var subscription = subscriptionOf(OneSignal);
    return !!(subscription && subscription.id);
  }

  function withOneSignal(callback) {
    var ready = window.__oneSignalInstance;
    if (ready) return callback(ready);
    window.OneSignalDeferred = window.OneSignalDeferred || [];
    return new Promise(function (resolve) {
      window.OneSignalDeferred.push(function (OneSignal) {
        resolve(callback(OneSignal));
      });
    });
  }

  function buildBar() {
    var bar = document.createElement("div");
    bar.id = BAR_ID;
    bar.setAttribute("role", "region");
    bar.setAttribute("aria-label", "تفعيل الإشعارات");
    bar.style.cssText = [
      "display:flex", "align-items:center", "gap:10px", "flex-wrap:wrap",
      "margin:10px auto 0", "max-width:1120px", "width:calc(100% - 24px)",
      "box-sizing:border-box", "padding:10px 12px",
      "background:#fff", "border:1px solid #f3d3d4", "border-right:4px solid #d71920",
      "border-radius:10px", "box-shadow:0 4px 14px rgba(23,25,28,.08)",
      "font-family:inherit", "direction:rtl", "position:relative", "z-index:5"
    ].join(";");

    var label = document.createElement("span");
    label.id = BAR_ID + "Text";
    label.style.cssText = "flex:1 1 180px;min-width:0;font:700 14px/1.5 inherit;color:#17191c;";
    text(label, "فعّل إشعارات الطلبات والعروض");

    var button = document.createElement("button");
    button.type = "button";
    button.id = BAR_ID + "Button";
    button.style.cssText = [
      "border:0", "border-radius:8px", "background:#d71920", "color:#fff",
      "padding:9px 16px", "font:800 14px/1 inherit", "cursor:pointer", "white-space:nowrap"
    ].join(";");
    text(button, "تفعيل");

    var close = document.createElement("button");
    close.type = "button";
    close.setAttribute("aria-label", "إغلاق");
    close.style.cssText = [
      "border:0", "background:transparent", "color:#4b535d", "font:700 18px/1 inherit",
      "padding:4px 2px", "cursor:pointer", "line-height:1"
    ].join(";");
    text(close, "×");

    bar.appendChild(label);
    bar.appendChild(button);
    bar.appendChild(close);

    close.addEventListener("click", function () { bar.remove(); });
    button.addEventListener("click", function () { activate(bar, label, button); });

    return bar;
  }

  function mountBar() {
    if (document.getElementById(BAR_ID)) return;
    var bar = buildBar();
    var anchor = document.querySelector("header.site-header") || document.querySelector("header") || document.body.firstElementChild;
    if (anchor && anchor.parentNode) {
      anchor.parentNode.insertBefore(bar, anchor.nextSibling);
    } else {
      document.body.insertBefore(bar, document.body.firstChild);
    }
  }

  function activate(bar, label, button) {
    if (!("Notification" in window) || !("serviceWorker" in navigator) || !window.isSecureContext) {
      text(label, "الإشعارات تحتاج رابط HTTPS ومتصفحًا حديثًا.");
      return;
    }
    if (Notification.permission === "denied") {
      text(label, "الإشعارات محظورة لهذا الموقع. اسمح بها من إعدادات المتصفح ثم أعد المحاولة.");
      return;
    }
    button.disabled = true;
    button.style.opacity = ".7";
    text(label, "جارٍ التفعيل…");

    var permission = Notification.permission === "granted"
      ? Promise.resolve("granted")
      : Notification.requestPermission();

    permission.then(function (result) {
      if (result !== "granted") {
        text(label, "لم يتم السماح بالإشعارات.");
        button.disabled = false;
        button.style.opacity = "1";
        return;
      }
      return withOneSignal(function (OneSignal) {
        return run(OneSignal, label, button);
      });
    }).catch(function (error) {
      text(label, "تعذر التفعيل: " + errorText(error));
      button.disabled = false;
      button.style.opacity = "1";
    });
  }

  function run(OneSignal, label, button) {
    if (!OneSignal) {
      text(label, "لم يكتمل تشغيل خدمة الإشعارات. حدّث الصفحة وحاول مرة أخرى.");
      return;
    }
    return OneSignal.User.PushSubscription.optIn()
      .catch(function () { /* handled by the rebuild below */ })
      .then(function () {
        if (hasId(OneSignal)) return true;
        return rebuild(OneSignal, label);
      })
      .then(function (subscribed) {
        if (!subscribed) {
          text(label, "لم يكتمل الاشتراك. اضغط تفعيل مرة أخرى، أو أرسل لنا صورة لهذه الرسالة.");
          button.disabled = false;
          button.style.opacity = "1";
          return;
        }
        return OneSignal.User.addTag("store_admin", "true").catch(function () {})
          .then(function () {
            text(label, "تم تفعيل إشعارات الطلبات والعروض على هذا الهاتف ✓");
            button.remove();
            window.setTimeout(function () { if (barVisible()) barVisible().remove(); }, 6000);
          });
      })
      .catch(function (error) {
        text(label, "تعذر التفعيل: " + errorText(error).slice(0, 80));
        button.disabled = false;
        button.style.opacity = "1";
      });
  }

  function barVisible() {
    return document.getElementById(BAR_ID);
  }

  /* Rebuilds the browser subscription under the current app: an existing subscription
     made with another app's key is dropped, the worker is re-registered, then optIn. */
  function rebuild(OneSignal, label) {
    var step = function (value) { text(label, "جارٍ التفعيل… " + value); };
    return navigator.serviceWorker.getRegistrations().then(function (registrations) {
      var pushRegistration = registrations.filter(function (registration) {
        return String(registration.scope).indexOf("/push/") !== -1;
      })[0];
      var existing = pushRegistration && pushRegistration.pushManager
        ? pushRegistration.pushManager.getSubscription()
        : Promise.resolve(null);
      return existing.then(function (subscription) {
        if (!subscription) return null;
        step("تنظيف الاشتراك القديم");
        return subscription.unsubscribe().then(function () { return pushRegistration; });
      }).then(function (registration) {
        return OneSignal.User.PushSubscription.optOut().catch(function () {})
          .then(function () { return registration; });
      }).then(function (registration) {
        if (!registration) return null;
        step("تحديث عامل الإشعارات");
        return registration.unregister().catch(function () {});
      }).then(function () {
        return navigator.serviceWorker.register("/push/OneSignalSDKWorker.js", { scope: "/push/" });
      }).then(function () {
        return new Promise(function (resolve) { setTimeout(resolve, 900); });
      }).then(function () {
        step("إنشاء الاشتراك");
        return OneSignal.User.PushSubscription.optIn();
      }).then(function () {
        return hasId(OneSignal);
      });
    });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", mountBar);
  } else {
    mountBar();
  }
})();
