/* prices: one shared rule, see price-format.js - whole pounds, no fractions */
var DP = window.DawlyPrice || { money: function (n, l) { return new Intl.NumberFormat(l || "en-US", { maximumFractionDigits: 0 }).format(Math.round(Number(n) || 0)); }, after: function (b, p) { var q = Math.max(0, Math.min(90, Number(p) || 0)); return q ? Math.round(Number(b) * (1 - q / 100)) : Number(b); } };
/* ===== deep-dive product presentation (added by the restyle, self-contained) =====
   Injected style + a layout pass over the markup this file already renders.
   Nothing here creates, renames or removes a hook: every element, class and data
   attribute the other scripts use is the same node, only moved. */
(function () {
  var BUILD = 'dy-pd-2026-12';
  if (document.getElementById('dawly-product-redesign-2026-12')) return;
  var st = document.createElement('style');
  st.id = 'dawly-product-redesign-2026-12';
  var conditionCss = document.createElement("style");
  conditionCss.textContent = "#v3root#v3root #productDetail .detail-condition-badge{display:inline-flex !important;align-items:center !important;gap:6px !important;padding:5px 12px !important;border-radius:999px !important;font-size:12.5px !important;font-weight:900 !important;line-height:1 !important;white-space:nowrap !important;align-self:center !important;margin:0 12px 0 0 !important}" +
    "#v3root#v3root #productDetail .detail-condition-badge.is-new{background:#e7f6ec !important;color:#12603f !important;border:1px solid #bfe6cd !important}" +
    "#v3root#v3root #productDetail .detail-condition-badge.is-like-new{background:#fff6e5 !important;color:#8a5a00 !important;border:1px solid #f2dfb4 !important}";
  document.head.appendChild(conditionCss);
  st.textContent = "/* ===== product page: deep-dive presentation ===== */\n#v3root#v3root #productDetail article.product-detail-layout{\n  display:block !important;grid-template-columns:none !important;gap:0 !important;\n  padding:0 !important;border:0 !important;background:none !important;box-shadow:none !important;\n  max-width:1180px;margin:0 auto;\n}\n#v3root#v3root #productDetail .dy-pd-head{width:100%;max-width:1060px;margin:0 auto;padding:22px 0 2px}\n#v3root#v3root #productDetail .dy-pd-head .product-detail-category{display:inline-flex;align-items:center;gap:10px;font-size:12.5px !important;font-weight:800 !important;letter-spacing:.5px;color:#6b737b !important;margin:0 !important}\n#v3root#v3root #productDetail .dy-pd-head .product-detail-category::before{content:\"\" !important;width:22px !important;height:3px !important;border-radius:2px !important;background:#d71920 !important;display:inline-block !important;flex:none !important}\n#v3root#v3root #productDetail .dy-pd-head .product-detail-title{font-size:clamp(26px,3.5vw,43px) !important;line-height:1.18 !important;font-weight:900 !important;color:#0f1113 !important;margin:12px 0 0 !important;letter-spacing:-.3px}\n#v3root#v3root #productDetail .dy-pd-head .product-view-count{margin:12px 0 0 !important}\n\n#v3root#v3root #productDetail .product-gallery-column{width:100% !important;max-width:1060px;margin:18px auto 0 !important;padding:0 !important;display:block !important}\n#v3root#v3root #productDetail #detailImage{background:#f4f5f7 !important;border:1px solid #eceef1 !important;border-radius:20px !important;overflow:hidden !important;padding:0 !important;display:flex !important;align-items:center;justify-content:center;width:100% !important;max-width:900px !important;margin:0 auto !important}\n#v3root#v3root #productDetail #detailImage img{width:100% !important;height:auto !important;object-fit:contain !important;display:block !important;margin:0 auto !important}\n\n#v3root#v3root #productDetail .product-detail-info{display:flex !important;flex-direction:column !important;align-items:stretch !important;gap:0 !important;width:100% !important;max-width:1060px !important;margin:0 auto !important;padding:0 !important}\n#v3root#v3root #productDetail .product-detail-info>*{min-width:0;width:100% !important}\n#v3root#v3root #productDetail .product-detail-info .product-detail-price{order:1}\n#v3root#v3root #productDetail .product-detail-info .detail-stock-status{order:2}\n#v3root#v3root #productDetail .product-detail-info .product-detail-actions{order:3}\n#v3root#v3root #productDetail .product-detail-info .product-specs-column{order:4}\n#v3root#v3root #productDetail .product-detail-info .product-detail-description{order:5}\n#v3root#v3root #productDetail .product-detail-info .product-trust-strip{order:6}\n\n#v3root#v3root #productDetail .product-detail-price{display:flex !important;direction:rtl !important;justify-content:flex-start !important;text-align:right !important;flex-wrap:wrap !important;align-items:flex-start !important;gap:6px 14px !important;margin:28px 0 0 !important;padding:24px 0 0 !important;border:0 !important;border-top:1px solid #e8eaed !important;border-radius:0 !important;background:none !important;box-shadow:none !important}\n#v3root#v3root #productDetail .detail-price-value{display:flex !important;direction:rtl !important;flex-wrap:wrap !important;align-items:baseline !important;justify-content:flex-start !important;gap:4px 12px !important}\n#v3root#v3root #productDetail .detail-price-value del{order:-1;flex:0 0 100%;font-size:16px !important;font-weight:700 !important;color:#98a0a8 !important;text-decoration:line-through !important;line-height:1.3}\n#v3root#v3root #productDetail .detail-price-value strong{font-size:clamp(31px,4vw,45px) !important;font-weight:900 !important;color:#0f1113 !important;line-height:1 !important;letter-spacing:-1px}\n#v3root#v3root #productDetail .product-discount{background:#d71920 !important;color:#fff !important;-webkit-text-fill-color:#fff !important;border:0 !important;text-indent:0 !important;white-space:nowrap !important;overflow:visible !important;min-width:0 !important;font-style:normal !important;font-size:13px !important;font-weight:800 !important;padding:5px 11px !important;border-radius:999px !important;align-self:center}\n#v3root#v3root #productDetail .product-price-note{background:none !important;border:0 !important;padding:0 !important;box-shadow:none !important;border-radius:0 !important;color:#6b737b !important;font-weight:700 !important;font-size:13px !important}\n#v3root#v3root #productDetail .product-detail-price>small:last-child{flex:0 0 100%;color:#98a0a8 !important;font-size:12px !important;font-weight:600 !important;margin:2px 0 0 !important}\n\n#v3root#v3root #productDetail .detail-stock-status{margin:14px 0 0 !important;display:inline-flex !important;align-items:center;gap:9px;font-size:13.5px !important;font-weight:700 !important;color:#3f4750 !important;background:none !important;border:0 !important;padding:0 !important}\n#v3root#v3root #productDetail .detail-stock-status::before{content:\"\" !important;width:8px !important;height:8px !important;border-radius:50% !important;background:#1aa251 !important;flex:none !important;display:inline-block !important}\n\n#v3root#v3root #productDetail .product-detail-actions{display:grid !important;grid-template-columns:1fr 1fr !important;gap:12px !important;margin:20px 0 0 !important}\n#v3root#v3root #productDetail .product-detail-actions .detail-order-now{background:#d71920 !important;color:#fff !important;border:0 !important;border-radius:12px !important;padding:16px 18px !important;font-size:16px !important;font-weight:900 !important;display:inline-flex !important;align-items:center;justify-content:center;gap:9px;cursor:pointer}\n#v3root#v3root #productDetail .product-detail-actions .detail-whatsapp-button{background:#1faa53 !important;color:#fff !important;border:0 !important;border-radius:12px !important;padding:16px 18px !important;font-size:16px !important;font-weight:900 !important;display:inline-flex !important;align-items:center;justify-content:center;gap:9px;cursor:pointer}\n#v3root#v3root #productDetail .product-detail-actions .detail-share-icon{grid-column:1/-1;justify-self:start;background:none !important;border:1px solid #e2e5e9 !important;border-radius:10px !important;padding:10px 16px !important;font-size:13.5px !important;font-weight:700 !important;color:#4a5259 !important;display:inline-flex !important;align-items:center;gap:8px;cursor:pointer}\n#v3root#v3root #productDetail .product-detail-actions .detail-back-link{grid-column:1/-1;justify-self:start;color:#6b737b !important;font-size:13.5px !important;font-weight:700 !important;text-decoration:none}\n\n#v3root#v3root #productDetail .product-specs-column{width:100% !important;margin:34px 0 0 !important;padding:0 !important}\n#v3root#v3root #productDetail .product-specs{background:none !important;border:0 !important;border-radius:0 !important;padding:0 !important;box-shadow:none !important}\n#v3root#v3root #productDetail .product-specs h2{font-size:13px !important;font-weight:900 !important;letter-spacing:.7px;color:#0f1113 !important;margin:0 0 8px !important;display:flex;align-items:center;gap:10px}\n#v3root#v3root #productDetail .product-specs h2::before{content:\"\" !important;width:3px !important;height:15px !important;border-radius:2px !important;background:#d71920 !important;display:inline-block !important;flex:none !important}\n#v3root#v3root #productDetail .product-specs-table{border-top:1px solid #e8eaed}\n#v3root#v3root #productDetail .product-spec-row{display:flex !important;justify-content:space-between !important;align-items:baseline;gap:24px;padding:13px 2px !important;border:0 !important;border-bottom:1px solid #e8eaed !important;background:none !important}\n#v3root#v3root #productDetail .product-spec-row strong{font-weight:800 !important;color:#0f1113 !important;font-size:14px !important}\n#v3root#v3root #productDetail .product-spec-row span{color:#0f1113 !important;font-weight:700 !important;font-size:14.5px !important;text-align:left}\n\n#v3root#v3root #productDetail .product-detail-description{margin:28px 0 0 !important;max-width:78ch;font-size:15.5px !important;line-height:1.95 !important;color:#0f1113 !important;font-weight:600 !important;white-space:normal !important;text-align:start !important}\n#v3root#v3root #productDetail .product-detail-description p{margin:0 0 12px !important;color:#0f1113 !important;font-size:inherit !important;line-height:1.95 !important;font-weight:inherit !important}\n#v3root#v3root #productDetail .product-detail-description p:last-child{margin-bottom:0 !important}\n#v3root#v3root #productDetail .product-detail-description ul{list-style:none !important;margin:0 0 12px !important;padding:0 !important;display:flex !important;flex-direction:column !important;gap:9px !important}\n#v3root#v3root #productDetail .product-detail-description ul:last-child{margin-bottom:0 !important}\n#v3root#v3root #productDetail .product-detail-description li{position:relative !important;padding-inline-start:19px !important;color:#0f1113 !important;font-size:inherit !important;line-height:1.9 !important;font-weight:inherit !important;text-align:start !important}\n#v3root#v3root #productDetail .product-detail-description li::before{content:\"•\" !important;position:absolute !important;inset-inline-start:0 !important;top:0 !important;color:#d71920 !important;font-weight:900 !important;line-height:1.9 !important;font-size:1.05em !important}\n\n#v3root#v3root #productDetail .product-trust-strip{margin:30px 0 0 !important;padding:20px 0 0 !important;border-top:1px solid #e8eaed !important;display:grid !important;grid-template-columns:repeat(3,1fr) !important;gap:14px !important;background:none !important}\n#v3root#v3root #productDetail .product-trust-strip>div{display:flex;align-items:center;gap:9px;font-size:13px !important;font-weight:700 !important;color:#4a5259 !important;background:none !important;border:0 !important;padding:0 !important}\n\n@media (max-width:760px){\n  #v3root#v3root #productDetail .dy-pd-head{padding:14px 0 0}\n  #v3root#v3root #productDetail .dy-pd-head .product-detail-title{font-size:25px !important}\n  #v3root#v3root #productDetail #detailImage{border-radius:14px !important;max-width:100% !important}\n  #v3root#v3root #productDetail .product-gallery-column{margin-top:14px !important}\n  #v3root#v3root #productDetail .product-detail-price{margin-top:22px !important;padding-top:18px !important}\n  #v3root#v3root #productDetail .detail-price-value strong{font-size:31px !important}\n  #v3root#v3root #productDetail .product-detail-actions{grid-template-columns:1fr !important}\n  #v3root#v3root #productDetail .product-spec-row{flex-direction:column;align-items:flex-start;gap:3px}\n  #v3root#v3root #productDetail .product-spec-row span{text-align:start}\n  #v3root#v3root #productDetail .product-trust-strip{grid-template-columns:1fr !important;gap:11px !important}\n  #v3root#v3root #productDetail .product-detail-description{font-size:15px !important}\n}\n\n/* ===== desktop: image beside the details, as on the phone it stays one column ===== */\n@media (min-width:761px){\n  #v3root#v3root #productDetail article.product-detail-layout{\n    display:grid !important;\n    grid-template-columns:minmax(0,1fr) minmax(0,1.06fr) !important;\n    grid-template-rows:auto auto !important;\n    gap:22px 58px !important;\n    align-items:start !important;\n    max-width:1280px !important;\n  }\n  #v3root#v3root #productDetail .dy-pd-head{\n    grid-column:1 !important;grid-row:1 !important;\n    max-width:none !important;margin:0 !important;padding:6px 0 0 !important;\n  }\n  #v3root#v3root #productDetail .product-detail-info{\n    grid-column:1 !important;grid-row:2 !important;\n    max-width:none !important;margin:0 !important;\n  }\n  #v3root#v3root #productDetail .product-gallery-column{\n    grid-column:2 !important;grid-row:1 / span 2 !important;\n    align-self:start !important;justify-self:stretch !important;\n    max-width:none !important;margin:0 !important;\n  }\n  #v3root#v3root #productDetail #detailImage{max-width:none !important;border-radius:22px !important}\n  #v3root#v3root #productDetail .product-detail-price{\n    margin-top:18px !important;padding-top:20px !important;\n  }\n  #v3root#v3root #productDetail .product-detail-actions{margin-top:18px !important}\n  #v3root#v3root #productDetail .product-specs-column{margin-top:26px !important}\n  #v3root#v3root #productDetail .product-detail-description{margin-top:24px !important;max-width:none}\n  #v3root#v3root #productDetail .product-trust-strip{margin-top:26px !important}\n}\n@media (min-width:761px) and (max-width:1099px){\n  #v3root#v3root #productDetail article.product-detail-layout{gap:18px 36px !important;max-width:100% !important}\n}\n\n/* match the DKN deep-dive block: big image, no frame, details beside it */\n#v3root#v3root #productDetail #detailImage{background:transparent!important;border:0!important;border-radius:0!important;padding:0!important;box-shadow:none!important}\n#v3root#v3root #productDetail #detailImage img{max-width:100%!important;border-radius:0!important}\n#v3root#v3root #productDetail .product-detail-info .product-detail-description{order:1!important;margin-top:14px!important;font-size:15px!important;line-height:1.95!important}\n#v3root#v3root #productDetail .product-detail-info .product-specs-column{order:2!important;margin-top:20px!important}\n#v3root#v3root #productDetail .product-detail-info .product-detail-price{order:3!important;margin-top:24px!important;padding-top:18px!important;border-top:1px solid #e8eaed!important}\n#v3root#v3root #productDetail .product-detail-info .detail-stock-status{order:4!important;margin-top:10px!important}\n#v3root#v3root #productDetail .product-detail-info .product-detail-actions{order:5!important;margin-top:16px!important}\n#v3root#v3root #productDetail .product-detail-info .product-trust-strip{order:6!important}\n@media (min-width:761px){\n  #v3root#v3root #productDetail article.product-detail-layout{grid-template-columns:minmax(0,1.08fr) minmax(0,1fr)!important;gap:20px 46px!important}\n  #v3root#v3root #productDetail .product-gallery-column{align-self:center!important}\n}\n\n/* phone: price and button straight after the name, specs and description after */\n@media (max-width:760px){\n  #v3root#v3root #productDetail .product-detail-info .product-detail-price{order:1!important;margin-top:16px!important;padding-top:0!important;border-top:0!important}\n  #v3root#v3root #productDetail .product-detail-info .detail-stock-status{order:2!important;margin-top:8px!important}\n  #v3root#v3root #productDetail .product-detail-info .product-detail-actions{order:3!important;margin-top:14px!important}\n  #v3root#v3root #productDetail .product-detail-info .product-specs-column{order:4!important;margin-top:24px!important}\n  #v3root#v3root #productDetail .product-detail-info .product-detail-description{order:5!important;margin-top:22px!important}\n  #v3root#v3root #productDetail .product-detail-info .product-trust-strip{order:6!important}\n}\n/* phone: the name, the price and the buy button come first, the image and the long copy after.\n   display:contents lifts the info block children up so the gallery can sit between them. */\n@media (max-width:760px){\n  #v3root#v3root #productDetail article.product-detail-layout{display:flex!important;flex-direction:column!important;gap:0!important}\n  #v3root#v3root #productDetail .product-detail-info{display:contents!important}\n  #v3root#v3root #productDetail .dy-pd-head{order:1!important}\n  #v3root#v3root #productDetail .product-detail-price{order:2!important;margin-top:14px!important;padding-top:0!important;border-top:0!important}\n  #v3root#v3root #productDetail .detail-stock-status{order:3!important;margin-top:8px!important}\n  #v3root#v3root #productDetail .product-detail-actions{order:4!important;margin-top:14px!important;grid-template-columns:1fr 1fr!important;gap:10px!important}\n  #v3root#v3root #productDetail .product-detail-actions .detail-order-now,\n  #v3root#v3root #productDetail .product-detail-actions .detail-whatsapp-button{padding:15px 12px!important;font-size:15px!important}\n  #v3root#v3root #productDetail .product-gallery-column{order:0!important;margin-top:14px!important}\n  #v3root#v3root #productDetail #detailImage{max-height:44vh!important}\n  #v3root#v3root #productDetail #detailImage img{max-height:44vh!important;object-fit:contain!important}\n  #v3root#v3root #productDetail .product-specs-column{order:6!important;margin-top:22px!important}\n  #v3root#v3root #productDetail .product-detail-description{order:7!important;margin-top:20px!important}\n  #v3root#v3root #productDetail .product-trust-strip{order:9!important}\n  #v3root#v3root #productDetail .product-detail-info>*{order:8}\n  #v3root#v3root #productDetail .dy-pd-head{padding-top:6px!important}\n  #v3root#v3root #productDetail .dy-pd-head .product-detail-title{font-size:23px!important;margin-top:8px!important}\n  #v3root#v3root #productDetail .dy-pd-head .product-view-count{margin-top:6px!important}\n  #v3root#v3root #productDetail .product-detail-price{margin-top:8px!important}\n  /* الراو بتاع المواصفات بيبقى عمود على الموبايل، والقيمة كانت عرضها صفر فبتتكسر حرف حرف */\n  #v3root#v3root #productDetail .product-spec-row{align-items:stretch!important}\n  #v3root#v3root #productDetail .product-spec-row strong,\n  #v3root#v3root #productDetail .product-spec-row span{align-self:stretch!important;width:auto!important;max-width:100%!important;min-width:0!important;flex:0 0 auto!important;white-space:nowrap!important}\n  #v3root#v3root #productDetail .product-spec-row strong{flex:1 1 auto!important;min-width:0!important;white-space:normal!important;overflow-wrap:anywhere!important;padding-inline-end:10px!important}\n}\n";
  /* the product's own numbers, as chips under the title: the manufacturer part number and the
     EAN. They wrap inside the card width on the phone and never sit outside it. */
  st.textContent += "\n#v3root#v3root #productDetail .detail-id-chips{display:flex !important;flex-wrap:wrap !important;gap:8px !important;margin:12px 0 0 !important;max-width:100% !important}\n#v3root#v3root #productDetail .detail-id-chip{display:inline-flex !important;align-items:center !important;gap:7px !important;max-width:100% !important;padding:6px 11px !important;border:1px solid rgba(255,255,255,.14) !important;border-radius:999px !important;background:rgba(255,255,255,.06) !important;font-size:12px !important;font-weight:700 !important;color:#dbe2e9 !important;white-space:nowrap !important;overflow:hidden !important;text-overflow:ellipsis !important}\n#v3root#v3root #productDetail .detail-id-chip b{font-weight:800 !important;color:#9aa6b2 !important;font-size:11px !important}\n#v3root#v3root #productDetail .detail-id-chip i{font-style:normal !important;font-weight:900 !important;color:#fff !important;letter-spacing:.6px !important;unicode-bidi:plaintext !important}\n@media (max-width:760px){#v3root#v3root #productDetail .detail-id-chip{font-size:11.5px !important;padding:5px 9px !important}}";
  /* The button carries its own visible label, so it needs no second, nowrap copy in a
     ::after bubble: that bubble was invisible but still as wide as its text, which made the
     button's own box overflow on a narrow phone. */
  /* Section titles inside a description the owner wrote as one line, see renderRunOnDescription. */
  st.textContent += "\n#v3root#v3root #productDetail .product-detail-description .product-detail-desc-title{font-size:14px !important;font-weight:900 !important;letter-spacing:.2px;color:#0f1113 !important;margin:20px 0 9px !important;display:flex;align-items:center;gap:9px;line-height:1.5 !important}"
    + "\n#v3root#v3root #productDetail .product-detail-description .product-detail-desc-title::before{content:\"\" !important;width:3px;height:15px;border-radius:2px;background:#d71920 !important;display:inline-block !important;flex:none}"
    + "\n#v3root#v3root #productDetail .product-detail-description .product-detail-desc-title:first-child{margin-top:0 !important}"
    + "\n#v3root#v3root #productDetail .product-detail-description .product-desc-rows{margin:16px 0 0 !important}";
  (document.head || document.documentElement).appendChild(st);

  /* related products: show the live discount on the card, like the rest of the store */
  var relatedCss = document.createElement('style');
  relatedCss.id = 'dy-related-discount-css';
  relatedCss.textContent = "#productDetail .related-card .related-visual{position:relative !important}" +
    "html body #productDetail .related-card .related-discount{position:absolute !important;top:8px !important;" +
    "inset-inline-start:8px !important;z-index:3 !important;background:#d71920 !important;color:#fff !important;" +
    "-webkit-text-fill-color:#fff !important;border-radius:999px !important;padding:3px 9px !important;" +
    "font-size:11px !important;font-weight:800 !important;line-height:1.7 !important;letter-spacing:0 !important;" +
    "box-shadow:0 3px 8px rgba(0,0,0,.16) !important;white-space:nowrap !important}" +
    "html body #productDetail .related-card .related-price{display:flex !important;align-items:baseline !important;" +
    "gap:6px !important;flex-wrap:wrap !important;color:#b70e1b !important;font-weight:900 !important;font-size:13px !important}" +
    "html body #productDetail .related-card .related-price strong{font-size:13px !important;font-weight:900 !important}" +
    "html body #productDetail .related-card .related-price del{color:#a3a39d !important;-webkit-text-fill-color:#a3a39d !important;" +
    "font-size:11px !important;font-weight:700 !important;text-decoration:line-through !important}";
  (document.head || document.documentElement).appendChild(relatedCss);

  /* Description rows: the label keeps one line and never shrinks to nothing, the value takes the
     rest of the row and wraps. Its own style element, so nothing here depends on the long CSS
     string above staying in one piece. */
  var descRowsCss = document.createElement('style');
  descRowsCss.id = 'dy-desc-rows-css';
  descRowsCss.textContent = "#v3root#v3root #productDetail .product-desc-rows{margin:16px 0 0 !important}"
    + "#v3root#v3root #productDetail .product-desc-rows .product-spec-row{display:flex !important;align-items:baseline !important;justify-content:space-between !important;gap:16px !important;padding:13px 2px !important;border:0 !important;border-bottom:1px solid #e8eaed !important}"
    + "#v3root#v3root #productDetail .product-desc-rows .product-spec-row strong{flex:0 0 auto !important;white-space:nowrap !important;min-width:0 !important;max-width:52% !important;overflow:hidden !important;text-overflow:ellipsis !important;font-size:14px !important;font-weight:800 !important;color:#0f1113 !important}"
    + "#v3root#v3root #productDetail .product-desc-rows .product-spec-row span{flex:1 1 auto !important;min-width:0 !important;white-space:normal !important;overflow-wrap:anywhere !important;text-align:left !important;font-size:14.5px !important;font-weight:700 !important;color:#0f1113 !important;line-height:1.8 !important}"
    + "@media (max-width:760px){#v3root#v3root #productDetail .product-desc-rows .product-spec-row{align-items:baseline !important;flex-direction:row !important}#v3root#v3root #productDetail .product-desc-rows .product-spec-row strong{white-space:nowrap !important;max-width:52% !important}}";
  (document.head || document.documentElement).appendChild(descRowsCss);

  function build() {
    var root = document.getElementById('productDetail');
    if (!root) return;
    var art = root.querySelector('article.product-detail-layout');
    if (!art) return;
    var info = art.querySelector('.product-detail-info');
    if (!info) return;

    if (!art.querySelector('.dy-pd-head')) {
      var head = document.createElement('div');
      head.className = 'dy-pd-head';
      var cat = info.querySelector('.product-detail-category');
      var title = info.querySelector('.product-detail-title');
      var ids = info.querySelector('.detail-id-chips');
      var views = info.querySelector('.product-view-count');
      if (cat) head.appendChild(cat);
      if (title) head.appendChild(title);
      /* رقم المصنع بيتقفل تحت الاسم على طول: كان بيفضل جوه بلوك التفاصيل، فالموبايل كان
         بيرميه آخر الصفحة بعد الوصف. */
      if (ids) head.appendChild(ids);
      if (views) head.appendChild(views);
      if (head.children.length) art.insertBefore(head, art.firstElementChild);
    }

    /* رقم المصنع بيتحط تحت الاسم في كل مرة، مش مرة واحدة وقت بناء الهيدر: المنتج بترسم
       الأول من غير الرقم وبعدين بترسم تاني لما الكتالوج يوصل، فالرقم كان بيفضل في مكانه
       القديم جوه بلوك التفاصيل (آخر الصفحة على الموبايل). */
    var headNow = art.querySelector('.dy-pd-head');
    var idChips = info.querySelector('.detail-id-chips');
    if (headNow && idChips && idChips.parentElement !== headNow) {
      var viewsNow = headNow.querySelector('.product-view-count');
      if (viewsNow) headNow.insertBefore(idChips, viewsNow);
      else headNow.appendChild(idChips);
    }

    var specsCol = art.querySelector('.product-specs-column');
    if (specsCol && !info.contains(specsCol)) {
      var actions = info.querySelector('.product-detail-actions');
      if (actions) info.insertBefore(specsCol, actions.nextSibling);
      else info.appendChild(specsCol);
    }
    if (specsCol) specsCol.style.display = specsCol.querySelector('.product-spec-row') ? '' : 'none';
    art.setAttribute('data-dy-layout', BUILD);
  }

  function boot() {
    build();
    var root = document.getElementById('productDetail');
    if (root) new MutationObserver(function () { build(); }).observe(root, { childList: true });
    setTimeout(build, 800);
    setTimeout(build, 2000);
    setTimeout(build, 4000);
    window.addEventListener('resize', build);
    window.addEventListener('dawly-products-updated', build);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();

(function () {
  const root = document.getElementById("productDetail");
  const productId = new URLSearchParams(window.location.search).get("id");
  const fallbackProducts = Array.isArray(window.DAWLY_PRODUCTS) ? window.DAWLY_PRODUCTS.slice() : [];
  let cloudProducts = null;
  let catalogReady = false;

  let bundleSignals = null;
  let bundleSignalsRequest = null;

  function escapeHtml(value) {
    return String(value == null ? "" : value).replace(/[&<>"']/g, function (char) {
      return {"&":"&amp;","<":"&lt;",">":"&gt;","\"":"&quot;","'":"&#39;"}[char];
    });
  }
  function cleanProductCopy(value) {
    return String(value == null ? "" : value).replace(/\uFFFD/g, "").replace(/[\u200B-\u200F\u2060\uFEFF]/g, " ").replace(/\r\n?/g, "\n").replace(/[ \t]{2,}/g, " ").trim();
  }
  function youtubeUrl(value) {
    const raw = String(value == null ? "" : value).trim().replace(/[),.;،؛]+$/, "");
    if (!raw) return "";
    try {
      const candidate = /^https?:\/\//i.test(raw) ? raw : "https://" + raw;
      const parsed = new URL(candidate);
      const host = parsed.hostname.toLowerCase().replace(/^www\./, "");
      if (host !== "youtube.com" && host !== "m.youtube.com" && host !== "youtu.be" && host !== "youtube-nocookie.com") return "";
      return parsed.href;
    } catch (_) { return ""; }
  }
  /* A description written as one line with «---» between its parts reached the page as a single
     bullet with the dashes printed in the middle of the sentence. A run of dashes is a section
     break: what follows it opens with a short title, and the rest of that part is a list. This
     only runs when the text has no line break of its own, so a description already written line
     by line renders exactly as it did before. */
  const RUN_ON_TITLE_WORDS = 2;
  /* Words this shop's copy actually uses to open a new item. Deliberately short and conservative:
     a word that also appears in the middle of a phrase (مقاومة، وزن، عرض، قوة) is left out, because
     splitting there cuts a phrase in half instead of starting a new bullet. */
  const ITEM_STARTERS = ["نظام","أنظمة","ألواح","أماكن","خامات","جيب","قاعدة","وصول","تنظيم","حمل","سعة","مقاس","مقاسات","أبعاد","مناسب","مناسبة","مصنوع","قياس","ارتفاع","عمق","سماكة","يشمل","يحتوي","علبة","شنطة","حقيبة","يتوفر","متوفر","تصميم"];
  const DASH_RUN = /-{2,}|\u2013{2,}|\u2014{2,}/;
  function isItemStarter(word) {
    const bare = String(word || "").replace(/^[\s\u00ab\u00bb"'()\u060c.:\u061b\u2013\u2014-]+/, "").replace(/[\s\u00ab\u00bb"'()\u060c.:\u061b\u2013\u2014-]+$/, "");
    return !!bare && ITEM_STARTERS.indexOf(bare) !== -1;
  }
  function splitRunOnItems(text) {
    const words = String(text || "").split(/\s+/).filter(Boolean);
    const items = [];
    let current = [];
    words.forEach(function (word, index) {
      if (index && isItemStarter(word)) { items.push(current.join(" ")); current = []; }
      current.push(word);
    });
    if (current.length) items.push(current.join(" "));
    return items.map(function (item) { return item.trim(); }).filter(Boolean);
  }
  function splitRunOnTitle(segment) {
    const text = String(segment || "").trim();
    const equals = text.indexOf("=");
    if (equals > 0) {
      const head = text.slice(0, equals).trim();
      const tail = text.slice(equals + 1).trim();
      if (head && head.split(/\s+/).length <= 3 && tail) return { title: head, body: tail };
    }
    const words = text.split(/\s+/);
    if (words.length <= RUN_ON_TITLE_WORDS + 2) return { title: "", body: text };
    return { title: words.slice(0, RUN_ON_TITLE_WORDS).join(" "), body: words.slice(RUN_ON_TITLE_WORDS).join(" ") };
  }
  function renderRunOnDescription(raw) {
    const text = String(raw || "").replace(/^[\s*\u2022\u00b7]+/, "");
    const segments = text.split(/\s*(?:-{2,}|\u2013{2,}|\u2014{2,})\s*/).map(function (part) {
      return part.replace(/^[\s*\u2022\u00b7]+/, "").trim();
    }).filter(function (part) { return part.length; });
    if (segments.length < 2) return "";
    const out = [];
    segments.forEach(function (segment, index) {
      if (!index) { out.push("<p>" + linkifyYouTubeText(segment) + "</p>"); return; }
      const split = splitRunOnTitle(segment);
      if (split.title) out.push('<p class="product-detail-desc-title">' + escapeHtml(split.title) + "</p>");
      const items = splitRunOnItems(split.body);
      if (items.length > 1) {
        out.push('<ul class="product-detail-bullets">' + items.map(function (item) {
          return "<li>" + linkifyYouTubeText(item) + "</li>";
        }).join("") + "</ul>");
      } else if (split.body) {
        out.push("<p>" + linkifyYouTubeText(split.body) + "</p>");
      }
    });
    return out.join("");
  }
  /* A product whose data carries its description as label/value rows gets the same row treatment the
     specs table already uses, so the two blocks read as one page. A product with no rows keeps the
     bullets, so nothing ever disappears from a product page. */
  function normaliseDescRows(rows) {
    if (!Array.isArray(rows)) return [];
    return rows.map(function (row) {
      if (typeof row === "string") {
        const parts = String(row).split(/[:：]/);
        if (parts.length < 2) return null;
        const label = parts.shift().trim();
        const value = parts.join(":").trim();
        return label && value ? { label: label, value: value } : null;
      }
      if (!row || typeof row !== "object") return null;
      const label = String(row.label != null ? row.label : (row.name != null ? row.name : (row.key != null ? row.key : ""))).trim();
      const value = String(row.value != null ? row.value : (row.text != null ? row.text : (row.val != null ? row.val : ""))).trim();
      return label && value ? { label: label, value: value } : null;
    }).filter(Boolean);
  }
  /* The line above the rows: the description's own opening line, before any «---» section. */
  function descIntroLine(raw) {
    let text = String(raw || "");
    if (text.indexOf("\n") !== -1) {
      const first = text.split("\n").map(function (line) { return line.trim(); }).filter(Boolean)[0] || "";
      text = first;
    } else {
      const dash = text.search(DASH_RUN);
      if (dash > 0) text = text.slice(0, dash);
    }
    return text.replace(/^[\s*\u2022\u00b7]+/, "").replace(/[\s\-\u2013\u2014]+$/, "").trim();
  }
  function renderDescRows(intro, rows) {
    const out = [];
    if (intro) out.push("<p>" + linkifyYouTubeText(intro) + "</p>");
    out.push('<div class="product-specs-table product-desc-rows">' + rows.map(function (row) {
      return '<div class="product-spec-row"><strong>' + escapeHtml(row.label) + '</strong><span>' + formatSpecValue(row.value) + '</span></div>';
    }).join("") + "</div>");
    return out.join("");
  }
  /* The description block on its own, so a preview page can render a layout with the real renderer
     and the real CSS. It renders only; the product page never calls it. */
  window.DAWLY_RENDER_DESCRIPTION = function (value, rows) { return renderDescription(value, rows); };
  function renderDescription(value, rows) {
    const raw = cleanProductCopy(value || "للاستفسار عن مواصفات المنتج وتفاصيله، تواصل معنا مباشرة.");
    const rowList = normaliseDescRows(rows);
    if (rowList.length) return renderDescRows(descIntroLine(raw), rowList);
    if (raw.indexOf("\n") === -1 && DASH_RUN.test(raw)) {
      const runOn = renderRunOnDescription(raw);
      if (runOn) return runOn;
    }
    const tidy = function (line) { return line.replace(/\s+([.\u060c\u061b:!\u061f])/g, "$1").trim(); };
    const lines = String(raw).replace(/\r/g, "").split("\n").map(tidy).filter(function (line) { return line.length; });
    const isBullet = function (line) { return /^[*\u2022\u00b7\u2013\u2014-]\s*/.test(line); };
    const blocks = [];
    let list = null, para = null;
    lines.forEach(function (line) {
      if (isBullet(line)) {
        const text = line.replace(/^[*\u2022\u00b7\u2013\u2014-]+\s*/, "").trim();
        para = null;
        if (!text) return;
        if (!list) { list = []; blocks.push({ type: "ul", items: list }); }
        list.push(text);
      } else {
        list = null;
        if (!para) { para = []; blocks.push({ type: "p", items: para }); }
        para.push(line);
      }
    });
    if (!blocks.length) return "<p>" + linkifyYouTubeText(raw) + "</p>";
    return blocks.map(function (block) {
      if (block.type === "ul") {
        return '<ul class="product-detail-bullets">' + block.items.map(function (item) {
          return "<li>" + linkifyYouTubeText(item) + "</li>";
        }).join("") + "</ul>";
      }
      return "<p>" + block.items.map(function (line) { return linkifyYouTubeText(line); }).join("<br>") + "</p>";
    }).join("");
  }
  function linkifyYouTubeText(value) {
    const text = cleanProductCopy(value);
    const urlPattern = /(?:https?:\/\/)?(?:www\.)?(?:youtube\.com|youtu\.be|m\.youtube\.com|youtube-nocookie\.com)\/[^\s<>"']+/gi;
    let output = "";
    let lastIndex = 0;
    let match;
    while ((match = urlPattern.exec(text))) {
      const raw = match[0].replace(/[),.;،؛]+$/, "");
      const href = youtubeUrl(raw);
      if (!href) continue;
      const end = match.index + raw.length;
      output += escapeHtml(text.slice(lastIndex, match.index));
      output += '<a class="product-youtube-link" style="display:inline-flex;align-items:center;gap:8px;margin:10px 0;padding:11px 16px;border-radius:12px;background:#e62117;color:#fff;font-weight:800;text-decoration:none" href="' + escapeHtml(href) + '" target="_blank" rel="noopener noreferrer">▶ مشاهدة فيديو المنتج على YouTube</a>';
      lastIndex = end;
      urlPattern.lastIndex = end;
    }
    output += escapeHtml(text.slice(lastIndex));
    return output.replace(/\n/g, "<br>");
  }
  function productVideoLink(item) {
    const candidates = [item && item.youtubeUrl, item && item.youtube, item && item.videoUrl, item && item.videoLink, item && item.video];
    for (const value of candidates) {
      const href = youtubeUrl(value);
      if (href) return href;
    }
    return "";
  }
  function formatSpecValue(value) {
    const match = String(value == null ? "" : value).match(/https?:\/\/[^\s<>"']+/i);
    if (!match) return escapeHtml(value);
    const raw = match[0].replace(/[),.;]+$/, "");
    const youtube = youtubeUrl(raw);
    const href = youtube || raw;
    const label = youtube ? "▶ مشاهدة فيديو المنتج على YouTube" : "عرض المصدر الأصلي ↗";
    return '<a class="product-spec-source-link" href="' + escapeHtml(href) + '" target="_blank" rel="noopener noreferrer">' + label + '</a>';
  }
  function updateMeta(attribute, key, value) {
    let tag = document.head.querySelector('meta[' + attribute + '="' + key + '"]');
    if (!tag) {
      tag = document.createElement("meta");
      tag.setAttribute(attribute, key);
      document.head.appendChild(tag);
    }
    tag.content = value;
  }
  function updateProductStructuredData(item, name, description, canonicalUrl, finalPrice) {
    let script = document.getElementById("dawlyProductStructuredData");
    if (!script) {
      script = document.createElement("script");
      script.id = "dawlyProductStructuredData";
      script.type = "application/ld+json";
      document.head.appendChild(script);
    }
    const image = String(item.image || "").trim();
    const brand = cleanProductCopy(item.brand || item.brandName || item.manufacturer || "");
    const data = {
      "@context": "https://schema.org",
      "@type": "Product",
      "name": name,
      "description": description,
      "url": canonicalUrl.href,
      "category": cleanProductCopy(item.cat || "عدد وأدوات"),
      "brand": brand ? {"@type":"Brand","name":brand} : undefined,
      "image": /^https?:\/\//i.test(image) ? [image] : undefined,
      "sku": cleanProductCopy(item.partNumber || item.sku || item.code || item.model || "") || undefined,
      "mpn": cleanProductCopy(item.partNumber || "") || undefined,
      "gtin13": /^[0-9]{13}$/.test(String(item.ean || "")) ? String(item.ean) : undefined
    };
    if (finalPrice !== null) {
      data.offers = {
        "@type": "Offer",
        "priceCurrency": "EGP",
        "price": String(finalPrice),
        "url": canonicalUrl.href
      };
      if (Number.isInteger(item.stock) && item.stock >= 0) {
        data.offers.availability = item.stock === 0
          ? "https://schema.org/OutOfStock"
          : "https://schema.org/InStock";
      }
    }
    script.textContent = JSON.stringify(data).replace(/</g, "\\u003c");
  }
  function cleanProductName(value) {
    let text = cleanProductCopy(value)
      .replace(/^[\s\u2022\u00b7\u25aa\u25cf\u2023\u2043\-\u2013\u2014*\u061f\u060c]+/u, "")
      .replace(/\s*\.\s*/g, " ")
      .replace(/^[\s\u2022\u00b7\u25aa\u25cf\-\u2013\u2014*]+/u, "")
      .replace(/[\s\u2022\u00b7\u25aa\u25cf\-\.]+$/u, "")
      .replace(/\s{2,}/g, " ")
      .replace(/[\uFE0E\uFE0F\u200D]/g, "").replace(/[\u{1F1E6}-\u{1F1FF}]/gu, " ").replace(/\p{Extended_Pictographic}/gu, " ");
    text = text.replace(/\s+(?:لو بتدور(?:ي)?|لو عايز|لو محتاج|لو محتاجة|سرعة في الأداء|دقة في التحكم|جودة للمحترفين|شغل أنضف|اطلب الآن).*/iu, "").replace(/\s+/g, " ").trim();
    if (text.length > 72) {
      let shortText = text.slice(0, 69);
      const lastSpace = shortText.lastIndexOf(" ");
      if (lastSpace > 42) shortText = shortText.slice(0, lastSpace);
      text = shortText + "…";
    }
    return text || "منتج من الدولي";
  }
  function parsePrice(value) {
    let text=String(value==null?"":value).trim().replace(/[٠-٩]/g,d=>String("٠١٢٣٤٥٦٧٨٩".indexOf(d))).replace(/[۰-۹]/g,d=>String("۰۱۲۳۴۵۶۷۸۹".indexOf(d)));
    text=text.replace(/[^0-9.]/g,"");
    if(!/^[0-9]+(\.[0-9]+)?$/.test(text))return null;
    const n=Number(text);return Number.isFinite(n)&&n>0?n:null;
  }
  function money(value){return DP.money(value, "ar-EG")+" \u062c.\u0645";}
  function arabicDigits(value) {
    return new Intl.NumberFormat("ar-EG", {maximumFractionDigits: 0, useGrouping: false}).format(Number(value) || 0);
  }
  function cleanSpecMarks(text) {
    return String(text == null ? "" : text)
      .replace(/^[\s*\u2022\u00b7\-.\u2013\u2014:]+/, "")
      .replace(/[\s*\u00b7.\-\u2013\u2014]+$/, "")
      .replace(/\s{2,}/g, " ")
      .trim();
  }

  function productPricing(item) {
    const base = parsePrice(item && item.price) ?? (String(item && item.id) === "167" ? 1800 : null);
    const now = Date.now();
    const bulkStart = item && item.bulkDiscountStartsAt ? Date.parse(item.bulkDiscountStartsAt) : NaN;
    const bulkEnd = item && item.bulkDiscountEndsAt ? Date.parse(item.bulkDiscountEndsAt) : NaN;
    const hasBulkSchedule = !!(item && item.bulkDiscountStartsAt && item.bulkDiscountEndsAt);
    const bulkNotStarted = hasBulkSchedule && (!Number.isFinite(bulkStart) || now < bulkStart);
    const bulkExpired = hasBulkSchedule && (!Number.isFinite(bulkEnd) || now >= bulkEnd);
    const timerEnabled = item && item.offerTimerEnabled === true;
    const offerEnd = timerEnabled ? Date.parse(item.offerEndsAt || "") : NaN;
    const offerExpired = timerEnabled && (!Number.isFinite(offerEnd) || offerEnd <= now);
    const percent = (bulkNotStarted || bulkExpired || offerExpired)
      ? 0 : Math.max(0, Math.min(90, Number(item && item.discountPercent) || 0));
    const activeBulk = hasBulkSchedule && !bulkNotStarted && !bulkExpired;
    const endsAt = activeBulk ? bulkEnd : (Number.isFinite(offerEnd) && !offerExpired ? offerEnd : NaN);
    return {
      base: base,
      current: base === null ? null : (percent ? DP.after(base, percent) : base),
      percent: percent,
      endsAt: Number.isFinite(endsAt) ? endsAt : 0
    };
  }
  /* سعر واحد بنفس الشكل في كل حتة: أرقام عربية، فاصل الآلاف «٬»، والجنيه بعد الرقم. */
  function priceDigits(value) {
    return String(value == null ? "" : value).trim()
      .replace(/[٠-٩]/g, function (digit) { return String("٠١٢٣٤٥٦٧٨٩".indexOf(digit)); })
      .replace(/[۰-۹]/g, function (digit) { return String("۰۱۲۳۴۵۶۷۸۹".indexOf(digit)); })
      .replace(/(?:جنيه(?:\s*مصري)?|ج\.?م\.?|ج\.?|EGP|LE)/gi, "").replace(/[\s,،٬]/g, "");
  }
  function hasPriceValue(value) {
    const text = String(value == null ? "" : value).trim();
    if (!text || /استفسار|حسب الطلب/i.test(text)) return false;
    return /^\d+(?:\.\d+)?$/.test(priceDigits(text));
  }
  /* حالة المنتج: شيب صغير جنب السعر، وبيظهر بس لو المنتج متسجل عليه حالة. */
  const CONDITION_LABELS = ["جديد", "لايك نيو"];
  function conditionBadge(item) {
    const value = String((item && item.condition) || "").trim();
    if (CONDITION_LABELS.indexOf(value) === -1) return "";
    const cls = value === "جديد" ? "is-new" : "is-like-new";
    return '<span class="detail-condition-badge ' + cls + '">' + escapeHtml(value) + '</span>';
  }
  function formatPrice(value) {
    const text = String(value == null ? "" : value).trim();
    if (!text || /استفسار|حسب الطلب/i.test(text)) return cleanProductCopy(text || "السعر عند الاستفسار");
    if (!hasPriceValue(text)) return cleanProductCopy(value);
    return money(Number(priceDigits(text)));
  }
  function displayBrand(value) {
    const raw = cleanProductCopy(value);
    const key = raw.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[\s._-]/g, "").toLocaleLowerCase();
    const labels = {wurth:"WÜRTH",bosch:"BOSCH",wera:"WERA",knipex:"KNIPEX",beta:"Beta",dewalt:"DEWALT"};
    return labels[key] || raw;
  }
  function productBannerTheme(item) {
    const source = [item && item.name, item && item.cat, item && item.brand, item && item.desc, item && item.specs].join(" ").toLowerCase();
    if (/سيار|عرب|automotive|car|bmw|mercedes|volkswagen|audi|opel|ford|fiat|renault/.test(source)) return "automotive";
    if (/كهرب|elect|فولت|multimeter|لحام|weld|battery/.test(source)) return "electrical";
    if (/خشب|نجار|wood|carpentry|منشار/.test(source)) return "wood";
    if (/حدائق|زراع|garden|قص عشب/.test(source)) return "garden";
    if (/قياس|measure|ميزان|متر|caliper/.test(source)) return "measure";
    if (/هواء|pneumatic|كمبروسر|ضغط/.test(source)) return "pneumatic";
    return "workshop";
  }
  function showMissing() {
    document.title = "الدولي — عدد أصلية ومستوردة | المنتج غير موجود";
    root.innerHTML = '<div class="product-detail-missing"><h1>المنتج غير موجود</h1><p>قد يكون الإعلان حُذف أو أن الرابط غير صحيح.</p><a class="button-primary" href="/products">العودة إلى المنتجات</a></div>';
  }
  function render() {
    const matchesId = function (product) { return String(product.id) === String(productId); };
    const item = (cloudProducts || []).find(matchesId) || fallbackProducts.find(matchesId);
    /* منتج مسحوب من المتجر مش موجود على الموقع بالمرة: لا عنوان ولا صورة ولا مواصفات. السجل
       نفسه محفوظ في products.json، فمفتاح «ظاهر في المتجر» في اللوحة بيرجّعه زي ما هو. */
    if (item && item.hiddenFromStore === true) { showMissing(); return; }
    if (!item) {
      if (!catalogReady) {
        root.innerHTML = '<div class="product-detail-loading">جارٍ تحميل المنتج…</div>';
        return;
      }
      showMissing();
      return;
    }

    if (typeof window.DAWLY_RECORD_VIEWED_PRODUCT === "function") window.DAWLY_RECORD_VIEWED_PRODUCT(item);
    const name = cleanProductName(item.name || "منتج من الدولي");
    const seoBrand = displayBrand(item.brand || item.brandName || item.manufacturer || "");
    const seoBase = cleanProductCopy(item.desc || item.specs || "عدد وأدوات أصلية ومستوردة للاستخدام المهني.").replace(/\s+/g, " ");
    const seoDescription = (seoBase + (seoBrand ? " — " + seoBrand : "") + " | الدولي — عدد أصلية ومستوردة في مصر.").slice(0, 160);
    const seoTitle = "الدولي — عدد أصلية ومستوردة | " + name + (seoBrand ? " | " + seoBrand : "");
    document.title = seoTitle;
    updateMeta("name", "description", seoDescription);
    updateMeta("property", "og:type", "product");
    updateMeta("property", "og:title", seoTitle);
    updateMeta("property", "og:description", seoDescription);
    if (/^https:\/\//i.test(String(item.image || ""))) updateMeta("property", "og:image", String(item.image));
    const canonicalUrl = new URL(window.location.pathname, window.location.origin);
    canonicalUrl.searchParams.set("id", String(item.id));
    updateMeta("property", "og:url", canonicalUrl.href);
    let canonicalTag = document.head.querySelector('link[rel="canonical"]');
    if (!canonicalTag) {
      canonicalTag = document.createElement("link");
      canonicalTag.rel = "canonical";
      document.head.appendChild(canonicalTag);
    }
    canonicalTag.href = canonicalUrl.href;
    const imageIds = Array.isArray(item.imageIds) && item.imageIds.length ? item.imageIds : (item.imageId ? [item.imageId] : []);
    const extraImages = Array.isArray(item.images) ? item.images : [];
    const gallerySources = [];
    if (item.image) gallerySources.push({url:String(item.image)});
    imageIds.forEach(function (id) { if (id != null && String(id).trim()) gallerySources.push({id:String(id)}); });
    extraImages.forEach(function (entry) {
      if (typeof entry === "string" && (entry.indexOf("https://") === 0 || entry.indexOf("http://") === 0)) gallerySources.push({url:entry});
      else if (entry && typeof entry === "object") {
        if (entry.url || entry.src || entry.image) gallerySources.push({url:String(entry.url || entry.src || entry.image)});
        else if (entry.id || entry.imageId) gallerySources.push({id:String(entry.id || entry.imageId)});
      }
    });
    const brandKey = String(item.brand || item.brandName || item.manufacturer || "").normalize("NFD").replace(/[\\u0300-\\u036f]/g, "").replace(/[\\s._-]/g, "").toLowerCase();
    if (!gallerySources.length && brandKey === "riss") gallerySources.push({url:"assets/brands/riss.webp"});
    const uniqueGallery = gallerySources.filter(function (source, index, all) {
      const key = source.url || "cloud:" + source.id;
      return all.findIndex(function (candidate) { return (candidate.url || "cloud:" + candidate.id) === key; }) === index;
    }).slice(0,8);
    const firstGallery = uniqueGallery[0] || null;
    const image = firstGallery
      ? (firstGallery.url
        ? '<img id="detailMainImage" src="' + escapeHtml(firstGallery.url) + '" alt="' + escapeHtml(name) + '" loading="eager" fetchpriority="high" decoding="async">'
        : '<img id="detailMainImage" data-cloud-image="' + escapeHtml(firstGallery.id) + '" alt="' + escapeHtml(name) + '" loading="eager" fetchpriority="high" decoding="async">')
      : '<span class="product-detail-placeholder" aria-hidden="true">' + escapeHtml(item.icon || "🔧") + '</span>';
    /* فيديو المنتج: بيتحط تحت الصور زي ما العميل بيلاقيه، وبيبان بس لو المنتج له فيديو متأكد منه.
       مش بنجيب فيديو من عندنا: الرابط والقناة والعنوان بييجوا من بيانات المنتج نفسها. */
    const video = (item.video && String(item.video.url || "").trim()) ? item.video : null;
    /* صورة المنتج نفسها كخلفية للفيديو اللي مش بيشتغل: لينك جاهز، أو معرّف صورة سحابية
       بيتحمّل بنفس طريقة صور المعرض. */
    const posterFallback = firstGallery ? String(firstGallery.url || "") : "";
    const posterCloud = firstGallery && !firstGallery.url ? String(firstGallery.id || "") : "";
    const videoBlock = video ? (function () {
      const url = String(video.url);
      /* اللينك اللي اعتمده بنفسه بياخد الامبد بتاعه زي ما هو؛ ولو المنصة مش بتسمح بالعرض
         جوه الصفحة، بنعرض صورتها ولينك يفتحها — مش صندوق فاضي. */
      const embed = String(video.embedUrl || "").trim() ||
        (function () { const id = (url.match(/(?:v=|youtu\.be\/|embed\/)([A-Za-z0-9_-]{6,})/) || [])[1] || ""; return id ? "https://www.youtube-nocookie.com/embed/" + id + "?rel=0" : ""; })();
      const caption = '<figcaption><b>' + escapeHtml(String(video.title || "فيديو المنتج")) + '</b>' +
          (video.channel ? '<span>' + escapeHtml(String(video.channel)) + '</span>' : "") +
        '</figcaption>';
      if (embed) return '<figure class="detail-video">' +
        '<iframe src="' + escapeHtml(embed) + '" title="' + escapeHtml(String(video.title || name)) + '" loading="lazy" allow="accelerometer; clipboard-write; encrypted-media; gyroscope; picture-in-picture; fullscreen" allowfullscreen></iframe>' +
        caption + '</figure>';
      const thumb = String(video.thumbnail || "").trim();
      /* مفيش امبد ومفيش صورة للفيديو: بنستخدم صورة المنتج نفسها كخلفية وزرار يفتح اللينك.
         صندوق أسود فاضي مش خيار. */
      const poster = thumb || String(posterFallback || "").trim();
      if (!poster && !posterCloud) {
        return '<figure class="detail-video is-link">' +
          '<a class="detail-video-out is-bare" href="' + escapeHtml(url) + '" target="_blank" rel="noopener">' +
            '<span class="detail-video-play" aria-hidden="true">▶</span>' +
            '<b>شوف الفيديو على ' + escapeHtml(String(video.channel || "الموقع")) + '</b>' +
          '</a>' + caption + '</figure>';
      }
      /* صور المنتجات بتتحفظ كملفات ثابتة بنفس الاسم، فاللينك بيتبني هنا على طول ومش
         مستني محمّل الصور. لو الملف مش موجود، نفس الهوك بيرجّعها من البروكسي. */
      const posterSrc = poster || ("/assets/products/" + encodeURIComponent(posterCloud) + ".webp");
      const posterImg = '<img src="' + escapeHtml(posterSrc) + '" alt="' + escapeHtml(String(video.title || name)) + '" loading="lazy"' +
        (posterCloud ? ' data-cloud-image="' + escapeHtml(posterCloud) + '"' : "") + '>';
      return '<figure class="detail-video is-link">' +
        '<a class="detail-video-out" href="' + escapeHtml(url) + '" target="_blank" rel="noopener">' +
          posterImg +
          '<span class="detail-video-play" aria-hidden="true">▶</span>' +
        '</a>' + caption + '</figure>';
    })() : "";

    const galleryHtml = uniqueGallery.length > 1 ? '<div class="detail-image-thumbs" id="detailImageThumbs" aria-label="صور المنتج"></div><div class="detail-gallery-dots" id="detailGalleryDots" aria-label="التنقل بين صور المنتج">' + uniqueGallery.map(function(_,index){return '<button type="button" data-gallery-dot="' + index + '" class="' + (index===0?'active':'') + '" aria-label="الصورة ' + (index+1) + '" aria-current="' + (index===0?'true':'false') + '"></button>';}).join("") + '</div>' : '';
    const galleryControls = uniqueGallery.length > 1 ? '<button class="detail-gallery-nav prev" type="button" data-gallery-step="-1" hidden aria-label="الصورة السابقة">‹</button><button class="detail-gallery-nav next" type="button" data-gallery-step="1" hidden aria-label="الصورة التالية">›</button>' : '';
    const basePrice = productPricing(item).base;
    const now=Date.now();
    const bulkStart=item.bulkDiscountStartsAt?Date.parse(item.bulkDiscountStartsAt):NaN;
    const bulkEnd=item.bulkDiscountEndsAt?Date.parse(item.bulkDiscountEndsAt):NaN;
    const hasBulkSchedule=!!(item.bulkDiscountStartsAt&&item.bulkDiscountEndsAt);
    const bulkInactive=hasBulkSchedule&&(!Number.isFinite(bulkStart)||!Number.isFinite(bulkEnd)||now<bulkStart||now>=bulkEnd);
    const timerEnabled=item.offerTimerEnabled===true;
    const offerEndsAt=timerEnabled?Date.parse(item.offerEndsAt||""):NaN;
    const offerExpired=timerEnabled&&(!Number.isFinite(offerEndsAt)||offerEndsAt<=now);
    const discountPercent = bulkInactive||offerExpired?0:Math.max(0,Math.min(90,Number(item.discountPercent)||0));
    const finalPrice = basePrice===null?null:(discountPercent?DP.after(basePrice, discountPercent):basePrice);
    updateProductStructuredData(item, name, seoDescription, canonicalUrl, finalPrice);
    const price = finalPrice===null?escapeHtml(formatPrice(item.price)):(discountPercent?'<strong>'+escapeHtml(money(finalPrice))+'</strong><del>'+escapeHtml(money(basePrice))+'</del><em class="product-discount">خصم '+arabicDigits(discountPercent)+'٪</em>':escapeHtml(money(finalPrice)));
    const offerTimerHtml=Number.isFinite(offerEndsAt)&&!offerExpired?'<div id="detailOfferCountdown" class="product-offer-countdown detail-offer-countdown" data-offer-end="'+offerEndsAt+'"><div class="offer-countdown-heading"><span>⏳ ينتهي العرض خلال</span><b>عرض محدود</b></div><div class="offer-countdown-units"><span><strong data-time-unit="days">00</strong><small>يوم</small></span><span><strong data-time-unit="hours">00</strong><small>ساعة</small></span><span><strong data-time-unit="minutes">00</strong><small>دقيقة</small></span><span><strong data-time-unit="seconds">00</strong><small>ثانية</small></span></div></div>':"";
    const stockKnown = Number.isInteger(item.stock) && item.stock >= 0;
    /* «غير متاح» comes from the panel and outranks the stock count: he switched the product
       off, so the page says so and no order button is left live. */
    /* منتج متشال من المتجر (hiddenFromStore) بيتعامل على صفحته كمنتج غير متاح:
       رسالة واضحة وزرار مقفول، ومفيش دعوة لطلب. نفس المفتاح اللي في اللوحة بيرجّعه. */
    const hiddenFromStore = item.hiddenFromStore === true;
    const unavailable = item.availability === "unavailable" || hiddenFromStore;
    const stockHtml = unavailable
      ? '<div class="detail-stock-status out detail-availability-out">غير متاح حاليًا — مش بنستقبل طلبات على المنتج ده دلوقتي</div>'
      : stockKnown
        ? (item.stock === 0
          ? '<div class="detail-stock-status out">غير متوفر حاليًا — تواصل معنا لمعرفة موعد التوفر</div>'
          : '<div class="detail-stock-status">المتبقي ' + arabicDigits(item.stock) + ' — يُرجى تأكيد التوفر عند الطلب</div>')
        : "";
    /* رقم المصنع والباركود الدولي: بيتعرضوا بس لما يكونوا موجودين، والمنتج اللي مالوش رقم
       بيفضل زي ما هو بالحرف. */
    const partNumber = String(item.partNumber || item.mpn || "").trim();
    const ean = String(item.ean || item.gtin || "").replace(/[^0-9]/g, "");
    const idChipsHtml = (partNumber || ean)
      ? '<div class="detail-id-chips">' +
        (partNumber ? '<span class="detail-id-chip"><b>رقم المصنع</b><i dir="ltr">' + escapeHtml(partNumber) + '</i></span>' : '') +
        (ean ? '<span class="detail-id-chip"><b>EAN</b><i dir="ltr">' + escapeHtml(ean) + '</i></span>' : '') +
        '</div>'
      : "";
    function parseSpecLines(text) {
      return String(text || "").split("\n").map(function (line) {
      const parts = cleanSpecMarks(line).split(/[:：]/);
      if (parts.length < 2) return null;
      const label = cleanSpecMarks(parts.shift());
      const value = cleanSpecMarks(parts.join(":"));
      return label && value ? {label:label,value:value} : null;
      }).filter(Boolean);
    }
    /* السعر عند الاستفسار: زرار واحد للواتساب بس. */
    const askForPrice = item.availability !== "unavailable" && finalPrice === null;
    const specsText = cleanProductCopy(item.specs || "");
    let specsRows = parseSpecLines(specsText);
    /* المنتجات اللي مالهاش خانة مواصفات في اللوحة بيكتب مواصفاتها في وصف المنتج،
       زي «أقصى عرض للربط الخارجي: 215 مم». بنقراها من الوصف بدل ما تفضل نص. */
    if (!specsRows.length) specsRows = parseSpecLines(cleanProductCopy(item.desc || ""));
    const specsHtml = specsRows.length
      ? '<section class="product-specs"><h2>المواصفات الفنية</h2><div class="product-specs-table">' +
        specsRows.map(function (spec) { return '<div class="product-spec-row"><strong>' + escapeHtml(spec.label) + '</strong><span>' + formatSpecValue(spec.value) + '</span></div>'; }).join("") +
        '</div></section>'
      : "";
    const productUrl = new URL("product?id=" + encodeURIComponent(item.id), window.location.href).toString();
    const message = "السلام عليكم، أريد الاستفسار عن الإعلان: " + name + "\nرابط الإعلان والصورة للتوضيح: " + productUrl;

    document.title = seoTitle;
    document.getElementById("detailBreadcrumb").textContent = name;
    root.innerHTML = '<article class="product-detail-layout" data-theme="' + productBannerTheme(item) + '">' +
      '<div class="product-gallery-column"><div class="product-detail-image" id="detailImage" tabindex="0" role="button" aria-label="تكبير صورة ' + escapeHtml(name) + '" title="اضغط لتكبير الصورة">' + image + galleryControls + '</div>' + galleryHtml + videoBlock + '</div>' +
      '<div class="product-detail-info"><span class="product-detail-category">' + escapeHtml(item.cat || "منتجات") + '</span>' +
      '<h1 class="product-detail-title">' + escapeHtml(name) + '</h1>' +
      idChipsHtml +
      (unavailable ? '<span class="detail-availability-badge">غير متاح</span>' : '') +
      '<div class="product-view-count" data-product-view-count="' + escapeHtml(item.id) + '" style="align-items:center;gap:7px;margin:5px 0 12px;padding:6px 11px;border:1px solid #e6e9ed;border-radius:20px;background:#f8fafc;color:#58616b;font-size:12px;font-weight:800"><span aria-hidden="true">👁</span><span>المشاهدات: </span><strong data-view-number>—</strong></div>' +
      '<div class="product-detail-description">' + renderDescription(item.desc, item.descRows) + '</div>' + (productVideoLink(item) ? '<a class="product-youtube-link product-youtube-link-featured" style="display:inline-flex;align-items:center;gap:8px;margin:10px 0;padding:11px 16px;border-radius:12px;background:#e62117;color:#fff;font-weight:800;text-decoration:none" href="' + escapeHtml(productVideoLink(item)) + '" target="_blank" rel="noopener noreferrer">▶ مشاهدة فيديو المنتج على YouTube</a>' : '') +
      offerTimerHtml + '<div class="product-detail-price"><span class="detail-price-value">' + price + conditionBadge(item) + '</span>' + (item.saleByPiece === true ? '<small class="product-price-note" style="display:inline-block;margin-inline-start:8px;color:#68717b;font-weight:700">· متاح البيع بالقطعة</small>' : '') + '<small>' + (finalPrice!==null ? 'السعر بالجنيه المصري' : 'يُرجى تأكيد السعر عند التواصل') + '</small></div>' + stockHtml +
      /* منتج سعره عند الاستفسار: الزرار الأحمر «اسأل عن السعر عبر واتساب» هو نفسه زرار
         الواتساب، فمش بنحط جنبه زرار أخضر تاني بيعمل نفس الشغل. */
      '<div class="product-detail-actions product-detail-actions-compact">' +
      (unavailable
        ? '<button class="button-primary detail-order-now" type="button" disabled aria-disabled="true"><span class="detail-action-icon" aria-hidden="true">🛒</span><span>غير متاح</span></button>'
        : finalPrice === null
          ? '<button class="button-primary detail-order-now is-ask" type="button" data-whatsapp-share="' + escapeHtml(item.id) + '"><span class="detail-action-icon" aria-hidden="true">💬</span><span>اسأل عن السعر عبر واتساب</span></button>'
          : stockKnown && item.stock === 0
          /* الكمية صفر: مفيش زرار شراء. اللي فاضل هو السؤال على واتساب. */
          ? ''
          : '<button class="button-primary detail-order-now" type="button" data-detail-order-now="' + escapeHtml(item.id) + '"><span class="detail-action-icon" aria-hidden="true">🛒</span><span>أكمل طلبك الآن</span></button>') +

      (askForPrice || hiddenFromStore ? '' : '<button class="detail-whatsapp-button" type="button" data-whatsapp-share="' + escapeHtml(item.id) + '" aria-label="الاستفسار عبر واتساب" title="الاستفسار عبر واتساب"><span class="detail-action-icon" aria-hidden="true">💬</span><span>استفسر عبر واتساب</span></button>') +
      '<button class="button-outline share-product-button detail-share-icon" type="button" data-share-product="' + escapeHtml(item.id) + '" aria-label="مشاركة المنتج" title="مشاركة المنتج"><svg width="21" height="21" style="display:block!important;width:21px!important;height:21px!important;max-width:21px!important;max-height:21px!important;flex:none!important;overflow:visible" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M12 16V3m0 0L7 8m5-5 5 5M5 13v6a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-6" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg><span>مشاركة المنتج</span></button>' +
      '<a class="detail-back-link" href="/products">← العودة إلى المنتجات</a></div>' + '<div class="product-trust-strip" aria-label="مميزات الخدمة"><div><b>🚚</b><span>شحن لكل محافظات مصر</span></div><div><b>✓</b><span>تأكيد الطلب عبر واتساب</span></div><div><b>🛠</b><span>مساعدة في اختيار العدد</span></div></div>' + '</div>' + (specsHtml ? '<div class="product-specs-column">' + specsHtml + '</div>' : '<div class="product-specs-column product-specs-empty"></div>') + '</article>';


    // Record one view per visitor/product/Cairo day for the homepage popular-products shelf.
    (async function recordProductView() {
      try {
        let visitorId = "";
        try { visitorId = localStorage.getItem("aldawly_visitor_id") || ""; } catch (_) {}
        if (!/^[A-Za-z0-9-]{16,80}$/.test(visitorId)) {
          visitorId = window.crypto && typeof window.crypto.randomUUID === "function"
            ? window.crypto.randomUUID()
            : "v-" + Math.random().toString(36).slice(2) + Date.now().toString(36);
          try { localStorage.setItem("aldawly_visitor_id", visitorId); } catch (_) {}
        }
        /* traffic-analytics.js already records this view once per visitor, product and Cairo
           day. Asking again here doubled the call on every product page reload. */
        const viewFlag = "aldawly_product_view_api_" + new Date().toLocaleDateString("en-CA", {timeZone:"Africa/Cairo"}) + "_" + String(item.id);
        let alreadyRecorded = false;
        try { alreadyRecorded = localStorage.getItem(viewFlag) === "1"; } catch (_) {}
        if (alreadyRecorded) return;
        await fetch("/api/product-view-count", {
          method: "POST",
          headers: {"content-type":"application/json","accept":"application/json"},
          body: JSON.stringify({visitorId:visitorId, productId:String(item.id)}),
          keepalive: true
        });
        try { localStorage.setItem(viewFlag, "1"); } catch (_) {}
      } catch (_) {}
    })();

    const allProducts = cloudProducts || fallbackProducts;
    const relatedProducts = allProducts.filter(function (product) {
      if (String(product.id) === String(item.id)) return false;
      return (item.cat && product.cat === item.cat) ||
        (item.brand && product.brand && displayBrand(item.brand) === displayBrand(product.brand));
    }).sort(function (a,b) {
      const score = function (product) {
        return (item.brand && product.brand && displayBrand(item.brand) === displayBrand(product.brand) ? 2 : 0) +
          (item.cat && product.cat === item.cat ? 1 : 0);
      };
      return score(b)-score(a);
    }).slice(0,4);
    /* «عادة ما يتم شراؤها معًا»: a pair he set himself always wins. With none set, the shop
       picks the pair: products that really shared an order with this one first, then the
       complements read from this product's own name, brand and category against his
       catalogue. Never the product itself, an unavailable one, or one priced on request,
       and never an empty block: no sensible complement means no block at all. */
    const bundleOwnPick = Array.isArray(item.boughtWith) ? item.boughtWith
      : ((fallbackProducts.find(function (product) { return String(product.id) === String(item.id); }) || {}).boughtWith || []);
    const bundleIds = bundleOwnPick.map(String).filter(function (id, index, all) {
      return id && id !== String(item.id) && all.indexOf(id) === index;
    }).slice(0, 2);
    const bundleManualPicks = bundleIds.map(function (id) {
      return allProducts.find(function (product) { return String(product.id) === id; }) || null;
    }).filter(Boolean);
    /* The tool's trade and family come from the shared classifier (tool-families.js), the same
       rules the panel applies when a product is saved, so a product added later is classified
       the moment it is saved and needs nothing typed for it. A tool the rules cannot place gets
       no block at all. */
    function bundleDerivedPicks() {
      if (!window.DAWLY_TOOL_FAMILIES || typeof window.DAWLY_TOOL_FAMILIES.choosePair !== "function") return [];
      return window.DAWLY_TOOL_FAMILIES.choosePair(allProducts, item, bundleSignals) || [];
    }
    /* How many real orders this product shared with each other product: that, and only that,
       is what allows the block to say «عادة ما يتم شراؤها معًا». */
    function bundlePairCounts() {
      const pairsRow = (bundleSignals && bundleSignals.pairs && bundleSignals.pairs[String(item.id)]) || [];
      return new Map(pairsRow.map(function (entry) { return [String(entry[0]), Number(entry[1]) || 0]; }));
    }
    let bundlePicks = bundleManualPicks.length ? bundleManualPicks : bundleDerivedPicks();
    function bundlePriceHtml(product) {
      const pricing = productPricing(product);
      if (pricing.current === null) return '<span class="bundle-price">' + escapeHtml(formatPrice(product.price)) + '</span>';
      return pricing.percent
        ? '<span class="bundle-price"><strong>' + escapeHtml(money(pricing.current)) + '</strong><del>' + escapeHtml(money(pricing.base)) + '</del></span>'
        : '<span class="bundle-price">' + escapeHtml(money(pricing.current)) + '</span>';
    }
    function bundleCard(product, isMain) {
      const name = cleanProductName(product.name || "منتج من الدولي");
      const image = product.image
        ? '<img src="' + escapeHtml(product.image) + '" alt="' + escapeHtml(name) + '" loading="lazy">'
        : product.imageId
          ? '<img data-bundle-image="' + escapeHtml(product.imageId) + '" alt="' + escapeHtml(name) + '" loading="lazy">'
          : '<span aria-hidden="true">' + escapeHtml(product.icon || "🔧") + '</span>';
      const pricing = productPricing(product);
      return '<label class="bundle-item' + (isMain ? " is-main" : "") + '" data-bundle-item data-bundle-id="' + escapeHtml(product.id) + '" data-bundle-name="' + escapeHtml(name) + '" data-bundle-price="' + (pricing.current === null ? "" : pricing.current) + '"' + (pricing.current === null ? ' data-bundle-inquiry="1"' : "") + '>' +
        '<input type="checkbox" data-bundle-check' + (isMain ? " checked" : "") + ' aria-label="' + escapeHtml(name) + '">' +
        '<span class="bundle-thumb">' + image + '</span>' +
        '<span class="bundle-txt"><strong>' + escapeHtml(name) + '</strong>' + bundlePriceHtml(product) + '</span>' +
        '</label>';
    }
    /* «عادة ما يتم شراؤها معًا» is a claim about what customers bought, so it is used only
       when the pair really came out of his orders. A pair the shop matched from the tool kinds
       says so instead: «منتجات تكمّل بعضها». His own picks keep the first title. */
    function bundleHeading(picks) {
      if (bundleManualPicks.length) {
        return { title: "عادة ما يتم شراؤها معًا", note: "اختار اللي تحبه، والإجمالي بيتحسب على طول" };
      }
      const pairCount = bundlePairCounts();
      const fromOrders = picks.length > 0 && picks.every(function (product) {
        return (pairCount.get(String(product.id)) || 0) > 0;
      });
      return fromOrders
        ? { title: "عادة ما يتم شراؤها معًا", note: "اختار اللي تحبه، والإجمالي بيتحسب على طول" }
        : { title: "منتجات تكمّل بعضها", note: "منتجات بتتستخدم مع بعض — اختار اللي تحبه والإجمالي بيتحسب على طول" };
    }
    function bundleBlockHtml(picks) {
      if (!picks.length) return "";
      const heading = bundleHeading(picks);
      return '<section class="bundle-block" id="bundleBlock"><div class="bundle-head"><h2>' + escapeHtml(heading.title) + '</h2><p>' + escapeHtml(heading.note) + '</p></div>' +
        '<div class="bundle-items">' + bundleCard(item, true) +
        picks.map(function (product) { return '<span class="bundle-plus" aria-hidden="true">+</span>' + bundleCard(product, false); }).join("") +
        '</div><div class="bundle-foot"><div class="bundle-total"><span>الإجمالي</span><b data-bundle-total>—</b></div>' +
        '<div class="bundle-actions"><button type="button" class="bundle-add" data-bundle-add>أضف المختار للسلة</button>' +
        '<button class="bundle-wa" data-bundle-wa type="button">اطلب على واتساب</button></div></div></section>';
    }
    const bundleHtml = '<div id="bundleSlot">' + bundleBlockHtml(bundlePicks) + '</div>';
    /* One tap adds every ticked line through the shop's own add-to-cart path, so stock
       checks, captured prices and the cart's discount rules are exactly a normal add's. */
    function wireBundleBlock() {
      const block = document.getElementById("bundleBlock");
      if (!block || block.dataset.wired === "1") return;
      block.dataset.wired = "1";
      /* The product page's dark theme paints headings and prices with its own !important
         rules; an inline !important is the one thing those cannot out-rank, so the block
         keeps its colours whatever theme the product carries. */
      const inks = [["h2", "#0f1113"], [".bundle-head p", "#6b737b"], [".bundle-txt strong", "#0f1113"],
        [".bundle-price", "#b70e1b"], [".bundle-price strong", "#b70e1b"], [".bundle-price del", "#a3a39d"],
        [".bundle-total", "#4a5259"], [".bundle-total b", "#0f1113"], [".bundle-add", "#ffffff"]];
      inks.forEach(function (pair) {
        block.querySelectorAll(pair[0]).forEach(function (node) {
          node.style.setProperty("color", pair[1], "important");
          node.style.setProperty("-webkit-text-fill-color", pair[1], "important");
        });
      });
      const totalNode = block.querySelector("[data-bundle-total]");
      const addButton = block.querySelector("[data-bundle-add]");
      function tickedRows() {
        return Array.from(block.querySelectorAll("[data-bundle-item]")).filter(function (row) {
          const box = row.querySelector("input[data-bundle-check]");
          return box && box.checked;
        });
      }
      function refreshBundle() {
        const rows = tickedRows();
        let sum = 0, inquiry = false, priced = 0;
        rows.forEach(function (row) {
          /* A row whose price is «السعر عند الاستفسار» carries no amount at all: the total is
             the sum of the prices the customer can actually see, never a stored figure behind
             the words. */
          const raw = String(row.dataset.bundlePrice == null ? "" : row.dataset.bundlePrice).trim();
          const price = raw ? Number(raw) : NaN;
          if (row.dataset.bundleInquiry === "1" || !Number.isFinite(price) || price <= 0) { inquiry = true; return; }
          sum += price;
          priced += 1;
        });
        if (totalNode) {
          totalNode.innerHTML = priced
            ? escapeHtml(money(sum)) + (inquiry ? ' <small>+ بنود بسعر الاستفسار</small>' : "")
            : (inquiry ? "عند الاستفسار" : "—");
        }
        const waLink = block.querySelector("[data-bundle-wa]");
        if (waLink) {
          const lines = rows.map(function (row) {
            const name = String(row.dataset.bundleName || "").trim();
            if (!name) return "";
            const raw = String(row.dataset.bundlePrice == null ? "" : row.dataset.bundlePrice).trim();
            const price = raw ? Number(raw) : NaN;
            const shown = (row.dataset.bundleInquiry === "1" || !Number.isFinite(price) || price <= 0)
              ? "السعر عند الاستفسار" : money(price);
            return "• " + name + " × 1 — " + shown;
          }).filter(Boolean);
          const text = ["السلام عليكم، عايز أطلب من الدولي:"] .concat(lines)
            .concat([priced ? "الإجمالي: " + money(sum) : "الإجمالي: بعد تأكيد الأسعار"])
            .concat(inquiry ? ["+ فيه بنود سعرها عند الاستفسار — ياريت تأكدولي سعرها."] : [])
            .join("\n");
          /* No href and no target on this control: pressing it opens the name-and-number
             form, and the only real WhatsApp link is the one that form opens at the end. */
          waLink.dataset.bundleMessage = text;
          waLink.style.display = rows.length ? "" : "none";
        }
        if (addButton) {
          addButton.disabled = !rows.length;
          addButton.textContent = rows.length > 1 ? "أضف الـ" + arabicDigits(rows.length) + " للسلة" : "أضف للسلة";
        }
      }
      block.addEventListener("change", refreshBundle);
      block.addEventListener("click", function (event) {
        /* «اطلب على واتساب» takes the ticked lines into the shop's own three-step sheet —
           review, delivery details, WhatsApp — the same path as every other order on the site,
           so the order is recorded and the name and number are collected first. */
        const orderLink = event.target.closest("[data-bundle-wa]");
        if (orderLink) {
          event.preventDefault();
          const rows = tickedRows();
          if (!rows.length) return;
          /* The same name-and-mobile form as «اطلب» on a card, carrying the ticked lines and
             their prices, then the WhatsApp message for them. It is the form path, not the
             cart path. */
          if (typeof window.quickOrderOpen !== "function") {
            const fallback = orderLink.dataset.bundleMessage;
            if (fallback) window.location.href = "https://wa.me/201024787222?text=" + encodeURIComponent(fallback);
            return;
          }
          let sum = 0, priced = 0, inquiry = false;
          const items = rows.map(function (row) {
            const name = String(row.dataset.bundleName || "").trim();
            const raw = String(row.dataset.bundlePrice == null ? "" : row.dataset.bundlePrice).trim();
            const amount = raw ? Number(raw) : NaN;
            const pricedRow = row.dataset.bundleInquiry !== "1" && Number.isFinite(amount) && amount > 0;
            if (pricedRow) { sum += amount; priced += 1; } else { inquiry = true; }
            return {
              name: name, qty: 1,
              unitPrice: pricedRow ? money(amount) : "عند الاستفسار",
              unitPriceAmount: pricedRow ? amount : null,
              unitBasePrice: pricedRow ? amount : null,
              discountPercent: 0, image: "", imageId: "", code: "", brand: ""
            };
          }).filter(function (item) { return item.name; });
          window.quickOrderOpen({
            items: items,
            summary: items.length > 1 ? "الطلب: " + items.length + " أصناف" : "منتج واحد: " + (items[0] ? items[0].name : ""),
            totalText: priced ? "إجمالي المنتجات: " + money(sum) : "الإجمالي النهائي بعد تأكيد الأسعار",
            productSubtotal: priced ? sum : 0,
            totalIsComplete: !inquiry,
            url: orderLink.getAttribute("href") || ""
          });
          return;
        }
        if (!event.target.closest("[data-bundle-add]")) return;
        const ids = tickedRows().map(function (row) { return String(row.dataset.bundleId); }).filter(Boolean);
        if (!ids.length) return;
        if (typeof window.DAWLY_ADD_BUNDLE_TO_CART === "function") {
          window.DAWLY_ADD_BUNDLE_TO_CART(ids);
        } else {
          window.location.href = "product?id=" + encodeURIComponent(String(item.id));
        }
      });
      refreshBundle();
    }

    const relatedHtml = relatedProducts.length
      ? '<section class="related-products"><div class="related-heading"><div><h2>منتجات شبهها</h2><p>منتجات أخرى من نفس الماركة أو القسم</p></div><a href="/products">عرض كل المنتجات ←</a></div><div class="related-grid">' +
        relatedProducts.map(function (product) {
          const relatedName = cleanProductName(product.name || "منتج من الدولي");
          const relatedImage = product.image
            ? '<img src="' + escapeHtml(product.image) + '" alt="' + escapeHtml(relatedName) + '" loading="lazy">'
            : product.imageId
              ? '<img data-related-image="' + escapeHtml(product.imageId) + '" alt="' + escapeHtml(relatedName) + '" loading="lazy">'
              : '<span>' + escapeHtml(product.icon || "🔧") + '</span>';
          const relatedPricing = productPricing(product);
          const relatedBadge = relatedPricing.percent
            ? '<span class="related-discount" style="position:absolute !important;top:8px !important;inset-inline-start:8px !important;z-index:3 !important;background:#d71920 !important;color:#fff !important;-webkit-text-fill-color:#fff !important;border-radius:999px !important;padding:3px 9px !important;font-size:11px !important;font-weight:800 !important;line-height:1.7 !important;letter-spacing:0 !important;white-space:nowrap !important;box-shadow:0 3px 8px rgba(0,0,0,.16) !important">خصم ' + arabicDigits(relatedPricing.percent) + '٪</span>'
            : '';
          const relatedPrice = relatedPricing.current === null
            ? escapeHtml(formatPrice(product.price))
            : (relatedPricing.percent
              ? '<strong style="font-size:13px !important;font-weight:900 !important;color:#b70e1b !important">' + escapeHtml(money(relatedPricing.current)) + '</strong><del style="color:#a3a39d !important;-webkit-text-fill-color:#a3a39d !important;font-size:11px !important;font-weight:700 !important;text-decoration:line-through !important">' + escapeHtml(money(relatedPricing.base)) + '</del>'
              : escapeHtml(money(relatedPricing.current)));
          return '<a class="related-card" href="product?id=' + encodeURIComponent(product.id) + '"><div class="related-visual" style="position:relative">' + relatedImage + relatedBadge + '</div><div class="related-info"><strong>' + escapeHtml(relatedName) + '</strong><span class="related-price">' + relatedPrice + '</span></div></a>';
        }).join("") + '</div></section>'
      : "";
    root.insertAdjacentHTML("beforeend", bundleHtml + relatedHtml);
    wireBundleBlock();
    /* The co-purchase numbers arrive after the first paint. When they do, only the block is
       repainted, and his own picks are never overridden. */
    function repaintBundle() {
      if (bundleManualPicks.length) return;
      const slot = document.getElementById("bundleSlot");
      if (!slot) return;
      bundlePicks = bundleDerivedPicks();
      slot.innerHTML = bundleBlockHtml(bundlePicks);
      wireBundleBlock();
      slot.querySelectorAll("[data-bundle-image]").forEach(function (image) {
        if (typeof window.DAWLY_LOAD_PRODUCT_IMAGE !== "function") return;
        window.DAWLY_LOAD_PRODUCT_IMAGE(image.dataset.bundleImage).then(function (url) {
          if (url && image.isConnected) image.src = url;
        }).catch(function () {});
      });
    }
    if (!bundleManualPicks.length && !bundleSignalsRequest) {
      /* the pairing signals change with orders, not with page views: keep them for half an
         hour per session so a browse of ten products is one function request, not ten */
      var BSKEY = "dawly_bundle_signals_v1", BSTTL = 30 * 60 * 1000, cachedSignals = null;
      try {
        var rawSignals = sessionStorage.getItem(BSKEY);
        if (rawSignals) {
          var parsedSignals = JSON.parse(rawSignals);
          if (parsedSignals && Date.now() - Number(parsedSignals.at || 0) < BSTTL) cachedSignals = parsedSignals.data;
        }
      } catch (e) {}
      if (cachedSignals) { bundleSignals = cachedSignals; repaintBundle(); bundleSignalsRequest = Promise.resolve(cachedSignals); }
      else bundleSignalsRequest = fetch("/api/bundle-signals", { headers: { accept: "application/json" } })
        .then(function (response) { return response.ok ? response.json() : null; })
        .then(function (payload) {
          if (!payload || typeof payload !== "object") return;
          try { sessionStorage.setItem(BSKEY, JSON.stringify({ at: Date.now(), data: payload })); } catch (e) {}
          bundleSignals = payload;
          repaintBundle();
        })
        .catch(function () {});
    }
    if (typeof window.DAWLY_LOAD_PRODUCT_IMAGE === "function") {
      root.querySelectorAll("[data-bundle-image],[data-related-image]").forEach(function (image) {
        const imageId = image.dataset.bundleImage || image.dataset.relatedImage;
        window.DAWLY_LOAD_PRODUCT_IMAGE(imageId).then(function (url) {
          if (url && image.isConnected) image.src = url;
        }).catch(function () {});
      });
    }

    function prepareDetailShareImage() {
      if (typeof window.DAWLY_PREPARE_PRODUCT_SHARE !== "function") return;
      const shareButton = root.querySelector("[data-share-product]");
      if (!shareButton) return;
      const shareUrl = new URL("product?id=" + encodeURIComponent(String(item.id)), window.location.href).toString();
      window.DAWLY_PREPARE_PRODUCT_SHARE(item, shareUrl, shareButton);
    }
    window.addEventListener("dawly-product-image-loader-ready", prepareDetailShareImage, {once:true});
    if (typeof window.DAWLY_LOAD_PRODUCT_IMAGE === "function") prepareDetailShareImage();

    const mainImage = document.getElementById("detailMainImage");
    const thumbBox = document.getElementById("detailImageThumbs");
    const imageHolder = document.getElementById("detailImage");
    function fitDetailImageToItsOwnRatio() {
      if (!mainImage || !imageHolder || !mainImage.naturalWidth || !mainImage.naturalHeight) return;
      const naturalRatio = mainImage.naturalWidth / mainImage.naturalHeight;
      // Preserve each image's proportions while preventing extremely wide/tall frames.
      const displayRatio = Math.max(0.72, Math.min(1.9, naturalRatio));
      imageHolder.style.setProperty("aspect-ratio", displayRatio.toFixed(4), "important");
      imageHolder.style.setProperty("height", "auto", "important");
    }
    if (mainImage) {
      mainImage.addEventListener("load", fitDetailImageToItsOwnRatio);
      if (mainImage.complete) fitDetailImageToItsOwnRatio();
    }
    const resolvedGalleryUrls = new Array(uniqueGallery.length).fill("");
    const galleryLoadPromises = new Array(uniqueGallery.length).fill(null);
    function loadGalleryUrl(index) {
      if (resolvedGalleryUrls[index]) return Promise.resolve(resolvedGalleryUrls[index]);
      if (galleryLoadPromises[index]) return galleryLoadPromises[index];
      const source = uniqueGallery[index];
      galleryLoadPromises[index] = (async function () {
        if (source.url) return source.url;
        if (typeof window.DAWLY_LOAD_PRODUCT_IMAGE !== "function") return "";
        try { return await window.DAWLY_LOAD_PRODUCT_IMAGE(source.id); } catch (error) { return ""; }
      })().then(function (url) {
        resolvedGalleryUrls[index] = url || "";
        const thumb = thumbBox && thumbBox.querySelector('[data-gallery-thumb="' + index + '"]');
        if (thumb && url) thumb.src = url;
        return resolvedGalleryUrls[index];
      });
      return galleryLoadPromises[index];
    }
    function updateGallerySelection(index) {
      if (!thumbBox) return;
      thumbBox.querySelectorAll(".detail-image-thumb").forEach(function (thumb, thumbIndex) {
        const active = thumbIndex === index;
        thumb.classList.toggle("active", active);
        if (active) thumb.setAttribute("aria-current", "true");
        else thumb.removeAttribute("aria-current");
      });
      const dots = root.querySelectorAll("[data-gallery-dot]");
      dots.forEach(function(dot,dotIndex){dot.classList.toggle("active",dotIndex===index);dot.setAttribute("aria-current",dotIndex===index?"true":"false");});
    }
    let galleryChangeToken = 0;
    async function showGalleryImage(index) {
      if (!mainImage || !uniqueGallery.length) return;
      const activeIndex = (index + uniqueGallery.length) % uniqueGallery.length;
      const changeToken = ++galleryChangeToken;
      const url = await loadGalleryUrl(activeIndex);
      if (!url || !mainImage.isConnected || changeToken !== galleryChangeToken) return;
      // Load the next image completely before replacing the visible one.
      const preloaded = new Image();
      preloaded.decoding = "async";
      preloaded.src = url;
      try {
        if (preloaded.decode) await preloaded.decode();
        else await new Promise(function(resolve,reject){preloaded.onload=resolve;preloaded.onerror=reject;});
      } catch (error) { return; }
      if (!mainImage.isConnected || changeToken !== galleryChangeToken) return;
      mainImage.src = url;
      updateGallerySelection(activeIndex);
      if (thumbBox) {
        const activeThumb = thumbBox.querySelectorAll(".detail-image-thumb")[activeIndex];
        if (activeThumb && activeThumb.scrollIntoView) activeThumb.scrollIntoView({behavior:"smooth",block:"nearest",inline:"nearest"});
      }
      const previous = root.querySelector('[data-gallery-step="-1"]');
      const next = root.querySelector('[data-gallery-step="1"]');
      if (previous) previous.dataset.galleryIndex = String(activeIndex);
      if (next) next.dataset.galleryIndex = String(activeIndex);
    }
    if (thumbBox && uniqueGallery.length > 1) {
      thumbBox.innerHTML = uniqueGallery.map(function (source, index) {
        const thumbUrl = source.url ? ' src="' + escapeHtml(source.url) + '"' : "";
        return '<button type="button" class="detail-image-thumb' + (index === 0 ? ' active' : '') + '" data-image-index="' + index + '" aria-current="' + (index === 0 ? 'true' : 'false') + '" aria-label="عرض الصورة ' + (index + 1) + '"><img data-gallery-thumb="' + index + '"' + thumbUrl + ' alt="" loading="lazy" decoding="async"></button>';
      }).join("");
      const dotsBox=root.querySelector("#detailGalleryDots");
      if(dotsBox)dotsBox.addEventListener("click",function(event){const dot=event.target.closest("[data-gallery-dot]");if(dot)showGalleryImage(Number(dot.dataset.galleryDot));});
      thumbBox.addEventListener("click", function (event) {
        const button = event.target.closest("[data-image-index]");
        if (button) showGalleryImage(Number(button.dataset.imageIndex));
      });
      if ("IntersectionObserver" in window) {
        const thumbObserver = new IntersectionObserver(function (entries) {
          entries.forEach(function (entry) {
            if (!entry.isIntersecting) return;
            const image = entry.target;
            thumbObserver.unobserve(image);
            loadGalleryUrl(Number(image.dataset.galleryThumb));
          });
        }, {root:thumbBox,rootMargin:"80px"});
        thumbBox.querySelectorAll("img[data-gallery-thumb]:not([src])").forEach(function (image) { thumbObserver.observe(image); });
      } else {
        thumbBox.querySelectorAll("img[data-gallery-thumb]:not([src])").forEach(function (image) { loadGalleryUrl(Number(image.dataset.galleryThumb)); });
      }
    }
    if (uniqueGallery.length > 1) {
      const stepButtons = root.querySelectorAll("[data-gallery-step]");
      stepButtons.forEach(function (button) {
        button.hidden = false;
        button.addEventListener("click", function () {
          const current = Number((root.querySelector('[data-gallery-step="1"]') || {}).dataset.galleryIndex || 0);
          showGalleryImage(current + Number(button.dataset.galleryStep));
        });
      });
    }
    function loadMainGalleryImage() {
      if (!mainImage || !uniqueGallery.length || !mainImage.isConnected) return;
      // If the Firebase image loader has not initialized yet, wait for its ready event.
      if (!uniqueGallery[0].url && typeof window.DAWLY_LOAD_PRODUCT_IMAGE !== "function") return;
      galleryLoadPromises[0] = null;
      loadGalleryUrl(0).then(function (url) {
        if (url && mainImage.isConnected) {
          if (!mainImage.getAttribute("src") || mainImage.dataset.cloudImage) mainImage.src = url;
          resolvedGalleryUrls[0] = url;
          mainImage.removeAttribute("data-cloud-image");
          fitDetailImageToItsOwnRatio();
        }
      }).catch(function (error) {
        console.warn("تعذر تحميل صورة المنتج:", error);
      });
    }
    if (mainImage && uniqueGallery.length) {
      loadMainGalleryImage();
      // product-cloud.js is a module and may initialize after this page renders.
      window.addEventListener("dawly-product-image-loader-ready", loadMainGalleryImage);
    }
    if (imageHolder && uniqueGallery.length > 1) {
      let touchStartX = 0;
      imageHolder.addEventListener("touchstart", function (event) {
        if (event.touches && event.touches.length === 1) touchStartX = event.touches[0].clientX;
      }, {passive:true});
      imageHolder.addEventListener("touchend", function (event) {
        if (!event.changedTouches || !touchStartX) return;
        const delta = event.changedTouches[0].clientX - touchStartX;
        touchStartX = 0;
        if (Math.abs(delta) < 45) return;
        const current = Number((root.querySelector('[data-gallery-step="1"]') || {}).dataset.galleryIndex || 0);
        showGalleryImage(current + (delta < 0 ? 1 : -1));
      }, {passive:true});
      imageHolder.addEventListener("keydown", function (event) {
        if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
        event.preventDefault();
        const current = Number((root.querySelector('[data-gallery-step="1"]') || {}).dataset.galleryIndex || 0);
        showGalleryImage(current + (event.key === "ArrowLeft" ? 1 : -1));
      });
    }
    if (mainImage) {
      /* الصورة كانت بتظهر لحظة وتختفي: لو الرابط اللي اتحمّل 404 (منتج جديد مش في
         فهرس الصور القديم فبيروح على البروكسي)، هاندلر الخطأ كان بيشيل الصورة فورًا.
         بنجرب الملف الثابت مرة قبل ما نستسلم ونحط أيقونة المفتاح. */
      let triedStaticFile = false;
      mainImage.addEventListener("error", function () {
        const firstSource = uniqueGallery[0] || null;
        const imageKey = firstSource && firstSource.id ? String(firstSource.id) : "";
        if (!triedStaticFile && imageKey) {
          triedStaticFile = true;
          mainImage.src = "/assets/products/" + encodeURIComponent(imageKey) + ".webp";
          return;
        }
        const holder = document.getElementById("detailImage");
        if (holder) holder.innerHTML = '<span class="product-detail-placeholder" aria-hidden="true">🔧</span>';
      });
    }
  }


  async function copyShareCaption(text) {
    if (navigator.clipboard && typeof navigator.clipboard.writeText === "function") {
      try { await navigator.clipboard.writeText(text); return true; } catch (error) {}
    }
    const field = document.createElement("textarea");
    field.value = text;
    field.setAttribute("readonly", "");
    field.style.position = "fixed";
    field.style.opacity = "0";
    document.body.appendChild(field);
    field.select();
    let copied = false;
    try { copied = document.execCommand("copy"); } catch (error) {}
    field.remove();
    return copied;
  }

  function openWhatsAppApp(packageName, caption) {
    const encoded = encodeURIComponent(caption);
    const fallback = "https://wa.me/201024787222?text=" + encoded;
    const intent = "intent://send?phone=201024787222&text=" + encoded +
      "#Intent;scheme=whatsapp;package=" + packageName +
      ";S.browser_fallback_url=" + encodeURIComponent(fallback) + ";end";
    window.location.href = intent;
  }

  function showWhatsAppChoice(caption, item, productUrl, button) {
    const existing = document.getElementById("dawlyWhatsAppChoice");
    if (existing) existing.remove();
    const overlay = document.createElement("div");
    overlay.id = "dawlyWhatsAppChoice";
    overlay.style.cssText = "position:fixed;inset:0;z-index:99999;background:rgba(0,0,0,.62);display:flex;align-items:center;justify-content:center;padding:20px";
    overlay.innerHTML =
      '<div role="dialog" aria-modal="true" aria-labelledby="dawlyWhatsAppTitle" style="width:min(100%,370px);background:#fff;border-radius:18px;padding:22px;box-shadow:0 18px 60px rgba(0,0,0,.28);text-align:center;color:#18212b">' +
      '<h3 id="dawlyWhatsAppTitle" style="margin:0 0 8px;font-size:19px;color:#18212b !important;-webkit-text-fill-color:#18212b !important">إرسال استفسار المنتج</h3>' +
      '<p style="margin:0 0 16px;color:#667085 !important;-webkit-text-fill-color:#667085 !important;font-size:13px">اختار طريقة الإرسال</p>' +
      '<button type="button" data-wa-image-share style="display:block;width:100%;padding:14px;margin:9px 0;border:0;border-radius:12px;background:#c8101e;color:#fff;font-size:15px;font-weight:800">📷 إرسال الصورة والرسالة</button>' +
      '<p style="margin:0 0 12px;color:#667085 !important;-webkit-text-fill-color:#667085 !important;font-size:11px">بعد الضغط هتختار واتساب العادي أو Business من قائمة المشاركة</p>' +
      '<button type="button" data-wa-app="com.whatsapp" style="display:block;width:100%;padding:12px;margin:8px 0;border:0;border-radius:12px;background:#20b95a;color:#fff;font-size:15px;font-weight:800">WhatsApp العادي — رسالة ورابط</button>' +
      '<button type="button" data-wa-app="com.whatsapp.w4b" style="display:block;width:100%;padding:12px;margin:8px 0;border:0;border-radius:12px;background:#087f5b;color:#fff;font-size:15px;font-weight:800">WhatsApp Business — رسالة ورابط</button>' +
      '<button type="button" data-wa-cancel style="display:block;width:100%;padding:10px;margin-top:8px;border:1px solid #e5e7eb;border-radius:12px;background:#fff;color:#475467;font-size:14px">إلغاء</button>' +
      '</div>';
    overlay.addEventListener("click", async function(event) {
      if (event.target === overlay || event.target.closest("[data-wa-cancel]")) {
        overlay.remove();
        return;
      }
      const imageChoice = event.target.closest("[data-wa-image-share]");
      if (imageChoice) {
        if (!navigator.share || !navigator.canShare || typeof window.DAWLY_CREATE_PRODUCT_SHARE_FILE !== "function") {
          alert("مشاركة الصور غير مدعومة في هذا المتصفح. اختار واتساب لإرسال الرسالة والرابط، ثم أرفق الصورة يدويًا.");
          return;
        }
        const readyFile = typeof window.DAWLY_GET_PREPARED_PRODUCT_SHARE === "function"
          ? window.DAWLY_GET_PREPARED_PRODUCT_SHARE(item.id) : null;
        if (!readyFile) {
          imageChoice.disabled = true;
          imageChoice.textContent = "جارٍ تجهيز صورة المنتج...";
          if (typeof window.DAWLY_PREPARE_PRODUCT_SHARE === "function") {
            window.DAWLY_PREPARE_PRODUCT_SHARE(item, productUrl, button).then(function(file) {
              imageChoice.disabled = false;
              imageChoice.textContent = "📷 الصورة جاهزة — اضغط للإرسال";
              if (!file) alert("تعذر تجهيز صورة المنتج. جرّب واتساب وأرفق الصورة يدويًا.");
            });
          } else {
            imageChoice.disabled = false;
            imageChoice.textContent = "📷 إرسال الصورة والرسالة";
            alert("أداة تجهيز الصورة غير متاحة في هذه الصفحة.");
          }
          return;
        }
        if (!navigator.canShare({files:[readyFile]})) {
          alert("المتصفح لا يدعم إرسال الصور مباشرة. اختار واتساب وأرفق الصورة يدويًا.");
          return;
        }
        try {
          const sharing = navigator.share({files:[readyFile], title:cleanProductName(item.name || "منتج من الدولي"), text:caption});
          overlay.remove();
          await sharing;
        } catch (error) {
          if (!error || error.name !== "AbortError") {
            console.error("Product image share failed:", error);
            alert("تعذرت مشاركة الصورة. جرّب مرة أخرى أو أرفقها يدويًا.");
          }
        }
        return;
      }
      const choice = event.target.closest("[data-wa-app]");
      if (!choice) return;
      const packageName = choice.dataset.waApp;
      overlay.remove();
      openWhatsAppApp(packageName, caption);
    });
    document.body.appendChild(overlay);
  }

  document.addEventListener("click", function (event) {
    const whatsappButton = event.target.closest("[data-whatsapp-share]");
    if (whatsappButton) {
      const productKey = whatsappButton.dataset.whatsappShare;
      const item = (cloudProducts || []).concat(fallbackProducts || []).find(function (p) {
        return String(p.id) === String(productKey);
      });
      if (!item) {
        alert("تعذر تحميل بيانات المنتج. حدّث الصفحة وحاول مرة أخرى.");
        return;
      }
      const name = cleanProductName(item.name || "منتج من متجر الدولي");
      const productUrl = new URL("product?id=" + encodeURIComponent(item.id), window.location.href).toString();
      const rawDescription = cleanProductCopy(item.desc || item.specs || "للاستفسار عن المواصفات والتوفر تواصل مع متجر الدولي.");
      const description = rawDescription
        .replace(/\\n/g, "\n")
        .replace(/\r/g, "")
        .split(/\n+/)
        .map(function (line) {
          return line.trim().replace(/^\*+\s*/, "").replace(/^[-•]+\s*/, "");
        })
        .filter(Boolean)
        .map(function (line) { return "• " + line; })
        .join("\n");
      const pricing = productPricing(item);
      const offerLines = pricing.percent > 0
        ? "🔥 عرض ساري - خصم " + arabicDigits(pricing.percent) + "٪\nالسعر قبل الخصم: " + formatPrice(pricing.base) + "\nالسعر بعد الخصم: " + formatPrice(pricing.current) + (pricing.endsAt ? "\nينتهي العرض: " + new Date(pricing.endsAt).toLocaleString("ar-EG") : "")
        : "💰 السعر: " + (pricing.current === null ? "عند الاستفسار" : money(pricing.current));
      /* نفس رسالة الكارت: الاسم والرابط وسؤال جاهز عن السعر والمتوفر والشحن. */
      const caption = window.DAWLY_WA
        ? window.DAWLY_WA.productText(name, item.id, item.sku || item.barcode || item.code || item.model || item.partNumber || "", pricing.current)
        : [
          "🧰 " + name,
          offerLines,
          item.cat ? "📂 القسم: " + item.cat : "",
          "📝 المواصفات:\n" + description.slice(0, 700),
          "📞 للتواصل: 01002878301",
          "🔗 رابط المنتج:\n" + productUrl,
          "الدولي — عدد أصلية ومستوردة"
        ].filter(Boolean).join("\n");
      showWhatsAppChoice(caption, item, productUrl, whatsappButton);
      return;
    }

    const shareButton = event.target.closest("[data-share-product]");
    if (!shareButton) return;
    const item = (cloudProducts || fallbackProducts).find(function (p) { return String(p.id) === String(shareButton.dataset.shareProduct); });
    if (!item) { alert("تعذر تحميل بيانات المنتج للمشاركة."); return; }
    const name = cleanProductName(item.name || "منتج من متجر الدولي");
    const productUrl = new URL("product?id=" + encodeURIComponent(item.id), window.location.href).toString();
    const description = cleanProductCopy(item.desc || item.specs || "للاستفسار عن المواصفات والتوفر تواصل مع متجر الدولي.");
    const pricing = productPricing(item);
    const offerLines = pricing.percent > 0
      ? "🔥 عرض ساري - خصم " + arabicDigits(pricing.percent) + "٪\nالسعر قبل الخصم: " + formatPrice(pricing.base) + "\nالسعر بعد الخصم: " + formatPrice(pricing.current) + (pricing.endsAt ? "\nينتهي العرض: " + new Date(pricing.endsAt).toLocaleString("ar-EG") : "")
      : "💰 السعر: " + (pricing.current === null ? "عند الاستفسار" : money(pricing.current));
    const caption = [
      "🧰 " + name,
      offerLines,
      item.cat ? "📂 القسم: " + item.cat : "",
      "📝 التفاصيل: " + description.slice(0, 700),
      "🔗 رابط المنتج: " + productUrl,
      "الدولي — عدد أصلية ومستوردة"
    ].filter(Boolean).join("\n");

    // Do not await clipboard/image work before navigator.share: Android Chrome
    // requires the share call to happen directly inside the user's tap.
    const readyFile = typeof window.DAWLY_GET_PREPARED_PRODUCT_SHARE === "function"
      ? window.DAWLY_GET_PREPARED_PRODUCT_SHARE(item.id) : null;
    if (navigator.share) {
      try {
        const payload = readyFile && navigator.canShare && navigator.canShare({files:[readyFile]})
          ? {files:[readyFile], title:name, text:caption}
          : {title:name, text:caption, url:productUrl};
        const sharing = navigator.share(payload);
        shareButton.disabled = true;
        const originalLabel = shareButton.textContent;
        shareButton.textContent = "جاري فتح المشاركة…";
        Promise.resolve(sharing).catch(function (error) {
          if (!error || error.name !== "AbortError") {
            console.error("Product share failed:", error);
            copyShareCaption(caption).then(function (copied) {
              if (copied) alert("تعذرت المشاركة المباشرة. تم نسخ تفاصيل المنتج والرابط.");
            });
          }
        }).finally(function () {
          shareButton.disabled = false;
          shareButton.textContent = originalLabel;
        });
      } catch (error) {
        console.error("Product share could not start:", error);
        copyShareCaption(caption).then(function (copied) {
          alert(copied ? "تم نسخ تفاصيل المنتج والرابط." : "تعذرت المشاركة. حاول مرة أخرى.");
        });
      }
      return;
    }
    copyShareCaption(caption).then(function (copied) {
      alert(copied ? "تم نسخ تفاصيل المنتج والرابط. يمكنك لصقها في واتساب أو فيسبوك." : "تعذر النسخ تلقائيًا. انسخ رابط المنتج من شريط العنوان.");
    });
   }, true);

  function updateDetailOfferCountdown(){
    const node=document.getElementById("detailOfferCountdown");if(!node)return;
    const remaining=Number(node.dataset.offerEnd)-Date.now();
    if(remaining<=0){node.textContent="انتهى العرض";return;}
    const total=Math.floor(remaining/1000),days=Math.floor(total/86400),hours=Math.floor(total%86400/3600),minutes=Math.floor(total%3600/60),seconds=total%60;
    const values={days:days,hours:hours,minutes:minutes,seconds:seconds};
    Object.keys(values).forEach(function(unit){const part=node.querySelector('[data-time-unit="'+unit+'"]');if(part)part.textContent=String(values[unit]).padStart(2,"0");});
  }
  window.setInterval(updateDetailOfferCountdown,1000);

  window.addEventListener("dawly-products-updated", function (event) {
    if (!Array.isArray(event.detail)) return;
    cloudProducts = event.detail;
    catalogReady = true;
    render();
  });
  window.addEventListener("dawly-catalog-ready", function () {
    catalogReady = true;
    render();
  });
  render();
  // Keep a compact, fixed cart shortcut visible while the customer continues browsing.
  if (typeof window.renderMiniCart === "function") { window.renderMiniCart(); }
})();

/* فيديوهات المنتج تلقائيًا من كل المنصات (صفحة المنتج المباشرة):
   الفيديو المحفوظ بيبان فوق تحت الصورة زي ما هو، والقسم ده بيضيف تحته
   نتائج بحث تلقائي من يوتيوب وديلي موشن جوه الصفحة، وأزرار بحث فيسبوك
   وإنستجرام وتيك توك. البيانات من /api/product-videos ومتخزنة كاش أسبوع. */
(function () {
  var HOSTS = /(^|\.)(youtube-nocookie\.com|youtube\.com|tiktok\.com|instagram\.com|player\.vimeo\.com|dailymotion\.com|facebook\.com)$/;
  function esc(v) { return String(v == null ? "" : v).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function ensureStyle() {
    if (document.getElementById("dy-auto-videos-css")) return;
    var st = document.createElement("style"); st.id = "dy-auto-videos-css";
    st.textContent = ".dy-vid-sec{max-width:1060px;margin:34px auto 0;padding:0 2px}"
      + ".dy-vid-sec h2{font-size:22px;font-weight:900;margin:0 0 14px;color:#0f1113}"
      + ".dy-vid-grid{display:grid;grid-template-columns:repeat(3,1fr);gap:14px}"
      + ".dy-vid-card{border:1px solid #e8eaed;border-radius:18px;overflow:hidden;background:#fff}"
      + ".dy-vid-facade{position:relative;display:block;width:100%;aspect-ratio:16/9;border:0;padding:0;cursor:pointer;background:#101820;color:#fff;text-decoration:none}"
      + ".dy-vid-facade img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;opacity:.82}"
      + ".dy-vid-facade iframe{position:absolute;inset:0;width:100%;height:100%;border:0}"
      + ".dy-vid-play{position:absolute;inset:0;display:grid;place-items:center}"
      + ".dy-vid-play i{width:54px;height:54px;border-radius:50%;display:grid;place-items:center;background:#e30613;color:#fff;font-size:22px;font-style:normal}"
      + ".dy-vid-badge{position:absolute;top:10px;inset-inline-start:10px;z-index:2;padding:5px 11px;border-radius:999px;background:rgba(16,24,32,.85);color:#fff;font-size:11px;font-weight:900}"
      + ".dy-vid-meta{padding:12px 14px;display:grid;gap:3px}.dy-vid-meta b{font-size:14px;line-height:1.6}"
      + ".dy-vid-meta span{color:#68717b;font-size:12px;font-weight:700}"
      + ".dy-vid-links{display:flex;gap:8px;flex-wrap:wrap;margin-top:14px}"
      + ".dy-vid-links a{padding:9px 15px;border-radius:999px;border:1px solid #e2e5e9;background:#fff;color:#0f1113;font-size:13px;font-weight:900;text-decoration:none}"
      + ".dy-vid-note{color:#68717b;font-weight:700}"
      + "@media(max-width:900px){.dy-vid-grid{grid-template-columns:repeat(2,1fr)}}"
      + "@media(max-width:600px){.dy-vid-grid{grid-template-columns:1fr}}";
    (document.head || document.documentElement).appendChild(st);
  }
  function card(v) {
    var title = String(v.title || "فيديو المنتج"), channel = String(v.channel || "");
    var badge = '<span class="dy-vid-badge">' + esc(v.platformLabel || "فيديو") + "</span>";
    var thumb = /^https?:\/\//i.test(String(v.thumbnail || "")) ? '<img loading="lazy" src="' + esc(v.thumbnail) + '" alt="">' : "";
    var embed = String(v.embedUrl || "").trim(), ok = false;
    try { ok = HOSTS.test(new URL(embed).hostname.toLowerCase()); } catch (e) { ok = false; }
    var head = ok
      ? '<button type="button" class="dy-vid-facade" data-embed="' + esc(embed) + '" data-title="' + esc(title) + '" aria-label="شغّل الفيديو">' + thumb + badge + '<span class="dy-vid-play"><i>▶</i></span></button>'
      : '<a class="dy-vid-facade" href="' + esc(v.url) + '" target="_blank" rel="noopener noreferrer">' + thumb + badge + '<span class="dy-vid-play"><i>▶</i></span></a>';
    return '<article class="dy-vid-card">' + head + '<div class="dy-vid-meta"><b>' + esc(title) + "</b>"
      + (channel ? "<span>" + esc(channel) + "</span>" : "") + "</div></article>";
  }
  function mount() {
    var id = new URLSearchParams(location.search).get("id");
    if (!id) return;
    var root = document.getElementById("productDetail");
    if (!root || !root.querySelector("article")) return;
    if (document.getElementById("dyAutoVideos")) return;
    ensureStyle();
    var sec = document.createElement("section");
    sec.className = "dy-vid-sec"; sec.id = "dyAutoVideos";
    sec.innerHTML = "<h2>فيديوهات المنتج من كل المنصات</h2><p class=\"dy-vid-note\">بنجيب فيديوهات المنتج…</p>";
    root.appendChild(sec);
    fetch("/api/product-videos?v=3&id=" + encodeURIComponent(id), { headers: { accept: "application/json" } })
      .then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); })
      .then(function (d) {
        var auto = (Array.isArray(d.videos) ? d.videos : []).filter(function (v) { return !v.saved; });
        var links = (Array.isArray(d.searchLinks) ? d.searchLinks : []).map(function (l) {
          return '<a href="' + esc(l.url) + '" target="_blank" rel="noopener noreferrer">شوف على ' + esc(l.label) + " ▶</a>";
        }).join("");
        sec.innerHTML = "<h2>فيديوهات المنتج من كل المنصات</h2>"
          + (auto.length ? '<div class="dy-vid-grid">' + auto.map(card).join("") + "</div>"
                         : '<p class="dy-vid-note">لسه مفيش فيديو جاهز للمنتج ده، شوفه على المنصات:</p>')
          + '<div class="dy-vid-links">' + links + "</div>";
        sec.querySelectorAll("[data-embed]").forEach(function (btn) {
          btn.addEventListener("click", function () {
            var embed = btn.getAttribute("data-embed") || "", title = btn.getAttribute("data-title") || "";
            try { if (!HOSTS.test(new URL(embed).hostname.toLowerCase())) return; } catch (e) { return; }
            var sep = embed.indexOf("?") === -1 ? "?" : "&";
            btn.outerHTML = '<div class="dy-vid-facade"><iframe src="' + esc(embed + sep + "autoplay=1") + '" title="' + esc(title)
              + '" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; fullscreen" allowfullscreen></iframe></div>';
          });
        });
      })
      .catch(function () {
        sec.innerHTML = "<h2>فيديوهات المنتج من كل المنصات</h2><p class=\"dy-vid-note\">معرفناش نجيب الفيديوهات دلوقتي، حدّث الصفحة.</p>";
      });
  }
  var tries = 0;
  var timer = setInterval(function () { mount(); if (document.getElementById("dyAutoVideos") || ++tries > 40) clearInterval(timer); }, 500);
  if (document.readyState !== "loading") mount(); else document.addEventListener("DOMContentLoaded", mount);
})();
