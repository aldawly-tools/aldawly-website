// OneSignal Web Push service worker.
// It lives on its own scope so it never replaces the storefront service worker
// at /service-worker.js (scope "/"), which serves the offline cache.
importScripts("https://cdn.onesignal.com/sdks/web/v16/OneSignalSDK.sw.js");
