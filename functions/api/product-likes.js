function json(data,status=200){return new Response(JSON.stringify(data),{status,headers:{"content-type":"application/json; charset=utf-8","cache-control":"no-store"}});}
function validId(value){return /^[a-zA-Z0-9_-]{1,80}$/.test(String(value||""));}
function validVisitor(value){return /^[a-zA-Z0-9_-]{16,100}$/.test(String(value||""));}
async function ensureTable(db){await db.prepare("CREATE TABLE IF NOT EXISTS product_likes (product_id TEXT NOT NULL, visitor_id TEXT NOT NULL, created_at INTEGER NOT NULL, PRIMARY KEY (product_id, visitor_id))").run();}
async function result(db,productId,visitorId){
  const [count,mine]=await Promise.all([
    db.prepare("SELECT COUNT(*) AS total FROM product_likes WHERE product_id = ?").bind(productId).first(),
    db.prepare("SELECT 1 AS liked FROM product_likes WHERE product_id = ? AND visitor_id = ?").bind(productId,visitorId).first()
  ]);
  return {productId,total:Number(count&&count.total)||0,liked:!!mine};
}
export async function onRequest(context){
  const {request,env}=context;if(!env.DB)return json({error:"Likes database is unavailable"},503);
  const url=new URL(request.url);
  const origin=request.headers.get("Origin");
  if(origin){try{if(new URL(origin).origin!==url.origin)return json({error:"Forbidden"},403);}catch(_){return json({error:"Forbidden"},403);}}
  try{
    await ensureTable(env.DB);
    if(request.method==="GET"){
      const productId=url.searchParams.get("productId")||"",visitorId=url.searchParams.get("visitorId")||"";
      if(!validId(productId)||!validVisitor(visitorId))return json({error:"Invalid product or visitor id"},400);
      return json(await result(env.DB,productId,visitorId));
    }
    if(request.method==="POST"){
      let body;try{body=await request.json();}catch(_){return json({error:"Invalid JSON"},400);}
      const productId=String(body.productId||""),visitorId=String(body.visitorId||"");
      if(!validId(productId)||!validVisitor(visitorId)||typeof body.liked!=="boolean")return json({error:"Invalid request"},400);
      if(body.liked)await env.DB.prepare("INSERT OR IGNORE INTO product_likes (product_id,visitor_id,created_at) VALUES (?,?,?)").bind(productId,visitorId,Date.now()).run();
      else await env.DB.prepare("DELETE FROM product_likes WHERE product_id = ? AND visitor_id = ?").bind(productId,visitorId).run();
      return json(await result(env.DB,productId,visitorId));
    }
    return json({error:"Method not allowed"},405);
  }catch(error){console.error("Product likes API failed",error&&error.message||error);return json({error:"تعذر تحميل أو تحديث الإعجابات."},500);}
}