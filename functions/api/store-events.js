function json(data,status=200){return new Response(JSON.stringify(data),{status,headers:{"content-type":"application/json; charset=utf-8","cache-control":"no-store"}});}
function validDay(day){if(!/^\\d{4}-\\d{2}-\\d{2}$/.test(day))return false;const d=new Date(day+"T00:00:00Z");return !Number.isNaN(d.getTime())&&d.toISOString().slice(0,10)===day;}
async function ensureTable(db){await db.prepare("CREATE TABLE IF NOT EXISTS store_events (id INTEGER PRIMARY KEY AUTOINCREMENT,event_type TEXT NOT NULL,visitor_id TEXT NOT NULL,day TEXT NOT NULL,product_id TEXT NOT NULL DEFAULT '',product_name TEXT NOT NULL DEFAULT '',brand TEXT NOT NULL DEFAULT '',item_count INTEGER NOT NULL DEFAULT 0,product_names TEXT NOT NULL DEFAULT '[]',created_at INTEGER NOT NULL)").run();await db.prepare("CREATE INDEX IF NOT EXISTS idx_store_events_day ON store_events(day)").run();await db.prepare("CREATE INDEX IF NOT EXISTS idx_store_events_type_day ON store_events(event_type,day)").run();}
export async function onRequest({request,env}){
 if(!env.DB)return json({error:"Events database unavailable"},503);
 const url=new URL(request.url),origin=request.headers.get("Origin");
 if(origin){try{if(new URL(origin).origin!==url.origin)return json({error:"Forbidden"},403);}catch(_){return json({error:"Forbidden"},403);}}
 try{
  await ensureTable(env.DB);
  if(request.method==="POST"){
   let body;try{body=await request.json();}catch(_){return json({error:"Invalid JSON"},400);}
   const eventType=String(body.eventType||""),visitorId=String(body.visitorId||""),day=String(body.day||"");
   if(!["add_to_cart","whatsapp_order"].includes(eventType)||!/^[A-Za-z0-9-]{16,80}$/.test(visitorId)||!validDay(day))return json({error:"Invalid event"},400);
   const productId=String(body.productId||"").slice(0,80),productName=String(body.productName||"").slice(0,180),brand=String(body.brand||"").slice(0,80);
   const itemCount=Math.max(0,Math.min(100,Math.floor(Number(body.itemCount)||0)));
   const productNames=Array.isArray(body.productNames)?body.productNames.slice(0,30).map(v=>String(v).slice(0,180)):[];
   await env.DB.prepare("INSERT INTO store_events(event_type,visitor_id,day,product_id,product_name,brand,item_count,product_names,created_at) VALUES(?,?,?,?,?,?,?,?,?)").bind(eventType,visitorId,day,productId,productName,brand,itemCount,JSON.stringify(productNames),Date.now()).run();
   return json({ok:true},201);
  }
  if(request.method==="GET"){
   const from=url.searchParams.get("from")||"",to=url.searchParams.get("to")||"";
   if(!validDay(from)||!validDay(to)||from>to)return json({error:"Invalid date range"},400);
   const result=await env.DB.prepare("SELECT event_type AS eventType,visitor_id AS visitorId,day,product_id AS productId,product_name AS productName,brand,item_count AS itemCount,product_names AS productNames FROM store_events WHERE day>=? AND day<=? ORDER BY created_at DESC LIMIT 10000").bind(from,to).all();
   return json({items:(result.results||[]).map(row=>({...row,itemCount:Number(row.itemCount)||0,productNames:(()=>{try{return JSON.parse(row.productNames||"[]")}catch(_){return []}})()}))});
  }
  return json({error:"Method not allowed"},405);
 }catch(error){console.error("Store events API failed:",error&&error.message||error);return json({error:"تعذر حفظ أو تحميل أحداث المتجر."},500);}
}
