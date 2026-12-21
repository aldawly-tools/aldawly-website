(function(){
"use strict";

if(document.getElementById("dawlyBotLauncher")) return;
var fullPage=document.body.dataset.assistantPage==="true";
var products=Array.isArray(window.DAWLY_PRODUCTS)?window.DAWLY_PRODUCTS:[];
var opened=false, history=[], chatTurns=[], aiSetupNoticeShown=false, aiBusy=false, catalogReady=Array.isArray(window.DAWLY_PRODUCTS)&&window.DAWLY_PRODUCTS.length>0, catalogWaiters=[];
function waitForCatalog(){if(Array.isArray(window.DAWLY_PRODUCTS)&&window.DAWLY_PRODUCTS.length){products=window.DAWLY_PRODUCTS;catalogReady=true;return Promise.resolve(true);}return new Promise(function(resolve){var done=false;var timer=setTimeout(function(){if(done)return;done=true;resolve(false);},12000);catalogWaiters.push(function(){if(done)return;done=true;clearTimeout(timer);resolve(Array.isArray(window.DAWLY_PRODUCTS)&&window.DAWLY_PRODUCTS.length>0);});});}
function norm(v){return String(v==null?"":v).toLocaleLowerCase("ar").normalize("NFD").replace(/[\u064B-\u065F\u0670\u0640]/g,"").replace(/[أإآٱ]/g,"ا").replace(/ى/g,"ي").replace(/ة/g,"ه").replace(/[٠-٩]/g,function(d){return String("٠١٢٣٤٥٦٧٨٩".indexOf(d));}).replace(/[۰-۹]/g,function(d){return String("۰۱۲۳۴۵۶۷۸۹".indexOf(d));}).replace(/[^\p{L}\p{N}.]+/gu," ").trim().replace(/\s+/g," ");}
function esc(v){return String(v==null?"":v).replace(/[&<>"']/g,function(c){return {"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c];});}
function ptext(p){return norm([p.name,p.brand,p.brandName,p.manufacturer,p.cat,p.category,p.desc,p.description,p.specs,p.sku,p.code,p.model,p.partNumber].join(" "));}
var stop=("في من على عن الى الي او و هل ايه اي ما ماذا عايز عاوز محتاج عند لل من فضلك لو سمحت ممكن يكون تكون فيه حاجه حاجة حاجات اداة اداه الاداة المنتج منتجات").split(" ");
var aliases={
"خشب":["نجاره","نجار","منشار","صنفرة","صنفره","بنط","بنطة","بنطه","دريل","شنيور","مسمار","ازميل","أزميل"],
"نجاره":["خشب","نجار","منشار","ازميل","أزميل","صنفرة","صنفره"],
"حديد":["معدن","صاج","حديد","صاروخ","قطعية","قطعيه","بنط معدن"],
"خرسانه":["خرسانة","حائط","طوب","هيلتي","شاكوش","تخريم"],
"مفك":["مفكات","صليبة","صليبه","عادة","عاده","توركس","torx"],
"بنط":["بنطة","بنطه","ريشة","ريشه","hss","خرسانة","خرسانه"],
"قص":["قطعية","قطعيه","منشار","صاروخ","شفرة","شفره"]
};
function termsFor(q){var raw=norm(q).split(" ").map(function(t){return t.replace(/^(وال|بال|كال|لل|ال|و|ب|ل)/,"");}).filter(function(t){return t.length>=2&&!stop.includes(t);});var expanded=raw.slice();raw.forEach(function(t){Object.keys(aliases).forEach(function(k){if(t===k||aliases[k].indexOf(t)>=0){expanded.push(k);expanded=expanded.concat(aliases[k]);}});});return Array.from(new Set(expanded));}
function productScore(p,raw,expanded){var name=norm(p.name),full=ptext(p),score=0,matched=0;raw.forEach(function(t){var hit=name.split(" ").some(function(w){return w===t;});var any=full.split(" ").some(function(w){return w===t;});if(hit){score+=8;matched++;}else if(any){score+=3;matched++;}});expanded.forEach(function(t){if(raw.indexOf(t)>=0)return;if(name.split(" ").indexOf(t)>=0)score+=2;else if(full.split(" ").indexOf(t)>=0)score+=1;});return {score:score,matched:matched};}
function find(q){var raw=norm(q).split(" ").filter(function(t){return t.length>=2&&!stop.includes(t);});if(!raw.length)return [];var expanded=termsFor(q);var rows=products.filter(function(p){return p&&p.hiddenFromStore!==true;}).map(function(p){var r=productScore(p,raw,expanded);return {p:p,score:r.score,matched:r.matched};}).filter(function(x){return x.matched>=1&&x.score>=6;}).sort(function(a,b){return b.score-a.score;});if(!rows.length)return [];var best=rows[0].score;return rows.filter(function(x){return x.score>=Math.max(6,best*.65);}).slice(0,4).map(function(x){return x.p;});}
function findForAI(q){var raw=norm(q).split(" ").filter(function(t){return t.length>=2&&!stop.includes(t);});if(!raw.length)return [];var expanded=termsFor(q);return products.filter(function(p){return p&&p.hiddenFromStore!==true;}).map(function(p){var r=productScore(p,raw,expanded);return {p:p,score:r.score,matched:r.matched};}).filter(function(x){return x.matched>=1&&x.score>=6;}).sort(function(a,b){return b.score-a.score;}).slice(0,12).map(function(x){return x.p;});}
function price(p){
 var raw=String(p&&p.price==null?"":p.price).trim();
 if(!raw||/استفسار|حسب الطلب/i.test(raw))return esc(raw||"السعر عند التواصل");
 raw=raw.replace(/[٠-٩]/g,function(d){return String("٠١٢٣٤٥٦٧٨٩".indexOf(d));})
   .replace(/[۰-۹]/g,function(d){return String("۰۱۲۳۴۵۶۷۸۹".indexOf(d));})
   .replace(/(?:جنيه(?:\s*مصري)?|ج\.?م\.?|ج\.?|EGP|LE)/gi,"")
   .replace(/[\s,،٬]/g,"");
 if(!/^\d+(?:\.\d+)?$/.test(raw))return esc(String(p.price));
 var base=Number(raw);if(!Number.isFinite(base)||base<=0)return "السعر عند التواصل";
 var now=Date.now(),start=p.bulkDiscountStartsAt?Date.parse(p.bulkDiscountStartsAt):NaN,end=p.bulkDiscountEndsAt?Date.parse(p.bulkDiscountEndsAt):NaN;
 var hasBulk=!!(p.bulkDiscountStartsAt&&p.bulkDiscountEndsAt);
 var bulkOff=hasBulk&&(!Number.isFinite(start)||now<start||!Number.isFinite(end)||now>=end);
 var timer=p.offerTimerEnabled===true,offerEnd=timer?Date.parse(p.offerEndsAt||""):NaN;
 var offerOff=timer&&(!Number.isFinite(offerEnd)||offerEnd<=now);
 var pct=(bulkOff||offerOff)?0:Math.max(0,Math.min(90,Number(p.discountPercent)||0));
 var current=pct&&window.DawlyPrice?window.DawlyPrice.after(base,pct):pct?Math.round(base*(1-pct/100)):base;
 var money=function(n){return esc((window.DawlyPrice?window.DawlyPrice.money(n,"en-US"):new Intl.NumberFormat("en-US",{maximumFractionDigits:0}).format(Math.round(n)))+" EGP");};
 return pct?'<span>'+money(current)+'</span> <del style="opacity:.65;text-decoration:line-through">'+money(base)+'</del> <em style="color:#d71920;font-style:normal">خصم '+pct+'%</em>':money(base);
}
function card(p){
 var name=esc(p.name||"منتج من الدولي");
 var rawUrl=p.image||p.imageUrl||p.imageURL||p.photo||p.photoUrl||p.photoURL||"";
 var url=/^https?:\/\//i.test(String(rawUrl))?String(rawUrl):"";
 var ids=Array.isArray(p.imageIds)?p.imageIds:[];
 var iid=p.imageId||p.imageID||ids.find(Boolean)||p._docId||p.id||"";
 var href="/product?id="+encodeURIComponent(p.id);
 var im=url?'<img src="'+esc(url)+'" alt="'+name+'" loading="eager">':iid?'<img data-bot-image="'+esc(iid)+'" alt="'+name+'" loading="eager">':'<span class="dawly-bot-image-missing">صورة المنتج غير مسجلة</span>';
 return '<a class="dawly-bot-product" href="'+href+'" target="_blank" rel="noopener noreferrer" aria-label="عرض تفاصيل '+name+'"><div class="dawly-bot-product-img">'+im+'</div><div class="dawly-bot-product-info"><strong>'+name+'</strong><small>'+esc(p.brand||p.cat||"من كتالوج الدولي")+'</small><b>'+price(p)+'</b><span class="dawly-bot-product-open">عرض المنتج ←</span></div></a>';
}
function loadImages(root){if(!root||typeof window.DAWLY_LOAD_PRODUCT_IMAGE!=="function")return;root.querySelectorAll("img[data-bot-image]").forEach(function(im){if(im.dataset.loading||im.dataset.loaded==="1")return;im.dataset.loading="1";window.DAWLY_LOAD_PRODUCT_IMAGE(im.dataset.botImage).then(function(u){if(u&&im.isConnected){im.src=u;im.dataset.loaded="1";}else if(im.isConnected){im.dataset.loading="";im.alt="صورة المنتج غير متاحة";}}).catch(function(){if(im.isConnected){im.dataset.loading="";im.alt="تعذر تحميل صورة المنتج";}});});}
function msg(t,who){var box=document.getElementById("dawlyBotMessages"),el=document.createElement("div");el.className="dawly-bot-msg "+who;var textNode=document.createElement("div");textNode.className="dawly-bot-msg-text";textNode.textContent=t;el.appendChild(textNode);if(who==="bot"&&document.body.dataset.whatsappHelper==="true"){var copy=document.createElement("button");copy.type="button";copy.className="dawly-wa-copy";copy.textContent="نسخ الرد";copy.addEventListener("click",function(){var value=textNode.textContent;navigator.clipboard&&navigator.clipboard.writeText? navigator.clipboard.writeText(value).then(function(){copy.textContent="تم النسخ";setTimeout(function(){copy.textContent="نسخ الرد";},1600);}).catch(function(){copy.textContent="حدد الرد وانسخه";}):(copy.textContent="حدد الرد وانسخه");});el.appendChild(copy);}box.appendChild(el);box.scrollTop=box.scrollHeight;}
function show(list){
 if(!Array.isArray(list)||!list.length)return;
 var messages=document.getElementById("dawlyBotMessages");
 if(!messages)return;
 var box=document.createElement("div");
 box.className="dawly-bot-results";
 box.setAttribute("aria-label","المنتجات المطابقة من كتالوج الدولي");
 box.innerHTML='<div class="dawly-bot-results-title">المنتجات المطابقة في الكتالوج</div>'+list.map(card).join("");
 messages.appendChild(box);
 loadImages(box);
 // The reply bubble is appended before the product cards. Scroll again after
 // inserting cards so the customer actually sees the matched products.
 requestAnimationFrame(function(){messages.scrollTop=messages.scrollHeight;});
}
function replyFallback(q){var s=norm(q);if(!products.length){msg("الكتالوج لسه بيحمّل. جرّب بعد لحظات.","bot");return;}
if(/^(السلام عليكم|سلام|اهلا|اهلين|مرحبا|صباح الخير|مساء الخير)$/.test(s)){msg("وعليكم السلام 👋 أهلاً بيك في الدولي. بتدور على أداة معينة ولا محتاج ترشيح لاستخدام محدد؟","bot");return;}
var wantsPrice=/سعر|بكام|كام|تكلفه|تكلفة/.test(s),wantsAlt=/بديل|بدائل|شبيه|بدلا/.test(s),wantsSize=/مقاس|مقاسات|قطر|طول|عرض|mm|ملم|بوصه|انش|t\d+/.test(s);
var list=find(q);
if(!list.length){msg("مش لاقي تطابق موثوق في كتالوجنا، ومش هعرض عليك منتج عشوائي. وضّحلي نوع الأداة أو استخدامها والخامة اللي هتشتغل عليها (خشب، معدن، أو خرسانة)، أو ابعت صورة/رقم الموديل.","bot");return;}
if(wantsAlt)msg("لقيت المنتجات الأقرب المسجلة عندنا. عشان أحدد البديل المتوافق، محتاج أعرف موديل أو مقاس المنتج الأصلي لو مش واضح في الاسم.","bot");
else if(wantsSize)msg("دي المنتجات المطابقة في الكتالوج. هقدر أأكد المقاس فقط لو مكتوب في مواصفات المنتج المسجلة؛ مش هخمنه.","bot");
else if(wantsPrice)msg("دي المنتجات المطابقة وده السعر المسجل لكل منتج:","bot");
else msg("لقيت تطابق في كتالوج الدولي مع طلبك:","bot");
show(list);
if(wantsSize&&!String(list[0].specs||"").trim())msg("المقاس مش مسجل بوضوح في بيانات المنتج. ابعت رقم الموديل أو صورة الملصق عشان نتحقق.","bot");
history.push({q:q,ids:list.map(function(p){return String(p.id);})});history=history.slice(-5);
}
function compactProduct(p){
 return {
  id:String(p.id==null?"":p.id).slice(0,80),
  name:String(p.name||"").slice(0,180),
  brand:String(p.brand||p.brandName||p.manufacturer||"").slice(0,80),
  category:String(p.category||p.cat||"").slice(0,100),
  description:String(p.description||p.desc||"").slice(0,300),
  specs:(typeof p.specs==="string"?p.specs:JSON.stringify(p.specs||"")).slice(0,650),
  price:p.price==null?"":String(p.price).slice(0,80),
  stock:p.stock==null?null:String(p.stock).slice(0,40)
 };
}
function readSpecs(p){
 var raw=p&&p.specs;
 if(Array.isArray(raw))return raw.map(function(x){return {name:String(x.name||"مواصفة"),value:String(x.value||"")};}).filter(function(x){return x.value.trim();});
 if(raw&&typeof raw==="object")return Object.keys(raw).map(function(k){return {name:k,value:String(raw[k]||"")};}).filter(function(x){return x.value.trim();});
 return String(raw||"").split(/\r?\n/).map(function(line){
  var i=line.search(/[:：]/);return i<0?null:{name:line.slice(0,i).trim(),value:line.slice(i+1).trim()};
 }).filter(function(x){return x&&x.name&&x.value;});
}
function specsText(p){
 var rows=readSpecs(p);return rows.length?rows.map(function(x){return "• "+x.name+": "+x.value;}).join("\n"):"لا توجد مواصفات فنية مسجلة لهذا المنتج حتى الآن.";
}
function answerFromCatalog(q){
 var s=norm(q),list=findForAI(q);
 if(!list.length)return false;
 var asksCompare=/قارن|الفرق|افضل|أفضل|انسب|أنسب|بديل|مقارنه|مقارنة/.test(s);
 var asksSpec=/مواصف|المقاس|مقاس|خامة|عدد القطع|القدره|قدرة|الجهد|فولت|سرعه|سرعة|وزن|طول|عرض|بلد المنشأ|صناعه|صناعة|موديل|رقم/.test(s);
 if(!asksSpec&&!asksCompare)return false;
 var chosen=list.slice(0,asksCompare?3:2);
 if(asksCompare){
  msg("دي مقارنة مبنية على البيانات المسجلة في كتالوج الدولي. أي معلومة غير موجودة مش هخمنها:", "bot");
  chosen.forEach(function(p){msg((p.name||"منتج")+(p.brand?" — "+p.brand:"")+"\n"+specsText(p),"bot");});
  show(chosen);return true;
 }
 var p=chosen[0],rows=readSpecs(p);
 var requested=rows;
 var terms=[];
 if(/مقاس|قطر|طول|عرض/.test(s))terms.push(/مقاس|قطر|طول|عرض/);
 if(/خامة/.test(s))terms.push(/خامة|ماده/);
 if(/عدد القطع|قطع/.test(s))terms.push(/عدد القطع|قطع/);
 if(/بلد المنشأ|صناعه|صناعة/.test(s))terms.push(/بلد المنشأ|صناعه|صناعة/);
 if(/قدره|قدرة|واط|watt|الجهد|فولت|سرعه|سرعة|وزن/.test(s))terms.push(/قدره|قدرة|واط|الجهد|فولت|سرعه|سرعة|وزن/);
 if(terms.length)requested=rows.filter(function(row){return terms.some(function(re){return re.test(norm(row.name));});});
 msg("بالنسبة لمنتج "+(p.name||"المحدد")+"، دي المعلومات المسجلة عندنا:"+"\n"+(requested.length?requested.map(function(x){return "• "+x.name+": "+x.value;}).join("\n"):"المواصفة المطلوبة مش مسجلة بوضوح لهذا المنتج. دي باقي المواصفات المتاحة:\n"+specsText(p)),"bot");
 show([p]);return true;
}
function reply(q){
 /* Local-only assistant: no external AI requests, API keys, or customer-chat uploads. */
 var s=norm(q);
 if(/شحن|توصيل|محافظات/.test(s)){
  msg("الشحن متاح لجميع محافظات مصر 🚚 تواصل معنا على واتساب 01024787222.","bot");
  return;
 }
 if(/واتساب|تواصل|رقم|اتصل/.test(s)){
  msg("تقدر تتواصل مع فريق الدولي مباشرة على واتساب 01024787222 لتأكيد السعر والتوفر والطلب.","bot");
  return;
 }
 if(/دفع|تحويل|فيزا|كاش|الدفع/.test(s)){
  msg("الدفع متاح فودافون كاش وإنستا باي يا فندم، ومتاح دفع المبلغ كامل أيضًا، والدفع عند الاستلام متاح مع إرسال مبلغ جدية حجز، والباقي على بوليصة الشحن. للتأكيد والطلب كلمنا واتساب 01024787222.","bot");
  return;
 }
 if(answerFromCatalog(q))return;
 if(/سعر|بكام|كام/.test(s)){
  var results=find(q);
  if(!results.length){replyFallback(q);return;}
  msg("دي المنتجات اللي لقيتها في الكتالوج، والسعر الظاهر هو السعر المسجل حاليًا. لو السعر غير ظاهر، تواصل معنا للتأكيد:","bot");
  show(results);
  return;
 }
 // Stable local assistant: answer only from the store catalog, without external AI calls.
 replyFallback(q);
}
var assistantCatalogRefresh=null;
async function refreshAssistantCatalog(){
 if(!assistantCatalogRefresh)assistantCatalogRefresh=(async function(){
  try{
   var response=await fetch("/products.json",{cache:"no-store",headers:{"accept":"application/json"}});
   if(!response.ok)throw new Error("Catalog refresh failed: "+response.status);
   var payload=await response.json(),list=Array.isArray(payload)?payload:(payload&&Array.isArray(payload.products)?payload.products:null);
   if(!list||!list.length)throw new Error("Catalog is empty");
   products=list;window.DAWLY_PRODUCTS=list;
   window.dispatchEvent(new CustomEvent("dawly-products-updated",{detail:list}));
   return true;
  }catch(error){console.warn("تعذر تحديث أسعار مساعد الدولي من الكتالوج المنشور:",error);return products.length>0;}
 })();
 return assistantCatalogRefresh;
}
async function send(q){
 q=String(q||"").trim();if(!q||aiBusy)return;
 var input=document.getElementById("dawlyBotInput"),submit=document.querySelector("#dawlyBotForm button");
 msg(q,"user");chatTurns.push({role:"user",content:q});chatTurns=chatTurns.slice(-8);
 if(input)input.value="";
 aiBusy=true;if(input)input.disabled=true;if(submit)submit.disabled=true;
 var ready=products.length?await refreshAssistantCatalog():await waitForCatalog();
 if(!ready){aiBusy=false;if(input)input.disabled=false;if(submit)submit.disabled=false;msg("مش قادر أوصل لكتالوج المنتجات حاليًا. راجع اتصال الموقع بقاعدة البيانات أو جرّب تحديث الصفحة، وتقدر تتواصل معنا على واتساب 01024787222.","bot");return;}
 aiBusy=false;if(input)input.disabled=false;if(submit)submit.disabled=false;
 reply(q);
}
/* الزر العايم بيتبني زي ما هو (فيه كل منطق الفتح)، بس بيقعد مخفي: المساعد بقى سطر
   في قائمة ☰، فمفيش دايرة سماعة قاعدة على أسعار المنتجات. */
var launcher=document.createElement("button");launcher.id="dawlyBotLauncher";launcher.type="button";launcher.setAttribute("aria-label","افتح مساعد الدولي");launcher.innerHTML='<span class="dawly-bot-face" aria-hidden="true"><svg viewBox="0 0 24 24" focusable="false"><path d="M3 13v-2a9 9 0 0 1 18 0v2"/><rect x="2.5" y="11" width="4.5" height="8" rx="2"/><rect x="17" y="11" width="4.5" height="8" rx="2"/><path d="M19 19a5 5 0 0 1-5 3h-2"/></svg></span><span class="dawly-bot-prompt">تحدث مع مساعد الدولي</span>';
var panel=document.createElement("section");panel.id="dawlyBotPanel";panel.hidden=true;panel.setAttribute("aria-label","مساعد الدولي");panel.innerHTML='<header class="dawly-bot-head"><div class="dawly-bot-avatar">🤖</div><div><strong>مساعد الدولي</strong><small>مساعد فني للعدد والمنتجات</small></div><button type="button" id="dawlyBotClose" aria-label="إغلاق">×</button></header><div class="dawly-bot-messages" id="dawlyBotMessages" aria-live="polite"><div class="dawly-bot-chips" id="dawlyBotChips" hidden><button type="button">طقم مفكات WÜRTH</button><button type="button">بنط HSS للمعادن</button><button type="button">أدوات النجارة</button></div></div><form class="dawly-bot-form" id="dawlyBotForm"><input id="dawlyBotInput" autocomplete="off" placeholder="اسم الأداة أو الاستخدام أو المقاس..." aria-label="اكتب سؤالك"><button type="button" class="dawly-bot-tool-btn" id="dawlyBotMic" aria-label="البحث بالصوت" title="تحدث">🎤</button><button type="button" class="dawly-bot-tool-btn" id="dawlyBotCamera" aria-label="البحث بالتصوير" title="صوّر المنتج أو الباركود">📷</button><input id="dawlyBotImageInput" type="file" accept="image/*" capture="environment" hidden><button type="submit">إرسال</button></form><a class="dawly-bot-wa" href="https://wa.me/201024787222" target="_blank" rel="noopener">محتاج تأكيد فني؟ كلمنا واتساب</a>';
if(!fullPage) document.body.appendChild(launcher);
/* مخفي عن الشاشة ولسه شغال: المساعد بقى سطر في قائمة ☰ بدل الدايرة العايمة. */
if(!fullPage){
  launcher.style.setProperty("display","none","important");
  launcher.setAttribute("aria-hidden","true");
  (function mountAssistantMenuRow(){
    var box=document.querySelector(".mobile-menu-services");
    if(!box||box.querySelector("[data-menu-assistant]"))return;
    var row=document.createElement("button");
    row.type="button";row.setAttribute("data-menu-assistant","1");
    row.style.cssText="display:flex;align-items:center;gap:10px;padding:10px 12px;border:0;border-radius:11px;background:#141b24;color:#eef1f4;font-family:inherit;font-weight:800;font-size:13px;cursor:pointer;text-align:start;width:100%";
    row.innerHTML='<i style="width:26px;height:26px;border-radius:8px;background:#1b2430;display:flex;align-items:center;justify-content:center;flex:none"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2.2" aria-hidden="true"><path d="M4 13v-2a8 8 0 0 1 16 0v2"/><rect x="2" y="13" width="4" height="6" rx="1.6"/><rect x="18" y="13" width="4" height="6" rx="1.6"/></svg></i><span>مساعد الدولي — اسأل عن أي عدد</span>';
    row.addEventListener("click",function(){ window.location.href="/assistant"; });
    box.appendChild(row);
  })();
  document.addEventListener("click",function(e){
    if(e.target&&e.target.closest&&e.target.closest("#openMobileMenu")) setTimeout(function(){
      var box=document.querySelector(".mobile-menu-services");
      if(box&&!box.querySelector("[data-menu-assistant]")){
        var b=document.createElement("button");b.type="button";b.setAttribute("data-menu-assistant","1");
        b.style.cssText="display:flex;align-items:center;gap:10px;padding:10px 12px;border:0;border-radius:11px;background:#141b24;color:#eef1f4;font-family:inherit;font-weight:800;font-size:13px;cursor:pointer;text-align:start;width:100%";
        b.innerHTML='<i style="width:26px;height:26px;border-radius:8px;background:#1b2430;display:flex;align-items:center;justify-content:center;flex:none"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2.2" aria-hidden="true"><path d="M4 13v-2a8 8 0 0 1 16 0v2"/><rect x="2" y="13" width="4" height="6" rx="1.6"/><rect x="18" y="13" width="4" height="6" rx="1.6"/></svg></i><span>مساعد الدولي — اسأل عن أي عدد</span>';
        b.addEventListener("click",function(){ window.location.href="/assistant"; });
        box.appendChild(b);
      }
    },60);
  },true);
}
var chatHost=fullPage?(document.getElementById("assistantPageChat")||document.body):document.body;
panel.hidden=!fullPage;
if(fullPage) panel.classList.add("dawly-bot-fullpage");
chatHost.appendChild(panel);
function typeWelcomeMessage(){
  var messageBox=document.getElementById("dawlyBotMessages");
  var chips=document.getElementById("dawlyBotChips");
  if(!messageBox||messageBox.querySelector(".dawly-bot-msg"))return;
  var welcome="أهلاً بيك 👋\nأنا مساعدك الفني في الدولي. أقدر أساعدك تلاقي الأداة المناسبة من الكتالوج.\nقولي هتستخدمها في إيه وعلى أي خامة؟";
  var bubble=document.createElement("div");
  bubble.className="dawly-bot-msg bot";
  bubble.textContent=welcome;
  bubble.setAttribute("aria-label",welcome);
  messageBox.insertBefore(bubble,chips||null);
  if(chips)chips.hidden=false;
  messageBox.scrollTop=0;
}
typeWelcomeMessage();
/* Avoid overlapping the assistant with the expanded contact/WhatsApp menu. */
var contactPanel=document.getElementById("floatingContactPanel");
if(contactPanel){
  var syncContactMenu=function(){
    var contactOpen=!contactPanel.hidden;
    launcher.classList.toggle("dawly-contact-menu-open",contactOpen);
    if(contactOpen&&opened){opened=false;panel.hidden=true;}
  };
  new MutationObserver(syncContactMenu).observe(contactPanel,{attributes:true,attributeFilter:["hidden"]});
  syncContactMenu();
}
if(!fullPage){
  launcher.addEventListener("click",function(){window.location.href="/assistant";});
  launcher.classList.add("dawly-prompt-visible");

}
document.getElementById("dawlyBotClose").addEventListener("click",function(){if(fullPage){window.location.href="/";return;}opened=false;panel.hidden=true;});
document.getElementById("dawlyBotForm").addEventListener("submit",function(e){e.preventDefault();send(document.getElementById("dawlyBotInput").value);});
/* Voice input using the browser's Arabic speech recognition. */
var mic=document.getElementById("dawlyBotMic"),imageButton=document.getElementById("dawlyBotCamera"),imageInput=document.getElementById("dawlyBotImageInput");
var SpeechRecognition=window.SpeechRecognition||window.webkitSpeechRecognition,recognition=null;
if(mic){
 if(!SpeechRecognition){mic.title="التحدث غير مدعوم في هذا المتصفح";mic.addEventListener("click",function(){msg("البحث بالصوت غير مدعوم في هذا المتصفح. جرّب Chrome أو استخدم الكتابة.","bot");});}
 else{
  recognition=new SpeechRecognition();recognition.lang="ar-EG";recognition.interimResults=false;recognition.maxAlternatives=1;
  recognition.onstart=function(){mic.classList.add("is-listening");mic.textContent="🔴";msg("سامعك... اتكلم دلوقتي.","bot");};
  recognition.onresult=function(e){var spoken=e.results&&e.results[0]&&e.results[0][0]?e.results[0][0].transcript:"";if(spoken){document.getElementById("dawlyBotInput").value=spoken;send(spoken);}};
  recognition.onerror=function(e){
  var errors={
   "not-allowed":"إذن الميكروفون مرفوض. افتح إعدادات الموقع من علامة القفل بجوار العنوان، واسمح باستخدام الميكروفون ثم حدّث الصفحة.",
   "service-not-allowed":"خدمة تحويل الصوت إلى نص محظورة في المتصفح. جرّب Google Chrome مع اتصال إنترنت.",
   "no-speech":"لم ألتقط كلامًا. اضغط 🎤 وانتظر ظهور علامة التسجيل الحمراء، ثم تحدث بوضوح.",
   "audio-capture":"لم أجد ميكروفونًا يعمل. تأكد أن الميكروفون متصل وغير مستخدم بواسطة تطبيق آخر.",
   "network":"تعذر الاتصال بخدمة التعرف على الصوت. تأكد من الإنترنت، وأوقف VPN أو مانع الإعلانات مؤقتًا ثم أعد المحاولة.",
   "aborted":"تم إيقاف التسجيل. اضغط 🎤 وجرّب مرة أخرى."
  };
  msg(errors[e.error]||("تعذر تشغيل الميكروفون ("+(e.error||"خطأ غير معروف")+"). جرّب Chrome واسمح بإذن الميكروفون."),"bot");
 };
  recognition.onend=function(){mic.classList.remove("is-listening");mic.textContent="🎤";};
  mic.addEventListener("click",function(){try{recognition.start();}catch(_){try{recognition.stop();}catch(__){}}});
 }
}
if(imageButton&&imageInput){
 imageButton.addEventListener("click",function(){imageInput.click();});
 imageInput.addEventListener("change",async function(){
  var file=imageInput.files&&imageInput.files[0];if(!file)return;
  if(!/^image\\//i.test(file.type)){msg("اختار صورة بصيغة JPG أو PNG.","bot");return;}
  var preview=URL.createObjectURL(file);
  var bubble=document.createElement("div");bubble.className="dawly-bot-msg user dawly-bot-photo";
  var label=document.createElement("div");label.textContent="الصورة الملتقطة — جاري فحص الباركود والنص الظاهر...";
  var img=document.createElement("img");img.src=preview;img.alt="الصورة الملتقطة للبحث";bubble.appendChild(img);bubble.appendChild(label);
  document.getElementById("dawlyBotMessages").appendChild(bubble);
  document.getElementById("dawlyBotMessages").scrollTop=document.getElementById("dawlyBotMessages").scrollHeight;
  var detected=[];
  try{
   if("BarcodeDetector" in window){
    var detector=new BarcodeDetector();var codes=await detector.detect(img);
    codes.forEach(function(x){if(x.rawValue)detected.push(x.rawValue);});
   }
  }catch(_){}
  try{
   if(!detected.length&&"TextDetector" in window){
    var ocr=new TextDetector();var lines=await ocr.detect(img);
    lines.forEach(function(x){if(x.rawValue)detected.push(x.rawValue);});
   }
  }catch(_){}
  URL.revokeObjectURL(preview);
  if(detected.length){
   var query=detected.join(" ");
   label.textContent="تمت قراءة: "+query;
   send("ابحث في كتالوج الدولي عن المنتج الذي يحمل الكود أو النص التالي: "+query);
  }else{
   label.textContent="تم استلام الصورة.";
   msg("استلمت الصورة، لكن قراءة النص أو الباركود منها غير مدعومة على هذا الجهاز. اكتب اسم الأداة أو رقم الموديل الظاهر في الصورة وسأبحث لك في كتالوج الدولي. الأفضل تصوير ملصق المنتج أو الباركود بوضوح.","bot");
  }
  imageInput.value="";
 });
}

panel.addEventListener("click",function(e){var b=e.target.closest(".dawly-bot-chips button");if(b)send(b.textContent);});
window.addEventListener("dawly-products-updated",function(e){if(Array.isArray(e.detail)){products=e.detail;if(products.length){catalogReady=true;catalogWaiters.splice(0).forEach(function(fn){fn();});}}});
window.addEventListener("dawly-catalog-ready",function(){products=Array.isArray(window.DAWLY_PRODUCTS)?window.DAWLY_PRODUCTS:products;catalogReady=true;catalogWaiters.splice(0).forEach(function(fn){fn();});loadImages(panel);});
})();