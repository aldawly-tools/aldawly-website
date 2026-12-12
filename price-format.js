/* ===== money, in one place =====
   Two rules, for the whole site:
   1. A price the shop typed is shown as it was typed, in whole pounds.
   2. A discounted price is rounded to the nearest whole pound: 10% off 9,999 is
      8,999, never 8,999.1.
   Every price formatter calls this file - storefront cards, the product page, the
   cart and the WhatsApp order text, search, the panel and the discount previews. */
(function (root) {
  "use strict";
  function whole(n) {
    var value = Number(n);
    return Number.isFinite(value) ? Math.round(value) : 0;
  }
  function money(n, locale) {
    return new Intl.NumberFormat(locale || "en-US", { maximumFractionDigits: 0 }).format(whole(n));
  }
  function after(base, percent) {
    var value = Number(base);
    if (!Number.isFinite(value)) return value;
    var p = Math.max(0, Math.min(90, Number(percent) || 0));
    return p ? Math.round(value * (1 - p / 100)) : value;
  }
  root.DawlyPrice = { whole: whole, money: money, after: after };
})(typeof window !== "undefined" ? window : this);
