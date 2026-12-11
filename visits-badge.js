/* Small public "visits" chip: reads the site's own visit counter and fills the
   number in the badge markup. The last figure seen is cached on the device and
   painted straight away, so a returning visitor gets the real number in the first
   paint instead of a placeholder that changes a moment later. */
(function () {
  var slots = document.querySelectorAll("[data-dawly-visits-count]");
  if (!slots.length) return;
  var CACHE_KEY = "dawly_visits_last";
  function fill(text) {
    for (var i = 0; i < slots.length; i++) slots[i].textContent = text;
  }
  function format(value) {
    try { return Number(value || 0).toLocaleString("en-US"); } catch (error) { return String(value || 0); }
  }
  function cached() {
    try {
      var raw = localStorage.getItem(CACHE_KEY);
      if (raw && /^[0-9]+$/.test(raw)) return Number(raw);
    } catch (error) {}
    return null;
  }
  function remember(value) {
    try { localStorage.setItem(CACHE_KEY, String(value)); } catch (error) {}
  }
  function cairoDay() {
    try {
      return new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Cairo", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
    } catch (error) {
      return new Date().toISOString().slice(0, 10);
    }
  }
  var last = cached();
  if (last !== null) fill(format(last));
  function load() {
    fetch("/api/visit-counts?day=" + encodeURIComponent(cairoDay()), { cache: "no-store", headers: { accept: "application/json" } })
      .then(function (response) {
        if (!response.ok) throw new Error(String(response.status));
        return response.json();
      })
      .then(function (data) {
        var total = Number(data && data.total) || 0;
        fill(format(total));
        remember(total);
      })
      .catch(function () { if (last === null) fill("\u2014"); });
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", load, { once: true });
  else load();
})();
