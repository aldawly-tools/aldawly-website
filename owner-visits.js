/* A small visits strip at the top of the store, for the store admin only.

   The numbers come from /api/visit-counts, and that endpoint refuses every GET that does not
   carry a signed-in store admin's Firebase token (adminEmailFromRequest in worker-core.js).
   So the strip is admin-only on the server; hiding it here is only the second half. A visitor
   with no admin session gets a 401 and the strip never appears. Aggregates only: no visitor
   ids, no pages, nothing about who visited. */
(async function ownerVisits() {
  const ADMIN_EMAILS = new Set(["elgoharemahmoud@gmail.com", "ahmedelgohare90@gmail.com"]);
  const API = "/api/visit-counts";
  if (!document.querySelector("main")) return;

  const cairoDay = () => {
    const parts = new Intl.DateTimeFormat("en-CA", {
      timeZone: "Africa/Cairo", year: "numeric", month: "2-digit", day: "2-digit"
    }).formatToParts(new Date());
    const pick = type => parts.find(item => item.type === type).value;
    return pick("year") + "-" + pick("month") + "-" + pick("day");
  };
  const num = value => new Intl.NumberFormat("ar-EG").format(Number(value) || 0);

  let token = "";
  try {
    const [{ initializeApp, getApps }, { getAuth, onAuthStateChanged }] = await Promise.all([
      import("https://www.gstatic.com/firebasejs/13.2.0/firebase-app.js"),
      import("https://www.gstatic.com/firebasejs/13.2.0/firebase-auth.js")
    ]);
    const config = window.DAWLY_FIREBASE_CONFIG;
    if (!config) return;
    const app = getApps().length ? getApps()[0] : initializeApp(config);
    const auth = getAuth(app);
    const user = await new Promise(resolve => {
      let stop = () => {};
      stop = onAuthStateChanged(auth, current => { stop(); resolve(current); }, () => resolve(null));
    });
    if (!user || !ADMIN_EMAILS.has(String(user.email || "").toLowerCase())) return;
    const trusted = user.emailVerified === true ||
      (Array.isArray(user.providerData) && user.providerData.some(provider => provider.providerId === "google.com"));
    if (!trusted) return;
    token = await user.getIdToken();
  } catch (_) {
    return;
  }

  let counts = null;
  try {
    const response = await fetch(API + "?day=" + encodeURIComponent(cairoDay()), {
      headers: { accept: "application/json", authorization: "Bearer " + token },
      cache: "no-store"
    });
    if (!response.ok) return;
    counts = await response.json();
  } catch (_) {
    return;
  }
  if (!counts) return;

  const host = document.querySelector("main");
  if (!host || document.getElementById("ownerVisitsStrip")) return;

  const strip = document.createElement("div");
  strip.id = "ownerVisitsStrip";
  strip.setAttribute("role", "status");
  strip.style.cssText = [
    "display:flex", "align-items:center", "justify-content:center", "gap:14px",
    "flex-wrap:wrap", "margin:10px auto 0", "padding:8px 16px", "width:fit-content",
    "max-width:calc(100% - 24px)", "box-sizing:border-box",
    "border:1px solid rgba(215,25,32,.28)", "border-radius:999px",
    "background:rgba(215,25,32,.06)", "color:#f2f2f2",
    "font:600 13px/1.6 system-ui,'Segoe UI',Tahoma,sans-serif", "letter-spacing:0",
    "direction:rtl", "text-align:center", "backdrop-filter:blur(6px)"
  ].join(";");
  const item = (label, value) =>
    '<span style="display:inline-flex;align-items:baseline;gap:6px">' +
      '<span style="color:#b9b9b9;font-weight:600">' + label + "</span>" +
      '<b style="color:#fff;font-weight:900;font-size:15px">' + num(value) + "</b>" +
    "</span>";
  strip.innerHTML =
    '<span aria-hidden="true" style="width:7px;height:7px;border-radius:50%;background:#d71920;box-shadow:0 0 0 3px rgba(215,25,32,.18);flex:0 0 auto"></span>' +
    item("زيارات الموقع", counts.total) +
    '<span aria-hidden="true" style="color:#5d5d5d">•</span>' +
    item("النهاردة", counts.today) +
    '<span style="color:#8f8f8f;font-weight:600;font-size:11px">لوحة الأدمن</span>';
  host.insertBefore(strip, host.firstChild);
})();
