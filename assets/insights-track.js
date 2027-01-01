/* Aldawly insights tracker: privacy-safe events for admin «الناس بتشوف إيه» + «مين هيشتري قريب؟».
   Sends event type + visitor id + product + signed-in customer name/phone only. No passwords. */
(function(){
  try{
    if(window.__aldawlyAnalyticsExcluded)return;
    var vid='';try{vid=localStorage.getItem('aldawly_visitor_id')||'';if(!vid){vid=(crypto.randomUUID?crypto.randomUUID():'v'+Date.now()+Math.random().toString(36).slice(2));localStorage.setItem('aldawly_visitor_id',vid);}}catch(e){}
    if(!vid)return;
    var day=new Date().toLocaleDateString('en-CA',{timeZone:'Africa/Cairo'});
    function customer(){try{var p=JSON.parse(localStorage.getItem('dawly-customer-profile')||localStorage.getItem('dawly-modern-customer')||'{}');return{name:String(p.name||'').slice(0,80),phone:String(p.phone||'').replace(/\D/g,'').slice(0,15)};}catch(e){return{name:'',phone:''};}}
    var sent={};
    function send(type,extra){
      var key=type+'|'+((extra&&extra.productId)||'')+'|'+((extra&&extra.detail)||'');
      var now=Date.now(); if(sent[key]&&now-sent[key]<30000)return; sent[key]=now;
      var c=customer();
      var body=Object.assign({eventType:type,visitorId:vid,day:day,customerName:c.name,customerPhone:c.phone},extra||{});
      try{fetch('/api/insights/event',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(body),keepalive:true}).catch(function(){});}catch(e){}
    }
    window.dawlyInsight=send;
    function productFromHash(){
      var m=location.hash.match(/product\/(\d+)/)||location.search.match(/[?&]id=(\d+)/);
      if(!m)return null;
      var h=document.querySelector('h1,h2');var name=h?h.textContent.trim().slice(0,180):'';
      return{id:m[1],name:name};
    }
    function checkView(){var p=productFromHash();if(p)setTimeout(function(){var q=productFromHash();if(q&&q.id===p.id)send('product_view',{productId:p.id,productName:q.name||p.name});},600);}
    window.addEventListener('hashchange',checkView);checkView();
    document.addEventListener('click',function(e){
      var a=e.target.closest?e.target.closest('a[href]'):null;
      var btn=e.target.closest?e.target.closest('button,a'):null;
      var text=btn?(btn.textContent||'').trim():'';
      if(a&&/wa\.me|api\.whatsapp/.test(a.href)){var p=productFromHash();send('whatsapp_click',{productId:p?p.id:'',productName:p?p.name:'',detail:text.slice(0,60)});return;}
      if(/ضيف للسلة|أضف للسلة|اضافة للسلة|إضافة للسلة/.test(text)){var p2=productFromHash();var card=btn.closest?btn.closest('[data-product-id],[data-id]'):null;var cid=card?(card.getAttribute('data-product-id')||card.getAttribute('data-id')||''):'';var cname=card?((card.querySelector('h3,h4')||{}).textContent||'').trim().slice(0,180):'';send('cart_add',{productId:(p2?p2.id:cid),productName:(p2&&p2.name?p2.name:cname)});return;}
      if(/إتمام الطلب|اتمام الطلب|تأكيد الطلب|اكمل الطلب|أكمل الطلب|الدفع/.test(text)&&location.hash.indexOf('cart')>-1)send('checkout_step',{detail:text.slice(0,60)});
    },true);
  }catch(e){}
})();
