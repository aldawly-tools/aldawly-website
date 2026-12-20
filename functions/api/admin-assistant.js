const PROJECT_ID = "wurth-29a1b";
const ALLOWED_EMAILS = new Set([
  "elgoharemahmoud@gmail.com",
  "ahmedelgohare90@gmail.com"
]);
const ALLOWED_ORIGINS = new Set([
  "https://aldawly.pages.dev", "https://aldawly-website.pages.dev",
  "https://aldawlytools.com.eg",
  "https://www.aldawlytools.com.eg"
]);
const GOOGLE_KEYS_URL = "https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com";
const recentRequests = new Map();

function json(data, status = 200, origin = "") {
  const headers = { "content-type": "application/json; charset=utf-8", "cache-control": "no-store", "vary": "Origin" };
  if (origin && ALLOWED_ORIGINS.has(origin)) {
    headers["access-control-allow-origin"] = origin;
    headers["access-control-allow-headers"] = "Authorization, Content-Type";
    headers["access-control-allow-methods"] = "POST, OPTIONS";
  }
  return new Response(JSON.stringify(data), { status, headers });
}
function clean(value, max) { return String(value == null ? "" : value).slice(0, max); }
function normalize(value) {
  return String(value || "").toLowerCase().normalize("NFKD")
    .replace(/[\\u064B-\\u065F\\u0670]/g, "").replace(/[أإآ]/g, "ا").replace(/ة/g, "ه")
    .replace(/ى/g, "ي").replace(/[^\\p{L}\\p{N}]+/gu, " ").trim();
}
const CATEGORY_RULES = [
  ["أدوات القياس","أجهزة القياس الكهربائية",["ملتيميتر","multimeter","افوميتر","clamp meter","كلامب ميتر","voltage tester","insulation tester","جهاز قياس كهرباء"]],
  ["أدوات القياس","أجهزة قياس الأبعاد الدقيقة",["بوكليز","قدم ورنيه","caliper","micrometer","ميكرومتر","قياس قطر"]],
  ["أدوات القياس","أجهزة القياس بالليزر",["ليزر","متر ليزر","laser distance","laser level","ميزان ليزر"]],
  ["أدوات القياس","أجهزة قياس الحرارة والضغط",["thermometer","ترمومتر","thermal camera","مانومتر","pressure gauge","infrared thermometer"]],
  ["أدوات القياس","أجهزة قياس متنوعة",["شريط قياس","متر قياس","tape measure","measuring tape"]],
  ["العدد اليدوية","مفاتيح وأدوات ربط",["مفتاح ربط","مفتاح عزم","مفتاح تورك","مفتاح انجليزي","مفتاح بلدي","مفتاح نجمه","مفتاح لقمه","مفتاح سداسي","allen key","hex key","torque wrench","wrench","spanner","socket wrench","ratchet","سوكت","لقمه ربط"]],
  ["العدد اليدوية","مفكات وأدوات شد",["مفك","screwdriver","مفك صليبه","مفك عاده","مفك عزم","torque screwdriver","bit holder"]],
  ["العدد اليدوية","بنس وقواطع وكماشات",["زراديه","بنسة","كماشه","pliers","قصافه","قطاعه","cutter","wire stripper","crimping tool","كماشه كبس"]],
  ["العدد اليدوية","مطارق ومناشير يدوية",["شاكوش","مطرقه يدويه","hammer","hand saw","منشار يدوي","ازميل","عتله","مبرد يدوي"]],
  ["العدد اليدوية","أطقم عدد يدوية",["طقم عده","طقم مفاتيح","طقم سوكت","طقم لقم","tool set","socket set"]],
  ["العدد الكهربائية","مثاقب ومفكات كهربائية",["شنيور","دريل","drill","impact driver","مفك كهربائي","impact wrench"]],
  ["العدد الكهربائية","معدات التكسير والتخريم",["هيلتي","rotary hammer","demolition hammer","مطرقه تكسير","breaker hammer","sds max hammer"]],
  ["العدد الكهربائية","صواريخ وجلخ وقطع",["صاروخ","جلخ","angle grinder","grinder","cut off machine","ماكينه قطع"]],
  ["العدد الكهربائية","مناشير كهربائية",["circular saw","jigsaw","منشار كهربائي","منشار دائري","منشار اركت","reciprocating saw"]],
  ["العدد الكهربائية","صنفرة وتلميع كهربائي",["sander","صنفره كهربائيه","polisher","ماكينه تلميع"]],
  ["العدد الهوائية","دباسات ومسدسات هواء",["دباسه هواء","مسدس مسامير هواء","مسدس دبابيس","pneumatic stapler","air stapler","nail gun","دباسه مسامير"]],
  ["العدد الهوائية","عدد هوائية أخرى",["مفتاح هواء","air impact wrench","air ratchet","صاروخ هواء","air grinder","pneumatic tool"]],
  ["مستلزمات العدد والورش","بنط وريش تخريم",["بنطه","بنط","ريشه تخريم","ريشة تخريم","طقم بنط","drill bit","masonry bit","sds plus","sds max","hole saw","core bit"]],
  ["مستلزمات العدد والورش","لقم ومستلزمات ربط",["مفك بت","screw bit","bit set","torx bit","socket bit","وصله لقمه"]],
  ["مستلزمات العدد والورش","أقراص قطع وتجليخ وصنفرة",["قرص قطع","قرص تجليخ","cutting disc","grinding disc","flap disc","صنفرة"]],
  ["مستلزمات العدد والورش","مسامير ودبابيس ومواد تثبيت",["دبوس","دبابيس","مسمار","مسامير","staple","nail","fastener"]],
  ["مستلزمات العدد والورش","برشام ومستلزمات تثبيت",["برشام","ريفته","rivet","riveter","gesipa"]],
  ["مستلزمات العدد والورش","زيوت وشحوم ومواد كيميائية",["زيت","شحمه","grease","lubricant","منظف","cleaner","spray"]],
  ["مستلزمات العدد والورش","تجهيزات ومستلزمات الورش",["منضده","ترولي","عربه عده","workshop","tool cabinet","خزانه عده"]],
  ["السلامة المهنية","معدات الوقاية الشخصية",["نظاره حمايه","خوذه","قفاز","كمامه","safety glasses","helmet","gloves","ppe"]],
  ["السلامة المهنية","ملابس وأحذية السلامة",["حذاء سيفتي","جزمه سيفتي","safety shoes","safety boot","ملابس سلامه"]]
];
function classify(item) {
  const hay = normalize([item.name,item.brand,item.description,item.specifications].join(" "));
  const matches = CATEGORY_RULES.map(([group,category,terms]) => ({
    group, category, score: terms.reduce((n,term) => n + (hay.includes(normalize(term)) ? Math.max(1, normalize(term).length) : 0),0)
  })).filter(x=>x.score>0).sort((a,b)=>b.score-a.score);
  if (!matches.length || (matches[1] && matches[0].score === matches[1].score))
    return {index:item.index,group:"",category:"",confidence:"ضعيفة",reason:"الاسم والوصف لا يحتويان على علامة كافية لتحديد الاستخدام بدقة؛ يلزم مراجعة المنتج."};
  return {index:item.index,group:matches[0].group,category:matches[0].category,confidence:matches[0].score>=12?"مرتفعة":"متوسطة",reason:"تم الاستدلال من كلمات الاسم والوصف والمواصفات المطابقة لقواعد تصنيف العدد."};
}
export async function onRequest(context) {
  const request=context.request, origin=request.headers.get("Origin")||"";
  if(request.method==="OPTIONS"){
    if(!ALLOWED_ORIGINS.has(origin)) return new Response(null,{status:403});
    return new Response(null,{status:204,headers:{"access-control-allow-origin":origin,"access-control-allow-headers":"Authorization, Content-Type","access-control-allow-methods":"POST, OPTIONS","access-control-max-age":"86400","vary":"Origin"}});
  }
  if(request.method!=="POST") return json({error:"الطلب غير مدعوم."},405,origin);
  if(!ALLOWED_ORIGINS.has(origin)) return json({error:"مصدر الطلب غير مسموح."},403,origin);
  const match=(request.headers.get("Authorization")||"").match(/^Bearer\\s+(.+)$/i);
  if(!match) return json({error:"سجّل الدخول بحساب الإدارة أولًا."},401,origin);
  let claims;
  try{claims=await verifyFirebaseToken(match[1]);}
  catch(error){const denied=error&&error.message==="not-admin";return json({error:denied?"هذا الحساب غير مصرح له باستخدام مساعد الإدارة.":"انتهت جلسة الدخول أو تعذر التحقق منها. سجّل الدخول مرة أخرى."},denied?403:401,origin);}
  const uid=String(claims.sub),now=Date.now(),last=recentRequests.get(uid)||0;
  if(now-last<1200)return json({error:"انتظر لحظة قبل إرسال طلب آخر."},429,origin);
  recentRequests.set(uid,now);
  try{
    const length=Number(request.headers.get("content-length")||0);
    if(length>65000)return json({error:"الرسالة أكبر من الحد المسموح."},413,origin);
    const body=await request.json();
    if(body&&body.action==="classify-products"){
      const items=Array.isArray(body.items)?body.items.slice(0,30).map((p,i)=>({index:Number.isInteger(p&&p.index)?p.index:i,name:clean(p&&p.name,180),brand:clean(p&&p.brand,80),description:clean(p&&p.description,900),specifications:clean(p&&p.specifications,900)})):[];
      if(!items.length)return json({error:"لا توجد منتجات للفحص."},400,origin);
      return json({results:items.map(classify)},200,origin);
    }
    const message=clean(body&&body.message,4000).trim();
    if(!message)return json({error:"اكتب رسالتك أولًا."},400,origin);
    const catalog=Array.isArray(body.catalog)?body.catalog.slice(0,150).map(p=>({name:clean(p&&p.name,120),brand:clean(p&&p.brand,60),category:clean(p&&p.category,100),price:clean(p&&p.price,30)})):[];
    const q=normalize(message),words=q.split(" ").filter(w=>w.length>1);
    const found=catalog.map(p=>({...p,score:words.reduce((n,w)=>n+(normalize([p.name,p.brand,p.category].join(" ")).includes(w)?1:0),0)})).filter(p=>p.score>0).sort((a,b)=>b.score-a.score).slice(0,6);
    let reply;
    if(found.length){
      reply="وجدت المنتجات الأقرب لسؤالك في كتالوج الدولي:\\n"+found.map((p,i)=>(i+1)+". "+p.name+" — "+p.brand+" — "+p.category+(p.price?" — "+p.price:"")).join("\\n")+"\\n\\nهذه مطابقة بحث بالاسم والبيانات المسجلة؛ راجع صفحة المنتج لتأكيد المواصفات والتوفر.";
    }else if(/تصنيف|قسم|منتج|العدد|اداه|ادوات/.test(q)){
      reply="أقدر أساعدك في مراجعة تصنيف المنتج وبياناته. اكتب اسم المنتج كاملًا مع وصف استخدامه أو موديله. التصنيف المحلي يعتمد على كلمات الاسم والوصف، وإذا كانت البيانات غير كافية سأوصي بالمراجعة بدل التخمين.";
    }else if(/وصف|صياغه|اكتب/.test(q)){
      reply="أرسل اسم المنتج والماركة والموديل والمقاسات والاستخدام، وسأجهز لك وصفًا منظمًا اعتمادًا على المعلومات التي تقدمها دون اختراع مواصفات.";
    }else if(/سعر|متوفر|مخزون|كميه/.test(q)){
      reply="أستطيع عرض ما هو مسجل في كتالوج الإدارة فقط. اكتب اسم المنتج، وتأكد من صفحة المنتج أو المخزون قبل تأكيد السعر والتوفر للعميل.";
    }else{
      reply="مساعد الدولي المحلي يعمل بدون اشتراك أو مفتاح API مدفوع. أستطيع البحث في الكتالوج ومساعدتك في تنظيم أوصاف وتصنيفات العدد. اكتب اسم المنتج أو سؤالك بتفاصيل أكثر، وسأجيب من البيانات المتاحة دون افتراض مواصفات غير مؤكدة.";
    }
    return json({reply},200,origin);
  }catch(error){
    console.error("Dawly local admin assistant failed:",error&&error.message||error);
    return json({error:"حدث خطأ أثناء تشغيل المساعد المحلي. حاول مرة أخرى."},500,origin);
  }
}
