/* اللغة العربية فقط.
   زرار EN وكل الترجمة اتشالوا بقرار صاحب المتجر (31 ديسمبر 2026):
   الموقع عربي بالكامل. الملف باقي بنفس الاسم عشان الصفحات اللي بتحمّله متبوظش. */
(function(){
"use strict";
try{
  localStorage.removeItem("dawly_site_lang");
  localStorage.removeItem("dawly_cart_lang");
  localStorage.removeItem("aldawly-lang");
}catch(e){}
var d=document.documentElement;
d.lang="ar";
d.dir="rtl";
window.DAWLY_SITE_LANG="ar";
})();
