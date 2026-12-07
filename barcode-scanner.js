(function(){
 "use strict";
 if(window.__dawlyBarcodeScannerBound)return;
 window.__dawlyBarcodeScannerBound=true;
 function installScannerStyles(){
  if(document.getElementById("dawlyBarcodeScannerStyles"))return;
  var style=document.createElement("style");style.id="dawlyBarcodeScannerStyles";
  style.textContent=".barcode-scanner-modal{position:fixed!important;inset:0!important;z-index:2147483000!important;display:flex!important;align-items:center!important;justify-content:center!important;padding:16px!important;background:rgba(0,0,0,.78)!important}.barcode-scanner-modal[hidden]{display:none!important}.barcode-scanner-panel{width:min(100%,520px)!important;max-height:92vh!important;overflow:auto!important;background:#fff!important;color:#171717!important;border-radius:18px!important;padding:18px!important;box-shadow:0 20px 70px #0008!important}.barcode-scanner-head,.barcode-scanner-actions{display:flex!important;align-items:center!important;justify-content:space-between!important;gap:10px!important}.barcode-video-wrap{position:relative!important;overflow:hidden!important;background:#111!important;border-radius:12px!important;min-height:220px!important;margin:14px 0!important}.barcode-video-wrap video{display:block!important;width:100%!important;min-height:220px!important;max-height:55vh!important;object-fit:cover!important}.barcode-scan-frame{position:absolute!important;left:12%!important;right:12%!important;top:35%!important;height:30%!important;border:3px solid #f28b20!important;border-radius:12px!important;pointer-events:none!important}.barcode-scanner-panel button{padding:10px 14px!important;border-radius:9px!important;border:1px solid #ddd!important}.barcode-scanner-status{font-weight:700!important;min-height:28px!important}";
  document.head.appendChild(style);
 }
 var modal=null,stream=null,reader=null,controls=null,scanTimer=null,scanning=false,torchOn=false,starting=false;
 function ensureModal(){
  if(modal)return modal;
  modal=document.createElement("div");modal.id="barcodeScannerModal";modal.className="barcode-scanner-modal";modal.hidden=true;
  modal.innerHTML='<div class="barcode-scanner-panel" role="dialog" aria-modal="true" aria-labelledby="barcodeScannerTitle"><div class="barcode-scanner-head"><div><h2 id="barcodeScannerTitle">مسح باركود المنتج</h2><p>وجّه كاميرا الهاتف نحو الباركود</p></div><button type="button" class="barcode-scanner-close" aria-label="إغلاق">×</button></div><div class="barcode-video-wrap"><video id="barcodeScannerVideo" playsinline muted autoplay></video><span class="barcode-scan-frame" aria-hidden="true"></span></div><button type="button" class="barcode-torch-button" id="barcodeScannerTorch" aria-pressed="false" disabled>🔦 تشغيل فلاش الهاتف</button><p class="barcode-scanner-status" id="barcodeScannerStatus" role="status" aria-live="polite">جاري تجهيز الكاميرا...</p><div class="barcode-scanner-actions"><button type="button" class="barcode-start-button" id="barcodeScannerRetry">تشغيل الكاميرا</button><button type="button" class="barcode-cancel-button" id="barcodeScannerCancel">إلغاء</button></div><p class="barcode-scanner-note">تأكد من وجود رقم الباركود في بيانات المنتج داخل لوحة الإدارة. الفلاش متاح حسب دعم الهاتف والمتصفح.</p></div>';
  installScannerStyles();document.body.appendChild(modal);
  modal.addEventListener("click",function(e){if(e.target===modal||e.target.closest(".barcode-scanner-close")||e.target.closest("#barcodeScannerCancel"))closeScanner();});
  modal.querySelector("#barcodeScannerRetry").addEventListener("click",startScanner);
  modal.querySelector("#barcodeScannerTorch").addEventListener("click",toggleTorch);
  return modal;
 }
 function status(message){var el=document.getElementById("barcodeScannerStatus");if(el)el.textContent=message;}
 function stopCamera(){
  scanning=false;starting=false;
  if(scanTimer){clearTimeout(scanTimer);scanTimer=null;}
  if(controls&&typeof controls.stop==="function"){try{controls.stop();}catch(e){}controls=null;}
  if(reader&&typeof reader.reset==="function"){try{reader.reset();}catch(e){}reader=null;}
  if(stream){stream.getTracks().forEach(function(t){try{t.stop();}catch(e){}});stream=null;}
  var video=document.getElementById("barcodeScannerVideo");if(video){try{video.pause();video.srcObject=null;}catch(e){}}
  torchOn=false;syncTorchAvailability();
 }
 function closeScanner(){stopCamera();if(modal)modal.hidden=true;document.body.classList.remove("barcode-scanner-open");}
 function currentVideoTrack(){var video=document.getElementById("barcodeScannerVideo");var activeStream=stream||(video&&video.srcObject);return activeStream&&activeStream.getVideoTracks?activeStream.getVideoTracks()[0]:null;}
 function syncTorchAvailability(){var button=document.getElementById("barcodeScannerTorch"),track=currentVideoTrack(),caps=null;if(!button)return;try{caps=track&&track.getCapabilities?track.getCapabilities():null;}catch(e){}var supported=!!(caps&&caps.torch);button.disabled=!supported;button.title=supported?"تشغيل أو إيقاف فلاش الهاتف":"الفلاش غير مدعوم في هذه الكاميرا أو المتصفح";button.textContent=supported?(torchOn?"🔦 إيقاف الفلاش":"🔦 تشغيل فلاش الهاتف"):"🔦 الفلاش غير مدعوم";}
 async function toggleTorch(){var track=currentVideoTrack();if(!track){status("شغّل الكاميرا أولاً لتتمكن من تشغيل الفلاش.");return;}var caps=null;try{caps=track.getCapabilities?track.getCapabilities():null;}catch(e){}if(!caps||!caps.torch){status("هذا الهاتف أو المتصفح لا يدعم تشغيل الفلاش من الكاميرا.");return;}try{var next=!torchOn;await track.applyConstraints({advanced:[{torch:next}]});torchOn=next;var button=document.getElementById("barcodeScannerTorch");if(button)button.setAttribute("aria-pressed",String(torchOn));syncTorchAvailability();status(torchOn?"تم تشغيل فلاش الهاتف.":"تم إيقاف فلاش الهاتف.");}catch(e){status("تعذر تغيير الفلاش على هذا الجهاز.");}}
 function loadZXing(){return new Promise(function(resolve,reject){
  if(window.ZXing&&window.ZXing.BrowserMultiFormatReader){resolve(window.ZXing);return;}
  var existing=document.querySelector('script[data-barcode-zxing="1"]');
  if(existing){if(existing.dataset.loaded==="1"&&window.ZXing){resolve(window.ZXing);return;}existing.addEventListener("load",function(){resolve(window.ZXing);},{once:true});existing.addEventListener("error",function(){reject(new Error("تعذر تحميل مكتبة قراءة الباركود."));},{once:true});return;}
  var script=document.createElement("script");script.src="https://cdn.jsdelivr.net/npm/@zxing/library@0.21.3/umd/index.min.js";script.async=true;script.dataset.barcodeZxing="1";script.onload=function(){script.dataset.loaded="1";if(window.ZXing)resolve(window.ZXing);else reject(new Error("مكتبة قراءة الباركود لم تعمل."));};script.onerror=function(){reject(new Error("تعذر تحميل قارئ الباركود. تحقق من الإنترنت."));};document.head.appendChild(script);
 });}
 function found(code){if(!scanning)return;var cleanCode=String(code||"").trim();if(!cleanCode)return;stopCamera();if(modal)modal.hidden=true;document.body.classList.remove("barcode-scanner-open");document.dispatchEvent(new CustomEvent("dawly:barcode-scanned",{detail:{code:cleanCode}}));}
 async function startZXing(video){
  status("الكاميرا تعمل — جاري تشغيل قارئ الباركود...");
  var ZX=await loadZXing();
  if(!modal||modal.hidden||!stream)return;
  reader=new ZX.BrowserMultiFormatReader();
  controls=await reader.decodeFromStream(stream,video,function(result,error){if(result){var value=result.getText?result.getText():result.text;if(value)found(value);}});
  if(scanning)status("الكاميرا تعمل — وجّه الباركود داخل الإطار.");
 }
 async function startScanner(){
  ensureModal();if(starting)return;stopCamera();starting=true;
  var video=document.getElementById("barcodeScannerVideo"),retry=document.getElementById("barcodeScannerRetry");
  retry.disabled=true;status("جاري طلب تشغيل الكاميرا...");
  try{
   if(!navigator.mediaDevices||!navigator.mediaDevices.getUserMedia)throw new Error("المتصفح لا يتيح الكاميرا. افتح الموقع في Chrome عبر HTTPS.");
   stream=await navigator.mediaDevices.getUserMedia({audio:false,video:{facingMode:{ideal:"environment"},width:{ideal:1280},height:{ideal:720}}});
   if(!modal||modal.hidden){stopCamera();return;}
   video.setAttribute("playsinline","");video.muted=true;video.srcObject=stream;
   await video.play();scanning=true;starting=false;syncTorchAvailability();
   if("BarcodeDetector" in window){
    try{
     var detector=new BarcodeDetector({formats:["ean_13","ean_8","upc_a","upc_e","code_128","code_39","itf","qr_code","data_matrix","codabar"]});
     status("الكاميرا تعمل — وجّه الباركود داخل الإطار.");
     async function tick(){if(!scanning)return;try{var results=await detector.detect(video);if(results&&results.length&&results[0].rawValue){found(results[0].rawValue);return;}}catch(e){}if(scanning)scanTimer=setTimeout(tick,180);}
     tick();return;
    }catch(detectorError){status("جاري تشغيل قارئ الباركود المتوافق...");}
   }
   await startZXing(video);
  }catch(e){
   stopCamera();
   var name=e&&e.name||"";
   var message=name==="NotAllowedError"?"المتصفح منع الكاميرا. راجع إذن الكاميرا للموقع من إعدادات Chrome.":name==="NotFoundError"?"لم يتم العثور على كاميرا متاحة في الجهاز.":name==="NotReadableError"?"الكاميرا مستخدمة حاليًا بواسطة تطبيق آخر. أغلقه وحاول مرة أخرى.":name==="OverconstrainedError"?"تعذر تشغيل الكاميرا الخلفية؛ حاول مرة أخرى.":(e&&e.message)||"تعذر تشغيل الماسح.";
   status(message);
  }finally{starting=false;retry.disabled=false;syncTorchAvailability();}
 }
 document.addEventListener("click",function(event){var button=event.target&&event.target.closest?event.target.closest("#openBarcodeScanner"):null;if(!button)return;event.preventDefault();event.stopPropagation();installScannerStyles();ensureModal();modal.hidden=false;document.body.classList.add("barcode-scanner-open");startScanner();},true);
 document.addEventListener("keydown",function(e){if(e.key==="Escape"&&modal&&!modal.hidden)closeScanner();});
 document.addEventListener("visibilitychange",function(){if(document.hidden&&modal&&!modal.hidden)closeScanner();});
})();