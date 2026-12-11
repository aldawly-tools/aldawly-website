/* Asks for a Google review, once the site has confirmed an order was recorded.
 *
 * The trigger is the site's own save confirmation, not the click that opens WhatsApp:
 * an abandoned cart, a failed save or a customer who never reaches checkout produces
 * nothing. The card sits inside the WhatsApp step of the cart drawer as plain content,
 * so it cannot cover the cart, the checkout fields or the WhatsApp button, and closing
 * the drawer or dismissing the card leaves the order and the cart untouched.
 *
 * The Google link opens in a new tab so the customer keeps this page either way.
 */
(function () {
  "use strict";
  if (window.__dawlyReviewAsk) return;
  window.__dawlyReviewAsk = true;

  var GOOGLE_REVIEW_URL = "https://search.google.com/local/writereview?placeid=ChIJDYvc2P7J9xQRcUhJcLRPI3k&source=g.page.m.nd._&laa=nmx-reviews-dialog";
  var DISMISS_KEY = "dawly_review_ask_dismissed";
  var confirmedOrder = "";
  var shown = false;
  var showTimer = 0;

  function dismissedFor(orderNumber) {
    try { return sessionStorage.getItem(DISMISS_KEY) === String(orderNumber); } catch (error) { return false; }
  }

  function rememberDismiss(orderNumber) {
    try { sessionStorage.setItem(DISMISS_KEY, String(orderNumber)); } catch (error) {}
  }

  function injectStyles() {
    if (document.getElementById("dawlyReviewAskCss")) return;
    var style = document.createElement("style");
    style.id = "dawlyReviewAskCss";
    style.textContent = [
      '#cartDrawer #dawlyReviewAsk{display:block;margin:16px 0 4px;padding:14px;border:1px solid #e3e7ec;border-radius:14px;background:#fbfcfd;text-align:start;direction:rtl}',
      '#cartDrawer #dawlyReviewAsk[hidden]{display:none!important}',
      '#cartDrawer #dawlyReviewAsk .dra-head{display:flex;align-items:center;gap:8px;margin:0 0 6px}',
      '#cartDrawer #dawlyReviewAsk .dra-star{color:#f5a623!important;-webkit-text-fill-color:#f5a623!important;font-size:13px;letter-spacing:1px;direction:ltr;line-height:1}',
      '#cartDrawer #dawlyReviewAsk strong{font-size:14.5px;color:#14181d!important;-webkit-text-fill-color:#14181d!important;font-weight:900}',
      '#cartDrawer #dawlyReviewAsk .dra-text{margin:0 0 12px;font-size:13px;line-height:1.85;color:#4a545e!important;-webkit-text-fill-color:#4a545e!important;font-weight:600;text-align:start}',
      '#cartDrawer #dawlyReviewAsk .dra-go{display:flex!important;align-items:center;justify-content:center;min-height:46px;padding:11px 14px;border:1px solid #d71920!important;border-radius:11px;background:#fff!important;color:#a91e29!important;-webkit-text-fill-color:#a91e29!important;font-size:14px;font-weight:900;text-decoration:none!important;text-align:center;line-height:1.6}',
      '#cartDrawer #dawlyReviewAsk .dra-go:focus-visible{outline:3px solid #d7192055!important;outline-offset:2px}',
      '#cartDrawer #dawlyReviewAsk .dra-foot{display:flex;align-items:center;justify-content:space-between;gap:10px;margin-top:10px}',
      '#cartDrawer #dawlyReviewAsk .dra-no{padding:7px 10px;border:0;border-radius:9px;background:transparent;color:#6b737b!important;-webkit-text-fill-color:#6b737b!important;font:800 12.5px Tahoma,Arial,sans-serif;cursor:pointer;text-decoration:underline}',
      '#cartDrawer #dawlyReviewAsk .dra-hint{font-size:11.5px;color:#8b939b!important;-webkit-text-fill-color:#8b939b!important}',
      '#cartDrawer #dawlyReviewAsk.is-done .dra-go,#cartDrawer #dawlyReviewAsk.is-done .dra-no{display:none!important}'
    ].join("");
    document.head.appendChild(style);
  }

  function build(orderNumber) {
    var step = document.getElementById("checkoutWhatsappStep");
    if (!step) return null;
    var previous = document.getElementById("dawlyReviewAsk");
    if (previous && previous.parentNode) previous.parentNode.removeChild(previous);
    injectStyles();

    var card = document.createElement("div");
    card.className = "dawly-review-ask";
    card.id = "dawlyReviewAsk";
    card.setAttribute("role", "note");
    card.setAttribute("aria-label", "طلب تقييم على جوجل");
    card.innerHTML =
      '<div class="dra-head"><span class="dra-star" aria-hidden="true">★★★★★</span><strong>شكرًا لطلبك من الدولي</strong></div>' +
      '<p class="dra-text">لو حابب تساعدنا، قيّمنا على جوجل. دقيقة من وقتك بتخلي عملاء تانيين يلاقونا.</p>' +
      '<a class="dra-go" id="dawlyReviewAskGo" href="' + GOOGLE_REVIEW_URL + '" target="_blank" rel="noopener noreferrer">قيّمنا على جوجل</a>' +
      '<div class="dra-foot"><button class="dra-no" id="dawlyReviewAskNo" type="button">مش دلوقتي</button><span class="dra-hint">بيفتح في تاب جديد</span></div>';

    var backButton = step.querySelector('[data-checkout-step="review"]');
    if (backButton && backButton.parentNode === step) step.insertBefore(card, backButton);
    else step.appendChild(card);

    var no = card.querySelector("#dawlyReviewAskNo");
    if (no) no.addEventListener("click", function () {
      rememberDismiss(orderNumber);
      card.hidden = true;
    });

    var go = card.querySelector("#dawlyReviewAskGo");
    if (go) go.addEventListener("click", function () {
      card.classList.add("is-done");
      var text = card.querySelector(".dra-text");
      if (text) text.textContent = "تمام، شكرًا ليك. التقييم فتح في تاب جديد.";
    });

    return card;
  }

  function show() {
    if (shown || !confirmedOrder) return;
    if (dismissedFor(confirmedOrder)) return;
    if (build(confirmedOrder)) shown = true;
  }

  function onVisible() {
    if (document.hidden) return;
    document.removeEventListener("visibilitychange", onVisible);
    show();
  }

  function scheduleShow() {
    if (!confirmedOrder || shown) return;
    /* The WhatsApp tab usually takes focus straight after checkout. Wait for the
       customer to come back rather than asking a question they cannot see. */
    if (document.hidden) {
      document.removeEventListener("visibilitychange", onVisible);
      document.addEventListener("visibilitychange", onVisible);
      return;
    }
    window.clearTimeout(showTimer);
    showTimer = window.setTimeout(show, 1600);
  }

  window.addEventListener("dawly:order-confirmed", function (event) {
    var detail = event && event.detail;
    confirmedOrder = String((detail && detail.orderNumber) || "1");
    shown = false;
    scheduleShow();
  });
})();
