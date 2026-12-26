/* prices: one shared rule, see price-format.js - whole pounds, no fractions */
var DP = window.DawlyPrice || { money: function (n, l) { return new Intl.NumberFormat(l || "en-US", { maximumFractionDigits: 0 }).format(Math.round(Number(n) || 0)); }, after: function (b, p) { var q = Math.max(0, Math.min(90, Number(p) || 0)); return q ? Math.round(Number(b) * (1 - q / 100)) : Number(b); } };
(() => {

  /* كل خطوة في شاشة لوحدها + خانات بيانات واسعة على الموبايل */
  (function(){var st=document.createElement("style");st.id="dw-cart-pages-css";st.textContent=
  "@media(max-width:760px){#cartDrawer.cart-drawer{width:100vw!important;max-width:100vw!important;left:0!important;right:0!important}}"+
  "#cartDrawer .checkout-fields{padding:18px!important;gap:12px!important}"+
  "#cartDrawer .checkout-fields label{font-size:15px!important;margin-top:8px!important}"+
  "#cartDrawer .checkout-fields input,#cartDrawer .checkout-fields select,#cartDrawer .checkout-fields textarea{width:100%!important;box-sizing:border-box!important;min-height:58px!important;padding:16px!important;font-size:17px!important;border-radius:14px!important}"+
  "#cartDrawer .checkout-fields textarea{min-height:120px!important;line-height:1.7!important}"+
  "#cartDrawer .order-progress{display:flex;gap:6px;flex-wrap:wrap}"+
  "#checkoutPaymentStep{padding:4px 2px 18px}"+
  "#paymentProofStep{margin-top:0!important;padding:20px!important}"+
  "#paymentProofStep a{min-height:54px;display:inline-flex;align-items:center;font-size:16px!important}"+
  ".dw-step-title{font-size:22px;font-weight:1000;margin:6px 0 14px}"+
  ".dw-back{display:block;width:100%;margin-top:12px;padding:14px;border-radius:12px;font-family:inherit;font-size:16px;font-weight:900;cursor:pointer}";
  document.head.appendChild(st);})();
  let products = Array.isArray(window.DAWLY_PRODUCTS) ? window.DAWLY_PRODUCTS : [];
  /* الكتالوج لسه مجاش؟ العميل يشوف «بيتم تحميل المنتجات» بدل «لا توجد منتجات مطابقة»
     اللي كانت بتظهر وتختفي في أول ثانية. */
  let catalogReady = products.length > 0;
  const isHomePage = document.querySelector('main[data-page="home"]') !== null;
  const grid = document.getElementById("productGrid");
  const offersSection = document.getElementById("homeOffers");
  const offersGrid = document.getElementById("homeOffersGrid");
  const filterBar = document.getElementById("filterBar");
  const brandFilterList = document.getElementById("brandFilterList");
  const brandFilterSearch = document.getElementById("brandFilterSearch");
  const brandFilterSummary = document.getElementById("brandFilterSummary");
  const cartCount = document.getElementById("cartCount");
  const cartItems = document.getElementById("cartItems");
  const cartDrawer = document.getElementById("cartDrawer");
  /* A position:fixed sheet only stays fixed while no ancestor carries a transform, filter,
     will-change or contain — those turn fixed into absolute and the sheet scrolls away with the
     page, taking its close button off-screen. The drawer and its dim layer are moved to the top
     of the document once, so nothing above them can do that. */
  (function detachCartFromLayout() {
    try {
      const overlay = document.getElementById("cartOverlay");
      if (cartDrawer && cartDrawer.parentElement !== document.body) document.body.appendChild(cartDrawer);
      if (overlay && overlay.parentElement !== document.body) document.body.appendChild(overlay);
    } catch (_) {}
  })();
  const cartOverlay = document.getElementById("cartOverlay");
  const checkout = document.getElementById("checkout");
  const mobileMenu = document.getElementById("mobileMenuDrawer");
  const mobileMenuOverlay = document.getElementById("mobileMenuOverlay");
  const mobileMenuCategories = document.getElementById("mobileMenuCategories");
  const openMobileMenuButton = document.getElementById("openMobileMenu");
  const closeMobileMenuButton = document.getElementById("closeMobileMenu");
  const floatingContactToggle = document.getElementById("floatingContactToggle");
  const floatingContactPanel = document.getElementById("floatingContactPanel");
  function setFloatingContact(open) {
    if (!floatingContactToggle || !floatingContactPanel) return;
    floatingContactPanel.hidden = !open;
    floatingContactToggle.setAttribute("aria-expanded", open ? "true" : "false");
    floatingContactToggle.setAttribute("aria-label", open ? "إغلاق أرقام التواصل" : "عرض أرقام الاتصال والواتساب");
    floatingContactToggle.classList.toggle("is-open", open);
  }

  // Hide the floating contact button in either scroll direction; reveal only after scrolling stops.
  const floatingContactWidget = document.getElementById("floatingContactWidget");
  if (floatingContactWidget) {
    let contactScrollIdleTimer = null;
    function revealFloatingContact() {
      floatingContactWidget.classList.remove("is-scroll-hidden");
    }
    function hideFloatingContact() {
      if (floatingContactPanel && !floatingContactPanel.hidden) return;
      floatingContactWidget.classList.add("is-scroll-hidden");
    }
    window.addEventListener("scroll", function () {
      hideFloatingContact();
      if (contactScrollIdleTimer) window.clearTimeout(contactScrollIdleTimer);
      contactScrollIdleTimer = window.setTimeout(revealFloatingContact, 850);
    }, { passive: true });
  }
  function setMobileMenu(open) {
    if (!mobileMenu || !mobileMenuOverlay) return;
    mobileMenu.classList.toggle("open", open);
    mobileMenuOverlay.classList.toggle("open", open);
    mobileMenu.setAttribute("aria-hidden", open ? "false" : "true");
    if (openMobileMenuButton) openMobileMenuButton.setAttribute("aria-expanded", open ? "true" : "false");
    document.body.style.overflow = open ? "hidden" : "";
    document.body.classList.toggle("mobile-category-menu-open", open);
    if (open && closeMobileMenuButton) closeMobileMenuButton.focus();
    if (!open && openMobileMenuButton) openMobileMenuButton.focus();
  }
  let activeCategory = "الكل";
  const categoryParam = new URLSearchParams(window.location.search).get("category");
  if (categoryParam) activeCategory = categoryParam;
  // Brand landing pages (/brands/wurth and friends) scope the catalog with a
  // data-brand-scope attribute instead of a query string.
  let activeBrand = (new URLSearchParams(window.location.search).get("brand") || (document.body && document.body.getAttribute("data-brand-scope")) || "").trim();

  /* The address always describes the catalog on screen: brand, section and search.
     Everything here is read back from the address on load, so the back button lands
     on the same filtered list instead of a fresh one. */
  function syncCatalogURL(options) {
    try {
      const url = new URL(window.location.href);
      if (activeBrand) url.searchParams.set("brand", activeBrand); else url.searchParams.delete("brand");
      if (activeCategory && activeCategory !== "الكل") url.searchParams.set("category", activeCategory); else url.searchParams.delete("category");
      const box = document.getElementById("searchInput");
      const term = box ? String(box.value || "").trim() : "";
      if (term) url.searchParams.set("q", term); else url.searchParams.delete("q");
      const sortBox = document.getElementById("productSort");
      const sortMode = sortBox ? String(sortBox.value || "") : "";
      if (sortMode && sortMode !== "newest") url.searchParams.set("sort", sortMode); else url.searchParams.delete("sort");
      if (!isHomePage && visibleProductCount > pageSize) url.searchParams.set("shown", String(visibleProductCount));
      else url.searchParams.delete("shown");
      const write = options && options.push ? "pushState" : "replaceState";
      window.history[write](window.history.state, "", url.pathname + url.search + url.hash);
    } catch (error) { /* the address is a convenience, never a requirement */ }
  }
  let query = "";
  let scannedBarcode = "";
  const pageSize = 12;
  /* How much of the catalogue is on screen rides in the address (`shown=24`), so a reload,
     a shared link or the back button brings back the same list instead of the first page. */
  const shownFromURL = Number(new URLSearchParams(window.location.search).get("shown"));
  let visibleProductCount = isHomePage ? 6 : (Number.isFinite(shownFromURL) && shownFromURL > pageSize ? Math.min(shownFromURL, 5000) : pageSize);
  // سلة جديدة مستقلة؛ لا تستورد أي بيانات قديمة أو تنتقل عبر روابط المنتجات.
  let cart = [];
  let cartStorageKey = "dawly_cart_v3_default";
  function normalizeCart(value) {
    if (!Array.isArray(value)) return [];
    const clean = [];
    value.forEach(function(line) {
      if (!line || line.id == null) return;
      const qty = Number(line.qty);
      if (!Number.isInteger(qty) || qty < 1) return;
      const id = String(line.id);
      const existing = clean.find(function(entry) { return String(entry.id) === id; });
      const snapshot = {
        unitBasePrice: Number.isFinite(Number(line.unitBasePrice)) && Number(line.unitBasePrice) > 0 ? Number(line.unitBasePrice) : null,
        unitPrice: Number.isFinite(Number(line.unitPrice)) && Number(line.unitPrice) > 0 ? Number(line.unitPrice) : null,
        discountPercent: Math.max(0, Math.min(90, Number(line.discountPercent) || 0)),
        priceCapturedAt: Number(line.priceCapturedAt) || 0
      };
      if (existing) existing.qty = Math.min(99, existing.qty + qty);
      else clean.push(Object.assign({id:line.id, qty:Math.min(99,qty)}, snapshot));
    });
    return clean;
  }
  try {
    let deviceId = localStorage.getItem("dawly_cart_device_v1");
    if (!deviceId) {
      deviceId = (window.crypto && typeof window.crypto.randomUUID === "function")
        ? window.crypto.randomUUID()
        : "d" + Date.now().toString(36) + Math.random().toString(36).slice(2);
      localStorage.setItem("dawly_cart_device_v1", deviceId);
    }
    cartStorageKey = "dawly_cart_v3_" + deviceId;
    const currentCart = localStorage.getItem(cartStorageKey);
    if (currentCart !== null) {
      cart = normalizeCart(JSON.parse(currentCart));
    }
  } catch (error) { cart = []; }
  function persistCart() {
    try {
      localStorage.setItem(cartStorageKey, JSON.stringify(cart));
      localStorage.setItem("dawly_cart_last_updated_v1", String(Date.now()));
    } catch (error) {}
  }
  let cloudImageObserver = null;

  function getProductImageId(item) {
    if (!item || typeof item !== "object") return "";
    if (item.imageId) return String(item.imageId);
    if (Array.isArray(item.imageIds)) {
      const first = item.imageIds.find(function (value) { return value != null && String(value).trim(); });
      return first ? String(first) : "";
    }
    return "";
  }
  // Card images get a real src at render time so the browser starts downloading
  // them with the card instead of waiting for the async image loader module.
  function cloudImageSrc(id) {
    /* الكارت بياخد المصغّر (320 بكسل، حوالي 9 كيلو بدل 32) عشان الشبكة البطيئة تفتح
       بسرعة، وصفحة المنتج لوحدها هي اللي بتحمّل الأصل. لو المصغّر مش موجود، هاندلر
       الخطأ تحت بيرجع للأصل ثم للبروكسي. */
    const key = String(id || "");
    if (!key) return "";
    /* كل صورة في الكتالوج ليها ملف ثابت، حتى اللي اسمها بينتهي بلاحقة زي
       img_1797307877027_0_xt9tz9. الشرط القديم كان بيقبل شكل واحد بس من الأسماء،
       فـ11 منتج كانوا بيروحوا على /fb-product-image اللي بيرجع 404، والكارت يفضل
       مكان الصورة مفتاح إنجليزي. */
    return "/assets/products/thumbs/" + encodeURIComponent(key) + ".webp";
  }

  /* A product image added after the last export has no static file yet: the first miss
     swaps that image to the proxy once, and never loops. */
  document.addEventListener("error", function (event) {
    const image = event.target;
    if (!image || image.tagName !== "IMG") return;
    const source = String(image.currentSrc || image.src || "");
    const match = source.match(/\/assets\/products\/(?:thumbs\/)?([^/?#]+)\.webp/);
    if (!match || image.dataset.imageProxyTried === "1") return;
    const key = decodeURIComponent(match[1]);
    if (source.indexOf("/thumbs/") >= 0) {
      /* مفيش مصغّر لهذا المنتج: نجيب الأصل قبل ما نروح للبروكسي. */
      image.src = "/assets/products/" + encodeURIComponent(key) + ".webp";
      return;
    }
    image.dataset.imageProxyTried = "1";
    image.src = "/fb-product-image?id=" + encodeURIComponent(key);
  }, true);

  function imageKeyFor(image) {
    if (!image) return "";
    if (image.dataset.cloudImage) return String(image.dataset.cloudImage);
    const match = String(image.currentSrc || image.src || "").match(/\/assets\/products\/(?:thumbs\/)?([^/?#]+)\.webp/);
    return match ? decodeURIComponent(match[1]) : "";
  }
  /* المفتاح الإنجليزي مش حكم نهائي: على شبكة بطيئة الصورة ممكن توصل بعد دقيقة، وكمان
     ممكن يكون الفون خزّن رد فاشل للرابط، فالوضع الحالي كان بيسيب الكارت من غير صورة
     لحد ما العميل يعمل تحديث. دلوقتي الصورة تفضل في الصفحة (مخفية) ورا المفتاح،
     وبنعيد المحاولة بباراميتر جديد كل 6 ثواني، وأول ما توصل المفتاح يتشال. */
  function showProductImageFallback(image) {
    if (!image || !image.parentNode || image.dataset.cloudPlaceholder === "1") return;
    const key = imageKeyFor(image);
    if (!key) {
      const bare = document.createElement("span");
      bare.className = "product-placeholder";
      bare.setAttribute("aria-hidden", "true");
      bare.textContent = "🔧";
      image.parentNode.replaceChild(bare, image);
      return;
    }
    image.dataset.cloudPlaceholder = "1";
    image.style.display = "none";
    const placeholder = document.createElement("span");
    placeholder.className = "product-placeholder";
    placeholder.setAttribute("aria-hidden", "true");
    placeholder.textContent = "🔧";
    image.parentNode.insertBefore(placeholder, image);
    let tries = 0;
    const timer = window.setInterval(function () {
      if (!image.isConnected || image.dataset.cloudPlaceholder !== "1" || tries >= 20) {
        window.clearInterval(timer);
        return;
      }
      tries += 1;
      image.onload = function () {
        image.onload = null;
        image.style.display = "";
        image.dataset.cloudPlaceholder = "0";
        if (placeholder.parentNode) placeholder.parentNode.removeChild(placeholder);
        window.clearInterval(timer);
      };
      image.src = "/assets/products/thumbs/" + encodeURIComponent(key) + ".webp?retry=" + tries;
    }, 6000);
  }

  // A blank card is usually a slow or failed image-route response, not a missing product:
  // retry the same image a few times before falling back to the placeholder.
  function retryCloudImage(image) {
    if (!image || !image.isConnected || !image.dataset.cloudImage) return;
    const attempts = Number(image.dataset.cloudAttempts || 0);
    if (attempts >= 3) { showProductImageFallback(image); return; }
    image.dataset.cloudAttempts = String(attempts + 1);
    image.removeAttribute("src");
    window.setTimeout(function () {
      if (!image.isConnected) return;
      if (typeof window.DAWLY_LOAD_PRODUCT_IMAGE !== "function") { retryCloudImage(image); return; }
      window.DAWLY_LOAD_PRODUCT_IMAGE(image.dataset.cloudImage).then(function (url) {
        if (!url || !image.isConnected) return;
        image.src = url + (url.indexOf("?") >= 0 ? "&" : "?") + "r=" + (attempts + 1);
      }).catch(function () { retryCloudImage(image); });
    }, 700 * (attempts + 1));
  }

  document.addEventListener("error", function (event) {
    const image = event.target;
    if (!image || image.tagName !== "IMG") return;
    if (image.dataset.cloudImage && typeof window.DAWLY_LOAD_PRODUCT_IMAGE === "function") {
      retryCloudImage(image);
      return;
    }
    if (image.closest(".product-grid, .home-products-shelf, .quick-view-image")) showProductImageFallback(image);
  }, true);

  function observeCloudImages() {
    const images = document.querySelectorAll("#productGrid img[data-cloud-image], #homeOffersGrid img[data-cloud-image], #featuredProductsGrid img[data-cloud-image], #newArrivalsGrid img[data-cloud-image], #quickViewModal img[data-cloud-image]");
    if (!images.length || typeof window.DAWLY_LOAD_PRODUCT_IMAGE !== "function") return;
    function loadImage(image) {
      // The image loader is a module and can finish initializing after the cards
      // are already in the DOM; dawly-product-image-loader-ready and the timed
      // sweeps below retry this observer once it is there.
      if (typeof window.DAWLY_LOAD_PRODUCT_IMAGE !== "function") { retryCloudImage(image); return; }
      // Collapsed or hidden sections report a zero-size box at 0,0, which the
      // observer counts as intersecting. Skip those and pick them up when they
      // get a layout box (the timed sweeps and the scroll handler re-observe).
      if (!image.getClientRects().length) { image.dataset.cloudObserved = "0"; return; }
      window.DAWLY_LOAD_PRODUCT_IMAGE(image.dataset.cloudImage).then(function (url) {
        if (url && image.isConnected) {
          image.dataset.cloudAttempts = "0";
          image.src = url;
          document.querySelectorAll('img[data-cloud-image]').forEach(function(peer){
            if(peer !== image && peer.dataset.cloudImage === image.dataset.cloudImage && peer.isConnected) peer.src = url;
          });
        } else if (image.isConnected) {
          retryCloudImage(image);
        }
      }).catch(function () {
        if (image.isConnected) retryCloudImage(image);
      });
    }
    // Use the shared observer so off-screen shelf images do not download yet.
    if ("IntersectionObserver" in window) {
      if (!cloudImageObserver) {
        cloudImageObserver = new IntersectionObserver(function (entries) {
          entries.forEach(function (entry) {
            if (!entry.isIntersecting) return;
            const image = entry.target;
            cloudImageObserver.unobserve(image);
            loadImage(image);
          });
        }, {rootMargin:"240px"});
      }
      images.forEach(function (image) {
        if (image.dataset.cloudRequested === "1") return;
        if (image.loading === "eager" || image.fetchPriority === "high") {
          image.dataset.cloudRequested = "1";
          loadImage(image);
          return;
        }
        if (image.dataset.cloudObserved === "1") return;
        image.dataset.cloudObserved = "1";
        cloudImageObserver.observe(image);
      });
      return;
    }
    images.forEach(loadImage);
  }
  function escapeHtml(value) {
    return String(value == null ? "" : value).replace(/[&<>"']/g, function (char) {
      return {"&":"&amp;","<":"&lt;",">":"&gt;","\"":"&quot;","'":"&#39;"}[char];
    });
  }
  function cleanProductCopy(value) {
    return String(value == null ? "" : value).replace(/\uFFFD/g, "").replace(/[\u200B-\u200F\u2060\uFEFF]/g, " ").replace(/\r\n?/g, "\n").replace(/[ \t]{2,}/g, " ").trim();
  }
  /* A card name is shown whole, never clipped with "...". When the full name will not
     fit the card, it is shortened at a natural break instead: the brand phrase goes
     (the card already labels the brand), the marketing tail goes, then the text stops
     at a comma or a dash, or failing that at a word boundary. */
  var NAME_LIMIT = 50;
  var NAME_DANGLE = {"في":1,"من":1,"على":1,"مع":1,"إلى":1,"الى":1,"و":1,"أو":1,"او":1,"عن":1,"بفضل":1,"حتى":1,"تحت":1,"فوق":1,"التي":1,"الذي":1,"بشكل":1,"بجودة":1,"بأداء":1,"لأعمال":1,"للحصول":1,"للوصول":1,"وتديك":1,"عليه":1,"أقل":1,"بعد":1,"متعدد":1,"ومياه":1,"بكل":1,"عبر":1,"خلال":1,"يضمن":1,"توفر":1,"يمنح":1,"ثم":1};
  function tidyName(text) {
    var words = String(text == null ? "" : text).replace(/^[\s.\u060C\u2014\u2013|:]+|[\s.\u060C\u2014\u2013|:]+$/g, "").split(" ");
    while (words.length && (NAME_DANGLE[words[words.length - 1]] || !/[\u0600-\u06FFA-Za-z0-9]/.test(words[words.length - 1]))) words.pop();
    return words.join(" ").replace(/^[\s.\u060C\u2014\u2013|:]+|[\s.\u060C\u2014\u2013|:]+$/g, "");
  }
  function shortenName(text) {
    var full = String(text == null ? "" : text);
    /* Some names open with a marketing line and only name the product at the end;
       the product name is what belongs on the card, so the line goes first. */
    full = full.replace(/^.*?(?:\u064A\u0628\u0642\u0649 \u0644\u0627\u0632\u0645 \u062A\u062C\u0631[\u0651]?\u0628|\u064A\u0628\u0642\u0649 \u0644\u0627\u0632\u0645 \u062A\u062C\u0631\u0628)\s+/u, "");
    if (full.length <= NAME_LIMIT) return tidyName(full);
    var seps = [], i;
    for (i = 0; i < full.length; i++) if ("\u060C\u2014\u2013|".indexOf(full.charAt(i)) >= 0) seps.push(i);
    for (i = seps.length - 1; i >= 0; i--) {
      if (seps[i] > NAME_LIMIT) continue;
      var head = tidyName(full.slice(0, seps[i]));
      if (head.length >= 28) return head;
      break;
    }
    var words = full.split(" "), kept = "";
    for (i = 0; i < words.length; i++) {
      var next = kept ? kept + " " + words[i] : words[i];
      if (next.length > NAME_LIMIT) break;
      kept = next;
    }
    return tidyName(kept) || tidyName(full.slice(0, NAME_LIMIT));
  }
  function cleanProductName(value) {
    let text = cleanProductCopy(value)
      .replace(/^[\s\u2022\u00b7\u25aa\u25cf\u2023\u2043\-\u2013\u2014*\u061f\u060c]+/u, "")
      .replace(/\s*\.\s*/g, " ")
      .replace(/^[\s\u2022\u00b7\u25aa\u25cf\-\u2013\u2014*]+/u, "")
      .replace(/[\s\u2022\u00b7\u25aa\u25cf\-\.]+$/u, "")
      .replace(/\s*\u2026\s*/g, "\u060C ")
      .replace(/\s{2,}/g, " ").trim().replace(/[\uFE0E\uFE0F\u200D]/g, "").replace(/[\u{1F1E6}-\u{1F1FF}]/gu, " ").replace(/\p{Extended_Pictographic}/gu, " ");
    text = text.replace(/\s+(?:لو بتدور(?:ي)?|لو عايز|لو محتاج|لو محتاجة|سرعة في الأداء|دقة في التحكم|جودة للمحترفين|شغل أنضف|اطلب الآن).*/iu, "").replace(/\s+/g, " ").trim();
    /* The brand is a label of its own on every card, so repeating it inside the name
       only eats the room the name needs. */
    text = text
      .replace(/\s+من\s+(?:شرك[هة]\s+)?\S+(?:\s+\S+)?\s+ال[\u0623\u0627]لماني[\u0647\u0629]/giu, " ")
      .replace(/\s+من\s+\S+\s+ال[\u0623\u0627]لماني[\u0647\u0629]/giu, " ")
      .replace(/\s+من\s+شرك[هة]\s+\S+\s*$/giu, "")
      .replace(/\s+من\s+[A-Za-z\u00C0-\u024F][\w.&\-\u00C0-\u024F]*\s*$/giu, "")
      .replace(/\s{2,}/g, " ").trim();
    return shortenName(text) || "منتج من الدولي";
  }
  function cleanOrderProductName(value) {
    let text = cleanProductCopy(value)
      .replace(/[\uFE0E\uFE0F\u200D]/g, "")
      .replace(/[\u{1F1E6}-\u{1F1FF}]/gu, " ")
      .replace(/\p{Extended_Pictographic}/gu, " ")
      .replace(/^\s*(?:حافظ على سلامة عينيك|حافظ على عينيك|احمِ عينيك)\s+مع\s+/iu, "")
      .replace(/\s+(?:لو شغلك|لو بتدور(?:ي)?|لو عايز|لو محتاج|لو محتاجة|سرعة في الأداء|دقة في التحكم|جودة للمحترفين|شغل أنضف|اطلب الآن)[\s\S]*$/iu, "")
      .replace(/\s+/g, " ")
      .trim();
    if (text.length > 80) {
      let shortText = text.slice(0, 77);
      const lastSpace = shortText.lastIndexOf(" ");
      if (lastSpace > 45) shortText = shortText.slice(0, lastSpace);
      text = shortText + "…";
    }
    return text || cleanProductName(value);
  }
  function parsePrice(value) {
    if (typeof value === "number") return Number.isFinite(value) && value > 0 ? value : null;
    let text = String(value == null ? "" : value).trim();
    if (!text || /استفسار|حسب الطلب/i.test(text)) return null;
    text = text
      .replace(/[٠-٩]/g, function (digit) { return String("٠١٢٣٤٥٦٧٨٩".indexOf(digit)); })
      .replace(/[۰-۹]/g, function (digit) { return String("۰۱۲۳۴۵۶۷۸۹".indexOf(digit)); });
    text = text.replace(/(?:جنيه(?:\s*مصري)?|ج\.?م\.?|ج\.?|EGP|LE)/gi, "").replace(/[\s,،٬]/g, "");
    if (!/^\d+(?:\.\d+)?$/.test(text)) return null;
    const amount = Number(text);
    return Number.isFinite(amount) && amount > 0 ? amount : null;
  }
  function money(amount) {
    return DP.money(amount, "ar-EG") + " \u062c.\u0645";
  }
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
  document.addEventListener("error", function (event) {
    const node = event.target;
    if (node && node.tagName === "IMG") { node.style.visibility = "hidden"; node.classList.add("dy-img-broken"); }
  }, true);

  function formatPrice(value) {
    const amount = parsePrice(value);
    return amount === null ? cleanProductCopy(value || "السعر عند الاستفسار") : money(amount);
  }
  function productPricing(item) {
    const base=parsePrice(item && item.price) ?? (String(item && item.id)==="167" ? 1800 : null);
    const now=Date.now();
    const bulkStart=item&&item.bulkDiscountStartsAt?Date.parse(item.bulkDiscountStartsAt):NaN;
    const bulkEnd=item&&item.bulkDiscountEndsAt?Date.parse(item.bulkDiscountEndsAt):NaN;
    const hasBulkSchedule=!!(item&&item.bulkDiscountStartsAt&&item.bulkDiscountEndsAt);
    const bulkNotStarted=hasBulkSchedule&&(!Number.isFinite(bulkStart)||now<bulkStart);
    const bulkExpired=hasBulkSchedule&&(!Number.isFinite(bulkEnd)||now>=bulkEnd);
    const timerEnabled=item && item.offerTimerEnabled===true;
    const offerEnd=timerEnabled?Date.parse(item.offerEndsAt||""):NaN;
    const offerExpired=timerEnabled && (!Number.isFinite(offerEnd) || offerEnd<=now);
    const percent=(bulkNotStarted||bulkExpired||offerExpired)?0:Math.max(0,Math.min(90,Number(item && item.discountPercent)||0));
    const activeBulk=hasBulkSchedule&&!bulkNotStarted&&!bulkExpired;
    const endsAt=activeBulk?bulkEnd:(Number.isFinite(offerEnd)&&!offerExpired?offerEnd:NaN);
    return {base:base,current:base===null?null:(percent?DP.after(base, percent):base),percent:percent,endsAt:Number.isFinite(endsAt)?endsAt:0};
  }
  function productCurrentPrice(item){return productPricing(item).current;}

  /* ---- product card v4 helpers (image badge, spec line, WhatsApp button) ---- */
  const DY_CARD_WA = "201024787222";
  const DY_WA_ICON = '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path fill="currentColor" d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413Z"/></svg>';
  function dyCardSpecs(item) {
    const raw = String((item && (item.desc || item.specs)) || "");
    const out = [];
    raw.split(/[\n\u2022]+/).forEach(function (line) {
      if (out.length >= 2) return;
      const text = cleanSpecMarks(String(line)
        .replace(/[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{FE0F}\u{2B00}-\u{2BFF}]/gu, " ")
        .replace(/\s+/g, " ").trim());
      const cut = text.indexOf(":");
      if (cut < 2 || cut > 24) return;
      const key = cleanSpecMarks(text.slice(0, cut));
      const value = cleanSpecMarks(text.slice(cut + 1));
      if (!key || !value || value.length > 34) return;
      out.push(key + ": " + value);
    });
    if (out.length) return out.join(" \u00b7 ");
    const fallback = String((item && (item.specs || item.cat)) || "").replace(/\s+/g, " ").trim();
    return fallback.length > 46 ? fallback.slice(0, 45) + "\u2026" : fallback;
  }
  function dyCardWa(item, name, priceText) {
    /* The price the form carries is the one the card shows, read from the product itself so the
       card and the sheet can never disagree. */
    const cardPricing = productPricing(item);
    /* الرسالة الموحّدة: الاسم والكود والسعر المكتوب (أو سؤال عن السعر) والرابط. */
    const message = window.DAWLY_WA
      ? window.DAWLY_WA.productText(name, item.id, item.sku || item.code || item.model || item.partNumber || "", cardPricing.current)
      : "\u0623\u0646\u0627 \u0639\u0627\u064a\u0632 \u0623\u0637\u0644\u0628: " + name +
        (priceText ? " \u2014 " + priceText : "") + "\n" +
        location.origin + "/product?id=" + encodeURIComponent(String(item.id));
    const cardPrice = cardPricing.current === null ? "" : money(cardPricing.current);
    const cardAmount = Number(String(cardPrice).replace(/[^0-9.]/g, ""));
    return '<a class="dy-card-wa" href="https://wa.me/' + DY_CARD_WA + '?text=' + encodeURIComponent(message) +
      '" target="_blank" rel="noopener" data-ord="1" data-ord-id="' + escapeHtml(item.id) + '"' +
      ' data-ord-name="' + escapeHtml(name) + '" data-ord-price="' + escapeHtml(cardPrice) + '"' +
      ' data-ord-amount="' + (Number.isFinite(cardAmount) && cardAmount > 0 ? cardAmount : "") + '"' +
      ' data-ord-code="' + escapeHtml(item.sku || item.code || item.model || "") + '"' +
      ' data-ord-brand="' + escapeHtml(String(item.brand || "")) + '"' +
      ' aria-label="\u0627\u0637\u0644\u0628 \u0639\u0644\u0649 \u0648\u0627\u062a\u0633\u0627\u0628">' + DY_WA_ICON + '</a>';
  }

  function isItemInCart(item) {
    if (!item) return false;
    return cart.some(function (line) {
      return String(line.id) === String(item.id) || (item._docId !== undefined && item._docId !== null && String(line.id) === String(item._docId));
    });
  }
  function cartLinePricing(item, line) {
    const live = productPricing(item);
    /* السعر اللي اتاخد وقت الإضافة مش بيعيش أطول من سعر المتجر: منتج بقى «السعر عند الاستفسار»
       ما بيفضلش في السلة برقم قديم، ولا في رسالة الطلب. */
    if (live.current === null) return live;
    if (line && Number.isFinite(Number(line.unitPrice)) && Number(line.unitPrice) > 0) {
      return {base:Number.isFinite(Number(line.unitBasePrice)) && Number(line.unitBasePrice) > 0 ? Number(line.unitBasePrice) : live.base,current:Number(line.unitPrice),percent:Math.max(0,Math.min(90,Number(line.discountPercent)||0)),endsAt:0,locked:true};
    }
    return live;
  }
  /* كود الخصم: بيتحفظ مع السلة، وبيتخصم من إجمالي المنتجات المسعّرة بس. كود غلط أو منتهي
     أو مش مستوفي الحد الأدنى بيقول كده وما بيضيفش حاجة. */
  let appliedCode = null;
  try {
    const savedCode = JSON.parse(localStorage.getItem("dawly_discount_code_v1") || "null");
    if (savedCode && savedCode.code) appliedCode = savedCode;
  } catch (_) {}
  function rememberCode(entry) {
    appliedCode = entry || null;
    try {
      if (entry) localStorage.setItem("dawly_discount_code_v1", JSON.stringify(entry));
      else localStorage.removeItem("dawly_discount_code_v1");
    } catch (_) {}
  }
  function codeDiscountFor(subtotal) {
    if (!appliedCode) return 0;
    const amount = Number(subtotal) || 0;
    const discount = appliedCode.kind === "percent"
      ? Math.round(amount * (Number(appliedCode.value) || 0) / 100)
      : Math.round(Number(appliedCode.value) || 0);
    return Math.max(0, Math.min(amount, discount));
  }
  /* الخصومات التلقائية: بتوصل من المتجر نفسه (/api/auto-discounts). طول ما هو مش حاطط نسبة
     ومشغّل القاعدة، اللي بيوصل هنا فاضي، فالسلة ما بتتغيرش خالص. */
  let autoRules = { qty: [], total: null, ready: false };
  let autoRulesAsked = false;
  function autoDiscountFor(units, subtotal) {
    const amount = Math.max(0, Number(subtotal) || 0);
    const pieces = Math.max(0, Number(units) || 0);
    const none = { amount: 0, percent: 0, rule: "" };
    if (!amount || !autoRules.ready) return none;
    let best = none;
    (autoRules.qty || []).forEach(function (tier) {
      const items = Math.max(0, Number(tier && tier.items) || 0);
      const percent = Math.min(90, Math.max(0, Number(tier && tier.percent) || 0));
      if (!(items > 0) || !(percent > 0) || pieces < items) return;
      const value = Math.round(amount * percent / 100);
      if (value > best.amount) best = { amount: value, percent: percent, rule: "qty:" + items };
    });
    const totalRule = autoRules.total;
    const totalPercent = Math.min(90, Math.max(0, Number(totalRule && totalRule.percent) || 0));
    if (totalRule && totalPercent > 0 && amount >= (Number(totalRule.minAmount) || 0)) {
      const value = Math.round(amount * totalPercent / 100);
      if (value > best.amount) best = { amount: value, percent: totalPercent, rule: "total" };
    }
    /* Guard: a mistake in the panel can never take a cart to zero or below. */
    best.amount = Math.max(0, Math.min(best.amount, Math.max(0, amount - 1)));
    return best;
  }
  function loadAutoRules() {
    if (autoRulesAsked) return;
    autoRulesAsked = true;
    fetch("/api/auto-discounts", { headers: { accept: "application/json" }, cache: "no-store" })
      .then(function (response) { return response.ok ? response.json() : null; })
      .then(function (payload) {
        autoRules = {
          qty: payload && Array.isArray(payload.qty) ? payload.qty : [],
          total: payload && payload.total && typeof payload.total === "object" ? payload.total : null,
          ready: true
        };
        if (autoRules.qty.length || autoRules.total) { try { renderCartAndProductCards(); } catch (_) {} }
      })
      .catch(function () { autoRules = { qty: [], total: null, ready: true }; });
  }
  function cartPricing() {
    let total = 0, originalTotal = 0, savings = 0, pricedCount = 0, units = 0;
    cart.forEach(function (line) {
      const item = products.find(function (entry) { return String(entry.id) === String(line.id) || (entry._docId !== undefined && String(entry._docId) === String(line.id)); });
      if (!item) return;
      units += Number(line.qty) || 0;
      const pricing = cartLinePricing(item, line);
      if (pricing.current === null) return;
      total += pricing.current * line.qty;
      if (pricing.base !== null) { originalTotal += pricing.base * line.qty; savings += Math.max(0, pricing.base - pricing.current) * line.qty; }
      pricedCount += 1;
    });
    const codeDiscount = codeDiscountFor(total);
    const auto = autoDiscountFor(units, total);
    /* الكود والخصم التلقائى مش بيجتمعوا: بيتطبق الأعلى بس، والسلة بتقول أنهى واحد اشتغل. */
    const useAuto = auto.amount > codeDiscount;
    const applied = Math.min(Math.max(codeDiscount, auto.amount), Math.max(0, total - 1));
    const kind = applied > 0 ? (useAuto ? "auto" : "code") : "";
    return {total:total - applied, productsTotal:total, units:units, codeDiscount:codeDiscount,
      autoDiscount:auto.amount, autoPercent:auto.percent, autoRule:auto.rule,
      discountKind:kind, discountAmount:applied,
      code:appliedCode && codeDiscount > 0 ? appliedCode.code : "",
      originalTotal:originalTotal,savings:savings + applied,pricedCount:pricedCount,itemCount:cart.filter(function (line) {
      return products.some(function (item) { return String(item.id) === String(line.id) || (item._docId !== undefined && String(item._docId) === String(line.id)); });
    }).length};
  }
  
  /* A category tile shows a photo only when the shop owns one. The four external
     addresses that used to be here came in with an import: they were other shops' CDNs
     (homebase, walmart, askul, a Dutch tool shop) and three of them no longer load at
     all, so the tiles they filled showed a broken image. With no local photo the tile
     keeps its stage and shows the category's own icon instead - a deliberate empty
     state, not a hole. */
  
  /* One place builds the tile's photo area, so a tile with no photo and a tile with one
     keep exactly the same size and rhythm. */
  
  function normalizeSearchText(value) {
    return String(value == null ? "" : value)
      .toLocaleLowerCase("ar")
      .normalize("NFD")
      .replace(/[\u064B-\u065F\u0670\u0640]/g, "")
      .replace(/[أإآٱ]/g, "ا")
      .replace(/[ىئ]/g, "ي")
      .replace(/ؤ/g, "و")
      .replace(/ء/g, "")
      .replace(/ة/g, "ه")
      .replace(/[٠-٩]/g, function (digit) { return String("٠١٢٣٤٥٦٧٨٩".indexOf(digit)); })
      .replace(/[۰-۹]/g, function (digit) { return String("۰۱۲۳۴۵۶۷۸۹".indexOf(digit)); })
      .replace(/[^\p{L}\p{N}]+/gu, " ")
      .trim()
      .replace(/\s+/g, " ");
  }
  function normalizeBrand(name) {
    return normalizeSearchText(name).replace(/\s/g, "");
  }
  function searchWordDistance(a, b, limit) {
    if (Math.abs(a.length - b.length) > limit) return limit + 1;
    let previous = Array.from({length: b.length + 1}, function (_, i) { return i; });
    for (let i = 1; i <= a.length; i++) {
      const current = [i];
      let rowMin = i;
      for (let j = 1; j <= b.length; j++) {
        current[j] = Math.min(current[j - 1] + 1, previous[j] + 1,
          previous[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
        rowMin = Math.min(rowMin, current[j]);
      }
      if (rowMin > limit) return limit + 1;
      previous = current;
    }
    return previous[b.length];
  }
  function brandSearchMatches(term, brand) {
    if (!term || !brand) return false;
    const words = normalizeSearchText(brand).split(" ").filter(Boolean);
    if (words.some(function (word) { return word.startsWith(term) || term.startsWith(word); })) return true;
    if (term.length < 3) return false;
    const limit = term.length >= 8 ? 2 : 1;
    return words.some(function (word) {
      return Math.abs(word.length - term.length) <= limit && searchWordDistance(term, word, limit) <= limit;
    });
  }
  function displayBrand(name) {
    const labels = {
      wurth:"WÜRTH",bosch:"BOSCH",wera:"WERA",knipex:"KNIPEX",beta:"Beta",
      dewalt:"DEWALT",gesipa:"GESIPA",bahco:"BAHCO",hazet:"HAZET",
      koken:"KOKEN",modeco:"MODECO",luxtools:"LUX-TOOLS",riss:"RISS",elora:"ELORA",
      nissad:"NISSAD",workpro:"WORKPRO",
      /* كل ماركة موجودة في الكتالوج ليها اسم واحد معروض، أي كتابة تانية (كابيتال أو
         مسافات أو أقواس) بتتجمع عليه بدل ما تطلع ماركة تانية في الفلتر. */
      usag:"USAG",asta:"ASTA",sulzer:"SULZER",stahlwille:"STAHLWILLE",heuer:"HEUER",
      nes:"Nes",normex:"Normex",ozito:"Ozito",swag:"Swag",tetools:"T&E TOOLS"
    };
    return labels[normalizeBrand(name)] || cleanProductCopy(name);
  }
  // Brand landing pages exist for every brand with products; keys are normalizeBrand() values.
  const BRAND_PAGE_SLUGS = {wurth:"wurth",knipex:"knipex",wera:"wera",bosch:"bosch",hazet:"hazet",gesipa:"gesipa",luxtools:"lux-tools",bahco:"bahco",beta:"beta",elora:"elora",koken:"koken",modeco:"modeco",nes:"nes",normex:"normex",riss:"riss",swag:"swag",usag:"usag",tetools:"te-tools",ozito:"ozito",nissad:"nissad",workpro:"workpro"};
  function brandPageFor(label) {
    const key = normalizeBrand(label);
    return BRAND_PAGE_SLUGS[key] ? "/brands/" + BRAND_PAGE_SLUGS[key] : "";
  }
  function productBrand(item) {
    const explicit = item.brand || item.brandName || item.manufacturer;
    if (explicit && String(explicit).trim()) return displayBrand(explicit);
    const searchable = normalizeBrand([
      item.name, item.desc, item.specs, item.sku, item.code, item.model, item.partNumber
    ].filter(Boolean).join(" "));
    // Include every brand already represented by the storefront's brand logos,
    // not only the original small set. Longer identifiers are checked first.
    const known = [
      ["luxtools","LUX-TOOLS"],["milwaukee","Milwaukee"],["gesipa","GESIPA"],
      ["normex","Normex"],["modeco","MODECO"],["bahco","BAHCO"],
      ["hazet","HAZET"],["knipex","KNIPEX"],["bosch","BOSCH"],
      ["dewalt","DEWALT"],["makita","Makita"],["koken","KOKEN"],
      ["wurth","WÜRTH"],["wera","WERA"],["beta","Beta"],["riss","RISS"],["elora","ELORA"],
      ["nissad","NISSAD"],["workpro","WORKPRO"]
    ];
    const match = known.find(function (entry) { return searchable.includes(entry[0]); });
    return match ? match[1] : "";
  }
  function renderBrandAvailability() {
    const track = document.querySelector(".brands-marquee-section .brands-marquee-track");
    const group = track && track.querySelector(".brands-marquee-group");
    if (!track || !group) return;
    const templates = new Map();
    group.querySelectorAll(".brand-word").forEach(function (link) {
      const name = link.querySelector(".brand-name-sr")?.textContent || "";
      const key = normalizeBrand(name);
      if (key && !templates.has(key)) templates.set(key, link.cloneNode(true));
    });
    const available = new Map();
    products.forEach(function (item) {
      const label = productBrand(item);
      const key = normalizeBrand(label);
      if (key && !available.has(key)) available.set(key, label);
    });
    const brands = Array.from(available.entries()).sort(function(a,b) {
      return a[1].localeCompare(b[1], "ar");
    });
    group.innerHTML = "";
    brands.forEach(function(entry) {
      const key=entry[0], label=entry[1];
      const link=templates.has(key)?templates.get(key):document.createElement("a");
      link.className="brand-word brand-tile";
      link.href=brandPageFor(label)||("/products?brand="+encodeURIComponent(label)+"#productGrid");
      link.dataset.brandTarget=link.href;
      link.setAttribute("aria-label","منتجات "+label);
      link.removeAttribute("aria-disabled");
      link.removeAttribute("tabindex");
      const sr=document.createElement("span");
      sr.className="brand-name-sr";
      sr.textContent=label;
      const logo=brandLogoForFilter(label);
      if(logo){
        const img=document.createElement("img");
        img.className="brand-logo";
        img.src=logo;
        img.alt=label+" logo";
        img.loading="lazy";
        img.decoding="async";
        link.replaceChildren(img,sr);
      }else{
        const mark=document.createElement("span");
        mark.className="brand-text-mark";
        mark.textContent=label;
        link.replaceChildren(mark,sr);
      }
      group.appendChild(link);
    });
    track.querySelectorAll(".brands-marquee-group[aria-hidden='true']").forEach(function(node){node.remove();});
    track.dataset.loopReady="";
    if(brands.length){
      const clone=group.cloneNode(true);
      clone.setAttribute("aria-hidden","true");
      clone.querySelectorAll("a").forEach(function(link){link.setAttribute("tabindex","-1");});
      track.appendChild(clone);
      track.dataset.loopReady="1";
    }
  }
  function setCheckoutStep(step) {
    const steps = {
      review: document.getElementById("cartReviewStep"),
      details: document.getElementById("checkoutDetailsStep"),
      payment: document.getElementById("checkoutPaymentStep"),
      whatsapp: document.getElementById("checkoutWhatsappStep")
    };
    if (step === "whatsapp" && steps.whatsapp) {
      const link = document.getElementById("orderWhatsappLink");
      if (!link || link.dataset.orderReady !== "1") step = "details";
    }
    Object.keys(steps).forEach(function(key) { if (steps[key]) steps[key].hidden = key !== step; });
    const prog0 = cartDrawer && cartDrawer.querySelector(".order-progress");
    if (prog0 && !prog0.dataset.dw4) { prog0.dataset.dw4="1"; prog0.innerHTML='<span data-checkout-step="review"><b>1</b> المنتجات</span><i></i><span data-checkout-step="details"><b>2</b> البيانات</span><i></i><span data-checkout-step="payment"><b>3</b> الدفع والصورة</span><i></i><span data-checkout-step="whatsapp"><b>4</b> الإرسال</span>'; }
    const progress = cartDrawer && cartDrawer.querySelector(".order-progress");
    const activeIndex = ({review:0,details:1,payment:2,whatsapp:3}[step]);
    if (progress) progress.querySelectorAll("[data-checkout-step]").forEach(function(node, index) {
      node.classList.toggle("is-active", index === activeIndex);
      node.classList.toggle("is-complete", index < activeIndex);
      if (index === activeIndex) node.setAttribute("aria-current", "step");
      else node.removeAttribute("aria-current");
      const available = index !== 3 || !!(steps.whatsapp && document.getElementById("orderWhatsappLink") && document.getElementById("orderWhatsappLink").dataset.orderReady === "1");
      node.disabled = !available;
      node.setAttribute("aria-disabled", String(!available));
    });
    const totalBox = document.querySelector(".cart-sticky-footer");
    if (totalBox) totalBox.hidden = step === "whatsapp" || step === "payment";
    if (checkout) checkout.hidden = step !== "details";
    const scrollArea = cartDrawer && cartDrawer.querySelector(".cart-scroll-area");
    if (scrollArea) scrollArea.scrollTop = 0;
  }
  function setDrawer(open) {
    cartDrawer.classList.toggle("open", open);
    cartOverlay.classList.toggle("open", open);
    /* The site's top banner is what makes the cart feel closed-in, so it steps aside while the
       cart is open and comes straight back when it closes. */
    document.body.classList.toggle("cart-open", open);
    document.body.style.overflow = open ? "hidden" : "";
    if (open) document.getElementById("closeCart").focus();
  }
  function renderHomeShelves() {
    function card(item, index) {
      const imagePriority = isHomePage && index === 0 ? 'loading="eager" fetchpriority="high"' : 'loading="lazy"';
      // Only the first cards in a shelf start downloading with the page; the rest
      // wait until the row is actually in view (see observeCloudImages).
      const eagerImage = index < 4 ? 'src="' + escapeHtml(cloudImageSrc(getProductImageId(item))) + '" ' : '';
      const name = cleanProductName(item.name);
      const url = "/product?id=" + encodeURIComponent(String(item.id));
      const rissFallback = normalizeBrand(productBrand(item)) === "riss" ? "assets/brands/riss.webp" : "";
      const image = item.image
        ? '<img src="' + escapeHtml(item.image) + '"' + (getProductImageId(item) ? ' data-cloud-image="' + escapeHtml(getProductImageId(item)) + '"' : '') + ' alt="' + escapeHtml(name) + '" width="300" height="300" '+imagePriority+' decoding="async" draggable="false">'
        : getProductImageId(item)
          ? '<img ' + eagerImage + 'data-cloud-image="' + escapeHtml(getProductImageId(item)) + '" alt="' + escapeHtml(name) + '" width="300" height="300" '+imagePriority+' decoding="async" draggable="false">'
          : rissFallback
            ? '<img src="' + rissFallback + '" alt="RISS German Technology" width="300" height="300" '+imagePriority+' decoding="async" draggable="false" class="brand-product-fallback">'
            : '<span class="product-placeholder" aria-hidden="true">' + escapeHtml(item.icon || "🔧") + '</span>';
      const soldOut = item.availability === "unavailable" || (item.availability !== "available" && Number.isInteger(item.stock) && item.stock === 0);
      const alreadyInCart = isItemInCart(item);
      const shelfQuantity = Number.isInteger(item.stock) && item.stock > 0 ? item.stock : null;
      const availabilityLabel = item.availability === "ask" ? '<span class="stock-status">استفسر عن التوفر</span>' : soldOut ? '<span class="stock-status out">غير متوفر حاليًا</span>' : shelfQuantity !== null ? '<span class="stock-status qty">' + stockPhrase(shelfQuantity) + '</span>' : '<span class="stock-status">متوفر — يُرجى التأكيد عند الطلب</span>';
      const pricing=productPricing(item);
      const shelfPrice=pricing.current===null?escapeHtml(formatPrice(item.price)):(pricing.percent?'<strong>'+escapeHtml(money(pricing.current))+'</strong><del>'+escapeHtml(money(pricing.base))+'</del><em class="product-discount">خصم '+arabicDigits(pricing.percent)+'٪</em>':escapeHtml(formatPrice(item.price)));
      const offerTimer=pricing.endsAt?'<div  class="product-offer-countdown" data-offer-end="'+pricing.endsAt+'"><div class="offer-countdown-heading"><span>⏳ ينتهي العرض خلال</span><b>عرض محدود</b></div><div class="offer-countdown-units"><span><strong data-time-unit="days">00</strong><small>يوم</small></span><span><strong data-time-unit="hours">00</strong><small>ساعة</small></span><span><strong data-time-unit="minutes">00</strong><small>دقيقة</small></span><span><strong data-time-unit="seconds">00</strong><small>ثانية</small></span></div></div>':"";
      return '<article class="product-card home-shelf-card">' + (item.availability === "unavailable" ? '<span class="dy-badge is-unavailable">غير متاح</span>' : '') + '<a class="product-visual product-open-link" href="' + url + '">' + image + '</a><div class="product-info"><span class="product-category">' + escapeHtml(displayBrand(productBrand(item)) || item.cat || "منتجات") + '</span><h3 class="product-name"><a href="' + url + '">' + escapeHtml(name) + '</a></h3><div class="product-card-status">' + availabilityLabel + '</div>'+offerTimer+'<span class="product-price' + ((item.price === null || item.price === undefined || item.price === "") ? ' price-on-request' : '') + '">' + shelfPrice + (item.saleByPiece === true ? '<small class="product-price-note"> · متاح البيع بالقطعة</small>' : '') + '<small>' + (item.price === null || item.price === undefined || item.price === "" ? 'السعر عند التواصل' : '') + '</small></span>' + (pricing.current === null && !soldOut
          ? '<a class="button-primary home-shelf-add product-add-cart-prominent is-ask" href="' + url + '">اسأل عن السعر</a>'
          /* الضغط على «أضف للسلة» لازم يرد كل مرة: لو المنتج في السلة الزرار يفضل شغال
             والضغطة بتزوّد قطعة (الشريط تحت بيقول العدد الجديد). الزرار المقفول كان
             بيبلع الضغطة من غير أي رد، وده اللي كان بيبان كإنه «بيعلق». */
          : '<button class="button-primary home-shelf-add product-add-cart-prominent' + (alreadyInCart ? ' is-in-cart is-addable' : '') + '" type="button" data-add="' + escapeHtml(item.id) + '"' + (soldOut ? ' disabled aria-disabled="true"' : '') + '>' + (item.availability === "unavailable" ? 'غير متاح' : soldOut ? 'غير متاح حاليًا' : alreadyInCart ? '<span class="add-cart-icon" aria-hidden="true">🛒</span><span>في السلة · أضف واحدة</span>' : '<span class="add-cart-icon" aria-hidden="true">🛒</span><span>أضف إلى السلة</span>') + '</button>') + '<button class="quick-view-trigger" type="button" data-quick-view="' + escapeHtml(item.id) + '">معاينة سريعة</button></div></article>';
    }
    const featuredGrid = document.getElementById("featuredProductsGrid");
    if (featuredGrid) {
      const featured = products.filter(function(item){ return item.hiddenFromStore !== true && (item.featured === true || item.isFeatured === true || item.weeklyPick === true); }).sort(function(a,b){ return (Number(a.featuredOrder)||0)-(Number(b.featuredOrder)||0) || Number(b.id||0)-Number(a.id||0); });
      featuredGrid.innerHTML = featured.length ? featured.map(card).join("") : '<div class="catalog-empty-note">لا توجد منتجات مميزة مضافة حاليًا. يمكنك اختيار المنتجات المميزة من بيانات المنتج في لوحة الإدارة.</div>';
    }
    const arrivalsGrid = document.getElementById("newArrivalsGrid");
    if (arrivalsGrid) {
      const latest = products.filter(function(item){return item.hiddenFromStore !== true;}).slice().sort(function(a,b){
        const da = a.createdAt && (a.createdAt.seconds || Date.parse(a.createdAt) / 1000) || 0;
        const db = b.createdAt && (b.createdAt.seconds || Date.parse(b.createdAt) / 1000) || 0;
        return db-da || Number(b.id||0)-Number(a.id||0);
      }).slice(0,12);
      arrivalsGrid.innerHTML = latest.length ? latest.map(card).join("") : '<div class="catalog-empty-note">الكتالوج فارغ حاليًا. أضف منتجاتك الأصلية من لوحة الإدارة لتظهر هنا تلقائيًا.</div>';
    }
    // Load Firebase-hosted images in the featured and latest-product shelves too.
    observeCloudImages();
    updateOfferCountdowns();
  }

  function updateOfferCountdowns(){
    document.querySelectorAll("[data-offer-end]").forEach(function(node){
      const remaining=Number(node.dataset.offerEnd)-Date.now();
      if(remaining<=0){node.textContent="انتهى العرض";return;}
      const total=Math.floor(remaining/1000),days=Math.floor(total/86400),hours=Math.floor(total%86400/3600),minutes=Math.floor(total%3600/60),seconds=total%60;
      const values={days:days,hours:hours,minutes:minutes,seconds:seconds};
      Object.keys(values).forEach(function(unit){const part=node.querySelector('[data-time-unit="'+unit+'"]');if(part)part.textContent=String(values[unit]).padStart(2,"0");});
    });
  }
  if(!window.__dawlyOfferCountdownTimer){window.__dawlyOfferCountdownTimer=setInterval(updateOfferCountdowns,1000);}

  function syncCategorySelection() {
    document.querySelectorAll("#filterBar .filter-chip").forEach(function (button) {
      const selected = button.dataset.category === activeCategory;
      button.classList.toggle("active", selected);
      button.setAttribute("aria-pressed", selected ? "true" : "false");
    });
  }

  function categoryGroupOf(item) {
    const groups = {
      "أجهزة قياس متنوعة":"أدوات القياس","أجهزة القياس الكهربائية":"أدوات القياس","أجهزة قياس الأبعاد الدقيقة":"أدوات القياس","أجهزة القياس بالليزر":"أدوات القياس","أجهزة قياس الحرارة والضغط":"أدوات القياس","قياس":"أدوات القياس",
      "مفاتيح وأدوات ربط":"العدد اليدوية","مفكات وأدوات شد":"العدد اليدوية","بنس وقواطع وكماشات":"العدد اليدوية","مطارق ومناشير يدوية":"العدد اليدوية","أطقم عدد يدوية":"العدد اليدوية","عدد يدوية":"العدد اليدوية","عدد يدوية متنوعة":"العدد اليدوية",
      "مثاقب ومفكات كهربائية":"العدد الكهربائية","معدات التكسير والتخريم":"العدد الكهربائية","صواريخ وجلخ وقطع":"العدد الكهربائية","مناشير كهربائية":"العدد الكهربائية","صنفرة وتلميع كهربائي":"العدد الكهربائية","معدات لحام":"العدد الكهربائية","معدات كهربائية أخرى":"العدد الكهربائية","عدد كهربائية":"العدد الكهربائية",
      "دباسات ومسدسات هواء":"العدد الهوائية","عدد هوائية أخرى":"العدد الهوائية",
      "بنط وريش تخريم":"مستلزمات العدد والورش","لقم ومستلزمات ربط":"مستلزمات العدد والورش","أقراص قطع وتجليخ وصنفرة":"مستلزمات العدد والورش","مسامير ودبابيس ومواد تثبيت":"مستلزمات العدد والورش","برشام ومستلزمات تثبيت":"مستلزمات العدد والورش","ملحقات العدد":"مستلزمات العدد والورش","زيوت وشحوم ومواد كيميائية":"مستلزمات العدد والورش","تجهيزات ومستلزمات الورش":"مستلزمات العدد والورش","مستلزمات الورش":"مستلزمات العدد والورش",
      "معدات الوقاية الشخصية":"السلامة المهنية","ملابس وأحذية السلامة":"السلامة المهنية"
    };
    return item && (item.catGroup || groups[String(item.cat || "").trim()]) || "";
  }

  /* The category filter is the shop's own navigation: one chip per section, with the
     number of products behind it. The tile block that used to sit above the grid was
     removed on the owner's request; the chips stay, because they are how a customer
     narrows the grid, and the phone menu reads from the same list. */
  function drawCategories() {
    if (!filterBar && !mobileMenuCategories) return;
    /* An unpublished product is out of the store, so the chip counts leave it out too:
       a chip must never promise more products than the grid behind it can show. */
    const publicScope = products.filter(function (item) { return item.hiddenFromStore !== true; });
    const scopeProducts = activeBrand
      ? publicScope.filter(function (item) {
          return normalizeBrand(productBrand(item) || "بدون ماركة") === normalizeBrand(activeBrand);
        })
      : publicScope;
    const categoryCounts = new Map();
    scopeProducts.forEach(function (item) {
      const group = categoryGroupOf(item);
      if (group) categoryCounts.set(group, (categoryCounts.get(group) || 0) + 1);
    });
    const categories = Array.from(categoryCounts.keys()).sort(function(a,b){return a.localeCompare(b,"ar");});
    if (filterBar) filterBar.innerHTML = '<button class="filter-chip active" type="button" data-category="الكل">كل المنتجات <span class="filter-count">' + scopeProducts.length + '</span></button>' +
      categories.map(function (name) {
        const count = categoryCounts.get(name) || 0;
        return '<button class="filter-chip" type="button" data-category="' + escapeHtml(name) + '">' + escapeHtml(name) + ' <span class="filter-count">' + count + '</span></button>';
      }).join("");
    drawBrandFilters();
    if (mobileMenuCategories) {
      mobileMenuCategories.innerHTML = categories.map(function(name) {
        return '<button type="button" data-category="' + escapeHtml(name) + '">' + escapeHtml(name) + '</button>';
      }).join("");
    }
    syncCategorySelection();
  }


  function brandLogoForFilter(label) {
    // Every brand logo lives in the site's own image store (D1, edge-cached),
    // so a logo never depends on another website being up. Uploaded by the owner.
    const logos = {
      "bahco":"/assets/products/brand_logo_bahco.webp",
      "beta":"/assets/products/brand_logo_beta.webp",
      "bosch":"/assets/products/brand_logo_bosch.webp",
      "elora":"/assets/products/brand_logo_elora.webp",
      "gesipa":"/assets/products/brand_logo_gesipa.webp",
      "hazet":"/assets/products/brand_logo_hazet.webp",
      "knipex":"/assets/products/brand_logo_knipex.webp",
      "koken":"/assets/products/brand_logo_koken.webp",
      "luxtools":"/assets/products/brand_logo_luxtools.webp",
      "modeco":"/assets/products/brand_logo_modeco.webp",
      "nes":"/assets/products/brand_logo_nes.webp",
      "nissad":"/assets/products/brand_logo_nissad.webp",
      "normex":"/assets/products/brand_logo_normex.webp",
      "ozito":"/assets/products/brand_logo_ozito.webp",
      "riss":"/assets/products/brand_logo_riss.webp",
      "swag":"/assets/products/brand_logo_swag.webp",
      "tetools":"/assets/products/brand_logo_te_tools.webp",
      "usag":"/assets/products/brand_logo_usag.webp",
      "wera":"/assets/products/brand_logo_wera.webp",
      "workpro":"/assets/products/brand_logo_workpro.webp",
      "wurth":"/assets/products/brand_logo_wurth.webp"
    };
    const key = normalizeBrand(label);
    return logos[key] || "";
  }
  function brandMonogram(label) {
    const key = normalizeBrand(label);
    const known = {
      "gesipa":"G","bahco":"B","koken":"K","modeco":"M","normex":"N","riss":"R"
    };
    return known[key] || String(label || "?").trim().slice(0,2).toUpperCase();
  }
  function syncActiveBrandHeading() {
    const banner = document.getElementById("activeBrandBanner");
    const title = document.getElementById("activeBrandBannerTitle");
    const logo = document.getElementById("activeBrandBannerLogo");
    const sectionTitle = document.querySelector("#products .section-title");
    const subtitle = document.querySelector("#products .section-subtitle");
    const label = activeBrand ? displayBrand(activeBrand) : "";
    const defaultTitle = query ? "نتائج البحث" : activeCategory !== "الكل" ? "منتجات " + activeCategory : isHomePage ? "منتجات مختارة" : "كل المنتجات";
    const defaultSubtitle = query
      ? "نتائج البحث عن " + query
      : activeCategory !== "الكل"
        ? "تصفّح منتجات هذا القسم واسألنا عن السعر والتوافر."
        : isHomePage
          ? "مجموعة من منتجات الدولي. افتح الكتالوج الكامل لمشاهدة باقي المنتجات."
          : "اكتشف كتالوج الدولي — عدد أصلية ومستوردة، وتعرّف على منتجاتنا واسألنا عن السعر والتوافر مباشرة.";
    if (sectionTitle) sectionTitle.textContent = label ? "منتجات " + label : defaultTitle;
    if (subtitle) subtitle.textContent = label ? "المنتجات المسجلة لماركة " + label : defaultSubtitle;
    if (banner && title && logo) {
      banner.classList.toggle("is-visible", !!label);
      title.textContent = label ? "منتجات " + label : "";
      const src = label ? brandLogoForFilter(label) : "";
      if (src) { logo.src = src; logo.alt = label; logo.hidden = false; }
      else { logo.removeAttribute("src"); logo.alt = ""; logo.hidden = true; }
    }
  }
  function drawBrandFilters() {
    if (!brandFilterList) return;
    // Count only products actually visible in the public catalog.
    const publicProducts = products.filter(function (item) { return item.hiddenFromStore !== true; });
    const counts = new Map();
    publicProducts.forEach(function (item) {
      const brand = productBrand(item) || "بدون ماركة";
      const key = normalizeBrand(brand);
      if (!key) return;
      const entry = counts.get(key) || {label:brand, count:0};
      entry.count += 1;
      counts.set(key, entry);
    });
    const brands = Array.from(counts.entries()).sort(function (a,b) {
      if (a[0] === normalizeBrand("بدون ماركة")) return 1;
      if (b[0] === normalizeBrand("بدون ماركة")) return -1;
      return a[1].label.localeCompare(b[1].label, "ar");
    });
    const selectedLabel = activeBrand ? displayBrand(activeBrand) : "كل الماركات";
    if (brandFilterSummary) brandFilterSummary.textContent = selectedLabel;
    const search = normalizeSearchText(brandFilterSearch ? brandFilterSearch.value : "");
    const visibleBrands = brands.filter(function (entry) { return !search || normalizeSearchText(entry[1].label).includes(search); });
    brandFilterList.innerHTML = '<button class="brand-filter-option' + (!activeBrand ? ' active' : '') + '" type="button" data-brand-filter="الكل" aria-pressed="' + (!activeBrand) + '"><span>كل الماركات</span><span class="brand-filter-count">' + publicProducts.length + '</span></button>' +
      visibleBrands.map(function (entry) {
        const key = entry[0], label = entry[1].label, count = entry[1].count, selected = normalizeBrand(activeBrand) === key;
        const logo = brandLogoForFilter(label);
        const logoMarkup = logo
          ? '<img class="brand-filter-logo" src="' + escapeHtml(logo) + '" alt="" width="180" height="72" loading="lazy" decoding="async" onerror="this.replaceWith(Object.assign(document.createElement(\'span\'),{className:\'brand-filter-monogram\',textContent:\'' + escapeHtml(brandMonogram(label)) + '\'}))">'
          : '<span class="brand-filter-monogram" aria-hidden="true">' + escapeHtml(brandMonogram(label)) + '</span>';
        const brandButton = '<button class="brand-filter-option' + (selected ? ' active' : '') + '" type="button" data-brand-filter="' + escapeHtml(label) + '" aria-pressed="' + selected + '"><span class="brand-filter-option-name">' + logoMarkup + '<span>' + escapeHtml(label) + '</span></span><span class="brand-filter-count">' + count + '</span></button>';
        const brandHref = brandPageFor(label);
        if (!brandHref) return brandButton;
        return '<div class="brand-filter-row">' + brandButton + '<a class="brand-filter-page-link" href="' + brandHref + '" aria-label="صفحة ماركة ' + escapeHtml(label) + '" title="صفحة ماركة ' + escapeHtml(label) + '">↗</a></div>';
      }).join("") || '<p class="brand-filter-empty">لا توجد ماركات بهذا الاسم.</p>';
  }

  const listingControls = document.createElement("div");
  listingControls.className = "product-listing-controls";
  listingControls.innerHTML = '<p class="product-results-count" aria-live="polite"></p>' +
    '<div class="catalog-more" data-catalog-more hidden>' +
      '<button class="catalog-more-btn" type="button" data-load-more></button>' +
      '<p class="catalog-more-note" data-catalog-more-note></p>' +
    '</div>';
  if (grid) grid.insertAdjacentElement("afterend", listingControls);
  const resultsCount = listingControls.querySelector(".product-results-count");
  const moreWrap = listingControls.querySelector("[data-catalog-more]");
  const moreButton = listingControls.querySelector("[data-load-more]");
  const moreNote = listingControls.querySelector("[data-catalog-more-note]");
  let hasMoreProducts = false;
  let isLoadingMore = false;
  /* The control is created and styled from here, so every page that renders this grid gets
     the same «عرض المزيد» without a second copy of the markup or a new stylesheet. */
  if (!document.getElementById("catalogMoreStyles")) {
    const moreStyles = document.createElement("style");
    moreStyles.id = "catalogMoreStyles";
    moreStyles.textContent = [
      ".product-listing-controls{display:flex;flex-direction:column;align-items:stretch;gap:6px}",
      ".catalog-more{display:flex;flex-direction:column;align-items:center;gap:9px;margin:18px auto 4px;padding:0 4px;width:100%;max-width:440px}",
      ".catalog-more[hidden]{display:none}",
      ".catalog-more-btn{display:inline-flex;align-items:center;justify-content:center;gap:9px;width:100%;min-height:54px;padding:0 22px;border:0;border-radius:999px;background:#d81f36;color:#fff;font:900 16px/1.2 Cairo,Tahoma,Arial,sans-serif;cursor:pointer;box-shadow:0 10px 24px rgba(216,31,54,.3)}",
      ".catalog-more-btn:active{transform:translateY(1px)}",
      ".catalog-more-btn[disabled]{opacity:.55;box-shadow:none}",
      ".catalog-more-btn small{font:800 13px/1 inherit;opacity:.92}",
      ".catalog-more-note{margin:0;font:700 12.5px/1.7 Cairo,Tahoma,Arial,sans-serif;opacity:.72;text-align:center}",
      ".catalog-more-note b{font-weight:900;opacity:1}",
      ".catalog-more-done{margin:16px auto 4px;font:800 13.5px/1.8 Cairo,Tahoma,Arial,sans-serif;text-align:center;opacity:.8}",
      ".stock-qty{display:inline-block;margin:7px 0 0;font:800 11.5px/1.6 Cairo,Tahoma,Arial,sans-serif;letter-spacing:.1px;opacity:.72}",
      ".stock-qty.out{opacity:.55}",
      ".stock-status.qty{font-weight:800}"
    ].join("");
    document.head.appendChild(moreStyles);
  }
  const productSort = document.getElementById("productSort");
  let productSortMode = "newest";
  /* The chosen order is part of what the customer is looking at, so it rides in the
     address too and comes back with the rest of the filters. */
  const sortParam = new URLSearchParams(window.location.search).get("sort");
  if (productSort && (sortParam === "price-asc" || sortParam === "price-desc" || sortParam === "newest")) {
    productSortMode = sortParam;
    productSort.value = sortParam;
  }
  /* ترتيب السعر مالوش معنى طول ما الأسعار «عند الاستفسار»: الخيارين بيظهروا
     بس لما يبقى فيه سعرين حقيقيين على الأقل يتقارنوا ببعض. */
  function updatePriceSortVisibility() {
    if (!productSort) return;
    const pricedCount = products.filter(function (item) {
      return item.hiddenFromStore !== true && productPricing(item).current !== null;
    }).length;
    const showPriceSort = pricedCount >= 2;
    productSort.querySelectorAll('option[value="price-asc"], option[value="price-desc"]').forEach(function (option) {
      option.hidden = !showPriceSort;
      option.disabled = !showPriceSort;
    });
    if (!showPriceSort && productSortMode !== "newest") {
      productSortMode = "newest";
      productSort.value = "newest";
    }
  }
  updatePriceSortVisibility();
  if (productSort) productSort.addEventListener("change", function () {
    visibleProductCount = pageSize;
    productSortMode = productSort.value;
    syncCatalogURL();
    renderProducts();
  });
  /* One explicit step per tap: the customer decides, the count stays true, and nothing
     moves under their finger while they read. Loading silently on scroll left the rest of
     the catalogue looking unreachable, which is exactly what a customer sees as a dead end. */
  function loadMoreProducts() {
    if (!hasMoreProducts || isLoadingMore) return;
    isLoadingMore = true;
    visibleProductCount = Math.min(visibleProductCount + pageSize, 5000);
    renderProducts();
    syncCatalogURL({push:true});
  }
  if (moreButton) moreButton.addEventListener("click", loadMoreProducts);
  /* Back and forward walk the same steps the customer took. */
  window.addEventListener("popstate", function () {
    const shownParam = Number(new URLSearchParams(window.location.search).get("shown"));
    visibleProductCount = Number.isFinite(shownParam) && shownParam > pageSize ? Math.min(shownParam, 5000) : pageSize;
    renderProducts();
    if (grid) {
      const top = grid.getBoundingClientRect().top + window.pageYOffset - 70;
      window.scrollTo({top: Math.max(0, top), behavior: "auto"});
    }
  });

  /* الكمية المتبقية بكلمة واحدة صريحة: «المتبقي ٢». */
  function stockPhrase(count) {
    const n = Number(count);
    if (!Number.isFinite(n) || n <= 0) return "";
    /* «المتبقي ٢» on every single product reads as a made-up number, so the count is only shown
       when it actually says something: one or two left. Anything higher says «متوفر». */
    if (n === 1) return "المتبقي " + arabicDigits(n);
    return "متوفر";
  }
  let productSearchCache = new WeakMap();
  function renderProducts() {
    const terms = normalizeSearchText(query).split(" ").filter(Boolean);
    const filtered = products.filter(function (item) {
      if (item.hiddenFromStore === true) return false;
      // A typed search always covers the whole store; the chosen category only narrows browsing.
      const categoryMatch = terms.length
        ? true
        : (activeCategory === "الكل" || item.cat === activeCategory || categoryGroupOf(item) === activeCategory);
      const brand = productBrand(item) || "بدون ماركة";
      const brandMatch = !activeBrand || normalizeBrand(brand) === normalizeBrand(activeBrand);
      let searchable = productSearchCache.get(item);
      if (searchable === undefined) {
        searchable = {
          nameWords: normalizeSearchText(item.name || "").split(" ").filter(Boolean),
          brand: productBrand(item) || item.brand || item.brandName || item.manufacturer || ""
        };
        productSearchCache.set(item, searchable);
      }
      const exactCodes = [item.barcode, item.barCode, item.ean, item.ean13, item.gtin, item.upc, item.sku, item.code, item.partNumber]
        .filter(function(value){ return value != null && String(value).trim() !== ""; })
        .map(function(value){ return normalizeSearchText(value).replace(/\s/g, ""); });
      const searchMatch = scannedBarcode
        ? exactCodes.includes(normalizeSearchText(scannedBarcode).replace(/\s/g, ""))
        : (!terms.length || (window.DAWLY_SEARCH
            ? window.DAWLY_SEARCH.score(item, query).hit
            : terms.every(function (term) {
                return searchable.nameWords.some(function (word) {
                  return word.startsWith(term) || term.startsWith(word);
                }) || brandSearchMatches(term, searchable.brand);
              })));
      return categoryMatch && brandMatch && searchMatch;
    });
    /* A word typed with one wrong letter: the exact pass found nothing, so the fuzzy pass
       gets one chance instead of an empty page. */
    if (terms.length && window.DAWLY_SEARCH && !filtered.length) {
      const rescued = products.filter(function (item) {
        return item.hiddenFromStore !== true && window.DAWLY_SEARCH.score(item, query, true).hit;
      });
      if (rescued.length) {
        filtered.length = 0;
        rescued.forEach(function (item) { filtered.push(item); });
      }
    }
    if (terms.length && window.DAWLY_SEARCH) {
      /* one rule for every page: the shared matcher already knows the words, the brand and
         the description, so its score is the order */
      filtered.sort(function (a, b) { return window.DAWLY_SEARCH.score(b, query).score - window.DAWLY_SEARCH.score(a, query).score; });
    } else if (terms.length) {
      function relevance(item) {
        const name = normalizeSearchText(item.name);
        const brand = normalizeSearchText(productBrand(item));
        const code = normalizeSearchText([item.sku, item.code, item.barcode, item.barCode, item.ean, item.ean13, item.gtin, item.upc, item.model, item.partNumber, item.id].filter(Boolean).join(" "));
        const description = normalizeSearchText([item.desc, item.specs, item.cat].filter(Boolean).join(" "));
        let score = 0;
        terms.forEach(function(term) {
          if (code === term) score += 120;
          else if (code.split(" ").some(function(part){ return part === term; })) score += 90;
          else if (code.includes(term)) score += 65;
          if (name === term) score += 55;
          else if (name.startsWith(term)) score += 35;
          else if (name.includes(term)) score += 25;
          if (brand.includes(term)) score += 18;
          if (description.includes(term)) score += 5;
        });
        return score;
      }
      filtered.sort(function(a,b) { return relevance(b) - relevance(a); });
    }
    if (terms.length) {
      // Keep relevance as the primary order for search results.
      // Explicit price sorting can still be applied when the customer chooses it.
      if (productSortMode !== "newest") {
        filtered.sort(function(a,b) {
          const pa = productPricing(a).current, pb = productPricing(b).current;
          if (pa === null && pb !== null) return 1;
          if (pb === null && pa !== null) return -1;
          return productSortMode === "price-asc" ? (pa||0)-(pb||0) : (pb||0)-(pa||0);
        });
      }
    } else {
      filtered.sort(function(a,b) {
        if (productSortMode === "price-asc" || productSortMode === "price-desc") {
          const pa = productPricing(a).current, pb = productPricing(b).current;
          if (pa === null && pb !== null) return 1;
          if (pb === null && pa !== null) return -1;
          return productSortMode === "price-asc" ? (pa||0)-(pb||0) : (pb||0)-(pa||0);
        }
        function stamp(item) {
          const value = item && item.createdAt;
          if (value && typeof value === "object" && Number.isFinite(Number(value.seconds))) return Number(value.seconds);
          if (typeof value === "number" && Number.isFinite(value)) return value > 1e12 ? value/1000 : value;
          const parsed = value ? Date.parse(value) : NaN;
          return Number.isFinite(parsed) ? parsed/1000 : 0;
        }
        return stamp(b)-stamp(a) || Number(b.id||0)-Number(a.id||0);
      });
    }
    const emptyMessage = activeBrand
      ? 'لا توجد منتجات مسجلة لماركة ' + escapeHtml(activeBrand) + ' حاليًا.'
      : "لا توجد منتجات مطابقة.";
    // Brand pages: an empty grid is a sync state, not a dead end. Show it as
    // intentional, keep the WhatsApp route open, and never leave a bare grid.
    const emptyBrandLabel = activeBrand ? displayBrand(activeBrand) : "";
    // Only a brand with no products at all is "syncing"; a brand with products that
    // do not match the current category or search is a normal empty result.
    const brandHasProducts = !activeBrand || products.some(function (item) {
      if (item.hiddenFromStore === true) return false;
      return normalizeBrand(productBrand(item) || "بدون ماركة") === normalizeBrand(activeBrand);
    });
    const emptyMarkup = activeBrand && brandHasProducts
      ? '<p class="empty-cart">لا توجد منتجات مطابقة في ' + escapeHtml(emptyBrandLabel) + ' للاختيار الحالي.</p>'
      : activeBrand
      ? '<div class="brand-empty-state" style="grid-column:1/-1;display:flex;flex-direction:column;align-items:center;gap:14px;text-align:center;padding:38px 22px;border:1px dashed rgba(200,16,46,.32);border-radius:20px;background:#fff">'
        + '<span aria-hidden="true" style="font-size:30px;line-height:1">🛠️</span>'
        + '<h3 style="margin:0;font:900 19px/1.6 Cairo,Arial,sans-serif;color:#17191d">منتجات ' + escapeHtml(emptyBrandLabel) + ' بتتحدّث دلوقتي</h3>'
        + '<p style="margin:0;max-width:54ch;font:600 14.5px/1.9 Cairo,Arial,sans-serif;color:#4b5563">قائمة منتجات ' + escapeHtml(emptyBrandLabel) + ' بتتزامن مع المتجر حاليًا وبتظهر هنا أول ما تخلص. لو مستعجل على حاجة من ' + escapeHtml(emptyBrandLabel) + '، كلّمنا على واتساب ونسأل لك عليها.</p>'
        + '<div style="display:flex;flex-wrap:wrap;gap:10px;justify-content:center">'
        + '<a class="button-primary" href="https://wa.me/201024787222?text=' + encodeURIComponent("أنا عايز أستفسر عن منتجات " + emptyBrandLabel) + '" target="_blank" rel="noopener">اسأل عن ' + escapeHtml(emptyBrandLabel) + ' على واتساب</a>'
        + '<a class="brand-hero-secondary" href="/products">كل المنتجات</a>'
        + '</div></div>'
      : '<p class="empty-cart">' + emptyMessage + '</p>';
    const shown = filtered.slice(0, visibleProductCount);
    if (grid) grid.innerHTML = shown.map(function (item, index) {
      // The first visible product is the likely LCP candidate on the home page.
      const imagePriority = isHomePage && index === 0
        ? 'loading="eager" fetchpriority="high"'
        : (isHomePage && index === 1 ? 'loading="eager"' : 'loading="lazy"');
      const eagerImage = index < 4 ? 'src="' + escapeHtml(cloudImageSrc(getProductImageId(item))) + '" ' : '';
      const name = cleanProductName(item.name);
      const description = cleanProductCopy(item.desc || "");
      const descriptionMarkup = isHomePage ? "" : '<p class="product-description">' + escapeHtml(description) + '</p>';
      const rissFallback = normalizeBrand(productBrand(item)) === "riss" ? "assets/brands/riss.webp" : "";
      const visual = item.image
        ? '<img src="' + escapeHtml(item.image) + '" alt="' + escapeHtml(name) + '" width="300" height="300" '+imagePriority+' decoding="async" draggable="false">'
        : getProductImageId(item)
          ? '<img ' + eagerImage + 'data-cloud-image="' + escapeHtml(getProductImageId(item)) + '" alt="' + escapeHtml(name) + '" width="300" height="300" '+imagePriority+' decoding="async">'
          : rissFallback
            ? '<img src="' + rissFallback + '" alt="RISS German Technology" width="300" height="300" '+imagePriority+' decoding="async" draggable="false" class="brand-product-fallback">'
            : '<span class="product-placeholder" aria-hidden="true">' + escapeHtml(item.icon || "🔧") + '</span>';
      const detailUrl = "/product?id=" + encodeURIComponent(String(item.id));
      const pricing = productPricing(item);
      const legacyCompare = parsePrice(item.oldPrice ?? item.compareAtPrice ?? item.originalPrice);
      const currentPrice = pricing.current;
      const compareAtPrice = pricing.percent ? pricing.base : legacyCompare;
      const discountPercent = pricing.percent || (currentPrice !== null && compareAtPrice !== null && compareAtPrice > currentPrice ? Math.round((compareAtPrice-currentPrice)/compareAtPrice*100) : 0);
      const cardOfferTimer = pricing.percent && pricing.endsAt ? '<div class="product-offer-countdown product-card-countdown" data-offer-end="' + pricing.endsAt + '"><div class="offer-countdown-heading"><span>⏳ ينتهي العرض خلال</span><b>عرض محدود</b></div><div class="offer-countdown-units"><span><strong data-time-unit="days">00</strong><small>يوم</small></span><span><strong data-time-unit="hours">00</strong><small>ساعة</small></span><span><strong data-time-unit="minutes">00</strong><small>دقيقة</small></span><span><strong data-time-unit="seconds">00</strong><small>ثانية</small></span></div></div>' : '';
      const stockKnown = Number.isInteger(item.stock) && item.stock >= 0;
      const stockOut = item.availability === "unavailable" || (item.availability !== "available" && stockKnown && item.stock === 0);
      const alreadyInCart = isItemInCart(item);
      const availabilityLabel = item.availability === "ask" ? '<span class="stock-status">استفسر عن التوفر</span>' : stockOut ? '<span class="stock-status out">غير متوفر حاليًا</span>' : '<span class="stock-status">متوفر — يُرجى التأكيد عند الطلب</span>';
      const stockLabel = availabilityLabel;
      const cardSpecs = dyCardSpecs(item);
      const cardBadge = discountPercent && currentPrice !== null && compareAtPrice !== null && compareAtPrice > currentPrice
        ? '<span class="dy-badge">خصم ' + arabicDigits(discountPercent) + '٪</span>' : '';
      /* «غير متاح» sits on the picture, so it is seen before the price, and the card keeps
         the product in the catalogue instead of removing it. */
      const unavailableBadge = item.availability === "unavailable" ? '<span class="dy-badge is-unavailable">غير متاح</span>' : '';
      const cardPrice = currentPrice === null
        ? '<span class="product-price price-on-request">السعر عند الاستفسار</span>'
        : '<span class="product-price"><strong>' + escapeHtml(money(currentPrice)) + '</strong>' +
          (cardBadge ? '<del>' + escapeHtml(money(compareAtPrice)) + '</del>' : '') + '</span>';
      /* «فاضل ٢ قطع»: the remaining quantity, quiet under the price. A product at zero keeps
         the unavailable state the shop already had instead of a number nobody can buy. */
      const stockQuantity = Number.isInteger(item.stock) && item.stock > 0 ? item.stock : null;
      const stockLine = stockOut
        ? '<span class="stock-qty out">غير متوفر حاليًا</span>'
        : stockQuantity !== null ? '<span class="stock-qty">' + stockPhrase(stockQuantity) + '</span>' : '';
      return '<article class="product-card dy-card home-shelf-card catalog-card" id="product-' + encodeURIComponent(item.id) + '">' +
        unavailableBadge +
        '<a class="product-visual product-open-link dy-card-media" href="' + detailUrl + '" aria-label="عرض تفاصيل المنتج: ' + escapeHtml(name) + '">' + visual + cardBadge + '</a>' +
        '<div class="product-info dy-card-body">' +
        '<h3 class="product-name"><a class="product-name-link" href="' + detailUrl + '">' + escapeHtml(name) + '</a></h3>' +
        '<p class="dy-card-specs">' + escapeHtml(cardSpecs) + '</p>' +
        cardPrice + stockLine +
        '<div class="card-cart-actions dy-card-actions">' +
        (currentPrice === null && item.availability !== "unavailable"
          ? '<a class="button-primary dy-card-buy is-ask" href="' + detailUrl + '">اسأل عن السعر</a>'
          /* الكمية خلصت: مفيش زرار شراء خالص. الزرار المطفّي بيوحي إن فيه حاجة تتظبط،
             والسطر فوقه بيقول «غير متوفر حاليًا» بالفعل. */
          : stockOut && item.availability !== "unavailable"
            ? ''
          /* نفس السبب: الزرار بيفضل شغال بعد الإضافة، وكل ضغطة بتزوّد قطعة. */
          : '<button class="button-primary home-shelf-add product-add-cart-prominent dy-card-buy' + (alreadyInCart ? ' is-in-cart is-addable' : '') + '" type="button" data-add="' + escapeHtml(item.id) + '"' + (stockOut ? ' disabled aria-disabled="true"' : '') + '>' + (item.availability === "unavailable" ? 'غير متاح' : stockOut ? 'غير متاح حاليًا' : alreadyInCart ? '<span>في السلة · أضف واحدة</span>' : '<span>أكمل طلبك</span>') + '</button>') +
        dyCardWa(item, name, currentPrice === null ? "" : money(currentPrice)) +
        '</div>' +
        '<div class="product-card-tools" aria-label="إجراءات المنتج"><button class="quick-view-trigger" type="button" data-quick-view="' + escapeHtml(item.id) + '" aria-label="معاينة سريعة" title="معاينة سريعة">◉</button><button class="share-product-button" type="button" data-share-product="' + escapeHtml(item.id) + '" aria-label="مشاركة المنتج" title="مشاركة المنتج">↗</button></div>' +
        '</div></article>';
    }).join("") || (catalogReady ? emptyMarkup : '<div class="catalog-loading" style="grid-column:1/-1;display:flex;align-items:center;justify-content:center;gap:10px;padding:36px 16px;color:#93a0ad;font:800 13.5px Tahoma,Arial,sans-serif"><span class="catalog-spinner" aria-hidden="true"></span>بيتم تحميل المنتجات…</div>');
    observeCloudImages();
    if (offersSection && offersGrid) {
      const activeOffers = products.filter(function(item) {
        if (!item || item.hiddenFromStore === true || item.availability === "unavailable") return false;
        return productPricing(item).percent > 0;
      }).sort(function(a,b) {
        return productPricing(b).percent - productPricing(a).percent;
      }).slice(0,4);
      offersSection.hidden = activeOffers.length === 0;
      offersGrid.innerHTML = activeOffers.map(function(item) {
        const name = cleanProductName(item.name);
        const pricing = productPricing(item);
        const detailUrl = "/product?id=" + encodeURIComponent(String(item.id));
        const visual = item.image
          ? '<img src="' + escapeHtml(item.image) + '" alt="' + escapeHtml(name) + '" width="300" height="300" loading="lazy" decoding="async">'
          : getProductImageId(item)
            ? '<img src="' + escapeHtml(cloudImageSrc(getProductImageId(item))) + '" data-cloud-image="' + escapeHtml(getProductImageId(item)) + '" alt="' + escapeHtml(name) + '" width="300" height="300" loading="lazy">'
            : '<span class="product-placeholder" aria-hidden="true">' + escapeHtml(item.icon || "🔧") + '</span>';
        const timer = pricing.endsAt ? '<div class="product-offer-countdown home-offer-countdown" data-offer-end="' + pricing.endsAt + '"><div class="offer-countdown-heading"><span>⏳ ينتهي العرض خلال</span><b>عرض محدود</b></div><div class="offer-countdown-units"><span><strong data-time-unit="days">00</strong><small>يوم</small></span><span><strong data-time-unit="hours">00</strong><small>ساعة</small></span><span><strong data-time-unit="minutes">00</strong><small>دقيقة</small></span><span><strong data-time-unit="seconds">00</strong><small>ثانية</small></span></div></div>' : '';
        return '<article class="product-card home-offer-card"><a class="product-visual product-open-link" href="' + detailUrl + '">' + visual + '<em class="product-discount">خصم ' + arabicDigits(pricing.percent) + '٪</em></a><div class="product-info"><span class="product-category">' + escapeHtml(displayBrand(productBrand(item)) || item.cat || "منتجات") + '</span><h3 class="product-name"><a class="product-name-link" href="' + detailUrl + '">' + escapeHtml(name) + '</a></h3><span class="product-price"><strong>' + escapeHtml(money(pricing.current)) + '</strong><del>' + escapeHtml(money(pricing.base)) + '</del></span>' + timer + '<a class="button-primary home-offer-cta" href="' + detailUrl + '">اكتشف العرض الآن ←</a></div></article>';
      }).join("");
      observeCloudImages();
    }
    hasMoreProducts = shown.length < filtered.length;
    const remaining = Math.max(0, filtered.length - shown.length);
    resultsCount.textContent = filtered.length
      ? "عرض " + arabicDigits(shown.length) + " من " + arabicDigits(filtered.length) + " منتج"
      : "";
    if (moreWrap && moreButton && moreNote) {
      const listing = !isHomePage;
      moreWrap.hidden = !listing || filtered.length === 0 || remaining === 0;
      if (!moreWrap.hidden) {
        moreButton.disabled = false;
        moreButton.innerHTML = 'عرض المزيد <small>(' + arabicDigits(Math.min(pageSize, remaining)) + ' منتج)</small>';
        moreNote.innerHTML = 'باقي <b>' + arabicDigits(remaining) + '</b> منتج في ' + arabicDigits(Math.max(1, Math.ceil(remaining / pageSize))) + ' صفحة';
      }
    }
    isLoadingMore = false;
    if (filterBar) filterBar.querySelectorAll("[data-category]").forEach(function (button) {
      button.classList.toggle("active", button.dataset.category === activeCategory);
    });
  }
  syncActiveBrandHeading();
  function setCartBadge(element, count) {
    if (!element) return;
    const empty = !(Number(count) > 0);
    const text = String(count);
    if (element.textContent !== text) element.textContent = text;
    element.hidden = empty;
    element.setAttribute("data-empty", empty ? "1" : "0");
  }

  /* زر السلة العائم على الموبايل: هو المدخل الوحيد للسلة على الموبايل — أيقونة الهيدر
     وتبويب السلة في الشريط السفلي بيتخفوا على نفس العرض، فالسلة مش بتتكرر في الشاشة. */
  function syncFloatingCart(count, totalText) {
    var btn = document.getElementById("floatingHomeCart");
    if (!btn) return;
    /* الأنماط inline بـ !important لأن قاعدة الموقع للزر ده أقوى من أي كلاس بنضيفه. */
    var pin = function (prop, value) { btn.style.setProperty(prop, value, "important"); };
    var phone = window.matchMedia("(max-width: 700px)").matches;
    if (phone) {
      pin("position", "fixed");
      pin("right", "12px");
      pin("bottom", "calc(80px + env(safe-area-inset-bottom, 0px))");
      pin("width", count > 0 && totalText ? "auto" : "52px");
      pin("min-width", count > 0 && totalText ? "112px" : "52px");
      pin("max-width", "none");
      pin("overflow", "visible");
      pin("font-size", "13px");
      pin("line-height", "1");
      pin("white-space", "nowrap");
      pin("height", "52px");
      pin("min-width", "52px");
      pin("border-radius", "999px");
      pin("display", count > 0 ? "inline-flex" : "none");
      pin("align-items", "center");
      pin("justify-content", "center");
      pin("gap", "9px");
      pin("padding", "0 15px");
      pin("background", "#c8101e");
      pin("z-index", "10058");
      /* الثيم بيخفي الزر ده بأنماط !important، فلازم يتثبت هو كمان. */
      pin("opacity", count > 0 ? "1" : "0");
      pin("visibility", count > 0 ? "visible" : "hidden");
      pin("pointer-events", count > 0 ? "auto" : "none");
    } else {
      ["position", "right", "bottom", "width", "height", "min-width", "max-width", "overflow", "font-size", "line-height", "white-space", "border-radius", "display", "align-items", "justify-content", "gap", "padding", "background", "z-index", "opacity", "visibility", "pointer-events"].forEach(function (prop) { btn.style.removeProperty(prop); });
    }
    /* المحتوى بيتبني هنا بأنماط inline، لأن ثيم الموقع بيصفّر خط الزر ده ويقفل أي كلاس جوّاه. */
    if (btn.dataset.fhcBuilt !== "1" || btn.dataset.fhcCount !== String(count) || btn.dataset.fhcTotal !== String(totalText || "")) {
      btn.dataset.fhcBuilt = "1";
      btn.dataset.fhcCount = String(count);
      btn.dataset.fhcTotal = String(totalText || "");
      var wrap = "display:inline-flex!important;align-items:center!important;gap:9px!important;font:900 13px/1 Cairo,Arial,sans-serif!important;color:#fff!important;white-space:nowrap!important;font-size:13px!important";
      var badgeStyle = "position:absolute!important;top:-9px!important;right:-10px!important;min-width:17px!important;height:17px!important;padding:0 4px!important;border-radius:99px!important;background:#fff!important;color:#c8101e!important;font:900 10px/17px Arial,sans-serif!important;font-size:10px!important;text-align:center!important";
      btn.innerHTML = '<span style="' + wrap + '">' +
        '<span style="position:relative!important;display:inline-flex!important">' +
          '<svg viewBox="0 0 24 24" aria-hidden="true" style="width:22px!important;height:22px!important;stroke:#fff!important;fill:none!important;stroke-width:1.9!important;stroke-linecap:round!important;stroke-linejoin:round!important"><path d="M3 4h2l2.2 11.2a2 2 0 0 0 2 1.6h8.6a2 2 0 0 0 2-1.6L21 8H6M10 21a1 1 0 1 0 0-2 1 1 0 0 0 0 2ZM18 21a1 1 0 1 0 0-2 1 1 0 0 0 0 2Z"/></svg>' +
          (count > 0 ? '<b style="' + badgeStyle + '">' + arabicDigits(count) + '</b>' : "") +
        '</span>' +
        (count > 0 && totalText ? '<span style="font:900 13px/1 Cairo,Arial,sans-serif!important;font-size:13px!important;color:#fff!important">' + escapeHtml(totalText) + '</span>' : "") +
      '</span>';
    }
    var badge = document.getElementById("floatingHomeCartCount");
    if (badge) { badge.hidden = true; }
    btn.setAttribute("data-empty", count > 0 ? "0" : "1");
    btn.setAttribute("aria-label", count > 0 ? "سلة المشتريات — " + arabicDigits(count) + " قطعة" : "سلة المشتريات");
  }
  function renderCart(skipPersist) {
    // إزالة أي معرّفات قديمة/روابط منتجات لم تعد موجودة من السلة بعد تحميل الكتالوج.
    // لا ننظف السلة عندما تكون قائمة المنتجات فارغة مؤقتًا أثناء بدء تحميل الصفحة.
    if (products.length) {
      const validIds = new Set();
      products.forEach(function (item) {
        validIds.add(String(item.id));
        if (item._docId !== undefined && item._docId !== null) validIds.add(String(item._docId));
      });
      const before = cart.length;
      cart = cart.filter(function (line) { return validIds.has(String(line.id)); });
      if (cart.length !== before) skipPersist = false;
    }
    /* Stock can drop after something is already in the cart. The line is brought down to
       what is actually available, and the shopper is told which product and to what. */
    if (products.length) {
      const trimmed = [];
      cart.forEach(function (line) {
        const item = products.find(function (entry) {
          return String(entry.id) === String(line.id) || (entry._docId !== undefined && String(entry._docId) === String(line.id));
        });
        if (!item || !Number.isInteger(item.stock) || item.stock < 0) return;
        if (line.qty > item.stock) { line.qty = item.stock; trimmed.push(cleanProductName(item.name) + " — " + item.stock); }
      });
      if (trimmed.length) {
        skipPersist = false;
        cart = cart.filter(function (line) { return line.qty > 0; });
        try {
          if (window.__dawlyStockTrim !== trimmed.join("|")) {
            window.__dawlyStockTrim = trimmed.join("|");
            alert("المخزون قل: ظبطنا الكمية على المتاح — " + trimmed.join("، "));
          }
        } catch (error) {}
      }
    }
    // Capture the active price for restored cart lines once product data is available.
    cart.forEach(function(line) {
      if (Number(line.unitPrice) > 0) return;
      const item = products.find(function(entry) {
        return String(entry.id) === String(line.id) || (entry._docId !== undefined && String(entry._docId) === String(line.id));
      });
      if (!item) return;
      const captured = productPricing(item);
      line.unitBasePrice = captured.base;
      line.unitPrice = captured.current;
      line.discountPercent = captured.percent;
      line.priceCapturedAt = Date.now();
      skipPersist = false;
    });
    if (!skipPersist) persistCart();
    const count = cart.reduce(function (sum, line) { return sum + line.qty; }, 0);
    /* An empty cart shows no badge at all, the same rule the home header uses.
       The badge is a red pill on top of the cart icon, so a lone «0» reads as a count
       that is wrong rather than as an empty cart. */
    setCartBadge(cartCount, count);
    setCartBadge(document.getElementById("floatingHomeCartCount"), count);
    setCartBadge(document.getElementById("dawlyDockCartCount"), count);
    [].forEach.call(document.querySelectorAll(".qs-badge"), function (badge) { setCartBadge(badge, count); });
    checkout.disabled = count === 0;
    const quickbar = document.getElementById("cartQuickbar");
    if (quickbar && count === 0) { hideCartQuickbar(); }
    const continueButton = document.getElementById("continueCheckout");
    if (continueButton) continueButton.disabled = count === 0;
    cartItems.innerHTML = cart.length ? cart.map(function (line) {
      const item = products.find(function (entry) { return String(entry.id) === String(line.id); });
      if (!item) {
        return '<div class="cart-row"><div><strong>منتج محفوظ في السلة</strong><small>تعذر تحميل بيانات المنتج. حدّث صفحة المنتجات ثم أعد فتح السلة.</small><div class="quantity"><span>الكمية: ' + line.qty + '</span></div></div><button class="remove-item" type="button" data-remove="' + escapeHtml(line.id) + '">حذف</button></div>';
      }
      const itemPricing = cartLinePricing(item, line);
      const price = itemPricing.current;
      const cartPriceHtml = itemPricing.percent > 0
        ? '<small class="cart-original-price" style="display:block;color:#747b84;text-decoration:line-through;font-weight:700">قبل الخصم: ' + escapeHtml(money(itemPricing.base)) + '</small><strong class="cart-current-price" style="display:block;color:#b70e1b;font-size:15px;font-weight:1000">بعد الخصم: ' + escapeHtml(money(price)) + '</strong><span class="cart-discount-badge" style="display:inline-block;margin:3px 0 5px;padding:3px 8px;border-radius:7px;background:#fff0f1;color:#b70e1b;font-size:12px;font-weight:1000">خصم ' + arabicDigits(itemPricing.percent) + '٪</span>'
        : '<small class="cart-regular-price">' + escapeHtml(price === null ? "السعر عند الاستفسار" : formatPrice(item.price)) + '</small>';
      const lineTotal = price === null ? "" : '<small class="cart-line-total">مجموع هذا المنتج: ' + escapeHtml(money(price * line.qty)) + '</small>' +
        (itemPricing.percent > 0 ? '<small class="cart-line-saving" style="display:block;color:#16834a;font-weight:900">وفرت ' + escapeHtml(money((itemPricing.base - price) * line.qty)) + '</small>' : '');
      const cartDescription = cleanProductCopy(item.desc || item.description || item.details || item.specs || item.title || "");
      const cartDetails = cartDescription ? '<button class="cart-details-toggle" type="button" data-cart-details aria-expanded="false">عرض التفاصيل الفنية <span aria-hidden="true">＋</span></button><small class="cart-product-description" hidden><b>التفاصيل: </b>' + escapeHtml(cartDescription.length > 260 ? cartDescription.slice(0,257) + "…" : cartDescription) + '</small>' : '';
      const cartImage = item.image
        ? '<img src="' + escapeHtml(item.image) + '" alt="" width="80" height="80" loading="lazy" decoding="async">'
        : getProductImageId(item)
          ? '<img src="' + escapeHtml(cloudImageSrc(getProductImageId(item))) + '" data-cart-image="' + escapeHtml(getProductImageId(item)) + '" alt="" width="80" height="80" loading="lazy" decoding="async">'
          : '<span aria-hidden="true">🔧</span>';
      return '<div class="cart-row"><div class="cart-product-main"><div class="cart-product-thumb">' + cartImage + '</div><div class="cart-product-copy"><strong>' + escapeHtml(cleanProductName(item.name)) + '</strong>' + cartDetails + cartPriceHtml + lineTotal +
        '<div class="quantity"><button type="button" data-qty="' + escapeHtml(item.id) + '" data-delta="-1" aria-label="تقليل الكمية">−</button><span>' + line.qty + '</span><button type="button" data-qty="' + escapeHtml(item.id) + '" data-delta="1" aria-label="زيادة الكمية">+</button></div></div></div>' +
        '<button class="remove-item" type="button" data-remove="' + escapeHtml(item.id) + '">حذف</button></div>';
    }).join("") : '<div class="empty-cart">السلة فارغة حاليًا</div>';
    if (cart.length > 1) {
      cartItems.insertAdjacentHTML("afterbegin",
        '<div class="cart-clear-actions"><button type="button" data-clear-cart style="display:block;width:100%;margin:0 0 12px;padding:11px 14px;border:1px solid #d71920;border-radius:10px;background:#fff;color:#c8101e;font-family:inherit;font-size:14px;font-weight:900;cursor:pointer">مسح السلة بالكامل</button></div>'
      );
    }
    cartItems.querySelectorAll("img[data-cart-image]").forEach(function (image) {
      if (typeof window.DAWLY_LOAD_PRODUCT_IMAGE !== "function") return;
      window.DAWLY_LOAD_PRODUCT_IMAGE(image.dataset.cartImage).then(function (url) {
        if (url && image.isConnected) image.src = url;
        else if (image.isConnected) image.closest(".cart-product-thumb").classList.add("no-image");
      }).catch(function () {
        if (image.isConnected) image.closest(".cart-product-thumb").classList.add("no-image");
      });
    });
    const totalBox = document.getElementById("cartTotal");
    const pricing = cartPricing();
    syncFloatingCart(count, pricing.pricedCount ? money(pricing.total) : "");
    const summary = '<div class="cart-summary-count"><span>عدد المنتجات: <strong>' + pricing.itemCount + '</strong></span><span>إجمالي القطع: <strong>' + count + '</strong></span></div>';
    const codeNote = pricing.discountKind === "auto" && pricing.code
      ? "الخصم التلقائى أعلى من كود " + escapeHtml(pricing.code) + " — الكود مش مطبق."
      : pricing.discountKind === "code"
        ? "الكود " + escapeHtml(pricing.code) + " مطبق — خصم " + escapeHtml(money(pricing.discountAmount))
        : "";
    const codeBlock = '<div class="cart-code">' +
      '<label class="cart-code-label" for="cartCode">كود الخصم</label>' +
      '<div class="cart-code-row"><input class="cart-code-input" id="cartCode" type="text" autocomplete="off" placeholder="اكتب الكود" spellcheck="false" style="background:#12161b!important;color:#f2f5f8!important;-webkit-text-fill-color:#f2f5f8!important;caret-color:#f2f5f8!important;border:1px solid #2a333d!important" value="' + escapeHtml(appliedCode ? appliedCode.code : "") + '">' +
      '<button class="cart-code-apply" id="applyCode" type="button">تطبيق</button></div>' +
      '<p class="cart-code-msg" id="cartCodeMsg">' + codeNote + '</p></div>';
    const codeRow = pricing.discountKind === "code"
      ? '<div class="cart-total-row"><span>خصم كود ' + escapeHtml(pricing.code) + '</span><strong>- ' + escapeHtml(money(pricing.discountAmount)) + '</strong></div>'
      : "";
    /* السطر اللى العميل بيشوفه لما الخصم التلقائى هو اللى اشتغل */
    const autoRow = pricing.discountKind === "auto"
      ? '<div class="cart-total-row cart-auto-discount"><span>خصم تلقائى' + (pricing.autoPercent > 0 ? " " + arabicDigits(pricing.autoPercent) + "٪" : "") + '</span><strong>- ' + escapeHtml(money(pricing.discountAmount)) + '</strong></div>'
      : "";
    const discountRows = codeRow + autoRow;
    /* سعر الشحن بتحدده شركة الشحن مش المتجر، فالسطر بيقول الحقيقة دي على طول
       والإجمالي بيفضل إجمالي المنتجات بس. */
    const shippingRow = '<div class="cart-total-row cart-shipping"><span>الشحن</span><strong>يتحدد عند التواصل</strong></div>';
    if (!count) {
      totalBox.innerHTML = "";
    } else if (pricing.pricedCount === pricing.itemCount) {
      const totalRowStyle = 'display:grid!important;grid-template-columns:minmax(0,1fr) auto!important;align-items:center!important;justify-content:stretch!important;gap:12px!important;width:100%!important;direction:rtl!important;padding:7px 0!important;min-height:38px!important;';
      const totalValueStyle = 'display:block!important;visibility:visible!important;opacity:1!important;white-space:nowrap!important;text-align:left!important;font-size:clamp(15px,4vw,20px)!important;line-height:1.35!important;';
      totalBox.innerHTML = codeBlock + discountRows + summary +
        (pricing.savings > 0 ? '<div class="cart-total-row cart-before-discount" style="' + totalRowStyle + '"><span>الإجمالي قبل الخصم</span><strong style="' + totalValueStyle + 'text-decoration:line-through!important;color:#98a3ae!important">' + escapeHtml(money(pricing.originalTotal)) + '</strong></div>' : '') +
        shippingRow +
        '<div class="cart-total-row' + (pricing.savings > 0 ? " cart-after-discount" : "") + '" style="' + totalRowStyle + '"><span>' + (pricing.savings > 0 ? "الإجمالي بعد الخصم" : "الإجمالي") + '</span><strong style="' + totalValueStyle + 'color:#eef1f4!important">' + escapeHtml(money(pricing.total)) + '</strong></div>' +
        (pricing.savings > 0 ? '<div class="cart-savings-total" style="display:block!important;visibility:visible!important;margin-top:8px;padding:10px 12px;border-radius:10px;background:#eaf8ef;color:#147a3e;font-weight:900">إجمالي التوفير: ' + escapeHtml(money(pricing.savings)) + '</div>' : '');
    } else if (pricing.pricedCount) {
      totalBox.innerHTML = codeBlock + discountRows + summary + shippingRow + '<div class="cart-total-row"><span>مجموع المنتجات المسعّرة</span><strong>' + escapeHtml(money(pricing.total)) + '</strong></div><small>يوجد منتج سعره عند الاستفسار؛ يتحدد الإجمالي بعد تأكيد سعره.</small>';
    } else {
      totalBox.innerHTML = codeBlock + summary + '<div class="cart-total-row"><span>الإجمالي</span><strong>بعد تأكيد الأسعار</strong></div>';
    }
    if (count) {
      var depositText = pricing.pricedCount === pricing.itemCount
        ? money(Math.ceil(pricing.total / 2))
        : pricing.pricedCount
          ? money(Math.ceil(pricing.total / 2)) + " + باقي المنتجات بعد تأكيد سعرها"
          : "يتحدد بعد تأكيد الأسعار";
      totalBox.innerHTML += '<div class="cart-total-row cart-deposit" style="display:grid!important;grid-template-columns:minmax(0,1fr) auto!important;align-items:center!important;gap:12px!important;width:100%!important;direction:rtl!important;padding:7px 0!important"><span>مقدم تأكيد الطلب 50%</span><strong style="white-space:nowrap!important;text-align:left!important;color:#3ddc84!important">' + escapeHtml(depositText) + '</strong></div>' +
        (pricing.pricedCount === pricing.itemCount ? '<div class="cart-total-row cart-remaining" style="display:grid!important;grid-template-columns:minmax(0,1fr) auto!important;align-items:center!important;gap:12px!important;width:100%!important;direction:rtl!important;padding:7px 0!important"><span>المتبقي عند الاستلام</span><strong style="white-space:nowrap!important;text-align:left!important">' + escapeHtml(money(pricing.total - Math.ceil(pricing.total / 2))) + '</strong></div>' : '') +
        '<div class="cart-pay-box" style="margin-top:8px;padding:10px 12px;border:1px solid #2a333d;border-radius:10px;line-height:1.8">لتأكيد الطلب حوّل المقدم على:' +
        '<div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin-top:4px"><span>إنستا باي: <b dir="ltr">01024787222</b></span><button type="button" class="cart-copy-pay" onclick="navigator.clipboard&&navigator.clipboard.writeText(\'01024787222\');this.textContent=\'اتنسخ ✓\'" style="margin-inline-start:6px;padding:4px 12px;border:0;border-radius:8px;background:#16834a;color:#fff;font-family:inherit;font-weight:900;cursor:pointer">نسخ الرقم</button><a href="https://ipn.eg/S/ycnae3087/instapay/3ZGhaU" target="_blank" rel="noopener" style="margin-inline-start:6px;padding:4px 12px;border-radius:8px;background:#5b2d8e;color:#fff;font-family:inherit;font-weight:900;text-decoration:none">ادفع إنستا باي</a></div>' +
        '<div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin-top:4px"><span>فودافون كاش: <b dir="ltr">01024097414</b></span><button type="button" class="cart-copy-pay" onclick="navigator.clipboard&&navigator.clipboard.writeText(\'01024097414\');this.textContent=\'اتنسخ ✓\'" style="margin-inline-start:6px;padding:4px 12px;border:0;border-radius:8px;background:#16834a;color:#fff;font-family:inherit;font-weight:900;cursor:pointer">نسخ الرقم</button><a href="http://vf.eg/vfcash?id=mt&qrId=Jv7yf5" target="_blank" rel="noopener" style="margin-inline-start:6px;padding:4px 12px;border-radius:8px;background:#e60000;color:#fff;font-family:inherit;font-weight:900;text-decoration:none">ادفع فودافون كاش</a></div>' +
        '<small style="display:block;margin-top:4px">الترتيب: ١) حوّل المقدم ٢) ارفع صورة التحويل ٣) أكّد الطلب على واتساب.</small></div>';
    }
  }

  window.addEventListener("dawly:governorate-change", function () { renderCart(); });
  if (window.DawlyShipping) {
    try { window.DawlyShipping.ensureSelect(); window.DawlyShipping.load().then(function () { renderCart(); }); } catch (_) {}
  }

  /* «تطبيق» على الكود بيسأل السيرفر بتاع المتجر، فالإجابة هي إجابة المتجر: كود موقوف أو منتهي
     أو خلص استخدامه أو أقل من الحد الأدنى بيقول كده وما بيضيفش حاجة. */
  async function applyCartCode() {
    const input = document.getElementById("cartCode");
    const code = String(input ? input.value : "").trim().toUpperCase();
    const say = function (text, bad) {
      const node = document.getElementById("cartCodeMsg");
      if (!node) return;
      node.textContent = text || "";
      node.className = "cart-code-msg" + (bad ? " is-err" : "");
    };
    if (!code) { rememberCode(null); renderCartAndProductCards(); return; }
    const subtotal = cartPricing().productsTotal;
    try {
      /* One call when he applies the code; the answer is kept for the session, so pressing
         «تطبيق» twice or reopening the cart never asks the function again. */
      const cacheKey = "dawly_code_" + code + "_" + Math.round(Number(subtotal) || 0);
      let response;
      try {
        const stored = sessionStorage.getItem(cacheKey);
        if (stored) response = new Response(stored, { status: 200, headers: { "content-type": "application/json" } });
      } catch (e) {}
      if (!response) {
        response = await fetch("/api/discount-code?code=" + encodeURIComponent(code) + "&subtotal=" + encodeURIComponent(subtotal), { headers: { accept: "application/json" } });
        if (response.ok) {
          try { const bodyText = await response.clone().text(); sessionStorage.setItem(cacheKey, bodyText); } catch (e) {}
        }
      }
      const result = await response.json().catch(function () { return {}; });
      if (result && result.ok) {
        rememberCode({ code: result.code, kind: result.kind, value: result.value });
        renderCartAndProductCards();
        return;
      }
      rememberCode(null);
      renderCartAndProductCards();
      const reasons = {
        unknown: "الكود ده مش موجود.",
        expired: "الكود ده انتهت صلاحيته.",
        off: "الكود ده موقوف.",
        "used-up": "الكود ده وصل لحد الاستخدام.",
        min: "الكود ده لأوردر " + (result && result.minOrder ? money(result.minOrder) + " ج.م" : "أكبر") + " وأكثر.",
        empty: "اكتب الكود الأول."
      };
      say(reasons[result && result.reason] || "الكود مش صالح.", true);
    } catch (_) {
      say("تعذر التحقق من الكود دلوقتي.", true);
    }
  }

  function renderCartAndProductCards(skipPersist) {
    renderCart(skipPersist);
    renderProducts();
    renderHomeShelves();
  }

  // مزامنة التغييرات بين تبويبات الموقع المفتوحة على نفس المتصفح فقط.
  window.addEventListener("storage", function(event) {
    if (event.key !== cartStorageKey || event.newValue == null) return;
    try {
      cart = normalizeCart(JSON.parse(event.newValue));
      renderCartAndProductCards(true);
    } catch (error) {}
  });

  window.addEventListener("dawly-catalog-ready", function () {
    observeCloudImages();
  });

  window.addEventListener("dawly-product-image-loader-ready", function () {
    observeCloudImages();
  });
  window.addEventListener("load", function () {
    [1200, 4000, 9000].forEach(function (delay) {
      window.setTimeout(function () { observeCloudImages(); }, delay);
    });
  });

  let cloudResweepTimer = 0;
  function scheduleCloudResweep() {
    if (cloudResweepTimer) return;
    cloudResweepTimer = window.setTimeout(function () {
      cloudResweepTimer = 0;
      observeCloudImages();
    }, 250);
  }
  window.addEventListener("scroll", scheduleCloudResweep, {passive:true});
  window.addEventListener("resize", scheduleCloudResweep, {passive:true});
  window.addEventListener("dawly-products-updated", function (event) {
    if (!Array.isArray(event.detail)) return;
    products = event.detail;
    catalogReady = products.length > 0;
    updatePriceSortVisibility();
    productSearchCache = new WeakMap();
    drawCategories();
    renderBrandAvailability();
    renderCartAndProductCards();
  });
  function scrollToFilteredProductStart() {
    // Wait for the category menu to close and the filtered cards to finish laying out.
    requestAnimationFrame(function () {
      requestAnimationFrame(function () {
        window.setTimeout(function () {
          const productGrid = document.getElementById("productGrid");
          if (!productGrid) return;
          // Keep the first product row below any header/navigation that remains fixed.
          let stickyBottom = 0;
          document.querySelectorAll("header, nav, .masthead, .main-nav, .mobile-header").forEach(function (element) {
            const style = window.getComputedStyle(element);
            const rect = element.getBoundingClientRect();
            if ((style.position === "fixed" || style.position === "sticky") && rect.top <= 2 && rect.bottom > 0) {
              stickyBottom = Math.max(stickyBottom, rect.bottom);
            }
          });
          const targetTop = productGrid.getBoundingClientRect().top + window.pageYOffset - stickyBottom - 14;
          window.scrollTo({ top: Math.max(0, targetTop), behavior: "smooth" });
        }, 220);
      });
    });
  }

  // Direct mobile category-menu handler: keep taps reliable on touch browsers.
  if (mobileMenuCategories) {
    mobileMenuCategories.addEventListener("click", function (event) {
      const button = event.target.closest("button[data-category]");
      if (!button || !mobileMenuCategories.contains(button)) return;
      event.preventDefault();
      event.stopPropagation();
      activeCategory = button.dataset.category || "الكل";
      visibleProductCount = pageSize;
      syncCategorySelection();
      syncCatalogURL();
      renderProducts();
      setMobileMenu(false);
      scrollToFilteredProductStart();
    });
  }

  var quickbarTimer = null;
  /* الشريط السفلي على الموبايل: بيقول إيه اللي اتضاف، وكام حاجة في السلة، والإجمالي، وفيه طريقين
     واضحين — «السلة» تفتح الدرج، و«إتمام الطلب» تروح على بيانات التوصيل. شريط واحد بس، بيتحدث
     في مكانه مهما أضاف ورا بعضه، وبيقعد ثواني وبيختفي لوحده أو لما يدوس في أي حتة تانية. */
  function quickbarMarkup(line) {
    const pricing = cartPricing();
    const count = cart.reduce(function (sum, entry) { return sum + (Number(entry.qty) || 0); }, 0);
    const total = pricing.pricedCount ? money(pricing.total) : "";
    const picture = line && line.image
      ? '<img src="' + escapeHtml(line.image) + '" alt="" style="width:36px;height:36px;border-radius:9px;object-fit:cover;background:#11161b;flex:0 0 auto">'
      : "";
    return picture +
      '<span class="cart-quickbar-copy" style="flex:1 1 auto;min-width:0;overflow:hidden">' +
        '<strong style="display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:12.5px;line-height:1.35">' + escapeHtml(line && line.name ? line.name : "اتضاف للسلة") + "</strong>" +
        "<span style='display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:11px;line-height:1.3'>" + arabicDigits(count) + " في السلة" + (total ? " · " + total : "") + "</span>" +
      "</span>" +
      '<button type="button" data-qb-checkout style="flex:0 0 auto;background:#16834a!important;padding:8px 10px!important;font-size:11.5px!important">إتمام الطلب</button>' +
      '<button type="button" data-qb-close aria-label="إغلاق الشريط" style="flex:0 0 auto;background:transparent!important;border:1px solid #384553!important;padding:6px 8px!important;font-size:11px!important">✕</button>';
  }
  function pulseFloatingCart() {
    var btn = document.getElementById("floatingHomeCart");
    if (!btn) return;
    btn.classList.remove("fhc-pulse");
    void btn.offsetWidth;
    btn.classList.add("fhc-pulse");
    clearTimeout(btn._pulseH);
    btn._pulseH = setTimeout(function () { btn.classList.remove("fhc-pulse"); }, 650);
  }
  function showCartQuickbar(line) {
    /* على الموبايل مفيش شريط تأكيد: الزر العائم هو السلة الوحيدة، وبنبضته بيبان إن الحاجة اتضافت. */
    if (window.matchMedia("(max-width: 700px)").matches) { pulseFloatingCart(); return; }
    var bar = document.getElementById("cartQuickbar");
    if (!bar) return;
    if (typeof line === "string") line = { name: line };
    bar.innerHTML = quickbarMarkup(line);
    /* The site's own pill rule for #cartQuickbar is !important, so these have to be too:
       the bar sits above the app dock and the WhatsApp button instead of under them. */
    var phone = window.matchMedia("(max-width: 700px)").matches;
    /* الشريط بيقف فوق الأزرار العايمة (واتساب وغيره) وفوق شريط التنقل السفلي */
    var bottomInset = 96;
    var fab = document.getElementById("fabWrap");
    if (phone && fab) {
      var fr = fab.getBoundingClientRect();
      if (fr.width && fr.height && fr.bottom > window.innerHeight - 200) {
        bottomInset = Math.round(window.innerHeight - fr.top + 10);
      }
    }
    bar.style.setProperty("bottom", phone ? "calc(" + bottomInset + "px + env(safe-area-inset-bottom))" : "20px", "important");
    bar.style.setProperty("left", phone ? "12px" : "auto", "important");
    bar.style.setProperty("right", phone ? "12px" : "24px", "important");
    bar.style.setProperty("transform", "none", "important");
    bar.style.setProperty("width", phone ? "auto" : "min(420px, calc(100vw - 48px))", "important");
    bar.style.setProperty("max-width", "none", "important");
    bar.style.setProperty("border-radius", "14px", "important");
    bar.style.setProperty("background", "#202832", "important");
    bar.style.setProperty("border", "1px solid #384553", "important");
    bar.style.setProperty("color", "#fff", "important");
    bar.style.setProperty("padding", "8px 10px", "important");
    bar.style.setProperty("gap", "6px", "important");
    bar.style.setProperty("justify-content", "space-between", "important");
    bar.style.setProperty("flex-wrap", "nowrap", "important");
    bar.style.setProperty("align-items", "center", "important");
    bar.hidden = false;
    document.body.classList.add("has-quickbar");
    requestAnimationFrame(function () { bar.classList.add("is-visible"); });
    if (quickbarTimer) clearTimeout(quickbarTimer);
    quickbarTimer = setTimeout(hideCartQuickbar, 6000);
  }
  function hideCartQuickbar() {
    var bar = document.getElementById("cartQuickbar");
    if (quickbarTimer) { clearTimeout(quickbarTimer); quickbarTimer = null; }
    document.body.classList.remove("has-quickbar");
    if (!bar) return;
    bar.classList.remove("is-visible");
    setTimeout(function () {
      if (!bar.classList.contains("is-visible")) {
        bar.hidden = true;
        var pricing = cartPricing();
        var count = cart.reduce(function (sum, entry) { return sum + (Number(entry.qty) || 0); }, 0);
        syncFloatingCart(count, pricing.pricedCount ? money(pricing.total) : "");
      }
    }, 300);
  }
  /* One listener for the whole bar: «السلة», «إتمام الطلب», الإغلاق، والدوس بره بيخفيها. */
  document.addEventListener("click", function (event) {
    var bar = document.getElementById("cartQuickbar");
    if (!bar || bar.hidden || !bar.classList.contains("is-visible")) return;
    if (event.target.closest("[data-qb-close]")) { hideCartQuickbar(); return; }
    if (event.target.closest("[data-qb-checkout]")) {
      hideCartQuickbar();
      setCheckoutStep("details");
      setDrawer(true);
      return;
    }
    /* الشريط نفسه بيفتح السلة: مفيش زرار «السلة» جواه، عشان السلة متبقاش ظاهرة مرتين. */
    if (event.target.closest("#cartQuickbar")) { hideCartQuickbar(); setCheckoutStep("review"); setDrawer(true); return; }
    /* الضغط على «أضف للسلة» نفسه مش «دوسة بره»: الشريط بيتحدث مكان ما هو. */
    if (event.target.closest("[data-add], .padd, [data-quick-add], #openCart")) return;
    hideCartQuickbar();
  });

  function openDrawerAfterAdd() {
    if (typeof setDrawer === "function") { setDrawer(true); return; }
    const opener = document.getElementById("openCart") || document.getElementById("cartBtn") || document.getElementById("floatingHomeCart");
    if (opener) opener.click();
  }
  function addToCart(id) {
    pendingOrder = null;
    const item = products.find(function (entry) { return String(entry.id) === String(id); });
    if (!item) return;
    /* «غير متاح» and «سعر عند الاستفسار» are both answers a cart line cannot carry: the
       first must not be ordered at all, the second must not be ordered at a price nobody
       agreed to. Both stop here, before any line is written. */
    if (item.availability === "unavailable") {
      alert("المنتج «" + cleanProductName(item.name) + "» غير متاح حاليًا، مش بيتقبل طلب دلوقتي.");
      return;
    }
    if (productPricing(item).current === null) {
      alert("سعر «" + cleanProductName(item.name) + "» عند الاستفسار. اطلبه بالتواصل معانا وهنأكدلك السعر.");
      window.location.href = "/product?id=" + encodeURIComponent(String(item.id));
      return;
    }
    if (Number.isInteger(item.stock) && item.stock >= 0 && item.stock === 0) {
      alert("هذا المنتج غير متاح حاليًا لأنه نفد من المخزون.");
      return;
    }
    const line = cart.find(function (entry) { return String(entry.id) === String(id); });
    if (line) {
      if (Number.isInteger(item.stock) && item.stock >= 0 && line.qty >= item.stock) {
        alert("المتاح من «" + cleanProductName(item.name) + "» " + item.stock + " بس.");
        return;
      }
      if (!(Number(line.unitPrice) > 0)) {
        const captured = productPricing(item);
        line.unitBasePrice = captured.base;
        line.unitPrice = captured.current;
        line.discountPercent = captured.percent;
        line.priceCapturedAt = Date.now();
      }
      line.qty += 1;
    } else {
      const captured = productPricing(item);
      cart.push({id:id,qty:1,unitBasePrice:captured.base,unitPrice:captured.current,discountPercent:captured.percent,priceCapturedAt:Date.now()});
    }
    renderCartAndProductCards();
    if (typeof window.DAWLY_TRACK_CONVERSION === "function") {
      window.DAWLY_TRACK_CONVERSION("add_to_cart", {productId:String(item.id),productName:item.name,brand:productBrand(item),itemCount:1});
    }
    // Keep the catalog visible after adding; the cart opens only when the shopper taps its button.
    setDrawer(false);
    showCartQuickbar({ name: cleanProductName(item.name), image: item.image || (getProductImageId(item) ? cloudImageSrc(getProductImageId(item)) : "") });
  }

  /* A bundle («عادة ما يتم شراؤها معًا») is just several lines added at once: every line goes
     through addToCart, so the cart stays the only place a total or a discount is decided. */
  function addBundleToCart(ids) {
    const list = Array.isArray(ids) ? ids.map(String).filter(Boolean) : [];
    if (!list.length) return [];
    const before = cart.map(function (line) { return String(line.id) + ":" + line.qty; }).join(",");
    list.forEach(function (id) { addToCart(id); });
    const after = cart.map(function (line) { return String(line.id) + ":" + line.qty; }).join(",");
    if (after !== before) showCartQuickbar(list.length > 1 ? "المنتجات المختارة" : "");
    return list;
  }
  window.DAWLY_ADD_BUNDLE_TO_CART = addBundleToCart;

  if (brandFilterSearch) brandFilterSearch.addEventListener("input", drawBrandFilters);

  const searchForm = document.getElementById("searchForm");
  const searchInput = document.getElementById("searchInput");
  if (searchForm && searchInput) searchForm.addEventListener("submit", function (event) {
    event.preventDefault();
    query = document.getElementById("searchInput").value;
    if (query.trim() && (activeCategory !== "الكل" || activeBrand)) {
      activeCategory = "الكل";
      activeBrand = "";
      drawBrandFilters();
    }
    visibleProductCount = pageSize;
    syncCatalogURL();
    renderProducts();
    document.getElementById("products").scrollIntoView({behavior:"smooth"});
  });
  if (searchInput) searchInput.addEventListener("input", function (event) {
    scannedBarcode = "";
    query = event.target.value;
    if (query.trim() && (activeCategory !== "الكل" || activeBrand)) {
      activeCategory = "الكل";
      activeBrand = "";
      drawBrandFilters();
    }
    visibleProductCount = pageSize;
    syncCatalogURL();
    renderProducts();
  });

  // Barcode scans must match a stored product identifier exactly, never fuzzy text.
  document.addEventListener("dawly:barcode-scanned", function(event) {
    const code = String(event.detail && event.detail.code || "").trim();
    if (!code) return;
    scannedBarcode = code;
    query = code;
    activeCategory = "الكل";
    activeBrand = "";
    if (searchInput) searchInput.value = code;
    visibleProductCount = pageSize;
    renderProducts();
    const normalizedCode = normalizeSearchText(code).replace(/\s/g, "");
    const exactCount = products.filter(function(item) {
      if (item.hiddenFromStore === true) return false;
      return [item.barcode,item.barCode,item.ean,item.ean13,item.gtin,item.upc,item.sku,item.code,item.partNumber]
        .filter(function(value){return value != null && String(value).trim() !== "";})
        .some(function(value){return normalizeSearchText(value).replace(/\s/g,"") === normalizedCode;});
    }).length;
    if (exactCount === 0) window.alert("تمت قراءة الكود: " + code + "\nلكن لا يوجد منتج مسجل بنفس رقم الباركود في الكتالوج. راجع بيانات الباركود في لوحة الإدارة.");
    else if (exactCount > 1) window.alert("تم العثور على " + exactCount + " منتجات بنفس الباركود. راجع بيانات الأصناف لتجنب التكرار.");
    const productsSection = document.getElementById("products");
    if (productsSection) productsSection.scrollIntoView({behavior:"smooth"});
  });

  // Handle cart removal in capture phase so other page widgets cannot swallow the click.
  if (cartItems) {
    cartItems.addEventListener("click", function(event) {
      const clearButton = event.target.closest("button[data-clear-cart]");
      if (clearButton && cartItems.contains(clearButton)) {
        event.preventDefault();
        event.stopPropagation();
        event.stopImmediatePropagation();
        if (cart.length > 1 && window.confirm("هل تريد مسح جميع المنتجات من السلة؟")) {
          cart = [];
          pendingOrder = null;
          renderCartAndProductCards();
        }
        return;
      }
      const button = event.target.closest("button[data-remove]");
      /* The review step of the checkout sheet and the drawer are the same cart: the button is
         handled wherever it sits inside the drawer, and the screen is redrawn from the cart it
         leaves behind, so the total and the quantities follow the removal immediately. */
      if (!button || !cartDrawer || !cartDrawer.contains(button)) return;
      event.preventDefault();
      event.stopPropagation();
      event.stopImmediatePropagation();
      const id = String(button.getAttribute("data-remove") || "");
      const before = cart.length;
      cart = cart.filter(function(line) { return String(line.id) !== id; });
      if (cart.length !== before) {
        pendingOrder = null;
        renderCartAndProductCards();
      }
    }, true);
  }

  // Prepare share image on touch-down, before the native share sheet opens.
  document.addEventListener("pointerdown", function (event) {
    const button = event.target.closest("[data-share-product]");
    if (!button || typeof window.DAWLY_PREPARE_PRODUCT_SHARE !== "function") return;
    const id = String(button.dataset.shareProduct || "");
    const item = products.find(function (entry) { return String(entry.id) === id; });
    if (!item) return;
    const url = new URL("/product?id=" + encodeURIComponent(id), window.location.href).toString();
    window.DAWLY_PREPARE_PRODUCT_SHARE(item, url, button);
  }, {passive:true});

  document.addEventListener("click", function (event) {
    const detailAddButton = event.target.closest("[data-detail-order-now]");
    if (detailAddButton && !detailAddButton.disabled) {
      addToCart(detailAddButton.dataset.detailOrderNow);
      setCheckoutStep("review");
      setDrawer(true);
      return;
    }
    const quickViewButton = event.target.closest("[data-quick-view]");
    if (quickViewButton) {
      const item = products.find(function (entry) { return String(entry.id) === String(quickViewButton.dataset.quickView); });
      if (!item) { alert("تعذر تحميل بيانات المنتج."); return; }
      let modal = document.getElementById("quickViewModal");
      if (!modal) {
        modal = document.createElement("div");
        modal.id = "quickViewModal";
        modal.className = "quick-view-modal";
        modal.innerHTML = '<div class="quick-view-backdrop" data-quick-close></div><section class="quick-view-dialog" role="dialog" aria-modal="true" aria-labelledby="quickViewTitle"><button class="quick-view-close" type="button" aria-label="إغلاق" data-quick-close>×</button><div class="quick-view-content"></div></section>';
        document.body.appendChild(modal);
      }
      const name = cleanProductName(item.name);
      const description = cleanProductCopy(item.desc || item.specs || "للاستفسار عن المواصفات والتوفر تواصل معنا.");
      const image = item.image
        ? '<img src="' + escapeHtml(item.image) + '" alt="' + escapeHtml(name) + '" width="300" height="300">'
        : getProductImageId(item)
          ? '<img src="' + escapeHtml(cloudImageSrc(getProductImageId(item))) + '" data-cloud-image="' + escapeHtml(getProductImageId(item)) + '" alt="' + escapeHtml(name) + '" width="300" height="300">'
          : '<div class="quick-view-placeholder">🔧</div>';
      const brand = displayBrand(productBrand(item) || item.brand || "");
      const specs = cleanProductCopy(item.specs || "");
      const soldOut = Number.isInteger(item.stock) && item.stock === 0;
      modal.querySelector(".quick-view-content").innerHTML =
        '<div class="quick-view-image">' + image + '</div><div class="quick-view-info">' +
        (brand ? '<span class="quick-view-brand">' + escapeHtml(brand) + '</span>' : '') +
        '<h2 id="quickViewTitle">' + escapeHtml(name) + '</h2>' +
        '<p class="quick-view-description">' + escapeHtml(description) + '</p>' +
        (specs ? '<div class="quick-view-specs">' + escapeHtml(specs) + '</div>' : '') +
        '<div class="quick-view-price">' + (productPricing(item).percent ? '<strong>'+escapeHtml(money(productPricing(item).current))+'</strong><del>'+escapeHtml(money(productPricing(item).base))+'</del><em class="product-discount">خصم '+arabicDigits(productPricing(item).percent)+'٪</em>' : escapeHtml(formatPrice(item.price))) + (item.saleByPiece === true ? '<small class="product-price-note" style="display:inline-block;margin-inline-start:8px;padding:5px 9px;border:1px solid #f2c4c8;border-radius:8px;background:#fff3f4;color:#b20f1b;font-size:12px;font-weight:900">متاح البيع بالقطعة</small>' : '') + '</div>' +
        '<div class="quick-view-actions"><a class="quick-view-details" href="/product?id=' + encodeURIComponent(String(item.id)) + '">عرض التفاصيل الكاملة</a>' +
        '<button class="button-primary" type="button" data-add="' + escapeHtml(item.id) + '"' + (soldOut ? ' disabled' : '') + '>' + (soldOut ? 'غير متاح حاليًا' : 'أضف إلى السلة') + '</button></div></div>';
      modal.classList.add("is-open");
      document.body.classList.add("quick-view-open");
      observeCloudImages();
      modal.querySelector("[data-quick-close]").focus();
      return;
    }
    if (event.target.closest("[data-quick-close]")) {
      const modal = document.getElementById("quickViewModal");
      if (modal) modal.classList.remove("is-open");
      document.body.classList.remove("quick-view-open");
      return;
    }
    const shareButton = event.target.closest("[data-share-product]");
    if (shareButton) {
      const id = String(shareButton.dataset.shareProduct || "");
      const item = products.find(function (entry) { return String(entry.id) === id; });
      if (!item) { alert("تعذر تحميل بيانات المنتج للمشاركة. حدّث الصفحة وحاول مرة أخرى."); return; }
      const productUrl = new URL("/product?id=" + encodeURIComponent(id), window.location.href).toString();
      const name = cleanProductName(item.name);
      const description = cleanProductCopy(item.desc || item.specs || "للاستفسار عن المواصفات والتوفر تواصل مع متجر الدولي.");
      const caption = [
        "🧰 " + name,
        item.brand ? "🏷️ الماركة: " + displayBrand(item.brand) : "",
        "💰 السعر: " + (productPricing(item).current === null ? "عند الاستفسار" : money(productPricing(item).current)),
        item.cat ? "📂 القسم: " + item.cat : "",
        "📝 التفاصيل: " + description.slice(0, 700),
        "🔗 رابط المنتج: " + productUrl,
        "الدولي — عدد أصلية ومستوردة"
      ].filter(Boolean).join("\n");
      shareButton.disabled = true;
      const oldLabel = shareButton.textContent;
      try {
        const preparedTask = typeof window.DAWLY_GET_PREPARED_PRODUCT_SHARE === "function"
          ? window.DAWLY_GET_PREPARED_PRODUCT_SHARE(id) : null;
        if (preparedTask && typeof navigator.share === "function" && navigator.canShare) {
          // Use a ready file only; never await before calling navigator.share.
          const readyFile = preparedTask;
          if (readyFile && navigator.canShare({files:[readyFile]})) {
            navigator.share({title:name, text:caption, files:[readyFile]}).catch(function (error) {
              if (!error || error.name !== "AbortError") {
                console.error("Product image share failed:", error);
                alert("تعذرت مشاركة الصورة. جرّب مرة أخرى.");
              }
            }).finally(function () { shareButton.disabled = false; shareButton.textContent = oldLabel; });
            return;
          }
        }
        if (typeof navigator.share === "function") {
          navigator.share({title:name, text:caption, url:productUrl}).catch(function (error) {
            if (!error || error.name !== "AbortError") {
              console.error("Product share failed:", error);
              alert("تعذرت المشاركة. جرّب مرة أخرى أو انسخ رابط المنتج.");
            }
          }).finally(function () { shareButton.disabled = false; shareButton.textContent = oldLabel; });
          return;
        }
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(caption).then(function () {
            alert("تم نسخ تفاصيل المنتج والرابط. يمكنك لصقها في واتساب أو فيسبوك.");
          }).catch(function () { alert("تعذر النسخ تلقائيًا. انسخ رابط المنتج من شريط العنوان."); })
            .finally(function () { shareButton.disabled = false; shareButton.textContent = oldLabel; });
          return;
        }
        const field = document.createElement("textarea");
        field.value = caption;
        field.style.position = "fixed";
        field.style.opacity = "0";
        document.body.appendChild(field);
        field.select();
        const copied = document.execCommand("copy");
        field.remove();
        alert(copied ? "تم نسخ تفاصيل المنتج والرابط. يمكنك لصقها في واتساب أو فيسبوك." : "تعذر النسخ تلقائيًا. انسخ رابط المنتج من شريط العنوان.");
      } catch (error) {
        console.error("Product share failed:", error);
        alert("تعذرت المشاركة. جرّب مرة أخرى.");
      } finally {
        shareButton.disabled = false;
        shareButton.textContent = oldLabel;
      }
      return;
    }
    if (event.target.closest("#floatingContactToggle")) { setFloatingContact(floatingContactPanel && floatingContactPanel.hidden); return; }
    if (floatingContactPanel && !floatingContactPanel.hidden && !event.target.closest("#floatingContactWidget")) setFloatingContact(false);
    const brandFilter = event.target.closest("[data-brand-filter]");
    if (brandFilter) {
      activeBrand = brandFilter.dataset.brandFilter === "الكل" ? "" : brandFilter.dataset.brandFilter;
      syncCatalogURL();
      visibleProductCount = pageSize;
      syncActiveBrandHeading();
      if (brandFilterSummary) brandFilterSummary.textContent = activeBrand ? displayBrand(activeBrand) : "كل الماركات";
      drawBrandFilters();
      renderProducts();
      // Keep the selected brand visible beside the brand heading and in the active banner.\n      // After choosing any brand, move directly to the filtered product cards.
      scrollToFilteredProductStart();
      return;
    }
    const category = event.target.closest("[data-category]");
    if (category) {
      activeCategory = category.dataset.category;
      syncCategorySelection();
      syncCatalogURL();
      visibleProductCount = pageSize;
      renderProducts();
      if (category.closest("#mobileMenuCategories")) setMobileMenu(false);
      // Every category control (including the horizontal filter chips) jumps
      // straight to the filtered product cards, skipping the recently-viewed panel.
      scrollToFilteredProductStart();
      return;
    }
    const cardQty = event.target.closest("[data-card-qty]");
    if (cardQty) {
      event.preventDefault();
      event.stopPropagation();
      const id = String(cardQty.dataset.cardQty || "");
      const line = cart.find(function(entry){ return String(entry.id) === id; });
      if (cardQty.dataset.delta === "-1") {
        if (line) {
          line.qty = Math.max(0, Number(line.qty || 0) - 1);
          if (!line.qty) cart = cart.filter(function(entry){ return String(entry.id) !== id; });
          pendingOrder = null;
          renderCartAndProductCards();
        }
      } else {
        addToCart(id);
      }
      return;
    }
    const add = event.target.closest("[data-add]");
    if (add) {
      /* الزرار جوّه الكارت، والكارت نفسه ممكن يكون فيه لينك للمنتج: الدوسة على «أضف للسلة»
         مبتعملش تنقل للصفحة التانية. */
      event.preventDefault();
      event.stopPropagation();
      const quickModal = document.getElementById("quickViewModal");
      if (quickModal && quickModal.classList.contains("is-open")) { quickModal.classList.remove("is-open"); document.body.classList.remove("quick-view-open"); }
      addToCart(add.dataset.add);
      /* On a phone the slim bottom bar reports the add; the drawer opens only when it is asked
         for. On a desktop the drawer still opens on the spot. */
      if (!window.matchMedia("(max-width: 700px)").matches) openDrawerAfterAdd();
      return;
    }
    const detailsToggle = event.target.closest("[data-cart-details]");
    if (detailsToggle) {
      const description = detailsToggle.parentElement.querySelector(".cart-product-description");
      if (description) {
        const expanded = !description.hidden;
        description.hidden = expanded;
        detailsToggle.setAttribute("aria-expanded", expanded ? "false" : "true");
        detailsToggle.innerHTML = expanded ? 'عرض التفاصيل الفنية <span aria-hidden="true">＋</span>' : 'إخفاء التفاصيل <span aria-hidden="true">−</span>';
      }
      return;
    }
    const quantity = event.target.closest("[data-qty]");
    if (quantity) {
      const line = cart.find(function (entry) { return String(entry.id) === String(quantity.dataset.qty); });
      if (line) {
        const item = products.find(function (entry) { return String(entry.id) === String(line.id); });
        const nextQty = line.qty + Number(quantity.dataset.delta);
        if (item && Number.isInteger(item.stock) && item.stock >= 0 && nextQty > item.stock) {
          alert("المتاح من «" + cleanProductName(item.name) + "» " + item.stock + " بس.");
          return;
        }
        pendingOrder = null;
        line.qty = nextQty;
        if (line.qty <= 0) cart = cart.filter(function (entry) { return String(entry.id) !== String(line.id); });
        renderCartAndProductCards();
      }
      return;
    }
    if (event.target.closest("#applyCode")) { event.preventDefault(); applyCartCode(); return; }
    const remove = event.target.closest("[data-remove]");
    if (remove) {
      pendingOrder = null;
      cart = cart.filter(function (entry) { return String(entry.id) !== String(remove.dataset.remove); });
      renderCartAndProductCards();
      return;
    }
    /* «اطلب» on a card goes through the shop's own checkout sheet — review, delivery details,
       then WhatsApp — instead of jumping to a chat with no name, no number and no order.
       A product that cannot be sold from a cart (غير متاح، سعر عند الاستفسار) keeps its own
       answer from addToCart and lands on the product page. */
    /* «اطلب» on a card is its own path: the name-and-mobile form for that one product, then the
       WhatsApp message for it. It never goes through the cart, and the «+» button keeps adding
       to the cart. The two routes stay separate. */
    const orderLink = event.target.closest("a[data-ord]");
    if (orderLink && typeof window.quickOrderOpen === "function") {
      const orderId = orderLink.getAttribute("data-ord-id") || "";
      const orderItem = orderId ? products.find(function (entry) { return String(entry.id) === String(orderId); }) : null;
      if (orderItem) {
        event.preventDefault();
        const orderPricing = productPricing(orderItem);
        const amount = orderPricing.current;
        window.quickOrderOpen({
          items: [{
            name: cleanProductName(orderItem.name), qty: 1,
            unitPrice: amount === null ? "عند الاستفسار" : money(amount),
            unitPriceAmount: amount === null ? null : amount,
            unitBasePrice: orderPricing.base,
            discountPercent: orderPricing.percent || 0,
            image: orderItem.image || "",
            imageId: orderItem.imageId ? String(orderItem.imageId) : "",
            code: orderItem.sku || orderItem.code || orderItem.model || "",
            brand: productBrand(orderItem)
          }],
          summary: "منتج واحد: " + cleanProductName(orderItem.name),
          totalText: amount === null ? "الإجمالي النهائي بعد تأكيد الأسعار" : "إجمالي المنتجات: " + money(amount),
          productSubtotal: amount === null ? 0 : amount,
          totalIsComplete: amount !== null,
          url: orderLink.getAttribute("href") || ""
        });
        return;
      }
    }
    if (event.target.closest("#openCart") || event.target.closest("#floatingHomeCart") || event.target.closest("[data-open-cart]") || event.target.closest("#cartQuickbarOpen")) { setCheckoutStep("review"); setDrawer(true); return; }
    if (event.target.closest("#continueCheckout")) {
      if (!cart.length) return;
      setCheckoutStep("details");
      return;
    }
    const progressStep = event.target.closest("[data-checkout-step]");
    if (progressStep && !progressStep.disabled) {
      const requestedStep = progressStep.dataset.checkoutStep;
      if (requestedStep === "details" && !cart.length) return;
      setCheckoutStep(requestedStep);
      return;
    }
    if (event.target.closest("#backToCartReview")) { setCheckoutStep("review"); return; }
    if (event.target.closest("#closeCart") || event.target === cartOverlay) setDrawer(false);
    if (event.target.closest("#openMobileMenu")) { setMobileMenu(true); return; }
    if (event.target.closest("#closeMobileMenu") || event.target === mobileMenuOverlay) { setMobileMenu(false); return; }
    if (event.target.closest("#mobileMenuDrawer a")) { setMobileMenu(false); return; }
  });
  function showPaymentFollowup(orderNumber, saved, orderWhatsappUrl) {
    const followup = document.getElementById("paymentFollowup");
    const status = document.getElementById("paymentFollowupStatus");
    const orderLink = document.getElementById("orderWhatsappLink");
    const secondOrderLink = document.getElementById("orderWhatsappLinkSecond");
    const paymentProofLink = document.getElementById("paymentProofLink");
    if (!followup || !status) return;
    status.textContent = saved
      ? "تم تجهيز طلبك رقم " + orderNumber + ". افتح رسالة واتساب واضغط إرسال لإتمام الطلب. لم يتم تأكيد الإرسال بعد."
      : "تعذر تجهيز الطلب. حاول مرة أخرى أو تواصل مع المتجر عبر واتساب.";
    if (orderLink) {
      if (saved && orderWhatsappUrl) {
        orderLink.href = orderWhatsappUrl;
        orderLink.hidden = false;
        orderLink.setAttribute("aria-label", "فتح رسالة الطلب رقم " + orderNumber + " عبر واتساب");
      } else {
        orderLink.hidden = true;
        orderLink.removeAttribute("href");
      }
    }
    if (secondOrderLink) {
      secondOrderLink.hidden = true;
      secondOrderLink.removeAttribute("href");
    }
    if (paymentProofLink) {
      if (saved && orderWhatsappUrl) {
        const proofMessage = "مرحباً، هذا إيصال الدفع الخاص بالطلب رقم " + orderNumber + ".";
        paymentProofLink.href = "https://wa.me/201024787222";
        paymentProofLink.hidden = false;
      } else {
        paymentProofLink.hidden = true;
        paymentProofLink.removeAttribute("href");
      }
    }
    followup.hidden = false;
    followup.scrollIntoView({behavior:"smooth",block:"nearest"});
  }
  async function createWhatsAppOrderImage(orderNumber, customerName, customerPhone, customerAddress, orderItems, orderSummary) {
    const width = 1080, rowHeight = 250, headerHeight = 430, footerHeight = 310;
    const height = headerHeight + orderItems.length * rowHeight + footerHeight;
    const canvas = document.createElement("canvas");
    canvas.width = width; canvas.height = height;
    const ctx = canvas.getContext("2d");
    ctx.fillStyle = "#f3f4f6"; ctx.fillRect(0, 0, width, height);
    ctx.fillStyle = "#fff"; ctx.fillRect(32, 32, width - 64, height - 64);
    ctx.fillStyle = "#c8101e"; ctx.fillRect(32, 32, width - 64, 18);
    ctx.direction = "rtl"; ctx.textAlign = "right";
    function write(text, x, y, size, color, weight, maxWidth) {
      ctx.font = (weight || "600") + " " + size + "px Tahoma, Arial, sans-serif";
      ctx.fillStyle = color || "#20242a";
      ctx.fillText(String(text == null ? "" : text), x, y, maxWidth || 850);
    }
    function wrapText(text, x, y, maxWidth, lineHeight, size, color, weight, maxLines) {
      ctx.font = (weight || "600") + " " + size + "px Tahoma, Arial, sans-serif";
      ctx.fillStyle = color || "#20242a";
      const words = String(text == null ? "" : text).split(/\s+/);
      const lines = [];
      let line = "";
      words.forEach(function(word) {
        const candidate = line ? line + " " + word : word;
        if (line && ctx.measureText(candidate).width > maxWidth) { lines.push(line); line = word; }
        else line = candidate;
      });
      if (line) lines.push(line);
      const visible = lines.slice(0, maxLines || 3);
      visible.forEach(function(value, index) { ctx.fillText(value, x, y + index * lineHeight); });
      return visible.length;
    }
    function loadImage(src) {
      return new Promise(function(resolve) {
        if (!src) return resolve(null);
        const img = new Image();
        let settled = false;
        const finish = function(value) {
          if (settled) return;
          settled = true;
          clearTimeout(timeoutId);
          resolve(value);
        };
        const timeoutId = setTimeout(function(){ finish(null); }, 6000);
        img.onload = function(){ finish(img); };
        img.onerror = function(){ finish(null); };
        if (/^https?:/i.test(src)) img.crossOrigin = "anonymous";
        img.src = src;
      });
    }
    // Draw the store emblem directly on canvas so it never disappears if an image URL fails.
    ctx.save();
    ctx.translate(142, 128);
    ctx.fillStyle = "#d71920";
    ctx.beginPath(); ctx.arc(0, 0, 57, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#fff";
    ctx.beginPath(); ctx.arc(0, 0, 40, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#171b20";
    ctx.beginPath(); ctx.arc(0, 0, 29, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#fff";
    ctx.beginPath(); ctx.arc(0, 0, 17, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = "#171b20"; ctx.lineWidth = 17; ctx.lineCap = "round";
    ctx.beginPath(); ctx.moveTo(4, 18); ctx.lineTo(48, 60); ctx.stroke();
    ctx.restore();
    write("الدولي — عدد أصلية ومستوردة", width - 86, 130, 46, "#c8101e", "bold", 760);
    write("تفاصيل طلب جديد", width - 86, 195, 32, "#252b33", "bold");
    write("رقم الطلب: " + orderNumber, width - 86, 255, 27, "#20242a", "bold");
    write("العميل: " + customerName, width - 86, 310, 24, "#343d47", "600", 900);
    write("الهاتف: " + customerPhone, width - 86, 355, 24, "#343d47", "600", 900);
    wrapText("العنوان: " + customerAddress, width - 86, 400, 900, 28, 21, "#343d47", "600", 2);
    let y = headerHeight;
    for (let i = 0; i < orderItems.length; i++) {
      const item = orderItems[i];
      ctx.fillStyle = i % 2 ? "#fafafa" : "#f1f3f5";
      ctx.fillRect(68, y, width - 136, rowHeight - 12);
      ctx.fillStyle = "#fff"; ctx.fillRect(86, y + 42, 136, 136);
      let src = item.image || "";
      if (!src && getProductImageId(item) && typeof window.DAWLY_LOAD_PRODUCT_IMAGE === "function") {
        try {
          src = await Promise.race([
            window.DAWLY_LOAD_PRODUCT_IMAGE(getProductImageId(item)),
            new Promise(function(resolve){ setTimeout(function(){ resolve(""); }, 6000); })
          ]);
        } catch (e) { src = ""; }
      }
      const img = await loadImage(src);
      if (img) {
        const scale = Math.min(120 / img.width, 120 / img.height);
        const iw = img.width * scale, ih = img.height * scale;
        ctx.drawImage(img, 94 + (120 - iw) / 2, y + 50 + (120 - ih) / 2, iw, ih);
      } else {
        ctx.textAlign = "center"; ctx.font = "58px Tahoma"; ctx.fillStyle = "#9aa1a9";
        ctx.fillText("🔧", 154, y + 130); ctx.textAlign = "right";
      }
      const textX = width - 258, textWidth = 560;
      const nameLines = wrapText((i + 1) + ". " + item.name, textX, y + 58, textWidth, 31, 23, "#20242a", "bold", 3);
      const detailY = y + 68 + Math.max(1, nameLines) * 31;
      write("الكمية: " + item.qty + "   |   سعر الوحدة: " + (item.unitPrice || "عند الاستفسار"), textX, detailY, 19, "#4b5560", "600", textWidth);
      const hasUnitPrice = typeof item.unitPriceAmount === "number" && Number.isFinite(item.unitPriceAmount);
      const lineTotal = hasUnitPrice ? money(item.unitPriceAmount * Number(item.qty || 0)) : "يحدد بعد تأكيد السعر";
      write("إجمالي المنتج: " + lineTotal, textX, detailY + 42, 20, "#a71926", "bold", textWidth);
      y += rowHeight;
    }
    const allItemsPriced = orderItems.length > 0 && orderItems.every(function(item) {
      return typeof item.unitPriceAmount === "number" && Number.isFinite(item.unitPriceAmount);
    });
    const orderTotal = orderItems.reduce(function(sum, item) {
      return sum + (typeof item.unitPriceAmount === "number" && Number.isFinite(item.unitPriceAmount)
        ? item.unitPriceAmount * Number(item.qty || 0) : 0);
    }, 0);
    const summaryY = y + 22;
    ctx.fillStyle = "#fff1f1"; ctx.fillRect(68, summaryY, width - 136, 118);
    ctx.strokeStyle = "#efc9cc"; ctx.lineWidth = 2; ctx.strokeRect(68, summaryY, width - 136, 118);
    ctx.textAlign = "center"; ctx.font = "bold 27px Tahoma, Arial, sans-serif"; ctx.fillStyle = "#a71926";
    const summaryText = allItemsPriced
      ? "إجمالي الطلب: " + money(orderTotal)
      : "إجمالي المنتجات المسعّرة: " + money(orderTotal) + " — توجد منتجات تحتاج تأكيد السعر";
    const summaryWords = summaryText.split(/\s+/), summaryLines = [];
    let summaryLine = "";
    summaryWords.forEach(function(word) {
      const candidate = summaryLine ? summaryLine + " " + word : word;
      if (summaryLine && ctx.measureText(candidate).width > 900) { summaryLines.push(summaryLine); summaryLine = word; }
      else summaryLine = candidate;
    });
    if (summaryLine) summaryLines.push(summaryLine);
    summaryLines.slice(0, 2).forEach(function(line, index) { ctx.fillText(line, width / 2, summaryY + 47 + index * 36); });
    ctx.font = "bold 22px Tahoma, Arial, sans-serif"; ctx.fillStyle = "#444";
    ctx.fillText("شكرًا لثقتكم في الدولي — عدد أصلية ومستوردة ❤️", width / 2, summaryY + 168);

    // Repeat the store name diagonally as a faint watermark across the entire image.
    ctx.save();
    ctx.globalAlpha = 0.13;
    ctx.fillStyle = "#c8101e";
    ctx.font = "bold 42px Tahoma, Arial, sans-serif";
    ctx.textAlign = "center";
    ctx.direction = "rtl";
    ctx.translate(width / 2, height / 2);
    ctx.rotate(-Math.PI / 6);
    const watermarkText = "الدولي — عدد أصلية ومستوردة";
    for (let wy = -height; wy <= height; wy += 230) {
      for (let wx = -width; wx <= width; wx += 620) {
        ctx.fillText(watermarkText, wx, wy, 590);
      }
    }
    ctx.restore();
    return await new Promise(function(resolve, reject) {
      canvas.toBlob(function(blob) { if (blob) resolve(blob); else reject(new Error("تعذر تجهيز صورة المنتجات")); }, "image/png");
    });
  }
  async function loadJsPdfLibrary() {
    if (window.jspdf && window.jspdf.jsPDF) return window.jspdf.jsPDF;
    if (window.__dawlyJsPdfLoading) return window.__dawlyJsPdfLoading;
    window.__dawlyJsPdfLoading = new Promise(function(resolve, reject) {
      const script = document.createElement("script");
      script.src = "https://cdn.jsdelivr.net/npm/jspdf@2.5.2/dist/jspdf.umd.min.js";
      script.async = true;
      script.onload = function() {
        if (window.jspdf && window.jspdf.jsPDF) resolve(window.jspdf.jsPDF);
        else reject(new Error("تعذر تحميل أداة إنشاء PDF"));
      };
      script.onerror = function() { reject(new Error("تعذر تحميل أداة إنشاء PDF")); };
      document.head.appendChild(script);
    });
    return window.__dawlyJsPdfLoading;
  }

  async function createOrderA4Pdf(order) {
    const imageBlob = await createWhatsAppOrderImage(
      order.number, order.customerName, order.customerPhone,
      order.customerAddress, order.orderItems, null
    );
    const imageUrl = URL.createObjectURL(imageBlob);
    try {
      const image = await new Promise(function(resolve, reject) {
        const img = new Image();
        img.onload = function() { resolve(img); };
        img.onerror = reject;
        img.src = imageUrl;
      });
      const JsPDF = await loadJsPdfLibrary();
      const pdf = new JsPDF({orientation:"portrait", unit:"mm", format:"a4", compress:true});
      const pageWidth = 210, pageHeight = 297;
      const sourcePageHeight = Math.floor(image.width * pageHeight / pageWidth);
      const pageCount = Math.ceil(image.height / sourcePageHeight);
      for (let page = 0; page < pageCount; page++) {
        if (page > 0) pdf.addPage("a4", "portrait");
        const sourceY = page * sourcePageHeight;
        const sliceHeight = Math.min(sourcePageHeight, image.height - sourceY);
        const pageCanvas = document.createElement("canvas");
        pageCanvas.width = image.width;
        pageCanvas.height = sliceHeight;
        const pageContext = pageCanvas.getContext("2d");
        pageContext.fillStyle = "#ffffff";
        pageContext.fillRect(0, 0, pageCanvas.width, pageCanvas.height);
        pageContext.drawImage(image, 0, sourceY, image.width, sliceHeight, 0, 0, image.width, sliceHeight);
        const pageImage = pageCanvas.toDataURL("image/jpeg", 0.88);
        pdf.addImage(pageImage, "JPEG", 0, 0, pageWidth, pageHeight, undefined, "FAST");
      }
      pdf.setProperties({
        title: "أوردر " + order.number + " - الدولي — عدد أصلية ومستوردة",
        subject: "فاتورة أوردر عميل",
        author: "الدولي — عدد أصلية ومستوردة"
      });
      return pdf.output("blob");
    } finally {
      URL.revokeObjectURL(imageUrl);
    }
  }


  // Create an A4 packing slip with product names and quantities only (no prices).
  async function createPackingSlipPdf(order) {
    const canvas = document.createElement("canvas");
    canvas.width = 1240; canvas.height = 1754;
    const ctx = canvas.getContext("2d"), w = canvas.width, h = canvas.height;
    ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = "#c8101e"; ctx.fillRect(0, 0, w, 24);
    ctx.direction = "rtl"; ctx.textAlign = "right";
    function write(value, x, y, size, color, weight) {
      ctx.font = (weight || "600") + " " + size + "px Tahoma, Arial, sans-serif";
      ctx.fillStyle = color || "#20242a"; ctx.fillText(String(value == null ? "" : value), x, y, w - 150);
    }
    ctx.fillStyle = "#c8101e"; ctx.beginPath(); ctx.arc(155, 145, 66, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#fff"; ctx.beginPath(); ctx.arc(155, 145, 47, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#20242a"; ctx.beginPath(); ctx.arc(155, 145, 32, 0, Math.PI * 2); ctx.fill();
    write("الدولي — عدد أصلية ومستوردة", w - 90, 135, 48, "#c8101e", "bold");
    write("ورقة تجهيز وتأكيد الطلب", w - 90, 205, 32, "#333", "bold");
    ctx.strokeStyle = "#e5e7eb"; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(75, 255); ctx.lineTo(w - 75, 255); ctx.stroke();
    write("رقم الطلب: " + order.number, w - 90, 325, 30, "#20242a", "bold");
    write("اسم العميل: " + order.customerName, w - 90, 390, 27, "#343d47");
    write("رقم الهاتف: " + order.customerPhone, w - 90, 445, 25, "#343d47");
    let y = 535;
    write("المنتجات المطلوبة", w - 90, y, 31, "#c8101e", "bold"); y += 38;
    ctx.fillStyle = "#f3f4f6"; ctx.fillRect(75, y, w - 150, 66);
    write("اسم المنتج", w - 115, y + 44, 23, "#20242a", "bold");
    ctx.textAlign = "left"; ctx.font = "bold 23px Tahoma, Arial, sans-serif"; ctx.fillStyle = "#20242a"; ctx.fillText("الكمية", 125, y + 44); ctx.textAlign = "right";
    y += 66;
    order.orderItems.forEach(function(item, index) {
      const rowH = 92;
      ctx.fillStyle = index % 2 ? "#fff" : "#fafafa"; ctx.fillRect(75, y, w - 150, rowH);
      ctx.strokeStyle = "#eee"; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(75, y + rowH); ctx.lineTo(w - 75, y + rowH); ctx.stroke();
      write((index + 1) + ". " + item.name, w - 115, y + 55, 24, "#20242a");
      ctx.textAlign = "left"; ctx.font = "bold 25px Tahoma, Arial, sans-serif"; ctx.fillStyle = "#20242a"; ctx.fillText(String(item.qty), 145, y + 55); ctx.textAlign = "right";
      y += rowH;
    });
    y += 85;
    ctx.strokeStyle = "#e5e7eb"; ctx.beginPath(); ctx.moveTo(75, y); ctx.lineTo(w - 75, y); ctx.stroke();
    write("شكرًا لثقتكم في الدولي ❤️", w - 90, y + 70, 28, "#c8101e", "bold");
    write("نسعد بخدمتكم دائمًا", w - 90, y + 120, 23, "#555");
    write("aldawly-website.pages.dev", w - 90, h - 95, 20, "#777");
    const JsPDF = await loadJsPdfLibrary();
    const pdf = new JsPDF({orientation:"portrait", unit:"mm", format:"a4", compress:true});
    pdf.addImage(canvas.toDataURL("image/jpeg", 0.94), "JPEG", 0, 0, 210, 297, undefined, "FAST");
    pdf.setProperties({title:"ورقة تجهيز الطلب " + order.number, author:"الدولي — عدد أصلية ومستوردة"});
    return pdf;
  }
  async function downloadPackingSlip(order) {
    const pdf = await createPackingSlipPdf(order);
    pdf.save("طلب-" + order.number + "-الدولي.pdf");
  }

  // One stable order draft per checkout attempt. Reopening WhatsApp reuses the same ID.
  let pendingOrder = null;
  function createUniqueOrderNumber() {
    const suffix = String(Math.floor(Math.random() * 100)).padStart(2, "0");
    return "DW-" + String(Date.now()).slice(-6) + suffix;
  }

  /* رقم الموبايل المصري: 11 رقم يبدأ 010 أو 011 أو 012 أو 015. +20 و 0020 و 20 بيتقبلوا
     وبيتحولوا للصيغة المحلية، وأي رقم ناقص بيرجع فاضي عشان يترفض برسالة واضحة. */
  /* The browser's own visitor id, the one the cart log writes, so a cart row and the order it
     became can be tied together exactly. */
  function cartVisitorId() {
    try { return String(localStorage.getItem("aldawly_visitor_id") || ""); } catch (_) { return ""; }
  }

  function normaliseEgMobile(value) {
    let digits = String(value || "")
      .replace(/[٠-٩]/g, function (digit) { return String("٠١٢٣٤٥٦٧٨٩".indexOf(digit)); })
      .replace(/[۰-۹]/g, function (digit) { return String("۰۱۲۳۴۵۶۷۸۹".indexOf(digit)); })
      .replace(/[^0-9]/g, "");
    if (digits.indexOf("00") === 0) digits = digits.slice(2);
    if (digits.indexOf("20") === 0) digits = digits.slice(2);
    digits = digits.replace(/^0+/, "");
    return /^1[0125][0-9]{8}$/.test(digits) ? "0" + digits : "";
  }

  function buildOrderDraft() {
    const adminChoice = document.getElementById("orderAdminChoice");
    const selectedAdmin = adminChoice ? adminChoice.value : "";
    if (!selectedAdmin) {
      alert("من فضلك اختار المسؤول الذي تريد إرسال الطلب إليه أولاً.");
      if (adminChoice) adminChoice.focus();
      return null;
    }
    const customerName = document.getElementById("customerName").value.trim();
    const customerPhoneRaw = document.getElementById("customerPhone").value.trim();
    /* المحافظة اللي العميل اختارها بتروح مع العنوان، فالطلب في اللوحة وفي واتساب بيقول
       المحافظة اللي الشحن اتحسب عليها. */
    const pickedGovernorate = window.DawlyShipping ? String(window.DawlyShipping.chosen() || "") : "";
    /* الشحن جزء من الطلب، فالمحافظة إلزامية: من غيرها الشحن مايتحسبش والطلب ناقص. */
    if (!pickedGovernorate) {
      alert("اختار المحافظة الأول عشان نقدر نحسب الشحن.");
      const govField = document.getElementById("customerGovernorate");
      if (govField) { try { govField.focus(); } catch (_) {} }
      return null;
    }
    const typedAddress = document.getElementById("customerAddress").value.trim();
    const customerAddress = pickedGovernorate && typedAddress.indexOf(pickedGovernorate) === -1
      ? "المحافظة: " + pickedGovernorate + " — " + typedAddress
      : typedAddress;
    const customerPhone = normaliseEgMobile(customerPhoneRaw);
    if (!cart.length) return null;
    if (!customerName || !customerPhoneRaw || !customerAddress) {
      alert("من فضلك اكتب الاسم ورقم الهاتف والعنوان قبل إرسال الطلب.");
      return null;
    }
    if (!customerPhone) {
      alert("رقم الموبايل لازم 11 رقم ويبدأ بـ 010 أو 011 أو 012 أو 015 — زي 01012345678.");
      document.getElementById("customerPhone").focus();
      return null;
    }

    const orderNumber = createUniqueOrderNumber();
    const pricing = cartPricing();
    const productBlocks = cart.map(function(line, index) {
      const item = products.find(function(entry) {
        return String(entry.id) === String(line.id) || (entry._docId !== undefined && String(entry._docId) === String(line.id));
      });
      if (!item) return "";
      const productUrl = new URL("/product?id=" + encodeURIComponent(item.id), window.location.href).toString();
      const itemPricing = cartLinePricing(item, line);
      const price = itemPricing.current;
      const brand = productBrand(item);
      const code = item.sku || item.code || item.model || item.partNumber || "";
      return (index + 1) + ") " + cleanOrderProductName(item.name).slice(0, 160) +
        (brand ? "\nالماركة: " + brand : "") + (code ? "\nالكود: " + String(code).slice(0, 70) : "") +
        (itemPricing.percent > 0 ? "\n🔥 عرض ساري - خصم " + arabicDigits(itemPricing.percent) + "٪\nالسعر قبل الخصم: " + money(itemPricing.base) + "\nالسعر بعد الخصم: " + money(price) + (itemPricing.endsAt ? "\nينتهي العرض: " + new Date(itemPricing.endsAt).toLocaleString("ar-EG") : "") : "\nالسعر: " + (price === null ? "عند الاستفسار" : money(price))) +
        "\nالكمية: " + line.qty +
        "\nالإجمالي: " + (price === null ? "عند الاستفسار" : money(price * line.qty)) +
        "\nرابط المنتج: " + productUrl;
    }).filter(Boolean);
    if (!productBlocks.length || productBlocks.length !== cart.length) {
      alert("تعذر تحميل بيانات أحد المنتجات. حدّث الصفحة ثم راجع طلبك.");
      return null;
    }
    const codeLine = pricing.discountKind === "code" ? "كود الخصم: " + pricing.code + "\nقيمة الخصم: " + money(pricing.discountAmount) + "\n" : "";
    const autoLine = pricing.discountKind === "auto"
      ? "خصم تلقائى: - " + money(pricing.discountAmount) + (pricing.autoPercent > 0 ? " (" + arabicDigits(pricing.autoPercent) + "٪)" : "") + "\n"
        + (pricing.code ? "كود " + pricing.code + " مش مطبق: الخصم التلقائى أعلى.\n" : "")
      : "";
    /* سطر الشحن في رسالة واتساب: مفيش مبلغ، الشركة هي اللي بتحدده. */
    const shippingLine = "الشحن يتحدد عند التواصل\n";
    const depositLine = pricing.pricedCount === pricing.itemCount
      ? "\nمقدم تأكيد الطلب 50%: " + money(Math.ceil(pricing.total / 2)) + " (إنستا باي 01024787222 / فودافون كاش 01024097414)، والباقي عند الاستلام"
      : pricing.pricedCount
        ? "\nمقدم تأكيد الطلب 50% من المنتجات المسعّرة: " + money(Math.ceil(pricing.total / 2)) + " (إنستا باي 01024787222 / فودافون كاش 01024097414)، وباقي المنتجات بعد تأكيد سعرها"
        : "\nمقدم تأكيد الطلب 50% يتحدد بعد تأكيد الأسعار (إنستا باي 01024787222 / فودافون كاش 01024097414)";
    const totalText = autoLine + codeLine + shippingLine + (pricing.pricedCount === pricing.itemCount
      ? "إجمالي المنتجات: " + money(pricing.total)
      : pricing.pricedCount ? "مجموع المنتجات المسعّرة: " + money(pricing.total) + "\nبعض المنتجات سعرها عند الاستفسار"
      : "الإجمالي النهائي بعد تأكيد الأسعار") + depositLine;
    /* ترتيب الواتساب: صورة التحويلة لوحدها، ثم الأوردر لوحده، ثم بيانات العميل لوحدها. */
    const orderHeader = ["🛒 أوردر جديد من متجر الدولي", "رقم الطلب: " + orderNumber,
      "عدد المنتجات: " + pricing.itemCount, ""].join("\n");
    const proofMessage = "🧾 صورة تحويل مقدم الطلب رقم " + orderNumber;
    const customerMessage = ["👤 بيانات العميل", "رقم الطلب: " + orderNumber,
      "الاسم: " + customerName, "الهاتف: " + customerPhone, "العنوان: " + customerAddress].join("\n");
    const rawParts = [];
    let currentPart = "";
    productBlocks.forEach(function(block) {
      const candidate = currentPart ? currentPart + "\n\n" + block : block;
      if (currentPart && orderHeader.length + candidate.length + 250 > 1800) {
        rawParts.push(currentPart); currentPart = block;
      } else currentPart = candidate;
    });
    if (currentPart) rawParts.push(currentPart);
    const messages = rawParts.map(function(part, index) {
      return orderHeader + "المنتجات — الجزء " + (index + 1) + " من " + rawParts.length + "\n" + part +
        (index === rawParts.length - 1 ? "\n\n" + totalText + "\nبرجاء تأكيد توفر المنتجات." : "\n\nيتبع الطلب في الجزء التالي.");
    });

    const orderItems = cart.map(function(line) {
      const item = products.find(function(entry) {
        return String(entry.id) === String(line.id) ||
          (entry._docId !== undefined && String(entry._docId) === String(line.id));
      });
      if (!item) return null;
      const linePricing = cartLinePricing(item, line);
      const parsedPrice = linePricing.current;
      return {
        name: cleanOrderProductName(item.name),
        qty: Number(line.qty || 0),
        unitPrice: parsedPrice === null ? "عند الاستفسار" : money(parsedPrice),
        unitPriceAmount: parsedPrice,
        unitBasePrice: linePricing.base,
        discountPercent: linePricing.percent,
        image: item.image || item.imageUrl || item.photo || "",
        imageId: getProductImageId(item) || "",
        code: item.sku || item.code || item.model || item.partNumber || "",
        brand: productBrand(item) || ""
      };
    }).filter(Boolean);

    return {
      number:orderNumber,
      message:messages.join("\\n\\n"),
      messages:messages,
      url:"https://wa.me/" + selectedAdmin + "?text=" + encodeURIComponent(messages[0]),
      proofMessage:proofMessage,
      proofUrl:"https://wa.me/" + selectedAdmin,
      customerMessage:customerMessage,
      customerUrl:"https://wa.me/" + selectedAdmin + "?text=" + encodeURIComponent(customerMessage),
      customerName:customerName,
      customerPhone:customerPhone,
      customerAddress:customerAddress,
      customerGovernorate:pickedGovernorate,
      selectedAdmin:selectedAdmin,
      orderItems:orderItems
    };
  }

  ["orderAdminChoice", "customerName", "customerPhone", "customerAddress"].forEach(function(id) {
    const field = document.getElementById(id);
    if (!field) return;
    field.addEventListener("input", function() {
      if (!pendingOrder) return;
      pendingOrder = null;
      const staleLink = document.getElementById("orderWhatsappLink");
      if (staleLink) staleLink.dataset.orderReady = "0";
      checkout.textContent = "التالي: الدفع وصورة التحويلة ←";
      checkout.dataset.orderPrepared = "false";
      const followup = document.getElementById("paymentFollowup");
      if (followup) followup.hidden = true;
    });
  });

  /* The Firestore copy of an order lives in customer-orders.js, a module that imports
     Firebase from gstatic. If that import fails (blocked CDN, ad blocker, bad mobile
     network) the order was saved nowhere while the cart was already emptied, and the only
     record was the WhatsApp message the customer may never send. This posts the order to
     the site's own worker instead, and the cart is only cleared once a save is confirmed. */
  function persistOrderBackup(order, totals) {
    return fetch("/api/order", {
      method: "POST",
      keepalive: true,
      headers: {"content-type": "application/json", "accept": "application/json"},
      body: JSON.stringify({
        orderNumber: order.number,
        customerName: order.customerName,
        customerPhone: order.customerPhone,
        customerAddress: order.customerAddress,
        customerGovernorate: order.customerGovernorate,
        items: order.orderItems,
        totalText: totals.totalText,
        productSubtotal: totals.productSubtotal,
        discountAmount: totals.discountAmount,
        discountSource: totals.discountSource,
        autoDiscount: totals.autoDiscount,
        totalIsComplete: totals.totalIsComplete
      })
    }).then(function (response) {
      return response.ok;
    }).catch(function (error) {
      console.warn("Order backup failed:", error);
      return false;
    });
  }
  /* Saved means either copy landed: the worker row or the Firestore document. */
  function waitForOrderSave(orderNumber, backupPromise) {
    return new Promise(function (resolve) {
      let settled = false;
      function finish(saved) {
        if (settled) return;
        settled = true;
        window.removeEventListener("dawly:order-saved", onSaved);
        resolve(saved);
      }
      function onSaved(event) {
        /* Only a real save settles this. The Firestore copy reports saved:false when its
           module or quota fails; the worker copy in D1 is the one that always lands, so a
           Firestore miss must not cancel a D1 save that is still in flight. */
        const detail = event && event.detail;
        if (detail && String(detail.orderNumber) === String(orderNumber) && detail.saved) finish(true);
      }
      window.addEventListener("dawly:order-saved", onSaved);
      backupPromise.then(function (ok) { if (ok) finish(true); }).catch(function () {});
      window.setTimeout(function () { finish(false); }, 8000);
    });
  }
  
  /* ترتيب التأكيد: الدفع وصورة التحويل الأول، وبعدين بس تأكيد الطلب على واتساب. */
  let paymentProofReady = false;
  let paymentProofFile = null;
  function showPaymentProofStep() {
    const pricing = cartPricing();
    const deposit = pricing.pricedCount ? money(Math.ceil(pricing.total / 2)) : "يتحدد بعد تأكيد الأسعار";
    let box = document.getElementById("paymentProofStep");
    if (!box) {
      box = document.createElement("div");
      box.id = "paymentProofStep";
      box.style.cssText = "margin-top:12px;padding:14px;border:2px solid #16834a;border-radius:14px;line-height:1.9";
      let host = document.getElementById("checkoutPaymentStep");
      if (!host) { host = document.createElement("section"); host.id="checkoutPaymentStep"; host.hidden=true;
        host.innerHTML='<div class="dw-step-title">الدفع وصورة التحويلة</div>';
        const wa=document.getElementById("checkoutWhatsappStep");
        if (wa && wa.parentNode) wa.parentNode.insertBefore(host, wa); else checkout.parentNode.appendChild(host); }
      host.appendChild(box);
      if (!document.getElementById("backToDetailsFromPayment")) { const bb=document.createElement("button"); bb.type="button"; bb.id="backToDetailsFromPayment"; bb.className="dw-back checkout-back-button"; bb.textContent="→ الرجوع للبيانات"; bb.onclick=function(){ setCheckoutStep("details"); }; host.appendChild(bb); }
    }
    { const host2=document.getElementById("checkoutPaymentStep"); if(host2 && box.parentNode!==host2) host2.insertBefore(box, host2.children[1]||null); }
    box.innerHTML =
      '<strong style="font-size:17px">١) ادفع مقدم تأكيد الطلب 50%: ' + escapeHtml(deposit) + '</strong>' +
      '<div style="display:flex;gap:8px;flex-wrap:wrap;margin:8px 0">' +
      '<a href="https://ipn.eg/S/ycnae3087/instapay/3ZGhaU" target="_blank" rel="noopener" style="padding:10px 16px;border-radius:10px;background:#5b2d8e;color:#fff;font-weight:900;text-decoration:none">ادفع إنستا باي 01024787222</a>' +
      '<a href="http://vf.eg/vfcash?id=mt&qrId=Jv7yf5" target="_blank" rel="noopener" style="padding:10px 16px;border-radius:10px;background:#e60000;color:#fff;font-weight:900;text-decoration:none">ادفع فودافون كاش 01024097414</a></div>' +
      '<strong style="font-size:17px">٢) ارفع صورة التحويل</strong>' +
      '<label style="display:block;margin:8px 0;padding:18px;border:2px dashed #16834a;border-radius:12px;text-align:center;cursor:pointer;font-weight:900">📷 دوس هنا واختار صورة تحويل المقدم' +
      '<input id="paymentProofFile" type="file" accept="image/*" style="display:block;margin:10px auto 0;max-width:100%"></label>' +
      '<img id="paymentProofPreview" alt="صورة التحويل" style="display:none;max-width:100%;border-radius:12px;margin:8px 0">' +
      '<p id="paymentProofMsg" style="margin:6px 0;font-weight:800">لسه مفيش صورة تحويل — تأكيد الطلب مقفول لحد ما ترفعها.</p>' +
      '<strong style="font-size:17px">٣) أكّد الطلب على واتساب</strong>' +
      '<button type="button" id="confirmAfterProof" disabled style="display:block;width:100%;margin-top:8px;padding:14px;border:0;border-radius:12px;background:#16834a;color:#fff;font-family:inherit;font-size:16px;font-weight:900;cursor:pointer;opacity:.45">التالي: الإرسال على واتساب ←</button>' +
      '<small style="display:block;margin-top:6px">هتبعت على واتساب بالترتيب، كل حاجة لوحدها تحت بعضها: ١) صورة التحويلة ٢) الأوردر ٣) بياناتك.</small>';
    setCheckoutStep("payment");
    const fileInput = document.getElementById("paymentProofFile");
    const confirmBtn = document.getElementById("confirmAfterProof");
    fileInput.addEventListener("change", function () {
      const file = fileInput.files && fileInput.files[0];
      const msg = document.getElementById("paymentProofMsg");
      const img = document.getElementById("paymentProofPreview");
      if (!file) { paymentProofReady = false; paymentProofFile = null; confirmBtn.disabled = true; confirmBtn.style.opacity = ".45"; return; }
      paymentProofReady = true; paymentProofFile = file;
      confirmBtn.disabled = false; confirmBtn.style.opacity = "1";
      msg.textContent = "✓ صورة التحويلة جاهزة: " + file.name + " — دلوقتي كمّل الإرسال بالترتيب.";
      try { img.src = URL.createObjectURL(file); img.style.display = "block"; } catch (_) {}
    });
    confirmBtn.addEventListener("click", function () {
      if (!paymentProofReady) return;
      checkout.click();
    });
  }

  if (checkout) checkout.textContent = "التالي: الدفع وصورة التحويلة ←";
  checkout.addEventListener("click", function() {
    if (checkout.disabled || !cart.length) return;
    if (!paymentProofReady) { const draftCheck = buildOrderDraft(); if (!draftCheck) return; showPaymentProofStep(); return; }
    pendingOrder = buildOrderDraft();
    if (!pendingOrder) return;
    const order = pendingOrder;
    const orderTotals = {
      totalText: cartPricing().pricedCount === cartPricing().itemCount
        ? "إجمالي المنتجات: " + money(cartPricing().total)
        : "الإجمالي النهائي بعد تأكيد الأسعار",
      productSubtotal: cartPricing().total,
      /* Which discount the cart took, so the order record matches the cart the customer saw. */
      discountAmount: cartPricing().discountAmount,
      discountSource: cartPricing().discountKind,
      autoDiscount: cartPricing().discountKind === "auto" ? cartPricing().autoDiscount : 0,
      totalIsComplete: cartPricing().pricedCount === cartPricing().itemCount
    };
    // Save a durable order snapshot for the independent customer account and admin dashboard.
    // The existing WhatsApp hand-off remains unchanged.
    try {
      window.dispatchEvent(new CustomEvent("dawly:order-ready", {detail:{
        orderNumber:order.number, customerName:order.customerName,
        customerPhone:order.customerPhone, customerAddress:order.customerAddress,
        visitorId:cartVisitorId(),
        items:order.orderItems, totalText:orderTotals.totalText,
        productSubtotal:orderTotals.productSubtotal,
        discountAmount:orderTotals.discountAmount,
        discountSource:orderTotals.discountSource,
        autoDiscount:orderTotals.autoDiscount,
        totalIsComplete:orderTotals.totalIsComplete
      }}));
    } catch (orderEventError) { console.warn("تعذر تجهيز سجل الطلب:", orderEventError); }
    if (typeof window.DAWLY_TRACK_CONVERSION === "function") {
      window.DAWLY_TRACK_CONVERSION("whatsapp_order", {itemCount:order.orderItems.length,productNames:order.orderItems.map(function(item){return item.name;})});
    }
    const link = document.getElementById("orderWhatsappLink");
    const summary = document.getElementById("checkoutWhatsappSummary");
    /* الإرسال على واتساب ٣ خطوات منفصلة بالترتيب، كل حاجة لوحدها تحت بعضها:
       ١) صورة التحويلة لوحدها  ٢) الأوردر لوحده  ٣) بيانات العميل لوحدها.
       كل خطوة مقفولة لحد ما اللي قبلها تتبعت. */
    let proofBtn = document.getElementById("orderWhatsappProof");
    if (!proofBtn && link) {
      proofBtn = document.createElement("button");
      proofBtn.id = "orderWhatsappProof";
      proofBtn.type = "button";
      proofBtn.className = "checkout-back-button";
      proofBtn.style.cssText = "display:block;width:100%;margin:12px 0";
      link.insertAdjacentElement("beforebegin", proofBtn);
    }
    let customerBtn = document.getElementById("orderWhatsappCustomer");
    if (!customerBtn && link) {
      customerBtn = document.createElement("a");
      customerBtn.id = "orderWhatsappCustomer";
      customerBtn.className = "checkout-back-button";
      customerBtn.style.cssText = "display:block;width:100%;margin-top:12px;text-align:center;text-decoration:none";
      customerBtn.target = "_blank";
      customerBtn.rel = "noopener";
      link.insertAdjacentElement("afterend", customerBtn);
    }
    let partControl = document.getElementById("orderWhatsappNextPart");
    if (!partControl && link) {
      partControl = document.createElement("button");
      partControl.id = "orderWhatsappNextPart";
      partControl.type = "button";
      partControl.className = "checkout-back-button";
      partControl.style.cssText = "display:block;width:100%;margin-top:12px";
      link.insertAdjacentElement("afterend", partControl);
    }
    let proofSent = false, orderSent = false, proofChatOpened = false, nextPartIndex = 1;
    function lockStep(el, locked) {
      if (!el) return;
      el.style.opacity = locked ? ".45" : "1";
      el.style.pointerEvents = locked ? "none" : "";
      el.setAttribute("aria-disabled", locked ? "true" : "false");
    }
    function unlockOrder() {
      proofSent = true;
      if (proofBtn) proofBtn.textContent = "✓ ١) صورة التحويلة اتبعتت لوحدها";
      lockStep(link, false);
      if (summary) summary.textContent = "تمام، صورة التحويلة اتبعتت لوحدها. دلوقتي دوس «٢) ابعت الأوردر لوحده» وابعت الرسالة، وبعدها ارجع هنا.";
      if (link) link.focus();
    }
    function unlockCustomer() {
      orderSent = true;
      lockStep(customerBtn, false);
      if (summary) summary.textContent = "تمام، الأوردر اتبعت لوحده. آخر خطوة: دوس «٣) ابعت بياناتك لوحدها» وابعت الرسالة. كده الطلب رقم " + order.number + " كامل: صورة التحويلة، ثم الأوردر، ثم بياناتك.";
      if (customerBtn) customerBtn.focus();
    }
    if (link) {
      link.href = order.url;
      link.dataset.orderReady = "1";
      link.textContent = "٢) ابعت الأوردر لوحده — طلب رقم " + order.number;
      lockStep(link, true);
      link.onclick = function(event) {
        if (!proofSent) { event.preventDefault(); return; }
        link.href = order.url;
        if (order.messages.length < 2) unlockCustomer();
        else if (partControl) {
          partControl.hidden = false; partControl.disabled = false;
          partControl.textContent = "٢) كمّل الأوردر: افتح الجزء التالي (2 من " + order.messages.length + ")";
          if (summary) summary.textContent = "ابعت جزء الأوردر الأول، وارجع هنا افتح باقي الأجزاء ورا بعض، وبعد آخر جزء هتتفتح خطوة بياناتك.";
        }
      };
    }
    if (partControl) {
      partControl.hidden = true; partControl.disabled = true;
      partControl.onclick = function() {
        if (!proofSent || nextPartIndex >= order.messages.length) return;
        const partUrl = "https://wa.me/" + order.selectedAdmin + "?text=" + encodeURIComponent(order.messages[nextPartIndex]);
        window.open(partUrl, "_blank");
        nextPartIndex++;
        if (nextPartIndex < order.messages.length) partControl.textContent = "٢) كمّل الأوردر: افتح الجزء التالي (" + (nextPartIndex + 1) + " من " + order.messages.length + ")";
        else { partControl.textContent = "✓ أجزاء الأوردر كلها اتفتحت"; partControl.disabled = true; unlockCustomer(); }
      };
    }
    if (customerBtn) {
      customerBtn.hidden = false;
      customerBtn.href = order.customerUrl;
      customerBtn.textContent = "٣) ابعت بياناتك لوحدها";
      lockStep(customerBtn, true);
      customerBtn.onclick = function(event) {
        if (!orderSent) { event.preventDefault(); return; }
        customerBtn.href = order.customerUrl;
        customerBtn.textContent = "✓ ٣) بياناتك جاهزة للإرسال لوحدها";
      };
    }
    if (proofBtn) {
      proofBtn.hidden = false;
      proofBtn.textContent = "١) ابعت صورة التحويلة لوحدها";
      lockStep(proofBtn, false);
      proofBtn.onclick = function() {
        if (proofSent) return;
        if (paymentProofFile && navigator.canShare && navigator.canShare({files:[paymentProofFile]})) {
          /* الصورة لوحدها من غير أي نص معاها، والعميل يختار واتساب الدولي. */
          navigator.share({files:[paymentProofFile]}).then(unlockOrder).catch(function(error) {
            if (summary) summary.textContent = error && error.name === "AbortError"
              ? "لسه ما بعتّش صورة التحويلة. دوس «١) ابعت صورة التحويلة لوحدها» واختار واتساب وابعتها لوحدها الأول."
              : "المشاركة ما اشتغلتش. دوس الزر تاني، أو افتح واتساب وارفق صورة التحويلة لوحدها وابعتها.";
            proofChatOpened = true;
            proofBtn.textContent = "١) بعتّ صورة التحويلة؟ دوس هنا لتفعيل الخطوة ٢";
          });
        } else if (!proofChatOpened) {
          proofChatOpened = true;
          window.open(order.proofUrl, "_blank");
          proofBtn.textContent = "١) بعتّ صورة التحويلة؟ دوس هنا لتفعيل الخطوة ٢";
          if (summary) summary.textContent = "فتحنا محادثة واتساب الدولي. ارفق صورة التحويلة لوحدها وابعتها، وبعدين ارجع هنا ودوس الزر تاني عشان تتفتح خطوة الأوردر.";
        } else unlockOrder();
      };
    }
    if (summary) summary.textContent = "ابعت على واتساب بالترتيب، كل حاجة لوحدها تحت بعضها: ١) صورة التحويلة لوحدها، ٢) الأوردر لوحده" +
      (order.messages.length > 1 ? " (الأوردر متقسم " + order.messages.length + " أجزاء، ابعتهم ورا بعض)" : "") +
      "، ٣) بياناتك لوحدها. رقم الطلب " + order.number + ". ابدأ بالخطوة ١.";
    setCheckoutStep("whatsapp");
    if (proofBtn) proofBtn.focus();
    // Download the A4 packing slip separately; it contains no prices.
    downloadPackingSlip(order).catch(function(error) {
      console.error("Packing slip generation failed:", error);
      alert("تعذر تنزيل ورقة تجهيز الطلب، لكن خطوات إرسال الطلب على واتساب شغالة زي ما هي بالترتيب.");
    });
    // The order snapshot is already prepared and WhatsApp has been opened. Clear the cart
    // only after a copy of the order is confirmed saved, so a failed save cannot lose it.
    const backupPromise = persistOrderBackup(order, orderTotals);
    waitForOrderSave(order.number, backupPromise).then(function (saved) {
      if (saved) {
        cart = [];
        renderCartAndProductCards();
        /* The order is recorded: order-review-ask.js may now offer a Google review. */
        try {
          window.dispatchEvent(new CustomEvent("dawly:order-confirmed", {detail:{orderNumber:order.number}}));
        } catch (confirmEventError) { console.warn("تعذر إبلاغ صفحة التقييم:", confirmEventError); }
        return;
      }
      if (summary) {
        summary.textContent = "لم نتأكد من حفظ الطلب رقم " + order.number +
          " على السيرفر، وسلة الطلب لم تُمسح. كمّل خطوات الإرسال على واتساب بالترتيب: صورة التحويلة، ثم الأوردر، ثم بياناتك.";
      }
    });
  });

  // Keep the active checkout field visible when the mobile keyboard opens.
  function keepCheckoutFieldVisible(field) {
    if (!field || !cartDrawer || !cartDrawer.classList.contains("open")) return;
    window.setTimeout(function () {
      if (!field.isConnected || document.activeElement !== field) return;
      field.scrollIntoView({behavior:"smooth", block:"center", inline:"nearest"});
    }, 180);
  }
  cartDrawer.addEventListener("focusin", function (event) {
    if (event.target && event.target.matches(".checkout-fields input, .checkout-fields textarea")) {
      keepCheckoutFieldVisible(event.target);
    }
  });
  if (window.visualViewport) {
    window.visualViewport.addEventListener("resize", function () {
      const active = document.activeElement;
      if (active && active.matches && active.matches(".checkout-fields input, .checkout-fields textarea")) {
        keepCheckoutFieldVisible(active);
      }
    });
  }
  document.addEventListener("keydown", function (event) {
    if (event.key === "Escape") { setDrawer(false); setMobileMenu(false); setFloatingContact(false); }
  });
  const searchParam = new URLSearchParams(window.location.search).get("q");
  if (searchParam && searchParam.trim()) {
    query = searchParam;
    activeCategory = "الكل";
    activeBrand = "";
    const searchBox = document.getElementById("searchInput");
    if (searchBox) searchBox.value = searchParam;
  }
  drawCategories();
  renderBrandAvailability();
  loadAutoRules();
  renderCartAndProductCards();
  const initialParams = new URLSearchParams(window.location.search);
  if (initialParams.get("cart") === "1") {
    const directOrder = initialParams.get("direct") === "1";
    // Both flows open at the top; direct order simply opens the cart for checkout.
    setCheckoutStep(directOrder ? "details" : "review");
    setDrawer(true);
    const cleanUrl = new URL(window.location.href);
    cleanUrl.searchParams.delete("cart");
    cleanUrl.searchParams.delete("direct");
    window.history.replaceState({}, "", cleanUrl.pathname + cleanUrl.search + cleanUrl.hash);
  }
})();
