/* The «قبل ما نبعت الطلب» form: the only way an order leaves the shop.
   On the home page this markup and its logic already live inline; on every other page this file
   puts the same form on the page, so an «اطلب» button opens the name-and-mobile form instead of
   jumping to WhatsApp with no name and no number. A card carries what the form needs as data
   attributes, so the form works on any page without reading that page's catalogue code. */
(function () {
  if (window.quickOrderOpen) return; /* the home page already defines the form */

  var MARKUP = '' +
    '<div class="qo-overlay" id="qoOverlay" hidden>' +
      '<div class="qo-sheet" role="dialog" aria-modal="true" aria-labelledby="qoTitle">' +
        '<button class="qo-x" type="button" id="qoClose" aria-label="إغلاق">✕</button>' +
        '<h3 id="qoTitle">قبل ما نبعت الطلب</h3>' +
        '<p class="qo-sub" id="qoSummary"></p>' +
        '<label class="qo-label" for="qoName">اسمك</label>' +
        '<input class="qo-input" id="qoName" type="text" autocomplete="name" maxlength="80" placeholder="اكتب اسمك">' +
        '<label class="qo-label" for="qoPhone">رقم الموبايل</label>' +
        '<input class="qo-input" id="qoPhone" type="tel" inputmode="tel" autocomplete="tel" maxlength="18" placeholder="01012345678">' +
        '<p class="qo-err" id="qoErr"></p>' +
        '<button class="qo-send" id="qoSend" type="button">ابعت الطلب على واتساب</button>' +
        '<p class="qo-note">رقمك بيوصلنا مع الطلب عشان نأكده ونكلمك.</p>' +
      '</div>' +
    '</div>' +
    '<style>' +
      '.qo-overlay{position:fixed;inset:0;z-index:10060;background:rgba(6,10,14,.72);display:flex;align-items:flex-end;justify-content:center;padding:0}' +
      '.qo-overlay[hidden]{display:none}' +
      '.qo-sheet{width:min(460px,100%);background:#141a21;border:1px solid #232a33;border-radius:18px 18px 0 0;padding:18px 16px max(18px,env(safe-area-inset-bottom));position:relative;font-family:inherit}' +
      '.qo-x{position:absolute;inset-inline-end:12px;top:12px;width:32px;height:32px;border-radius:50%;border:0;background:#1e2731;color:#e8edf3;font-size:15px;font-weight:900}' +
      '.qo-sheet h3{margin:0 0 6px;font-size:17px;font-weight:900;color:#eef1f4}' +
      '.qo-sub{margin:0 0 6px;font-size:12.5px;font-weight:700;color:#9aa5b1;line-height:1.6}' +
      '.qo-label{display:block;margin:10px 0 6px;font-size:12px;font-weight:800;color:#c6ced8}' +
      '.qo-input{width:100%;height:48px;border-radius:13px;border:1px solid #2a323c;background:#0d1116;color:#eef1f4;font-family:inherit;font-size:15px;font-weight:700;padding:0 13px}' +
      '.qo-input:focus{outline:none;border-color:#c8101e;box-shadow:0 0 0 3px rgba(200,16,30,.18)}' +
      '.qo-err{margin:8px 0 0;min-height:16px;font-size:12px;font-weight:800;color:#ff6b6b}' +
      '.qo-send{width:100%;height:52px;margin-top:8px;border-radius:14px;background:#25d366;color:#06240f;font-size:15.5px;font-weight:900;border:0}' +
      '.qo-send:disabled{opacity:.6}' +
      '.qo-note{margin:10px 0 0;font-size:11.5px;font-weight:600;color:#7c8794;text-align:center}' +
      '@media (min-width:560px){.qo-overlay{align-items:center}.qo-sheet{border-radius:18px;border-bottom:1px solid #232a33}}' +
    '</style>';

  var host = document.createElement('div');
  host.innerHTML = MARKUP;
  while (host.firstChild) document.body.appendChild(host.firstChild);

  function toEn(value) {
    return String(value == null ? "" : value)
      .replace(/[\u0660-\u0669]/g, function (d) { return String(d.charCodeAt(0) - 1632); })
      .replace(/[\u06F0-\u06F9]/g, function (d) { return String(d.charCodeAt(0) - 1776); });
  }
  function normaliseEgMobile(value) {
    var digits = toEn(String(value || "")).replace(/[^0-9]/g, "");
    if (digits.indexOf("00") === 0) digits = digits.slice(2);
    if (digits.indexOf("20") === 0) digits = digits.slice(2);
    digits = digits.replace(/^0+/, "");
    return /^1[0125][0-9]{8}$/.test(digits) ? "0" + digits : "";
  }
  function cartVisitorId() {
    try { return String(localStorage.getItem("aldawly_visitor_id") || ""); } catch (_) { return ""; }
  }
  function createOrderNumber() {
    var tail = String(Math.floor(Math.random() * 100));
    if (tail.length < 2) tail = "0" + tail;
    return "DW-" + String(Date.now()).slice(-6) + tail;
  }

  var current = null;
  window.quickOrderOpen = function (cfg) {
    current = cfg;
    document.getElementById("qoSummary").textContent = cfg.summary || "";
    document.getElementById("qoErr").textContent = "";
    document.getElementById("qoName").value = "";
    document.getElementById("qoPhone").value = "";
    document.getElementById("qoOverlay").hidden = false;
    document.body.style.overflow = "hidden";
    setTimeout(function () { try { document.getElementById("qoName").focus(); } catch (_) {} }, 140);
  };
  function close() {
    document.getElementById("qoOverlay").hidden = true;
    document.body.style.overflow = "";
    current = null;
  }
  function send() {
    if (!current) return;
    var name = document.getElementById("qoName").value.trim();
    var rawPhone = document.getElementById("qoPhone").value.trim();
    var phone = normaliseEgMobile(rawPhone);
    var err = document.getElementById("qoErr");
    if (!name) { err.textContent = "اكتب اسمك الأول."; document.getElementById("qoName").focus(); return; }
    if (!phone) {
      err.textContent = rawPhone
        ? "رقم الموبايل لازم 11 رقم ويبدأ بـ 010 أو 011 أو 012 أو 015 — زي 01012345678."
        : "اكتب رقم الموبايل.";
      document.getElementById("qoPhone").focus();
      return;
    }
    err.textContent = "";
    var button = document.getElementById("qoSend");
    button.disabled = true;
    button.textContent = "جاري تجهيز الطلب…";
    var number = createOrderNumber();
    var body = {
      orderNumber: number, customerName: name, customerPhone: phone, customerAddress: "",
      visitorId: cartVisitorId(), items: current.items, totalText: current.totalText || "",
      productSubtotal: current.productSubtotal || 0, totalIsComplete: !!current.totalIsComplete
    };
    try {
      if (typeof window.DAWLY_TRACK_CONVERSION === "function") {
        window.DAWLY_TRACK_CONVERSION("whatsapp_order", { itemCount: current.items.length, productNames: current.items.map(function (i) { return i.name; }) });
      }
    } catch (_) {}
    fetch("/api/order", { method: "POST", keepalive: true, headers: { "content-type": "application/json", accept: "application/json" }, body: JSON.stringify(body) }).catch(function () {});
    /* The shop reads the order from the chat, so the name and the number go in the message
       itself, not only in the saved order behind it. */
    var finalUrl = current.url;
    try {
      var link = new URL(current.url);
      var text = link.searchParams.get("text") || "";
      link.searchParams.set("text", text + "\nالاسم: " + name + "\nالموبايل: " + phone);
      finalUrl = link.toString();
    } catch (_) {}
    var win = window.open(finalUrl, "_blank");
    if (win) { try { win.opener = null; } catch (_) {} } else { location.href = current.url; }
    button.disabled = false;
    button.textContent = "ابعت الطلب على واتساب";
    close();
  }
  document.getElementById("qoClose").addEventListener("click", close);
  document.getElementById("qoSend").addEventListener("click", send);
  document.getElementById("qoOverlay").addEventListener("click", function (event) { if (event.target === this) close(); });
  document.addEventListener("keydown", function (event) { if (event.key === "Escape" && current) close(); });

  /* Every «اطلب» on a card is a plain link that still works without JavaScript; with the form
     present, the same link opens the form first, carrying the product it stands for. */
  document.addEventListener("click", function (event) {
    var link = event.target && event.target.closest ? event.target.closest("a[data-ord]") : null;
    if (!link) return;
    var url = link.getAttribute("href") || "";
    if (!url) return;
    event.preventDefault();
    var name = link.getAttribute("data-ord-name") || "";
    var priceText = link.getAttribute("data-ord-price") || "";
    var amount = Number(link.getAttribute("data-ord-amount"));
    var priced = Number.isFinite(amount) && amount > 0;
    window.quickOrderOpen({
      items: [{
        name: name, qty: 1,
        unitPrice: priced ? priceText : "عند الاستفسار",
        unitPriceAmount: priced ? amount : null,
        unitBasePrice: priced ? amount : null,
        discountPercent: 0,
        image: link.getAttribute("data-ord-image") || "",
        imageId: link.getAttribute("data-ord-image-id") || "",
        code: link.getAttribute("data-ord-code") || "",
        brand: link.getAttribute("data-ord-brand") || ""
      }],
      summary: "منتج واحد: " + name,
      totalText: priced ? "إجمالي المنتجات: " + priceText : "الإجمالي النهائي بعد تأكيد الأسعار",
      productSubtotal: priced ? amount : 0,
      totalIsComplete: priced,
      url: url
    });
  }, true);
})();
