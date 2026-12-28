(function(){
 "use strict";
 function loadJsBarcode(){
  if(window.JsBarcode)return Promise.resolve(window.JsBarcode);
  if(window.__dawlyBarcodeLibrary)return window.__dawlyBarcodeLibrary;
  window.__dawlyBarcodeLibrary=new Promise(function(resolve,reject){
   var script=document.createElement("script");
   script.src="https://cdn.jsdelivr.net/npm/jsbarcode@3.11.6/dist/JsBarcode.all.min.js";
   script.async=true;
   script.onload=function(){if(window.JsBarcode)resolve(window.JsBarcode);else reject(new Error("تعذر تحميل مكتبة الباركود"));};
   script.onerror=function(){reject(new Error("تعذر تحميل مكتبة الباركود. تحقق من الاتصال بالإنترنت."));};
   document.head.appendChild(script);
  });
  return window.__dawlyBarcodeLibrary;
 }
 function renderOne(node,JsBarcode){
  if(!node||node.dataset.barcodeRendered==="1")return;
  var value=String(node.getAttribute("data-barcode-value")||"").trim();
  if(!value)return;
  try{JsBarcode(node,value,{format:"CODE128",displayValue:true,font:"Arial",fontSize:11,width:1.3,height:40,margin:2,background:"#ffffff",lineColor:"#111111"});node.dataset.barcodeRendered="1";}
  catch(error){console.warn("Barcode render failed:",error);node.textContent=value;}
 }
 function scan(root){
  var nodes=(root||document).querySelectorAll("svg[data-barcode-value]");
  if(!nodes.length)return;
  loadJsBarcode().then(function(JsBarcode){nodes.forEach(function(node){renderOne(node,JsBarcode);});}).catch(function(error){console.warn(error);nodes.forEach(function(node){node.textContent=node.getAttribute("data-barcode-value")||"";});});
 }
 function printLabel(value,name,url,ready){
  var code=String(value||"").trim();
  var productUrl=String(url||"").trim()
   /* أي رابط منتج قديم (دومين قديم أو كود DL) يتصلّح هنا قبل ما يبقى QR مطبوع. */
   .replace(/^https?:\/\/[^/]+(\/product\?)/i,"https://aldawly.dpdns.org$1")
   .replace(/([?&]id=)DL0*(\d+)/i,"$1$2");
  if(!code||!/^https?:\/\//i.test(productUrl)){
   if(ready){try{ready.close();}catch(e){}}
   window.alert("رابط المنتج غير صالح؛ تعذر إنشاء QR Code.");
   return;
  }
  /* النافذة بتتفتح في نفس لحظة الضغط. لما كانت بتتفتح بعد انتظار تحميل مكتبة الباركود،
     الموبايل بيعتبرها نافذة منبثقة ممنوعة وتفضل بيضة فاضية، فالملصق ما بيطلعش خالص. */
  var popup=ready||window.open("","_blank","width=520,height=380");
  if(!popup){window.alert("اسمح بالنوافذ المنبثقة لطباعة الملصق.");return;}
  try{popup.document.write('<!doctype html><html lang="ar" dir="rtl"><meta charset="utf-8"><title>باركود و QR المنتج</title><style>body{font-family:Arial,sans-serif;text-align:center;padding:24px;color:#111}</style><p>بنجهّز الملصق…</p></html>');popup.document.close();}catch(e){}
  loadJsBarcode().then(function(){
   var safeName=String(name||"منتج الدولي").replace(/[&<>"]/g,function(c){return {"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c];});
   var safeUrl=productUrl.replace(/[&<>"']/g,function(c){return {"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c];});
   /* الـQR محتاج مساحة بيضاء حواليه (quiet zone) وإلا كاميرا الموبايل ما بتقراهوش:
      الـpadding الأبيض حوالين الـQR في .qr هو اللي بيخلي المسح يدخل على الموقع. */
   popup.document.write('<!doctype html><html lang="ar" dir="rtl"><meta charset="utf-8"><title>باركود و QR المنتج</title><style>body{font-family:Arial,sans-serif;text-align:center;padding:14px;color:#111}.label{width:300px;max-width:100%;margin:0 auto;padding:10px;border:1px dashed #aaa;box-sizing:border-box}.name{font-weight:700;font-size:14px;margin-bottom:8px}.codes{display:flex;align-items:center;justify-content:center;gap:8px}.barcode{width:165px;max-width:60%;flex:0 1 165px;min-width:0}.barcode svg{width:100%;height:42px}.qr{width:134px;flex:0 0 134px;background:#fff;padding:11px;box-sizing:border-box}.qr img,.qr canvas{width:112px!important;height:112px!important}.caption{font-size:11px;font-weight:700;margin-top:5px}.url{font-size:9px;direction:ltr;word-break:break-all;margin-top:7px;color:#444}@media print{body{padding:0}.label{border:0}}</style><div class="label"><div class="name">'+safeName+'</div><div class="codes"><div class="barcode"><svg id="labelBarcode"></svg><div class="caption">'+code+'</div></div><div class="qr"><div id="labelQr"></div><div class="caption">امسح لفتح المنتج</div></div></div><div class="url">'+safeUrl+'</div></div><script src="https://cdn.jsdelivr.net/npm/jsbarcode@3.11.6/dist/JsBarcode.all.min.js"><\/script><script src="https://cdn.jsdelivr.net/npm/qrcodejs@1.0.0/qrcode.min.js"><\/script><script>window.onload=function(){JsBarcode("#labelBarcode",'+JSON.stringify(code)+',{format:"CODE128",displayValue:false,height:42,width:1.3,margin:2});new QRCode(document.getElementById("labelQr"),{text:'+JSON.stringify(productUrl)+',width:112,height:112,correctLevel:QRCode.CorrectLevel.M});setTimeout(function(){window.print();},500);};<\/script></html>');
   popup.document.close();
  }).catch(function(error){
   try{popup.document.body.innerHTML='<p style="font-family:Arial;text-align:center;padding:24px;line-height:1.8">'+(error&&error.message?error.message:"تعذر تجهيز ملصق الباركود و QR.")+'</p>';}catch(e){}
  });
 }
 document.addEventListener("click",function(event){
  var button=event.target.closest("[data-print-barcode]");
  if(!button)return;
  event.preventDefault();
  /* النافذة بتتفتح هنا قبل أي انتظار، وإلا الموبايل يمنعها. */
  var popup=window.open("","_blank","width=520,height=380");
  printLabel(button.getAttribute("data-print-barcode"),button.getAttribute("data-product-name"),button.getAttribute("data-product-url"),popup);
 });
 if(window.MutationObserver)new MutationObserver(function(records){records.forEach(function(record){record.addedNodes.forEach(function(node){if(node.nodeType===1)scan(node);});});}).observe(document.documentElement,{childList:true,subtree:true});
 window.DawlyBarcode={scan:scan,print:printLabel,load:loadJsBarcode};
 document.addEventListener("DOMContentLoaded",function(){scan(document);});
 scan(document);
})();