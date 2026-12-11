/* Preview: product page in the editorial block style. Additive, preview route only. */
(function () {
  var A = function (l) { return Array.prototype.slice.call(l); };
  var css = ''
    + 'body.pd-ed #productDetail{max-width:1240px!important;margin:0 auto!important;padding:0 14px 40px!important}'
    + 'body.pd-ed #productDetail article.product-detail-layout{display:block!important;max-width:1180px!important;margin:0 auto!important;padding:0!important;border:0!important;background:none!important;box-shadow:none!important}'
    + 'body.pd-ed .pe-kick{display:inline-flex!important;align-self:flex-start!important;width:auto!important;max-width:max-content!important;align-items:center!important;gap:8px!important;margin:16px 0 0!important;padding:7px 14px!important;border-radius:999px!important;background:rgba(215,25,32,.09)!important;border:1px solid rgba(215,25,32,.22)!important;color:#c8172c!important;-webkit-text-fill-color:#c8172c!important;font-size:12px!important;font-weight:900!important}'
    + 'body.pd-ed .dy-pd-head{padding:0!important;max-width:none!important;margin:0!important}'
    + 'body.pd-ed .dy-pd-head .product-detail-title{font-size:30px!important;line-height:1.2!important;font-weight:900!important;color:#0f1113!important;margin:12px 0 0!important}'
    + 'body.pd-ed .dy-pd-head .product-detail-category{font-size:12px!important;color:#6b737b!important}'
    + 'body.pd-ed .product-gallery-column{margin:16px 0 0!important;max-width:none!important;width:100%!important;display:block!important}'
    + 'body.pd-ed #detailImage{background:#f3f5f8!important;border:0!important;border-radius:22px!important;padding:0!important;width:100%!important;max-width:none!important;aspect-ratio:1/1!important;display:flex!important;align-items:center!important;justify-content:center!important;overflow:hidden!important}'
    + 'body.pd-ed #detailImage img{width:100%!important;height:100%!important;object-fit:contain!important;padding:18px!important}'
    + 'body.pd-ed .product-detail-info{display:block!important;max-width:none!important;margin:0!important;padding:0!important}'
    + 'body.pd-ed .product-detail-price{display:flex!important;flex-direction:column!important;align-items:flex-start!important;gap:2px!important;margin:18px 0 0!important;padding:0!important;border:0!important;background:none!important;box-shadow:none!important}'
    + 'body.pd-ed .detail-price-value{display:flex!important;flex-direction:column!important;align-items:flex-start!important;gap:2px!important}'
    + 'body.pd-ed .detail-price-value del{order:-1!important;font-size:15px!important;font-weight:700!important;color:#98a0a8!important;text-decoration:line-through!important;line-height:1.3!important}'
    + 'body.pd-ed .detail-price-value strong{font-size:38px!important;font-weight:900!important;color:#c8172c!important;-webkit-text-fill-color:#c8172c!important;line-height:1.05!important;letter-spacing:-.5px!important}'
    + 'body.pd-ed .product-discount{align-self:flex-start!important;margin-top:6px!important;background:#d71920!important;color:#fff!important;-webkit-text-fill-color:#fff!important;border:0!important;border-radius:999px!important;padding:5px 12px!important;font-size:12.5px!important;font-weight:800!important;font-style:normal!important}'
    + 'body.pd-ed .detail-stock-status{margin:12px 0 0!important;font-size:13px!important;font-weight:700!important;color:#3f4750!important;display:inline-flex!important;align-items:center!important;gap:8px!important;background:none!important;border:0!important;padding:0!important}'
    + 'body.pd-ed .product-detail-actions{display:grid!important;grid-template-columns:1fr 1fr!important;gap:10px!important;margin:16px 0 0!important}'
    + 'body.pd-ed .product-detail-actions .detail-order-now{background:#d71920!important;color:#fff!important;border:0!important;border-radius:14px!important;padding:16px 14px!important;font-size:15.5px!important;font-weight:900!important}'
    + 'body.pd-ed .product-detail-actions .detail-whatsapp-button{background:#1faa53!important;color:#fff!important;border:0!important;border-radius:14px!important;padding:16px 14px!important;font-size:15.5px!important;font-weight:900!important}'
    + 'body.pd-ed .product-specs-column{margin:26px 0 0!important;padding:0!important;width:100%!important}'
    + 'body.pd-ed .product-specs{background:#fff!important;border:1px solid #e8eaed!important;border-radius:18px!important;padding:4px 16px!important;box-shadow:none!important}'
    + 'body.pd-ed .product-specs h2{font-size:13px!important;font-weight:900!important;color:#0f1113!important;margin:14px 0 6px!important;display:flex!important;align-items:center!important;gap:9px!important;letter-spacing:.4px!important}'
    + 'body.pd-ed .product-specs h2::before{content:""!important;width:3px!important;height:14px!important;border-radius:2px!important;background:#d71920!important;display:inline-block!important}'
    + 'body.pd-ed .product-specs-table{border-top:1px solid #eceef1!important}'
    + 'body.pd-ed .product-spec-row{display:flex!important;justify-content:space-between!important;align-items:baseline!important;gap:18px!important;padding:12px 2px!important;border:0!important;border-bottom:1px solid #f0f2f4!important;background:none!important}'
    + 'body.pd-ed .product-spec-row:last-child{border-bottom:0!important}'
    + 'body.pd-ed .product-spec-row strong{font-weight:800!important;color:#6b737b!important;font-size:13px!important;flex:0 0 auto!important}'
    + 'body.pd-ed .product-spec-row span{color:#0f1113!important;font-weight:800!important;font-size:14px!important;text-align:start!important}'
    + 'body.pd-ed .product-detail-description{margin:22px 0 0!important;font-size:15px!important;line-height:1.95!important;color:#0f1113!important;font-weight:600!important;max-width:none!important}'
    + 'body.pd-ed .product-trust-strip{margin:22px 0 0!important;padding:18px 0 0!important;border-top:1px solid #e8eaed!important;display:grid!important;grid-template-columns:repeat(3,1fr)!important;gap:12px!important}'
    + '@media (min-width:900px){'
    + 'body.pd-ed #productDetail article.product-detail-layout{display:grid!important;grid-template-columns:minmax(0,1fr) minmax(0,.92fr)!important;gap:10px 46px!important;align-items:start!important}'
    + 'body.pd-ed .pe-kick{grid-column:1!important;grid-row:1!important}'
    + 'body.pd-ed .dy-pd-head{display:flex!important;flex-direction:column!important;align-items:flex-start!important;gap:8px!important}'
    + 'body.pd-ed .dy-pd-head .pe-kick{order:-1!important;margin:0!important}'
    + 'body.pd-ed .cart-quickbar{display:none!important}'
    + 'body.pd-ed .dy-pd-head{grid-column:1!important;grid-row:2!important}'
    + 'body.pd-ed .product-detail-info{grid-column:1!important;grid-row:3!important}'
    + 'body#v3root #productDetail .product-detail-layout>.product-detail-info{grid-row:3!important;grid-column:1!important}'
    + 'body.pd-ed .product-gallery-column{grid-column:2!important;grid-row:1 / span 3!important;margin:16px 0 0!important;align-self:start!important}'
    + 'body.pd-ed #detailImage{aspect-ratio:1/1!important}'
    + 'body.pd-ed .dy-pd-head .product-detail-title{font-size:38px!important}'
    + 'body.pd-ed .detail-price-value strong{font-size:44px!important}'
    + 'body.pd-ed .product-specs-column{grid-column:1 / -1!important}'
    + 'body.pd-ed .product-detail-description{grid-column:1 / -1!important}'
    + 'body.pd-ed .product-trust-strip{grid-column:1 / -1!important}'
    + '}'
    + '@media (max-width:899px){body.pd-ed .product-spec-row{flex-direction:row!important;align-items:baseline!important}}';
  var st = document.createElement('style');
  st.id = 'pd-editorial-css';
  st.textContent = css;
  document.head.appendChild(st);

  function kick(art, info) {
    if (art.querySelector('.pe-kick')) return;
    var cat = art.querySelector('.product-detail-category') || info.querySelector('.product-detail-category');
    var text = cat ? String(cat.textContent || '').trim() : '';
    var el = document.createElement('div');
    el.className = 'pe-kick';
    el.textContent = text || 'منتج من الدولي';
    art.insertBefore(el, art.firstElementChild);
  }

  var done = false;
  function build() {
    if (done) return;
    var art = document.querySelector('#productDetail article.product-detail-layout');
    if (!art) return;
    var info = art.querySelector('.product-detail-info');
    if (!info) return;
    done = true;
    document.body.classList.add('pd-ed');
    kick(art, info);
    var gal = art.querySelector('.product-gallery-column');
    if (gal) {
      gal.style.setProperty('align-self', 'start', 'important');
      gal.style.setProperty('grid-row', '1 / span 3', 'important');
      gal.style.setProperty('margin-top', '16px', 'important');
    }
    var dup = art.querySelector('.dy-pd-head .product-detail-category');
    if (dup) dup.style.setProperty('display', 'none', 'important');
    var head = art.querySelector('.dy-pd-head');
    var pill = art.querySelector('.pe-kick');
    function layout() {
      var wide = window.innerWidth >= 900;
      [[head, '2'], [info, '3'], [pill, '1']].forEach(function (pair) {
        var el = pair[0];
        if (!el) return;
        if (wide) {
          el.style.setProperty('grid-row', pair[1], 'important');
          el.style.setProperty('grid-column', '1', 'important');
        } else {
          el.style.removeProperty('grid-row');
          el.style.removeProperty('grid-column');
        }
      });
      if (gal) {
        if (wide) { gal.style.setProperty('position', 'sticky', 'important'); gal.style.setProperty('top', '14px', 'important'); }
        else { gal.style.removeProperty('position'); gal.style.removeProperty('top'); }
      }
      if (wide) art.style.setProperty('padding-bottom', '120px', 'important');
      else art.style.removeProperty('padding-bottom');
    }
    layout();
    var rt = null;
    window.addEventListener('resize', function () {
      clearTimeout(rt);
      rt = setTimeout(layout, 150);
    });
  }
  var n = 0;
  function pump() {
    build();
    if (done || ++n > 120) return;
    setTimeout(pump, 250);
  }
  document.addEventListener('DOMContentLoaded', function () { setTimeout(pump, 300); });
  setTimeout(pump, 600);
})();
