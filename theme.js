/* وضع النهار والليلي.
   الاختيار بيتحفظ في المتصفح، ولو مفيش اختيار بنمشي على إعداد الموبايل نفسه.
   الملف بيتحمّل في الهيد قبل الرسم عشان الصفحة ما ترمشش بالوضع الغلط. */
(function () {
  var KEY = "dawly-theme";
  var root = document.documentElement;
  /* The store's own styles pin their colours with html body#v3root#v3root#v3root, so the day
     rules need at least as much weight. One stable id on <html>, repeated, is enough. */
  if (!root.id) root.id = "dawly-theme-root";

  function stored() {
    try {
      var value = localStorage.getItem(KEY);
      return value === "day" || value === "night" ? value : null;
    } catch (error) { return null; }
  }
  function preferred() {
    var saved = stored();
    if (saved) return saved;
    try {
      return window.matchMedia("(prefers-color-scheme: light)").matches ? "day" : "night";
    } catch (error) { return "night"; }
  }
  /* خانات السلة بتتكتب في الـ HTML بأسلوب inline غامق، ومفيش ورقة أنماط تكسبه.
     فبنظبطه من هنا مع كل تبديل، عشان يفضل مقروء في الوضعين. */
  var DRAWER_INPUTS = ["#cartCode", "#customerName", "#customerPhone", "#customerAddress", "#customerGovernorate"];
  function syncDrawerInputs() {
    var day = root.getAttribute("data-theme") === "day";
    for (var i = 0; i < DRAWER_INPUTS.length; i++) {
      var el = document.querySelector(DRAWER_INPUTS[i]);
      if (!el || !el.style) continue;
      el.style.setProperty("background", day ? "#ffffff" : "#12161b", "important");
      el.style.setProperty("color", day ? "#141a22" : "#f2f5f8", "important");
      el.style.setProperty("-webkit-text-fill-color", day ? "#141a22" : "#f2f5f8", "important");
      el.style.setProperty("caret-color", day ? "#141a22" : "#f2f5f8", "important");
      el.style.setProperty("border", day ? "1px solid #d7dee7" : "1px solid #2a333d", "important");
    }
  }

  function paint(theme) {
    root.setAttribute("data-theme", theme);
    syncDrawerInputs();
    var button = document.getElementById("themeToggle");
    if (!button) return;
    var day = theme === "day";
    button.setAttribute("aria-pressed", day ? "true" : "false");
    button.setAttribute("title", day ? "الوضع الليلي" : "وضع النهار");
    var icon = button.querySelector(".tt-icon");
    var label = button.querySelector(".tt-label");
    if (icon) icon.textContent = day ? "🌙" : "☀️";
    if (label) label.textContent = day ? "ليلي" : "نهار";
  }
  function toggle() {
    var next = root.getAttribute("data-theme") === "day" ? "night" : "day";
    try { localStorage.setItem(KEY, next); } catch (error) {}
    paint(next);
  }
  /* صفحات المتجر بتحقن <style> جوّه الـ body بعد التحميل، فورقة الثيم لازم تكون آخر حاجة
     في المستند عشان تكسب الكاسكيد من غير معارك أولويات. */
  function hoistStylesheet() {
    var link = document.querySelector('link[href*="theme.css"]');
    if (!link) {
      link = document.createElement("link");
      link.rel = "stylesheet";
      link.href = "/theme.css?v=2";
      document.body.appendChild(link);
      return;
    }
    if (link.parentElement !== document.body) document.body.appendChild(link);
  }

  /* السلة وأجزاء تانية بتحقن <style> وقت الفتح، بعد ما الورقة تكون اتحطت في الآخر.
     المراقب ده بيرجّع ورقة الثيم لآخر المستند كل ما يتضاف حاجة جديدة. */
  function keepStylesheetLast() {
    var link = document.querySelector('link[href*="theme.css"]');
    if (!link) return;
    if (link.parentElement !== document.body || document.body.lastElementChild !== link) {
      document.body.appendChild(link);
    }
  }

  function mount() {
    if (document.getElementById("themeToggle")) return;
    hoistStylesheet();
    try {
      var pending = null;
      new MutationObserver(function () {
        if (pending) return;
        pending = setTimeout(function () { pending = null; keepStylesheetLast(); syncDrawerInputs(); }, 120);
      }).observe(document.body, { childList: true });
    } catch (error) {}
    var button = document.createElement("button");
    button.id = "themeToggle";
    button.type = "button";
    button.className = "theme-toggle";
    button.innerHTML = '<span class="tt-icon" aria-hidden="true">☀️</span><span class="tt-label">نهار</span>';
    button.addEventListener("click", toggle);
    document.body.appendChild(button);
    paint(root.getAttribute("data-theme") || preferred());
  }

  paint(preferred());
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", mount);
  else mount();
  try {
    window.matchMedia("(prefers-color-scheme: light)").addEventListener("change", function (event) {
      if (!stored()) paint(event.matches ? "day" : "night");
    });
  } catch (error) {}
})();
