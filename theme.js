/* وضع النهار اتشال بطلب صاحبه. الملف ده فاضل بس عشان أي متصفح لسه معاه نسخة قديمة
   من الصفحة ميحصلهوش وضع نهار: بنشيل الاختيار المحفوظ وأي أثر ليه. */
(function () {
  try { localStorage.removeItem("dawly-theme"); } catch (e) {}
  var root = document.documentElement;
  if (root.getAttribute("data-theme") === "day") root.removeAttribute("data-theme");
  if (root.id === "dawly-theme-root") root.removeAttribute("id");
  function clean() {
    var toggles = document.querySelectorAll(".theme-toggle");
    for (var i = 0; i < toggles.length; i++) toggles[i].remove();
    var links = document.querySelectorAll('link[href*="theme.css"]');
    for (var j = 0; j < links.length; j++) links[j].remove();
  }
  clean();
  document.addEventListener("DOMContentLoaded", clean);
})();
