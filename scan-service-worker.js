const CACHE="dawly-scanner-v1";
const CORE=["/scan.html","/scan-manifest.json","/firebase-config.js","/assets/app-icon-192.png","/assets/app-icon-512.png"];
self.addEventListener("install",e=>e.waitUntil(caches.open(CACHE).then(c=>c.addAll(CORE)).then(()=>self.skipWaiting())));
self.addEventListener("activate",e=>e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith("dawly-scanner-")&&k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim())));
self.addEventListener("fetch",e=>{
 const r=e.request,u=new URL(r.url);
 if(r.method!=="GET"||u.origin!==self.location.origin)return;
 if(u.pathname==="/firebase-config.js")return;
 e.respondWith(fetch(r).then(res=>{if(res.ok)caches.open(CACHE).then(c=>c.put(r,res.clone()));return res;}).catch(async()=>{const hit=await caches.match(r);if(hit)return hit;if(r.mode==="navigate")return (await caches.match("/scan.html"))||Response.error();return Response.error();}));
});