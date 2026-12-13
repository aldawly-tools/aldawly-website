/* «ثبّت التطبيق»: زرار صغير في الفوتر، مش نافذة ومش بانر فوق المنتجات.
   على أندرويد وكروم بيبان لما المتصفح يقول إن التطبيق قابل للتثبيت؛ على الآيفون مفيش حدث
   زي ده، فبيبان ومعاه تعليمات خطوتين (مشاركة ← إضافة إلى الشاشة الرئيسية). ولو التطبيق
   مفتوح أصلاً من الشاشة الرئيسية، الزرار ما بيبانش خالص. */
(function () {
  const button = document.getElementById("installApp");
  if (!button) return;
  const note = document.getElementById("installAppNote");
  const row = document.getElementById("installRow");
  const hideAll = () => {
    button.hidden = true;
    if (note) note.hidden = true;
    if (row) row.hidden = true;
  };
  const standalone = (window.matchMedia && window.matchMedia("(display-mode: standalone)").matches) || window.navigator.standalone === true;
  if (standalone) { hideAll(); return; }

  const isIOS = /iPad|iPhone|iPod/.test(navigator.userAgent) ||
    (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  let deferred = null;

  window.addEventListener("beforeinstallprompt", event => {
    event.preventDefault();
    deferred = event;
    if (row) row.hidden = false;
    button.hidden = false;
  });
  window.addEventListener("appinstalled", hideAll);

  if (isIOS) {
    if (row) row.hidden = false;
    button.hidden = false;
    button.textContent = "ثبّت التطبيق";
  }

  button.addEventListener("click", async () => {
    if (deferred) {
      deferred.prompt();
      const choice = await deferred.userChoice.catch(() => null);
      deferred = null;
      if (choice && choice.outcome === "accepted") hideAll();
      return;
    }
    /* iPhone, or a browser that installs from its own menu: the two steps, nothing else. */
    if (note) note.hidden = !note.hidden;
  });
})();
