
(function(){
  // One logo per brand, uploaded by the owner into the site's own image store.
  // These win over whatever image id a single product happens to carry, so every
  // product of the brand shows the same clean logo.
  const BRAND_LOGO_OVERRIDES={bahco:"brand_logo_bahco",beta:"brand_logo_beta",bosch:"brand_logo_bosch",elora:"brand_logo_elora",gesipa:"brand_logo_gesipa",hazet:"brand_logo_hazet",knipex:"brand_logo_knipex",koken:"brand_logo_koken",luxtools:"brand_logo_luxtools",modeco:"brand_logo_modeco",nes:"brand_logo_nes",nissad:"brand_logo_nissad",normex:"brand_logo_normex",ozito:"brand_logo_ozito",riss:"brand_logo_riss",swag:"brand_logo_swag",tetools:"brand_logo_te_tools",usag:"brand_logo_usag",wera:"brand_logo_wera",workpro:"brand_logo_workpro",wurth:"brand_logo_wurth"};
  function brandSlug(value){return String(value||"").trim().toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g,"").replace(/[^a-z0-9]/g,"");}
  const section = document.getElementById("brands");
  if (!section) return;
  const tiles = section.querySelector(".brands-marquee-group");
  if (!tiles) return;
  function key(value){
    return String(value||"").trim().toLocaleLowerCase("ar")
      .replace(/[أإآ]/g,"ا").replace(/ى/g,"ي").replace(/ة/g,"ه")
      .replace(/[ـ\u064B-\u065F\u0670]/g,"").replace(/\s+/g," ");
  }
  function existingTile(brand){
    const wanted=key(brand);
    return Array.from(tiles.querySelectorAll(".brand-word")).find(function(tile){
      return key(tile.querySelector(".brand-name-sr")?.textContent||"")===wanted;
    });
  }
  function makeTile(brand){
    const tile=document.createElement("a");tile.className="brand-word brand-tile brand-text-logo";
    var BRAND_PAGE_SLUGS={wurth:"wurth",knipex:"knipex",wera:"wera",bosch:"bosch",hazet:"hazet",gesipa:"gesipa",luxtools:"lux-tools",bahco:"bahco",beta:"beta",elora:"elora",koken:"koken",modeco:"modeco",nes:"nes",normex:"normex",riss:"riss",swag:"swag",usag:"usag",tetools:"te-tools",ozito:"ozito"};
    var brandKey=String(brand||"").trim().toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g,"").replace(/[^a-z0-9]/g,"");
    tile.href=(BRAND_PAGE_SLUGS[brandKey]?"/brands/"+BRAND_PAGE_SLUGS[brandKey]:"")||("products.html?brand="+encodeURIComponent(brand)+"#productGrid");
    tile.dataset.brandTarget=tile.href;tile.setAttribute("aria-label","منتجات "+brand);
    const img=document.createElement("img");img.className="brand-logo";img.alt=brand+" logo";img.loading="lazy";img.decoding="async";
    const mark=document.createElement("span");mark.className="brand-text-mark";mark.textContent=brand;
    const name=document.createElement("span");name.className="brand-name-sr";name.textContent=brand;
    tile.append(mark,name);tiles.appendChild(tile);return tile;
  }
  async function loadLogo(tile,brand,imageId){
    if(!imageId||tile.dataset.logoLoaded===imageId)return;
    tile.dataset.logoLoaded=imageId;
    try{
      // Reuse the shared product-image loader (memory + IndexedDB cache).
      const loadImage=window.DAWLY_LOAD_PRODUCT_IMAGE;
      if(typeof loadImage!=="function")throw new Error("Shared image cache is not ready");
      const data=String(await loadImage(imageId)||"");
      if(!data.startsWith("data:image/")&&!/^https:\/\//i.test(data))return;
      let img=tile.querySelector(".brand-logo");
      if(!img){img=document.createElement("img");img.className="brand-logo";img.alt=brand+" logo";img.loading="lazy";img.decoding="async";tile.insertBefore(img,tile.querySelector(".brand-name-sr"));}
      img.src=data;tile.classList.remove("brand-text-logo");
      const mark=tile.querySelector(".brand-text-mark");if(mark)mark.remove();
    }catch(error){tile.dataset.logoLoaded="";console.warn("Could not load saved brand logo:",brand,error);}
  }
  let lastSignature="";
  async function renderBrandLogos(products){
    const brands=new Map();
    (Array.isArray(products)?products:[]).forEach(function(product){
      const brand=String(product.brand||"").trim(),imageId=BRAND_LOGO_OVERRIDES[brandSlug(brand)]||String(product.brandLogoImageId||"").trim();
      if(!brand)return;const k=key(brand);
      if(!brands.has(k))brands.set(k,{brand:brand,imageId:imageId});
    });
    const signature=Array.from(brands.values()).map(function(x){return key(x.brand)+":"+x.imageId;}).join("|");
    if(signature===lastSignature)return;lastSignature=signature;
    for(const entry of brands.values()){const tile=existingTile(entry.brand)||makeTile(entry.brand);if(entry.imageId)await loadLogo(tile,entry.brand,entry.imageId);}
  }
  function start(){if(Array.isArray(window.DAWLY_PRODUCTS))renderBrandLogos(window.DAWLY_PRODUCTS);}
  window.addEventListener("dawly-products-updated",function(event){renderBrandLogos(event.detail);});
  window.addEventListener("dawly-catalog-ready",start);
  if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",start,{once:true});else start();
})();
