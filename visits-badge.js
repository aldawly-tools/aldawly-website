/* Small public "visits" chip: reads the site's own visit counter and fills the
   number in the badge markup. Purely presentational — it never changes layout
   after first paint because the chip is already in the page markup. */
(function () {
  var slots = document.querySelectorAll("[data-dawly-visits-count]");
  if (!slots.length) return;
  function fill(text) {
    for (var i = 0; i < slots.length; i++) slots[i].textContent = text;
  }
  function cairoDay() {
    try {
      return new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Cairo", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
    } catch (error) {
      return new Date().toISOString().slice(0, 10);
    }
  }
  function format(value) {
    try { return Number(value || 0).toLocaleString("en-US"); } catch (error) { return String(value || 0); }
  }
  function load() {
    fetch("/api/visit-counts?day=" + encodeURIComponent(cairoDay()), { cache: "no-store", headers: { accept: "application/json" } })
      .then(function (response) {
        if (!response.ok) throw new Error(String(response.status));
        return response.json();
      })
      .then(function (data) { fill(format(data && data.total)); })
      .catch(function () { fill("—"); });
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", load, { once: true });
  else load();
})();
