/* ---- التصميم ج: السعر الأول، والصورة بحجمها ----
   He picked ج on 14 December: one product per row at phone width with the price first.
   The first build shrank the photo to a 52px square, which reads as no picture at all, and
   that is what broke it. This build keeps a real photo (104px, rounded, object-fit cover),
   puts the price on the first line beside it, and leaves every other page untouched.

   It only runs when the address carries ?cards=j, so the shop he and his customers see is
   exactly what it is today until he picks. Styles go on the elements themselves because the
   catalogue grid's column list and the card box are pinned by id-level !important rules
   inside the pages, and inline important is the only thing that wins over them. */
(function () {
  "use strict";
  var WIDE = 760;
  var PHOTO = 104;

  if (!/[?&]cards=j\b/.test(location.search)) return;

  function set(el, prop, value) {
    if (el && el.style) el.style.setProperty(prop, value, "important");
  }
  function each(list, fn) { Array.prototype.forEach.call(list || [], fn); }
  function active() { return window.innerWidth <= WIDE; }

  function paintCard(card) {
    set(card, "position", "relative");
    set(card, "display", "grid");
    set(card, "grid-template-columns", PHOTO + "px minmax(0,1fr)");
    set(card, "grid-template-areas", '"img price" "img name" "img chips" "acts acts"');
    set(card, "align-items", "start");
    set(card, "gap", "4px 12px");
    set(card, "width", "100%");
    set(card, "max-width", "none");
    set(card, "justify-self", "stretch");
    set(card, "box-sizing", "border-box");
    set(card, "height", "auto");
    set(card, "min-height", "0");
    set(card, "padding", "12px");
    set(card, "border", "1px solid #1b2430");
    set(card, "border-radius", "16px");
    set(card, "background", "#0f141b");
    set(card, "box-shadow", "none");
    set(card, "overflow", "hidden");

    var info = card.querySelector(".product-info");
    set(info, "display", "contents");

    var visual = card.querySelector(".product-visual");
    set(visual, "grid-area", "img");
    set(visual, "position", "relative");
    set(visual, "width", PHOTO + "px");
    set(visual, "height", PHOTO + "px");
    set(visual, "min-height", "0");
    set(visual, "padding", "0");
    set(visual, "border", "0");
    set(visual, "border-radius", "14px");
    set(visual, "background", "#f2f4f6");
    set(visual, "overflow", "hidden");
    set(visual, "align-self", "start");
    set(visual, "display", "flex");
    set(visual, "align-items", "center");
    set(visual, "justify-content", "center");
    each(card.querySelectorAll(".product-visual img"), function (img) {
      set(img, "width", "100%");
      set(img, "height", "100%");
      set(img, "max-width", "none");
      set(img, "max-height", "none");
      set(img, "object-fit", "contain");
      set(img, "object-position", "center");
      set(img, "display", "block");
      set(img, "margin", "0");
      set(img, "border-radius", "0");
    });
    each(card.querySelectorAll(".product-visual .dy-badge, .dy-badge"), function (badge) {
      set(badge, "position", "absolute");
      set(badge, "top", "0");
      set(badge, "inset-inline-end", "0");
      set(badge, "inset-inline-start", "auto");
      set(badge, "margin", "0");
      set(badge, "padding", "4px 8px");
      set(badge, "border-radius", "0 0 0 10px");
      set(badge, "background", badge.classList.contains("is-unavailable") ? "#5b6570" : "#c8101e");
      set(badge, "color", "#fff");
      set(badge, "font-size", "10.5px");
      set(badge, "font-weight", "900");
      set(badge, "line-height", "1.2");
      set(badge, "z-index", "2");
    });

    /* السعر أول حاجة في عمود النص: الرقم الكبير فوق، والقديم والخصم تحته. */
    var price = card.querySelector(".product-price");
    if (price) {
      set(price, "grid-area", "price");
      set(price, "align-self", "start");
      set(price, "align-content", "start");
      set(price, "display", "flex");
      set(price, "flex-wrap", "wrap");
      set(price, "align-items", "center");
      set(price, "gap", "6px");
      set(price, "margin", "0");
      set(price, "padding", "0");
      set(price, "min-width", "0");
      set(price, "text-align", "start");
      set(price, "white-space", "normal");
      set(price, "background", "none");
      set(price, "border", "0");
      each(price.querySelectorAll("strong"), function (strong) {
        set(strong, "font-size", "19px");
        set(strong, "font-weight", "900");
        set(strong, "color", "#f4f7fa");
        /* المتجر بيلوّن السعر بـ -webkit-text-fill-color، فـ color لوحده مش كفاية. */
        set(strong, "-webkit-text-fill-color", "#f4f7fa");
        set(strong, "line-height", "1.35");
        set(strong, "letter-spacing", "0");
        set(strong, "display", "block");
        set(strong, "padding", "0");
        set(strong, "margin", "0");
      });
      each(price.querySelectorAll("del"), function (del) {
        set(del, "font-size", "11.5px");
        set(del, "font-weight", "700");
        set(del, "color", "#8b97a5");
        set(del, "-webkit-text-fill-color", "#8b97a5");
      });
      each(price.querySelectorAll(".product-discount, em"), function (badge) {
        set(badge, "background", "#c8101e");
        set(badge, "color", "#fff");
        set(badge, "-webkit-text-fill-color", "#fff");
        set(badge, "font-size", "10.5px");
        set(badge, "font-weight", "900");
        set(badge, "padding", "2px 7px");
        set(badge, "border-radius", "999px");
        set(badge, "line-height", "1.5");
      });
      each(price.querySelectorAll(".dawly-owner-edit"), function (edit) {
        set(edit, "flex", "0 0 100%");
        set(edit, "margin", "4px 0 0");
        set(edit, "padding", "4px 8px");
        set(edit, "font-size", "10.5px");
        set(edit, "border-radius", "8px");
        set(edit, "background", "#141b24");
        set(edit, "border", "1px solid #d71920");
        set(edit, "color", "#ff6b73");
      });
      each(price.querySelectorAll("small"), function (small) {
        set(small, "font-size", "10.5px");
        set(small, "color", "#8b97a5");
        set(small, "-webkit-text-fill-color", "#8b97a5");
      });
    }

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
      set(a, "font-size", "12.5px");
      set(a, "font-weight", "800");
      set(a, "line-height", "1.5");
      set(a, "color", "inherit");
      set(a, "text-decoration", "none");
    });

    set(card.querySelector(".dy-card-specs"), "display", "none");

    var chip = card.querySelector(".stock-qty");
    if (chip) {
      set(chip, "grid-area", "chips");
      set(chip, "justify-self", "start");
      set(chip, "margin", "2px 0 0");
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

    var actions = card.querySelector(".card-cart-actions");
    if (actions) {
      set(actions, "grid-area", "acts");
      set(actions, "display", "grid");
      set(actions, "grid-template-columns", "minmax(0,1fr) auto");
      set(actions, "gap", "8px");
      set(actions, "margin", "10px 0 0");
      set(actions, "width", "100%");
      each(actions.querySelectorAll("button, a"), function (button) {
        set(button, "min-height", "42px");
        set(button, "padding", "0 14px");
        set(button, "border-radius", "11px");
        set(button, "font-size", "13.5px");
        set(button, "font-weight", "900");
        set(button, "display", "inline-flex");
        set(button, "align-items", "center");
        set(button, "justify-content", "center");
        set(button, "gap", "7px");
        set(button, "white-space", "nowrap");
      });
      each(actions.querySelectorAll(".dy-card-buy, .button-primary"), function (buy) {
        each(buy.querySelectorAll("span"), function (label) {
          set(label, "display", "inline");
          set(label, "font-size", "13.5px");
          set(label, "font-weight", "900");
        });
        set(buy, "background", "#d81f36");
        set(buy, "color", "#fff");
        set(buy, "border", "0");
        set(buy, "width", "100%");
      });
      each(actions.querySelectorAll(".dy-card-wa, [data-wa], a[href*=\"wa.me\"]"), function (wa) {
        set(wa, "background", "#1faa53");
        set(wa, "color", "#fff");
        set(wa, "border", "0");
        set(wa, "padding", "0 12px");
      });
    }

    /* زر «تعديل السعر» بتاع المالك بيتولد بعد كارتنا، ولو قعد جوّه السعر بيزنق الرقم،
       فبننقله سطر لوحده تحت زرار الشراء. العميل مش بيشوفه أصلاً. */
    var ownerEdit = card.querySelector(".dawly-owner-edit");
    if (ownerEdit) {
      set(ownerEdit, "flex", "1 0 100%");
      set(ownerEdit, "order", "9");
      set(ownerEdit, "margin", "6px 0 0");
      set(ownerEdit, "padding", "5px 10px");
      set(ownerEdit, "width", "auto");
      set(ownerEdit, "max-width", "100%");
      set(ownerEdit, "min-height", "0");
      set(ownerEdit, "font-size", "10.5px");
      set(ownerEdit, "font-weight", "800");
      set(ownerEdit, "line-height", "1.4");
      set(ownerEdit, "border-radius", "8px");
      set(ownerEdit, "background", "#141b24");
      set(ownerEdit, "border", "1px solid #d71920");
      set(ownerEdit, "color", "#ff6b73");
    }

    /* أدوات البطاقة (معاينة/مشاركة) تفضل موجودة، بس صغيرة في الركن فوق الصورة. */
    var tools = card.querySelector(".product-card-tools");
    if (tools) {
      set(tools, "position", "absolute");
      set(tools, "top", "8px");
      set(tools, "inset-inline-start", "8px");
      set(tools, "display", "flex");
      set(tools, "gap", "4px");
      set(tools, "margin", "0");
      set(tools, "z-index", "3");
      each(tools.querySelectorAll("button"), function (button) {
        set(button, "width", "26px");
        set(button, "height", "26px");
        set(button, "min-height", "0");
        set(button, "padding", "0");
        set(button, "border-radius", "50%");
        set(button, "background", "rgba(15,20,27,.72)");
        set(button, "border", "1px solid #26303c");
        set(button, "color", "#c9d3de");
        set(button, "font-size", "12px");
      });
    }

    set(card.querySelector(".product-offer-countdown"), "display", "none");
  }

  function paintGrid() {
    var grid = document.getElementById("productGrid");
    if (!grid) return;
    if (!active()) {
      /* الشاشة الكبيرة زي ما هي: بنشيل اللي كتبناه بس. */
      each(grid.querySelectorAll(".product-card"), function (card) {
        card.removeAttribute("style");
        each(card.querySelectorAll("*"), function (node) { node.removeAttribute("style"); });
      });
      grid.removeAttribute("style");
      return;
    }
    set(grid, "grid-template-columns", "minmax(0,1fr)");
    set(grid, "gap", "12px");
    each(grid.querySelectorAll(".product-card"), paintCard);
  }

  var pending = null;
  function schedule() {
    if (pending) clearTimeout(pending);
    pending = setTimeout(function () { pending = null; paintGrid(); }, 120);
  }

  function start() {
    paintGrid();
    var grid = document.getElementById("productGrid");
    if (grid) new MutationObserver(schedule).observe(grid, { childList: true, subtree: true });
    window.addEventListener("resize", schedule);
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start);
  else start();
})();
