/* The page chrome has two parts and they behave differently.

   The big header — logo, search and menu — scrolls away with the page like any other
   block; it is never pinned.

   The small floating bar — WhatsApp, the cart and the heart — stays fixed at the top at
   every scroll position. It carries its own icon, its Arabic label and its count badge,
   laid out with room to spare so the label is never clipped, and it sits below the cart
   drawer so the drawer's header and its «إغلاق» control are never covered. */
(function(){
"use strict";
if(window.__dawlyScrollChrome)return;
window.__dawlyScrollChrome=true;
var header=document.querySelector("header.masthead")||document.querySelector("header.head")||document.querySelector("header");
var bar=null,spacerless=true;

function pageColour(){
  var b=getComputedStyle(document.body).backgroundColor;
  if(!b||b==="transparent"||/rgba\(\s*0,\s*0,\s*0,\s*0\s*\)/.test(b))b="#ffffff";
  return b;
}
function rule(sel,body){
  return sel+"{"+body+"}\nhtml body#v3root#v3root#v3root "+sel+"{"+body+"}\n";
}
function addStyles(){
  if(document.getElementById("dawly-chrome-style"))return;
  var css="";
  css+=rule("#dawlyMiniBar",
    "position:fixed!important;top:0!important;left:0!important;right:0!important;z-index:10045!important;"+
    "display:flex!important;align-items:stretch!important;justify-content:space-around!important;gap:4px!important;"+
    "height:56px!important;padding:4px 6px calc(4px + 0px)!important;box-sizing:border-box!important;"+
    "background:#ffffff!important;background-image:none!important;border-bottom:1px solid #e5e8eb!important;"+
    "box-shadow:0 4px 14px rgba(15,25,35,.10)!important;overflow:visible!important;"+
    "padding-top:calc(4px + env(safe-area-inset-top,0px))!important;transform:none!important;transition:none!important");
  css+=rule("#dawlyMiniBar a,#dawlyMiniBar button",
    "flex:1 1 0!important;min-width:0!important;display:flex!important;flex-direction:column!important;align-items:center!important;"+
    "justify-content:center!important;gap:2px!important;position:relative!important;padding:2px 4px!important;margin:0!important;"+
    "border:0!important;border-radius:10px!important;background:transparent!important;color:#3d4652!important;"+
    "font:700 11px/1.25 Cairo,Tahoma,sans-serif!important;text-decoration:none!important;overflow:visible!important;white-space:nowrap!important");
  css+=rule("#dawlyMiniBar svg",
    "width:22px!important;height:22px!important;stroke:currentColor!important;fill:none!important;stroke-width:1.9!important;"+
    "stroke-linecap:round!important;stroke-linejoin:round!important;flex:0 0 auto!important");
  css+=rule("#dawlyMiniBar .dawly-mini-label",
    "display:block!important;font:700 11px/1.2 Cairo,Tahoma,sans-serif!important;color:inherit!important;"+
    "max-width:100%!important;overflow:visible!important;text-overflow:clip!important");
  css+=rule("#dawlyMiniBar .dawly-mini-count",
    "position:absolute!important;top:0!important;left:50%!important;margin-left:10px!important;min-width:16px!important;height:16px!important;"+
    "padding:0 4px!important;border-radius:99px!important;background:#c8101e!important;color:#fff!important;"+
    "font:800 10px/16px Arial,sans-serif!important;text-align:center!important");
  css+=rule("#dawlyMiniBar .dawly-mini-count[hidden]","display:none!important");
  /* the big header is not pinned: it scrolls away with the page */
  css+=rule("header.masthead,header.head",
    "position:relative!important;top:auto!important;left:auto!important;right:auto!important");
  css+=rule("header.masthead.dawly-header-pinned,header.head.dawly-header-pinned",
    "position:relative!important;top:auto!important");
  css+=rule("header.masthead.dawly-scroll-away,header.head.dawly-scroll-away",
    "transform:none!important");
  css+=rule("body.dawly-mini-on","scroll-padding-top:60px!important");
  var st=document.createElement("style");
  st.id="dawly-chrome-style";
  st.textContent=css;
  document.head.appendChild(st);
}
function heartSvg(){
  return '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1.1-1.1a5.5 5.5 0 0 0-7.8 7.8l1.1 1.1L12 21l7.8-7.5 1.1-1.1a5.5 5.5 0 0 0-.1-7.8Z"></path></svg>';
}
function cartSvg(){
  return '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6.2 8h11.6l-1 11.2a1.6 1.6 0 0 1-1.6 1.4H8.8a1.6 1.6 0 0 1-1.6-1.4z"></path><path d="M9.2 8V6.4a2.8 2.8 0 0 1 5.6 0V8"></path></svg>';
}
function waSvg(){
  return '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20l1.3-4a8 8 0 1 1 3.2 3.1z"></path><path d="M9 9.2c.3 2.3 2.6 4.6 4.9 5l1.1-1.3 1.9.8-.5 1.7c-1.9.5-5.6-1-7.3-2.7-1.7-1.7-3.2-5.4-2.7-7.3l1.7-.5.8 1.9z"></path></svg>';
}
function savedCount(){
  try{var v=JSON.parse(localStorage.getItem("dawly_saved_products_v1")||"[]");return Array.isArray(v)?v.length:0}catch(e){return 0}
}
function cartCount(){
  var el=document.getElementById("cartCount");
  var n=el?parseInt(String(el.textContent||"").trim(),10):0;
  return isFinite(n)?n:0;
}
function build(){
  if(document.getElementById("dawlyMiniBar")){bar=document.getElementById("dawlyMiniBar");return;}
  bar=document.createElement("div");
  bar.id="dawlyMiniBar";
  bar.setAttribute("role","navigation");
  bar.setAttribute("aria-label","شريط سريع");
  bar.innerHTML=
    '<a class="dawly-mini-wa" href="https://wa.me/201024787222?text='+encodeURIComponent("مرحبًا، عايز أستفسر عن منتج من الدولي")+'" target="_blank" rel="noopener">'+waSvg()+'<span class="dawly-mini-label">واتساب</span></a>'+
    '<button type="button" class="dawly-mini-cart">'+cartSvg()+'<span class="dawly-mini-count" id="dawlyMiniCartCount" hidden>0</span><span class="dawly-mini-label">السلة</span></button>'+
    '<a class="dawly-mini-fav" href="/favorites.html">'+heartSvg()+'<span class="dawly-mini-count" id="dawlyMiniFavCount" hidden>0</span><span class="dawly-mini-label">المفضلة</span></a>';
  document.body.appendChild(bar);
  bar.querySelector(".dawly-mini-cart").addEventListener("click",function(){
    var openers=["#openCart","#floatingHomeCart","#cartBtn","#cartQuickbarOpen","[data-open-cart]"];
    for(var i=0;i<openers.length;i++){var b=document.querySelector(openers[i]);if(b){b.click();return;}}
  });
  sync();
}
function sync(){
  var c=document.getElementById("dawlyMiniCartCount");
  if(c){var n=cartCount();c.textContent=String(n);c.hidden=n<=0;}
  var f=document.getElementById("dawlyMiniFavCount");
  if(f){var m=savedCount();f.textContent=String(m);f.hidden=m<=0;}
}
function settle(){
  if(!bar)return;
  var y=window.scrollY||window.pageYOffset||0;
  var limit=header?Math.max(48,header.offsetHeight-8):48;
  var on=y>limit;
  bar.style.display=on?"flex":"none";
  document.body.classList.toggle("dawly-mini-on",on);
  if(on)sync();
}
var ticking=false;
function onScroll(){
  if(ticking)return;
  ticking=true;
  requestAnimationFrame(function(){ticking=false;settle();});
}
addStyles();
if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",init);else init();
function init(){
  build();
  settle();
  window.addEventListener("scroll",onScroll,{passive:true});
  window.addEventListener("resize",settle,{passive:true});
  document.addEventListener("click",function(){setTimeout(sync,300);},true);
  setInterval(sync,2000);
}
})();
