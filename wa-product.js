/* رسالة الواتساب الموحّدة لأي منتج.
   كل زرار واتساب بيخص منتج (الكارت، صفحة المنتج، الطقم) بيبعت نفس الشكل:
   اسم المنتج، رابط صفحته على نفس الدومين اللي العميل واقف عليه، وسؤال جاهز
   عن السعر والمتوفر والشحن. مفيش سعر بيتكتب هنا: السؤال بيسأل عنه بس. */
(function () {
  "use strict";
  if (window.DAWLY_WA) return;

  var PHONE = "201024787222";
  var ASK = "السعر كام والمتوفر منه كام؟ والشحن لكل محافظات مصر؟";

  function productLink(id) {
    return location.origin + "/product?id=" + encodeURIComponent(String(id));
  }

  function productText(name, id, code) {
    var n = String(name == null ? "" : name).replace(/\s+/g, " ").trim();
    var c = String(code == null ? "" : code).trim();
    return "السلام عليكم، عايز أستفسر عن: " + n + (c ? "\nالكود: " + c : "") + "\n" + productLink(id) + "\n" + ASK;
  }

  function productHref(name, id, phone, code) {
    return "https://wa.me/" + (phone || PHONE) + "?text=" + encodeURIComponent(productText(name, id, code));
  }

  window.DAWLY_WA = {
    phone: PHONE,
    ask: ASK,
    productLink: productLink,
    productText: productText,
    productHref: productHref
  };
})();
