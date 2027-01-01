/* Visitor counter backed by Cloudflare D1. Authenticated store admins are excluded. */
(async function initVisitorCounter() {
  const totalNode = document.getElementById("siteVisitsTotal");
  const todayNode = document.getElementById("siteVisitsToday");
  if (!totalNode && !todayNode) return;

  const format = value => new Intl.NumberFormat("ar-EG").format(value);
  const VISIT_API = "https://aldawly-website.pages.dev/api/visit-counts";
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Africa/Cairo", year: "numeric", month: "2-digit", day: "2-digit"
  }).formatToParts(new Date());
  const part = type => parts.find(item => item.type === type).value;
  const day = part("year") + "-" + part("month") + "-" + part("day");
  const adminEmails = new Set(["elgoharemahmoud@gmail.com", "ahmedelgohare90@gmail.com"]);
  /* «متحسبش زياراتى»: علامة على الجهاز نفسه بيكتبها المفتاح اللي في لوحة الأرقام. الجهاز اللي
     عليها ما بيسجلش زيارة، حتى لو مش مسجل دخول بلوحة الإدارة. */
  let selfHidden = false;
  try { selfHidden = window.__aldawlyAnalyticsExcluded === true || localStorage.getItem("dawly_hide_my_visits_v1") === "1"; } catch (error) {}

  // Check the persisted Firebase login before recording the page view.
  let isAdmin = false;
  let adminToken = "";
  try {
    const [{ initializeApp, getApps }, { getAuth, onAuthStateChanged }] = await Promise.all([
      import("https://www.gstatic.com/firebasejs/13.2.0/firebase-app.js"),
      import("https://www.gstatic.com/firebasejs/13.2.0/firebase-auth.js")
    ]);
    const config = window.DAWLY_FIREBASE_CONFIG;
    if (config) {
      const app = getApps().length ? getApps()[0] : initializeApp(config);
      const auth = getAuth(app);
      const user = await new Promise(resolve => {
        let unsubscribe = () => {};
        unsubscribe = onAuthStateChanged(auth, currentUser => {
          unsubscribe();
          resolve(currentUser);
        }, () => resolve(null));
      });
      isAdmin = !!(user && adminEmails.has(String(user.email || "").toLowerCase()) &&
        (user.emailVerified === true || (Array.isArray(user.providerData) && user.providerData.some(provider => provider.providerId === "google.com"))));
      if (isAdmin) adminToken = await user.getIdToken().catch(() => "");
    }
  } catch (error) {
    console.warn("Could not verify admin session for visitor counter:", error);
  }

  /* His own browser is not a visitor. Tell the server once per page load so this device's
     views stop being counted, and so it holds for the panel and the store alike. */
  if (isAdmin && adminToken) {
    fetch(VISIT_API.replace("/api/visit-counts", "/api/admin/owner-device"), {
      method: "POST",
      headers: { accept: "application/json", authorization: "Bearer " + adminToken },
      cache: "no-store"
    }).catch(() => {});
  }

  try {
    if (!isAdmin && !selfHidden) {
      let visitorId = "";
      try { visitorId = localStorage.getItem("aldawly_visitor_id") || ""; } catch (error) {}
      if (!/^[A-Za-z0-9-]{16,80}$/.test(visitorId)) {
        visitorId = crypto.randomUUID ? crypto.randomUUID() :
          "v-" + Math.random().toString(36).slice(2) + Date.now().toString(36);
        try { localStorage.setItem("aldawly_visitor_id", visitorId); } catch (error) {}
      }

      const visitFlag = "aldawly_visit_logged_" + day;
      let alreadyLogged = false;
      try { alreadyLogged = localStorage.getItem(visitFlag) === "1"; } catch (error) {}
      if (!alreadyLogged) {
        const record = await fetch(VISIT_API, {
          method: "POST",
          headers: { "content-type": "application/json", "accept": "application/json" },
          body: JSON.stringify({ visitorId, day }),
          cache: "no-store"
        });
        if (!record.ok) throw new Error("Visit record endpoint returned " + record.status);
        try { localStorage.setItem(visitFlag, "1"); } catch (error) {}
      }
    }

    const response = await fetch(VISIT_API + "?day=" + encodeURIComponent(day), {
      method: "GET", cache: "no-store", headers: { "accept": "application/json" }
    });
    if (!response.ok) throw new Error("Visit count endpoint returned " + response.status);
    const counts = await response.json();
    if (totalNode) totalNode.textContent = format(Number(counts.total) || 0);
    if (todayNode) todayNode.textContent = format(Number(counts.today) || 0);
  } catch (error) {
    console.warn("Visitor counter unavailable:", error);
    if (totalNode) totalNode.textContent = "—";
    if (todayNode) todayNode.textContent = "—";
  }
})();