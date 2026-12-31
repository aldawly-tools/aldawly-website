/* Saved products (المفضلة): storage, the heart on product cards, the save button on the
   product page, the count badges on the dock and the drawer, and the confirmation toast.
   Shared by products.html, product.html and the brand pages. */
(function(){
"use strict";
var KEY="dawly_saved_products_v1";
var TOAST_MS=3500;
var lastCount=-1;
var reduceMotion=!!(window.matchMedia&&window.matchMedia("(prefers-reduced-motion: reduce)").matches);

/* An entry is a product object with an id. Very old versions of the site saved bare ids
   (a number or a string) in the same list, so every entry is normalised on the way in and
   nothing throws when a stored list still has the old shape. */
function normalizeEntry(x){
 if(x&&typeof x==="object"){
  var id=idOf(x);
  if(!id)return null;
  if(String(x.id)!==id)x.id=id;
  return x;
 }
 var bare=normId(x);
 return bare?{id:bare}:null;
}
function rawList(){
 try{var v=JSON.parse(localStorage.getItem(KEY)||"[]");return Array.isArray(v)?v:[]}catch(e){return[]}
}
function read(){
 var raw=rawList(),out=[],seen={};
 for(var i=0;i<raw.length;i++){
  var e=normalizeEntry(raw[i]);
  if(!e||seen[e.id])continue;
  seen[e.id]=1;
  out.push(e);
 }
 return out;
}
function clean(s){return String(s||"").trim()}
/* one product, one id, whichever page saved it: the products page keeps the bare id,
   the home cards carry it inside the /product?id= link */
function normId(v){
 var s=String(v==null?"":v);
 var m=s.match(/[?&]id=([^&#]+)/);
 if(m){try{return decodeURIComponent(m[1])}catch(e){return m[1]}}
 return s.trim();
}
function idOf(x){return normId(x&&x.id)}
function count(){return read().length}

/* one entry per product, newest first */
function write(list){
 var seen={},out=[];
 (list||[]).forEach(function(x){var id=idOf(x);if(!id||seen[id])return;seen[id]=1;out.push(x)});
 try{localStorage.setItem(KEY,JSON.stringify(out))}catch(e){}
 try{window.dispatchEvent(new Event("dawly-favorites-updated"))}catch(e){}
 return out;
}
function addItem(item){
 if(!item||!idOf(item))return false;
 var list=read();
 if(list.some(function(x){return idOf(x)===idOf(item)}))return false;
 list.unshift(item);write(list);return true;
}
function removeItem(id){
 var list=read();
 var out=list.filter(function(x){return idOf(x)!==String(id)});
 if(out.length===list.length)return false;
 write(out);return true;
}

/* the heart itself: one shape, outline by default and filled when the product is saved */
var HEART_SVG='<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M12 20.3s-7.4-4.6-9.2-9A4.9 4.9 0 0 1 12 6.6a4.9 4.9 0 0 1 9.2 4.7c-1.8 4.4-9.2 9-9.2 9Z"/></svg>';

/* ---------- styles ---------- */
function addStyles(){
 if(document.getElementById("dawly-favorites-style"))return;
 var css=[
  /* the heart on a card: a drawn outline, not a font glyph, on a quiet dark chip so it reads
     on the dark cards without a white disc sitting over the photo */
  '.dawly-favorite-toggle{position:absolute;z-index:8;top:9px;inset-inline-start:9px;width:34px;height:34px;border:0;border-radius:50%;background:rgba(9,13,19,.62);color:#eef2f6;display:grid;place-items:center;box-shadow:none;cursor:pointer;-webkit-tap-highlight-color:transparent;padding:0}',
  '.dawly-favorite-toggle svg{width:19px;height:19px;display:block;fill:none;stroke:currentColor;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round}',
  '.dawly-favorite-toggle.is-saved{color:#ff3b47;background:rgba(200,16,30,.18)}',
  '.dawly-favorite-toggle.is-saved svg{fill:currentColor}',
 '.dawly-favorite-toggle:active{transform:scale(.94)}',
 '.dawly-favorite-toggle.is-pop{animation:dawlyFavPop .42s cubic-bezier(.2,.8,.3,1)}',
 '@keyframes dawlyFavPop{0%{transform:scale(1)}35%{transform:scale(1.3)}65%{transform:scale(.93)}100%{transform:scale(1)}}',
 '.dawly-fav-toast{position:fixed;z-index:10060;left:12px;right:12px;margin-inline:auto;bottom:calc(84px + env(safe-area-inset-bottom,0px));width:fit-content;max-width:min(320px,calc(100% - 24px));opacity:0;visibility:hidden;transform:translateY(10px);transition:opacity .2s ease,transform .24s cubic-bezier(.2,.8,.3,1),visibility .2s;pointer-events:none;direction:rtl}',
 '.dawly-fav-toast.is-visible{opacity:1;visibility:visible;transform:none;pointer-events:auto}',
 '.dawly-fav-toast>a{display:flex;align-items:center;gap:10px;box-sizing:border-box;max-width:100%;padding:9px 11px;border:1px solid #e6e9ed;border-radius:14px;background:#fff;box-shadow:0 10px 30px rgba(15,25,35,.18);text-decoration:none;color:#20252b;font-family:Cairo,Tahoma,Arial,sans-serif;-webkit-tap-highlight-color:transparent}',
 '.dawly-fav-toast-heart{display:grid;place-items:center;flex:none;width:30px;height:30px;border-radius:50%;background:#fff0f1;color:#e11d26;font:900 17px/1 Arial,sans-serif}',
 '.dawly-fav-toast.is-removed .dawly-fav-toast-heart{background:#f1f3f6;color:#8a929b}',
 '.dawly-fav-toast-copy{display:flex;flex-direction:column;flex:1 1 auto;min-width:0;max-width:170px;gap:1px}',
 '.dawly-fav-toast-copy b{font:900 13px/1.4 Cairo,Tahoma,Arial,sans-serif;color:#20252b;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}',
 '.dawly-fav-toast-copy i{font:700 11.5px/1.4 Cairo,Tahoma,Arial,sans-serif;font-style:normal;color:#6b737b;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}',
 '.dawly-fav-toast-cta{flex:none;padding:6px 10px;border-radius:999px;background:#fdeceb;color:#c8101e;font:900 11.5px/1.2 Cairo,Tahoma,Arial,sans-serif;white-space:nowrap}',
 '.dawly-fav-toast-cta[hidden]{display:none!important}',
 'body:has(.dawly-app-dock.dawly-dock-hidden) .dawly-fav-toast{bottom:calc(18px + env(safe-area-inset-bottom,0px))}',
 '@media(min-width:701px){.dawly-fav-toast{bottom:22px}}',
 /* the favorites entry in a page header (the home header), and its step-aside while scrolling */
 '.dawly-fav-entry{position:relative;flex:0 0 auto;display:inline-flex;align-items:center;justify-content:center;width:40px;height:40px;border-radius:13px;background:#161c23;border:1px solid #2a333d;color:#eef1f4;text-decoration:none;box-sizing:border-box;-webkit-tap-highlight-color:transparent;transition:opacity .18s ease,transform .18s ease,visibility .18s}',
 '.dawly-fav-entry svg{width:20px;height:20px;stroke:currentColor;fill:none;stroke-width:1.9;stroke-linecap:round;stroke-linejoin:round;display:block}',
 '.dawly-fav-entry:hover,.dawly-fav-entry:focus-visible{background:#1d252e}',
 '.dawly-fav-entry .dawly-fav-entry-count{position:absolute;top:-5px;inset-inline-end:-5px;min-width:19px;height:19px;padding:0 4px;border-radius:999px;background:#e11d26;color:#fff;font:900 11px/19px Cairo,Arial,sans-serif;display:grid;place-items:center;box-sizing:border-box}',
 '.dawly-fav-entry .dawly-fav-entry-count[hidden]{display:none!important}',
 '.dawly-fav-entry.is-away{opacity:0;visibility:hidden;transform:translateY(-8px);pointer-events:none}',
 '@media(prefers-reduced-motion:reduce){.dawly-fav-entry{transition:none}.dawly-fav-entry.is-away{opacity:1;visibility:visible;transform:none;pointer-events:auto}}',
 /* the home page cards: the heart sits in the empty corner of the white photo block,
    on the opposite side from the discount badge, clear of the price and the two buttons */
  '.pcard .dawly-favorite-toggle{inset-inline-start:auto;inset-inline-end:8px;top:8px;width:32px;height:32px}',
  '@media(min-width:701px){.pcard .dawly-favorite-toggle{width:36px;height:36px}.pcard .dawly-favorite-toggle svg{width:20px;height:20px}}',
 '.dawly-fav-detail{grid-column:1/-1;display:inline-flex;align-items:center;justify-content:center;gap:8px;width:100%;min-height:46px;padding:12px 16px;border:1px solid #e2e5e9;border-radius:12px;background:#fff;color:#20252b;font:900 14px/1.3 Cairo,Tahoma,Arial,sans-serif;cursor:pointer;-webkit-tap-highlight-color:transparent}',
 '.dawly-fav-detail .dawly-fav-detail-heart{font:900 17px/1 Arial,sans-serif;color:#8a929b}',
 '.dawly-fav-detail.is-saved{border-color:#f1b8bc;background:#fff5f5;color:#c8101e}',
 '.dawly-fav-detail.is-saved .dawly-fav-detail-heart{color:#e11d26}',
 '.dawly-fav-detail.is-pop{animation:dawlyFavPop .42s cubic-bezier(.2,.8,.3,1)}',
 '.dawly-app-dock.has-fav-dock{grid-template-columns:repeat(6,minmax(0,1fr))!important}',
 '.dawly-app-dock .dawly-dock-fav-icon{position:relative;display:inline-flex}',
 '.dawly-app-dock a.dawly-dock-fav.has-items{color:#c8101e!important}',
 '.dawly-app-dock a.dawly-dock-fav.has-items svg{fill:#e11d26!important;stroke:#e11d26!important}',
 '.dawly-app-dock .dawly-dock-fav-count[hidden]{display:none!important}',
 '.dawly-app-dock a.dawly-dock-fav.has-items .dawly-dock-fav-count{background:#fff!important;color:#c8101e!important;-webkit-text-fill-color:#c8101e!important;box-shadow:0 0 0 1px #f0b3b7 inset}',
 '.dawly-menu-fav-count{margin-inline-start:2px;min-width:22px;padding:2px 6px;border-radius:999px;background:#c8101e!important;color:#fff!important;-webkit-text-fill-color:#fff!important;font:900 12px/1.4 Cairo,Tahoma,Arial,sans-serif;text-align:center}',
 '.dawly-menu-fav-count[hidden]{display:none!important}',
 '.dawly-fav-bump{animation:dawlyFavBump .42s ease}',
 '@keyframes dawlyFavBump{0%{transform:scale(1)}40%{transform:scale(1.45)}100%{transform:scale(1)}}',
 '@media(max-width:380px){.dawly-app-dock.has-fav-dock a,.dawly-app-dock.has-fav-dock button{font-size:9px!important;letter-spacing:-.2px}}',
 '@media(prefers-reduced-motion:reduce){.dawly-fav-toast{transform:none;transition:opacity .12s linear,visibility .12s}.dawly-favorite-toggle.is-pop,.dawly-fav-detail.is-pop,.dawly-fav-bump{animation:none!important}}'
 ].join("\n");
 var s=document.createElement("style");
 s.id="dawly-favorites-style";
 s.textContent=css;
 document.head.appendChild(s);
}

/* ---------- confirmation toast, just above the dock ---------- */
var toastTimer=null;
function toastNode(){
 var el=document.getElementById("dawlyFavToast");
 if(el)return el;
 el=document.createElement("div");
 el.id="dawlyFavToast";
 el.className="dawly-fav-toast";
 el.setAttribute("role","status");
 el.setAttribute("aria-live","polite");
 el.innerHTML='<a href="/favorites"><span class="dawly-fav-toast-heart" aria-hidden="true">♥</span>'+
  '<span class="dawly-fav-toast-copy"><b></b><i></i></span>'+
  '<span class="dawly-fav-toast-cta" aria-hidden="true">شوف المفضلة ‹</span></a>';
 document.body.appendChild(el);
 return el;
}
function showToast(added,name){
 if(!document.body)return;
 var el=toastNode();
 el.classList.toggle("is-removed",!added);
 el.querySelector(".dawly-fav-toast-copy b").textContent=added?"اتضافت للمفضلة":"اتشالت من المفضلة";
 el.querySelector(".dawly-fav-toast-copy i").textContent=clean(name);
 el.querySelector(".dawly-fav-toast-cta").hidden=!added;
 el.classList.add("is-visible");
 if(toastTimer)clearTimeout(toastTimer);
 toastTimer=setTimeout(function(){el.classList.remove("is-visible")},TOAST_MS);
}

/* ---------- count badges: bottom dock + side menu ---------- */
function bump(node){
 if(!node||reduceMotion)return;
 node.classList.remove("dawly-fav-bump");
 void node.offsetWidth;
 node.classList.add("dawly-fav-bump");
}
function syncBadges(animate){
 var n=count();
 var dockCount=document.getElementById("dawlyDockFavCount");
 var dockLink=document.querySelector(".dawly-app-dock a.dawly-dock-fav");
 if(dockCount){dockCount.textContent=String(n);dockCount.hidden=n===0}
 if(dockLink)dockLink.classList.toggle("has-items",n>0);
 var menu=document.querySelectorAll(".dawly-menu-fav-count");
 for(var i=0;i<menu.length;i++){menu[i].textContent=String(n);menu[i].hidden=n===0}
 var entries=document.querySelectorAll(".dawly-fav-entry-count");
 for(var k=0;k<entries.length;k++){entries[k].textContent=String(n);entries[k].hidden=n===0}
 if(animate&&n!==lastCount){bump(dockCount);for(var j=0;j<menu.length;j++)bump(menu[j]);for(var m=0;m<entries.length;m++)bump(entries[m])}
 lastCount=n;
}

function mountDock(){
 var dock=document.querySelector(".dawly-app-dock");
 if(!dock||dock.querySelector("a.dawly-dock-fav"))return;
 var link=document.createElement("a");
 link.className="dawly-dock-fav";
 link.href="/favorites";
 link.setAttribute("aria-label","المفضلة");
 link.innerHTML='<span class="dawly-dock-fav-icon"><svg viewBox="0 0 24 24">'+
  '<path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1.1-1.1a5.5 5.5 0 0 0-7.8 7.8l1.1 1.1L12 21l7.8-7.5 1.1-1.1a5.5 5.5 0 0 0-.1-7.8Z"/>'+
  '</svg><span class="dock-count dawly-dock-fav-count" id="dawlyDockFavCount" hidden>0</span></span><span>المفضلة</span>';
 var products=dock.querySelector('a[href*="/products"]');
 if(products&&products.parentNode===dock&&products.nextSibling)dock.insertBefore(link,products.nextSibling);
 else dock.appendChild(link);
 dock.classList.add("has-fav-dock");
 if(location.pathname.indexOf("favorites")>=0)link.classList.add("is-active");
}

function mountMenuBadge(){
 var links=document.querySelectorAll('#mobileMenuDrawer a[href$="/favorites"],.mobile-menu-drawer a[href$="/favorites"]');
 for(var i=0;i<links.length;i++){
  var link=links[i];
  if(link.querySelector(".dawly-menu-fav-count"))continue;
  var span=document.createElement("span");
  span.className="dawly-menu-fav-count";
  span.setAttribute("aria-hidden","true");
  span.hidden=true;
  link.appendChild(span);
 }
}

/* ---------- the heart on product cards ---------- */
function snapshot(card){
 var link=card.querySelector('a[href*="/product"],a[href*="product/"],a.product-card-link,a');
 var img=card.querySelector(".product-visual img, img");
 var name=card.querySelector(".product-name,.pname,h3,h2,strong");
 var desc=card.querySelector(".product-description");
 var price=card.querySelector(".product-price");
 var href=link?link.getAttribute("href"):"";
 var id=card.getAttribute("data-product-id")||card.dataset.id||card.getAttribute("data-id")||href;
 if(!id)id=clean(name&&name.textContent);
 return {id:String(id),name:clean(name&&name.textContent)||"منتج من الدولي",description:clean(desc&&desc.textContent),price:clean(price&&price.textContent),image:img?(img.currentSrc||img.src||""):"",url:href?new URL(href,location.href).href:location.href};
}
function pop(btn){
 if(!btn||reduceMotion)return;
 btn.classList.remove("is-pop");
 void btn.offsetWidth;
 btn.classList.add("is-pop");
}
function mountCard(card){
 /* the compact list rows (kit contents, search results) are not cards */
 if(card.classList.contains("row"))return;
 if(card.dataset.favoriteReady==="1"){
  var existing=card.querySelector(".dawly-favorite-toggle");
  if(existing&&existing._paint)existing._paint();
  return;
 }
 var item=snapshot(card);
 if(!item.id)return;
 /* compare and store one shape of id, whichever page the card came from */
 item.id=normId(item.id);
 card.dataset.favoriteReady="1";
 card.style.position=card.style.position||"relative";
 var btn=document.createElement("button");
 btn.type="button";
 btn.className="dawly-favorite-toggle";
 btn.setAttribute("aria-label","حفظ المنتج في المفضلة");
 btn.title="احفظ المنتج للرجوع إليه";
 function paint(){
  var saved=read().some(function(x){return idOf(x)===item.id});
  var glyph=HEART_SVG;
  var label=saved?"إزالة من المفضلة":"احفظ المنتج للرجوع إليه";
  btn.classList.toggle("is-saved",saved);
  if(btn.innerHTML!==glyph)btn.innerHTML=glyph;
  if(btn.getAttribute("aria-pressed")!==(saved?"true":"false"))btn.setAttribute("aria-pressed",saved?"true":"false");
  if(btn.title!==label)btn.title=label;
 }
 btn.addEventListener("click",function(e){
  e.preventDefault();
  e.stopPropagation();
  if(read().some(function(x){return idOf(x)===item.id})){
   removeItem(item.id);
   paint();
   showToast(false,item.name);
   syncBadges(true);
  }else if(addItem(item)){
   paint();
   pop(btn);
   showToast(true,item.name);
   syncBadges(true);
  }else{
   paint();
  }
 });
 btn.addEventListener("animationend",function(){btn.classList.remove("is-pop")});
 btn._paint=paint;
 card.appendChild(btn);
 paint();
}
function scan(root){
 var cards=(root||document).querySelectorAll(".product-card");
 for(var i=0;i<cards.length;i++)mountCard(cards[i]);
}
/* the home page draws its card rows after the products arrive, so anything that appears
   later gets its heart on the same pass */
function scanIfNew(){
 if(document.querySelector('.product-card:not([data-favorite-ready="1"])'))scheduleScan();
}
var scanTimer=null;
function scheduleScan(root){
 if(scanTimer)return;
 scanTimer=setTimeout(function(){scanTimer=null;scan(root)},80);
}

/* ---------- the save button on the product page ---------- */
function detailSnapshot(){
 var root=document.getElementById("productDetail");
 if(!root)return null;
 var title=root.querySelector(".product-detail-title,h1");
 if(!title||!clean(title.textContent))return null;
 var id="";
 try{id=new URLSearchParams(location.search).get("id")||""}catch(e){}
 if(!id){
  var m=location.pathname.match(/\/product\/([^\/]+)\/?$/);
  if(m)id=decodeURIComponent(m[1]);
 }
 if(!id)id=location.pathname+location.search;
 var img=root.querySelector("#detailImage img,.product-detail-image img");
 var price=root.querySelector(".detail-price-value,.product-detail-price");
 var desc=root.querySelector(".product-detail-description");
 return {
  id:String(id),
  name:clean(title.textContent),
  description:clean(desc&&desc.textContent).slice(0,180),
  price:clean(price&&price.textContent),
  image:img?(img.currentSrc||img.src||""):"",
  url:location.href
 };
}
function mountDetail(){
 var actions=document.querySelector(".product-detail-actions");
 if(!actions||actions.querySelector(".dawly-fav-detail"))return;
 var item=detailSnapshot();
 if(!item)return;
 var btn=document.createElement("button");
 btn.type="button";
 btn.className="dawly-fav-detail";
 btn.innerHTML='<span class="dawly-fav-detail-heart" aria-hidden="true">♥</span><span class="dawly-fav-detail-label"></span>';
 function paint(){
  var saved=read().some(function(x){return idOf(x)===item.id});
  btn.classList.toggle("is-saved",saved);
  btn.setAttribute("aria-pressed",saved?"true":"false");
  btn.setAttribute("aria-label",saved?"إزالة من المفضلة":"حفظ في المفضلة");
  btn.querySelector(".dawly-fav-detail-label").textContent=saved?"محفوظ في المفضلة":"حفظ في المفضلة";
 }
 btn.addEventListener("click",function(e){
  e.preventDefault();
  var fresh=detailSnapshot()||item;
  if(read().some(function(x){return idOf(x)===fresh.id})){
   removeItem(fresh.id);
   paint();
   showToast(false,fresh.name);
   syncBadges(true);
  }else if(addItem(fresh)){
   paint();
   pop(btn);
   showToast(true,fresh.name);
   syncBadges(true);
  }else{
   paint();
  }
 });
 btn.addEventListener("animationend",function(){btn.classList.remove("is-pop")});
 var back=actions.querySelector(".detail-back-link");
 if(back)actions.insertBefore(btn,back);else actions.appendChild(btn);
 paint();
}

/* ---------- the favorites entry steps aside while the page is scrolling ----------
   One rule for every page: while the reader is scrolling, the entry fades up and out of
   the way; about 400ms after the last scroll it comes back. It only fades (no layout
   shift, no jump), it stops taking taps while away, and it stays put entirely for anyone
   who asked for reduced motion. */
var entryTimer=null,entryAway=false;
function setEntryAway(away){
 if(away===entryAway)return;
 entryAway=away;
 var entries=document.querySelectorAll(".dawly-fav-entry");
 for(var i=0;i<entries.length;i++)entries[i].classList.toggle("is-away",away);
}
function watchEntryScroll(){
 if(reduceMotion)return;
 if(!document.querySelector(".dawly-fav-entry"))return;
 window.addEventListener("scroll",function(){
  if(!entryAway)setEntryAway(true);
  if(entryTimer)clearTimeout(entryTimer);
  entryTimer=setTimeout(function(){setEntryAway(false)},400);
 },{passive:true});
}

/* ---------- boot ---------- */
var detailObserved=false;
function ensureDetailObserver(){
 var detail=document.getElementById("productDetail");
 if(detailObserved||!detail||!window.MutationObserver)return;
 detailObserved=true;
 new MutationObserver(function(){mountDetail()}).observe(detail,{childList:true,subtree:true});
}
function refreshAll(){
 syncBadges(false);
 scan();
}
/* Repair whatever shape the saved list is in, keeping every product it holds: a bare id
   becomes {id:"205"}, a stored url id becomes the plain id, and duplicates collapse.
   Anything unreadable is dropped only because it cannot be shown again. */
function migrateIds(){
 var raw=rawList();
 if(!raw.length)return;
 var out=[],seen={},changed=false;
 for(var i=0;i<raw.length;i++){
  var e=normalizeEntry(raw[i]);
  if(!e){changed=true;continue}
  if(e!==raw[i])changed=true;
  else if(String(raw[i].id)!==e.id)changed=true;
  if(seen[e.id]){changed=true;continue}
  seen[e.id]=1;
  out.push(e);
 }
 if(changed)write(out);
}
function boot(){
 addStyles();
 /* a broken stored list must never stop the hearts from mounting again */
 try{migrateIds()}catch(e){}
 watchEntryScroll();
 mountDock();
 mountMenuBadge();
 scan();
 mountDetail();
 syncBadges(false);
 var tries=0;
 var wait=setInterval(function(){
  tries++;
  mountDock();
  ensureDetailObserver();
  mountDetail();
  syncBadges(false);
  if(tries>30)clearInterval(wait);
 },400);
 if(window.MutationObserver)new MutationObserver(scanIfNew).observe(document.body,{childList:true,subtree:true});
 ensureDetailObserver();
 window.addEventListener("dawly-favorites-updated",refreshAll);
 window.addEventListener("storage",function(e){if(!e.key||e.key===KEY)refreshAll()});
}
if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",boot);
else boot();

window.DAWLY_FAVORITES={read:read,write:write,add:addItem,remove:removeItem,count:count};
})();
