(function(){
  var P = window.LOOK_PRODUCTS || [], BRANDS = window.LOOK_BRANDS || [], CATS = window.LOOK_CATS || [];
  var WA = '201024787222';
  var FK = 'look:favs', CK = 'look:cart';
  function read(k){ try { return JSON.parse(localStorage.getItem(k) || '[]'); } catch(e){ return []; } }
  function write(k, v){ try { localStorage.setItem(k, JSON.stringify(v)); } catch(e){} }
  function byId(id){ for(var i=0;i<P.length;i++){ if(P[i].id === id) return P[i]; } return null; }
  function wa(p){
    var t = p ? ('عايز أعرف سعر: ' + p.n + (p.b && p.b !== 'الدولي' ? ' — ' + p.b : '')) : 'عايز أعرف سعر مجموعة منتجات';
    return 'https://wa.me/' + WA + '?text=' + encodeURIComponent(t);
  }
  var ICON_WA = '<svg viewBox="0 0 24 24"><path d="M21 11.5a8.5 8.5 0 0 1-12.3 7.6L3 21l1.9-5.7A8.5 8.5 0 1 1 21 11.5z"/></svg>';

  function card(p){
    var favs = read(FK), cart = read(CK);
    var isFav = favs.indexOf(p.id) > -1, inCart = cart.indexOf(p.id) > -1;
    return '<article class="card" data-id="' + p.id + '">' +
      '<div class="shot"><a href="product.html?id=' + p.id + '"><img src="/assets/products/' + p.i[0] + '.webp" alt="' + esc(p.n) + '" loading="lazy"></a>' +
      '<button class="heart' + (isFav ? ' on' : '') + '" type="button" data-fav="' + p.id + '" aria-label="حفظ في المفضلة">♥</button></div>' +
      '<div class="body"><span class="brand">' + esc(p.b) + '</span>' +
      '<h3><a href="product.html?id=' + p.id + '">' + esc(p.n) + '</a></h3>' +
      '<p class="cat">' + esc(p.c) + '</p>' +
      '<div class="row"><a class="ask" href="' + wa(p) + '" target="_blank" rel="noopener">' + ICON_WA + 'اسأل عن السعر</a>' +
      '<button class="add' + (inCart ? ' on' : '') + '" type="button" data-add="' + p.id + '" aria-label="أضف للسلة">' + (inCart ? '✓' : '+') + '</button></div></div></article>';
  }
  function esc(s){ return String(s == null ? '' : s).replace(/[&<>"]/g, function(c){ return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]; }); }
  function render(el, list){ el.innerHTML = list.map(card).join(''); }
  function badge(){
    var c = read(CK).length, f = read(FK).length;
    var bc = document.getElementById('cartBadge'), bf = document.getElementById('favBadge');
    if(bc){ bc.textContent = c; bc.hidden = !c; }
    if(bf){ bf.textContent = f; bf.hidden = !f; }
  }
  document.addEventListener('click', function(e){
    var f = e.target.closest('[data-fav]');
    if(f){ var id = +f.getAttribute('data-fav'), favs = read(FK), i = favs.indexOf(id);
      if(i > -1) favs.splice(i,1); else favs.push(id);
      write(FK, favs); f.classList.toggle('on', i === -1); badge();
      if(document.body.dataset.page === 'favorites') paint();
      return; }
    var a = e.target.closest('[data-add]');
    if(a){ var id2 = +a.getAttribute('data-add'), cart = read(CK), j = cart.indexOf(id2);
      if(j > -1) cart.splice(j,1); else cart.push(id2);
      write(CK, cart); a.classList.toggle('on', j === -1); a.textContent = j === -1 ? '✓' : '+'; badge();
      if(document.body.dataset.page === 'cart') paint();
      return; }
  });

  var page = document.body.dataset.page;

  if(page === 'index'){
    var feats = P.slice(0, 8);
    var fEl = document.getElementById('featured');
    if(fEl) render(fEl, feats);
    var cs = document.getElementById('catStrip');
    if(cs){ cs.innerHTML = CATS.slice(0, 10).map(function(c){
      return '<a class="chip" href="products.html?cat=' + encodeURIComponent(c) + '">' + esc(c) + '</a>'; }).join(''); }
    var nums = [].slice.call(document.querySelectorAll('[data-count]'));
    var reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
    nums.forEach(function(el){
      var t = parseInt(el.getAttribute('data-count'), 10) || 0;
      if(reduce){ el.textContent = t.toLocaleString('en-US'); return; }
      var t0 = performance.now();
      (function step(now){ var p = Math.min(1,(now-t0)/1000), e2 = 1-Math.pow(1-p,3);
        el.textContent = Math.round(t*e2).toLocaleString('en-US'); if(p<1) requestAnimationFrame(step); })(t0);
    });
  }

  if(page === 'products'){
    var state = { q:'', cat:'', brand:'' };
    var params = new URLSearchParams(location.search);
    if(params.get('cat')) state.cat = params.get('cat');
    if(params.get('brand')) state.brand = params.get('brand');
    var grid = document.getElementById('grid'), count = document.getElementById('count'), empty = document.getElementById('empty');
    var catChips = document.getElementById('catChips'), brandChips = document.getElementById('brandChips');
    catChips.innerHTML = '<button class="chip' + (state.cat ? '' : ' on') + '" data-cat="">الكل</button>' +
      CATS.map(function(c){ return '<button class="chip' + (state.cat === c ? ' on' : '') + '" data-cat="' + esc(c) + '">' + esc(c) + '</button>'; }).join('');
    brandChips.innerHTML = '<button class="chip' + (state.brand ? '' : ' on') + '" data-brand="">كل الماركات</button>' +
      BRANDS.slice(0, 14).map(function(b){ return '<button class="chip' + (state.brand === b ? ' on' : '') + '" data-brand="' + esc(b) + '">' + esc(b) + '</button>'; }).join('');
    function paint(){
      var q = state.q.trim().toLowerCase();
      var list = P.filter(function(p){
        if(state.cat && p.c !== state.cat) return false;
        if(state.brand && p.b !== state.brand) return false;
        if(q && (p.n + ' ' + p.b + ' ' + p.c).toLowerCase().indexOf(q) === -1) return false;
        return true;
      });
      render(grid, list);
      count.textContent = list.length + ' منتج';
      empty.hidden = list.length > 0;
    }
    document.getElementById('q').addEventListener('input', function(e){ state.q = e.target.value; paint(); });
    catChips.addEventListener('click', function(e){ var b = e.target.closest('[data-cat]'); if(!b) return;
      state.cat = b.getAttribute('data-cat');
      [].forEach.call(catChips.children, function(c){ c.classList.toggle('on', c === b); }); paint(); });
    brandChips.addEventListener('click', function(e){ var b = e.target.closest('[data-brand]'); if(!b) return;
      state.brand = b.getAttribute('data-brand');
      [].forEach.call(brandChips.children, function(c){ c.classList.toggle('on', c === b); }); paint(); });
    paint();
  }

  if(page === 'product'){
    var id = +(new URLSearchParams(location.search).get('id') || (P[0] && P[0].id));
    var p = byId(id) || P[0];
    var el = document.getElementById('pdp');
    if(p){
      el.innerHTML = '<div class="gallery"><img id="mainImg" src="/assets/products/' + p.i[0] + '.webp" alt="' + esc(p.n) + '">' +
        (p.i.length > 1 ? '<div class="thumbs">' + p.i.map(function(im, k){ return '<img class="' + (k===0?'on':'') + '" src="/assets/products/' + im + '.webp" alt="">'; }).join('') + '</div>' : '') + '</div>' +
        '<div class="pinfo"><span class="brand">' + esc(p.b) + '</span><h1>' + esc(p.n) + '</h1>' +
        '<p class="cat">' + esc(p.c) + (p.g ? ' • ' + esc(p.g) : '') + '</p>' +
        (p.s ? '<p class="specs">' + esc(p.s) + '</p>' : '') +
        (p.d ? '<p class="desc">' + esc(p.d) + '</p>' : '') +
        '<div class="acts"><a class="btn primary" href="' + wa(p) + '" target="_blank" rel="noopener">اسأل عن السعر</a>' +
        '<button class="btn ghost" type="button" data-add="' + p.id + '">أضف للسلة</button></div></div>';
      var thumbs = el.querySelectorAll('.thumbs img');
      [].forEach.call(thumbs, function(t){ t.addEventListener('click', function(){
        document.getElementById('mainImg').src = t.src;
        [].forEach.call(thumbs, function(x){ x.classList.toggle('on', x === t); });
      }); });
    }
    var rel = P.filter(function(x){ return x.c === p.c && x.id !== p.id; }).slice(0, 4);
    render(document.getElementById('related'), rel.length ? rel : P.slice(4, 8));
    document.title = 'الدولي — ' + p.n;
  }

  if(page === 'brands'){
    var counts = {};
    P.forEach(function(x){ counts[x.b] = (counts[x.b] || 0) + 1; });
    document.getElementById('brandGrid').innerHTML = BRANDS.map(function(b){
      return '<a class="brandCard" href="brand.html?b=' + encodeURIComponent(b) + '">' + esc(b) + '<span>' + (counts[b] || 0) + ' منتج</span></a>';
    }).join('');
  }

  if(page === 'brand'){
    var b2 = new URLSearchParams(location.search).get('b') || BRANDS[0] || '';
    var list2 = P.filter(function(x){ return x.b === b2; });
    document.getElementById('brandName').textContent = b2;
    document.getElementById('brandCount').textContent = list2.length + ' منتج من ' + b2;
    document.title = 'الدولي — ' + b2;
    render(document.getElementById('grid'), list2);
  }

  function paint(){ /* placeholder replaced per page below */ }

  if(page === 'favorites'){
    paint = function(){
      var favs = read(FK), list3 = favs.map(byId).filter(Boolean);
      render(document.getElementById('grid'), list3);
      document.getElementById('empty').hidden = list3.length > 0;
    };
    paint();
  }

  if(page === 'cart'){
    paint = function(){
      var cart = read(CK), list4 = cart.map(byId).filter(Boolean);
      var wrapEl = document.getElementById('cartList');
      wrapEl.innerHTML = list4.map(function(x){
        return '<div class="cItem"><img src="/assets/products/' + x.i[0] + '.webp" alt="">' +
          '<div class="t"><h3>' + esc(x.n) + '</h3><p>' + esc(x.b) + ' • ' + esc(x.c) + '</p></div>' +
          '<button class="del" type="button" data-add="' + x.id + '">شيل</button></div>';
      }).join('');
      document.getElementById('empty').hidden = list4.length > 0;
      var bar = document.getElementById('cartBar');
      bar.hidden = list4.length === 0;
      document.getElementById('cartCount').textContent = list4.length + ' منتج في السلة';
      document.getElementById('askAll').onclick = function(){
        var t = 'عايز أعرف سعر: ' + list4.map(function(x){ return x.n; }).join('، ');
        window.open('https://wa.me/' + WA + '?text=' + encodeURIComponent(t), '_blank');
      };
    };
    paint();
  }

  badge();
})();
