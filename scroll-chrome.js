/* One shared rule for the page chrome: while the page is scrolling, the top header and
   the bottom dock step out of the way together, and about 400ms after the last scroll
   they come back. They share one timer, so neither lags behind the other.

   The header is pinned once the page has scrolled past it, with a spacer holding its
   height, so hiding it reveals the page instead of leaving a gap and nothing jumps up
   when it returns. It never hides while the reader is typing in it, an open menu is
   closed rather than left hanging off a hidden header, and a reader who asked for
   reduced motion keeps a still header and dock. */
(function(){
"use strict";
if(window.__dawlyScrollChrome)return;
window.__dawlyScrollChrome=true;
var reduce=!!(window.matchMedia&&window.matchMedia("(prefers-reduced-motion: reduce)").matches);
var header=document.querySelector("header.masthead")||document.querySelector("header.head")||document.querySelector("header");
if(!header)return;
var dock=document.querySelector(".dawly-app-dock");
var spacer=null,pinned=false,timer=null,away=false,lastY=0;

function ensureSpacer(){
  if(spacer)return spacer;
  spacer=document.createElement("div");
  spacer.id="dawly-header-spacer";
  spacer.setAttribute("aria-hidden","true");
  spacer.style.cssText="display:none;margin:0;padding:0;border:0;";
  if(header.parentNode)header.parentNode.insertBefore(spacer,header);
  return spacer;
}
function pin(){
  if(pinned)return;
  var sp=ensureSpacer();
  var height=header.offsetHeight;
  header.classList.add("dawly-header-pinned");
  /* Only hold the height once the header has really left the flow, otherwise the
     spacer would push the page down instead of keeping it still. */
  if(window.getComputedStyle(header).position==="fixed"){
    sp.style.height=height+"px";
    sp.style.display="block";
  }else{
    sp.style.display="none";
  }
  pinned=true;
}
function unpin(){
  if(!pinned)return;
  header.classList.remove("dawly-header-pinned","dawly-scroll-away");
  away=false;
  if(spacer)spacer.style.display="none";
  pinned=false;
}
function typingInHeader(){
  var a=document.activeElement;
  return !!(a&&header.contains(a)&&/^(input|textarea|select)$/i.test(a.tagName));
}
function closeOpenMenus(){
  var drawer=document.getElementById("mobileMenuDrawer");
  if(drawer&&drawer.classList.contains("open")){
    var closer=document.getElementById("closeMobileMenu");
    if(closer)closer.click();
  }
  /* the desktop categories dropdown would otherwise hang under a header that is gone */
  var brandsMenu=document.getElementById("headerBrandsMenu");
  var brandsToggle=document.getElementById("headerBrandsToggle");
  if(brandsMenu&&!brandsMenu.hidden){
    brandsMenu.hidden=true;
    if(brandsToggle)brandsToggle.setAttribute("aria-expanded","false");
  }
}
function hide(){
  if(away)return;
  away=true;
  closeOpenMenus();
  header.classList.add("dawly-scroll-away");
  if(dock)dock.classList.add("dawly-dock-hidden");
}
function show(){
  away=false;
  header.classList.remove("dawly-scroll-away");
  if(dock)dock.classList.remove("dawly-dock-hidden");
}
function settle(){
  var y=window.scrollY||window.pageYOffset||0;
  if(y>header.offsetHeight)pin();else unpin();
}
function onScroll(){
  var y=window.scrollY||window.pageYOffset||0;
  settle();
  if(!reduce&&!typingInHeader())hide();
  if(timer)clearTimeout(timer);
  timer=setTimeout(show,400);
  lastY=y;
}
if(reduce){settle();return;}
window.addEventListener("scroll",onScroll,{passive:true});
window.addEventListener("resize",function(){if(pinned){var sp=ensureSpacer();sp.style.height=header.offsetHeight+"px";}},{passive:true});
settle();
})();
