/* Dawly Voice Assistant — realtime speech-to-speech with live store lookup. */
(function () {
  "use strict";
  if (window.__DAWLY_VOICE_ASSISTANT__) return;
  window.__DAWLY_VOICE_ASSISTANT__ = true;
  var style=document.createElement("style");
  style.textContent=[
    "#dawlyVoiceLauncher{position:fixed;right:16px;bottom:92px;z-index:10060;display:flex;align-items:center;gap:9px;padding:11px 16px;border:0;border-radius:999px;background:#c81020;color:#fff;font:800 14px Tahoma,Arial,sans-serif;box-shadow:0 5px 20px rgba(0,0,0,.24);cursor:pointer}",
    "#dawlyVoiceLauncher .dv-icon{width:28px;height:28px;display:grid;place-items:center;border-radius:50%;background:rgba(255,255,255,.17);font-size:17px}",
    "#dawlyVoicePanel{position:fixed;right:16px;bottom:154px;z-index:10061;width:min(360px,calc(100vw - 24px));max-height:min(560px,calc(100dvh - 180px));display:none;flex-direction:column;overflow:hidden;border:1px solid #e5e7eb;border-radius:19px;background:#fff;box-shadow:0 16px 48px rgba(0,0,0,.25);direction:rtl;font-family:Tahoma,Arial,sans-serif;color:#20252b}",
    "#dawlyVoicePanel.dv-open{display:flex}#dawlyVoicePanel .dv-head{display:flex;align-items:center;gap:10px;padding:14px 15px;background:#c81020;color:#fff}",
    "#dawlyVoicePanel .dv-head-icon{width:38px;height:38px;display:grid;place-items:center;border-radius:12px;background:rgba(255,255,255,.16);font-size:21px}",
    "#dawlyVoicePanel .dv-head-copy{flex:1;min-width:0}#dawlyVoicePanel .dv-head-copy strong{display:block;font-size:15px}#dawlyVoicePanel .dv-head-copy small{display:block;margin-top:4px;font-size:11px;opacity:.9}",
    "#dawlyVoicePanel .dv-close{border:0;background:transparent;color:#fff;font-size:24px;cursor:pointer;padding:3px 7px}",
    "#dawlyVoicePanel .dv-body{padding:16px;overflow:auto;min-height:190px}#dawlyVoicePanel .dv-welcome{padding:14px;border-radius:13px;background:#f7f8fa;font-size:13px;line-height:1.9}",
    "#dawlyVoicePanel .dv-status{display:flex;align-items:center;gap:8px;margin:14px 0 9px;color:#626b75;font-size:12px}#dawlyVoicePanel .dv-dot{width:8px;height:8px;border-radius:50%;background:#aab1b8}#dawlyVoicePanel .dv-dot.dv-live{background:#16a34a;box-shadow:0 0 0 4px #dcfce7}",
    "#dawlyVoicePanel .dv-transcript{max-height:150px;overflow:auto;font-size:12px;line-height:1.8;color:#3f4852;white-space:pre-wrap}",
    "#dawlyVoicePanel .dv-controls{display:flex;gap:9px;padding:13px 15px;border-top:1px solid #edf0f2}",
    "#dawlyVoicePanel .dv-start{flex:1;min-height:45px;border:0;border-radius:12px;background:#c81020;color:#fff;font:800 13px Tahoma,Arial,sans-serif;cursor:pointer}#dawlyVoicePanel .dv-start:disabled{opacity:.55;cursor:wait}",
    "#dawlyVoicePanel .dv-end{min-width:82px;border:1px solid #e0e3e7;border-radius:12px;background:#fff;color:#4b5563;font:700 12px Tahoma,Arial,sans-serif;cursor:pointer}",
    "#dawlyVoicePanel .dv-note{padding:0 15px 12px;color:#8b929a;font-size:10px;line-height:1.6}",
    "@media(max-width:480px){#dawlyVoiceLauncher{right:12px;bottom:84px;padding:9px 12px;font-size:12px}#dawlyVoicePanel{right:12px;bottom:140px;max-height:calc(100dvh - 158px)}}"
  ].join("");
  document.head.appendChild(style);
  var launcher=document.createElement("button");
  launcher.id="dawlyVoiceLauncher";launcher.type="button";
  launcher.setAttribute("aria-label","افتح مساعد الدولي الصوتي");
  launcher.innerHTML='<span class="dv-icon" aria-hidden="true">🎙️</span><span>اتكلم مع مساعد الدولي</span>';
  var panel=document.createElement("section");panel.id="dawlyVoicePanel";panel.setAttribute("aria-label","مساعد الدولي الصوتي");
  panel.innerHTML='<div class="dv-head"><div class="dv-head-icon" aria-hidden="true">🎙️</div><div class="dv-head-copy"><strong>مساعد الدولي الذكي</strong><small>محادثة صوتية مباشرة</small></div><button class="dv-close" type="button" aria-label="إغلاق">×</button></div><div class="dv-body"><div class="dv-welcome">أهلاً بيك في الدولي 👋<br>اسألني بصوتك عن المنتجات والأسعار والمواصفات، أو اسألني أي سؤال عام. هرد عليك بالمصري.</div><div class="dv-status" aria-live="polite"><span class="dv-dot"></span><span class="dv-status-text">اضغط «ابدأ المحادثة» واسمح باستخدام الميكروفون.</span></div><div class="dv-transcript" aria-live="polite"></div></div><div class="dv-controls"><button class="dv-start" type="button">ابدأ المحادثة</button><button class="dv-end" type="button" disabled>إنهاء</button></div><div class="dv-note">قد تُطبّق رسوم استخدام خدمة الذكاء الاصطناعي على حساب المتجر.</div>';
  document.body.appendChild(launcher);document.body.appendChild(panel);
  var startButton=panel.querySelector(".dv-start"),endButton=panel.querySelector(".dv-end"),closeButton=panel.querySelector(".dv-close");
  var statusText=panel.querySelector(".dv-status-text"),statusDot=panel.querySelector(".dv-dot"),transcript=panel.querySelector(".dv-transcript");
  var peer=null,channel=null,microphone=null,remoteAudio=null,connected=false,busy=false,catalogCache=null,catalogLoadedAt=0;
  function setStatus(message,live){statusText.textContent=message;statusDot.classList.toggle("dv-live",!!live);}
  function showTranscript(line){if(!line)return;transcript.textContent+=(transcript.textContent?"\n":"")+line;transcript.scrollTop=transcript.scrollHeight;}
  launcher.addEventListener("click",function(){panel.classList.toggle("dv-open");});
  closeButton.addEventListener("click",function(){panel.classList.remove("dv-open");});
  function normalize(value){return String(value==null?"":value).toLocaleLowerCase("ar").normalize("NFD").replace(/[\u064B-\u065F\u0670\u0640]/g,"").replace(/[أإآٱ]/g,"ا").replace(/ى/g,"ي").replace(/ة/g,"ه").replace(/[٠-٩]/g,function(d){return String("٠١٢٣٤٥٦٧٨٩".indexOf(d));}).replace(/[۰-۹]/g,function(d){return String("۰۱۲۳۴۵۶۷۸۹".indexOf(d));}).replace(/[^\p{L}\p{N}]+/gu," ").trim().replace(/\s+/g," ");}
  function priceText(p){var raw=p.price;if(raw==null||raw==="")return "السعر عند الاستفسار";var n=Number(String(raw).replace(/[٠-٩]/g,function(d){return String("٠١٢٣٤٥٦٧٨٩".indexOf(d));}).replace(/[^0-9.]/g,""));if(!Number.isFinite(n)||n<=0)return String(raw);var now=Date.now(),start=Date.parse(p.bulkDiscountStartsAt||""),end=Date.parse(p.bulkDiscountEndsAt||""),offerEnd=Date.parse(p.offerEndsAt||"");var bulk=!!(p.bulkDiscountStartsAt&&p.bulkDiscountEndsAt&&Number.isFinite(start)&&Number.isFinite(end)&&now>=start&&now<end);var timer=p.offerTimerEnabled===true&&Number.isFinite(offerEnd)&&offerEnd>now;var discount=(bulk||timer)?Math.max(0,Math.min(90,Number(p.discountPercent)||0)):0;var current=discount?Math.round(n*(1-discount/100)*100)/100:n;return new Intl.NumberFormat("en-US",{maximumFractionDigits:2}).format(current)+" جنيه"+(discount?" (خصم "+discount+"%)":"");}
  async function searchProducts(query){
    var now=Date.now();
    if(!catalogCache||now-catalogLoadedAt>45000){var response=await fetch("/api/catalog",{cache:"no-store",credentials:"same-origin"});if(!response.ok)throw new Error("catalog_unavailable");var payload=await response.json();catalogCache=Array.isArray(payload.products)?payload.products:[];catalogLoadedAt=now;}
    var terms=normalize(query).split(" ").filter(function(t){return t.length>1;});
    var aliases={"شنيور":"drill","دريل":"drill","بنطه":"drill bit","بنط":"drill bit","مفك":"screwdriver","كماشه":"pliers","زراديه":"pliers","لقمه":"socket","شاكوش":"hammer","مطرقه":"hammer","صاروخ":"angle grinder","هيلتي":"rotary hammer","نظاره":"safety glasses","قفاز":"gloves","جوانتي":"gloves","شنطه":"toolbox","متر":"tape measure","كمبروسر":"compressor","لحام":"welding machine","drill":"شنيور دريل","drill bit":"بنطه بنط","screwdriver":"مفك","pliers":"كماشه زراديه","socket":"لقمه","hammer":"شاكوش مطرقه","angle grinder":"صاروخ جلاخه","rotary hammer":"هيلتي","safety glasses":"نظاره حمايه","gloves":"قفاز جوانتي","toolbox":"شنطه عدد صندوق عدة","tape measure":"متر قياس شريط قياس","compressor":"كمبروسر","welding machine":"ماكينه لحام"};
    var expanded=terms.slice();terms.forEach(function(t){if(aliases[t])expanded=expanded.concat(normalize(aliases[t]).split(" "));});
    var matches=catalogCache.map(function(p){var hay=normalize([p.name,p.brand,p.brandName,p.manufacturer,p.cat,p.category,p.desc,p.specs,p.sku,p.code,p.barcode,p.barCode,p.ean,p.model,p.id].join(" "));var score=0;expanded.forEach(function(t){if(hay.includes(t))score++;});if(String(p.id)===String(query).trim())score+=8;return {p:p,score:score};}).filter(function(x){return x.score>0;}).sort(function(a,b){return b.score-a.score;}).slice(0,8);
    return {count:matches.length,products:matches.map(function(x){var p=x.p;return {name:String(p.name||"منتج"),brand:String(p.brand||p.brandName||p.manufacturer||"غير محددة"),category:String(p.cat||p.category||"غير محدد"),price:priceText(p),code:String(p.code||p.sku||p.barcode||p.id||""),url:location.origin+"/product?id="+encodeURIComponent(String(p.id))};})};
  }
  async function runStoreTool(event){
    if(!channel||channel.readyState!=="open")return;
    var result;
    try{var args=JSON.parse(event.arguments||"{}");result=await searchProducts(String(args.query||"").slice(0,120));}
    catch(error){result={error:"تعذر تحميل كتالوج المنتجات حاليًا. أخبر العميل أن يجرب مرة أخرى، ولا تخمّن الأسعار أو التوفر."};}
    channel.send(JSON.stringify({type:"conversation.item.create",item:{type:"function_call_output",call_id:event.call_id,output:JSON.stringify(result)}}));
    channel.send(JSON.stringify({type:"response.create"}));
  }
  function handleEvent(event){
    if(event.type==="response.function_call_arguments.done"&&event.name==="search_store_products"){runStoreTool(event);return;}
    if(event.type==="conversation.item.input_audio_transcription.completed"&&event.transcript)showTranscript("أنت: "+event.transcript);
    if(event.type==="response.output_audio_transcript.delta"&&event.delta){transcript.textContent+=event.delta;transcript.scrollTop=transcript.scrollHeight;}
    if(event.type==="input_audio_buffer.speech_started")setStatus("سامعك، كمل كلامك...",true);
    if(event.type==="response.created")setStatus("مساعد الدولي بيرد عليك...",true);
    if(event.type==="response.done")setStatus("اتفضل، أنا سامعك...",true);
    if(event.type==="error")setStatus(event.error&&event.error.message?event.error.message:"حصل خطأ في المحادثة.",false);
  }
  function cleanup(){
    connected=false;busy=false;
    if(channel){try{channel.close();}catch(_){}channel=null;}
    if(peer){try{peer.close();}catch(_){}peer=null;}
    if(microphone){microphone.getTracks().forEach(function(t){t.stop();});microphone=null;}
    if(remoteAudio){remoteAudio.pause();remoteAudio.srcObject=null;remoteAudio.remove();remoteAudio=null;}
    startButton.disabled=false;startButton.textContent="ابدأ المحادثة";endButton.disabled=true;
    setStatus("انتهت المحادثة. تقدر تبدأ من جديد في أي وقت.",false);
  }
  async function startSession(){
    if(busy||connected)return;
    busy=true;startButton.disabled=true;startButton.textContent="جاري الاتصال...";setStatus("بجهز الاتصال الصوتي...",false);transcript.textContent="";
    try{
      if(!navigator.mediaDevices||!navigator.mediaDevices.getUserMedia||!window.RTCPeerConnection)throw new Error("افتح الموقع من متصفح حديث واسمح باستخدام الميكروفون.");
      var tokenResponse=await fetch("/api/voice-session",{method:"POST",headers:{"Content-Type":"application/json"},body:"{}",cache:"no-store",credentials:"same-origin"});
      var tokenData=await tokenResponse.json().catch(function(){return {};});
      if(!tokenResponse.ok||!tokenData.value){if(tokenResponse.status===503)throw new Error("المساعد جاهز برمجيًا، لكن مفتاح خدمة الصوت لم يُضف إلى إعدادات السيرفر بعد.");throw new Error(tokenData.error||"تعذر تجهيز جلسة الصوت.");}
      peer=new RTCPeerConnection();remoteAudio=document.createElement("audio");remoteAudio.autoplay=true;remoteAudio.playsInline=true;remoteAudio.style.display="none";document.body.appendChild(remoteAudio);
      peer.ontrack=function(event){remoteAudio.srcObject=event.streams[0];remoteAudio.play().catch(function(){});};
      microphone=await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:true,noiseSuppression:true,autoGainControl:true}});
      microphone.getTracks().forEach(function(track){peer.addTrack(track,microphone);});
      channel=peer.createDataChannel("oai-events");channel.onmessage=function(message){try{handleEvent(JSON.parse(message.data));}catch(_){}};
      channel.onopen=function(){setStatus("اتفضل، أنا سامعك...",true);};channel.onerror=function(){setStatus("في مشكلة في الاتصال الصوتي.",false);};
      var offer=await peer.createOffer();await peer.setLocalDescription(offer);
      var answerResponse=await fetch("https://api.openai.com/v1/realtime/calls",{method:"POST",body:offer.sdp,headers:{"Authorization":"Bearer "+tokenData.value,"Content-Type":"application/sdp"}});
      if(!answerResponse.ok)throw new Error("تعذر إنشاء الاتصال الصوتي. راجع إعدادات خدمة الصوت.");
      await peer.setRemoteDescription({type:"answer",sdp:await answerResponse.text()});
      connected=true;busy=false;startButton.disabled=true;startButton.textContent="المحادثة شغالة";endButton.disabled=false;setStatus("اتفضل، أنا سامعك...",true);
    }catch(error){cleanup();setStatus(error&&error.message?error.message:"تعذر تشغيل المساعد.",false);}
  }
  startButton.addEventListener("click",startSession);endButton.addEventListener("click",cleanup);window.addEventListener("pagehide",cleanup);
})();