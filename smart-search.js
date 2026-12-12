/* prices: one shared rule, see price-format.js - whole pounds, no fractions */
var DP = window.DawlyPrice || { money: function (n, l) { return new Intl.NumberFormat(l || "en-US", { maximumFractionDigits: 0 }).format(Math.round(Number(n) || 0)); }, after: function (b, p) { var q = Math.max(0, Math.min(90, Number(p) || 0)); return q ? Math.round(Number(b) * (1 - q / 100)) : Number(b); } };
/* Dawly Smart Search — suggestions over the existing live catalog; does not replace store.js filtering. */
(function () {
  "use strict";
  var input = document.getElementById("searchInput");
  var form = document.getElementById("searchForm");
  if (!input || !form || input.dataset.smartSearchReady === "1") return;
  input.dataset.smartSearchReady = "1";
  var products = Array.isArray(window.DAWLY_PRODUCTS) ? window.DAWLY_PRODUCTS : [];
  var searchIndex = [];
  var activeIndex = -1;
  var panel = document.createElement("div");
  panel.className = "dawly-search-suggestions";
  panel.id = "dawlySearchSuggestions";
  panel.setAttribute("role", "listbox");
  panel.setAttribute("aria-label", "اقتراحات المنتجات");
  panel.hidden = true;
  form.classList.add("dawly-search-enhanced");
  form.style.setProperty("overflow", "visible", "important");
  form.appendChild(panel);
  input.setAttribute("autocomplete", "off");
  input.setAttribute("aria-autocomplete", "list");
  input.setAttribute("aria-controls", panel.id);
  input.setAttribute("aria-expanded", "false");

  var style = document.createElement("style");
  style.textContent = `
    .dawly-search-enhanced{position:relative!important;z-index:10030!important;overflow:visible!important;flex-shrink:0}
    .dawly-search-suggestions{position:absolute!important;top:calc(100% + 8px);left:0;right:0;width:100%;box-sizing:border-box;z-index:10040;max-height:min(66vh,430px);overflow:auto;background:#fff;border:1px solid #e2e7ec;border-radius:15px;box-shadow:0 16px 42px rgba(20,32,45,.18);padding:7px;direction:rtl}
    .dawly-search-suggestions[hidden]{display:none!important}
    .dawly-search-suggestion{display:flex;align-items:center;gap:11px;width:100%;padding:10px;border:0;border-radius:10px;background:#fff;text-align:right;color:#202a35;cursor:pointer}
    .search-form .dawly-search-suggestion{display:flex!important;position:relative!important;align-items:center!important;justify-content:flex-start!important;gap:11px!important;width:100%!important;min-width:0!important;max-width:none!important;height:auto!important;min-height:68px!important;flex:0 0 auto!important;padding:10px!important;border:0!important;border-radius:10px!important;background:#fff!important;color:#202a35!important;box-shadow:none!important;text-align:right!important;white-space:normal!important;}
    .search-form .dawly-search-suggestion:hover,.search-form .dawly-search-suggestion[aria-selected="true"]{background:#fff1f2!important}
    .dawly-search-thumb{flex:0 0 56px!important;width:56px!important;height:56px!important}
    .dawly-search-copy{flex:1 1 auto!important;width:auto!important;min-width:0!important;text-align:right!important}
    .dawly-search-name,.dawly-search-meta{display:block!important;width:100%!important;white-space:normal!important;color:#202a35!important}
    .dawly-search-meta{color:#77818c!important}
    .dawly-search-suggestion:hover,.dawly-search-suggestion[aria-selected="true"]{background:#fff1f2}
    .dawly-search-thumb{width:48px;height:48px;flex:0 0 48px;border:1px solid #edf0f3;border-radius:9px;background:#f7f8fa;display:grid;place-items:center;overflow:hidden;font-size:23px}
    .dawly-search-thumb img{width:100%;height:100%;object-fit:contain}
    .dawly-search-copy{min-width:0;display:flex;flex-direction:column;gap:3px}
    .dawly-search-name{font-size:13px;font-weight:900;line-height:1.55;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}
    .dawly-search-meta{font-size:11px;color:#77818c}
    .dawly-search-empty{padding:14px 12px;color:#6d7782;font-size:13px;line-height:1.8}
    .dawly-search-footer{padding:8px 11px 5px;border-top:1px solid #f0f2f4;color:#8a929b;font-size:11px}
    @media(max-width:820px){.dawly-search-suggestions{max-height:58vh}}
    /* The header icon-button rule in quick-shop.css (#v3root .masthead .search-form button)
       also matched these result rows and crushed them to 22px. Keep the list layout. */
    #v3root .masthead .search-form .dawly-search-suggestions,
    #v3root .search-form .dawly-search-suggestions{width:100%!important;max-width:100%!important;box-sizing:border-box!important}
    #v3root .masthead .search-form .dawly-search-suggestions .dawly-search-suggestion,
    #v3root .search-form .dawly-search-suggestions .dawly-search-suggestion,
    .dawly-search-suggestions .dawly-search-suggestion{display:flex!important;align-items:center!important;justify-content:flex-start!important;width:100%!important;max-width:100%!important;min-width:0!important;height:auto!important;min-height:64px!important;padding:10px!important;margin:0!important;border:0!important;border-radius:10px!important;background:#fff!important;color:#202a35!important;box-shadow:none!important;text-align:right!important;white-space:normal!important;cursor:pointer!important;box-sizing:border-box!important;position:relative!important;flex:0 0 auto!important;gap:11px!important}
    #v3root .masthead .search-form .dawly-search-suggestions .dawly-search-thumb,
    #v3root .search-form .dawly-search-suggestions .dawly-search-thumb{flex:0 0 56px!important;width:56px!important;min-width:56px!important;height:56px!important;display:grid!important;place-items:center!important;overflow:hidden!important}
    #v3root .masthead .search-form .dawly-search-suggestions .dawly-search-copy,
    #v3root .search-form .dawly-search-suggestions .dawly-search-copy{flex:1 1 auto!important;width:auto!important;min-width:0!important;display:flex!important;flex-direction:column!important;gap:4px!important;text-align:right!important;overflow:hidden!important}
    #v3root .masthead .search-form .dawly-search-suggestions .dawly-search-name,
    #v3root .search-form .dawly-search-suggestions .dawly-search-name{display:-webkit-box!important;-webkit-line-clamp:2!important;-webkit-box-orient:vertical!important;overflow:hidden!important;font-size:13px!important;font-weight:900!important;line-height:1.5!important;color:#202a35!important;white-space:normal!important;overflow-wrap:anywhere!important;width:auto!important}
    #v3root .masthead .search-form .dawly-search-suggestions .dawly-search-meta,
    #v3root .search-form .dawly-search-suggestions .dawly-search-meta{font-size:11px!important;line-height:1.5!important;color:#77818c!important;white-space:normal!important;width:auto!important}
    .dawly-search-meta strong{font-weight:900!important;color:#202a35!important;font-size:12px!important}
    .dawly-search-meta del{color:#98a1ab!important;font-weight:700!important;text-decoration:line-through!important;font-size:10.5px!important}
    .dawly-search-chip{display:inline-block!important;padding:1px 6px!important;border-radius:20px!important;background:#fdeceb!important;color:#d71920!important;font-style:normal!important;font-weight:800!important;font-size:10px!important;white-space:nowrap!important}
  `;
  document.head.appendChild(style);

  function norm(value) {
    return String(value == null ? "" : value).toLocaleLowerCase("ar").normalize("NFD")
      .replace(/[ً-ٰٟـ]/g, "")
      .replace(/[أإآٱ]/g, "ا").replace(/ى/g, "ي").replace(/ة/g, "ه")
      .replace(/[٠-٩]/g, function(d){return String("٠١٢٣٤٥٦٧٨٩".indexOf(d));})
      .replace(/[۰-۹]/g, function(d){return String("۰۱۲۳۴۵۶۷۸۹".indexOf(d));})
      .replace(/[^\p{L}\p{N}]+/gu, " ").trim().replace(/\s+/g, " ");
  }
  function esc(value) {
    return String(value == null ? "" : value).replace(/[&<>"']/g,function(c){
      return {"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c];
    });
  }

  function parsePrice(value) {
    var text = String(value == null ? "" : value).trim();
    if (!text) return null;
    text = text
      .replace(/[٠-٩]/g, function (d) { return String("٠١٢٣٤٥٦٧٨٩".indexOf(d)); })
      .replace(/[۰-۹]/g, function (d) { return String("۰۱۲۳۴۵۶۷۸۹".indexOf(d)); })
      .replace(/(?:جنيه(?:\s*مصري)?|ج\.?م\.?|ج\.?|EGP|LE)/gi, "")
      .replace(/[\s,،٬]/g, "");
    if (!/^\d+(?:\.\d+)?$/.test(text)) return null;
    var amount = Number(text);
    return Number.isFinite(amount) && amount > 0 ? amount : null;
  }
  function money(amount) {
    return "EGP " + DP.money(amount, "en-US");
  }
  function productPricing(item) {
    var base = parsePrice(item && item.price);
    var now = Date.now();
    var bulkStart = item && item.bulkDiscountStartsAt ? Date.parse(item.bulkDiscountStartsAt) : NaN;
    var bulkEnd = item && item.bulkDiscountEndsAt ? Date.parse(item.bulkDiscountEndsAt) : NaN;
    var hasBulkSchedule = !!(item && item.bulkDiscountStartsAt && item.bulkDiscountEndsAt);
    var bulkNotStarted = hasBulkSchedule && (!Number.isFinite(bulkStart) || now < bulkStart);
    var bulkExpired = hasBulkSchedule && (!Number.isFinite(bulkEnd) || now >= bulkEnd);
    var timerEnabled = item && item.offerTimerEnabled === true;
    var offerEnd = timerEnabled ? Date.parse(item.offerEndsAt || "") : NaN;
    var offerExpired = timerEnabled && (!Number.isFinite(offerEnd) || offerEnd <= now);
    var percent = (bulkNotStarted || bulkExpired || offerExpired) ? 0 : Math.max(0, Math.min(90, Number(item && item.discountPercent) || 0));
    var current = base === null ? null : (percent ? DP.after(base, percent) : base);
    return {base: base, current: current, percent: percent};
  }
  function priceMarkup(item) {
    var pricing = productPricing(item);
    if (pricing.current === null) {
      var raw = String(item && item.price != null ? item.price : "").trim();
      return esc(raw || "السعر عند التواصل");
    }
    if (!pricing.percent) return esc(money(pricing.current));
    return '<strong>' + esc(money(pricing.current)) + '</strong> <del>' + esc(money(pricing.base)) + '</del> <em class="dawly-search-chip">خصم ' + pricing.percent + '%</em>';
  }
  // Common Arabic/English tool-name equivalents. These are search-only aliases;
  // the product's displayed name and stored data remain unchanged.
  var bilingualGroups = [
    ["بنطه","بنط","drill bit","drill bits","twist drill"],
    ["شنيور","دريل","drill","power drill"],
    ["مفك","مفكات","screwdriver","screw driver"],
    ["كماشه","كماشات","زراديه","pliers"],
    ["لقمه","لقم","socket","sockets"],
    ["شاكوش","مطرقه","hammer"],
    ["منشار","saw"],
    ["صاروخ","جلاخه","angle grinder","grinder"],
    ["اسطوانه قطع","قرص قطع","cutting disc","cut off wheel"],
    ["متر قياس","شريط قياس","tape measure","measuring tape"],
    ["مفتاح انجليزي","مفتاح فرنساوي","adjustable wrench","adjustable spanner"],
    ["مفتاح ربط","مفتاح","wrench","spanner"],
    ["بنسة","كماشه","combination pliers"],
    ["صنفرة","ورق صنفره","sandpaper","sanding paper"],
    ["هيلتي","هامر","rotary hammer","hammer drill"],
    ["نظاره حمايه","نظارات امان","safety glasses","protective eyewear"],
    ["جوانتي","قفاز","قفازات","work gloves","safety gloves"],
    ["شنطه عدد","صندوق عدة","صندوق عدد","toolbox","tool box"],
    ["مفتاح الن","مفتاح سداسي","مفتاح الين","allen key","hex key","hex wrench"],
    ["مفتاح صدمات","مفتاح هواء","impact wrench","pneumatic wrench"],
    ["مفك صدمات","مفك كهربائي","impact driver","electric screwdriver"],
    ["شنيور لاسلكي","شنيور بطاريه","cordless drill","battery drill"],
    ["قدمه ورنيه","قدمة قياس","vernier caliper","caliper"],
    ["ميكرومتر","micrometer"],
    ["منجله","ملزمه","bench vise","bench vice"],
    ["كمبروسر","ضاغط هواء","air compressor","compressor"],
    ["مسدس شحم","شحم","grease gun"],
    ["ماكينه لحام","جهاز لحام","welding machine","welder"],
    ["ريشه تخريم","بنطه خرسانه","masonry drill bit","concrete drill bit"],
    ["صاروخ تجليخ","قرص تجليخ","grinding disc","grinding wheel"],
    ["طقم مفاتيح","طقم لقم","socket set","wrench set","spanner set"],
    ["مفك صليبه","مفك عاده","phillips screwdriver","flathead screwdriver"]
  ].map(function(group){return group.map(norm);});
  function expandBilingual(value) {
    var base=norm(value), padded=" "+base+" ", aliases=[];
    bilingualGroups.forEach(function(group){
      if(group.some(function(term){return term&&padded.includes(" "+term+" ");})){
        aliases=aliases.concat(group);
      }
    });
    return norm([base].concat(aliases).join(" "));
  }
  function buildSearchIndex(list) {
    searchIndex = (Array.isArray(list) ? list : []).map(function(p) {
      if(p.hiddenFromStore===true)return null;
      var name=norm(p.name), brand=norm(p.brand||p.brandName||p.manufacturer);
      var code=norm([p.sku,p.code,p.barcode,p.barCode,p.ean,p.ean13,p.gtin,p.upc,p.model,p.partNumber,p.id].join(" "));
      var category=norm(p.cat), details=norm([p.desc,p.specs].join(" "));
      var hay=norm([p.name,p.brand,p.brandName,p.manufacturer,p.cat,p.desc,p.specs,p.sku,p.code,p.barcode,p.barCode,p.ean,p.ean13,p.gtin,p.upc,p.model,p.partNumber,p.id].join(" "));
      var bilingual=expandBilingual(hay);
      return {p:p,name:name,brand:brand,code:code,category:category,details:details,bilingual:bilingual,hay:hay};
    }).filter(function(entry){return entry&&entry.hay;});
  }
  function editDistanceWithin(a,b,limit) {
    if(Math.abs(a.length-b.length)>limit)return limit+1;
    var prev=new Array(b.length+1), curr=new Array(b.length+1);
    for(var j=0;j<=b.length;j++)prev[j]=j;
    for(var i=1;i<=a.length;i++){
      curr[0]=i; var rowMin=i;
      for(var k=1;k<=b.length;k++){
        curr[k]=Math.min(curr[k-1]+1,prev[k]+1,prev[k-1]+(a.charAt(i-1)===b.charAt(k-1)?0:1));
        if(curr[k]<rowMin)rowMin=curr[k];
      }
      if(rowMin>limit)return limit+1;
      var swap=prev;prev=curr;curr=swap;
    }
    return prev[b.length];
  }
  function fuzzyWordMatch(term,field) {
    if(term.length<3||!field)return false;
    var limit=term.length>=8?2:1;
    return field.split(" ").filter(Boolean).some(function(word){
      return Math.abs(word.length-term.length)<=limit&&editDistanceWithin(term,word,limit)<=limit;
    });
  }
  function score(entry, terms) {
    var fields=[entry.name,entry.brand,entry.code,entry.category,entry.details,entry.bilingual];
    var total=0;
    for(var i=0;i<terms.length;i++){
      var term=terms[i], best=0;
      fields.forEach(function(field,index){
        if(!field)return;
        var words=field.split(" ").filter(Boolean);
        var exact=field===term||words.some(function(word){return word===term;});
        var prefix=words.some(function(word){return word.startsWith(term)||term.startsWith(word);});
        var contains=field.includes(term);
        if(index===0){
          if(exact)best=Math.max(best,100);
          else if(prefix)best=Math.max(best,75);
          else if(contains)best=Math.max(best,55);
        }else if(index===1){
          if(exact)best=Math.max(best,85);
          else if(prefix)best=Math.max(best,65);
          else if(contains)best=Math.max(best,45);
        }else if(index===2){
          if(exact)best=Math.max(best,120);
          else if(prefix||contains)best=Math.max(best,90);
        }else if(exact||prefix||contains)best=Math.max(best,index===3?35:index===5?(exact?24:16):20);
        if(fuzzyWordMatch(term,field)){
          best=Math.max(best,index===0?48:index===1?40:index===2?75:index===5?10:12);
        }
      });
      if(!best)return -1;
      total+=best;
    }
    return total;
  }
  buildSearchIndex(products);
  function hide() {
    panel.hidden=true; input.setAttribute("aria-expanded","false");
    input.removeAttribute("aria-activedescendant"); activeIndex=-1;
  }
  function go(p) {
    if(!p) return;
    window.location.href="product.html?id="+encodeURIComponent(String(p.id));
  }
  function render() {
    var terms=norm(input.value).split(" ").filter(Boolean);
    if(!terms.length){hide();return;}
    var matches=searchIndex.map(function(entry){return {p:entry.p,s:score(entry,terms),hay:entry.hay};})
      .filter(function(x){return x.s>0;})
      .sort(function(a,b){return b.s-a.s;}).slice(0,7);
    activeIndex=-1;
    if(!matches.length){
      panel.innerHTML='<div class="dawly-search-empty">مفيش اقتراح مطابق حاليًا. جرّب اسم الماركة أو رقم الصنف أو كلمة أبسط.</div>';
    } else {
      panel.innerHTML=matches.map(function(x,i){
        var p=x.p, directImage=p.image||p.imageUrl||p.photo||p.thumbnail||"", cloudImage=(Array.isArray(p.imageIds)&&p.imageIds[0])||p.imageId||"", image=directImage?'<img src="'+esc(directImage)+'" alt="" loading="lazy">' : cloudImage?'<img data-smart-cloud="'+esc(cloudImage)+'" alt="" loading="lazy">' :(p.icon||"🔧");
        var brand=p.brand||p.brandName||p.manufacturer||p.cat||"منتجات";
        return '<button type="button" class="dawly-search-suggestion" role="option" aria-selected="false" data-smart-index="'+i+'"><span class="dawly-search-thumb">'+image+'</span><span class="dawly-search-copy"><span class="dawly-search-name">'+esc(p.name||"منتج")+'</span><span class="dawly-search-meta">'+esc(brand)+' · '+priceMarkup(p)+'</span></span></button>';
      }).join("")+'<div class="dawly-search-footer">اختار المنتج لفتح التفاصيل • أو اضغط بحث لعرض كل النتائج</div>';
      panel._matches=matches;
    }
    panel.hidden=false; input.setAttribute("aria-expanded","true");
    panel.querySelectorAll("img[data-smart-cloud]").forEach(function(img){
      var cloudId=img.getAttribute("data-smart-cloud");
      if(img.dataset.loading==="1")return;
      img.dataset.loading="1";
      if(typeof window.DAWLY_LOAD_PRODUCT_IMAGE==="function"){
        window.DAWLY_LOAD_PRODUCT_IMAGE(cloudId).then(function(url){
          if(url&&img.isConnected){img.src=url;img.removeAttribute("data-smart-cloud");}
          else if(img.isConnected){img.replaceWith(document.createTextNode("🔧"));}
        }).catch(function(){if(img.isConnected)img.replaceWith(document.createTextNode("🔧"));});
      }
    });
  }
  input.addEventListener("input",render);
  input.addEventListener("focus",function(){if(input.value.trim())render();});
  input.addEventListener("keydown",function(e){
    if(panel.hidden)return;
    var options=panel.querySelectorAll("[data-smart-index]");
    if(e.key==="ArrowDown"&&options.length){e.preventDefault();activeIndex=Math.min(activeIndex+1,options.length-1);}
    else if(e.key==="ArrowUp"&&options.length){e.preventDefault();activeIndex=Math.max(activeIndex-1,0);}
    else if(e.key==="Escape"){hide();return;}
    else if(e.key==="Enter"&&activeIndex>=0){e.preventDefault();go(panel._matches&&panel._matches[activeIndex]&&panel._matches[activeIndex].p);return;}
    else return;
    options.forEach(function(el,i){el.setAttribute("aria-selected",String(i===activeIndex));});
    input.setAttribute("aria-activedescendant","dawlySmartOption"+activeIndex);
    if(options[activeIndex]){options[activeIndex].id="dawlySmartOption"+activeIndex;options[activeIndex].scrollIntoView({block:"nearest"});}
  });
  panel.addEventListener("click",function(e){
    var button=e.target.closest("[data-smart-index]");
    if(!button)return;
    var item=panel._matches&&panel._matches[Number(button.dataset.smartIndex)];
    go(item&&item.p);
  });
  document.addEventListener("click",function(e){if(!form.contains(e.target))hide();});
  form.addEventListener("submit",hide);
  window.addEventListener("dawly-products-updated",function(e){
    if(Array.isArray(e.detail))products=e.detail;
    else if(Array.isArray(window.DAWLY_PRODUCTS))products=window.DAWLY_PRODUCTS;
    buildSearchIndex(products);
    if(!panel.hidden)render();
  });
  // Catch catalogs assigned by the initial product loader before its update event.
  if(!products.length) {
    var attempts=0;
    var refresh=function(){
      if(Array.isArray(window.DAWLY_PRODUCTS)&&window.DAWLY_PRODUCTS.length){products=window.DAWLY_PRODUCTS;buildSearchIndex(products);if(input.value.trim())render();return;}
      if(++attempts<30)window.setTimeout(refresh,300);
    };
    window.setTimeout(refresh,300);
  }
})();
