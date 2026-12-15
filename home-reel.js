/* فيديو التعريف في أعلى الرئيسية.
   - بيبدأ دايمًا من غير صوت، ويلف لوحده.
   - التحميل بعد ما الصفحة تخلص، فمفيش أي حاجة مستنية الفيديو.
   - لو الجهاز طالب حركة أقل أو الشبكة بطيئة: البوستر وزر تشغيل بدل التشغيل التلقائي.
   - الضغط على الفيديو بيفتح الصوت، والضغط تاني بيقفله. */
(function () {
  var wrap = document.getElementById("reelHero");
  if (!wrap) return;
  var video = wrap.querySelector("video");
  var frame = wrap.querySelector(".vframe");
  var sound = wrap.querySelector(".vsound");
  var play = wrap.querySelector(".vplay");
  if (!video || !frame) return;
  var src = video.getAttribute("data-src") || "";
  if (!src) return;

  function slowConnection() {
    var c = navigator.connection || navigator.mozConnection || navigator.webkitConnection || {};
    if (c.saveData) return true;
    var type = String(c.effectiveType || "");
    return type === "slow-2g" || type === "2g" || type === "3g";
  }
  function reducedMotion() {
    try { return window.matchMedia("(prefers-reduced-motion: reduce)").matches; } catch (e) { return false; }
  }
  function loadVideo() {
    if (video.getAttribute("data-loaded") === "1") return;
    video.setAttribute("data-loaded", "1");
    video.src = src;
    try { video.load(); } catch (e) {}
  }
  function showPlay() { if (play) play.hidden = false; }
  function hidePlay() { if (play) play.hidden = true; }
  function setSound(on) {
    video.muted = !on;
    if (!sound) return;
    sound.setAttribute("aria-pressed", on ? "true" : "false");
    sound.setAttribute("aria-label", on ? "اكتم الصوت" : "شغّل الصوت");
    sound.title = on ? "اكتم الصوت" : "شغّل الصوت";
  }
  function start() {
    loadVideo();
    var attempt = video.play();
    if (attempt && attempt.catch) attempt.catch(function () { showPlay(); });
  }
  function afterIdle(fn) {
    if ("requestIdleCallback" in window) window.requestIdleCallback(fn, { timeout: 4000 });
    else window.setTimeout(fn, 1200);
  }

  setSound(false);
  if (reducedMotion() || slowConnection()) {
    /* مش بنشغّل لوحده: البوستر واقف وزر التشغيل هو الطريق. */
    showPlay();
  } else if (document.readyState === "complete") {
    afterIdle(start);
  } else {
    window.addEventListener("load", function () { afterIdle(start); }, { once: true });
  }

  frame.addEventListener("click", function (event) {
    if (play && !play.hidden && event.target !== sound) {
      hidePlay();
      start();
      return;
    }
    if (video.paused) { hidePlay(); start(); return; }
    setSound(video.muted);
  });
  if (sound) {
    sound.addEventListener("click", function (event) {
      event.stopPropagation();
      if (video.paused) { hidePlay(); start(); setSound(true); return; }
      setSound(video.muted);
    });
  }
  if (play) {
    play.addEventListener("click", function (event) {
      event.stopPropagation();
      hidePlay();
      start();
    });
  }
  video.addEventListener("playing", function () { frame.classList.add("playing"); hidePlay(); });
})();
