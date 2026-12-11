/* الدولي - البحث الصوتي في الهيدر.
   نسخة 2026-12-11: قبل ما نبدأ التسجيل بنطلب الميكروفون بـ getUserMedia، عشان
   المتصفح يسأل على الإذن فعلاً ويفتح الجهاز، وبعدها بنبدأ التسجيل. ولو مفيش
   ميكروفون أو الإذن مرفوض أو الجهاز مشغول، بنقول السبب الحقيقي بدل رسالة واحدة
   عامة. الأعطال بتظهر على الشاشة تحت خانة البحث، ولغة الاستماع بتنزل من ar-EG
   لـ ar لـ en-US لو المتصفح مش بيدعمها. */
(function () {
  "use strict";
  var BUILD="2026-12-11 mic-preflight";
  try{console.info("[dawly-voice] build "+BUILD);}catch(e){}
  var input=document.getElementById("searchInput");
  var form=document.getElementById("searchForm");
  if(!input||!form||form.querySelector(".dawly-voice-search"))return;

  var SpeechRecognition=window.SpeechRecognition||window.webkitSpeechRecognition;
  var LANGS=["ar-EG","ar","en-US"];
  var LANG_NAMES={"ar-EG":"العربي المصري","ar":"العربي","en-US":"الإنجليزي"};
  var langIndex=0;

  /* ---------- سطر الحالة اللي تحت خانة البحث ---------- */
  var statusEl=null,hideTimer=null;

  function ensureStatus(){
    if(statusEl&&statusEl.parentNode)return statusEl;
    statusEl=document.createElement("div");
    statusEl.className="dawly-voice-status";
    statusEl.setAttribute("role","status");
    statusEl.setAttribute("aria-live","polite");
    statusEl.style.cssText="position:absolute;z-index:2147483000;box-sizing:border-box;display:none;background:#fff;border:1px solid #e6b9be;border-radius:10px;box-shadow:0 10px 26px rgba(18,23,28,.18);padding:9px 12px;font-family:'Cairo',Tahoma,Arial,sans-serif;font-size:12.5px;line-height:1.65;direction:rtl;text-align:right;color:#20252b;cursor:pointer";
    statusEl.addEventListener("click",hideStatus);
    document.body.appendChild(statusEl);
    return statusEl;
  }

  function placeStatus(){
    if(!statusEl||!statusEl.parentNode||statusEl.style.display==="none")return;
    var rect=form.getBoundingClientRect();
    var scrollX=window.pageXOffset||document.documentElement.scrollLeft||0;
    var scrollY=window.pageYOffset||document.documentElement.scrollTop||0;
    var width=Math.max(200,Math.min(Math.round(rect.width),Math.round(window.innerWidth)-24));
    statusEl.style.top=Math.round(rect.bottom+scrollY+6)+"px";
    statusEl.style.left=Math.round(rect.left+scrollX)+"px";
    statusEl.style.width=width+"px";
  }

  function hideStatus(){
    clearTimeout(hideTimer);
    if(statusEl)statusEl.style.display="none";
  }

  function showStatus(message,kind,code,ms){
    var el=ensureStatus();
    el.textContent="";
    var text=document.createElement("span");
    text.textContent=message;
    el.appendChild(text);
    if(code){
      var tag=document.createElement("span");
      tag.textContent=" ["+code+"]";
      tag.style.cssText="display:inline-block;margin-inline-start:2px;font-family:ui-monospace,Menlo,Consolas,monospace;font-size:10.5px;color:#8b939b;direction:ltr";
      el.appendChild(tag);
    }
    el.style.borderInlineStart="3px solid "+(kind==="error"?"#d71920":kind==="ok"?"#1f8a4c":"#c98a12");
    el.style.color=kind==="error"?"#8c0014":"#20252b";
    el.style.display="block";
    placeStatus();
    clearTimeout(hideTimer);
    hideTimer=setTimeout(hideStatus,ms||(kind==="error"?20000:9000));
  }

  window.addEventListener("scroll",placeStatus,{passive:true});
  window.addEventListener("resize",placeStatus);

  /* ---------- زرار الميكروفون (نفس الشكل والمكان) ---------- */
  var button=document.createElement("button");
  button.type="button";
  button.className="dawly-voice-search";
  button.setAttribute("aria-label","البحث بالصوت");
  button.setAttribute("title","البحث بالصوت");
  button.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="9" y="2.5" width="6" height="12" rx="3"/><path d="M5.5 10.5a6.5 6.5 0 0 0 13 0M12 17v4m-4 0h8"/></svg>';
  button.style.cssText="display:inline-flex;align-items:center;justify-content:center;flex:0 0 42px;width:42px;min-width:42px;height:42px;padding:0;border:0;background:transparent;color:inherit;cursor:pointer;border-radius:10px";
  var svg=button.querySelector("svg");
  svg.style.cssText="width:21px;height:21px;fill:none;stroke:currentColor;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round";

  var recognition=null,listening=false,finalText="",errorSeen=false;
  var starting=false,retriedAudio=false,stream=null;
  var startWatch=null,resultWatch=null;

  function clearWatches(){clearTimeout(startWatch);clearTimeout(resultWatch);startWatch=null;resultWatch=null;}

  function stopStream(){
    if(!stream)return;
    try{stream.getTracks().forEach(function(track){try{track.stop();}catch(e){}});}catch(e){}
    stream=null;
  }

  function note(code,stage,extra){
    var info={code:code,stage:stage,at:new Date().toISOString()};
    if(extra){for(var k in extra){if(Object.prototype.hasOwnProperty.call(extra,k))info[k]=extra[k];}}
    try{window.__dawlyVoiceLastError=info;}catch(e){}
    try{console.error("[dawly-voice] "+stage+" error="+code);}catch(e){}
    return info;
  }

  // لو المتصفح مداش إشارة إنه بدأ التسجيل: بنقول للمستخدم بدل ما يقف يتفرج على زرار ساكت.
  function armStartWatch(){
    clearWatches();
    var delay=5000;
    try{
      if(navigator.permissions&&navigator.permissions.query){
        navigator.permissions.query({name:"microphone"}).then(function(status){
          if(status&&status.state!=="granted")armStartWatchLong();
        }).catch(function(){});
      }
    }catch(e){}
    startWatch=setTimeout(function(){
      if(listening)return;
      errorSeen=true;
      state(false,"");
      showStatus("المتصفح مش بدأ التسجيل. اقفل الصفحة وافتحها تاني، أو جرّب Chrome، أو استخدم ميكروفون الكيبورد.","error","no-start");
      try{recognition.abort();}catch(e){}
    },delay);
  }

  function armStartWatchLong(){
    clearTimeout(startWatch);
    startWatch=setTimeout(function(){
      if(listening)return;
      errorSeen=true;
      state(false,"");
      showStatus("المتصفح مستني إذن الميكروفون. لو الإذن ظاهر فوق اسمح له، ولو مش ظاهر اقفل الصفحة وافتحها تاني.","error","no-start");
      try{recognition.abort();}catch(e){}
    },30000);
  }

  // لو بدأ الاستماع ومفيش أي نتيجة ولا خطأ: بنقفل ونقول السبب.
  function armResultWatch(){
    clearTimeout(resultWatch);
    resultWatch=setTimeout(function(){
      if(!listening)return;
      errorSeen=true;
      state(false,"");
      showStatus("مفيش رد من خدمة الصوت. اضغط الميكروفون تاني، ولو نفس الحكاية اتأكد من النت.","error","no-response");
      try{recognition.abort();}catch(e){}
    },18000);
  }

  function state(active,message){
    listening=active;
    button.style.color=active?"#d71920":"";
    button.style.background=active?"rgba(215,25,32,.10)":"transparent";
    button.setAttribute("aria-label",active?"إيقاف البحث الصوتي":"البحث بالصوت");
    button.setAttribute("title",message||(active?"استمع الآن… اضغط للإيقاف":"البحث بالصوت"));
    button.setAttribute("aria-pressed",active?"true":"false");
  }

  function unsupported(){
    button.disabled=true;
    button.style.opacity=".45";
    button.setAttribute("title","البحث الصوتي غير مدعوم في هذا المتصفح");
    showStatus("المتصفح ده مش بيدعم البحث الصوتي. جرّب Chrome، أو استخدم ميكروفون الكيبورد اللي في الموبايل.","error","unsupported",0);
  }

  /* ---------- فحص الميكروفون قبل التسجيل ----------
     أهم جزء: من غير getUserMedia المتصفح مابيسألش على إذن الميكروفون
     في حالة كتير، والتسجيل بيرجع خطأ audio-capture اللي معناه "مش قادر
     أفتح الميكروفون"، فالمستخدم بيتقاله غلط إن مفيش ميكروفون في الجهاز. */
  function describeMicError(err){
    var name=(err&&err.name)||"unknown";
    if(name==="NotFoundError"||name==="DevicesNotFoundError"||name==="OverconstrainedError"){
      return {ok:false,code:"no-mic",message:"مفيش ميكروفون متصل بالجهاز. وصّل ميكروفون (أو هيدفون) وجرب تاني، أو استخدم ميكروفون الكيبورد."};
    }
    if(name==="NotAllowedError"||name==="PermissionDeniedError"||name==="SecurityError"){
      return {ok:false,code:"mic-blocked",message:"المتصفح مش مسموح له بالميكروفون. اضغط على علامة القفل جنب عنوان الموقع، وخلي الميكروفون «سماح»، وجرب تاني."};
    }
    if(name==="NotReadableError"||name==="TrackStartError"||name==="AbortError"){
      return {ok:false,code:"mic-busy",message:"الميكروفون مشغول في برنامج تاني. اقفل أي برنامج بيستخدمه (زووم، تيمز، تسجيل) وجرب تاني."};
    }
    return {ok:false,code:name,message:"تعذر الوصول للميكروفون ("+name+"). اتأكد إن الميكروفون متوصل وشغال في إعدادات الجهاز، وجرب تاني."};
  }

  function micPreflight(){
    if(!window.isSecureContext){
      return Promise.resolve({ok:false,code:"insecure",message:"البحث الصوتي محتاج الصفحة تتفتح بـ HTTPS. افتح الموقع من اللينك الرسمي وجرب تاني."});
    }
    if(!navigator.mediaDevices||!navigator.mediaDevices.getUserMedia){
      // متصفح قديم: نسيب SpeechRecognition يجرب بنفسه زي الأول.
      return Promise.resolve({ok:true,legacy:true});
    }
    var permission=Promise.resolve(null);
    try{
      if(navigator.permissions&&navigator.permissions.query){
        permission=navigator.permissions.query({name:"microphone"}).catch(function(){return null;});
      }
    }catch(e){}
    return permission.then(function(status){
      if(status&&status.state==="denied"){
        return {ok:false,code:"mic-blocked",message:"الميكروفون مقفول للموقع ده في المتصفح. اضغط على علامة القفل جنب العنوان، وخلي الميكروفون «سماح»، وجرب تاني."};
      }
      return navigator.mediaDevices.getUserMedia({audio:true}).then(function(s){
        stream=s;
        var tracks=s.getAudioTracks?s.getAudioTracks():[];
        if(!tracks.length){
          stopStream();
          return {ok:false,code:"no-mic",message:"مفيش ميكروفون متصل بالجهاز. وصّل ميكروفون (أو هيدفون) وجرب تاني، أو استخدم ميكروفون الكيبورد."};
        }
        // بنسيب الجهاز للتسجيل نفسه بدل ما يفضل مفتوح في الاتنين.
        stopStream();
        return {ok:true};
      }).catch(function(err){return describeMicError(err);});
    });
  }

  function cleanVoiceQuery(value){
    return String(value||"")
      .replace(/(?:من فضلك|لو سمحت|عاوز|عايزة|عايز|عاوزة|محتاج|محتاجة|هاتلي|هات|وريني|ابحث عن|دورلي على|دور على|عايز اشوف|عاوز اشوف)/g," ")
      .replace(/\s+/g," ").trim();
  }

  function catalogMatchScore(phrase){
    var query=cleanVoiceQuery(phrase).toLocaleLowerCase("ar");
    if(!query)return 0;
    var terms=query.split(/\s+/).filter(Boolean);
    var catalog=Array.isArray(window.DAWLY_PRODUCTS)?window.DAWLY_PRODUCTS:[];
    if(!catalog.length)return 0;
    var best=0;
    catalog.forEach(function(product){
      var name=String(product&&product.name||"").toLocaleLowerCase("ar")
        .replace(/[أإآ]/g,"ا").replace(/ى/g,"ي").replace(/ة/g,"ه");
      var words=name.split(/[^\p{L}\p{N}]+/u).filter(Boolean);
      var matched=terms.filter(function(term){
        term=term.replace(/[أإآ]/g,"ا").replace(/ى/g,"ي").replace(/ة/g,"ه");
        return words.some(function(word){return word===term||word.startsWith(term)||term.startsWith(word);});
      }).length;
      best=Math.max(best,matched/terms.length);
    });
    return best;
  }

  function onStart(){
    starting=false;
    finalText="";
    errorSeen=false;
    clearTimeout(startWatch);
    armResultWatch();
    state(true,"جاري الاستماع… اضغط لإيقاف التسجيل");
    if(LANGS[langIndex]!=="ar-EG"){
      showStatus("الاستماع شغال بـ"+LANG_NAMES[LANGS[langIndex]]+" ("+LANGS[langIndex]+") لأن "+LANG_NAMES["ar-EG"]+" مش مدعوم في المتصفح ده.","info",LANGS[langIndex],9000);
    }
  }

  function onResult(event){
    var interim="";
    for(var i=event.resultIndex;i<event.results.length;i++){
      var result=event.results[i],candidates=[];
      for(var a=0;a<result.length;a++){
        candidates.push({text:result[a].transcript||"",confidence:Number(result[a].confidence)||0,index:a});
      }
      candidates.sort(function(x,y){
        var scoreX=catalogMatchScore(x.text),scoreY=catalogMatchScore(y.text);
        if(scoreX!==scoreY)return scoreY-scoreX;
        return y.confidence-x.confidence;
      });
      var phrase=candidates.length?candidates[0].text:"";
      phrase=cleanVoiceQuery(phrase);
      if(result.isFinal)finalText+=(phrase||"")+" ";
      else interim+=phrase;
    }
    var value=cleanVoiceQuery(finalText+interim).trim();
    if(value){input.value=value;input.dispatchEvent(new Event("input",{bubbles:true}));}
  }

  function onEnd(){
    starting=false;
    clearWatches();
    stopStream();
    var hadText=!!input.value.trim();
    var lang=LANGS[langIndex];
    state(false,hadText?"تم تحويل كلامك إلى نص. اختر اقتراحًا أو اضغط زر البحث.":"انتهى الاستماع. اضغط على الميكروفون للمحاولة مجددًا.");
    if(!errorSeen&&hadText){
      showStatus("تم تحويل كلامك إلى نص"+(lang!=="ar-EG"?" ("+lang+")":"")+". اختار اقتراح أو اضغط بحث.","ok",null,6000);
    }
    // من غير إرسال تلقائي: المستخدم يفضل عند خانة البحث عشان الاقتراحات تفضل ظاهرة.
  }

  function handleError(event){
    var code=(event&&event.error)||"unknown";
    var detail=(event&&event.message)||"";
    errorSeen=true;
    starting=false;
    clearWatches();
    stopStream();
    note(code,"recognition",{message:detail,lang:LANGS[langIndex]});
    state(false,"");

    if(code==="aborted")return;

    if(code==="language-not-supported"&&langIndex<LANGS.length-1){
      var failed=LANGS[langIndex];
      langIndex++;
      showStatus("المتصفح مش بيدعم "+LANG_NAMES[failed]+". بجرب "+LANG_NAMES[LANGS[langIndex]]+"…","info",code,7000);
      setTimeout(function(){startListening(true);},400);
      return;
    }

    // audio-capture معناها إن التسجيل نفسه مش قادر يفتح الميكروفون، وده بيحصل
    // مرة واحدة كده في Chrome على الديسكتوب. بنجرب محاولة تانية بميكروفون
    // مفتوح ومثبت قبل ما نقول للمستخدم إن فيه مشكلة.
    if(code==="audio-capture"&&!retriedAudio){
      retriedAudio=true;
      showStatus("الميكروفون مافتحش من أول مرة. بجرب تاني…","info",code,7000);
      setTimeout(function(){startListening(true);},500);
      return;
    }

    var messages={
      "not-allowed":"المتصفح مش مسموح له بالميكروفون. من علامة القفل جنب العنوان اختار السماح للميكروفون وجرب تاني.",
      "service-not-allowed":"خدمة الصوت مقفولة في المتصفح ده. جرّب Chrome، أو استخدم ميكروفون الكيبورد.",
      "audio-capture":"الميكروفون مش راضي يفتح. اتأكد إنه متوصل وشغال، وإن تطبيقات سطح المكتب مسموح لها بالميكروفون في إعدادات ويندوز، واقفل أي برنامج تاني بيستخدمه، وجرب تاني.",
      "no-speech":"ماسمعتش صوت. اضغط الميكروفون تاني واتكلم بعد ما يبدأ.",
      "network":"خدمة تحويل الصوت مش عارفة توصل للسيرفر. اتأكد من النت، واقفل مانع الإعلانات أو الـVPN، وجرب تاني.",
      "language-not-supported":"المتصفح ده مش بيدعم البحث الصوتي بالعربي. جرّب Chrome، أو استخدم ميكروفون الكيبورد.",
      "phrases-not-supported":"المتصفح مش بيدعم تحسين النطق. جرب تاني."
    };
    showStatus(messages[code]||"تعذر تشغيل البحث الصوتي. جرب تاني بعد شوية.","error",code);
  }

  function beginRecognition(){
    clearWatches();
    if(recognition){try{recognition.abort();}catch(e){}}
    recognition=new SpeechRecognition();
    recognition.continuous=false;
    recognition.interimResults=true;
    recognition.maxAlternatives=3;
    recognition.lang=LANGS[langIndex];
    recognition.onstart=onStart;
    recognition.onresult=onResult;
    recognition.onerror=handleError;
    recognition.onend=onEnd;
    armStartWatch();
    try{
      input.focus();
      recognition.start();
    }catch(e){
      starting=false;
      clearWatches();
      if(e&&e.name==="InvalidStateError")return;
      state(false,"");
      showStatus("تعذر بدء التسجيل. استنى لحظة وجرب تاني.","error",(e&&e.name)||"start-failed");
    }
  }

  function startListening(isRetry){
    if(starting||listening)return;
    if(!isRetry)retriedAudio=false;
    starting=true;
    errorSeen=false;
    if(!isRetry)clearWatches();
    showStatus("بجهز الميكروفون…","info","mic-check",4000);
    micPreflight().then(function(result){
      if(!result.ok){
        starting=false;
        clearWatches();
        errorSeen=true;
        note(result.code,"preflight");
        showStatus(result.message,"error",result.code);
        return;
      }
      // مساحة صغيرة عشان الجهاز يتحرر للتسجيل.
      setTimeout(function(){
        try{beginRecognition();}catch(e){
          starting=false;
          showStatus("تعذر بدء التسجيل. استنى لحظة وجرب تاني.","error",(e&&e.name)||"start-failed");
        }
      },result.legacy?0:150);
    }).catch(function(err){
      starting=false;
      var info=describeMicError(err);
      errorSeen=true;
      note(info.code,"preflight");
      showStatus(info.message,"error",info.code);
    });
  }

  if(!SpeechRecognition){unsupported();}
  else{
    button.addEventListener("click",function(){
      if(listening){try{recognition.stop();}catch(e){}return;}
      if(navigator.onLine===false){
        showStatus("مفيش نت دلوقتي. البحث الصوتي في المتصفح محتاج اتصال بالإنترنت.","error","offline");
        return;
      }
      startListening(false);
    });
  }

  var submit=form.querySelector('button[type="submit"]');
  if(submit)form.insertBefore(button,submit);else form.appendChild(button);
})();
