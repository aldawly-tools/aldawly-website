import { getApps, getApp, initializeApp } from "https://www.gstatic.com/firebasejs/13.2.0/firebase-app.js";
import {
  collection, doc, getDocs, getFirestore, limit, orderBy, query, serverTimestamp, setDoc
} from "https://www.gstatic.com/firebasejs/13.2.0/firebase-firestore.js";

(function () {
  const root = document.getElementById("productDetail");
  if (!root) return;
  const productId = new URLSearchParams(location.search).get("id");
  if (!productId) return;
  const config = window.DAWLY_FIREBASE_CONFIG || {};
  if (!config.apiKey || !config.projectId) return;

  const app = getApps().length ? getApp() : initializeApp(config);
  const db = getFirestore(app);
  const reviewsRef = collection(db, "productReviews", String(productId), "reviews");
  const section = document.createElement("section");
  section.className = "product-reviews";
  section.innerHTML = `
    <div class="reviews-heading"><div><h2>تقييمات العملاء</h2><p>شاركنا رأيك في المنتج ليستفيد باقي العملاء</p></div><div class="reviews-summary" id="reviewsSummary">لا توجد تقييمات بعد</div></div>
    <div class="reviews-list" id="reviewsList"><p class="reviews-empty">جارٍ تحميل التقييمات…</p></div>
    <form class="review-form" id="reviewForm">
      <h3>أضف تقييمك</h3>
      <label for="reviewName">اسمك (اختياري)</label><input id="reviewName" maxlength="40" placeholder="اكتب اسمك">
      <label>تقييمك</label><div class="review-stars" role="radiogroup" aria-label="اختر عدد النجوم">
        ${[1,2,3,4,5].map(n => `<button type="button" class="review-star" data-rating="${n}" aria-label="${n} نجوم" aria-pressed="false">★</button>`).join("")}
      </div>
      <label for="reviewText">تعليقك (اختياري)</label><textarea id="reviewText" maxlength="500" rows="3" placeholder="اكتب تجربتك مع المنتج"></textarea>
      <button class="button-primary" type="submit" id="submitReview" disabled>إرسال التقييم</button>
      <p class="review-status" id="reviewStatus" aria-live="polite">اختر عدد النجوم أولًا. التقييمات عامة وغير مرتبطة بعملية شراء مؤكدة.</p>
    </form>`;
  /* The section is built here but only attached once there is something to show: a product
     with no ratings must look exactly as it did before this feature existed. It is attached
     after the product itself has painted, because the detail view replaces its own contents
     when the product arrives. */
  function attach() {
    const host = document.getElementById("productDetail");
    if (!host || section.isConnected) return;
    host.appendChild(section);
  }

  let selectedRating = 0;
  const stars = section.querySelectorAll("[data-rating]");
  const form = section.querySelector("#reviewForm");
  const submit = section.querySelector("#submitReview");
  const status = section.querySelector("#reviewStatus");
  const list = section.querySelector("#reviewsList");
  const summary = section.querySelector("#reviewsSummary");
  stars.forEach(button => button.addEventListener("click", () => {
    selectedRating = Number(button.dataset.rating);
    stars.forEach(star => {
      const active = Number(star.dataset.rating) <= selectedRating;
      star.classList.toggle("active", active);
      star.setAttribute("aria-pressed", String(Number(star.dataset.rating) === selectedRating));
    });
    submit.disabled = false;
  }));

  function safe(value) {
    return String(value || "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  }
  function renderReviews(items) {
    if (!items.length) {
      /* Nothing at all: no stars, no count, no empty box. */
      section.remove();
      return;
    }
    attach();
    window.setTimeout(attach, 900);
    window.setTimeout(attach, 2200);
    const average = items.reduce((sum, item) => sum + Number(item.rating || 0), 0) / items.length;
    summary.innerHTML = '<strong>' + average.toFixed(1) + ' ★</strong><span>' + items.length + ' تقييم</span>';
    /* The page shows the newest few comments, not the whole archive: the stars and the count
       carry the summary, and the wall of text is what he asked to keep short. */
    list.innerHTML = items.slice(0, 3).map(item =>
      '<article class="review-item"><div class="review-item-head"><strong>' + safe(item.name || "عميل") + '</strong><span class="review-item-stars">' + "★".repeat(Math.max(0, Math.min(5, Number(item.rating) || 0))) + '</span></div>' +
      (item.text ? '<p>' + safe(item.text) + '</p>' : '') + '</article>'
    ).join("");
  }

  let loadedReviews = [];
  async function loadReviews() {
    try {
      const snapshot = await getDocs(query(reviewsRef, orderBy("createdAt", "desc"), limit(30)));
      /* Only approved reviews are shown. A review with no approved field predates moderation,
         so it stays visible; only an explicit false hides one. */
      loadedReviews = snapshot.docs.map(item => item.data()).filter(item => item.approved !== false);
      renderReviews(loadedReviews);
    } catch (error) {
      console.warn("Reviews could not be loaded:", error);
      list.innerHTML = '<p class="reviews-empty">تعذر تحميل التقييمات حاليًا.</p>';
    }
  }
  // One bounded read per product page; avoid a persistent listener for public reviews.
  loadReviews();

  form.addEventListener("submit", async event => {
    event.preventDefault();
    if (!selectedRating) return;
    submit.disabled = true;
    status.textContent = "جارٍ إرسال تقييمك…";
    const name = form.querySelector("#reviewName").value.trim().slice(0,40);
    const text = form.querySelector("#reviewText").value.trim().slice(0,500);
    try {
      /* A new review waits for the owner. It is written unapproved, and a copy goes to
         pendingReviews so the panel can list what needs approving without a collection-group
         query or a new index. */
      const reviewRef = doc(collection(db, "productReviews", String(productId), "reviews"));
      await setDoc(reviewRef, {rating:selectedRating, name, text, approved:false, createdAt:serverTimestamp()});
      await setDoc(doc(db, "pendingReviews", String(productId) + "__" + reviewRef.id), {productId:String(productId), reviewId:reviewRef.id, rating:selectedRating, name, text, createdAt:serverTimestamp()})
        .catch(mirrorError => console.warn("Pending review mirror failed:", mirrorError));
      form.reset();
      selectedRating = 0;
      stars.forEach(star => { star.classList.remove("active"); star.setAttribute("aria-pressed","false"); });
      status.textContent = "شكرًا لك، تم إرسال تقييمك وسيظهر بعد مراجعة المتجر.";
    } catch (error) {
      console.error("Review submission failed:", error);
      status.textContent = "تعذر إرسال التقييم. يلزم تفعيل قواعد تقييمات العملاء في Firebase أولًا.";
      submit.disabled = false;
    }
  });
})();