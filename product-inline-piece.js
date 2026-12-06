import { initializeApp, getApps } from "https://www.gstatic.com/firebasejs/13.2.0/firebase-app.js";
import { getAuth, onAuthStateChanged } from "https://www.gstatic.com/firebasejs/13.2.0/firebase-auth.js";
import { getFirestore, doc, updateDoc, serverTimestamp } from "https://www.gstatic.com/firebasejs/13.2.0/firebase-firestore.js";

(function () {
  const config = window.DAWLY_FIREBASE_CONFIG || {};
  const allowed = new Set(["elgoharemahmoud@gmail.com", "ahmedelgohare90@gmail.com"]);
  if (!config.apiKey || !config.projectId) return;
  const app = getApps().length ? getApps()[0] : initializeApp(config);
  const auth = getAuth(app);
  const db = getFirestore(app);
  let adminReady = false;
  const busy = new Set();
  const pieceStyle = document.createElement("style");
  pieceStyle.textContent = ".product-price-note{display:inline-flex!important;align-items:center;margin:5px 0 0 6px;padding:5px 9px;border:1px solid #f1c2c6;border-radius:8px;background:#fff2f3;color:#b20f1b!important;font-size:11px!important;font-weight:900!important;line-height:1.5;white-space:normal}";
  document.head.appendChild(pieceStyle);

  function productIdFor(priceNode) {
    const article = priceNode.closest("article");
    const add = article && article.querySelector("[data-add]");
    if (add && add.getAttribute("data-add")) return String(add.getAttribute("data-add"));
    if (priceNode.closest("#productDetail")) return new URLSearchParams(location.search).get("id") || "";
    return "";
  }
  function applyLabel(priceNode, enabled) {
    let note = priceNode.querySelector(".product-price-note");
    if (enabled && !note) {
      note = document.createElement("small");
      note.className = "product-price-note";
      note.textContent = " · متاح البيع بالقطعة";
      priceNode.appendChild(note);
    } else if (!enabled && note) note.remove();
  }
  function addEditor(priceNode) {
    if (!adminReady || priceNode.querySelector(".dawly-piece-admin-toggle")) return;
    const id = productIdFor(priceNode);
    if (!id) return;
    const button = document.createElement("button");
    button.type = "button";
    button.className = "dawly-piece-admin-toggle";
    button.textContent = "تعديل";
    button.title = "تعديل إتاحة البيع بالقطعة";
    button.setAttribute("aria-label", "تعديل إتاحة البيع بالقطعة");
    button.style.cssText = "display:inline-flex;align-items:center;margin-inline-start:8px;padding:3px 8px;border:1px solid #d71920;border-radius:7px;background:#fff;color:#b9151d;font:700 11px inherit;cursor:pointer;vertical-align:middle";
    button.addEventListener("click", async function () {
      if (busy.has(id)) return;
      const next = !priceNode.querySelector(".product-price-note");
      if (!window.confirm(next ? "تفعيل عبارة «متاح البيع بالقطعة» لهذا المنتج؟" : "إلغاء عبارة «متاح البيع بالقطعة» لهذا المنتج؟")) return;
      busy.add(id); button.disabled = true; button.textContent = "جارٍ الحفظ...";
      try {
        await updateDoc(doc(db, "products", id), { saleByPiece: next, updatedAt: serverTimestamp() });
        applyLabel(priceNode, next);
        try {
          const key = "aldawly_catalog_cache_v1";
          const cached = JSON.parse(localStorage.getItem(key) || "null");
          if (cached && Array.isArray(cached.products)) {
            cached.products = cached.products.map(p => String(p.id) === id ? Object.assign({}, p, {saleByPiece:next}) : p);
            cached.savedAt = Date.now(); localStorage.setItem(key, JSON.stringify(cached));
          }
        } catch (_) {}
        button.textContent = "تم الحفظ";
        setTimeout(() => { if (button.isConnected) button.textContent = "تعديل"; }, 1600);
      } catch (error) {
        console.error("Inline product update failed", error);
        alert("تعذر حفظ التعديل. تأكد من تسجيل الدخول بحساب الإدارة وصلاحيات Firestore.");
        button.textContent = "تعديل";
      } finally { busy.delete(id); button.disabled = false; }
    });
    priceNode.appendChild(button);
  }
  function scan() {
    document.querySelectorAll(".product-price, .product-detail-price").forEach(function(priceNode) {
      const id = productIdFor(priceNode);
      const item = (window.DAWLY_PRODUCTS || []).find(function(product) {
        return String(product._docId || product.id) === String(id);
      });
      if (item) applyLabel(priceNode, item.saleByPiece === true);
      if (adminReady) addEditor(priceNode);
    });
  }
  window.addEventListener("dawly-products-updated", scan);
  onAuthStateChanged(auth, user => {
    adminReady = !!(user && user.emailVerified === true && user.email && allowed.has(user.email.toLowerCase()));
    if (adminReady) scan();
    else document.querySelectorAll(".dawly-piece-admin-toggle").forEach(node => node.remove());
  });
  new MutationObserver(scan).observe(document.documentElement, {childList:true, subtree:true});
  scan();
})();