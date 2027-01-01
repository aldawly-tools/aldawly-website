/* Anonymous traffic and product-view analytics. Admin accounts are excluded before any write. */
import { initializeApp, getApps } from "https://www.gstatic.com/firebasejs/13.2.0/firebase-app.js";
import { getAuth, onAuthStateChanged } from "https://www.gstatic.com/firebasejs/13.2.0/firebase-auth.js";

(async function trackStoreTraffic(){
 try {
  if(window.__aldawlyAnalyticsExcluded)return;
  /* The device mark from الأرقام: this phone or laptop is his, so nothing it opens is counted. */
  try { if(localStorage.getItem("dawly_hide_my_visits_v1")==="1")return; } catch(error) {}
  if(!window.DAWLY_FIREBASE_CONFIG)return;
  const app=getApps().length?getApps()[0]:initializeApp(window.DAWLY_FIREBASE_CONFIG);
  const auth=getAuth(app);
  const ADMIN_EMAILS=new Set(["elgoharemahmoud@gmail.com","ahmedelgohare90@gmail.com"].map(v=>v.toLowerCase()));

  // Wait for Firebase to restore the session. If auth cannot be checked, fail closed:
  // do not record a visit or product view because this could be an admin session.
  const authState=await new Promise(resolve=>{
   let unsubscribe=()=>{};
   try {
    unsubscribe=onAuthStateChanged(auth,user=>{unsubscribe();resolve({ok:true,user});},()=>{unsubscribe();resolve({ok:false,user:null});});
   } catch(error) { resolve({ok:false,user:null}); }
  });
  if(!authState.ok)return;
  const user=authState.user;
  if(user && ADMIN_EMAILS.has(String(user.email||"").trim().toLowerCase())){
   /* His own browser is not a visitor: mark it for the server, then write nothing. */
   try{const t=await user.getIdToken();fetch("/api/admin/owner-device",{method:"POST",headers:{accept:"application/json",authorization:"Bearer "+t},cache:"no-store"}).catch(()=>{});}catch(e){}
   return;
  }

  const params=new URLSearchParams(location.search);
  const cairoParts=new Intl.DateTimeFormat("en-CA",{timeZone:"Africa/Cairo",year:"numeric",month:"2-digit",day:"2-digit"}).formatToParts(new Date());
  const part=type=>cairoParts.find(item=>item.type===type).value;
  const day=part("year")+"-"+part("month")+"-"+part("day");
  let visitorId="";
  try{visitorId=localStorage.getItem("aldawly_visitor_id")||"";}catch(e){}
  if(!visitorId){
   visitorId=crypto.randomUUID?crypto.randomUUID():"v-"+Math.random().toString(36).slice(2)+Date.now().toString(36);
   try{localStorage.setItem("aldawly_visitor_id",visitorId);}catch(e){}
  }

  // The dedicated visitor-counter script owns siteVisits creation. Avoid a duplicate
  // setDoc here because Firestore rules intentionally reject updates to daily records.

  /* Every real source gets its own name, and an unknown one keeps its host so it can be named
     later instead of disappearing into «أخرى». An empty referrer is a direct visit. */
  const NAMED_HOSTS=[
   ["google",/(^|\.)google\.[a-z]{2,}(\.[a-z]{2,})?$/],
   ["bing",/(^|\.)bing\.com$/],
   ["youtube",/(^|\.)youtube\.com$|(^|\.)youtu\.be$|(^|\.)youtube-nocookie\.com$/],
   ["chatgpt",/(^|\.)chatgpt\.com$|(^|\.)openai\.com$|(^|\.)chat\.openai\.com$/],
   ["facebook",/(^|\.)facebook\.com$|(^|\.)fb\.com$|(^|\.)fb\.me$|(^|\.)messenger\.com$/],
   ["instagram",/(^|\.)instagram\.com$|(^|\.)cdninstagram\.com$/],
   ["whatsapp",/(^|\.)wa\.me$|(^|\.)whatsapp\.com$|(^|\.)whatsapp\.net$/],
   ["tiktok",/(^|\.)tiktok\.com$/]
  ];
  const NAMED_TAGS=[
   ["chatgpt",/chatgpt|openai/],["bing",/bing/],["youtube",/youtube|yt/],
   ["facebook",/facebook|fb|messenger/],["instagram",/instagram|ig/],
   ["whatsapp",/whatsapp|wa/],["tiktok",/tiktok/],["google",/google|adwords|gads/]
  ];
  const hostName=host=>{
   const clean=String(host||"").replace(/^www\./,"").toLowerCase().slice(0,40);
   for(const [name,re] of NAMED_HOSTS){ if(re.test(clean)) return name; }
   /* «other.<host>» keeps the unknown host visible in the stored data, so it can be named. */
   const safe=clean.replace(/[^a-z0-9.-]/g,"").slice(0,28);
   return safe?("other."+safe):"other";
  };
  const rawSource=String(params.get("utm_source")||document.referrer||"").trim().toLowerCase();
  let source="direct";
  if(params.get("utm_source")){
   const tag=String(params.get("utm_source")).trim().toLowerCase();
   for(const [name,re] of NAMED_TAGS){ if(re.test(tag)){ source=name; break; } }
   if(source==="direct"){
    const safe=tag.replace(/[^a-z0-9.-]/g,"").slice(0,28);
    source=safe?("other."+safe):"other";
   }
  }else if(rawSource){
   try{ source=hostName(new URL(rawSource).hostname); }catch(e){ source="direct"; }
  }
  const sourceFlag="aldawly_source_logged_"+day;
  let sourceAlreadyLogged=false;
  try{sourceAlreadyLogged=localStorage.getItem(sourceFlag)==="1";}catch(e){}
  if(!sourceAlreadyLogged){
   fetch("/api/traffic-source",{
    method:"POST",
    headers:{"content-type":"application/json","accept":"application/json"},
    cache:"no-store",
    body:JSON.stringify({visitorId,day,source})
   }).then(response=>{
    if(!response.ok)throw new Error("HTTP "+response.status);
    try{localStorage.setItem(sourceFlag,"1");}catch(e){}
   }).catch(error=>console.warn("Traffic source tracking:",error));
  }

  const isProductPage=/(?:^|\/)product(?:\.html)?\/?$/i.test(location.pathname);
  const productId=isProductPage?params.get("id"):"";
  const id=String(productId||"").replace(/[^a-zA-Z0-9_-]/g,"").slice(0,80);
  if(id){
   // Product views are recorded by the Cloudflare API in D1. The admin exclusion above
   // runs before this request, so store-owner sessions are never counted.
   const viewFlag="aldawly_product_view_api_"+day+"_"+id;
   let alreadyViewed=false;
   try{alreadyViewed=localStorage.getItem(viewFlag)==="1";}catch(e){}
   if(!alreadyViewed){
    fetch("/api/product-view-count",{
     method:"POST",
     headers:{"content-type":"application/json","accept":"application/json"},
     cache:"no-store",
     body:JSON.stringify({visitorId,productId:id})
    }).then(response=>{
     if(!response.ok)throw new Error("HTTP "+response.status);
     try{localStorage.setItem(viewFlag,"1");}catch(e){}
    }).catch(error=>console.warn("Product view tracking:",error));
   }
  }
 }catch(error){console.warn("Analytics tracker unavailable:",error);}
})();