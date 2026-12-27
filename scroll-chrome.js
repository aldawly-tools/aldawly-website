/* One shared rule for the page chrome: while the page is scrolling, the top header and
   the bottom dock step out of the way together, and about 400ms after the last scroll
   they come back. They share one timer, so neither lags behind the other.

   The header is pinned once the page has scrolled past it, with a spacer holding its
   full height, so hiding it reveals the page instead of leaving a gap and nothing jumps
   up when it returns. While pinned it slims down to a single compact band: a small logo,
   a short search box and the nav as one scrolling row. It is painted with the page's own
   colour, fully opaque, so no card ever shows through it, and it appears without sliding
   so nothing is ever drawn above it. It never hides while the reader is typing in it, an
   open menu is closed rather than left hanging off a hidden header, and a reader who
   asked for reduced motion keeps a still, full-size header and dock. */
(function(){
"use strict";
if(window.__dawlyScrollChrome)return;
window.__dawlyScrollChrome=true;
var reduce=!!(window.matchMedia&&window.matchMedia("(prefers-reduced-motion: reduce)").matches);
var header=document.querySelector("header.masthead")||document.querySelector("header.head")||document.querySelector("header");
if(!header)return;
var dock=document.querySelector(".dawly-app-dock");
var spacer=null,pinned=false,timer=null,away=false;

/* the page colour, so the band is exactly the page and nothing else */
function pageColour(){
  var b=getComputedStyle(document.body).backgroundColor;
  if(!b||b==="transparent"||/rgba\(\s*0,\s*0,\s*0,\s*0\s*\)/.test(b))b="#0b0d10";
  return b;
}
/* one rule, written twice: plainly, and with the id weight the storefront stylesheets use */
function rule(sel,body){
  return sel+"{"+body+"}\nhtml body#v3root#v3root#v3root "+sel+"{"+body+"}\n";
}
function addStyles(){
  if(document.getElementById("dawly-scroll-chrome-style"))return;
  var bg=pageColour();
  var css="";
  css+=rule("header.masthead.dawly-header-pinned,header.head.dawly-header-pinned",
    "position:fixed!important;top:0!important;left:0!important;right:0!important;z-index:10050!important;"+
    "background:"+bg+"!important;background-image:none!important;backdrop-filter:none!important;"+
    "box-shadow:0 1px 0 #1f2730,0 10px 26px rgba(0,0,0,.55)!important;"+
    "padding-top:env(safe-area-inset-top,0px)!important;box-sizing:border-box!important;"+
    "transition:none!important;transform:none!important");
  css+=rule("header.masthead.dawly-scroll-away,header.head.dawly-scroll-away",
    "transform:translateY(-102%)!important;transition:transform .22s ease!important");
  css+=rule("header.masthead.dawly-header-pinned::before,header.head.dawly-header-pinned::before",
    "content:\"\";position:absolute;left:0;right:0;top:-2px;height:2px;background:"+bg+";pointer-events:none");
  /* ---- the slim pinned band (storefront header) ---- */
  css+=rule("header.masthead.dawly-header-pinned .masthead-grid",
    "display:grid!important;grid-template-columns:auto minmax(0,1fr) auto!important;"+
    "grid-template-areas:\"brand search actions\" \"nav nav nav\"!important;"+
    "align-items:center!important;gap:6px 8px!important;padding:6px 10px!important;height:auto!important;min-height:0!important");
  css+=rule("header.masthead.dawly-header-pinned .brand","grid-area:brand!important;gap:0!important");
  css+=rule("header.masthead.dawly-header-pinned .brand-mark","display:none!important");
  css+=rule("header.masthead.dawly-header-pinned .brand-copy small,header.masthead.dawly-header-pinned .logo-sub","display:none!important");
  css+=rule("header.masthead.dawly-header-pinned .brand-tag",
    "display:none!important");
  css+=rule("header.masthead.dawly-header-pinned .brand-name",
    "font-size:18px!important;line-height:1!important;height:auto!important;white-space:nowrap!important");
  css+=rule("header.masthead.dawly-header-pinned .brand-copy,header.masthead.dawly-header-pinned .brand-copy b",
    "font-size:18px!important;line-height:1!important;height:auto!important;white-space:nowrap!important");
  css+=rule("header.masthead.dawly-header-pinned .search-form",
    "grid-area:search!important;height:34px!important;min-height:34px!important;max-height:34px!important;padding:0 8px!important;border-radius:10px!important");
  css+=rule("header.masthead.dawly-header-pinned .search-form input",
    "height:32px!important;min-height:32px!important;font-size:12px!important;padding:0 4px!important");
  css+=rule("header.masthead.dawly-header-pinned .search-form>button,header.masthead.dawly-header-pinned .search-form>.dawly-voice-search",
    "height:24px!important;min-height:24px!important;width:auto!important;padding:0 4px!important");
  css+=rule("header.masthead.dawly-header-pinned #dawlySearchSuggestions .dawly-search-suggestion,header.masthead.dawly-header-pinned .dawly-search-suggestions .dawly-search-suggestion",
    "height:auto!important;min-height:46px!important");
  css+=rule("header.masthead.dawly-header-pinned .head-actions",
    "grid-area:actions!important;gap:6px!important;height:34px!important");
  css+=rule("header.masthead.dawly-header-pinned .head-actions .head-action,header.masthead.dawly-header-pinned .head-actions .cart-button,header.masthead.dawly-header-pinned .head-actions .mobile-menu-trigger,header.masthead.dawly-header-pinned .head-actions .v2-menu-btn",
    "width:34px!important;height:34px!important;min-height:34px!important;padding:0!important;border-radius:10px!important");
  css+=rule("header.masthead.dawly-header-pinned .cart-button>span:not(.cart-icon),header.masthead.dawly-header-pinned .head-action>span,header.masthead.dawly-header-pinned .mobile-menu-trigger>span",
    "display:none!important");
  css+=rule("header.masthead.dawly-header-pinned .main-nav",
    "grid-area:nav!important;height:30px!important;min-height:0!important;padding:0!important;margin:0!important;border:0!important");
  css+=rule("header.masthead.dawly-header-pinned .nav-row",
    "display:flex!important;flex-wrap:nowrap!important;align-items:center!important;gap:4px!important;"+
    "height:30px!important;min-height:0!important;padding:0!important;margin:0!important;"+
    "overflow-x:auto!important;overflow-y:hidden!important;scrollbar-width:none!important;-webkit-overflow-scrolling:touch");
  css+="html body#v3root#v3root#v3root header.masthead.dawly-header-pinned .nav-row::-webkit-scrollbar{display:none}\n";
  css+=rule("header.masthead.dawly-header-pinned .nav-link",
    "flex:0 0 auto!important;min-height:0!important;padding:5px 9px!important;font-size:11px!important;"+
    "line-height:1.15!important;white-space:nowrap!important;border-radius:8px!important;gap:4px!important");
  css+=rule("header.masthead.dawly-header-pinned .nav-link svg","width:13px!important;height:13px!important;flex:none!important");
  /* the search suggestions drop below the whole slim band, not over its nav row */
  css+=rule("header.masthead.dawly-header-pinned #dawlySearchSuggestions,header.masthead.dawly-header-pinned .dawly-search-suggestions",
    "position:fixed!important;top:calc(var(--dawly-hdr-h,0px) + 6px)!important;"+
    "left:0!important;right:0!important;margin-inline:auto!important;"+
    "width:min(520px,calc(100vw - 24px))!important;max-width:none!important;z-index:10060!important");
  /* ---- the slim pinned band (home header) ---- */
  css+=rule("header.head.dawly-header-pinned .hrow","height:42px!important;gap:8px!important");
  css+=rule("header.head.dawly-header-pinned .logo","font-size:20px!important");
  css+=rule("header.head.dawly-header-pinned .logo-sub","display:none!important");
  css+=rule("header.head.dawly-header-pinned .dawly-fav-entry","width:34px!important;height:34px!important");
  var s=document.createElement("style");
  s.id="dawly-scroll-chrome-style";
  s.textContent=css;
  document.head.appendChild(s);
}

function ensureSpacer(){
  if(spacer)return spacer;
  spacer=document.createElement("div");
  spacer.id="dawly-header-spacer";
  spacer.setAttribute("aria-hidden","true");
  spacer.style.cssText="display:none;margin:0;padding:0;border:0;";
  if(header.parentNode)header.parentNode.insertBefore(spacer,header);
  return spacer;
}
/* how far the suggestions have to drop to clear the slim band */
function syncSuggestionGap(){
  header.style.setProperty("--dawly-hdr-h",Math.round(header.getBoundingClientRect().height)+"px");
}
function pin(){
  if(pinned)return;
  var sp=ensureSpacer();
  var height=header.offsetHeight;
  header.classList.add("dawly-header-pinned");
  /* Only hold the height once the header has really left the flow, otherwise the
     spacer would push the page down instead of keeping it still. The spacer keeps the
     full height of the header as the page first met it, so nothing moves when it slims. */
  if(window.getComputedStyle(header).position==="fixed"){
    sp.style.height=height+"px";
    sp.style.display="block";
  }else{
    sp.style.display="none";
  }
  pinned=true;
  syncSuggestionGap();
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
  settle();
  if(!reduce&&!typingInHeader())hide();
  if(timer)clearTimeout(timer);
  timer=setTimeout(show,400);
}
if(reduce){addStyles();settle();return;}
addStyles();
window.addEventListener("scroll",onScroll,{passive:true});
window.addEventListener("resize",function(){if(pinned){var sp=ensureSpacer();sp.style.height=(header.offsetHeight)+"px";syncSuggestionGap();}},{passive:true});
settle();
})();

