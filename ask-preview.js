/* ---- معاينة: السعر على واتساب في ٥ دقايق ----
   بتشتغل بس لما اللينك يكون فيه ?ask=1، فمفيش أي تغيير للزوار. الهدف منها إنه يشوف
   الفكرة قبل ما نقرر. مفيش أسعار هنا خالص: الشريط بيقول السعر بيوصل إمتى، وزر الكارت
   وصفحة المنتج بيودّوا على نفس المحادثة. */
(function () {
  if (!/[?&]ask=1\b/.test(location.search)) return;
  var WA = "201024787222";
  var PROMISE = "السعر بيوصلك على واتساب في خلال ٥ دقايق";

  function waLink(text) {
    return "https://wa.me/" + WA + "?text=" + encodeURIComponent(text || "عايز أعرف سعر أداة من الدولي");
  }
  /* الكتابة بس لما القيمة مختلفة: المتجر بيعيد رسم الكروت مع أي تغيير في الـDOM،
     فالكتابة المستمرة بتعمل لوب. */
  function setText(node, text) {
    if (node && node.textContent !== text) node.textContent = text;
  }
  function setAttr(node, name, value) {
    if (node && node.getAttribute(name) !== value) node.setAttribute(name, value);
  }

  var stripCss = "display:flex;align-items:center;gap:8px;margin:8px 0 0;padding:9px 11px;" +
    "border:1px solid #22303c;border-radius:12px;background:linear-gradient(180deg,#111a22,#0d141a);" +
    "color:#dbe4ec;font:800 11.5px/1.5 Tahoma,Arial,sans-serif;text-align:start";
  var dotCss = "flex:0 0 auto;width:22px;height:22px;border-radius:50%;background:#1f9d55;display:grid;place-items:center;color:#fff;font-size:12px;font-weight:900";

  /* 1) الرئيسية: شريط صغير تحت خانة البحث */
  function homeStrip() {
    var side = document.querySelector(".hside");
    var box = document.querySelector(".searchbox");
    if (!side || !box || side.querySelector(".ask-strip")) return;
    var strip = document.createElement("a");
    strip.className = "ask-strip";
    strip.href = waLink();
    strip.target = "_blank";
    strip.rel = "noopener";
    strip.setAttribute("style", stripCss + ";text-decoration:none");
    strip.innerHTML = '<span style="' + dotCss + '">✓</span><span>' + PROMISE +
      ' — ابعتلنا اسم الأداة أو صورتها.</span>';
    box.insertAdjacentElement("afterend", strip);
  }

  /* 2) الكروت: نفس الزر اللي بيقول «اسأل عن السعر»، بس بيوعد بنفس الوعد */
  function cardButtons() {
    var buttons = document.querySelectorAll(".dy-card-buy.is-ask, .product-add-cart-prominent.is-ask");
    for (var i = 0; i < buttons.length; i++) {
      var b = buttons[i];
      var card = b.closest(".product-card") || b.closest("article") || b.parentNode;
      var name = card && card.querySelector(".product-name") ? card.querySelector(".product-name").innerText.trim() : "";
      setText(b, "اسأل عن السعر على واتساب");
      setAttr(b, "href", waLink(name ? "عايز أعرف سعر: " + name : ""));
      setAttr(b, "target", "_blank");
      setAttr(b, "rel", "noopener");
    }
  }

  /* 3) صفحة المنتج: نفس الوعد تحت زر السؤال */
  function productPage() {
    var ask = document.querySelector('[data-whatsapp-share].is-ask, .detail-order-now.is-ask');
    if (!ask || document.querySelector(".ask-note")) return;
    var note = document.createElement("p");
    note.className = "ask-note";
    note.setAttribute("style", "margin:8px 0 0;font:800 11.5px/1.6 Tahoma,Arial,sans-serif;color:#8f9caa;text-align:center");
    note.textContent = PROMISE + ".";
    ask.insertAdjacentElement("afterend", note);
  }

  function run() {
    homeStrip();
    cardButtons();
    productPage();
  }
  run();
  /* المتجر بيرسم الكروت بعد ما الكتالوج يوصل، فبنعيد بعد كل رسم. */
  var pending = false;
  new MutationObserver(function () {
    if (pending) return;
    pending = true;
    requestAnimationFrame(function () { pending = false; run(); });
  }).observe(document.documentElement, { childList: true, subtree: true });
})();
