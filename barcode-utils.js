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
  try{JsBarcode(node,value,{format:"CODE128",displayValue:true,font:"Arial",fontSize:13,height:48,margin:4,background:"#ffffff",lineColor:"#111111"});node.dataset.barcodeRendered="1";}
  catch(error){console.warn("Barcode render failed:",error);node.textContent=value;}
 }
 function scan(root){
  var nodes=(root||document).querySelectorAll("svg[data-barcode-value]");
  if(!nodes.length)return;
  loadJsBarcode().then(function(JsBarcode){nodes.forEach(function(node){renderOne(node,JsBarcode);});}).catch(function(error){console.warn(error);nodes.forEach(function(node){node.textContent=node.getAttribute("data-barcode-value")||"";});});
 }
 function printLabel(value,name){
  var code=String(value||"").trim();
  if(!code)return;
  loadJsBarcode().then(function(JsBarcode){
   var popup=window.open("","_blank","width=420,height=320");
   if(!popup){window.alert("اسمح بالنوافذ المنبثقة لطباعة الملصق.");return;}
   popup.document.write('<!doctype html><html lang="ar" dir="rtl"><meta charset="utf-8"><title>ملصق باركود</title><style>body{font-family:Arial,sans-serif;text-align:center;padding:18px;color:#111}.label{width:330px;margin:0 auto;padding:12px;border:1px dashed #aaa}.name{font-weight:700;font-size:15px;margin-bottom:8px}.code{font-size:12px;letter-spacing:1px;margin-top:4px}svg{max-width:100%}@media print{body{padding:0}.label{border:0}}</style><div class="label"><div class="name">'+String(name||"منتج الدولي").replace(/[&<>"]/g,function(c){return {"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c];})+'</div><svg id="labelBarcode"></svg><div class="code">'+code+'</div></div><script src="https://cdn.jsdelivr.net/npm/jsbarcode@3.11.6/dist/JsBarcode.all.min.js"><\/script><script>JsBarcode("#labelBarcode",'+JSON.stringify(code)+',{format:"CODE128",displayValue:false,height:70,width:2,margin:4});window.onload=function(){setTimeout(function(){window.print();},250);};<\/script></html>');
   popup.document.close();
  }).catch(function(error){window.alert(error.message||"تعذر تجهيز ملصق الباركود.");});
 }
 document.addEventListener("click",function(event){
  var button=event.target.closest("[data-print-barcode]");
  if(!button)return;
  event.preventDefault();
  printLabel(button.getAttribute("data-print-barcode"),button.getAttribute("data-product-name"));
 });
 if(window.MutationObserver)new MutationObserver(function(records){records.forEach(function(record){record.addedNodes.forEach(function(node){if(node.nodeType===1)scan(node);});});}).observe(document.documentElement,{childList:true,subtree:true});
 window.DawlyBarcode={scan:scan,print:printLabel,load:loadJsBarcode};
 document.addEventListener("DOMContentLoaded",function(){scan(document);});
 scan(document);
})();