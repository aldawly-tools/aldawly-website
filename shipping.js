/* خانة المحافظة في التشيك أوت.
   سعر الشحن بتحدده شركة الشحن، مش المتجر، فالسايت مابيحسبش سعر شحن ولا بيعرضه في أي مكان.
   المحافظة بتتخزن على الطلب عشان يعرف يودي الطلب فين، وسطر الشحن بيقول للعميل
   «الشحن يتحدد عند التواصل» على طول. */
(function () {
  "use strict";
  if (window.DawlyShipping) return;

  var GOVERNORATES = ["القاهرة","الجيزة","الإسكندرية","القليوبية","الشرقية","الدقهلية","الغربية","المنوفية","البحيرة","كفر الشيخ","دمياط","بورسعيد","الإسماعيلية","السويس","شمال سيناء","جنوب سيناء","البحر الأحمر","الفيوم","بني سويف","المنيا","أسيوط","سوهاج","قنا","الأقصر","أسوان","الوادي الجديد","مطروح"];

  var CONTACT_LABEL = "الشحن يتحدد عند التواصل";

  /* مفيش أسعار تتحمّل خلاص؛ الدالة باقية عشان السلة بتناديها بعد ما ترسم. */
  function load() { return Promise.resolve(null); }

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

  /* الرد اللي السلة بترسمه: مفيش مبلغ خالص، والسطر بيقول إن الشحن يتحدد عند التواصل. */
  function quote() {
    return { gov: chosen(), amount: 0, known: false, label: CONTACT_LABEL };
  }

  window.DawlyShipping = { GOVERNORATES: GOVERNORATES, load: load, ensureSelect: ensureSelect, chosen: chosen, quote: quote, moneyText: moneyText };

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", function () { ensureSelect(); load(); });
  else { ensureSelect(); load(); }
})();
