/* ---- التصميم ج: السعر الأول ----
   He picked ج: one product per row at phone width, the price as a fixed column on the left edge
   in big type, the photo a small square on the right, the name and its chip in the middle, the
   discount as a tab on the card's corner, the buttons on their own line underneath.

   Why this sets styles from here instead of a stylesheet: the catalog grid's column list and the
   card's own box are pinned by id-level !important rules inside the pages themselves, and a later
   stylesheet loses to them. Inline important declarations win over every stylesheet rule, so the
   layout is written straight onto the elements after they render. Desktop is left exactly as it
   was; below 760px the list switches to ج, and back if the phone is turned sideways. */
(function () {
  var WIDE = 760;
  function set(el, prop, value) { if (el && el.style) el.style.setProperty(prop, value, "important"); }
  function each(list, fn) { Array.prototype.forEach.call(list || [], fn); }

  function paintCard(card) {
    set(card, "position", "relative");
    set(card, "display", "grid");
    set(card, "grid-template-columns", "52px minmax(0,1fr) 150px");
    set(card, "grid-template-areas", '"img name price" "img chips price" "acts acts acts"');
    set(card, "align-items", "start");
    set(card, "gap", "6px 10px");
    set(card, "width", "100%");
    set(card, "max-width", "none");
    set(card, "justify-self", "stretch");
    set(card, "box-sizing", "border-box");
    set(card, "height", "auto");
    set(card, "min-height", "0");
    set(card, "padding", "13px 12px");
    set(card, "border", "1px solid #1b2430");
    set(card, "border-radius", "15px");
    set(card, "background", "#0f141b");
    set(card, "box-shadow", "none");
    set(card, "overflow", "visible");

    var info = card.querySelector(".product-info");
    set(info, "display", "contents");

    var visual = card.querySelector(".product-visual");
    set(visual, "grid-area", "img");
    set(visual, "position", "static");
    set(visual, "width", "52px");
    set(visual, "height", "52px");
    set(visual, "min-height", "0");
    set(visual, "padding", "0");
    set(visual, "border", "0");
    set(visual, "border-radius", "11px");
    set(visual, "background", "#151c25");
    set(visual, "overflow", "visible");
    set(visual, "align-self", "center");
    each(card.querySelectorAll(".product-visual img"), function (img) {
      set(img, "width", "52px"); set(img, "height", "52px");
      set(img, "object-fit", "cover"); set(img, "border-radius", "11px"); set(img, "display", "block");
    });
    each(card.querySelectorAll(".product-visual .dy-badge, .dy-badge"), function (badge) {
      set(badge, "position", "absolute");
      set(badge, "top", "0");
      set(badge, "inset-inline-end", "0");
      set(badge, "inset-inline-start", "auto");
      set(badge, "margin", "0");
      set(badge, "padding", "5px 10px");
      set(badge, "border-radius", "0 0 0 12px");
      set(badge, "background", badge.classList.contains("is-unavailable") ? "#5b6570" : "#c8101e");
      set(badge, "color", "#fff");
      set(badge, "font-size", "11px");
      set(badge, "font-weight", "900");
      set(badge, "line-height", "1.2");
      set(badge, "z-index", "2");
    });

    var name = card.querySelector(".product-name");
    set(name, "grid-area", "name");
    set(name, "margin", "0");
    set(name, "min-height", "0");
    set(name, "max-height", "none");
    set(name, "font-size", "12.5px");
    set(name, "line-height", "1.5");
    set(name, "font-weight", "800");
    set(name, "color", "#dfe6ee");
    set(name, "white-space", "normal");
    set(name, "display", "-webkit-box");
    set(name, "-webkit-line-clamp", "2");
    set(name, "-webkit-box-orient", "vertical");
    set(name, "overflow", "hidden");
    each(name ? name.querySelectorAll("a") : [], function (a) {
      set(a, "font-size", "12.5px"); set(a, "font-weight", "800");
      set(a, "line-height", "1.5"); set(a, "color", "inherit"); set(a, "text-decoration", "none");
    });

    set(card.querySelector(".dy-card-specs"), "display", "none");

    var chip = card.querySelector(".stock-qty");
    if (chip) {
      set(chip, "grid-area", "chips");
      set(chip, "justify-self", "start");
      set(chip, "margin", "0");
      set(chip, "padding", "3px 8px");
      set(chip, "border-radius", "999px");
      set(chip, "background", chip.classList.contains("out") ? "#141b24" : "#0f2418");
      set(chip, "border", "1px solid " + (chip.classList.contains("out") ? "#1e2733" : "#17452c"));
      set(chip, "color", chip.classList.contains("out") ? "#9fb0c2" : "#5fd08a");
      set(chip, "font-size", "10.5px");
      set(chip, "font-weight", "800");
      set(chip, "line-height", "1.4");
      set(chip, "white-space", "nowrap");
    }

    var price = card.querySelector(".product-price");
    if (price) {
      set(price, "grid-area", "price");
      set(price, "align-self", "center");
      set(price, "display", "flex");
      set(price, "flex-direction", "column");
      set(price, "align-items", "flex-start");
      set(price, "gap", "2px");
      set(price, "margin", "0");
      set(price, "padding", "0");
      set(price, "min-width", "0");
      set(price, "text-align", "start");
      set(price, "white-space", "normal");
      set(price, "color", "#eef1f4");
      set(price, "font-size", price.classList.contains("price-on-request") ? "13px" : "");
      each(price.querySelectorAll("strong"), function (strong) {
        set(strong, "font-size", "21px"); set(strong, "font-weight", "900");
        set(strong, "letter-spacing", "-.5px"); set(strong, "line-height", "1.1");
        set(strong, "color", "#fff"); set(strong, "white-space", "nowrap");
      });
      each(price.querySelectorAll("del"), function (del) {
        set(del, "font-size", "10.5px"); set(del, "font-weight", "700");
        set(del, "color", "#7d8794"); set(del, "white-space", "nowrap");
      });
      if (price.classList.contains("price-on-request")) {
        set(price, "font-size", "12.5px"); set(price, "font-weight", "800"); set(price, "color", "#ff6b76");
        set(price, "white-space", "normal"); set(price, "overflow-wrap", "anywhere");
        set(price, "line-height", "1.45"); set(price, "max-width", "100%");
      }
    }

    var acts = card.querySelector(".card-cart-actions");
    if (acts) {
      set(acts, "grid-area", "acts");
      set(acts, "display", "flex");
      set(acts, "flex-wrap", "wrap");
      set(acts, "align-items", "center");
      set(acts, "gap", "7px");
      set(acts, "margin", "6px 0 0");
      set(acts, "padding", "8px 0 0");
      set(acts, "border-top", "1px solid #171f28");
      set(acts, "width", "100%");
      each(acts.querySelectorAll(".button-primary"), function (btn) {
        set(btn, "flex", "1 1 auto"); set(btn, "min-height", "38px");
        set(btn, "font-size", "13px"); set(btn, "border-radius", "11px");
      });
    }

    /* the price script re-creates its button on every price change, so any duplicate is dropped
       here and only the first of each stays; nothing is appended twice. */
    function keepFirst(selector) {
      var found = card.querySelectorAll(selector);
      for (var i = found.length - 1; i > 0; i--) found[i].parentNode.removeChild(found[i]);
      return found[0];
    }
    keepFirst(".dawly-owner-edit");
    keepFirst(".dawly-favorite-toggle");

    /* the wishlist heart floats over the card by default; in ج it joins the button row */
    var heart = card.querySelector(".dawly-favorite-toggle");
    if (heart && acts && heart.parentElement !== acts) {
      acts.appendChild(heart);
      set(heart, "position", "static");
      set(heart, "width", "34px");
      set(heart, "height", "34px");
      set(heart, "margin", "0");
      set(heart, "order", "8");
      set(heart, "border-radius", "10px");
    }
    each(card.querySelectorAll(".dawly-owner-edit"), function (btn) {
      if (acts && btn.parentElement !== acts) acts.appendChild(btn);
      set(btn, "position", "static");
      set(btn, "margin", "3px 0 0");
      set(btn, "padding", "2px 7px");
      set(btn, "font-size", "9.5px");
      set(btn, "border-radius", "7px");
      set(btn, "width", "auto"); set(btn, "order", "7"); set(btn, "min-height", "34px");
    });

    var tools = card.querySelector(".product-card-tools");
    if (tools) {
      set(tools, "position", "static");
      set(tools, "display", "flex");
      set(tools, "gap", "6px");
      set(tools, "margin", "0");
      set(tools, "padding", "0");
      set(tools, "opacity", "1");
      set(tools, "transform", "none");
      set(tools, "order", "9");
      each(tools.querySelectorAll("button"), function (btn) {
        set(btn, "width", "34px"); set(btn, "height", "34px");
        set(btn, "font-size", "14px"); set(btn, "border-radius", "10px");
      });
    }
  }

  /* no price is ever cut: after painting, the widest number on the page sets the column, and
     if it still does not fit the type steps down a point at a time until it does. */
  function fitPrices(grid) {
    var cards = grid.querySelectorAll("article.product-card");
    var widest = 0, strongs = [];
    each(cards, function (card) {
      var strong = card.querySelector(".product-price strong");
      if (!strong) return;
      strongs.push(strong);
      var w = Math.ceil(strong.getBoundingClientRect().width);
      if (w > widest) widest = w;
    });
    if (!widest) return;
    var col = Math.min(196, Math.max(120, widest + 26));
    each(cards, function (card) {
      set(card, "grid-template-columns", "52px minmax(0,1fr) " + col + "px");
    });
    each(strongs, function (strong) {
      var size = 20;
      set(strong, "font-size", size + "px");
      while (size > 14 && strong.getBoundingClientRect().width > col - 20) {
        size -= 1;
        set(strong, "font-size", size + "px");
      }
    });
  }

  var busy = false;
  function apply() {
    busy = true;
    var grid = document.getElementById("productGrid");
    if (!grid) return;
    var phone = window.innerWidth <= WIDE;
    if (!phone) { grid.style.removeProperty("grid-template-columns"); return; }
    set(grid, "grid-template-columns", "minmax(0,1fr)");
    set(grid, "gap", "11px");
    set(grid, "width", "100%");
    set(grid, "max-width", "none");
    each(grid.children, function (card) {
      if (card.tagName === "ARTICLE" && card.classList.contains("product-card")) paintCard(card);
    });
    fitPrices(grid);
    setTimeout(function () { busy = false; }, 80);
  }

  function sweep() {
    var grid = document.getElementById("productGrid");
    if (!grid || window.innerWidth > WIDE) return;
    each(grid.querySelectorAll("article.product-card"), function (card) {
      var acts = card.querySelector(".card-cart-actions");
      [".dawly-owner-edit", ".dawly-favorite-toggle"].forEach(function (sel) {
        var found = card.querySelectorAll(sel);
        for (var i = found.length - 1; i > 0; i--) found[i].parentNode.removeChild(found[i]);
        /* the wishlist script draws its heart after the cards render, so it is moved here too */
        if (found[0] && acts && found[0].parentElement !== acts) {
          acts.appendChild(found[0]);
          set(found[0], "position", "static");
          set(found[0], "width", "34px");
          set(found[0], "height", "34px");
          set(found[0], "margin", "0");
          set(found[0], "order", "8");
          set(found[0], "border-radius", "10px");
        }
      });
    });
  }

  var timer = null;
  function soon() { clearTimeout(timer); timer = setTimeout(apply, 60); }
  function start() {
    apply();
    var grid = document.getElementById("productGrid");
    if (grid && window.MutationObserver) {
      new MutationObserver(function () { if (!busy) soon(); }).observe(grid, { childList: true, subtree: true });
    }
    setInterval(sweep, 700);
    window.addEventListener("resize", soon);
    window.addEventListener("orientationchange", soon);
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start);
  else start();
})();
