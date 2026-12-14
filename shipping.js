/* شحن المحافظات.
   الأرقام بتيجي من /api/shipping — اللي هو بيكتبها بنفسه في اللوحة. السلة بتقراها وبس.
   محافظة من غير سعر مابتاخدش رقم: بتقول «الشحن يتحدد عند التواصل»، عشان مايبقاش فيه رقم
   متخترع ولا صفر بيتقري كأنه شحن مجاني. */
(function () {
  "use strict";
  if (window.DawlyShipping) return;

  var GOVERNORATES = ["القاهرة","الجيزة","الإسكندرية","القليوبية","الشرقية","الدقهلية","الغربية","المنوفية","البحيرة","كفر الشيخ","دمياط","بورسعيد","الإسماعيلية","السويس","شمال سيناء","جنوب سيناء","البحر الأحمر","الفيوم","بني سويف","المنيا","أسيوط","سوهاج","قنا","الأقصر","أسوان","الوادي الجديد","مطروح"];

  var cache = null;
  var cacheAt = 0;
  var inFlight = null;

  function load(force) {
    if (!force && cache && Date.now() - cacheAt < 60000) return Promise.resolve(cache);
    if (inFlight) return inFlight;
    inFlight = fetch("/api/shipping", { cache: "no-store", headers: { accept: "application/json" } })
      .then(function (response) { return response.ok ? response.json() : null; })
      .then(function (data) {
        cache = data && typeof data === "object" ? data : { rates: {}, freeOver: null };
        cacheAt = Date.now();
        inFlight = null;
        return cache;
      })
      .catch(function () {
        inFlight = null;
        return cache || { rates: {}, freeOver: null };
      });
    return inFlight;
  }

  function field() { return document.getElementById("customerGovernorate"); }
  function chosen() { var select = field(); return select ? String(select.value || "") : ""; }

  /* المحافظة هي الجزء من العنوان اللي بيحدد الشحن، فبقت خانة لوحدها فوق العنوان. */
  function ensureSelect() {
    if (document.getElementById("customerGovernorate")) return;
    var address = document.getElementById("customerAddress");
    if (!address) return;
    var holder = document.createElement("div");
    holder.className = "cdfield";
    var label = document.createElement("label");
    label.setAttribute("for", "customerGovernorate");
    label.innerHTML = "المحافظة <span>*</span>";
    var select = document.createElement("select");
    select.id = "customerGovernorate";
    select.className = "cdselect";
    select.style.cssText = "width:100%;padding:12px 14px;border-radius:12px;border:1px solid #d8dde4;background:#fff;color:#12171c;font:800 15px Cairo,Tahoma,Arial,sans-serif";
    var html = '<option value="">اختار المحافظة</option>';
    GOVERNORATES.forEach(function (gov) { html += '<option value="' + gov + '">' + gov + "</option>"; });
    select.innerHTML = html;
    try { var saved = sessionStorage.getItem("dawly_gov"); if (saved) select.value = saved; } catch (_) {}
    select.addEventListener("change", function () {
      try { sessionStorage.setItem("dawly_gov", select.value); } catch (_) {}
      window.dispatchEvent(new CustomEvent("dawly:governorate-change", { detail: { governorate: select.value } }));
    });
    holder.appendChild(label);
    holder.appendChild(select);
    var addressField = address.closest(".cdfield");
    if (addressField && addressField.parentNode) addressField.parentNode.insertBefore(holder, addressField);
    else if (address.parentNode) address.parentNode.insertBefore(holder, address);
  }

  function moneyText(value) {
    var n = Number(value) || 0;
    try {
      if (window.DP && typeof window.DP.money === "function") return window.DP.money(n, "ar-EG") + " ج.م";
    } catch (_) {}
    try { return new Intl.NumberFormat("ar-EG", { maximumFractionDigits: 0 }).format(n) + " ج.م"; }
    catch (_) { return String(n) + " ج.م"; }
  }

  /* الرد اللي السلة بترسمه: المبلغ اللي بيتضاف، والسطر اللي العميل بيقراه. */
  function quote(subtotal) {
    var gov = chosen();
    if (!gov) return { gov: "", amount: 0, known: false, label: "اختار المحافظة" };
    var rate = cache && cache.rates ? cache.rates[gov] : null;
    if (!rate || !(Number(rate.price) > 0)) return { gov: gov, amount: 0, known: false, label: "الشحن يتحدد عند التواصل" };
    var freeOver = cache && Number(cache.freeOver) > 0 ? Number(cache.freeOver) : 0;
    if (freeOver && Number(subtotal) >= freeOver) return { gov: gov, amount: 0, known: true, free: true, label: "مجاني — الطلب فوق " + moneyText(freeOver) };
    return { gov: gov, amount: Number(rate.price) || 0, known: true, days: rate.days, label: moneyText(rate.price) };
  }

  window.DawlyShipping = { GOVERNORATES: GOVERNORATES, load: load, ensureSelect: ensureSelect, chosen: chosen, quote: quote, moneyText: moneyText };

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", function () { ensureSelect(); load(); });
  else { ensureSelect(); load(); }
})();
