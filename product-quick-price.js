import { initializeApp, getApps } from "https://www.gstatic.com/firebasejs/13.2.0/firebase-app.js";
import { getAuth, onAuthStateChanged } from "https://www.gstatic.com/firebasejs/13.2.0/firebase-auth.js";

/*
  Owner-only "تعديل السعر" button on the product page price.
  The editing sheet itself lives in product-inline-piece.js (window.DawlyOwnerEdit),
  so the price is written the same way from the card and from the product page.
*/
(function () {
  "use strict";

  const config = window.DAWLY_FIREBASE_CONFIG || {};
  if (!config.apiKey || !config.projectId) return;

  // Same two accounts the admin panel accepts (admin.html ADMIN_EMAILS).
  const OWNER_EMAILS = ["elgoharemahmoud@gmail.com", "ahmedelgohare90@gmail.com"];

  const app = getApps().length ? getApps()[0] : initializeApp(config);
  const auth = getAuth(app);

  const style = document.createElement("style");
  style.textContent = ".quick-price-edit{margin-inline-start:9px;padding:7px 12px;border:1px solid #d71920;border-radius:9px;background:#fff;color:#c8101e;font:800 12px Tahoma,Arial,sans-serif;cursor:pointer;vertical-align:middle}";
  document.head.appendChild(style);

  let owner = null;

  function isOwner(user) {
    if (!user || !user.email) return false;
    if (OWNER_EMAILS.indexOf(String(user.email).toLowerCase()) === -1) return false;
    const google = Array.isArray(user.providerData) && user.providerData.some(function (provider) {
      return provider && provider.providerId === "google.com";
    });
    return user.emailVerified === true || google;
  }

  function productId() {
    return new URLSearchParams(location.search).get("id") || "";
  }

  function sync() {
    const box = document.querySelector("#productDetail .product-detail-price");
    if (!box) return;
    let button = box.querySelector(".quick-price-edit");
    if (!owner) {
      if (button) button.remove();
      return;
    }
    if (button) return;
    button = document.createElement("button");
    button.type = "button";
    button.className = "quick-price-edit";
    button.textContent = "تعديل السعر";
    button.setAttribute("aria-label", "تعديل سعر هذا المنتج");
    button.addEventListener("click", function () {
      const id = productId();
      if (!id) return;
      if (window.DawlyOwnerEdit && typeof window.DawlyOwnerEdit.open === "function") {
        window.DawlyOwnerEdit.open(id, box);
      } else {
        alert("حدّث الصفحة (Ctrl+Shift+R) وجرب تاني.");
      }
    });
    box.appendChild(button);
  }

  onAuthStateChanged(auth, function (user) {
    owner = isOwner(user) ? user : null;
    sync();
  });

  const root = document.getElementById("productDetail");
  if (root) new MutationObserver(sync).observe(root, { childList: true, subtree: true });
  window.addEventListener("dawly-products-updated", sync);
  sync();
})();
