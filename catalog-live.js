/* A price the owner saves has to reach a page that is already open, not only the next
   visitor. The catalogue revision is a few bytes: poll it, and refetch the catalogue only
   when it actually changed, then repaint through the same event every other script listens
   to. Hidden tabs and backgrounded phones cost nothing. */
(function () {
  "use strict";
  if (window.__dawlyCatalogLive) return;
  window.__dawlyCatalogLive = true;
  var POLL_MS = 15000;
  var rev = null;
  var busy = false;
  var timer = null;

  function refresh() {
    if (typeof window.DAWLY_REFRESH_CATALOG === "function") return window.DAWLY_REFRESH_CATALOG();
    return fetch("/api/catalog?t=" + Date.now(), {cache: "no-store", headers: {accept: "application/json"}})
      .then(function (response) { return response.ok ? response.json() : null; })
      .then(function (payload) {
        var products = payload && payload.products;
        if (!Array.isArray(products) || !products.length) return;
        window.DAWLY_PRODUCTS = products;
        window.dispatchEvent(new CustomEvent("dawly-products-updated", {detail: products}));
        window.dispatchEvent(new Event("dawly-catalog-ready"));
      });
  }

  function check() {
    if (busy || document.visibilityState === "hidden") return;
    busy = true;
    fetch("/api/catalog-rev", {cache: "no-store", headers: {accept: "application/json"}})
      .then(function (response) { return response.ok ? response.json() : null; })
      .then(function (data) {
        var next = data && Number(data.rev);
        if (!Number.isFinite(next) || next <= 0) return;
        if (rev === null) { rev = next; return; }
        if (next === rev) return;
        rev = next;
        return refresh();
      })
      .catch(function () {})
      .then(function () { busy = false; });
  }

  function start() {
    if (timer) return;
    timer = setInterval(check, POLL_MS);
  }
  function stop() {
    if (!timer) return;
    clearInterval(timer);
    timer = null;
  }

  document.addEventListener("visibilitychange", function () {
    if (document.visibilityState === "visible") { check(); start(); }
    else stop();
  });
  window.addEventListener("focus", check);
  window.addEventListener("online", check);
  if (document.visibilityState !== "hidden") { check(); start(); }
})();
