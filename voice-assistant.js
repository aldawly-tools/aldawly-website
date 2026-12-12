/* prices: one shared rule, see price-format.js - whole pounds, no fractions */
var DP = window.DawlyPrice || { money: function (n, l) { return new Intl.NumberFormat(l || "en-US", { maximumFractionDigits: 0 }).format(Math.round(Number(n) || 0)); }, after: function (b, p) { var q = Math.max(0, Math.min(90, Number(p) || 0)); return q ? Math.round(Number(b) * (1 - q / 100)) : Number(b); } };
/* Dawly Free Voice Assistant — browser speech APIs, no paid AI key. */
(function () {
  "use strict";
  if (window.__DAWLY_VOICE_ASSISTANT__) return;
  window.__DAWLY_VOICE_ASSISTANT__ = true;

  var style = document.createElement("style");
  style.textContent = [
    "#dawlyVoiceLauncher{position:fixed;right:16px;bottom:92px;z-index:10060;display:flex;align-items:center;gap:8px;padding:6px 11px 6px 7px;border:1px solid #c81020;border-radius:999px;background:#fff;color:#a90d1b;font:700 11px Tahoma,Arial,sans-serif;box-shadow:0 4px 15px rgba(0,0,0,.16);cursor:pointer;min-height:43px}",
    "#dawlyVoiceLauncher .dv-icon{width:31px;height:31px;display:grid;place-items:center;border-radius:50%;background:#c81020;color:#fff;flex:none}#dawlyVoiceLauncher .dv-icon svg{width:20px;height:20px;display:block}",
    "#dawlyVoicePanel{position:fixed;right:14px;bottom:150px;z-index:10061;width:min(370px,calc(100vw - 24px));max-height:min(590px,calc(100dvh - 170px));display:none;flex-direction:column;overflow:hidden;border:1px solid #e5e7eb;border-radius:18px;background:#fff;box-shadow:0 16px 48px rgba(0,0,0,.24);direction:rtl;font-family:Tahoma,Arial,sans-serif;color:#20252b}",
    "#dawlyVoicePanel.dv-open{display:flex}#dawlyVoicePanel .dv-head{display:flex;align-items:center;gap:10px;padding:12px 14px;background:#c81020;color:#fff}",
    "#dawlyVoicePanel .dv-head-icon{width:38px;height:38px;display:grid;place-items:center;border-radius:12px;background:rgba(255,255,255,.16);flex:none}#dawlyVoicePanel .dv-head-icon svg{width:27px;height:27px;display:block}",
    "#dawlyVoicePanel .dv-head-copy{flex:1;min-width:0}#dawlyVoicePanel .dv-head-copy strong{display:block;font-size:14px}#dawlyVoicePanel .dv-head-copy small{display:block;margin-top:4px;font-size:10px;opacity:.9}",
    "#dawlyVoicePanel .dv-close{border:0;background:transparent;color:#fff;font-size:23px;cursor:pointer;padding:2px 7px}",
    "#dawlyVoicePanel .dv-body{padding:13px;overflow:auto;min-height:150px;max-height:330px}",
    "#dawlyVoicePanel .dv-welcome{padding:11px;border-radius:12px;background:#f7f8fa;font-size:12px;line-height:1.8}",
    "#dawlyVoicePanel .dv-messages{display:flex;flex-direction:column;gap:8px;margin-top:10px}",
    "#dawlyVoicePanel .dv-message{max-width:94%;padding:9px 11px;border-radius:12px;font-size:12px;line-height:1.8;white-space:pre-wrap;overflow-wrap:anywhere}",
    "#dawlyVoicePanel .dv-user{align-self:flex-start;background:#f0f2f4}#dawlyVoicePanel .dv-assistant{align-self:flex-end;background:#fff2f2;border:1px solid #f6dddd}",
    "#dawlyVoicePanel .dv-message a{color:#b20e1b;text-decoration:underline;font-weight:700}",
    "#dawlyVoicePanel .dv-status{display:flex;align-items:center;gap:8px;margin:10px 0 0;color:#626b75;font-size:11px}",
    "#dawlyVoicePanel .dv-dot{width:8px;height:8px;border-radius:50%;background:#aab1b8}#dawlyVoicePanel .dv-dot.dv-live{background:#16a34a;box-shadow:0 0 0 4px #dcfce7}",
    "#dawlyVoicePanel .dv-compose{display:flex;gap:7px;padding:10px 12px;border-top:1px solid #edf0f2}",
    "#dawlyVoicePanel .dv-input{min-width:0;flex:1;border:1px solid #d9dee3;border-radius:11px;padding:10px;font:12px Tahoma,Arial,sans-serif;outline:none}",
    "#dawlyVoicePanel .dv-send,#dawlyVoicePanel .dv-mic{min-width:42px;border:0;border-radius:11px;background:#c81020;color:#fff;font-size:17px;cursor:pointer}",
    "#dawlyVoicePanel .dv-mic{background:#252b33}#dawlyVoicePanel .dv-mic.dv-listening{background:#168447}",
    "#dawlyVoicePanel .dv-note{padding:0 12px 10px;color:#858d96;font-size:10px;line-height:1.6}",
    "@media(max-width:480px){#dawlyVoiceLauncher{right:12px;bottom:84px;min-height:40px;padding:5px 9px 5px 6px;gap:7px;font-size:10px}#dawlyVoiceLauncher .dv-icon{width:29px;height:29px}#dawlyVoicePanel{right:12px;bottom:132px;max-height:calc(100dvh - 150px)}}"
  ].join("");
  style.textContent += "#dawlyVoiceLauncher{width:54px!important;height:54px!important;min-height:54px!important;padding:0!important;justify-content:center!important;gap:0!important;border:2px solid #fff!important;border-radius:50%!important;background:linear-gradient(145deg,#e21b32,#a90018)!important;color:#fff!important;box-shadow:0 7px 22px rgba(180,0,25,.32),0 0 0 5px rgba(200,16,32,.09)!important}#dawlyVoiceLauncher .dv-icon{width:100%!important;height:100%!important;background:transparent!important;color:#fff!important;border-radius:50%!important}#dawlyVoiceLauncher .dv-icon svg{width:27px!important;height:27px!important}#dawlyVoiceLauncher:active{transform:scale(.94)}@media(max-width:480px){#dawlyVoiceLauncher{width:50px!important;height:50px!important;min-height:50px!important;padding:0!important;right:14px!important;bottom:84px!important}#dawlyVoiceLauncher .dv-icon{width:100%!important;height:100%!important}}";
  document.head.appendChild(style);

  var launcher=document.createElement("button");
  launcher.id="dawlyVoiceLauncher";launcher.type="button";
  launcher.innerHTML='<span class="dv-icon" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true"><path d="M12 3V5" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/><circle cx="12" cy="2.5" r="1" fill="currentColor"/><rect x="4" y="6" width="16" height="13" rx="4" stroke="currentColor" stroke-width="1.8"/><path d="M2.5 10V15M21.5 10V15" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/><circle cx="9" cy="11.5" r="1.2" fill="currentColor"/><circle cx="15" cy="11.5" r="1.2" fill="currentColor"/><path d="M9 15C10.5 16.2 13.5 16.2 15 15" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/></svg></span>';
  launcher.setAttribute("aria-label","افتح اسأل الدولي");launcher.title="اسأل الدولي";
  var panel=document.createElement("section");
  panel.id="dawlyVoicePanel";panel.setAttribute("aria-label","اسأل الدولي");
  panel.innerHTML=
    '<div class="dv-head"><div class="dv-head-icon" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true"><path d="M12 3V5" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/><circle cx="12" cy="2.5" r="1" fill="currentColor"/><rect x="4" y="6" width="16" height="13" rx="4" stroke="currentColor" stroke-width="1.8"/><path d="M2.5 10V15M21.5 10V15" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/><circle cx="9" cy="11.5" r="1.2" fill="currentColor"/><circle cx="15" cy="11.5" r="1.2" fill="currentColor"/><path d="M9 15C10.5 16.2 13.5 16.2 15 15" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/></svg></div><div class="dv-head-copy"><strong>اسأل الدولي</strong><small>اسأل بصوتك أو اكتب سؤالك</small></div><button class="dv-close" type="button" aria-label="إغلاق">×</button></div>'+
    '<div class="dv-body"><div class="dv-welcome">أهلاً بيك 👋 أقدر أبحث لك عن منتجات الدولي وأسعارها وأكوادها. اضغط الميكروفون واتكلم، أو اكتب سؤالك.</div><div class="dv-messages" aria-live="polite"></div><div class="dv-status" aria-live="polite"><span class="dv-dot"></span><span class="dv-status-text">جاهز للمساعدة</span></div></div>'+
    '<form class="dv-compose"><input class="dv-input" type="text" autocomplete="off" placeholder="اكتب اسم المنتج أو سؤالك..."><button class="dv-send" type="submit" aria-label="إرسال">➤</button><button class="dv-mic" type="button" aria-label="ابدأ التحدث">🎤</button></form>'+
    '<div class="dv-note">نسخة مجانية تستخدم إمكانيات المتصفح؛ قد يختلف دعم الميكروفون حسب المتصفح والجهاز.</div>';
  document.body.appendChild(launcher);document.body.appendChild(panel);

  // Make the floating assistant draggable on touch screens and with a mouse.
  launcher.style.touchAction="none";
  launcher.style.cursor="grab";
  var dragState=null,dragMoved=false;
  try{
    var saved=JSON.parse(localStorage.getItem("dawlyAssistantPosition")||"null");
    if(saved&&Number.isFinite(saved.left)&&Number.isFinite(saved.top)){
      launcher.style.setProperty("left",Math.max(0,Math.min(saved.left,window.innerWidth-54))+"px","important");
      launcher.style.setProperty("top",Math.max(0,Math.min(saved.top,window.innerHeight-54))+"px","important");
      launcher.style.setProperty("right","auto","important");launcher.style.setProperty("bottom","auto","important");
    }
  }catch(_){}
  launcher.addEventListener("pointerdown",function(e){
    if(e.button!==undefined&&e.button!==0)return;
    var r=launcher.getBoundingClientRect();
    dragState={id:e.pointerId,startX:e.clientX,startY:e.clientY,left:r.left,top:r.top};
    dragMoved=false;launcher.style.cursor="grabbing";
    try{launcher.setPointerCapture(e.pointerId);}catch(_){}
  });
  launcher.addEventListener("pointermove",function(e){
    if(!dragState||dragState.id!==e.pointerId)return;
    var dx=e.clientX-dragState.startX,dy=e.clientY-dragState.startY;
    if(!dragMoved&&Math.hypot(dx,dy)<5)return;
    dragMoved=true;
    var left=Math.max(0,Math.min(dragState.left+dx,window.innerWidth-launcher.offsetWidth));
    var top=Math.max(0,Math.min(dragState.top+dy,window.innerHeight-launcher.offsetHeight));
    launcher.style.setProperty("left",left+"px","important");launcher.style.setProperty("top",top+"px","important");
    launcher.style.setProperty("right","auto","important");launcher.style.setProperty("bottom","auto","important");
  });
  function finishLauncherDrag(e){
    if(!dragState||dragState.id!==e.pointerId)return;
    if(dragMoved){
      var r=launcher.getBoundingClientRect();
      try{localStorage.setItem("dawlyAssistantPosition",JSON.stringify({left:r.left,top:r.top}));}catch(_){}
    }
    dragState=null;launcher.style.cursor="grab";
  }
  launcher.addEventListener("pointerup",finishLauncherDrag);
  launcher.addEventListener("pointercancel",finishLauncherDrag);
  launcher.addEventListener("click",function(e){
    if(dragMoved){e.preventDefault();e.stopImmediatePropagation();dragMoved=false;}
  },true);


  var messages=panel.querySelector(".dv-messages");
  var statusText=panel.querySelector(".dv-status-text");
  var statusDot=panel.querySelector(".dv-dot");
  var input=panel.querySelector(".dv-input");
  var form=panel.querySelector(".dv-compose");
  var micButton=panel.querySelector(".dv-mic");
  var recognition=null,listening=false,catalog=null,catalogAt=0;
  var SpeechRecognition=window.SpeechRecognition||window.webkitSpeechRecognition;

  function setStatus(text,live){statusText.textContent=text;statusDot.classList.toggle("dv-live",!!live);}
  function addMessage(text,who,link,imageUrl){
    var node=document.createElement("div");node.className="dv-message "+(who==="user"?"dv-user":"dv-assistant");
    var content=node;
    if(imageUrl){
      node.style.display="flex";node.style.alignItems="center";node.style.gap="10px";
      var thumb=document.createElement("img");
      thumb.className="dv-product-thumb";thumb.src=imageUrl;thumb.alt="صورة المنتج";
      thumb.loading="eager";thumb.decoding="async";thumb.fetchPriority="high";
      thumb.style.cssText="width:64px;height:64px;min-width:64px;object-fit:contain;background:#fff;border:1px solid #e2e5e9;border-radius:10px;padding:3px;box-sizing:border-box;";
      thumb.onerror=function(){if(!thumb.dataset.retried){thumb.dataset.retried="1";var retry=new URL(thumb.src,location.href);retry.searchParams.set("_retry",String(Date.now()));thumb.src=retry.href;return;}thumb.removeAttribute("src");thumb.alt="صورة المنتج غير متاحة";thumb.style.objectFit="contain";thumb.style.background="#f3f4f6";};
      content=document.createElement("div");content.style.cssText="flex:1;min-width:0;";
      node.appendChild(thumb);node.appendChild(content);
    }else{
      node.textContent=text;
    }
    if(imageUrl){var label=document.createElement("div");label.textContent=text;content.appendChild(label);}
    if(link){var a=document.createElement("a");a.href=link;a.textContent="افتح صفحة المنتج";a.target="_blank";a.rel="noopener";a.style.display="block";a.style.marginTop="5px";content.appendChild(a);}
    messages.appendChild(node);
    panel.querySelector(".dv-body").scrollTop=panel.querySelector(".dv-body").scrollHeight;
  }
  function speak(text){
    if(!("speechSynthesis" in window)||typeof SpeechSynthesisUtterance==="undefined")return;
    window.speechSynthesis.cancel();
    var utterance=new SpeechSynthesisUtterance(String(text||""));
    utterance.lang="ar-EG";utterance.rate=0.94;utterance.pitch=1;
    function speakWithArabicVoice(){
      var voices=window.speechSynthesis.getVoices()||[];
      var arabic=voices.find(function(v){return /^ar-EG$/i.test(v.lang);})||voices.find(function(v){return /^ar[-_]/i.test(v.lang);});
      if(arabic)utterance.voice=arabic;
      utterance.lang="ar-EG";
      window.speechSynthesis.speak(utterance);
    }
    var available=window.speechSynthesis.getVoices()||[];
    if(available.length){speakWithArabicVoice();}
    else{
      var started=false;
      var onVoices=function(){if(started)return;started=true;window.speechSynthesis.removeEventListener("voiceschanged",onVoices);speakWithArabicVoice();};
      window.speechSynthesis.addEventListener("voiceschanged",onVoices);
      setTimeout(function(){if(!started){started=true;window.speechSynthesis.removeEventListener("voiceschanged",onVoices);speakWithArabicVoice();}},700);
    }
  }
  function normalize(value){
    return String(value==null?"":value).toLocaleLowerCase("ar").normalize("NFD")
      .replace(/[\u064B-\u065F\u0670\u0640]/g,"").replace(/[أإآٱ]/g,"ا")
      .replace(/ى/g,"ي").replace(/ة/g,"ه")
      .replace(/[٠-٩]/g,function(d){return String("٠١٢٣٤٥٦٧٨٩".indexOf(d));})
      .replace(/[۰-۹]/g,function(d){return String("۰۱۲۳۴۵۶۷۸۹".indexOf(d));})
      .replace(/[^\p{L}\p{N}]+/gu," ").trim().replace(/\s+/g," ");
  }
  var aliases={
    "شنيور":"drill","دريل":"drill","بنطه":"drill bit","بنط":"drill bit","مفك":"screwdriver",
    "كماشه":"pliers","زراديه":"pliers","لقمه":"socket","شاكوش":"hammer","مطرقه":"hammer",
    "صاروخ":"angle grinder","جلاخه":"angle grinder","هيلتي":"rotary hammer","نظاره":"safety glasses",
    "قفاز":"gloves","جوانتي":"gloves","شنطه":"toolbox","متر":"tape measure","كمبروسر":"compressor",
    "لحام":"welding machine","drill":"شنيور دريل","drill bit":"بنطه بنط","screwdriver":"مفك",
    "pliers":"كماشه زراديه","socket":"لقمه","hammer":"شاكوش مطرقه","angle grinder":"صاروخ جلاخه",
    "rotary hammer":"هيلتي","safety glasses":"نظاره حمايه","gloves":"قفاز جوانتي",
    "toolbox":"شنطه عدد صندوق عده","tape measure":"متر قياس شريط قياس","compressor":"كمبروسر",
    "welding machine":"ماكينه لحام"
  };
  async function getCatalog(){
    if(!catalog||Date.now()-catalogAt>60000){
      var response=await fetch("/api/catalog",{cache:"no-store",credentials:"same-origin"});
      if(!response.ok)throw new Error("تعذر تحميل منتجات المتجر حاليًا.");
      var data=await response.json();catalog=Array.isArray(data.products)?data.products:[];catalogAt=Date.now();
    }
    return catalog;
  }
  function priceText(p){
    var raw=p.price;
    if(raw==null||raw==="")return "السعر غير مسجل";
    if(typeof raw==="number")return DP.money(raw, "en-US")+" جنيه";
    var normalized=String(raw)
      .replace(/[٠-٩]/g,function(d){return String("٠١٢٣٤٥٦٧٨٩".indexOf(d));})
      .replace(/[۰-۹]/g,function(d){return String("۰۱۲۳۴۵۶۷۸۹".indexOf(d));})
      .replace(/(?:جنيه(?:\s*مصري)?|ج\.?\s*م\.?|ج\.?|EGP|LE)/gi,"")
      .replace(/[,\u060C\u066C\s]/g,"");
    var amount=Number(normalized);
    if(!Number.isFinite(amount)||amount<=0)return String(raw);
    var now=Date.now(),start=Date.parse(p.bulkDiscountStartsAt||""),end=Date.parse(p.bulkDiscountEndsAt||"");
    var timerEnd=Date.parse(p.offerEndsAt||"");
    var hasBulk=!!(p.bulkDiscountStartsAt&&p.bulkDiscountEndsAt);
    var activeBulk=hasBulk&&Number.isFinite(start)&&Number.isFinite(end)&&now>=start&&now<end;
    var activeTimer=p.offerTimerEnabled===true&&Number.isFinite(timerEnd)&&timerEnd>now;
    var discount=(activeBulk||activeTimer)?Math.max(0,Math.min(90,Number(p.discountPercent)||0)):0;
    var current=discount?DP.after(amount, discount):amount;
    return DP.money(current, "en-US")+" جنيه"+(discount?" بعد خصم "+discount+"%":"");
  }
  function productSearchText(p){
    var fields=["name","title","productName","brand","brandName","manufacturer","cat","category","desc","description","specs","sku","code","barcode","barCode","ean","model","id","tasks","tags","type"];
    return normalize(fields.map(function(key){
      var v=p&&p[key];
      if(Array.isArray(v))return v.join(" ");
      if(v&&typeof v==="object")return Object.values(v).join(" ");
      return v==null?"":String(v);
    }).join(" "));
  }
  var ignoredWords=new Set(["عايز","عاوزه","عاوز","محتاج","محتاجه","عندك","عندكم","لو","سمحت","من","فضلك","بكام","كام","سعر","اسعار","السعر","الاسعار","منتج","المنتج","في","هل","ممكن","هات","وريني","ابحث","دور","عن","لي","يا","ال"]);
  function editDistanceOne(a,b){
    if(a===b)return true;
    if(Math.abs(a.length-b.length)>1||Math.min(a.length,b.length)<4)return false;
    var i=0,j=0,diff=0;
    while(i<a.length&&j<b.length){
      if(a[i]===b[j]){i++;j++;continue;}
      if(++diff>1)return false;
      if(a.length>b.length)i++;else if(b.length>a.length)j++;else{i++;j++;}
    }
    if(i<a.length||j<b.length)diff++;
    return diff<=1;
  }
  async function searchProducts(query){
    var products=await getCatalog();
    if(!products.length)throw new Error("كتالوج المنتجات رجع فاضي. جرّب تاني بعد شوية.");
    var clean=normalize(query);
    var codeQuery=clean.replace(/\s/g,"");
    var rawTerms=clean.split(" ").filter(function(t){return t.length>1&&!ignoredWords.has(t);});
    var terms=[];
    rawTerms.forEach(function(t){
      if(aliases[t]){
        normalize(aliases[t]).split(" ").forEach(function(a){if(a.length>1&&!terms.includes(a))terms.push(a);});
      }
      if(!terms.includes(t))terms.push(t);
    });
    if(!terms.length&&/^\d+$/.test(codeQuery))terms=[codeQuery];
    var matches=products.map(function(p){
      var name=normalize(p.name||p.title||p.productName||"");
      var hay=productSearchText(p);
      var score=0,matched=0;
      terms.forEach(function(t){
        var inName=name.includes(t);
        var inAll=hay.includes(t);
        if(inName){score+=t.length>=5?8:5;matched++;}
        else if(inAll){score+=2;matched++;}
        else if(t.length>=4){
          var words=name.split(" ");
          if(words.some(function(w){return editDistanceOne(w,t);})){score+=3;matched++;}
        }
      });
      var id=String(p.id==null?"":p.id).trim();
      var codes=[p.code,p.sku,p.barcode,p.barCode,p.ean,p._docId].map(function(x){return String(x==null?"":x).toLowerCase();});
      if(id===codeQuery||codes.includes(codeQuery.toLowerCase()))score+=100;
      var required=terms.filter(function(t){return t.length>=3;}).length;
      if(required>1&&matched<1)score=0;
      return {p:p,score:score,matched:matched,name:name};
    }).filter(function(x){return x.score>0;}).sort(function(a,b){
      return b.score-a.score||b.matched-a.matched||a.name.localeCompare(b.name,"ar");
    }).slice(0,5);
    return matches.map(function(x){
      var p=x.p;
      var id=p.id==null?p._docId:p.id;
      return {
        name:String(p.name||p.title||p.productName||"منتج"),
        brand:String(p.brand||p.brandName||p.manufacturer||"غير محددة"),
        price:priceText(p),
        code:String(p.code||p.sku||p.barcode||p.barCode||p.ean||id||""),
        url:location.origin+"/product?id="+encodeURIComponent(String(id)),
        imageUrl:(function(){var direct=String(p.image||p.imageUrl||p.photo||"").trim();if(/^https?:\/\//i.test(direct))return direct;var ids=Array.isArray(p.imageIds)?p.imageIds:[];var imageId=p.imageId||p.imageID||ids.find(Boolean)||p._docId||id;return imageId?"/fb-product-image?id="+encodeURIComponent(String(imageId)):"";})()
      };
    });
  }
  function isOffersRequest(query){
    var q=normalize(query);
    return (q.includes("عرض")||q.includes("عروض"))&&(q.includes("متاح")||q.includes("حالي")||q==="العروض"||q==="عروض");
  }
  function getActiveOffers(products){
    var now=Date.now();
    return products.filter(function(p){
      var start=p.bulkDiscountStartsAt?Date.parse(p.bulkDiscountStartsAt):NaN;
      var end=p.bulkDiscountEndsAt?Date.parse(p.bulkDiscountEndsAt):NaN;
      var scheduled=!!(p.bulkDiscountStartsAt&&p.bulkDiscountEndsAt);
      if(scheduled&&(!Number.isFinite(start)||!Number.isFinite(end)||now<start||now>=end))return false;
      var timerEnd=p.offerTimerEnabled===true?Date.parse(p.offerEndsAt||""):NaN;
      if(p.offerTimerEnabled===true&&(!Number.isFinite(timerEnd)||timerEnd<=now))return false;
      var percent=Math.max(0,Math.min(90,Number(p.discountPercent)||0));
      var raw=String(p.price==null?"":p.price).replace(/[٠-٩]/g,function(d){return String("٠١٢٣٤٥٦٧٨٩".indexOf(d));}).replace(/[۰-۹]/g,function(d){return String("۰۱۲۳۴۵۶۷۸۹".indexOf(d));}).replace(/[^0-9.]/g,"");
      return percent>0&&Number(raw)>0&&p.hiddenFromStore!==true&&p.availability!=="unavailable";
    }).sort(function(a,b){return (Number(b.discountPercent)||0)-(Number(a.discountPercent)||0);});
  }
  async function showActiveOffers(){
    var products=await getCatalog();
    var offers=getActiveOffers(products);
    if(!offers.length){
      var empty="مفيش عروض سارية حاليًا. تابعنا علشان توصلك العروض الجديدة.";
      addMessage(empty,"assistant");speak(empty);return;
    }
    addMessage("🔥 لقيت "+offers.length+" عرض ساري حاليًا من الدولي:", "assistant");
    offers.forEach(function(p){
      var id=p.id==null?p._docId:p.id;
      var name=String(p.name||p.title||p.productName||"منتج من الدولي");
      var brand=String(p.brand||p.brandName||p.manufacturer||"الدولي");
      var percent=Math.max(0,Math.min(90,Number(p.discountPercent)||0));
      var raw=String(p.price==null?"":p.price).replace(/[٠-٩]/g,function(d){return String("٠١٢٣٤٥٦٧٨٩".indexOf(d));}).replace(/[۰-۹]/g,function(d){return String("۰۱۲۳۴۵۶۷۸۹".indexOf(d));}).replace(/[^0-9.]/g,"");
      var base=Number(raw),current=DP.after(base, percent);
      var money=function(n){return DP.money(n, "en-US")+" جنيه";};
      var url=location.origin+"/product?id="+encodeURIComponent(String(id));
      var directImage=String(p.image||p.imageUrl||p.photo||(Array.isArray(p.images)?p.images.find(function(x){return typeof x==="string"&&(x.indexOf("http://")===0||x.indexOf("https://")===0);}):"")||"").trim();
      var imageId=(Array.isArray(p.imageIds)&&p.imageIds.find(Boolean))||p.imageId||p.imageID||"";
      var imageUrl=directImage&&(directImage.indexOf("http://")===0||directImage.indexOf("https://")===0)?directImage:imageId?"/fb-product-image?id="+encodeURIComponent(String(imageId)):id!=null&&String(id).trim()?"/fb-product-image?id="+encodeURIComponent(String(id)):"";
      addMessage(name+" — "+brand+" — خصم "+percent+"% — السعر قبل الخصم: "+money(base)+" — بعد الخصم: "+money(current),"assistant",url,imageUrl);
    });
    speak("لقيت "+offers.length+" عرض ساري حاليًا. تفاصيل المنتجات والأسعار ظاهرة قدامك.");
  }
  function answerGeneral(query){
    var q=normalize(query);
    if(/^(السلام عليكم|سلام|اهلا|اهلين|مرحبا|صباح الخير|مساء الخير|ازيك|عامل ايه|هاي|hello|hi)$/.test(q))return "أهلاً بيك في الدولي! 😊 قول لي اسم المنتج اللي بتدور عليه وأنا أبحث لك عن سعره وبياناته.";
    if(q.includes("اسمك")||q.includes("انت مين")||q.includes("مساعد"))return "أنا مساعد الدولي المجاني. أقدر أبحث في منتجات المتجر وأسعارها وأكوادها، وأساعدك في استخدام الموقع.";
    if(q.includes("تعمل ايه")||q.includes("تقدر تعمل ايه")||q.includes("مساعدتك"))return "أقدر أبحث عن منتج بالاسم أو الماركة أو الكود، وأقول لك السعر المسجل وأفتح لك صفحة المنتج.";
    if(q.includes("شكرا")||q.includes("متشكر")||q.includes("تسلم"))return "العفو، تحت أمرك في أي وقت! 😊";
    var hasProductAlias=q.split(" ").some(function(word){return !!aliases[word];});
    if(hasProductAlias||q.includes("سعر")||q.includes("منتج")||q.includes("متاح")||q.includes("عندكم")||q.includes("عايز")||q.includes("عاوز")||q.includes("عاوزه")||q.includes("ابحث")||q.includes("دور")||q.includes("بكام")||q.includes("كام"))return null;
    return "أنا النسخة المجانية، ومش متصل حاليًا بنموذج ذكاء اصطناعي للأسئلة العامة. لكن أقدر أبحث لك في منتجات الدولي وأسعارها. اكتب اسم المنتج أو كوده.";
  }
  async function handleQuery(raw){
    var query=String(raw||"").trim();if(!query)return;
    addMessage(query,"user");input.value="";setStatus("بدور لك في منتجات الدولي...",true);
    try{
      if(isOffersRequest(query)){await showActiveOffers();setStatus("جاهز لسؤالك التالي",false);return;}
      var general=answerGeneral(query);
      if(general){addMessage(general,"assistant");speak(general);setStatus("جاهز للمساعدة",false);return;}
      var results=await searchProducts(query);
      if(!results.length){
        var noResult="ملقتش منتج مطابق في كتالوج الدولي. جرّب تكتب الاسم بشكل تاني أو ابعت كود المنتج.";
        addMessage(noResult,"assistant");speak(noResult);
      }else{
        results.forEach(function(p){
          var line=p.name+" — السعر: "+p.price+" — الماركة: "+p.brand+(p.code?" — الكود: "+p.code:"");
          addMessage(line,"assistant",p.url,p.imageUrl);
        });
        var spoken=results.length===1?"لقيت المنتج "+results[0].name+"، وسعره "+results[0].price+".":"لقيت "+results.length+" منتجات مطابقة. أول نتيجة "+results[0].name+" وسعرها "+results[0].price+". التفاصيل والروابط ظاهرة قدامك.";
        speak(spoken);
      }
      setStatus("جاهز لسؤالك التالي",false);
    }catch(error){
      var message=error&&error.message?error.message:"حصل خطأ أثناء البحث.";
      addMessage(message,"assistant");speak(message);setStatus("تعذر البحث حاليًا",false);
    }
  }
  launcher.addEventListener("click",function(){panel.classList.toggle("dv-open");});
  panel.querySelector(".dv-close").addEventListener("click",function(){panel.classList.remove("dv-open");if(listening&&recognition)recognition.stop();});
  form.addEventListener("submit",function(e){e.preventDefault();handleQuery(input.value);});
  function stopListening(){
    listening=false;micButton.classList.remove("dv-listening");micButton.textContent="🎤";
    if(recognition){try{recognition.stop();}catch(_){}}
  }
  micButton.addEventListener("click",function(){
    if(listening){stopListening();setStatus("تم إيقاف الميكروفون",false);return;}
    if(!SpeechRecognition){setStatus("المتصفح لا يدعم تحويل الصوت إلى نص. استخدم الكتابة أو افتح الموقع بمتصفح Chrome.",false);return;}
    try{
      recognition=new SpeechRecognition();recognition.lang="ar-EG";recognition.interimResults=false;recognition.maxAlternatives=1;recognition.continuous=false;
      recognition.onstart=function(){listening=true;micButton.classList.add("dv-listening");micButton.textContent="■";setStatus("سامعك... اتكلم دلوقتي",true);};
      recognition.onresult=function(event){var said=event.results&&event.results[0]&&event.results[0][0]?event.results[0][0].transcript:"";if(said)handleQuery(said);};
      recognition.onerror=function(event){setStatus(event.error==="not-allowed"?"اسمح للمتصفح باستخدام الميكروفون من إعدادات الموقع.":"لم أستطع سماع الكلام بوضوح. جرّب مرة تانية أو اكتب سؤالك.",false);};
      recognition.onend=function(){listening=false;micButton.classList.remove("dv-listening");micButton.textContent="🎤";};
      recognition.start();
    }catch(error){setStatus("تعذر تشغيل الميكروفون. جرّب فتح الموقع من Chrome.",false);}
  });
  window.addEventListener("pagehide",function(){if(recognition){try{recognition.stop();}catch(_){}}if("speechSynthesis" in window)window.speechSynthesis.cancel();});
})();