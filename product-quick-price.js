import { initializeApp, getApps } from "https://www.gstatic.com/firebasejs/13.2.0/firebase-app.js";
import { getAuth, onAuthStateChanged } from "https://www.gstatic.com/firebasejs/13.2.0/firebase-auth.js";
import { getFirestore, doc, updateDoc, serverTimestamp } from "https://www.gstatic.com/firebasejs/13.2.0/firebase-firestore.js";

const config=window.DAWLY_FIREBASE_CONFIG||{};
const allowed=["elgoharemahmoud@gmail.com","ahmedelgohare90@gmail.com"];
if(!config.apiKey||!config.projectId) throw new Error("Firebase configuration unavailable");
const app=getApps().length?getApps()[0]:initializeApp(config);
const auth=getAuth(app),db=getFirestore(app);
const style=document.createElement("style");
style.textContent=".quick-price-edit{margin-inline-start:9px;padding:7px 12px;border:1px solid #d71920;border-radius:9px;background:#fff;color:#c8101e;font:700 12px Tahoma,Arial;cursor:pointer}.quick-price-editor{display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin-top:10px}.quick-price-editor input{width:min(190px,55vw);padding:9px;border:1px solid #ccd2d8;border-radius:8px;font:inherit}.quick-price-editor button{padding:9px 13px;border:0;border-radius:8px;background:#d71920;color:#fff;font-weight:800;cursor:pointer}.quick-price-status{font-size:12px;color:#59616b}";
document.head.appendChild(style);
let currentUser=null;
onAuthStateChanged(auth,user=>{
 currentUser=user&&user.emailVerified&&allowed.includes(String(user.email||"").toLowerCase())?user:null;
 syncButton();
});
function currentItem(){
 const id=new URLSearchParams(location.search).get("id");
 return (window.DAWLY_PRODUCTS||[]).find(p=>String(p.id)===String(id))||null;
}
function syncButton(){
 const box=document.querySelector("#productDetail .product-detail-price");
 if(!box)return;
 let button=box.querySelector(".quick-price-edit");
 if(!currentUser){if(button)button.remove();return;}
 if(button)return;
 button=document.createElement("button");
 button.type="button";button.className="quick-price-edit";button.textContent="تعديل السعر";
 button.addEventListener("click",()=>openEditor(box));
 box.appendChild(button);
}
function openEditor(box){
 if(box.querySelector(".quick-price-editor"))return;
 const item=currentItem();if(!item){alert("تعذر تحديد المنتج.");return;}
 const editor=document.createElement("div");editor.className="quick-price-editor";
 const input=document.createElement("input");input.type="text";input.inputMode="decimal";input.placeholder="اكتب السعر بالجنيه";input.value=String(item.price??"").replace(/[^0-9٠-٩۰-۹.]/g,"");
 input.setAttribute("aria-label","السعر الجديد بالجنيه المصري");
 const save=document.createElement("button");save.type="button";save.textContent="حفظ السعر";
 const cancel=document.createElement("button");cancel.type="button";cancel.textContent="إلغاء";cancel.style.background="#eef0f2";cancel.style.color="#333";
 const status=document.createElement("span");status.className="quick-price-status";
 cancel.addEventListener("click",()=>editor.remove());
 save.addEventListener("click",async()=>{
  const raw=input.value.trim().replace(/[٠-٩]/g,d=>String("٠١٢٣٤٥٦٧٨٩".indexOf(d))).replace(/[۰-۹]/g,d=>String("۰۱۲۳۴۵۶۷۸۹".indexOf(d)));
  const value=Number(raw);
  if(!raw||!Number.isFinite(value)||value<=0){status.textContent="اكتب سعرًا صحيحًا أكبر من صفر.";return;}
  save.disabled=true;status.textContent="جارٍ حفظ السعر…";
  try{
   const docId=String(item._docId||item.id);
   await updateDoc(doc(db,"products",docId),{price:value,updatedAt:serverTimestamp(),updatedBy:currentUser.email});
   item.price=value;
   const priceNode=box.querySelector(".detail-price-value");
   if(priceNode)priceNode.textContent="EGP "+new Intl.NumberFormat("en-US",{maximumFractionDigits:2}).format(value);
   const note=box.querySelector("small");if(note)note.textContent="السعر بالجنيه المصري";
   status.textContent="تم تحديث السعر وسيظهر للعميل.";
   if(typeof window.DAWLY_REFRESH_CATALOG==="function")window.DAWLY_REFRESH_CATALOG();
   setTimeout(()=>editor.remove(),1000);
  }catch(error){
   console.error(error);status.textContent=error.code==="permission-denied"?"ليس لديك صلاحية تعديل السعر. تأكد من تسجيل الدخول بحساب الإدارة.":"تعذر الحفظ: "+(error.message||"خطأ غير معروف");
   save.disabled=false;
  }
 });
 editor.append(input,save,cancel,status);box.appendChild(editor);input.focus();
}
const observer=new MutationObserver(syncButton);
const root=document.getElementById("productDetail");
if(root)observer.observe(root,{childList:true,subtree:true});
syncButton();
