/* Aldawly cart — competitor layout, Arabic default with English toggle, Mahmoud's payment numbers. */
(function(){
"use strict";
var PAY={
 instapay:{label:"InstaPay",ar:"إنستا باي",num:"01024097414",link:"https://ipn.eg/S/ycnae3087/instapay/3ZGhaU",acct:"ycnae3087@instapay"},
 vodafone:{label:"Vodafone Cash",ar:"فودافون كاش",num:"01024787222",link:"https://vf.eg/vfcash?id=mt&qrId=Jv7yf5",acct:"01024787222"},
 cod:{label:"Cash on delivery",ar:"الدفع عند الاستلام",num:"",link:"",acct:""}
};
var lang="ar";try{lang=(localStorage.getItem("dawly_site_lang")||localStorage.getItem("dawly_cart_lang"))==="en"?"en":"ar"}catch(e){}
var T={
 ar:{cart:"سلة المشتريات",items:"منتج",qtyNote:"الكمية = عدد القطع اللي عاوز تشتريها",clear:"مسح الكل",code:"الكود",unit:"سعر الوحدة",onReq:"عند الاستفسار",empty:"السلة فارغة حاليًا",unitNote:"السعر المعروض للقطعة الواحدة",subtotal:"الإجمالي الفرعي",checkout:"إتمام الطلب",depNote:function(){return "الدفع كامل إنستا باي "+PAY.instapay.num+" ("+PAY.instapay.acct+") أو فودافون كاش "+PAY.vodafone.num+"، أو عند الاستلام."},product:"منتج",afterPrices:"بعد تأكيد الأسعار",
 data:"بياناتك",name:"الاسم بالكامل *",namePh:"اكتب اسمك",phone:"رقم الهاتف *",addr:"العنوان *",addrPh:"المحافظة - المدينة - الشارع",nextPay:"التالي: الدفع ←",backCart:"→ الرجوع للسلة",
 confirmVia:"تأكيد عبر",payNote:function(m){return payChoice==="deposit"?"العربون 200 ج على فودافون كاش "+PAY.vodafone.num+"، والباقي عند الاستلام، وصورة التحويل اختيارية.":(method==="cod"?"الدفع عند الاستلام، من غير تحويل.":"الدفع كامل بـ"+m+"، وصورة التحويل اختيارية.")},depReq:"الدفع كامل أو عند الاستلام",depLabel:"الدفع",depAmt:"",depCur:"جنيه",depReqSub:"من غير مقدم",sendTo:function(m){return "أرسل إلى رقم "+m},copy:"نسخ",copied:"تم النسخ ✓",payHere:function(m){return "ادفع "+m+" من هنا ←"},acct:"حساب إنستا باي / اسم المستخدم",orderTotal:"إجمالي الطلب",reqDep:"المبلغ الكامل",remaining:"عند الاستلام",yourOrder:"طلبك",total:"الإجمالي",upload:function(m){return "صورة تحويل الـ"+m+" (اختياري)"},uploadClick:"اضغط لرفع صورة التحويل",proofReady:"✓ صورة التحويل وصورة المنتج جاهزين للإرسال مع بعض",preparing:"⏳ بنجهّز صورة التحويل + صورة المنتج…",confirm:"تأكيد الطلب",backData:"→ الرجوع للبيانات",fillAll:"كمّل الاسم ورقم الهاتف والعنوان",done:function(n){return "تم إرسال طلبك يا "+n+" ✅ هنأكد معاك على واتساب."},toggle:"English"},
 en:{cart:"Your Cart",items:"items",qtyNote:"Quantity = how many you want to buy",clear:"Clear all",code:"Code",unit:"Unit",onReq:"Price on request",empty:"Your cart is empty",unitNote:"Unit price shown per item",subtotal:"Subtotal",checkout:"Checkout",depNote:function(){return "Pay in full via InstaPay "+PAY.instapay.num+" ("+PAY.instapay.acct+") or Vodafone Cash "+PAY.vodafone.num+", or cash on delivery."},product:"Product",afterPrices:"After price confirmation",
 data:"Your Details",name:"Full name *",namePh:"Write your name",phone:"Phone number *",addr:"Address *",addrPh:"Governorate - City - Street",nextPay:"Next: Payment →",backCart:"← Back to cart",
 confirmVia:"Confirm via",payNote:function(m){return payChoice==="deposit"?"200 EGP deposit by Vodafone Cash "+PAY.vodafone.num+", the rest on delivery; transfer screenshot is optional.":(method==="cod"?"Cash on delivery, no transfer needed.":"Pay in full via "+m+"; transfer screenshot is optional.")},depReq:"Pay in full or on delivery",depLabel:"PAYMENT",depAmt:"",depCur:"EGP",depReqSub:"No deposit",sendTo:function(m){return "SEND TO "+m.toUpperCase()+" NUMBER"},copy:"Copy",copied:"✓ Copied",payHere:function(m){return "Pay with "+m+" here →"},acct:"INSTAPAY ACCOUNT / USERNAME",orderTotal:"Order Total",reqDep:"Full amount",remaining:"On delivery",yourOrder:"Your Order",total:"Total",upload:function(m){return m+" payment screenshot (optional)"},uploadClick:"Click to upload your transfer screenshot",proofReady:"✓ Transfer + product image ready to send together",preparing:"⏳ Preparing transfer + product image…",confirm:"Confirm Order",backData:"← Back to details",fillAll:"Please complete your name, phone number and address",done:function(n){return "Your order was sent, "+n+" ✅ We will confirm with you on WhatsApp."},toggle:"العربية"}
};
function t(){return T[lang]}
function mLabel(m){return lang==="ar"?m.ar:m.label}
var method="instapay", proofFile=null, combinedFile=null, step=1, cust={}, payChoice="full";
function key(){var d=localStorage.getItem("dawly_cart_device_v1");return d?"dawly_cart_v3_"+d:"dawly_cart_v3_default";}
function cart(){try{return JSON.parse(localStorage.getItem(key())||"[]")}catch(e){return[]}}
/* العداد اللي بره السلة (الشريط العائم والهيدر والدوك) لازم يطابق اللي في السلة فعلًا:
   السلة دي بتكتب في التخزين مباشرة، وكود الصفحة ماسك نسخة قديمة في الذاكرة، فمن غير
   المزامنة دي العداد يفضل 1 والسلة فاضية بعد المسح أو تأكيد الطلب. */
function arDig(n){try{return new Intl.NumberFormat("ar-EG",{maximumFractionDigits:0,useGrouping:false}).format(n)}catch(e){return String(n)}}
var syncing=false;
function syncCounters(){
 if(syncing)return; syncing=true;
 try{
  var c=cart(),count=0,total=0,priced=true;
  c.forEach(function(l){var q=Number(l.qty);if(!Number.isInteger(q)||q<1)return;count+=q;var pr=price(l);if(pr===null)priced=false;else total+=pr*q});
  var empty=count===0;
  ["cartCount","dawlyDockCartCount"].forEach(function(id){var el=document.getElementById(id);if(!el)return;
    if(el.textContent!==String(count))el.textContent=String(count);
    if(el.hidden!==empty)el.hidden=empty;var de=empty?"1":"0";if(el.getAttribute("data-empty")!==de)el.setAttribute("data-empty",de)});
  var fb=document.getElementById("floatingHomeCartCount");
  if(fb){var ft=arDig(count);if(fb.textContent!==ft)fb.textContent=ft;if(fb.hidden!==empty)fb.hidden=empty;var fde=empty?"1":"0";if(fb.getAttribute("data-empty")!==fde)fb.setAttribute("data-empty",fde)}
  [].forEach.call(document.querySelectorAll(".qs-badge"),function(b){
    if(b.textContent!==String(count))b.textContent=String(count);
    if(b.hidden!==empty)b.hidden=empty;var bde=empty?"1":"0";if(b.getAttribute("data-empty")!==bde)b.setAttribute("data-empty",bde)});
  var btn=document.getElementById("floatingHomeCart");
  if(btn){
    var btnDe=empty?"1":"0";if(btn.getAttribute("data-empty")!==btnDe)btn.setAttribute("data-empty",btnDe);
    if(btn.dataset.fhcCount!==String(count))btn.dataset.fhcCount=String(count);
    var tot=btn.querySelector(".fhc-total");
    var totalText=(!empty&&priced)?"EGP "+total.toLocaleString("en-US"):"";
    if(tot&&tot.textContent!==totalText)tot.textContent=totalText;
    if(empty&&btn.style.getPropertyValue("display")!=="none"){
      btn.style.setProperty("display","none","important");
      btn.style.setProperty("opacity","0","important");
      btn.style.setProperty("visibility","hidden","important");
      btn.style.setProperty("pointer-events","none","important");
    }else if(btn.style.getPropertyValue("display")==="none"){
      btn.style.setProperty("display","inline-flex","important");
      btn.style.setProperty("opacity","1","important");
      btn.style.setProperty("visibility","visible","important");
      btn.style.setProperty("pointer-events","auto","important");
    }
    var al=empty?"سلة المشتريات":"سلة المشتريات — "+arDig(count)+" قطعة";if(btn.getAttribute("aria-label")!==al)btn.setAttribute("aria-label",al);
  }
 }catch(e){}
 syncing=false;
}
function save(c){try{localStorage.setItem(key(),JSON.stringify(c));localStorage.setItem("dawly_cart_last_updated_v1",String(Date.now()))}catch(e){}
 syncCounters();
 try{window.dispatchEvent(new CustomEvent("dawly:cart-changed"))}catch(e){}}
function prods(){return window.DAWLY_PRODUCTS||[]}
function prod(id){return prods().find(function(p){return String(p.id)===String(id)})}
function price(line){var p=prod(line.id);if(Number(line.unitPrice)>0)return Number(line.unitPrice);if(p&&Number(p.price)>0)return Number(p.price);return null}
function esc(s){return String(s==null?"":s).replace(/[&<>"']/g,function(c){return{"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]})}
function egp(n){return (Math.round(n*100)/100).toLocaleString("en-US",{minimumFractionDigits:n%1?2:0,maximumFractionDigits:2})+(lang==="ar"?" ج.م":" EGP")}
function depNow(){var tt=totals();return tt.priced?tt.total:0}
function totals(){var c=cart(),t2=0,priced=true;c.forEach(function(l){var p=price(l);if(p===null)priced=false;else t2+=p*l.qty});return{total:t2,priced:priced,count:c.reduce(function(s,l){return s+l.qty},0)}}
var css="#dwCartNew{position:fixed;inset:0;z-index:13000;background:#0a0a0a;color:#f5f5f5;font-family:Cairo,Tahoma,Arial,sans-serif;overflow:auto;display:none}"
+"#dwCartNew.on{display:block}.dwc-wrap{box-sizing:border-box;width:100%;max-width:560px;margin:0 auto;padding:18px 16px 40px}"
+".dwc-head{display:flex;align-items:center;gap:8px;border-bottom:1px solid #262626;padding-bottom:14px;flex-wrap:nowrap}"
+".dwc-head h2{margin:0;flex:1 1 auto;min-width:0;font-size:clamp(19px,5.6vw,26px);line-height:1.25;font-weight:900;overflow-wrap:break-word}.dwc-badge{display:inline-block;white-space:nowrap;margin-inline-start:6px;background:#3a2f0b;color:#f5c542;border-radius:999px;padding:2px 9px;font-size:12px;font-weight:800;vertical-align:middle}"
+".dwc-x{background:#171717;color:#fff;border:1px solid #333;border-radius:12px;width:38px;height:38px;font-size:16px;cursor:pointer;flex:none}"
+".dwc-lang{background:#171717;color:#f5c542;border:1px solid #444;border-radius:999px;height:32px;padding:0 11px;font:800 12px Cairo,Tahoma,Arial,sans-serif;cursor:pointer;flex:none}"
+".dwc-sub{display:flex;justify-content:space-between;gap:10px;color:#9a9a9a;font-size:14px;padding:14px 2px}.dwc-clear{background:none;border:0;color:#ccc;font:inherit;cursor:pointer;flex:none}"
+".dwc-item{display:flex;gap:14px;background:#111;border:1px solid #262626;border-radius:18px;padding:14px;margin-bottom:14px}"
+".dwc-item img{width:96px;height:96px;flex:none;object-fit:cover;border-radius:12px;background:#1c1c1c}.dwc-item>div{min-width:0}.dwc-item h3{margin:0 0 6px;font-size:18px}"
+".dwc-meta{color:#9a9a9a;font-size:14px;line-height:1.7}.dwc-qty{display:inline-flex;align-items:center;gap:16px;background:#171717;border:1px solid #333;border-radius:12px;padding:8px 14px;margin-top:10px}"
+".dwc-qty button{background:none;border:0;color:#f5c542;font-size:20px;cursor:pointer}.dwc-line{margin-inline-start:auto;align-self:flex-end;color:#f5c542;font-weight:900;font-size:18px;white-space:nowrap}"
+".dwc-del{background:none;border:0;color:#999;font-size:18px;cursor:pointer;align-self:flex-start}"
+".dwc-note{color:#9a9a9a;padding:16px 2px;border-top:1px solid #262626;margin-top:8px}"
+".dwc-row{display:flex;justify-content:space-between;align-items:center;gap:10px;padding:10px 2px;font-size:17px}.dwc-row b{color:#f5c542;font-size:30px}"
+".dwc-cta{width:100%;min-height:64px;border:0;border-radius:16px;background:#14b8a6;color:#fff;font:900 19px Cairo,Tahoma,Arial,sans-serif;cursor:pointer;margin-top:16px}"
+".dwc-cta:disabled{opacity:.45}.dwc-small{color:#9a9a9a;text-align:center;line-height:1.8;margin-top:14px}"
+".dwc-field{margin:16px 0}.dwc-field label{display:block;font-weight:800;margin-bottom:8px}.dwc-field input,.dwc-field textarea{width:100%;box-sizing:border-box;min-height:60px;padding:16px;font-size:17px;border-radius:14px;border:1px solid #333;background:#141414;color:#fff;font-family:inherit}"
+".dwc-gold{position:relative;overflow:hidden;border:1px solid #134e4a;background:linear-gradient(135deg,#0b2422,#101a19 60%);border-radius:18px;padding:18px;margin:16px 0}.dwc-gold:before{content:'''';position:absolute;inset-inline-start:0;top:0;bottom:0;width:4px;background:#14b8a6}.dwc-dep-label{color:#5eead4;font-size:12px;font-weight:800;letter-spacing:.4px}.dwc-dep-amt{color:#fff;font-size:34px;font-weight:900;line-height:1.2;margin-top:2px}.dwc-dep-amt small{color:#14b8a6;font-size:16px;font-weight:800}"
+".dwc-gold p{color:#a7b8b5;font-size:14px;line-height:1.7;margin:2px 0 0}.dwc-chip{background:rgba(20,184,166,.16);color:#5eead4;border:1px solid #134e4a;border-radius:999px;padding:4px 12px;font-size:12px;font-weight:800;float:inline-end}"
+".dwc-paybox{background:#141414;border:1px solid #333;border-radius:16px;padding:16px;margin:14px 0}.dwc-paybox .num{font-size:30px;font-weight:900;direction:ltr;text-align:end}"
+".dwc-copy{background:#262626;color:#f5c542;border:1px solid #444;border-radius:10px;padding:8px 16px;font:inherit;font-weight:800;cursor:pointer;float:inline-end}"
+".dwc-methods{display:flex;gap:10px;margin:16px 0}.dwc-methods button{flex:1;min-height:54px;border-radius:14px;border:1px solid #444;background:#171717;color:#fff;font:900 16px Cairo,Tahoma,Arial,sans-serif;cursor:pointer}.dwc-methods button.on{background:#14b8a6;border-color:#14b8a6}"
+".dwc-upload{display:block;border:2px dashed #444;border-radius:16px;padding:34px 16px;text-align:center;cursor:pointer;color:#ddd;line-height:1.9}.dwc-upload img{max-width:100%;max-height:220px;border-radius:12px}"
+".dwc-back{background:none;border:0;color:#f5c542;font:inherit;font-weight:800;cursor:pointer;margin-top:14px}";
var st=document.createElement("style");st.textContent=css;document.head.appendChild(st);
var root=document.createElement("div");root.id="dwCartNew";root.setAttribute("role","dialog");
document.body.appendChild(root);
function img(p,l){p=p||{};l=l||{};var id=p.imageId||l.imageId||(p.imageIds&&p.imageIds[0])||(l.imageIds&&l.imageIds[0])||"";
 return p.image||p.img||l.image||l.img||(id?"/assets/products/"+encodeURIComponent(id)+".webp":"")}
function head(title){return '<div class="dwc-head"><h2>'+title+'</h2><button class="dwc-lang" data-dwc-lang>'+t().toggle+'</button><button class="dwc-x" data-dwc-close>✕</button></div>'}
function captureData(){var n=document.getElementById("dwcName");if(n)cust={name:n.value,phone:document.getElementById("dwcPhone").value,addr:document.getElementById("dwcAddr").value}}
function render(){
 root.setAttribute("dir",lang==="ar"?"rtl":"ltr");root.setAttribute("lang",lang);root.setAttribute("aria-label",t().cart);
 var c=cart(),tt=totals(),dep=method==="cod"?0:(tt.priced?tt.total:0),rem=method==="cod"?(tt.priced?tt.total:0):0,L=t();
 if(step===1){
  root.innerHTML='<div class="dwc-wrap">'+head('🛒 '+L.cart+' <span class="dwc-badge">'+tt.count+' '+L.items+'</span>')
  +'<div class="dwc-sub"><span>'+L.qtyNote+'</span><button class="dwc-clear" data-dwc-clear>🗑 '+L.clear+'</button></div>'
  +(c.length?c.map(function(l){var p=prod(l.id)||{},pr=price(l);return '<div class="dwc-item">'+(img(p,l)?'<img src="'+esc(img(p,l))+'" alt="'+esc(p.name||L.product)+'">':'<img alt="">')
    +'<div><h3>'+esc(p.name||L.product)+'</h3><div class="dwc-meta">'+(p.code||p.sku?L.code+': '+esc(p.code||p.sku)+' &nbsp; ':'')+L.unit+': '+(pr===null?L.onReq:egp(pr))+'</div>'
    +'<div class="dwc-qty"><button data-dwc-qty="'+esc(l.id)+'" data-d="1">+</button><span>'+l.qty+'</span><button data-dwc-qty="'+esc(l.id)+'" data-d="-1">−</button></div></div>'
    +'<div class="dwc-line">'+(pr===null?"":egp(pr*l.qty))+'</div><button class="dwc-del" data-dwc-del="'+esc(l.id)+'">✕</button></div>'}).join("")
    :'<p class="dwc-small">'+L.empty+'</p>')
  +'<div class="dwc-note">'+L.unitNote+'</div><div class="dwc-row"><span>'+L.subtotal+'</span><b>'+(tt.priced?egp(tt.total):L.afterPrices)+'</b></div>'
  +'<button class="dwc-cta" data-dwc-next '+(c.length?"":"disabled")+'>▣ '+L.checkout+'</button>'
  +'<p class="dwc-small">'+L.depNote()+'</p></div>';
 }else if(step===2){
  root.innerHTML='<div class="dwc-wrap">'+head(L.data)
  +'<div class="dwc-field"><label>'+L.name+'</label><input id="dwcName" autocomplete="name" placeholder="'+L.namePh+'" value="'+esc(cust.name||"")+'"></div>'
  +'<div class="dwc-field"><label>'+L.phone+'</label><input id="dwcPhone" type="tel" inputmode="tel" autocomplete="tel" placeholder="01012345678" value="'+esc(cust.phone||"")+'"></div>'
  +'<div class="dwc-field"><label>'+L.addr+'</label><textarea id="dwcAddr" rows="3" placeholder="'+L.addrPh+'">'+esc(cust.addr||"")+'</textarea></div>'
  +'<button class="dwc-cta" data-dwc-pay>'+L.nextPay+'</button><button class="dwc-back" data-dwc-back="1">'+L.backCart+'</button></div>';
 }else{
  var m=PAY[method],ml=mLabel(m);
  root.innerHTML='<div class="dwc-wrap">'+head('<span style="color:#f5c542">'+L.confirmVia+'</span> '+ml)
  +'<p class="dwc-small" style="text-align:start">'+L.payNote(ml)+'</p>'
  +'<div class="dwc-methods"><button data-dwc-method="instapay" class="'+(method==="instapay"?"on":"")+'">'+mLabel(PAY.instapay)+'</button><button data-dwc-method="vodafone" class="'+(method==="vodafone"?"on":"")+'">'+mLabel(PAY.vodafone)+'</button><button data-dwc-method="cod" class="'+(method==="cod"?"on":"")+'">'+mLabel(PAY.cod)+'</button></div>'
  +'<div class="dwc-methods" style="margin-top:8px"><button data-dwc-paychoice="deposit" class="'+(payChoice==="deposit"?"on":"")+'">عربون 200 ج يثبّت الطلب</button><button data-dwc-paychoice="full" class="'+(payChoice==="full"?"on":"")+'">الدفع كامل</button></div>'
  +'<p class="dwc-small" style="text-align:start">'+(payChoice==="deposit"?"العربون 200 ج على فودافون كاش "+PAY.vodafone.num+"، والباقي عند الاستلام. بنأكد معاك السعر النهائي على واتساب قبل تجهيز الطلب.":"الدفع كامل أو عند الاستلام.")+'</p>'
  +'<div class="dwc-gold"><span class="dwc-chip">'+ml+'</span><div class="dwc-dep-label">'+L.depLabel+'</div><div class="dwc-dep-amt">'+(payChoice==="deposit"?"200":(method==="cod"?ml:(tt.priced?dep:L.afterPrices)))+' <small>'+(payChoice==="deposit"?L.depCur:(method==="cod"||!tt.priced?"":L.depCur))+'</small></div><p>'+(payChoice==="deposit"?"العربون، والباقي عند الاستلام":L.depReqSub)+'</p>'
  +(m.num?'<div class="dwc-paybox"><button class="dwc-copy" data-dwc-copy="'+m.num+'">⧉ '+L.copy+'</button><div class="dwc-meta">'+L.sendTo(ml)+'</div><div class="num">'+m.num+'</div>':"")
  +(m.link?'<a href="'+m.link+'" target="_blank" rel="noopener" style="color:#14b8a6;font-weight:900">'+L.payHere(ml)+'</a></div>':"")
  +(method==="instapay"?'<div class="dwc-paybox"><button class="dwc-copy" data-dwc-copy="'+m.acct+'">⧉ '+L.copy+'</button><div class="dwc-meta">'+L.acct+'</div><div class="num" style="font-size:22px">'+m.acct+'</div></div>':"")
  +'<div class="dwc-row"><span>'+L.orderTotal+'</span><span>'+(tt.priced?egp(tt.total):L.afterPrices)+'</span></div>'
  +'<div class="dwc-row"><span style="color:#f5c542;font-weight:900">'+(payChoice==="deposit"?"العربون دلوقتي":L.reqDep)+'</span><b style="font-size:24px">'+(payChoice==="deposit"?"200 ج":(tt.priced?egp(tt.total):L.afterPrices))+'</b></div>'
  +'<div class="dwc-row"><span>'+L.remaining+'</span><span>'+(payChoice==="deposit"?(tt.priced?egp(Math.max(0,tt.total-200)):L.afterPrices):(method==="cod"?(tt.priced?egp(tt.total):L.afterPrices):egp(0)))+'</span></div></div>'
  +'<div class="dwc-paybox"><h3 style="margin:0 0 10px">'+L.yourOrder+' ('+tt.count+' '+L.items+')</h3>'
  +c.map(function(l){var p=prod(l.id)||{},pr=price(l);return '<div class="dwc-row" style="font-size:15px"><span>'+esc(p.name||L.product)+' × '+l.qty+'</span><span>'+(pr===null?"":egp(pr*l.qty))+'</span></div>'}).join("")
  +'<div class="dwc-row"><span>'+L.total+'</span><b style="font-size:20px;color:#fff">'+(tt.priced?egp(tt.total):L.afterPrices)+'</b></div></div>'
  +(method==="cod"?"":'<p style="font-weight:800">'+L.upload(ml)+'</p>'
  +'<label class="dwc-upload"><input type="file" id="dwcProof" accept="image/*" hidden><span id="dwcProofTxt">☁<br>'+L.uploadClick+'<br><small>JPG, JPEG, PNG or WEBP - max 10MB</small></span></label>'
  +'')
  +'<button class="dwc-cta" id="dwcConfirm">🛡 '+L.confirm+'</button>'
  +'<button class="dwc-back" data-dwc-back="2">'+L.backData+'</button></div>';
  var inp=document.getElementById("dwcProof"); if(inp){
  function showProof(){var btn=document.getElementById("dwcConfirm");btn.disabled=false;
    if(!proofFile)return;
    var u=URL.createObjectURL(proofFile);
    document.getElementById("dwcProofTxt").innerHTML='<img src="'+u+'" alt=""><br>'+L.preparing;
    buildCombined().then(function(){
      var el=document.getElementById("dwcProofTxt"),b2=document.getElementById("dwcConfirm");
      if(el&&combinedFile){var u2=URL.createObjectURL(combinedFile);
        el.innerHTML='<img src="'+u2+'" alt=""><br>'+L.proofReady;}
      if(b2)b2.disabled=false;
    });}
  productImages().forEach(function(it){var im=new Image();im.src=it.url});
  inp.addEventListener("change",function(){var f=inp.files[0]||null;if(f&&(!/^image\//.test(f.type)||f.size>10*1024*1024)){proofFile=null;combinedFile=null;document.getElementById("dwcProofTxt").innerHTML="اختار صورة تحويل (JPG/PNG/WEBP) أصغر من 10MB";document.getElementById("dwcConfirm").disabled=false;return}proofFile=f;combinedFile=null;showProof();});
  showProof();}
  document.getElementById("dwcConfirm").addEventListener("click",confirmOrder);
 }
}
function open(){step=1;proofFile=null;combinedFile=null;render();root.classList.add("on");document.body.style.overflow="hidden";
 if(!prods().length&&window.fetch){fetch("/products.json").then(function(r){return r.json()}).then(function(list){if(Array.isArray(list)&&list.length){window.DAWLY_PRODUCTS=list;if(root.classList.contains("on")){captureData();render()}}}).catch(function(){})}
 var old=document.getElementById("cartDrawer");if(old){old.classList.remove("open","on")}
 var ov=document.getElementById("cartOverlay");if(ov)ov.classList.remove("open","on");}
function close(){root.classList.remove("on");document.body.style.overflow="";syncCounters()}

function productImages(){var seen={},out=[];cart().forEach(function(l){var pr=prod(l.id)||{},u=img(pr,l);if(u&&!seen[u]){seen[u]=1;out.push({url:u,name:pr.name||"منتج"})}});return out}
function bitmapFromBlob(blob){
 if(window.createImageBitmap){return createImageBitmap(blob,{imageOrientation:"from-image"}).catch(function(){return createImageBitmap(blob)})}
 return new Promise(function(res,rej){var u=URL.createObjectURL(blob),im=new Image();im.onload=function(){res(im)};im.onerror=rej;im.src=u});
}
function buildCombined(){
 combinedFile=null;
 if(!proofFile)return Promise.resolve(null);
 var items=productImages();
 if(!items.length){combinedFile=proofFile;return Promise.resolve(combinedFile)}
 return bitmapFromBlob(proofFile).then(function(proofBmp){
  return Promise.all(items.map(function(it){
    return fetch(it.url).then(function(r){if(!r.ok)throw new Error("img");return r.blob()})
      .then(bitmapFromBlob).then(function(b){return{name:it.name,bmp:b}}).catch(function(){return null});
  })).then(function(prods2){
   prods2=prods2.filter(Boolean);
   if(!prods2.length){combinedFile=proofFile;return combinedFile}
   var W=1200,labelH=76;
   function scaledH(b,maxH){return Math.min(maxH,Math.round(W*b.height/b.width))}
   var proofH=scaledH(proofBmp,2800);
   var prodHs=prods2.map(function(x){return scaledH(x.bmp,1200)});
   var H=labelH+proofH+prods2.reduce(function(a,x,i){return a+labelH+prodHs[i]},0);
   var cv=document.createElement("canvas");cv.width=W;cv.height=H;
   var ctx=cv.getContext("2d");ctx.fillStyle="#ffffff";ctx.fillRect(0,0,W,H);
   function label(txt,y){ctx.fillStyle="#111111";ctx.fillRect(0,y,W,labelH);ctx.fillStyle="#f5c542";
     ctx.font="900 42px Cairo,Tahoma,Arial,sans-serif";ctx.textAlign="center";ctx.textBaseline="middle";
     ctx.fillText(txt,W/2,y+labelH/2,W-40)}
   function drawContain(b,y,h){var w=Math.min(W,Math.round(h*b.width/b.height));ctx.drawImage(b,(W-w)/2,y,w,h)}
   label("🧾 صورة التحويل",0);drawContain(proofBmp,labelH,proofH);
   var y=labelH+proofH;
   prods2.forEach(function(x,i){label("📷 صورة المنتج: "+x.name,y);drawContain(x.bmp,y+labelH,prodHs[i]);y+=labelH+prodHs[i]});
   return new Promise(function(res){
     cv.toBlob(function(blob){
       combinedFile=blob?new File([blob],"aldawly-order.jpg",{type:"image/jpeg"}):proofFile;
       res(combinedFile);
     },"image/jpeg",0.92);
   });
  });
 }).catch(function(){combinedFile=proofFile;return combinedFile});
}

function gateOrder(){
 if(!window.AldawlyGate)return Promise.resolve(true);
 if(window.AldawlyGate.signedIn())return Promise.resolve(true);
 var next=(location.pathname||"/").replace(/^\//,"")+(location.search||"")+(location.hash||"");
 return window.AldawlyGate.ensureSignedIn(next||"home.html#/cart","cart");
}
/* نفس رقم الطلب اللي بيتبعت من السلة الكبيرة، عشان الطلب يظهر في لوحة الإدارة
   زي أي طلب تاني، مش يوصل واتساب وبس. */
function orderNumber(){return "DW-"+String(Date.now()).slice(-6)+String(Math.floor(Math.random()*100)).padStart(2,"0")}
function recordOrder(number,c,tt){
 try{
  var body={orderNumber:number,customerName:cust.name,customerPhone:cust.phone,customerAddress:cust.addr,customerGovernorate:"",
   visitorId:(function(){try{return String(localStorage.getItem("aldawly_visitor_id")||"")}catch(e){return ""}})(),
   items:c.map(function(l){var p=prod(l.id)||{},pr=price(l);return{name:String(p.name||"منتج"),qty:l.qty,unitPrice:pr===null?"عند الاستفسار":egp(pr),unitPriceAmount:pr===null?null:pr,
    image:p.image?new URL(p.image,location.href).href:"",imageId:"",code:p.barcode||"",brand:p.brand||""}}),
   totalText:tt.priced?"الإجمالي: "+egp(tt.total):"الإجمالي: عند الاستفسار",
   productSubtotal:tt.priced?tt.total:0,
   depositAmount:payChoice==="deposit"?200:0,
   paymentMethod:payChoice==="deposit"?"vodafone":method,
   totalIsComplete:!!tt.priced,discountAmount:0,discountSource:"",autoDiscount:0};
  fetch("/api/order",{method:"POST",keepalive:true,headers:{"content-type":"application/json","accept":"application/json"},body:JSON.stringify(body)}).catch(function(){});
 }catch(e){}
}
function confirmOrderInner(){
 var c=cart(),tt=totals(),saveLang=lang;lang="ar";
 var number=orderNumber();
 var lines=c.map(function(l,i){var p=prod(l.id)||{};return (i+1)+") "+(p.name||"منتج")+" ×"+l.qty});
 var msg=(sendFile?"🧾 صورة التحويل + صورة المنتج\n":"")+"🛒 طلب جديد من الدولي\nطلب "+number+"\n"+lines.join("\n")
  +"\nالإجمالي: "+(tt.priced?egp(tt.total):"عند الاستفسار")+"\nالدفع: "+(payChoice==="deposit"?"عربون 200 ج على فودافون كاش، والباقي عند الاستلام":PAY[method].ar+(method==="cod"?"":" كامل"))
  +"\nالاسم: "+cust.name+"\nالهاتف: "+cust.phone+"\nالعنوان: "+cust.addr;
 recordOrder(number,c,tt);
 lang=saveLang;
 var sendFile=combinedFile||proofFile;
 function done(){save([]);close();alert(t().done(cust.name))}
 if(sendFile&&navigator.share&&navigator.canShare&&navigator.canShare({files:[sendFile]})){
   navigator.share({files:[sendFile],text:msg}).then(done).catch(function(e){if(!e||e.name!=="AbortError")fallback()});
 }else fallback();
 function fallback(){
   var imgLinks=productImages().map(function(it){return "📷 صورة المنتج: "+new URL(it.url,location.href).href}).join("\n");
   window.open("https://wa.me/201024787222?text="+encodeURIComponent(msg+(imgLinks?"\n"+imgLinks:"")+(method==="cod"?"":"\n(هرافق صورة التحويل هنا لو دفعت تحويل)")),"_blank");done();}
}
function confirmOrder(){gateOrder().then(function(ok){if(ok)confirmOrderInner();});}
root.addEventListener("click",function(e){
 var b;
 if(e.target.closest("[data-dwc-lang]")){captureData();lang=lang==="ar"?"en":"ar";try{localStorage.setItem("dawly_cart_lang",lang);localStorage.setItem("dawly_site_lang",lang)}catch(err){}return render()}
 if(e.target.closest("[data-dwc-close]"))return close();
 if(e.target.closest("[data-dwc-clear]")){save([]);return render()}
 if(b=e.target.closest("[data-dwc-del]")){save(cart().filter(function(l){return String(l.id)!==b.dataset.dwcDel}));return render()}
 if(b=e.target.closest("[data-dwc-qty]")){var c=cart();c.forEach(function(l){if(String(l.id)===b.dataset.dwcQty)l.qty=Math.max(1,l.qty+Number(b.dataset.d))});save(c);return render()}
 if(b=e.target.closest("[data-dwc-paychoice]")){payChoice=b.dataset.dwcPaychoice;if(payChoice==="deposit")method="vodafone";render();return}
 if(e.target.closest("[data-dwc-next]")){gateOrder().then(function(ok){if(ok){step=2;render()}});return}
 if(b=e.target.closest("[data-dwc-back]")){captureData();step=Number(b.dataset.dwcBack);return render()}
 if(e.target.closest("[data-dwc-pay]")){
   cust={name:(document.getElementById("dwcName").value||"").trim(),phone:(document.getElementById("dwcPhone").value||"").trim(),addr:(document.getElementById("dwcAddr").value||"").trim()};
   if(!cust.name||cust.phone.length<10||!cust.addr){alert(t().fillAll);return}
   step=3;return render()}
 if(b=e.target.closest("[data-dwc-method]")){method=b.dataset.dwcMethod;proofFile=null;combinedFile=null;return render()}
 if(b=e.target.closest("[data-dwc-copy]")){if(navigator.clipboard)navigator.clipboard.writeText(b.dataset.dwcCopy);b.textContent=t().copied;return}
});
document.addEventListener("click",function(e){
 if(e.target.closest("#cartBtn,#openCart,#floatingHomeCart,#dawlyDockCart,[data-qb-checkout]")){
   e.preventDefault();e.stopPropagation();e.stopImmediatePropagation();open();}
},true);
window.DAWLY_OPEN_CART_NEW=open;
syncCounters();
window.addEventListener("storage",function(e){if(!e.key||e.key===key()||e.key==="dawly_cart_last_updated_v1")syncCounters()});
window.addEventListener("pageshow",syncCounters);
window.addEventListener("focus",syncCounters);
document.addEventListener("visibilitychange",function(){if(!document.hidden)syncCounters()});
if(window.MutationObserver){
 var observed=[];
 ["cartCount","floatingHomeCartCount","dawlyDockCartCount"].forEach(function(id){
   var el=document.getElementById(id);if(!el)return;observed.push(el);
   new MutationObserver(function(){syncCounters()}).observe(el,{childList:true,characterData:true,subtree:true,attributes:true,attributeFilter:["hidden","data-empty"]});
 });
}
})();
