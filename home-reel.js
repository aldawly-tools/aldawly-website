/* فيديو التعريف في أعلى الرئيسية.
   - قايمة الريلز تحت: زوّد عنصر واحد وحط الملفين في /video/ وخلاص، مفيش حاجة تانية تتغير.
   - كل زيارة بتاخد ريل واحد منهم، والاختيار بيفضل ثابت طول الزيارة (حتى لو الصفحة اتعملها
     ريفريش)، والزيارة اللي بعدها مش هتاخد نفس اللي قبلها.
   - كل ريل بيشتغل بنفس الطريقة: من غير صوت، بيلف لوحده، البوستر قبل ما يبدأ، والصوت
     بالضغط وبالضغط التانية بيقفل. التحميل بعد ما الصفحة تخلص.
   - لو الجهاز طالب حركة أقل أو الشبكة بطيئة: البوستر وزر تشغيل بدل التشغيل التلقائي.
   - posterSizes اختياري: نسخ البوستر بمقاسات مختلفة، المتصفح بيختار اللي على قد الشاشة
     (شاشة الموبايل الدقيقة بتاخد 1080، والشاشة العادية بتاخد 360) عشان تطلع حادة وخفيفة. */
(function () {
  var REELS = [
    { id: "reel-a", mp4: "/video/reel-a-720.mp4", poster: "/video/reel-a-poster.jpg",
      posterSizes: [
        { src: "/video/reel-a-poster-360.jpg", w: 360 },
        { src: "/video/reel-a-poster.jpg", w: 720 },
        { src: "/video/reel-a-poster-1080.jpg", w: 1080 }
      ] },
    { id: "reel-b", mp4: "/video/reel-b-720.mp4", poster: "/video/reel-b-poster.jpg",
      posterSizes: [
        { src: "/video/reel-b-poster-360.jpg", w: 360 },
        { src: "/video/reel-b-poster.jpg", w: 720 },
        { src: "/video/reel-b-poster-1080.jpg", w: 1080 }
      ] },
    { id: "reel-c", mp4: "/video/reel-c-720.mp4", poster: "/video/reel-c-poster.jpg",
      posterSizes: [
        { src: "/video/reel-c-poster-360.jpg", w: 360 },
        { src: "/video/reel-c-poster.jpg", w: 720 },
        { src: "/video/reel-c-poster-1080.jpg", w: 1080 }
      ] }
  ];
  var MAX_REELS = 3;
  var SESSION_KEY = "dawly_reel_visit";
  var LAST_KEY = "dawly_reel_last";

  var wrap = document.getElementById("reelHero");
  if (!wrap) return;
  var video = wrap.querySelector("video");
  var frame = wrap.querySelector(".vframe");
  var sound = wrap.querySelector(".vsound");
  var play = wrap.querySelector(".vplay");
  if (!video || !frame) return;

  function readStore(store, key) {
    try { return store.getItem(key) || ""; } catch (e) { return ""; }
  }
  function writeStore(store, key, value) {
    try { store.setItem(key, value); } catch (e) {}
  }
  /* واحدة بس: هي هي. أكتر من واحدة: الزيارة الحالية بتاخد اللي اتاختارت لها، والزيارة
     الجديدة بتختار من غير اللي اتشاف قبلها، فمفيش حد بيشوف نفس الريل مرتين ورا بعض. */
  function pickReel() {
    var list = REELS.filter(function (reel) { return reel && reel.id && reel.mp4 && reel.poster; }).slice(0, MAX_REELS);
    if (!list.length) return null;
    if (list.length === 1) return list[0];
    var visit = readStore(window.sessionStorage, SESSION_KEY);
    for (var i = 0; i < list.length; i++) {
      if (list[i].id === visit) return list[i];
    }
    var last = readStore(window.localStorage, LAST_KEY);
    var pool = list.filter(function (reel) { return reel.id !== last; });
    if (!pool.length) pool = list;
    var chosen = pool[Math.floor(Math.random() * pool.length)];
    writeStore(window.sessionStorage, SESSION_KEY, chosen.id);
    writeStore(window.localStorage, LAST_KEY, chosen.id);
    return chosen;
  }

  var reel = pickReel();
  var src = reel ? reel.mp4 : (video.getAttribute("data-src") || "");
  if (reel) {
    /* البوستر والملف بيتغيّروا للريل اللي وقع عليه الاختيار. اللي في الصفحة هو الأحدث،
       فاللي مش محتاج تغيير بيفضل زي ما هو. */
    if (video.getAttribute("poster") !== reel.poster) video.setAttribute("poster", reel.poster);
    var fillImg = wrap.querySelector(".vfill");
    if (fillImg && fillImg.getAttribute("src") !== reel.poster) fillImg.setAttribute("src", reel.poster);
    var posterImg = wrap.querySelector(".vposter");
    if (posterImg) {
      if (posterImg.getAttribute("src") !== reel.poster) posterImg.setAttribute("src", reel.poster);
      /* المقاسات بتتحط كل مرة، مش بس لما الصورة تتغير، عشان الـ src اللي في الـ HTML
         يفضل مجرد احتياطي لو الجافاسكريبت ماشتغلش. */
      var set = "";
      if (reel.posterSizes && reel.posterSizes.length) {
        set = reel.posterSizes.map(function (v) { return v.src + " " + v.w + "w"; }).join(", ");
      }
      if (set) {
        if (posterImg.getAttribute("srcset") !== set) {
          posterImg.setAttribute("srcset", set);
          posterImg.setAttribute("sizes", "(max-width: 700px) 100vw, 420px");
        }
      } else if (posterImg.hasAttribute("srcset")) {
        posterImg.removeAttribute("srcset");
        posterImg.removeAttribute("sizes");
      }
    }
    if (video.getAttribute("data-src") !== reel.mp4) video.setAttribute("data-src", reel.mp4);
    frame.setAttribute("data-reel-id", reel.id);
  }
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
    if (sound && event.target === sound) return;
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
