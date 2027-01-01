/* Admin sections: الناس بتشوف إيه وبتعمل إيه + مين هيشتري قريب؟ (real data only) */
(function(){
  var cache=null;
  function esc(s){return String(s==null?'':s).replace(/[&<>"']/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c];});}
  async function token(){
    var base='https://www.gstatic.com/firebasejs/13.2.0/';
    var appMod=await import(base+'firebase-app.js'), authMod=await import(base+'firebase-auth.js');
    var app=appMod.getApps().find(function(a){return a.name==='aldawly-panel';})||appMod.initializeApp(window.DAWLY_FIREBASE_CONFIG,'aldawly-panel');
    var auth=authMod.getAuth(app);
    if(!auth.currentUser)throw new Error('سجّل الدخول الأول');
    return auth.currentUser.getIdToken();
  }
  async function load(force){
    if(cache&&!force)return cache;
    var r=await fetch('/api/admin/insights',{cache:'no-store',headers:{authorization:'Bearer '+await token()}});
    if(!r.ok)throw new Error('تعذر تحميل البيانات ('+r.status+')');
    cache=await r.json();return cache;
  }
  var css='<style>.ins-card{background:#fff;color:#17202a;border:1px solid #e6e2ea;border-radius:18px;padding:16px;margin:12px 0}.ins-card b,.ins-card span,.ins-card div,.ins-card td,.ins-card th{color:#17202a}.ins-h{font-size:20px;font-weight:800;margin:6px 0}.ins-sub{color:#475467;font-size:13px}.ins-card .ins-sub{color:#475467}.ins-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(130px,1fr));gap:10px}.ins-num{font-size:26px;font-weight:800}.ins-scroll{overflow-x:auto}.ins-table{width:100%;min-width:520px;border-collapse:collapse;font-size:14px}.ins-table td,.ins-table th{color:#17202a;padding:8px;border-bottom:1px solid #eee;text-align:right}.ins-bar{height:10px;background:#f1e9ec;border-radius:99px;overflow:hidden}.ins-bar i{display:block;height:100%;background:#c8102e;border-radius:99px}.ins-alert{background:#fff7e6;color:#5b3a00;border:1px solid #f2d492;border-radius:14px;padding:12px;margin:8px 0}.ins-wa{display:inline-block;background:#1faa55;color:#fff;padding:8px 14px;border-radius:99px;text-decoration:none;font-weight:700}</style>';
  function people(d){
    var max=Math.max.apply(null,d.funnel.map(function(f){return f.count;}).concat([1]));
    var h=css+'<div class="wrap"><button class="ins-wa" data-ins-refresh="people" style="border:0;cursor:pointer">حدّث الأرقام</button><div class="ins-h">الناس بتشوف إيه وبتعمل إيه</div><div class="ins-sub">آخر 30 يوم · بيانات حقيقية من الموقع · من '+esc(d.from)+' لحد '+esc(d.today)+'</div>';
    h+='<div class="ins-card"><div class="ins-grid">'+[['زائر',d.totals.visitors],['مشاهدة منتج',d.totals.views],['إضافة سلة',d.totals.cartAdds],['سؤال واتساب',d.totals.whatsapp],['طلب كمل',d.totals.orders],['حساب جديد',d.totals.signups]].map(function(x){return '<div><div class="ins-num">'+x[1]+'</div><div class="ins-sub">'+x[0]+'</div></div>';}).join('')+'</div></div>';
    h+='<div class="ins-card"><b>رحلة الزبون</b>'+d.funnel.map(function(f){return '<div style="margin:10px 0"><div style="display:flex;justify-content:space-between"><span>'+esc(f.step)+'</span><b>'+f.count+'</b></div><div class="ins-bar"><i style="width:'+Math.round(f.count/max*100)+'%"></i></div></div>';}).join('')+'</div>';
    d.alerts.forEach(function(a){h+='<div class="ins-alert">⚠️ '+esc(a)+'</div>';});
    h+='<div class="ins-card"><b>المنتجات: اتشاف / دخل سلة / اتسأل واتساب</b><div class="ins-scroll"><table class="ins-table"><tr><th>المنتج</th><th>مشاهدة</th><th>سلة</th><th>واتساب</th></tr>'+
      (d.products.length?d.products.map(function(p){return '<tr><td>'+esc(p.name||('كود '+p.id))+'</td><td>'+p.views+'</td><td>'+p.cart+'</td><td>'+p.whatsapp+'</td></tr>';}).join(''):'<tr><td colspan="4">لسه مفيش بيانات كفاية</td></tr>')+'</table></div></div>';
    h+='<div class="ins-card"><b>بحث من غير نتيجة</b>'+(d.zeroSearch.length?d.zeroSearch.map(function(z){return '<div>'+esc(z.term)+' — '+z.c+' مرة</div>';}).join(''):'<div class="ins-sub">مفيش</div>')+'</div>';
    var labels={product_view:'شاف منتج',whatsapp_click:'دوس واتساب',cart_add:'حط في السلة',checkout_step:'وصل للدفع',order_done:'كمل طلب',signup:'عمل حساب',search_zero:'بحث وملقاش'};
    h+='<div class="ins-card"><b>آخر حركات</b>'+(d.activity.length?d.activity.map(function(a){return '<div>'+esc(labels[a.t]||a.t)+(a.p?' — '+esc(a.p):'')+(a.n?' · '+esc(a.n):'')+' <span class="ins-sub">'+esc(String(a.at||'').slice(0,16).replace('T',' '))+'</span></div>';}).join(''):'<div class="ins-sub">الحركات الجديدة هتظهر هنا من دلوقتي</div>')+'</div></div>';
    return h;
  }
  function buyers(d){
    var h=css+'<div class="wrap"><button class="ins-wa" data-ins-refresh="buyers" style="border:0;cursor:pointer">حدّث الأرقام</button><div class="ins-h">مين هيشتري قريب؟</div><div class="ins-sub">مرتبين بالأقرب للشراء من حركاتهم الحقيقية آخر 30 يوم. الزر بيفتح واتساب برسالة جاهزة، وانت اللي تبعت.</div>';
    d.alerts.forEach(function(a){h+='<div class="ins-alert">⚠️ '+esc(a)+'</div>';});
    if(!d.buyers.length)h+='<div class="ins-card">لسه مفيش عملاء قريبين من الشراء. أول ما حد يحط في السلة أو يوصل للدفع أو يسأل واتساب هيظهر هنا.</div>';
    d.buyers.forEach(function(b){
      var msg='أهلًا '+(b.name&&b.name!=='زائر'?b.name:'')+'، معاك الدولي للعدد الأصلية والمستوردة.'+(b.product?' بخصوص «'+b.product+'»، تحب أكملك الطلب؟':' تحب أساعدك تكمل طلبك؟');
      h+='<div class="ins-card"><b>'+esc(b.name)+'</b> <span class="ins-sub">قوة النية '+b.score+'</span><div>'+esc(b.reason)+(b.product?' — '+esc(b.product):'')+'</div><div class="ins-sub">آخر حركة: '+esc(String(b.lastAt||'').slice(0,16).replace('T',' '))+'</div>'+
        (b.phone?'<div style="margin-top:8px"><a class="ins-wa" target="_blank" rel="noopener" href="https://wa.me/'+esc(String(b.phone).replace(/^20/,'').replace(/^0/,'20'))+'?text='+encodeURIComponent(msg)+'">ابعتله واتساب</a></div><div class="ins-sub" style="margin-top:6px">'+esc(msg)+'</div>':'<div class="ins-sub">زائر مش مسجل، مفيش رقم نكلمه</div>')+'</div>';
    });
    return h+'</div>';
  }
  document.addEventListener('click',async function(e){
    var ref=e.target.closest?e.target.closest('[data-ins-refresh]'):null;
    var tab=ref?document.querySelector('[data-tab="'+ref.dataset.insRefresh+'"]'):(e.target.closest?e.target.closest('[data-tab="people"],[data-tab="buyers"]'):null);
    if(!tab)return;
    e.preventDefault();e.stopPropagation();
    document.querySelectorAll('#tabbar .tab').forEach(function(t){t.classList.toggle('is-on',t===tab);});
    var view=document.querySelector('#view');view.innerHTML='<div class="wrap"><div class="ins-card">جارٍ التحميل…</div></div>';
    try{var d=await load(!!ref);view.innerHTML=tab.dataset.tab==='people'?people(d):buyers(d);}
    catch(err){view.innerHTML='<div class="wrap"><div class="ins-card">'+esc(err.message||err)+'</div></div>';}
    window.scrollTo(0,0);
  },true);
})();
