const ALLOWED_ORIGINS = new Set(["https://aldawly-tools.github.io","https://aldawly.pages.dev","https://aldawly-website.pages.dev"]);
function headers(request){const origin=request.headers.get("Origin")||"";const h={"content-type":"application/json; charset=utf-8","cache-control":"no-store","vary":"Origin","access-control-allow-methods":"GET, POST, OPTIONS","access-control-allow-headers":"content-type, accept"};if(ALLOWED_ORIGINS.has(origin))h["access-control-allow-origin"]=origin;return h;}
function json(data,status,request){return new Response(JSON.stringify(data),{status:status||200,headers:headers(request)});}
function validDay(day){if(!/^\d{4}-\d{2}-\d{2}$/.test(day))return false;const d=new Date(day+"T00:00:00Z");return !Number.isNaN(d.getTime())&&d.toISOString().slice(0,10)===day;}
async function ensureTable(db){await db.prepare("CREATE TABLE IF NOT EXISTS traffic_sources (visitor_id TEXT NOT NULL, visit_day TEXT NOT NULL, source TEXT NOT NULL, created_at TEXT NOT NULL, PRIMARY KEY(visitor_id, visit_day))").run();await db.prepare("CREATE INDEX IF NOT EXISTS idx_traffic_sources_day ON traffic_sources(visit_day)").run();}
export async function onRequest({request,env}){
 if(request.method==="OPTIONS")return new Response(null,{status:204,headers:headers(request)});
 if(!env.VISITS_DB)return json({error:"Traffic database is unavailable."},503,request);
 const url=new URL(request.url);
 try{
  await ensureTable(env.VISITS_DB);
  if(request.method==="POST"){
   const origin=request.headers.get("Origin");if(origin){try{if(new URL(origin).origin!==url.origin)return json({error:"Forbidden"},403,request);}catch(_){return json({error:"Forbidden"},403,request);}}
   let body;try{body=await request.json();}catch(_){return json({error:"Invalid JSON"},400,request);}
   const visitorId=String(body.visitorId||""),day=String(body.day||""),source=String(body.source||"other").slice(0,40);
   if(!/^[A-Za-z0-9-]{16,80}$/.test(visitorId)||!validDay(day)||!/^[a-z0-9._-]{1,40}$/i.test(source))return json({error:"Invalid traffic source"},400,request);
   await env.VISITS_DB.prepare("INSERT OR IGNORE INTO traffic_sources(visitor_id,visit_day,source,created_at) VALUES(?,?,?,?)").bind(visitorId,day,source,new Date().toISOString()).run();
   return json({ok:true},201,request);
  }
  if(request.method==="GET"){
   const from=url.searchParams.get("from")||"",to=url.searchParams.get("to")||"";
   if(!validDay(from)||!validDay(to)||from>to)return json({error:"Invalid date range"},400,request);
   const rows=await env.VISITS_DB.prepare("SELECT source, COUNT(*) AS count FROM traffic_sources WHERE visit_day>=? AND visit_day<=? GROUP BY source ORDER BY count DESC").bind(from,to).all();
   return json({items:(rows.results||[]).map(row=>({source:String(row.source),count:Number(row.count)||0}))},200,request);
  }
  return json({error:"Method not allowed"},405,request);
 }catch(error){console.error("Traffic source API failed:",error&&error.message||error);return json({error:"تعذر حفظ أو تحميل مصادر الزيارات."},500,request);}
}
