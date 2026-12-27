/* Aldawly cart — competitor layout (readdy.cc style), Mahmoud's payment numbers. */
(function(){
"use strict";
var PAY={
 instapay:{label:"InstaPay",ar:"إنستا باي",num:"01024787222",link:"https://ipn.eg/S/ycnae3087/instapay/3ZGhaU",acct:"ycnae3087@instapay"},
 vodafone:{label:"Vodafone Cash",ar:"فودافون كاش",num:"01024097414",link:"http://vf.eg/vfcash?id=mt&qrId=Jv7yf5",acct:"01024097414"}
};
var method="instapay", proofFile=null, step=1;
function key(){var d=localStorage.getItem("dawly_cart_device_v1");return d?"dawly_cart_v3_"+d:"dawly_cart_v3_default";}
function cart(){try{return JSON.parse(localStorage.getItem(key())||"[]")}catch(e){return[]}}
function save(c){try{localStorage.setItem(key(),JSON.stringify(c));localStorage.setItem("dawly_cart_last_updated_v1",String(Date.now()))}catch(e){}}
function prods(){return window.DAWLY_PRODUCTS||[]}
function prod(id){return prods().find(function(p){return String(p.id)===String(id)})}
function price(line){var p=prod(line.id);if(Number(line.unitPrice)>0)return Number(line.unitPrice);if(p&&Number(p.price)>0)return Number(p.price);return null}
function esc(s){return String(s==null?"":s).replace(/[&<>"']/g,function(c){return{"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]})}
function egp(n){return (Math.round(n*100)/100).toLocaleString("en-US",{minimumFractionDigits:n%1?2:0,maximumFractionDigits:2})+" EGP"}
function totals(){var c=cart(),t=0,priced=true;c.forEach(function(l){var p=price(l);if(p===null)priced=false;else t+=p*l.qty});return{total:t,priced:priced,count:c.reduce(function(s,l){return s+l.qty},0)}}
var css="#dwCartNew{position:fixed;inset:0;z-index:13000;background:#0a0a0a;color:#f5f5f5;font-family:Cairo,Tahoma,Arial,sans-serif;overflow:auto;display:none}"
+"#dwCartNew.on{display:block}.dwc-wrap{max-width:560px;margin:0 auto;padding:18px 16px 40px}"
+".dwc-head{display:flex;align-items:center;justify-content:space-between;border-bottom:1px solid #262626;padding-bottom:14px}"
+".dwc-head h2{margin:0;font-size:26px;font-weight:900}.dwc-badge{background:#3a2f0b;color:#f5c542;border-radius:999px;padding:3px 12px;font-size:13px;font-weight:800;vertical-align:middle}"
+".dwc-x{background:#171717;color:#fff;border:1px solid #333;border-radius:12px;width:44px;height:44px;font-size:18px;cursor:pointer}"
+".dwc-sub{display:flex;justify-content:space-between;color:#9a9a9a;font-size:14px;padding:14px 2px}.dwc-clear{background:none;border:0;color:#ccc;font:inherit;cursor:pointer}"
+".dwc-item{display:flex;gap:14px;background:#111;border:1px solid #262626;border-radius:18px;padding:14px;margin-bottom:14px}"
+".dwc-item img{width:96px;height:96px;object-fit:cover;border-radius:12px;background:#1c1c1c}.dwc-item h3{margin:0 0 6px;font-size:18px}"
+".dwc-meta{color:#9a9a9a;font-size:14px;line-height:1.7}.dwc-qty{display:inline-flex;align-items:center;gap:16px;background:#171717;border:1px solid #333;border-radius:12px;padding:8px 14px;margin-top:10px}"
+".dwc-qty button{background:none;border:0;color:#f5c542;font-size:20px;cursor:pointer}.dwc-line{margin-inline-start:auto;align-self:flex-end;color:#f5c542;font-weight:900;font-size:18px;white-space:nowrap}"
+".dwc-del{background:none;border:0;color:#999;font-size:18px;cursor:pointer;align-self:flex-start}"
+".dwc-note{color:#9a9a9a;padding:16px 2px;border-top:1px solid #262626;margin-top:8px}"
+".dwc-row{display:flex;justify-content:space-between;align-items:center;padding:10px 2px;font-size:17px}.dwc-row b{color:#f5c542;font-size:30px}"
+".dwc-cta{width:100%;min-height:64px;border:0;border-radius:16px;background:#14b8a6;color:#fff;font:900 19px Cairo,Tahoma,Arial,sans-serif;cursor:pointer;margin-top:16px}"
+".dwc-cta:disabled{opacity:.45}.dwc-small{color:#9a9a9a;text-align:center;line-height:1.8;margin-top:14px}"
+".dwc-field{margin:16px 0}.dwc-field label{display:block;font-weight:800;margin-bottom:8px}.dwc-field input,.dwc-field textarea{width:100%;box-sizing:border-box;min-height:60px;padding:16px;font-size:17px;border-radius:14px;border:1px solid #333;background:#141414;color:#fff;font-family:inherit}"
+".dwc-gold{border:1px solid #8a6d1f;background:linear-gradient(160deg,#221a05,#111);border-radius:20px;padding:20px;margin:18px 0}"
+".dwc-gold h3{color:#f5c542;font-size:30px;margin:0;line-height:1.3}.dwc-chip{background:#0f766e;color:#fff;border-radius:999px;padding:5px 14px;font-weight:800;float:left}"
+".dwc-paybox{background:#141414;border:1px solid #333;border-radius:16px;padding:16px;margin:14px 0}.dwc-paybox .num{font-size:30px;font-weight:900;direction:ltr;text-align:right}"
+".dwc-copy{background:#262626;color:#f5c542;border:1px solid #444;border-radius:10px;padding:8px 16px;font:inherit;font-weight:800;cursor:pointer;float:left}"
+".dwc-methods{display:flex;gap:10px;margin:16px 0}.dwc-methods button{flex:1;min-height:54px;border-radius:14px;border:1px solid #444;background:#171717;color:#fff;font:900 16px Cairo,Tahoma,Arial,sans-serif;cursor:pointer}.dwc-methods button.on{background:#14b8a6;border-color:#14b8a6}"
+".dwc-upload{display:block;border:2px dashed #444;border-radius:16px;padding:34px 16px;text-align:center;cursor:pointer;color:#ddd;line-height:1.9}.dwc-upload img{max-width:100%;max-height:220px;border-radius:12px}"
+".dwc-back{background:none;border:0;color:#f5c542;font:inherit;font-weight:800;cursor:pointer;margin-top:14px}";
var st=document.createElement("style");st.textContent=css;document.head.appendChild(st);
var root=document.createElement("div");root.id="dwCartNew";root.setAttribute("role","dialog");root.setAttribute("aria-label","سلة المشتريات");
document.body.appendChild(root);
function img(p){return p&&(p.image||p.img||"")||""}
function render(){
 var c=cart(),t=totals(),dep=Math.ceil(t.total/2),rem=t.total-dep;
 if(step===1){
  root.innerHTML='<div class="dwc-wrap"><div class="dwc-head"><h2>🛒 Your Cart <span class="dwc-badge">'+t.count+' items</span></h2><button class="dwc-x" data-dwc-close>✕</button></div>'
  +'<div class="dwc-sub"><span>Quantity = how many you want to buy</span><button class="dwc-clear" data-dwc-clear>🗑 Clear all</button></div>'
  +(c.length?c.map(function(l){var p=prod(l.id)||{},pr=price(l);return '<div class="dwc-item">'+(img(p)?'<img src="'+esc(img(p))+'" alt="">':'<img alt="">')
    +'<div><h3>'+esc(p.name||"منتج")+'</h3><div class="dwc-meta">'+(p.code||p.sku?'Code: '+esc(p.code||p.sku)+' &nbsp; ':'')+'Unit: '+(pr===null?"عند الاستفسار":egp(pr))+'</div>'
    +'<div class="dwc-qty"><button data-dwc-qty="'+esc(l.id)+'" data-d="1">+</button><span>'+l.qty+'</span><button data-dwc-qty="'+esc(l.id)+'" data-d="-1">−</button></div></div>'
    +'<div class="dwc-line">'+(pr===null?"":egp(pr*l.qty))+'</div><button class="dwc-del" data-dwc-del="'+esc(l.id)+'">✕</button></div>'}).join("")
    :'<p class="dwc-small">السلة فارغة حاليًا</p>')
  +'<div class="dwc-note">Unit price shown per item</div><div class="dwc-row"><span>Subtotal</span><b>'+(t.priced?egp(t.total):"بعد تأكيد الأسعار")+'</b></div>'
  +'<button class="dwc-cta" data-dwc-next '+(c.length?"":"disabled")+'>▣ Checkout - 50% Deposit</button>'
  +'<p class="dwc-small">A 50% deposit is required via InstaPay '+PAY.instapay.num+' or Vodafone Cash '+PAY.vodafone.num+' to confirm your order.</p></div>';
 }else if(step===2){
  root.innerHTML='<div class="dwc-wrap"><div class="dwc-head"><h2>بياناتك</h2><button class="dwc-x" data-dwc-close>✕</button></div>'
  +'<div class="dwc-field"><label>الاسم بالكامل *</label><input id="dwcName" autocomplete="name" placeholder="اكتب اسمك"></div>'
  +'<div class="dwc-field"><label>رقم الهاتف *</label><input id="dwcPhone" type="tel" inputmode="tel" autocomplete="tel" placeholder="01012345678"></div>'
  +'<div class="dwc-field"><label>العنوان *</label><textarea id="dwcAddr" rows="3" placeholder="المحافظة - المدينة - الشارع"></textarea></div>'
  +'<button class="dwc-cta" data-dwc-pay>التالي: الدفع ←</button><button class="dwc-back" data-dwc-back="1">→ الرجوع للسلة</button></div>';
 }else{
  var m=PAY[method];
  root.innerHTML='<div class="dwc-wrap"><div class="dwc-head"><h2><span style="color:#f5c542">Confirm</span> via '+m.label+'</h2><button class="dwc-x" data-dwc-close>✕</button></div>'
  +'<p class="dwc-small" style="text-align:right">Payment via '+m.label+' - 50% deposit required to confirm your order.</p>'
  +'<div class="dwc-methods"><button data-dwc-method="instapay" class="'+(method==="instapay"?"on":"")+'">إنستا باي</button><button data-dwc-method="vodafone" class="'+(method==="vodafone"?"on":"")+'">فودافون كاش</button></div>'
  +'<div class="dwc-gold"><span class="dwc-chip">▣ '+m.label+'</span><h3>50% DEPOSIT<br>REQUIRED</h3><p style="text-align:left;font-size:19px">يجب دفع 50% مقدمًا لتأكيد الطلب</p>'
  +'<div class="dwc-paybox"><button class="dwc-copy" data-dwc-copy="'+m.num+'">⧉ Copy</button><div class="dwc-meta">SEND TO '+m.label.toUpperCase()+' NUMBER</div><div class="num">'+m.num+'</div>'
  +'<a href="'+m.link+'" target="_blank" rel="noopener" style="color:#14b8a6;font-weight:900">ادفع '+m.ar+' من هنا ←</a></div>'
  +(method==="instapay"?'<div class="dwc-paybox"><button class="dwc-copy" data-dwc-copy="'+m.acct+'">⧉ Copy</button><div class="dwc-meta">INSTAPAY ACCOUNT / USERNAME</div><div class="num" style="font-size:22px">'+m.acct+'</div></div>':"")
  +'<div class="dwc-row"><span>Order Total</span><span>'+egp(t.total)+'</span></div>'
  +'<div class="dwc-row"><span style="color:#f5c542;font-weight:900">Required Deposit (50%)</span><b style="font-size:24px">'+egp(dep)+'</b></div>'
  +'<div class="dwc-row"><span>Remaining Balance</span><span>'+egp(rem)+'</span></div></div>'
  +'<div class="dwc-paybox"><h3 style="margin:0 0 10px">Your Order ('+t.count+' items)</h3>'
  +c.map(function(l){var p=prod(l.id)||{},pr=price(l);return '<div class="dwc-row" style="font-size:15px"><span>'+esc(p.name||"منتج")+' × '+l.qty+'</span><span>'+(pr===null?"":egp(pr*l.qty))+'</span></div>'}).join("")
  +'<div class="dwc-row"><span>Total</span><b style="font-size:20px;color:#fff">'+egp(t.total)+'</b></div></div>'
  +'<p style="font-weight:800">Upload Payment Screenshot * ارفع صورة تحويل الـ'+m.ar+'</p>'
  +'<label class="dwc-upload"><input type="file" id="dwcProof" accept="image/*" hidden><span id="dwcProofTxt">☁<br>Click to upload your transfer screenshot<br><small>JPG, JPEG, PNG or WEBP - max 10MB</small></span></label>'
  +'<button class="dwc-cta" id="dwcConfirm" disabled>🛡 Confirm Order</button>'
  +'<button class="dwc-back" data-dwc-back="2">→ الرجوع للبيانات</button></div>';
  var inp=document.getElementById("dwcProof");
  inp.addEventListener("change",function(){proofFile=inp.files[0]||null;
    document.getElementById("dwcConfirm").disabled=!proofFile;
    if(proofFile){var u=URL.createObjectURL(proofFile);document.getElementById("dwcProofTxt").innerHTML='<img src="'+u+'" alt="صورة التحويل"><br>✓ صورة التحويل جاهزة';}});
  document.getElementById("dwcConfirm").addEventListener("click",confirmOrder);
 }
}
function open(){step=1;proofFile=null;render();root.classList.add("on");document.body.style.overflow="hidden";
 var old=document.getElementById("cartDrawer");if(old){old.classList.remove("open","on")}
 var ov=document.getElementById("cartOverlay");if(ov)ov.classList.remove("open","on");}
function close(){root.classList.remove("on");document.body.style.overflow=""}
var cust={};
function confirmOrder(){
 var c=cart(),t=totals(),dep=Math.ceil(t.total/2);
 var lines=c.map(function(l,i){var p=prod(l.id)||{};return (i+1)+") "+(p.name||"منتج")+" ×"+l.qty});
 var msg="🧾 صورة تحويل المقدم\n🛒 طلب جديد من الدولي\n"+lines.join("\n")
  +"\nالإجمالي: "+egp(t.total)+"\nالمقدم 50%: "+egp(dep)+" ("+PAY[method].ar+")"
  +"\nالاسم: "+cust.name+"\nالهاتف: "+cust.phone+"\nالعنوان: "+cust.addr;
 function done(){save([]);close();alert("تم إرسال طلبك يا "+cust.name+" ✅ هنأكد معاك على واتساب.")}
 if(proofFile&&navigator.share&&navigator.canShare&&navigator.canShare({files:[proofFile]})){
   navigator.share({files:[proofFile],text:msg}).then(done).catch(function(e){if(!e||e.name!=="AbortError")fallback()});
 }else fallback();
 function fallback(){window.open("https://wa.me/201024787222?text="+encodeURIComponent(msg+"\n(هرافق صورة التحويل هنا)"),"_blank");done();}
}
root.addEventListener("click",function(e){
 var b;
 if(e.target.closest("[data-dwc-close]"))return close();
 if(e.target.closest("[data-dwc-clear]")){save([]);return render()}
 if(b=e.target.closest("[data-dwc-del]")){save(cart().filter(function(l){return String(l.id)!==b.dataset.dwcDel}));return render()}
 if(b=e.target.closest("[data-dwc-qty]")){var c=cart();c.forEach(function(l){if(String(l.id)===b.dataset.dwcQty)l.qty=Math.max(1,l.qty+Number(b.dataset.d))});save(c);return render()}
 if(e.target.closest("[data-dwc-next]")){step=2;return render()}
 if(b=e.target.closest("[data-dwc-back]")){step=Number(b.dataset.dwcBack);return render()}
 if(e.target.closest("[data-dwc-pay]")){
   cust={name:(document.getElementById("dwcName").value||"").trim(),phone:(document.getElementById("dwcPhone").value||"").trim(),addr:(document.getElementById("dwcAddr").value||"").trim()};
   if(!cust.name||cust.phone.length<10||!cust.addr){alert("كمّل الاسم ورقم الهاتف والعنوان");return}
   step=3;return render()}
 if(b=e.target.closest("[data-dwc-method]")){method=b.dataset.dwcMethod;proofFile=null;return render()}
 if(b=e.target.closest("[data-dwc-copy]")){if(navigator.clipboard)navigator.clipboard.writeText(b.dataset.dwcCopy);b.textContent="✓ Copied";return}
});
document.addEventListener("click",function(e){
 if(e.target.closest("#cartBtn,#openCart,#floatingHomeCart,#dawlyDockCart,[data-qb-checkout]")){
   e.preventDefault();e.stopPropagation();e.stopImmediatePropagation();open();}
},true);
window.DAWLY_OPEN_CART_NEW=open;
})();