/* Login entry point: link the floating-circles login page from the site header.
   The rest of the old site stays exactly as it is. */
(function(){
  try{
    var path=(location.pathname||"").toLowerCase();
    if(path.indexOf("login.html")>-1||path.indexOf("admin")>-1||path.indexOf("panel")>-1)return;
    function addLoginLink(){
      if(document.querySelector(".dawly-account-link"))return true;
      var host=document.querySelector(".head-actions")||document.querySelector("header .hrow")||document.querySelector("header .masthead-grid");
      if(!host)return false;
      if(!document.getElementById("dawly-account-link-style")){
        var st=document.createElement("style");st.id="dawly-account-link-style";
        st.textContent=".dawly-account-link{display:inline-flex;align-items:center;gap:7px;padding:9px 12px;border:1px solid #e11d2e;border-radius:10px;color:#fff!important;background:#e11d2e;font-weight:900;font-size:13px;white-space:nowrap;text-decoration:none}.dawly-account-link:hover{background:#b30f1f}";
        document.head.appendChild(st);
      }
      var a=document.createElement("a");
      a.className="dawly-account-link";
      a.href="/login.html";
      a.textContent="تسجيل الدخول";
      a.setAttribute("aria-label","تسجيل الدخول");
      var before=host.querySelector(".dawly-fav-entry,.cartbtn,.cart-button");
      if(before&&host.classList.contains("hrow"))host.insertBefore(a,before);else host.appendChild(a);
      /* Signed-in customer: show their name instead of the login label.
         The saved profile paints instantly; /me confirms it with the server. */
      function showName(customer){
        if(!customer||!customer.name)return false;
        var name=String(customer.name).trim();
        if(!name)return false;
        a.textContent="👤 "+name;
        a.setAttribute("aria-label","حسابي: "+name);
        a.title="حسابي";
        return true;
      }
      try{showName(JSON.parse(localStorage.getItem("dawly-customer-profile")||"null"));}catch(e){}
      fetch("/api/customer-auth/me",{credentials:"same-origin",headers:{"Accept":"application/json"}})
        .then(function(r){return r.ok?r.json():null;})
        .then(function(data){
          if(data&&data.customer){
            showName(data.customer);
            try{localStorage.setItem("dawly-customer-profile",JSON.stringify(data.customer));}catch(e){}
          }else if(data){
            a.textContent="تسجيل الدخول";
            a.setAttribute("aria-label","تسجيل الدخول");
            a.removeAttribute("title");
            try{localStorage.removeItem("dawly-customer-profile");}catch(e){}
          }
        })
        .catch(function(){});
      return true;
    }
    if(addLoginLink())return;
    var tries=0;
    var iv=setInterval(function(){tries++;if(addLoginLink()||tries>20)clearInterval(iv);},300);
    document.addEventListener("DOMContentLoaded",addLoginLink);
  }catch(e){}
})();
