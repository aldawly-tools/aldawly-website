/* Aldawly admin language: Arabic default, small EN/عربي toggle for the whole panel.
   Same saved choice as the storefront (dawly_site_lang), so the panel and the
   shop stay in one language. Translation is display-only: it rewrites text
   nodes, placeholders, titles and aria-labels, never input values, so product
   data being edited is never changed by switching language. */
(function(){
"use strict";
var lang="ar";
try{lang=(localStorage.getItem("dawly_site_lang")||localStorage.getItem("dawly_cart_lang"))==="en"?"en":"ar"}catch(e){}

var D={
/* shell + tabs */
"الدولي":"Aldawly","لوحة الإدارة":"Admin panel","لوحة الإدارة · الدولي":"Admin panel · Aldawly",
"لوحة الدولي":"Aldawly panel","الموقع":"Store","العودة إلى الموقع":"Back to store","خروج":"Sign out",
"تحديث البيانات":"Refresh data","أقسام اللوحة":"Panel sections","الرئيسية":"Home","المنتجات":"Products",
"الخصومات":"Discounts","عروض الأسبوع":"Weekly Offers","العروض":"Offers","الطلبات":"Orders","العملاء":"Customers","الكاشير":"Cashier","السلة":"Cart",
"التقييمات":"Reviews","الأرقام":"Numbers","اللوحة":"Panel","جارٍ التحميل":"Loading","جارٍ التحميل…":"Loading…",
"م":"M","حاول تاني":"Try again","إعادة التحميل":"Reload","رجوع":"Back","‹ رجوع":"‹ Back","› رجوع":"› Back",
"إغلاق":"Close","حذف":"Delete","إلغاء":"Cancel","حفظ":"Save","مسح":"Clear","تعديل":"Edit","فتح":"Open",
"معاينة":"Preview","اطبع":"Print","الكل":"All","ج.م":"EGP","جنيه":"EGP","خطأ":"Error","متأكد؟":"Are you sure?",
"مفيش بيانات":"No data","مفيش نتائج":"No results","المنتج":"Product","منتج":"Product","منتجات":"Products",
"الكمية":"Quantity","الإجمالي":"Total","المتبقي":"Remaining","الخصم":"Discount","خصم":"Discount",
"الشحن":"Shipping","المجموع":"Subtotal","السعر":"Price","الاسم":"Name","القسم":"Category","الماركة":"Brand",
"الوصف":"Description","الصور":"Images","الفيديو":"Video","الظهور":"Visibility","البيانات":"Details",
"السعر والكمية":"Price & quantity","العميل":"Customer","عميل":"Customer","العنوان":"Address","الهاتف":"Phone",
"الموبايل":"Mobile","المحافظة":"Governorate","التاريخ":"Date","الحالة":"Status","القيمة":"Value",
"المدة":"Duration","يوم":"day","أسبوع":"week","شهر":"month","اليوم":"Today","أمس":"Yesterday",
"إمبارح":"Yesterday","دخول":"Sign in","واتساب":"WhatsApp","جديد":"New","قديم":"Old","لسه":"Still",
"شغّال":"On","موقوف":"Off","نشط":"Active","مخفي":"Hidden","نفد":"Sold out","متاح":"Available",
"غير متاح":"Unavailable","تحت الطلب":"On order","عند الاستفسار":"On request",
"السعر عند الاستفسار":"Price on request","بدون اسم":"No name","بدون ماركة":"No brand",
"بدون قسم":"No category","غير محددة":"Not set","غير محدد":"Not set","مش معروف":"Unknown",
"ابحث في جوجل":"Search Google","يورو":"Euro","دولار":"Dollar","المبلغ":"Amount","العملة":"Currency",
"حوّل السعر للجنيه ✕":"Convert price to EGP ✕","حوّل سعر":"Convert price",
"اكتب المبلغ اللي لقيته في بحث جوجل، واختار عملته، والرقم بالجنيه بيظهر على طول. مفيش حاجة بتتحفظ.":
"Enter the amount you found in Google search and pick its currency; the EGP figure shows right away. Nothing is saved.",
"بجيب سعر الصرف…":"Fetching exchange rate…","· تحديث":"· updated",
"السعر مش متاح دلوقتي. جرّب تاني بعد شوية.":"The price is not available right now. Try again in a bit.",
/* login */
"سجّل الدخول بنفس حساب الإدارة اللي بتستخدمه في اللوحة القديمة.":"Sign in with the same admin account you use in the old panel.",
"سجّل الدخول بنفس حساب إدارة اللوحة. الكاشير للإدارة بس.":"Sign in with the panel admin account. The cashier is for admin only.",
"دخول الإدارة عشان التكاليف تفضل بينك وبين نفسك.":"Admin sign-in so costs stay private to you.",
"اسم المستخدم":"Username","كلمة المرور":"Password","اسم المستخدم غير صحيح.":"Incorrect username.",
"اكتب كلمة المرور أولًا.":"Enter the password first.","اكتب كلمة المرور الأول.":"Enter the password first.",
"جارٍ التحقق…":"Checking…","كلمة المرور غير صحيحة.":"Incorrect password.",
"محاولات كثيرة. استنى شوية وحاول تاني.":"Too many attempts. Wait a bit and try again.",
"مشكلة في الاتصال بالإنترنت.":"Internet connection problem.","تعذر الدخول:":"Could not sign in:",
"الحساب ده مش من حسابات الإدارة.":"This account is not an admin account.",
"إعدادات Firebase مش موجودة على الصفحة.":"Firebase settings are missing on this page.",
"تعذر تحميل خدمة الدخول. راجع الاتصال وحاول تاني.":"Could not load the sign-in service. Check the connection and try again.",
"الجلسة محتاجة تسجيل دخول تاني.":"The session needs signing in again.",
"انتهت الجلسة. سجّل الدخول من جديد.":"Session ended. Sign in again.","تعذر التحميل":"Could not load",
"خطأ غير معروف":"Unknown error",
/* home */
"صباح الخير يا محمود":"Good morning, Mahmoud","مساء الخير يا محمود":"Good evening, Mahmoud",
"طلبات جديدة":"New orders","طلبات جديدة محتاجة تأكيد":"New orders needing confirmation",
"تقييمات مستنية موافقتك":"Reviews waiting for your approval","زيارات اليوم":"Visits today",
"زيارات النهاردة":"Visits today","كل أدوات المحل في مكان واحد":"All the shop tools in one place",
"الأدوات":"Tools","▤ الكاشير":"▤ Cashier","محتاج رد منك":"Needs your reply",
"مفيش حاجة مستنية ردك دلوقتي.":"Nothing is waiting for your reply right now.",
"التقييمات مش مقروءة لسه: قواعد Firebase محتاجة تنشر.":"Reviews are not readable yet: the Firebase rules need publishing.",
"آخر الطلبات":"Latest orders","كل الطلبات":"All orders","أضف منتج":"Add product","أضف خصم":"Add discount",
"صور وسعر ووصف، وينزل المتجر":"Photos, price and description, straight to the store",
"خصم على ماركة أو قسم":"A discount on a brand or category",
"مفيش طلبات لسه. أول ما يجي طلب هيظهر هنا.":"No orders yet. When an order arrives it will show here.",
"الأرقام مش راجعة دلوقتي":"Numbers are not coming back right now",
"الأرقام مش راجعة دلوقتي — البيانات مش ضايعة.":"Numbers are not coming back right now — the data is not lost.",
"أرقام آخر قراءة":"Last-read numbers","— بنحدّث دلوقتي.":"— updating now.",
"حفظ المنتجات":"Back up products","آخر نسخة":"Latest backup","نسخة كاملة، ترجّعها في أي وقت":"A full copy you can restore anytime",
"حفظ نسخة دلوقتي":"Save a backup now","بحفظ النسخة…":"Saving backup…","برجّع…":"Restoring…","رجّع":"Restore",
"مسح النسخة":"Delete backup","نسخة محفوظة":"Saved backup",
"مفيش نسخ محفوظة لسه":"No saved backups yet",
"اضغط «حفظ نسخة دلوقتي» وهتلاقي كل نسخة هنا، ترجّعها بضغطة.":"Tap “Save a backup now” and every backup will be here, restorable in one tap.",
"حفظ المنتجات نسخة كاملة من الكتالوج، ترجّعها في أي وقت.":"Back up products: a full copy of the catalog, restorable anytime.",
"الطلب واخد وقت كبير — جرّب تاني.":"The request took too long — try again.",
"اتمسحت النسخة":"Backup deleted","مفيش حاجة اتغيرت — الكتالوج زي ما هو في النسخة دي":"Nothing changed — the catalog already matches this backup",
/* products list */
"كل منتجات المتجر: تعديل، سعر، كمية، وإضافة منتج جديد.":"All store products: edit, price, quantity, and add a new product.",
"ابحث باسم المنتج أو الماركة أو الكود":"Search by product name, brand or code","مسح البحث":"Clear search",
"كل المنتجات":"All products","كل الماركات":"All brands","من غير سعر":"No price","من غير صورة":"No image",
"ترتيب":"Sort","الأحدث":"Newest","الكمية للمنتجات المعروضة":"Quantity for shown products",
"منتج جديد":"New product","عرض المزيد · باقي":"Show more ·","مفيش نتائج جرّب كلمة تانية أو اختار قسم مختلف.":
"No results. Try another word or pick a different category.","تعذر تحميل المنتجات (":"Could not load products (",
"). حاول تاني":"). Try again","تعديل السعر":"Edit price","باركود و QR المنتج":"Product barcode & QR",
"تعديل السعر والكمية ✕":"Edit price & quantity ✕","السعر الحالي:":"Current price:",
"· الكمية الحالية:":"· Current quantity:","السعر الجديد (ج.م)":"New price (EGP)",
"حفظ السعر والكمية":"Save price & quantity","حفظ السعر":"Save price","تعذر حذف الكود.":"Could not delete the code.",
"المنتج مش موجود.":"Product not found.","اكتب سعر أكبر من صفر.":"Enter a price above zero.",
"اكتب السعر، أو اضغط «السعر عند الاستفسار».":"Enter the price, or tap “Price on request”.",
"مفيش حاجة تتغير: اكتب سعر أو كمية.":"Nothing to change: enter a price or a quantity.",
"مفيش حاجة تتغير.":"Nothing to change.","السعر زي ما هو":"Price unchanged","بيحفظ…":"Saving…",
"جارٍ حفظ السعر…":"Saving price…","تأكيد الحفظ؟":"Confirm saving?",
"اتحفظ في المتجر، لكن نسخة قاعدة البيانات ما اتحدثتش.":"Saved in the store, but the database copy did not update.",
"السعر بقى عند الاستفسار":"Price is now on request","تعذر حفظ السعر:":"Could not save the price:",
"مفيش منتجات معروضة تحط عليها الكمية.":"No shown products to set the quantity on.",
"بيرجع…":"Undoing…","رجعت الكميات زي ما كانت.":"Quantities are back as they were.",
"تعذر الرجوع:":"Could not undo:","حفظ للكل (":"Save for all (","عرض المزيد":"Show more",
/* market prices */
"أسعار السوق ✕":"Market prices ✕","أسعار السوق":"Market prices","سعرك:":"Your price:","بيدوّر…":"Searching…",
"مفيش سعر معلن لـ «":"No published price for “","دوّرت في":"Searched","متجر":"stores",
"المتاجر المعتمدة":"the approved stores","ومفيش متجر نشر سعر للقطعة دي، ومش هخمّن رقم.":
"and no store published a price for this item, and I will not guess a number.",
"ردّوا من غير سعر:":"Replied with no price:","رفضوا البحث دلوقتي:":"Refused the search right now:",
"شامل الضريبة 19٪":"incl. 19% tax","سعرك أعلى":"Your price is higher","سعرك أقل":"Your price is lower",
"سعرك زي أرخص نتيجة":"Your price matches the cheapest result","أرخص نفس الموديل:":"Cheapest same model:",
"مفيش نفس الموديل — أقرب سعر من نفس الماركة (موديل مختلف):":"No same model — closest price from the same brand (different model):",
"— مش نفس القطعة، فمش مقارنة بسعرك":"— not the same item, so not a comparison with your price",
"مفيش نفس الموديل — أرخص سعر معروض ماركة تانية:":"No same model — cheapest shown price is another brand:",
"سعر اليورو النهاردة:":"Euro rate today:","سعر الصرف مش راجع دلوقتي، فالسعر باليورو بس":
"The exchange rate is not coming back right now, so the price is in euros only",
"نفس الموديل:":"Same model:","نتيجة":"results","مفيش نتيجة بنفس الموديل — دي منتجات قريبة":
"No result with the same model — these are close products","بحث: «":"Search: “","» في":"” in",
"نفس الماركة — موديل مختلف":"Same brand — different model","ماركة تانية — مش نفس القطعة":"Another brand — not the same item",
"مقارنة أسعار":"Price comparison","دوّر بكلمة تانية":"Search with another word","دوّر تاني":"Search again",
"حدّث النتائج":"Refresh results","الاسم عربي ومفيش موديل — اكتب رقم القطعة":"The name is Arabic with no model — enter the part number",
"رقم القطعة":"Part number","دوّر بالرقم ده":"Search with this number","بيدوّر على «":"Searching for “",
"تعذر جلب أسعار السوق (":"Could not fetch market prices (","ظاهر في المتجر":"Visible in store",
"مخفي من المتجر":"Hidden from store","افتحه وعدّله":"Open and edit it","حدّث سعره":"Update its price",
"المنتج ده موجود بالفعل":"This product already exists",
"لقيت منتج قريب من اللي بتضيفه. راجعه قبل النشر عشان مايبقاش عندك نسختين. مفيش حاجة اتنشرت لحد دلوقتي.":
"I found a product close to the one you are adding. Review it before publishing so you do not end up with two copies. Nothing has been published yet.",
"انشر برغم كده (منتج مختلف)":"Publish anyway (different product)",
/* product editor */
"تعديل المنتج":"Edit product","جيب البيانات من لينك":"Fetch details from a link",
"حط لينك صفحة المنتج من أي متجر، أو لينك ملف PDF (كتالوج أو داتاشيت)، وهنجيب الاسم ورقم القطعة والصور والوصف والمواصفات ونحطهم في الخانات الفاضية بس. اللي كتبته بنفسك مش بيتغير. ملف الـPDF بيترجم كمان: العربي بيتحط في الخانات، والأصل بتلاقيه تحت.":
"Paste a product-page link from any store, or a PDF link (catalog or datasheet), and we will fetch the name, part number, images, description and specs into the empty fields only. What you wrote yourself does not change. A PDF is translated too: Arabic goes in the fields, and the original is below.",
"افتح صفحة المنتج في المتصفح، اضغط Ctrl+A بعدين Ctrl+C، والصقها تحت. أو حط اللينك على طول لو الصفحة بتفتح.":
"Open the product page in the browser, press Ctrl+A then Ctrl+C, and paste it below. Or paste the link directly if the page opens.",
"رابط المنتج أو ملف PDF":"Product link or PDF file","أو الصق صفحة المنتج":"Or paste the product page",
"الصق هنا بالـ Ctrl+V":"Paste here with Ctrl+V","هات البيانات":"Fetch details","ترجم للعربي":"Translate to Arabic",
"شوف النص الأصلي قبل الترجمة":"See the original text before translation","شوف الترجمة العربية":"See the Arabic translation",
"اسم المنتج":"Product name","رقم المصنع (Part number)":"Manufacturer number (Part number)",
"مثال: 071461 12":"Example: 071461 12","الباركود الدولي (EAN)":"International barcode (EAN)","13 رقم":"13 digits",
"الأرقام دي بتظهر للعميل كشرائح تحت اسم المنتج، وبتساعد جوجل يعرف المنتج برقمه.":
"These numbers show to the customer as chips under the product name, and help Google know the product by its number.",
"حالة التوفر":"Availability","«غير متاح» بيسيب المنتج ظاهر في المتجر لكن بيمنع طلبه: شارة «غير متاح» على الكارت وفي صفحته، وزر الطلب بيقف.":
"“Unavailable” keeps the product visible in the store but blocks ordering it: an “Unavailable” badge on the card and its page, and the order button stops.",
"منتج مميز":"Featured product","عادة ما يتم شراؤها معًا":"Frequently bought together",
"اختار لحد منتجين يظهروا جنب المنتج ده في صفحته، بعلامة اختيار وإجمالي وزر واحد يضيفهم للسلة. من غير اختيار، البلوك مش بيظهر خالص.":
"Choose up to two products to show beside this one on its page, with a checkbox, a total and one button adding them to the cart. With no choice, the block does not show at all.",
"المختار":"Selected","من 2":"of 2","ابحث باسم المنتج أو الماركة":"Search by product name or brand",
"فيه تعديلات لسه متحفظتش.":"There are unsaved edits.","كمّل":"Continue","سيب التعديل":"Discard edits",
"إضافة المنتج":"Add product","حفظ التعديلات":"Save edits","معاينة زي الزبون":"Preview as the customer",
"بتفتح صفحة المنتج الحقيقية بكل اللي في الخانات دلوقتي، من غير حفظ. أي تعديل هناك بيرجع هنا.":
"Opens the real product page with everything currently in the fields, without saving. Any edit there comes back here.",
"فيديو المنتج":"Product video","هيتحط جوه صفحة المنتج زي ما هو":"It will sit inside the product page as it is",
"اعتمد اللينك ده":"Approve this link","مش بيتعرض جوه الصفحة":"Does not play inside the page",
"افتح اللينك":"Open the link","اعتمد الصورة واللينك":"Approve the image and link",
"متجر أوروبي":"European store","مفيش سعر عالمي مسجل للمنتج ده في السحب.":"No global price recorded for this product in the pull.",
"وافقت على السعر العالمي":"You approved the global price","رفضت السعر العالمي":"You rejected the global price",
"السعر العالمي":"Global price","أوافق على السعر ده":"I approve this price","أرفضه":"I reject it",
"المصدر: أسعار المتاجر الأوروبية اللي اتسحبت في 14 ديسمبر 2026. القرار بيتسجل على المنتج.":
"Source: European store prices pulled on 14 December 2026. The decision is recorded on the product.",
"قناة":"Channel","مطابق للقطعة":"Matches the item","مش متأكد إنه نفس القطعة — راجعه":"Not sure it is the same item — review it",
"اعتمد الفيديو ده":"Approve this video","فيديو":"Video",
"بنقرا اسم المنتج والماركة ورقم القطعة وندور على فيديو من قناة الشركة. الفيديو مش بيظهر على صفحة المنتج غير لما تعتمده.":
"We read the product name, brand and part number and look for a video from the company channel. The video does not show on the product page until you approve it.",
"المنشور دلوقتي":"Currently published","ظاهر على صفحة المنتج":"Showing on the product page",
"شيل الفيديو":"Remove the video","الفيديو المحفوظ مش بيتعرض":"The saved video does not play",
"اللينك المحفوظ للمنتج ده هو":"The saved link for this product is",
"والموقع مش بيسمح إنه يشتغل جوه صفحتنا، ومفيش صورة محفوظة له. يعني الصفحة بتطلع من غير فيديو دلوقتي.":
"and the site does not allow it to play inside our page, and there is no saved image for it. So the page shows without a video right now.",
"صلّح العرض":"Fix the display","معاينة — مفيش فيديو على صفحة المنتج لحد ما تعتمد":"Preview — no video on the product page until you approve",
"أو الصق لينك الفيديو":"Or paste the video link","أو بندور بإيه":"Or what do we search with",
"ماركة ورقم القطعة":"Brand and part number","بندور…":"Searching…","دور على فيديو تاني":"Search for another video",
"هات الفيديو":"Fetch the video","الاقتراحات دي من يوتيوب زي ما هي. اختار اللي يطابق القطعة بالظبط؛ اللي مش متأكد منه مكتوب عليه.":
"These suggestions are from YouTube as they are. Pick the one that matches the item exactly; the unsure ones are marked.",
"معاينة مباشرة زي ما العميل هيشوفها":"Live preview as the customer will see it",
"صيغة الصورة غير مدعومة.":"Image format not supported.","تعذر قراءة الصورة.":"Could not read the image.",
"اكتب رقم القطعة الأول، أو الصق لينك الفيديو.":"Enter the part number first, or paste the video link.",
"يوتيوب":"YouTube","المنصات":"The platforms","مش راضية ترد دلوقتي. جرّب تاني.":"are not responding right now. Try again.",
"مفيش نتايج للبحث ده. عدّل الكلمة وجرّب.":"No results for this search. Change the word and try.",
"تعذر البحث:":"Search failed:","سجلنا إنك وافقت على السعر العالمي.":"Recorded that you approved the global price.",
"سجلنا إنك رفضت السعر العالمي.":"Recorded that you rejected the global price.",
"تعذر تسجيل القرار:":"Could not record the decision:","الصق لينك كامل يبدأ بـ https.":"Paste a full link starting with https.",
"تعذر قراءة اللينك:":"Could not read the link:","الفيديو هينشر مع حفظ المنتج.":"The video will publish when the product is saved.",
"بيتنشر…":"Publishing…","الفيديو بقى ظاهر على صفحة المنتج.":"The video is now showing on the product page.",
"تعذر نشر الفيديو:":"Could not publish the video:","بنصلّح…":"Fixing…",
"الفيديو بقى بيتعرض على صفحة المنتج.":"The video now plays on the product page.",
"تعذر إصلاح الفيديو:":"Could not fix the video:","الفيديو اتشال من صفحة المنتج.":"The video was removed from the product page.",
"تعذر شيل الفيديو:":"Could not remove the video:","الحد الأقصى 8 صور للمنتج.":"Maximum 8 images per product.",
"الصورة نزلت من الكليبورد.":"The image came from the clipboard.",
"مفيش صورة في الكليبورد. انسخ الصورة الأول وبعدين اضغط تاني.":"No image in the clipboard. Copy the image first, then tap again.",
"المتصفح مش سامح بالوصول للكليبورد. اضغط Ctrl+V جوه الصفحة.":"The browser does not allow clipboard access. Press Ctrl+V inside the page.",
"الصورة دي هتكون الصورة الرئيسية للمنتج.":"This image will be the product's main image.",
"اضغط تخليها الرئيسية":"Tap to make it the main image","مسح الصورة":"Delete image","خليها الرئيسية":"Make it main",
"شيل المنتج":"Remove product","مفيش اختيار لسه — البلوك مش هيظهر في المتجر.":"No choice yet — the block will not show in the store.",
"اخترت منتجين، وده الحد الأقصى.":"You chose two products, and that is the maximum.",
"مفيش منتج بالاسم ده.":"No product with that name.","اتضاف. اضغط حفظ التعديلات عشان ينشر.":
"Added. Tap Save edits to publish.","اتشال. اضغط حفظ التعديلات عشان ينشر.":"Removed. Tap Save edits to publish.",
"فيه لوجو محفوظ للماركة دي.":"There is a saved logo for this brand.",
"مفيش لوجو محفوظ للماركة دي لسه.":"No saved logo for this brand yet.","الماركة من الاسم:":"Brand from the name:",
"صفحة الماركة":"Brand page","الصورة جاهزة. اضغط حفظ اللوجو.":"The image is ready. Tap Save logo.",
"اكتب اسم الماركة بالإنجليزي الأول.":"Write the brand name in English first.",
"اختار صورة اللوجو الأول.":"Choose the logo image first.","جارٍ حفظ اللوجو…":"Saving logo…",
"تم حفظ اللوجو. هيظهر في شريط الماركات وفي صفحة المنتج بعد نشر المنتج.":
"Logo saved. It will show in the brands strip and on the product page after the product is published.",
"تعذر حفظ اللوجو:":"Could not save the logo:","نفس الاسم":"Same name",
"الاسم جوّه اسم منتج موجود":"The name is inside an existing product name",
"اسم منتج موجود جوّه الاسم الجديد":"An existing product name is inside the new name",
"نفس الموديل":"Same model","ونفس الماركة":"and same brand","نفس الباركود":"Same barcode",
"جديد":"New","لايك نيو":"Like new","اكتب اسم المنتج أو وصفه الأول، وبعدين اضغط «ترجم للعربي».":
"Write the product name or description first, then tap “Translate to Arabic”.",
"جارٍ الترجمة…":"Translating…","تعذرت الترجمة.":"Translation failed.","مواصفة":"Spec","المواصفات":"Specs",
"تم جلب العربي:":"Arabic fetched:","الخانات مليانة، فالعربي اتحط تحت.":"The fields are full, so the Arabic was put below.",
"الترجمة العربية جاهزة تحت في «شوف الترجمة العربية».":"The Arabic translation is ready below in “See the Arabic translation”.",
"ثانية)":"seconds)","حط لينك المنتج، أو افتح صفحة المنتج واعمل Ctrl+A ثم Ctrl+C والصقها هنا.":
"Paste the product link, or open the product page, do Ctrl+A then Ctrl+C, and paste it here.",
"جارٍ قراءة الصفحة الملصوقة…":"Reading the pasted page…","جارٍ قراءة النص الملصوق…":"Reading the pasted text…",
"جارٍ فتح اللينك وجلب البيانات…":"Opening the link and fetching details…",
"تعذر جلب بيانات المنتج.":"Could not fetch the product details.","تم جلب:":"Fetched:",
". راجع كل خانة قبل الحفظ.":". Review every field before saving.",
"الصفحة اتقرأت بس مفيش بيانات جديدة تتضاف للخانات الفاضية.":"The page was read but there is no new data to add to the empty fields.",
"القسم:":"Category:","(قسم جديد، هيتضاف لما تحفظ)":"(new category, added when you save)",
"الملف اتقرأ من PDF.":"The file was read from the PDF.",
"الترجمة العربية للنص جاهزة تحت.":"The Arabic translation of the text is ready below.",
"الترجمة مش متاحة دلوقتي، فالنص الأصلي اتحط زي ما هو.":"Translation is not available right now, so the original text was put as it is.",
"السعر على الصفحة:":"Price on the page:","— سعر المتجر صاحب الصفحة، مش سعرك، فمش اتحط في خانة السعر.":
"— the price of the store that owns the page, not your price, so it was not put in the price field.",
"السعر مش منشور على الصفحة.":"The price is not published on the page.",
"تعذر جلب البيانات.":"Could not fetch the details.","جارٍ الحفظ…":"Saving…","جارٍ رفع الصورة":"Uploading image",
"جارٍ نشر المنتج في المتجر…":"Publishing the product in the store…",
"تعذر تخصيص رقم للمنتج، جرّب تاني.":"Could not assign a number to the product, try again.",
"تم تحديث المنتج ونشره":"Product updated and published","تمت إضافة المنتج ونشره":"Product added and published",
"اكتب اسم المنتج أولًا.":"Write the product name first.","تأكيد حفظ التعديلات؟":"Confirm saving the edits?",
"تأكيد إضافة المنتج؟":"Confirm adding the product?","بنحفظ التعديلات":"Saving the edits",
"بنضيف المنتج":"Adding the product","جارٍ الحذف…":"Deleting…","تم حذف المنتج من المتجر.":"Product deleted from the store.",
"تم حذف المنتج":"Product deleted","تعذر الحذف:":"Could not delete:",
"اكتب السعر الجديد في خانة السعر الأول، وبعدين اضغط حدّث سعره.":
"Write the new price in the price field first, then tap Update its price.",
"جارٍ تحديث السعر…":"Updating price…","اتحدّث سعر المنتج الموجود":"The existing product's price was updated",
"تعذر تحديث السعر:":"Could not update the price:",
/* categories */
"العدد اليدوية":"Hand tools","مفاتيح وأدوات ربط":"Wrenches & fastening tools","أطقم عدد يدوية":"Hand tool sets",
"عدد يدوية متنوعة":"Various hand tools","مطارق ومناشير يدوية":"Hammers & hand saws","مفكات وأدوات شد":"Screwdrivers & tightening tools",
"العدد الهوائية":"Air tools","عدد هوائية أخرى":"Other air tools","دباسات ومسدسات هواء":"Air staplers & guns",
"العدد الكهربائية":"Power tools","عدد كهربائية":"Power tools","مناشير كهربائية":"Electric saws",
"صواريخ وجلخ وقطع":"Grinders, grinding & cutting","أدوات القياس":"Measuring tools",
"أجهزة قياس متنوعة":"Various measuring devices","أجهزة القياس الكهربائية":"Electrical measuring devices",
"أجهزة قياس الأبعاد الدقيقة":"Precision measuring devices","مستلزمات العدد والورش":"Tool & workshop supplies",
"ملحقات العدد":"Tool accessories","بنط وريش تخريم":"Drill bits","تجهيزات ومستلزمات الورش":"Workshop equipment & supplies",
"أقراص قطع وتجليخ وصنفرة":"Cutting, grinding & sanding discs","السلامة المهنية":"Work safety",
"معدات الوقاية الشخصية":"Personal protective equipment","عدد يدوية":"Hand tools",
/* discounts */
"· مجدول حتى":"· scheduled until","حاليًا":"now","نسبة الخصم على":"Discount percent on",
"خصم لكل منتج":"Discount per product","منتج مسعّر":"priced products",
"النسبة دي على المنتج لوحده. اكتب النسبة جنب أي منتج واحفظ، وتقدر تعدّل كذا منتج وتحفظهم مرة واحدة.":
"This percent is on the product alone. Write the percent beside any product and save; you can edit several products and save them at once.",
"دوّر على منتج أو ماركة…":"Search for a product or brand…","بنعرض":"Showing",
"، دوّر بالاسم توصل لباقيهم.":", search by name to reach the rest.","حفظ التعديلات (":"Save edits (",
"جارٍ حفظ خصم":"Saving discount","منتج…":"products…","اتحفظ خصم":"Discount saved",
"تعذر حفظ الخصم:":"Could not save the discount:","٢ قطع":"2 pieces","٣ قطع":"3 pieces","٤ قطع وأكتر":"4 pieces and more",
"← خصم":"← discount","أكتر من":"More than","ج.م ← خصم":"EGP ← discount","شغّال دلوقتى:":"On now:",
"مفيش خصم تلقائى شغّال دلوقتى: كل الحقول فاضية وكل المفاتيح مقفولة، والسلة ما بتتغيرش خالص.":
"No automatic discount is on right now: all fields are empty and all switches are off, and the cart does not change at all.",
"الخصومات التلقائية بتشتغل لوحدها في السلة":"Automatic discounts work on their own in the cart",
"بنجيب الإعدادات…":"Fetching settings…","خصم حسب عدد القطع":"Discount by number of pieces",
"خصم حسب إجمالى السلة":"Discount by cart total","حفظ الخصومات التلقائية":"Save automatic discounts",
"أقل طلب":"Minimum order","لحد":"up to","استخدام":"uses","من غير حدود":"No limits",
"أكواد الخصم العميل بيكتبه في السلة":"Discount codes the customer types in the cart",
"مفيش أكواد لسه.":"No codes yet.","بنجيب الأكواد…":"Fetching codes…","الكود":"Code","توليد كود":"Generate code",
"النوع":"Type","نسبة ٪":"Percent %","مبلغ ثابت ج.م":"Fixed amount EGP","٣ أيام":"3 days","من غير حد":"No limit",
"الكود شغّال من غير تاريخ انتهاء.":"The code works with no expiry date.","خيارات أكتر":"More options",
"أضف الكود":"Add the code","اكتب الكود الأول.":"Write the code first.","اكتب قيمة الخصم.":"Write the discount value.",
"اتحفظ.":"Saved.","تعذر حفظ الكود:":"Could not save the code:",
"الخصومات خصم على منتج واحد، أو خصم واحد على كل المنتجات أو قسم. السعر الأصلي مش بيتغير، والعميل بيشوف القديم مشطوب.":
"Discounts: a discount on one product, or one discount on all products or a category. The original price does not change, and the customer sees the old one crossed out.",
"خصم جماعي قسم واحد أو الكل":"Bulk discount: one category or all","نسبة الخصم:":"Discount percent:",
"يطبق على":"Applies to","يبدأ (اختياري)":"Starts (optional)","ينتهي (اختياري)":"Ends (optional)",
"هيتطبق على":"Will apply to","أول 6 كمعاينة":"first 6 as a preview",
"مفيش منتجات مسعّرة في الاختيار ده.":"No priced products in this choice.",
"إزالة كل الخصومات":"Remove all discounts","اكتب أقل مبلغ والنسبة الأول، وبعدها شغّل القاعدة.":
"Write the minimum amount and the percent first, then turn the rule on.",
"اكتب النسبة الأول، وبعدها شغّل القاعدة.":"Write the percent first, then turn the rule on.",
"اتحفظت:":"Saved:",". السلة بتطبّقها من دلوقتى.":". The cart applies it from now.",
"اتحفظت، وكل المفاتيح مقفولة: مفيش خصم بيتطبق على أى سلة.":
"Saved, and all switches are off: no discount applies to any cart.","تعذر الحفظ.":"Could not save.",
"الكود شغّال لحد بكره.":"The code works until tomorrow.","الكود شغّال 3 أيام من النهاردة.":"The code works for 3 days from today.",
"الكود شغّال أسبوع من النهاردة.":"The code works for a week from today.",
"الكود شغّال شهر من النهاردة.":"The code works for a month from today.","اتحفظت حالة":"Saved the state of",
"كود.":"codes.","تعذر حفظ حالة الأكواد.":"Could not save the codes' state.",
"مفيش منتجات عليها خصم.":"No products have a discount.","إزالة الخصم من":"Remove the discount from",
"منتج؟":"products?","تطبيق خصم":"Apply a discount","% على":"% on","جارٍ التطبيق…":"Applying…",
"فيه عملية خصم سابقة لسه مكتملتش. استنى دقيقة وجرب تاني.":"A previous discount operation has not finished yet. Wait a minute and try again.",
"جارٍ تحديث المتجر…":"Updating the store…","تمت إزالة الخصومات":"Discounts removed",
"تم تفعيل الخصم على":"Discount activated on","تعذر إكمال العملية:":"Could not complete the operation:",
/* orders */
"تم التأكيد":"Confirmed","تم الشحن":"Shipped","تم التسليم":"Delivered","ملغي":"Cancelled",
"تعذر تحميل الطلبات":"Could not load orders","خصم كود":"Code discount","جاي من واتساب":"Came from WhatsApp",
"من الموقع":"From the website","الاسم:":"Name:","الموبايل:":"Mobile:","الموبايل: مش مكتوب":"Mobile: not written",
"العنوان:":"Address:","المنتجات:":"Products:","· الإجمالي:":"· Total:","يحدد عند التأكيد":"Set at confirmation",
"اطبع للعميل":"Print for the customer","رقم الواتساب ناقص":"WhatsApp number missing",
"اطلب تقييم":"Ask for a review","حذف الطلب":"Delete order",
"مش لاقي منتجات الطلب في الكتالوج، فمفيش تقييم يتعلق بيها.":
"Cannot find the order's products in the catalog, so there is no review to attach to them.",
"رقم الموبايل المخزن مش مكتمل، فمفيش محادثة واتساب تفتح عليه.":
"The stored mobile number is incomplete, so no WhatsApp chat opens on it.",
"العميل قيّم الطلب قبل كده، واللينك هو نفسه — لو حب يعدّل تقييمه.":
"The customer reviewed the order before, and the link is the same — if they want to edit their review.",
"اتفتح واتساب برسالة التقييم واللينك — ابعت الرسالة بنفسك.":"WhatsApp opened with the review message and link — send the message yourself.",
"تعذر تجهيز لينك التقييم:":"Could not prepare the review link:","طلب جديد وصل":"A new order arrived",
"طلبات جديدة وصلت":"New orders arrived","تعذر تحميل الطلبات (":"Could not load orders (",
"مفيش طلبات هنا":"No orders here","أول ما يجي طلب من الموقع هيظهر في القائمة دي.":
"When an order comes from the website it will show in this list.",
"الطلبات اللي جاية من الموقع، وحالتها.":"Orders coming from the website, and their status.",
"طلب":"orders","اضغط على الطلب تفتحه":"Tap an order to open it",
"سجل طلبات الموقع مش متاح دلوقتي، فالقائمة دي من قاعدة البيانات بس. الطلبات اللي جاية من الموقع هتظهر أول ما الخدمة ترجع.":
"The website order log is not available right now, so this list is from the database only. Website orders will show as soon as the service returns.",
"نسخة Firebase مش مقروءة دلوقتي، فالقائمة دي من سجل الموقع نفسه. الطلبات مش ضايعة.":
"The Firebase copy is not readable right now, so this list is from the website log itself. The orders are not lost.",
"معاينة الورقة زي ما هتطلع على A4":"Preview of the sheet as it will print on A4",
"الدولي أدوات ألمانية أصلية":"Aldawly — original German tools","ملخص طلب":"Order summary",
"رقم الطلب:":"Order number:","التاريخ:":"Date:","# المنتج الكمية":"# Product Quantity",
"السعر قبل الخصم":"Price before discount","قيمة الخصم":"Discount value","الإجمالي بعد الخصم":"Total after discount",
"مفيش أصناف مسجلة على الطلب.":"No items recorded on the order.","قبل الخصم":"Before discount",
"وفّرت بالخصم":"You saved with the discount","شكرًا لثقتك في الدولي.":"Thank you for trusting Aldawly.",
"طلبك وصلنا، وهنراجعه ونكلمك لتأكيد التفاصيل والتوصيل. لو محتاج أي مساعدة في التركيب أو الاستخدام، إحنا موجودين.":
"Your order reached us; we will review it and call you to confirm the details and delivery. If you need any help with fitting or use, we are here.",
"الأسعار بالجنيه المصري.":"Prices are in Egyptian pounds.","طلبك رقم":"Your order number",
"اتأكد وهنبدأ نجهزه":"is confirmed and we will start preparing it",
"شكراً لتواصلك معانا — الدولي":"Thanks for contacting us — Aldawly",
"اتشحن النهاردة وهيبقى معاك قريب":"was shipped today and will be with you soon","وصل":"arrived",
"شكراً لتواصلك معانا، ونتمنى يعجبك — الدولي":"Thanks for contacting us, and we hope you like it — Aldawly",
"اتلغى":"was cancelled","لو احتجت أى حاجة احنا تحت أمرك — الدولي":"If you need anything, we are at your service — Aldawly",
"اتحفظت الحالة، بس رقم الواتساب ناقص فمفيش رسالة تفتح.":"Status saved, but the WhatsApp number is missing so no message opens.",
"اتحفظت الحالة. المتصفح منع فتح واتساب — دوس زر واتساب جنب الطلب.":
"Status saved. The browser blocked opening WhatsApp — tap the WhatsApp button beside the order.",
"اتحفظت حالة الطلب":"Order status saved","تعذر حفظ حالة الطلب:":"Could not save the order status:",
"تأكيد الطلب هيقلّل الكمية. نكمل؟":"Confirming the order will reduce the quantity. Continue?",
"إلغاء الطلب هيرجع الكميات للمخزون. نكمل؟":"Cancelling the order will return the quantities to stock. Continue?",
"الطلب غير موجود.":"Order not found.","الطلب مفيهوش منتجات.":"The order has no products.",
"بيانات كمية غير صحيحة في الطلب.":"Incorrect quantity data in the order.",
"المنتج رقم":"Product number","مش موجود في المنتجات.":"is not in the products.",
"الكمية مش كافية للمنتج رقم":"Quantity is not enough for product number",". المتاح":". Available",
"والمطلوب":"and required","تم تحديث حالة الطلب":"Order status updated",
"تعذر تحديث الحالة:":"Could not update the status:","تم حذف الطلب":"Order deleted",
"أحذف الطلب":"Delete the order","تعذر حذف الطلب:":"Could not delete the order:",
/* reviews */
"تعذر تحميل التقييمات":"Could not load reviews","بدون نص":"No text","انشر التقييم":"Publish the review",
"التقييمات المستنية مش مسموح تقراها لسه":"Waiting reviews are not allowed to be read yet",
"افتح Firebase Console ← Firestore ← Rules الصق محتوى الملف اضغط Publish":
"Open Firebase Console ← Firestore ← Rules, paste the file content, press Publish",
"بعد النشر، التقييمات هتظهر هنا وهتقدر تنشرها أو تحذفها.":
"After publishing, reviews will show here and you can publish or delete them.",
"تعذر تحميل التقييمات (":"Could not load reviews (","مفيش تقييمات مستنية":"No waiting reviews",
"أي تقييم جديد من عميل هيقف هنا لحد ما توافق عليه.":"Any new customer review will wait here until you approve it.",
"التقييمات اللي مستنية موافقتك. مش بتظهر في المتجر غير لما تنشرها.":
"Reviews waiting for your approval. They do not show in the store until you publish them.",
"تقييم مستني":"waiting reviews","مفيش حذف من غير سؤال":"No deletion without asking",
"تم نشر التقييم":"Review published","تم حذف التقييم":"Review deleted","أنفذ الطلب":"Execute the request",
"تعذر تنفيذ الطلب:":"Could not execute the request:",
/* numbers */
"تعذر تحميل الأرقام":"Could not load numbers","7 أيام":"7 days","30 يوم":"30 days",
"مكان غير معروف":"Unknown place","أماكن تانية":"Other places","مصر — محافظة غير معروفة":"Egypt — unknown governorate",
"تعذر تحميل أماكن الزيارات":"Could not load visit places",
"الرقم جنب كل محافظة هو عدد الزوار: الزائر بيتحسب مرة واحدة في اليوم، فلو رجع يوم تاني بيتعد تاني. مش عدد فتحات الصفحات.":
"The number beside each governorate is the visitor count: a visitor counts once a day, and if they return another day they count again. It is not page opens.",
"زيارات الموقع — من أين":"Website visits — from where",
"أماكن الزيارات مش راجعة دلوقتي. حاول تاني":"Visit places are not coming back right now. Try again",
"تسجيل أماكن الزيارة مش شغال على قاعدة البيانات دي دلوقتي، فالبلوك فاضي. الزيارات نفسها بتتحسب عادي فوق.":
"Recording visit places is not working on this database right now, so the block is empty. The visits themselves count normally above.",
"لسه مفيش زيارات متسجلة":"No recorded visits yet",
"العدّ بدأ من دلوقتي. أول ما حد يفتح الموقع هيتكتب هنا المحافظة اللي دخل منها.":
"Counting started now. When someone opens the site, the governorate they came from will be written here.",
"زائر":"visitors","إجمالي الزوار في الفترة":"Total visitors in the period","العدّ شغال من يوم":"Counting has run since",
"، وأي زيارة قبله مش محسوبة هنا.":", and any visit before it is not counted here.",
"و«مكان غير معروف» دول زيارات اتسجلت قبل ما الفصل ده يتشغّل، فمكانهم مش متسجل — محسوبين في الإجمالي.":
"And “unknown place” are visits recorded before this split was turned on, so their place is not recorded — they are counted in the total.",
"المحافظة":"Governorate","زائر من الإجمالي":"visitors of the total","هيتم إخفاء":"Will hide",
"اتظبط. الأرقام دي مش هتتحسب من دلوقتي، والبيانات لسه موجودة.":
"Done. These numbers will not count from now, and the data is still there.",
"مقدرتش أنفذ المسح. جرّب تاني.":"I could not do the clearing. Try again.",
"رجعت الأرقام زي ما كانت.":"The numbers are back as they were.",
"مقدرتش أرجّع الأرقام. جرّب تاني.":"I could not bring the numbers back. Try again.",
"جوجل":"Google","فيسبوك":"Facebook","إنستجرام":"Instagram","تيك توك":"TikTok","شات جي بي تي":"ChatGPT",
"بينج":"Bing","دخول مباشر":"Direct entry","أخرى":"Other","إضافة للسلة":"Add to cart",
"ضغطات واتساب":"WhatsApp taps","مسح التقرير":"Clear the report","التقرير كله":"The whole report",
"— مخفي من أول":"— hidden since","استرجاع":"Restore",
"الأرقام دي مستخبية من التقرير، والبيانات نفسها موجودة:":"These numbers are hidden from the report, and the data itself is there:",
"مفيش أرقام مستخبية في التقرير ده.":"No hidden numbers in this report.",
"تعذر تحميل الأقدم:":"Could not load the oldest:","بقى طلب":"became an order",
"صفحة منتج":"Product page","صفحة منتج —":"Product page —","الكتالوج":"Catalog","المفضلة":"Favorites",
"الماركات":"Brands","صفحة ماركة":"Brand page","صفحة العروض":"Offers page","المساعد":"Assistant",
"المسح":"Scan","اتحذف الصف من سجل السلة":"The row was deleted from the cart log",
"تعذر حذف الصف:":"Could not delete the row:",
"كل مرة حد يضيف منتج للسلة، بتاريخها وساعتها. التوقيت بتوقيت القاهرة.":
"Every time someone adds a product to the cart, with its date and time. Times are Cairo time.",
"إضافات السلة مش راجعة دلوقتي.":"Cart additions are not coming back right now.",
"مفيش إضافات للسلة متسجلة لسه. أول ما حد يضيف منتج هتلاقيه هنا بتاريخه وساعته.":
"No cart additions recorded yet. When someone adds a product you will find it here with its date and time.",
"دي كل الإضافات المسجلة.":"These are all the recorded additions.","إضافات النهاردة":"Today's additions",
"إجمالي المسجّل":"Total recorded","إضافة معروضة":"additions shown","الأحدث فوق":"newest on top",
"آخر الإضافات":"Latest additions","الجهاز ده هيرجع يتحدد في الزيارات.":"This device will count in visits again.",
"الجهاز ده مش هيتحسب في الزيارات من دلوقتي.":"This device will not count in visits from now.",
"منتج من غير اسم":"Unnamed product","صفحات أخرى":"Other pages","الصفحة":"Page","فتحات":"opens",
"متحسبش زياراتى":"Do not count my visits","الجهاز ده مش بيتحسب":"This device is not counted",
"الجهاز ده بيتحسب":"This device is counted",
"الجهاز اللي بتفتح منه اللوحة دلوقتي مش بيتحسب في الزيارات. لو عايزه يرجع يتحدد، اضغط المفتاح تاني.":
"The device you are opening the panel from now is not counted in visits. If you want it counted again, tap the switch again.",
"آخر 30 يوم. اليوم بيتحسب بتوقيت القاهرة.":"Last 30 days. The day counts in Cairo time.",
"آخر 7 أيام":"Last 7 days","آخر 30 يوم":"Last 30 days","كل الوقت":"All time",
"زوار مختلفين":"different visitors","الزيارات — آخر 14 يوم":"Visits — last 14 days",
"مفيش بيانات بعد.":"No data yet.","مصادر الزيارات":"Visit sources","مفيش بيانات.":"No data.",
"أكتر منتجات اتشافت":"Most viewed products","أكتر صفحات":"Top pages",
"الرقم جنب كل صفحة هو عدد مرات فتحها.":"The number beside each page is how many times it was opened.",
"إضافة للسلة — آخر 30 يوم":"Add to cart — last 30 days",
"أي منتج الناس بتحطه في السلة، وعدد المرات.":"Any product people put in the cart, and how many times.",
"ضغطات واتساب — آخر 30 يوم":"WhatsApp taps — last 30 days",
"دي ضغطات على زرار واتساب، مش طلبات مؤكدة. الطلب بيبقى طلب لما العميل يبعته ويتأكد من اللوحة.":
"These are taps on the WhatsApp button, not confirmed orders. An order becomes an order when the customer sends it and it is confirmed from the panel.",
"المتجر مقفول دلوقتي — الموقع بيقول كده":"The store is closed now — the website says so",
"المتجر رجع يفتح — الموقع بيقول كده":"The store reopened — the website says so",
"الحالة اتسجلت بس الموقع لسه بيرد بالحالة القديمة":"The status was recorded but the website still answers with the old status",
"اتسجلت، بس الموقع لسه بيجيب الحالة القديمة":"Recorded, but the website still brings the old status",
"تعذر تغيير حالة المتجر:":"Could not change the store status:","دقيقة":"minute","دقيقتين":"two minutes",
"دقايق":"minutes","هيفتح بعد":"opens in","ساعة":"hour","ساعات":"hours","بنقفل المتجر…":"Closing the store…",
"بنفتح المتجر…":"Opening the store…","بنتأكد من الموقع":"Checking with the website",
"بنجيب حالة المتجر…":"Fetching the store status…","المتجر مقفول —":"Store closed —",
"هيفتح دلوقتي":"opens now","مقفول لحد ما تفتحه":"Closed until you open it","المتجر شغال":"Store is open",
"تغيير":"Change","افتح دلوقتى":"Open now","اقفل ساعة":"Close for an hour","اقفل ٣ ساعات":"Close for 3 hours",
"اقفل لحد بكرة الصبح ٨":"Close until tomorrow 8am","اقفل لحد ما أفتحه":"Close until I open it",
"إشعارات الموبايل OneSignal":"Mobile notifications OneSignal","بنجيب حالة الإشعارات…":"Fetching notification status…",
"مفتاح OneSignal (App API key)":"OneSignal key (App API key)","حفظ المفتاح":"Save the key",
"المفتاح ده هو اللي بيخلي الموقع يبعت الإشعار على تليفونك. مفيش حد يقدر يقراه بعد الحفظ، لا أنا ولا إنت.":
"This key is what lets the website send the notification to your phone. Nobody can read it after saving, not me and not you.",
"إرسال إشعار تجريبي":"Send a test notification","فعّل الإشعارات على الجهاز ده":"Enable notifications on this device",
"مش قادر أقرا الحالة:":"Cannot read the status:",
"مفيش مفتاح محفوظ. الصق المفتاح من OneSignal تحت واحفظه.":"No saved key. Paste the key from OneSignal below and save it.",
"OneSignal قابلة المفتاح ✅":"OneSignal accepted the key ✅","معرفتش أسأل OneSignal دلوقتي.":"I could not ask OneSignal right now.",
"الإشعارات بتوصل":"Notifications reach","جهاز":"device","أجهزة":"devices",
"(كمبيوتر بس — مفيش تليفون بيستلم). اضغط «فعّل الإشعارات على الجهاز ده» من تليفونك.":
"(computer only — no phone receives). Tap “Enable notifications on this device” from your phone.",
"مفيش جهاز بيستلم دلوقتي:":"No device receives right now:",
"مفيش جهاز مفعّل للإشعارات. اضغط «فعّل الإشعارات على الجهاز ده» من تليفونك مرة واحدة.":
"No device has notifications enabled. Tap “Enable notifications on this device” from your phone once.",
"مفتاح محفوظ بيبدأ بـ":"Saved key starting with","تعذر قراءة حالة الإشعارات.":"Could not read the notification status.",
"الصق المفتاح الأول.":"Paste the key first.","بنجرب المفتاح ونحفظه…":"Testing the key and saving it…",
"المفتاح مش مقبول:":"The key is not accepted:","رد":"Reply","اتحفظ المفتاح. بجرب الإشعار…":"Key saved. Testing the notification…",
"الإشعار التجريبي اتبعت. لو مش وصل، اضغط «فعّل الإشعارات على الجهاز ده» الأول.":
"The test notification was sent. If it did not arrive, tap “Enable notifications on this device” first.",
"المفتاح اتحفظ بس الإرسال فشل:":"The key was saved but sending failed:","سبب غير معروف":"Unknown reason",
"تعذر حفظ المفتاح دلوقتي.":"Could not save the key right now.","بيبعت إشعار تجريبي…":"Sending a test notification…",
"الإشعار التجريبي اتبعت.":"The test notification was sent.","الإرسال فشل:":"Sending failed:",
"تعذر إرسال الإشعار التجريبي.":"Could not send the test notification.",
"لسه مفيش أيام متسجلة.":"No recorded days yet.","زيارات الموقع":"Website visits","كل الأرقام":"All numbers",
"الرقم الكبير عدد فتحات الصفحة، وتحته عدد الزوار. آخر 7 أيام:":
"The big number is page opens, and under it the visitor count. Last 7 days:","الأرقام لسه":"Numbers still",
/* customers */
"تعذر تحميل العملاء":"Could not load customers","تعذر تحميل العملاء (":"Could not load customers (",
"مفيش عميل مطابق للبحث":"No customer matches the search","مفيش حسابات عملاء لسه":"No customer accounts yet",
"جرّب اسم أو رقم أو بريد تاني.":"Try another name, number or email.",
"أول ما عميل يعمل حساب من صفحة الدخول هيظهر هنا.":"When a customer makes an account from the login page, they will show here.",
"الحساب اتعمل:":"Account created:","آخر دخول:":"Last login:","طلبات الموقع:":"Website orders:",
"· آخر طلب":"· last order","كلمة سر مؤقتة":"Temporary password",
"حسابات العملاء اللي اتعملت من صفحة دخول الدولي، وطلبات كل عميل.":
"Customer accounts made from the Aldawly login page, and each customer's orders.",
"ابحث بالاسم أو رقم الموبايل أو البريد":"Search by name, mobile number or email",
"عميل":"customers","قاعدة بيانات العملاء":"Customer database","إيقاف حساب":"Suspend account",
"تفعيل حساب":"Activate account","اكتب كلمة سر مؤقتة للعميل (8 على الأقل)، وابعتها له بنفسك:":
"Write a temporary password for the customer (8 at least), and send it to them yourself:",
"كلمة السر المؤقتة لازم تكون 8 على الأقل":"The temporary password must be at least 8",
"اتعملت كلمة السر المؤقتة":"Temporary password created","تم إيقاف الحساب":"Account suspended",
"تم تفعيل الحساب":"Account activated","تعذر تنفيذ الإجراء":"Could not do the action",
"اتصال":"Call","موقوف":"Suspended",
/* POS */
"الكاشير · الدولي":"Cashier · Aldawly","الدولي · الكاشير":"Aldawly · Cashier","التكاليف":"Costs",
"مسح الباركود":"Scan barcode","وجّه الكاميرا للباركود…":"Point the camera at the barcode…",
"بيع جديد":"New sale","بالكود":"By code","مسح باركود بالكاميرا":"Scan barcode with camera",
"الفاتورة":"Invoice","خصم (اختياري)":"Discount (optional)","مصاريف الشحن (جنيه)":"Shipping cost (EGP)",
"المدفوع / العربون (جنيه)":"Paid / deposit (EGP)","العميل والدفع":"Customer & payment",
"اسم العميل (اختياري)":"Customer name (optional)","موبايل العميل (اختياري)":"Customer mobile (optional)",
"اختر المحافظة…":"Choose the governorate…","العنوان (اختياري)":"Address (optional)",
"طريقة الدفع":"Payment method","حفظ الفاتورة":"Save invoice","طباعة 58مم":"Print 58mm","طباعة A4":"Print A4",
"إرسال واتساب للعميل":"Send WhatsApp to the customer","فاتورة جديدة":"New invoice",
"احفظ الفاتورة الأول، وبعدين اطبع أو ابعت واتساب.":"Save the invoice first, then print or send WhatsApp.",
"مبيعات اليوم":"Today's sales","تبدأ فاتورة جديدة وتمسح الحالية غير المحفوظة؟":
"Start a new invoice and clear the current unsaved one?",
"مفيش منتج مطابق. جرّب كلمة تانية أو الكود.":"No matching product. Try another word or the code.",
"المخزون غير محدد":"Stock not set","المخزون":"Stock","السعر عند الاستفسار — اكتب سعر البيع":
"Price on request — write the selling price","سعر البيع":"Selling price","إضافة":"Add",
"اكتب سعر بيع المنتج الأول — سعره عند الاستفسار ومش هنخترع سعر.":
"Write the product's selling price first — its price is on request and we will not invent a price.",
"اتضاف:":"Added:","المنتج موجود بس سعره عند الاستفسار — اكتب سعر البيع واضغط إضافة.":
"The product exists but its price is on request — write the selling price and tap Add.",
"مفيش منتج بالكود ده. دي نتائج البحث عنه:":"No product with that code. These are the search results for it:",
"الفاتورة فاضية. ابحث عن منتج أو امسح باركود.":"The invoice is empty. Search for a product or scan a barcode.",
"سعر البيع (جنيه)":"Selling price (EGP)","المخزون قبل البيع":"Stock before sale",
"إجمالي البند":"Line total","سعر البيع لازم يكون رقم أكبر من صفر.":"The selling price must be a number above zero.",
"خصم −":"Discount −","المدفوع / العربون":"Paid / deposit","المتبقي 0 ج.م":"Remaining 0 EGP",
"· الباقي للعميل":"· change for the customer","الفاتورة فاضية. ضيف منتج الأول.":
"The invoice is empty. Add a product first.","في بند من غير سعر أو كمية صحيحة.":
"There is a line without a correct price or quantity.",
"الدفع عند الاستلام من غير عربون. متأكد؟":"Cash on delivery with no deposit. Are you sure?",
"المخزون المسجل أقل من الكمية المباعة في:":"Recorded stock is less than the sold quantity in:",
"المخزون اتغير:":"Stock changed:","المتاح":"Available","اتحفظت الفاتورة":"Invoice saved",
". تقدر تطبعها أو تبعتها واتساب، أو تبدأ فاتورة جديدة.":
". You can print it or send it on WhatsApp, or start a new invoice.","(غير محفوظة)":"(unsaved)",
"الدولي للعدد الأصلية والمستوردة — طنطا":"Aldawly for original & imported tools — Tanta",
"واتساب:":"WhatsApp:","فاتورة:":"Invoice:","العميل:":"Customer:","المنتج كمية سعر إجمالي":"Product Qty Price Total",
"الدفع:":"Payment:","شكرًا لتعاملكم مع الدولي":"Thank you for dealing with Aldawly",
"للاستفسار واتساب:":"For inquiries, WhatsApp:","مفيش فاتورة للطباعة. ضيف منتج الأول.":
"No invoice to print. Add a product first.","الفاتورة لسه ما اتحفظتش. تطبعها كده؟":
"The invoice is not saved yet. Print it like this?","فاتورة الدولي":"Aldawly invoice","خصم:":"Discount:",
"الشحن:":"Shipping:","الإجمالي:":"Total:","المتبقي:":"Remaining:",
"الدولي للعدد الأصلية والمستوردة — واتساب":"Aldawly for original & imported tools — WhatsApp",
"مفيش فاتورة. ضيف منتج الأول.":"No invoice. Add a product first.",
"اكتب رقم موبايل العميل صح الأول (01xxxxxxxxx).":"Write the customer's mobile number correctly first (01xxxxxxxxx).",
"الفاتورة لسه ما اتحفظتش. تبعتها كده؟":"The invoice is not saved yet. Send it like this?",
"تعذر تحميل مبيعات اليوم:":"Could not load today's sales:","فاتورة النهاردة":"invoices today",
"إجمالي المبيعات (ج.م)":"Total sales (EGP)","متبقي على العملاء (ج.م)":"Remaining on customers (EGP)",
"المدفوع فعليًا النهاردة:":"Actually paid today:",
"ج.م. اضغط أي فاتورة عشان تعيد طباعتها أو تبعتها.":"EGP. Tap any invoice to reprint or send it.",
"عميل المحل":"Store customer","لسه مفيش مبيعات محفوظة النهاردة.":"No saved sales today yet.",
"فاتورة":"Invoice","— إجمالي":"— total","جارٍ فتح الكاميرا…":"Opening camera…",
"جارٍ تجهيز المسح…":"Preparing the scan…",
"تعذر فتح الكاميرا. اتأكد من صلاحية الكاميرا، أو اكتب الكود يدويًا واضغط «بالكود».":
"Could not open the camera. Check the camera permission, or type the code manually and tap “By code”.",
"تعذر تحميل المنتجات:":"Could not load products:","كاش":"Cash","فودافون كاش":"Vodafone Cash",
"إنستا باي":"InstaPay","عند الاستلام":"On delivery",
"القاهرة":"Cairo","الجيزة":"Giza","الإسكندرية":"Alexandria","الغربية":"Gharbia","الدقهلية":"Dakahlia",
"الشرقية":"Sharqia","المنوفية":"Monufia","القليوبية":"Qalyubia","البحيرة":"Beheira","كفر الشيخ":"Kafr El Sheikh",
"دمياط":"Damietta","بورسعيد":"Port Said","الإسماعيلية":"Ismailia","السويس":"Suez","الفيوم":"Fayoum",
"بني سويف":"Beni Suef","المنيا":"Minya","أسيوط":"Asyut","سوهاج":"Sohag","قنا":"Qena","الأقصر":"Luxor",
"أسوان":"Aswan","البحر الأحمر":"Red Sea","الوادي الجديد":"New Valley","مطروح":"Matrouh",
"شمال سيناء":"North Sinai","جنوب سيناء":"South Sinai",
/* prices / costs */
"تقرير الأسعار · الدولي":"Price report · Aldawly","تقرير الأسعار":"Price report",
"الدولي تقرير الأسعار":"Aldawly price report","استفسار":"Inquiry","متزامن":"Synced",
"مشكلة في التحميل أو الحفظ":"Problem loading or saving",
"18 سعر براند رسمي + باقي الأصناف تقديري - أقل سعر سوق، بدون شحن وجمارك 24-12-2026":
"18 official brand prices + the rest estimated — lowest market price, without shipping and customs 24-12-2026",
"إجمالى أسعار «المفروض» على كل الأصناف اللى عندها تكلفة":"Total “should-be” prices on all items that have a cost",
"جنيه · هامش":"EGP · margin","صنف محتاج رفع سعر ·":"items need a price rise ·","عندهم سعر من":"they have a price from",
"تحت التكلفة · الفرق المطلوب":"under cost · required difference",
"مفيش تكاليف محفوظة لحد دلوقتى. اكتب تكلفة أى صنف فى الخانة بتاعته وهتتحفظ على طول.":
"No saved costs so far. Write any item's cost in its field and it saves right away.",
"صنف بسعر البراند الرسمي، و":"items at the official brand price, and",
"صنف تقديرى - أقل سعر سوق — وأول ما تكتب رقمك بتشيل العلامة.":
"estimated items — lowest market price — and once you write your number the mark goes away.",
"تحت التكلفة":"Under cost","سعره أقل من تكلفته":"Its price is below its cost",
"محتاج رفع سعر":"Needs a price rise","أقل من المفروض":"Below the should-be",
"على الاستفسار":"On request","من غير سعر ثابت":"No fixed price","بدون تكلفة":"No cost",
"لسه محتاج تكلفة":"Still needs a cost","دوّر باسم الصنف أو الماركة":"Search by item name or brand",
"صنف":"items","ماركة":"brand","قسم":"category","آخر حفظ للتكاليف:":"Last cost save:",
"التكاليف لسه محتاجة حفظ":"Costs still need saving","مفيش أصناف فى الفلتر ده.":"No items in this filter.",
"تنزيل CSV":"Download CSV","مشاركة التقرير":"Share the report",
"المفروض = التكلفة ÷ (1 − الهامش)، مقرّبة لفوق. الأرقام دى اقتراح للبيع، مش تغيير تلقائى لأسعار المتجر.":
"Should-be = cost ÷ (1 − margin), rounded up. These figures are a selling suggestion, not an automatic change to store prices.",
"محتاج رفع":"Needs a rise","تمام":"OK","سعر البراند الرسمي":"Official brand price",
"تقديري - أقل سعر سوق":"Estimated — lowest market price","· خصم":"· discount","التكلفة":"Cost",
"المفروض":"Should-be","اكتب التكلفة عشان يتحسب المفروض":"Write the cost so the should-be is calculated",
"من غير سعر ثابت — المفروض":"No fixed price — should-be","جنيه لما حد يسأل":"EGP when someone asks",
"محتاج":"Needs","تحت التكلفة بـ":"Under cost by","هامش":"Margin","سعره أعلى من المفروض بـ":"Its price is above the should-be by",
"صنف ·":"items ·","مفيش محتاج رفع":"Nothing needs a rise","· ناقص":"· short","اتحفظ ·":"Saved ·",
"خطأ فى الحفظ:":"Save error:","التكلفة متحفظتش. جرّب تانى.":"The cost was not saved. Try again.",
"الصنف":"Item","الماركة":"Brand","سعره":"Its price","الفرق":"Difference","الهامش %":"Margin %",
"الحالة":"Status","تقديرى":"Estimated","صنف محتاج رفع سعر · الفرق":"items need a price rise · difference",
"— بدون تكلفة":"— no cost","· التكلفة":"· cost","· المفروض":"· should-be","· على الاستفسار":"· on request",
"· سعره":"· its price","· محتاج +":"· needs +","· سعر البراند الرسمي":"· official brand price",
"· تقديري - أقل سعر سوق":"· estimated — lowest market price","التقرير اتنسخ":"Report copied",
"مش عارف أنسخ التقرير":"I cannot copy the report","جارٍ إضافة أسعار التكاليف…":"Adding cost prices…",
"التقرير متحمّلش:":"The report did not load:"
};

/* Phrase replacements for longer/dynamic text, longest first at runtime. */
var P=[
["الإجمالي","Total"],["المتبقي","Remaining"],["الخصم","Discount"],["الشحن","Shipping"],["السعر","Price"],
["الكمية","Quantity"],["الاسم","Name"],["العنوان","Address"],["الموبايل","Mobile"],["المحافظة","Governorate"],
["التاريخ","Date"],["الحالة","Status"],["القيمة","Value"],["المدة","Duration"],["العملاء","Customers"],
["الطلبات","Orders"],["المنتجات","Products"],["الخصومات","Discounts"],["التقييمات","Reviews"],
["الأرقام","Numbers"],["الرئيسية","Home"],["الكاشير","Cashier"],["السلة","Cart"],["اللوحة","Panel"],
["الموقع","Store"],["البيانات","Details"],["الصور","Images"],["الفيديو","Video"],["الوصف","Description"],
["الظهور","Visibility"],["الماركة","Brand"],["القسم","Category"],["العميل","Customer"],
["الفاتورة","Invoice"],["المخزون","Stock"],["التكلفة","Cost"],["المفروض","Should-be"],
["الصنف","Item"],["الهامش","Margin"],["الفرق","Difference"],["المنتج","Product"],["الطلب","Order"],
["لوحة الإدارة","Admin panel"],["السعر عند الاستفسار","Price on request"],["عند الاستفسار","On request"],
["جارٍ التحميل","Loading"],["جارٍ الحفظ","Saving"],["جارٍ الحذف","Deleting"],["جارٍ التطبيق","Applying"],
["جارٍ تحديث","Updating"],["جارٍ فتح","Opening"],["جارٍ تجهيز","Preparing"],["جارٍ رفع","Uploading"],
["جارٍ نشر","Publishing"],["جارٍ قراءة","Reading"],["جارٍ الترجمة","Translating"],
["تعذر تحميل","Could not load"],["تعذر حفظ","Could not save"],["تعذر حذف","Could not delete"],
["تعذر جلب","Could not fetch"],["تعذر قراءة","Could not read"],["تعذر نشر","Could not publish"],
["تعذر إصلاح","Could not fix"],["تعذر شيل","Could not remove"],["تعذر تحديث","Could not update"],
["تعذر تغيير","Could not change"],["تعذر تنفيذ","Could not do"],["تعذر إكمال","Could not complete"],
["تعذر تسجيل","Could not record"],["تعذر البحث","Search failed"],["تعذر الرجوع","Could not undo"],
["مفيش حاجة","Nothing"],["مفيش منتجات","No products"],["مفيش طلبات","No orders"],["مفيش أكواد","No codes"],
["مفيش نسخ","No backups"],["مفيش بيانات","No data"],["مفيش نتائج","No results"],["مفيش سعر","No price"],
["مفيش فيديو","No video"],["مفيش صورة","No image"],["مفيش اختيار","No choice"],["مفيش جهاز","No device"],
["مفيش عميل","No customer"],["مفيش حسابات","No accounts"],["مفيش تقييمات","No reviews"],
["مفيش إضافات","No additions"],["مفيش أصناف","No items"],["مفيش تكاليف","No costs"],
["اكتب السعر","Write the price"],["اكتب اسم","Write the name"],["اكتب كلمة","Write the password"],
["اكتب رقم","Write the number"],["اكتب الكود","Write the code"],["اكتب قيمة","Write the value"],
["اكتب التكلفة","Write the cost"],["اكتب أقل","Write the minimum"],["اكتب النسبة","Write the percent"],
["حفظ التعديلات","Save edits"],["حفظ الخصومات","Save discounts"],["حفظ الفاتورة","Save invoice"],
["حفظ السعر","Save price"],["حفظ المفتاح","Save the key"],["حفظ اللوجو","Save logo"],
["آخر 30 يوم","Last 30 days"],["آخر 7 أيام","Last 7 days"],["آخر 14 يوم","Last 14 days"],
["طلبات جديدة","New orders"],["زيارات الموقع","Website visits"],["زيارات النهاردة","Visits today"],
["إضافة للسلة","Add to cart"],["ضغطات واتساب","WhatsApp taps"],["حذف الطلب","Delete order"],
["تعديل السعر","Edit price"],["تعديل المنتج","Edit product"],["منتج جديد","New product"],
["كل المنتجات","All products"],["كل الماركات","All brands"],["كل الطلبات","All orders"],
["أسعار السوق","Market prices"],["السعر العالمي","Global price"],["سعر الصرف","Exchange rate"],
["رقم القطعة","Part number"],["رقم الطلب","Order number"],["اسم المنتج","Product name"],
["اسم العميل","Customer name"],["رقم الموبايل","Mobile number"],["طريقة الدفع","Payment method"],
["حالة التوفر","Availability"],["ظاهر في المتجر","Visible in store"],["مخفي من المتجر","Hidden from store"],
["تحت التكلفة","Under cost"],["محتاج رفع سعر","Needs a price rise"],["سعر البراند الرسمي","Official brand price"],
["تقديري - أقل سعر سوق","Estimated — lowest market price"],["تقديرى - أقل سعر سوق","Estimated — lowest market price"],
["من غير سعر","No price"],["من غير صورة","No image"],["من غير حدود","No limits"],["من غير حد","No limit"],
["على واتساب","on WhatsApp"],["في المتجر","in the store"],["من المتجر","from the store"],
["على صفحة المنتج","on the product page"],["صفحة المنتج","product page"],["صفحة الماركة","brand page"],
["حاول تاني","Try again"],["جرّب تاني","Try again"],["جرب تاني","Try again"],
["اتحفظ","Saved"],["اتحفظت","Saved"],["تم الحفظ","Saved"],["تم حذف","Deleted"],["تم نشر","Published"],
["تم تفعيل","Activated"],["تم إيقاف","Suspended"],["تم تحديث","Updated"],["تمت إضافة","Added"],
["اتشال","Removed"],["اتضاف","Added"],["اتعملت","Created"],["اتلغى","Cancelled"],["اتأكد","Confirmed"],
["اتشحن","Shipped"],["هيظهر","will show"],["هيتطبق","will apply"],["هيفتح","opens"],["هيبقى","will be"],
["دلوقتي","now"],["دلوقتى","now"],["النهاردة","today"],["بكره","tomorrow"],["إمبارح","yesterday"],
["أول ما","When"],["بعد ما","after"],["قبل ما","before"],["عشان","so"],["علشان","so"],
["منتجات","products"],["منتج","product"],["طلبات","orders"],["طلب","order"],["عملاء","customers"],
["عميل","customer"],["تقييمات","reviews"],["تقييم","review"],["خصومات","discounts"],["خصم","discount"],
["أكواد","codes"],["كود","code"],["أسعار","prices"],["سعر","price"],["كمية","quantity"],
["مخزون","stock"],["فاتورة","invoice"],["فواتير","invoices"],["مبيعات","sales"],["زيارات","visits"],
["زوار","visitors"],["زائر","visitor"],["صفحات","pages"],["صفحة","page"],["أقسام","categories"],
["قسم","category"],["ماركات","brands"],["ماركة","brand"],["صور","images"],["صورة","image"],
["فيديو","video"],["لوجو","logo"],["باركود","barcode"],["تكلفة","cost"],["تكاليف","costs"],
["هامش","margin"],["صنف","item"],["أصناف","items"],["جهاز","device"],["أجهزة","devices"],
["إشعارات","notifications"],["إشعار","notification"],["مفتاح","key"],["حساب","account"],
["حسابات","accounts"],["كلمة السر","password"],["كلمة المرور","password"],["اسم المستخدم","username"],
["موبايل","mobile"],["هاتف","phone"],["عنوان","address"],["محافظة","governorate"],["اسم","name"],
["وصف","description"],["مواصفات","specs"],["بيانات","details"],["إعدادات","settings"],
["حالة","status"],["قيمة","value"],["نسبة","percent"],["مبلغ","amount"],["عملة","currency"],
["يورو","euro"],["دولار","dollar"],["جنيه","EGP"],["ج.م","EGP"],["شحن","shipping"],
["دفع","payment"],["مدفوع","paid"],["عربون","deposit"],["متبقي","remaining"],["إجمالي","total"],
["مجموع","subtotal"],["كاش","cash"],["كاشير","cashier"],["سلة","cart"],["مفضلة","favorites"],
["مساعد","assistant"],["عروض","offers"],["أرقام","numbers"],["رقم","number"],["لينك","link"],
["رابط","link"],["ملف","file"],["نص","text"],["كلمة","word"],["بحث","search"],["نتائج","results"],
["نتيجة","result"],["متاجر","stores"],["متجر","store"],["سوق","market"],["عالمي","global"],
["رسمي","official"],["تقديري","estimated"],["تقديرى","estimated"],["أصلي","original"],
["أصلية","original"],["ألماني","German"],["ألمانية","German"],["مستورد","imported"],
["مستوردة","imported"],["احترافي","professional"],["احترافية","professional"],
["عدد يدوية","hand tools"],["عدد كهربائية","power tools"],["عدد هوائية","air tools"],["عدد","tools"],
["طقم","set"],["مفتاح","wrench"],["مفك","screwdriver"],["بنسة","pliers"],["كماشة","pliers"],
["قصافة","cutter"],["شاكوش","hammer"],["مطرقة","hammer"],["منشار","saw"],["دريل","drill"],
["شنيور","drill"],["هلتي","rotary hammer"],["هيلتي","rotary hammer"],["صاروخ","angle grinder"],
["صنفرة","sander"],["بنطة","drill bit"],["بنط","drill bits"],["لقم","sockets"],["لقمة","socket"],
["راتشيت","ratchet"],["بوكليز","caliper"],["متر","tape measure"],["ليزر","laser"],["قياس","measuring"],
["جهاز","device"],["أداة","tool"],["بوصة","inch"],["مم","mm"],["قطعة","piece"],["قطع","pieces"],
["كهربائي","electric"],["كهربائية","electric"],["هوائي","air"],["هوائية","air"],["بطارية","battery"],
["جلد","leather"],["حديد","iron"],["خشب","wood"],["خرسانة","concrete"],["زجاج","glass"],
["بلاستيك","plastic"],["ستانلس","stainless"],["مغناطيسي","magnetic"],["قابل للتعديل","adjustable"],
["تليسكوبي","telescopic"],["زاوية","angle"],["صدمات","impact"],["برشام","rivet"],["خرامة","punch"],
["كشاف","light"],["لمبة","lamp"],["حرارة","temperature"],["ضغط","pressure"],["هواء","air"],
["خرطوم","hose"],["بكرة","reel"],["حزام","belt"],["نظارة","glasses"],["سلامة","safety"],
["قفاز","gloves"],["خوذة","helmet"],["سلم","ladder"],["عربة","trolley"],["صندوق","box"],
["شنطة","bag"],["حقيبة","bag"],["علبة","case"],["حامل","holder"],["قاعدة","base"],
["محول","adapter"],["وصلة","extension"],["سداسي","hex"],["نجمة","torx"],["توركس","torx"],
["صليبة","phillips"],["رفع","lifting"],["تثبيت","fixing"],["قطع","cutting"],["تجليخ","grinding"],
["تخريم","drilling"],["لحام","welding"],["تنظيف","cleaning"],["شفط","suction"],["مضخة","pump"],
["كمبروسر","compressor"],["مسدس","gun"],["دباسة","stapler"],["مسمار","screw"],["مسامير","screws"],
["صامولة","nut"],["سلسلة","chain"],["حبل","rope"],["كابل","cable"],["فيشة","plug"],
["مقاس","size"],["مقاسات","sizes"],["طول","length"],["عرض","width"],["وزن","weight"],
["قوة","power"],["سرعة","speed"],["عزم","torque"],["جهد","voltage"],["تيار","current"],
["الدولي","Aldawly"],["محمود","Mahmoud"],["واتساب","WhatsApp"],["فيسبوك","Facebook"],
["إنستجرام","Instagram"],["يوتيوب","YouTube"],["جوجل","Google"],["تيك توك","TikTok"],
["يوم","day"],["أيام","days"],["أسبوع","week"],["شهر","month"],["ساعة","hour"],["ساعات","hours"],
["دقيقة","minute"],["دقايق","minutes"],["ثانية","seconds"],["الكل","all"],["كل","all"],
["جديد","new"],["قديم","old"],["أحدث","newest"],["أكتر","more"],["أقل","less"],["أعلى","higher"],
["أرخص","cheapest"],["نفس","same"],["تاني","another"],["تانى","another"],["أخرى","other"],
["غير","not"],["بدون","without"],["مع","with"],["من","from"],["إلى","to"],["في","in"],["على","on"]
];
P.sort(function(a,b){return b[0].length-a[0].length});

function tr(s){
 if(!s||!/[\u0600-\u06FF]/.test(s))return s;
 var lead=(s.match(/^\s*/)||[""])[0],trail=(s.match(/\s*$/)||[""])[0],core=s.trim();
 if(D[core])return lead+D[core]+trail;
 var out=core;
 for(var i=0;i<P.length;i++){if(out.indexOf(P[i][0])>-1)out=out.split(P[i][0]).join(P[i][1])}
 out=out.replace(/[٠-٩]/g,function(d){return "٠١٢٣٤٥٦٧٨٩".indexOf(d)});
 out=out.replace(/٪/g,"%").replace(/،/g,",");
 return lead+out+trail;
}
function skip(el){
 return !el||(el.closest&&el.closest("#dwAdminLangBtn,input,textarea,[data-no-lang]"));
}
function walk(root){
 if(!root)return;
 var tw=document.createTreeWalker(root,NodeFilter.SHOW_TEXT,{acceptNode:function(n){
   var p=n.parentNode;if(!p)return NodeFilter.FILTER_REJECT;
   var tag=p.nodeName;if(tag==="SCRIPT"||tag==="STYLE"||tag==="TEXTAREA")return NodeFilter.FILTER_REJECT;
   if(skip(p))return NodeFilter.FILTER_REJECT;
   return /[\u0600-\u06FF]/.test(n.nodeValue)?NodeFilter.FILTER_ACCEPT:NodeFilter.FILTER_REJECT}});
 var nodes=[];while(tw.nextNode())nodes.push(tw.currentNode);
 nodes.forEach(function(n){var v=tr(n.nodeValue);if(v!==n.nodeValue)n.nodeValue=v});
 var els=root.querySelectorAll?root.querySelectorAll("[placeholder],[title],[aria-label]"):[];
 els.forEach(function(el){if(el.id==="dwAdminLangBtn")return;
   ["placeholder","title","aria-label"].forEach(function(a){var v=el.getAttribute&&el.getAttribute(a);
     if(v){var nv=tr(v);if(nv!==v)el.setAttribute(a,nv)}})});
}

var btn=document.createElement("button");
btn.id="dwAdminLangBtn";btn.type="button";
btn.textContent=lang==="en"?"عربي":"EN";
btn.setAttribute("aria-label",lang==="en"?"التبديل للعربية":"Switch to English");
btn.style.cssText="flex:none;height:34px;min-width:44px;padding:0 11px;border-radius:999px;border:1px solid #f3c9cb;background:#fdecec;color:#c8101e;font:800 12.5px Cairo,Tahoma,Arial,sans-serif;cursor:pointer";
btn.addEventListener("click",function(){
 var next=lang==="en"?"ar":"en";
 try{localStorage.setItem("dawly_site_lang",next);localStorage.setItem("dawly_cart_lang",next)}catch(e){}
 location.reload();
});

function place(){
 var host=document.querySelector(".topbar-actions")||document.querySelector(".pos-nav");
 if(host){host.insertBefore(btn,host.firstChild)}
 else{
   btn.style.cssText+=";position:fixed;top:12px;inset-inline-end:12px;z-index:12000;box-shadow:0 4px 14px rgba(0,0,0,.18)";
   document.body.appendChild(btn);
 }
}
function init(){
 place();
 if(lang!=="en")return;
 document.documentElement.lang="en";document.documentElement.dir="ltr";
 document.title=tr(document.title);
 /* Native dialogs carry panel text too; translate their message in English. */
 ["confirm","alert"].forEach(function(name){
   var orig=window[name];
   window[name]=function(msg){return orig.call(window,tr(String(msg==null?"":msg)))};
 });
 var origPrompt=window.prompt;
 window.prompt=function(msg,def){return origPrompt.call(window,tr(String(msg==null?"":msg)),def)};
 walk(document.body);
 var busy=false;
 new MutationObserver(function(muts){
   if(busy)return;busy=true;
   requestAnimationFrame(function(){busy=false;muts.forEach(function(m){
     m.addedNodes&&m.addedNodes.forEach(function(n){
       if(n.nodeType===1)walk(n);
       else if(n.nodeType===3&&n.parentNode&&!skip(n.parentNode)){var nv=tr(n.nodeValue);if(nv!==n.nodeValue)n.nodeValue=nv}
     });
     if(m.type==="characterData"&&m.target.parentNode&&!skip(m.target.parentNode)){
       var nv2=tr(m.target.nodeValue);if(nv2!==m.target.nodeValue)m.target.nodeValue=nv2;
     }
     if(m.type==="attributes"&&m.target&&m.target.id!=="dwAdminLangBtn"){
       var v=m.target.getAttribute(m.attributeName);
       if(v){var nv3=tr(v);if(nv3!==v)m.target.setAttribute(m.attributeName,nv3)}
     }
   })});
 }).observe(document.body,{childList:true,subtree:true,characterData:true,
   attributes:true,attributeFilter:["placeholder","title","aria-label"]});
}
if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",init);else init();
window.DAWLY_ADMIN_LANG=lang;
})();
