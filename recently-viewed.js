(function(){
"use strict";
const KEY="dawly_recently_viewed_v1",MAX=8;
function read(){try{const v=JSON.parse(localStorage.getItem(KEY)||"[]");return Array.isArray(v)?v:[]}catch(e){return[]}}
function save(v){try{localStorage.setItem(KEY,JSON.stringify(v.slice(0,MAX)))}catch(e){}}
function esc(v){return String(v==null?"":v).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]))}

/* The strip used to print the price it stored when the product was opened, so a product
   whose price changed afterwards kept showing the old text. Resolve every entry against the
   live catalogue first, the same source the cards and the shelves read, and keep the stored
   copy only for a product that is no longer in it. */
function liveById(){
 const out={};
 const list=Array.isArray(window.DAWLY_PRODUCTS)?window.DAWLY_PRODUCTS:[];
 list.forEach(function(p){if(p&&p.id!=null)out[String(p.id)]=p});
 return out;
}
function priceNum(value){
 if(typeof value==="number")return Number.isFinite(value)&&value>0?value:null;
 let t=String(value==null?"":value).trim();
 if(!t||/استفسار|حسب الطلب/i.test(t))return null;
 t=t.replace(/[٠-٩]/g,function(d){return String("٠١٢٣٤٥٦٧٨٩".indexOf(d))})
    .replace(/[۰-۹]/g,function(d){return String("۰۱۲۳۴۵۶۷۸۹".indexOf(d))})
    .replace(/(?:جنيه(?:\s*مصري)?|ج\.?م\.?|ج\.?|EGP|LE)/gi,"")
    .replace(/[\s,،٬]/g,"");
 if(!/^\d+(?:\.\d+)?$/.test(t))return null;
 const n=Number(t);
 return Number.isFinite(n)&&n>0?n:null;
}
function money(n){
 try{return new Intl.NumberFormat("ar-EG",{maximumFractionDigits:0}).format(n)+" ج.م"}
 catch(e){return String(n)+" ج.م"}
}
/* Same rule the cards use: a stored percentage only counts while its window is current. */
function priceHTML(product,snapshot){
 const source=product||snapshot||{};
 const base=priceNum(source.price);
 if(base===null)return '<b>السعر عند الاستفسار</b>';
 let pct=product?Math.max(0,Math.min(90,Number(product.discountPercent)||0)):0;
 if(pct&&product){
  const s=product.bulkDiscountStartsAt,e=product.bulkDiscountEndsAt;
  if(s&&e){const st=Date.parse(s),en=Date.parse(e);if(!Number.isFinite(st)||!Number.isFinite(en)||Date.now()<st||Date.now()>=en)pct=0}
  if(product.offerTimerEnabled===true){const oe=Date.parse(product.offerEndsAt||"");if(!Number.isFinite(oe)||oe<=Date.now())pct=0}
 }
 if(pct)return '<b>'+esc(money(Math.round(base*(1-pct/100))))+' <s>'+esc(money(base))+'</s></b>';
 return '<b>'+esc(money(base))+'</b>';
}
function render(){
 const section=document.getElementById("recentlyViewedSection"),host=document.getElementById("recentlyViewedProducts");
 if(!section||!host)return;
 const live=liveById();
 const hasCatalog=Array.isArray(window.DAWLY_PRODUCTS)&&window.DAWLY_PRODUCTS.length>0;
 /* منتج مسحوب من المتجر مش بيتعرض في «شوهدت مؤخرًا» ولا بيفضل رابط لصفحة مش موجودة: الشريط
    بيقرا من الكتالوج العام، فأي صنف مش موجود فيه بيتشال من الشريط ومن ذاكرة الجهاز. */
 const list=read().filter(x=>x&&x.id).filter(x=>!hasCatalog||!!live[String(x.id)]);
 if(hasCatalog&&list.length!==read().length)save(list);
 if(!list.length){section.hidden=true;host.innerHTML="";return}
 section.hidden=false;
 host.innerHTML=list.map(function(x){
  const p=live[String(x.id)]||null;
  const name=(p&&p.name)||x.name||"منتج من الدولي";
  const brand=(p&&(p.brand||p.catGroup||p.cat))||x.brand||x.cat||"منتجات";
  const image=(p&&p.image)||x.image||"";
  const imageId=(p&&p.imageId)||x.imageId||"";
  const url="/product?id="+encodeURIComponent(x.id);
  const img=image?'<img src="'+esc(image)+'" alt="'+esc(name)+'" loading="lazy">':imageId?'<img data-recent-cloud-image="'+esc(imageId)+'" alt="'+esc(name)+'" loading="lazy">':'<span class="recent-view-placeholder">🧰</span>';
  return '<a class="recent-view-card" href="'+url+'"><span class="recent-view-image">'+img+'</span><span class="recent-view-info"><small>'+esc(brand)+'</small><strong>'+esc(name)+'</strong>'+priceHTML(p,x)+'</span></a>';
 }).join("");
 if(typeof window.DAWLY_LOAD_PRODUCT_IMAGE==="function")host.querySelectorAll("[data-recent-cloud-image]").forEach(img=>window.DAWLY_LOAD_PRODUCT_IMAGE(img.dataset.recentCloudImage).then(url=>{if(url&&img.isConnected)img.src=url}).catch(()=>{}));
}
/* The catalogue usually arrives after this script, so paint once and repaint when it lands. */
function whenCatalog(){
 if(Array.isArray(window.DAWLY_PRODUCTS)&&window.DAWLY_PRODUCTS.length){render();return}
 if(whenCatalog.tries++>60)return;
 setTimeout(whenCatalog,250);
}
whenCatalog.tries=0;
function record(item){
 if(!item||item.id==null)return;
 const x={id:String(item.id),name:String(item.name||"منتج من الدولي"),brand:String(item.brand||""),cat:String(item.cat||""),price:String(item.price||""),image:String(item.image||""),imageId:String(item.imageId||"")};
 const list=read().filter(v=>String(v.id)!==x.id);list.unshift(x);save(list);render();
}
window.DAWLY_RECORD_VIEWED_PRODUCT=record;
document.addEventListener("click",function(e){if(e.target.closest("#clearRecentlyViewed")){try{localStorage.removeItem(KEY)}catch(err){}render()}});
if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",render);else render();
whenCatalog();
})();
