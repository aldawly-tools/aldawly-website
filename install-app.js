/* «ثبّت التطبيق»: زرار في الفوتر.
   - لو المتصفح بعت حدث التثبيت (أندرويد/كروم)، الضغطة بتفتح نافذة التثبيت على طول.
   - لو الحدث لسه ما جاش أو المتصفح ما بيبعتوش (آيفون، أو التطبيق متثبت أصلاً،
     أو المتصفح بيمنع الحدث)، الضغطة بتوري خطوات التثبيت اليدوي حسب الجهاز،
     بدل ما الزرار يبقى شكله شغال وهو ما بيعملش حاجة.
   - ولو التطبيق مفتوح أصلاً من الشاشة الرئيسية، الزرار ما بيبانش خالص.
   ملحوظة: الستايل اللي في الصفحة بيحط display على الزرار والصف، وده بيغلب خاصية
   hidden، فالإظهار والإخفاء هنا بالـ style.display نفسه مش بـ hidden بس. */
(function () {
  const button = document.getElementById("installApp");
  if (!button) return;
  const note = document.getElementById("installAppNote");
  const row = document.getElementById("installRow");
  const show = el => { if (el) { el.hidden = false; el.style.display = el === row ? "flex" : el === button ? "inline-flex" : "block"; } };
  const hide = el => { if (el) { el.hidden = true; el.style.display = "none"; } };
  const hideAll = () => { hide(button); hide(note); hide(row); };
  const standalone = (window.matchMedia && window.matchMedia("(display-mode: standalone)").matches) || window.navigator.standalone === true;
  if (standalone) { hideAll(); return; }

  const isIOS = /iPad|iPhone|iPod/.test(navigator.userAgent) ||
    (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  /* الحدث ممكن يكون اتلقط بدري في أول الصفحة قبل ما الملف ده يتحمل. */
  let deferred = window.__dawlyInstallPrompt || null;

  const manualSteps = isIOS
    ? "على الآيفون: اضغط زرار المشاركة ⬆︎ تحت في سفاري، وبعدها اختار «إضافة إلى الشاشة الرئيسية»."
    : "من متصفح كروم: اضغط التلات نقط ⋮ فوق، وبعدها اختار «تثبيت التطبيق» أو «إضافة إلى الشاشة الرئيسية». لو لقيت «الدولي» متثبت أصلاً، افتحه من شاشة الموبايل.";
  if (note) note.textContent = manualSteps;

  /* الزرار بيبان على طول (إلا لو التطبيق مفتوح من الشاشة الرئيسية):
     إخفاؤه لحد ما حدث التثبيت ييجي كان بيخلي ناس كتير ما تلاقيهوش،
     وظهوره من غير ما يعمل حاجة كان بيبان عطل. */
  show(row); show(button); hide(note);

  window.addEventListener("beforeinstallprompt", event => {
    event.preventDefault();
    deferred = event;
    window.__dawlyInstallPrompt = event;
    show(row); show(button);
  });
  window.addEventListener("appinstalled", hideAll);

  button.addEventListener("click", async () => {
    if (deferred) {
      try {
        deferred.prompt();
        const choice = await deferred.userChoice.catch(() => null);
        deferred = null;
        window.__dawlyInstallPrompt = null;
        if (choice && choice.outcome === "accepted") { hideAll(); return; }
      } catch (_) { deferred = null; }
    }
    /* مفيش نافذة تثبيت جاهزة: وري الخطوات اليدوية حسب الجهاز. */
    if (note) {
      const opening = note.style.display === "none" || note.hidden;
      if (opening) show(note); else hide(note);
    }
  });
})();
