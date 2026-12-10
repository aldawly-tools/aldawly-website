// OneSignal Web Push service worker.
// It lives on its own scope (/push/) so it never replaces the storefront service worker
// at /service-worker.js (scope "/"), which serves the offline cache, and so it gets a
// registration of its own instead of inheriting one made under a previous app.
importScripts("https://cdn.onesignal.com/sdks/web/v16/OneSignalSDK.sw.js");
