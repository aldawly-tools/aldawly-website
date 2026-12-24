/* رسالة الواتساب الموحّدة لأي منتج.
   كل زرار واتساب بيخص منتج (الكارت، صفحة المنتج، الطقم) بيبعت نفس الشكل:
   اسم المنتج، الكود لو موجود، السعر لو مكتوب على الموقع، رابط صفحته،
   وسؤال عن المتوفر والشحن. لو السعر «عند الاستفسار» ما بيتكتبش رقم
   مخترع، والرسالة بتسأل عن السعر نفسه. */
(function () {
  "use strict";
  if (window.DAWLY_WA) return;

  var PHONE = "201024787222";
  var ASK = "السعر كام والمتوفر منه كام؟ والشحن لكل محافظات مصر؟";
  var ASK_NO_PRICE = "المتوفر منه كام؟ والشحن لكل محافظات مصر؟";

  function productLink(id) {
    return location.origin + "/product?id=" + encodeURIComponent(String(id));
  }

  /* السعر بييجي رقم أو نص فيه رقم؛ «عند الاستفسار» وأي نص من غير رقم = مفيش سعر. */
  function priceAmount(price) {
    if (price == null || price === "") return null;
    if (typeof price === "number") return isFinite(price) && price > 0 ? price : null;
    var text = String(price)
      .replace(/[٠-٩]/g, function (d) { return String("٠١٢٣٤٥٦٧٨٩".indexOf(d)); })
      .replace(/[۰-۹]/g, function (d) { return String("۰۱۲۳۴۵۶۷۸۹".indexOf(d)); });
    if (/استفسار|حسب الطلب/.test(text)) return null;
    text = text.replace(/[^0-9.]/g, "");
    if (!/^[0-9]+(\.[0-9]+)?$/.test(text)) return null;
    var n = Number(text);
    return isFinite(n) && n > 0 ? n : null;
  }

  function priceText(price) {
    var amount = priceAmount(price);
    if (amount === null) return "";
    try {
      return new Intl.NumberFormat("ar-EG", { maximumFractionDigits: 2 }).format(amount) + " ج.م";
    } catch (e) {
      return String(amount) + " ج.م";
    }
  }

  function productText(name, id, code, price) {
    var n = String(name == null ? "" : name).replace(/\s+/g, " ").trim();
    var c = String(code == null ? "" : code).trim();
    var shown = priceText(price);
    var lines = ["السلام عليكم، عايز أستفسر عن: " + n];
    if (c) lines.push("الكود: " + c);
    if (shown) lines.push("السعر: " + shown);
    lines.push(productLink(id));
    lines.push(shown ? ASK_NO_PRICE : ASK);
    return lines.join("\n");
  }

  function productHref(name, id, phone, code, price) {
    return "https://wa.me/" + (phone || PHONE) + "?text=" + encodeURIComponent(productText(name, id, code, price));
  }

  window.DAWLY_WA = {
    phone: PHONE,
    ask: ASK,
    productLink: productLink,
    priceText: priceText,
    productText: productText,
    productHref: productHref
  };
})();
