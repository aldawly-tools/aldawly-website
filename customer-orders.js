import { initializeApp, getApps } from "https://www.gstatic.com/firebasejs/13.2.0/firebase-app.js";
import { getAuth, onAuthStateChanged } from "https://www.gstatic.com/firebasejs/13.2.0/firebase-auth.js";
import { getFirestore, doc, setDoc, serverTimestamp } from "https://www.gstatic.com/firebasejs/13.2.0/firebase-firestore.js";

const config = window.DAWLY_FIREBASE_CONFIG || {};
if (!config.projectId) {
  console.warn("Dawly customer orders: Firebase configuration is unavailable.");
} else {
  const app = getApps().length ? getApps()[0] : initializeApp(config);
  const auth = getAuth(app);
  const db = getFirestore(app);
  let authReady = false;
  let currentUser = null;
  const pending = [];

  onAuthStateChanged(auth, user => {
    currentUser = user || null;
    authReady = true;
    while (pending.length) persist(pending.shift());
  });

  async function persist(detail) {
    if (!detail || !detail.orderNumber || !Array.isArray(detail.items) || !detail.items.length) return;
    const orderNumber = String(detail.orderNumber);
    if (!/^DW-[0-9]{8}$/.test(orderNumber)) {
      console.warn("Dawly order snapshot rejected: invalid order number.");
      return;
    }
    const payload = {
      orderNumber,
      customerName: String(detail.customerName || "").slice(0, 80),
      customerPhone: String(detail.customerPhone || "").replace(/[^0-9]/g, "").slice(0, 15),
      customerAddress: String(detail.customerAddress || "").slice(0, 300),
      notes: "",
      items: detail.items.slice(0, 50).map(item => ({
        name: String(item.name || "منتج").slice(0, 160),
        qty: Math.max(1, Math.min(99, Number(item.qty) || 1)),
        unitPrice: String(item.unitPrice || "عند الاستفسار").slice(0, 80),
        unitPriceAmount: typeof item.unitPriceAmount === "number" && Number.isFinite(item.unitPriceAmount) ? item.unitPriceAmount : null,
        image: String(item.image || "").slice(0, 1000),
        imageId: String(item.imageId || "").slice(0, 120),
        code: String(item.code || "").slice(0, 80),
        brand: String(item.brand || "").slice(0, 80)
      })),
      totalText: String(detail.totalText || "الإجمالي النهائي بعد تأكيد الأسعار").slice(0, 1000),
      productSubtotal: Math.max(0, Number(detail.productSubtotal) || 0),
      totalAmount: detail.totalIsComplete ? Math.max(0, Number(detail.productSubtotal) || 0) : null,
      totalIsComplete: !!detail.totalIsComplete,
      whatsappStatus: "awaiting_customer_send",
      status: "new",
      source: "website",
      createdAt: serverTimestamp()
    };
    if (currentUser) payload.customerUid = currentUser.uid;
    try {
      await setDoc(doc(db, "orders", orderNumber), payload);
      window.dispatchEvent(new CustomEvent("dawly:order-saved", {detail:{orderNumber, saved:true}}));
      console.info("Dawly order saved:", orderNumber);
      // Tell the admin phone right away. Fire-and-forget: the order is already saved.
      try {
        fetch("/api/notify-order", {
          method: "POST",
          headers: { "content-type": "application/json", "accept": "application/json" },
          body: JSON.stringify({
            orderNumber,
            customerName: payload.customerName,
            totalText: payload.totalText
          }),
          keepalive: true
        }).catch(() => {});
      } catch (_) {}
    } catch (error) {
      console.error("Dawly order could not be saved:", error);
      window.dispatchEvent(new CustomEvent("dawly:order-saved", {detail:{orderNumber, saved:false}}));
    }
  }

  window.addEventListener("dawly:order-ready", event => {
    const detail = event && event.detail;
    if (!detail) return;
    if (!authReady) pending.push(detail);
    else persist(detail);
  });
}
