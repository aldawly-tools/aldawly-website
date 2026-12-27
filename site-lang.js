/* Aldawly site language: Arabic default, small EN/عربي toggle for the whole site. */
(function(){
"use strict";
var lang="ar";
try{lang=(localStorage.getItem("dawly_site_lang")||localStorage.getItem("dawly_cart_lang"))==="en"?"en":"ar"}catch(e){}
var D={
"الدولي — عدد أصلية ومستوردة":"Aldawly — Original & Imported Tools",
"الدولي - الرئيسية":"Aldawly - Home","الدولي":"Aldawly","عدد أصلية ومستوردة":"Original & imported tools",
"عدد أصلية ألماني · شحن لكل المحافظات":"Original German tools · Shipping to all governorates",
"الرئيسية":"Home","المنتجات":"Products","الماركات":"Brands","الأقسام":"Categories","أقسام المتجر":"Store categories",
"قائمة أقسام المتجر":"Store categories menu","القائمة الرئيسية":"Main menu","فتح قائمة الأقسام":"Open categories menu",
"إغلاق القائمة":"Close menu","السلة":"Cart","سلة المشتريات":"Shopping cart","فتح سلة المشتريات":"Open cart",
"المفضلة":"Favorites","منتجاتي المحفوظة":"My saved products","♡ منتجاتي المحفوظة":"♡ My saved products",
"بحث":"Search","ابحث عن المنتجات":"Search products","ابحث في الكتالوج":"Search the catalog",
"ابحث باسم الأداة أو الماركة أو رقم الصنف":"Search by tool name, brand or item code",
"ابحث بالاسم أو الماركة أو الكود أو المقاس":"Search by name, brand, code or size",
"ابحث باسم الأداة أو الماركة…":"Search by tool name or brand…","ابحث في المنتجات":"Search products",
"دوّر على أداة: متر ليزر، طقم لقم، بنسة…":"Find a tool: laser meter, socket set, pliers…","مسح":"Clear","مسح السجل":"Clear history",
"اتصال":"Call","واتساب":"WhatsApp","تواصل معنا":"Contact us","اتصل بنا":"Call us","تواصل مع الدولي":"Contact Aldawly",
"اطلب على واتساب":"Order on WhatsApp","اطلب واتساب":"Order on WhatsApp","طلبات واتساب":"WhatsApp orders",
"طلبات واتساب:":"WhatsApp orders:","اتصال:":"Call:","أرقام التواصل":"Contact numbers",
"اختر الاتصال أو واتساب":"Choose call or WhatsApp","كلّمنا على واتساب":"Message us on WhatsApp",
"كلّم الدعم — واتساب على طول":"Message support — straight on WhatsApp","الدعم الفني":"Technical support",
"عن الدولي":"About Aldawly","روابط المتجر":"Store links","روابط سريعة":"Quick links","تابعنا على فيسبوك":"Follow us on Facebook",
"صفحة الدولي على فيسبوك":"Aldawly on Facebook","الدخول للإدارة":"Admin login","التنقل السريع":"Quick navigation",
"المساعد":"Assistant","المساعد الفني":"Technical assistant","المساعد الذكي":"Smart assistant","مساعد اختيار العدد":"Tool-choosing assistant",
"مساعد اختيار العدد الذكي":"Smart tool-choosing assistant","مساعد الدولي الذكي":"Aldawly smart assistant",
"إغلاق ✕":"Close ✕","إغلاق":"Close","كل المنتجات":"All products","كل الماركات":"All brands","عرض الكل":"View all",
"كل":"All","الكل":"All","أصلية":"Original","ومستوردة من المتجر":"and imported from the store",
"للاستفسار عن السعر والتوفر":"Ask about price and availability","ماركات تانية عندنا":"More brands we carry",
"عدد يدوية وعدد كهربائية وأدوات قياس ومستلزمات ورش، أصلية ومستوردة من ماركات زي":"Hand tools, power tools, measuring tools and workshop supplies, original and imported from brands like",
"فيديوهات الدولي على يوتيوب":"Aldawly videos on YouTube","خدمات الدولي السريعة":"Aldawly quick services",
"شوف شغلنا على يوتيوب":"See our work on YouTube","فيديوهات قصيرة عن العدد الأصلية والورشة":"Short videos about original tools and the workshop",
"القناة على يوتيوب":"YouTube channel","كل حاجة للورشة والمصانع":"Everything for workshops and factories",
"عدد ألمانية أصلية":"Original German tools","كل أدواتك الأصلية":"All your original tools","في":"in","مكان واحد":"one place",
"عدد يدوية وهواية وقياس من أكبر الماركات الألمانية، واسأل عن أي أداة مش لاقيها.":"Hand, air and measuring tools from top German brands — ask about any tool you cannot find.",
"ارجع للصفحة الرئيسية":"Back to home","كل المنتجات ←":"All products ←","أطقم الحرف":"Trade kits","طقم جاهز لكل حرفة":"A ready kit for every trade",
"قبل الخصم":"Before discount","بعد الخصم":"After discount","اطلب الطقم كامل على واتساب":"Order the full kit on WhatsApp",
"الأكثر مشاهدة":"Most viewed","شوف الكل ←":"See all ←","كل الماركات ←":"All brands ←",
"تصفح كل المنتجات في المتجر ←":"Browse all store products ←","المنتجات التي شاهدتها":"Products you viewed",
"ارجع بسهولة للمنتجات اللي فتحتها قبل كده":"Easily return to products you opened before",
"بنشحن لكل محافظات مصر، والطلب والاستفسار على واتساب.":"We ship to all Egyptian governorates. Orders and inquiries on WhatsApp.",
"الشحن لكل محافظات مصر، والدفع متاح بطرق سهلة ومريحة. تفاصيل الطلب والدفع والشحن على واتساب.":"Shipping to all Egyptian governorates, with easy payment options. Order, payment and shipping details on WhatsApp.",
"ثبّت التطبيق":"Install the app","تثبيت على أندرويد":"Install on Android","تثبيت على آيفون":"Install on iPhone",
"على الآيفون: اضغط زرار المشاركة":"On iPhone: tap the Share button","تحت في سفاري، وبعدها اختار «إضافة إلى الشاشة الرئيسية».":"at the bottom of Safari, then choose “Add to Home Screen”.",
"اعثر على أداتك بسهولة":"Find your tool easily","فلترة المنتجات حسب القسم":"Filter products by category",
"ترتيب المنتجات":"Sort products","اختر قسمًا لتضييق النتائج":"Choose a category to narrow results","ترتيب حسب":"Sort by",
"الأحدث أولاً":"Newest first","السعر: الأقل أولاً":"Price: lowest first","السعر: الأعلى أولاً":"Price: highest first",
"تصفح التصنيفات":"Browse categories","ابحث عن ماركة…":"Search for a brand…","ابحث عن ماركة":"Search for a brand",
"اختر ماركة":"Choose a brand","ماركات الدولي":"Aldawly brands","مسار الصفحة":"Breadcrumb",
"تفاصيل المنتج":"Product details","جارٍ تحميل المنتج…":"Loading product…",
"احتفظ بالمنتجات اللي عجبتك وارجع لها في أي وقت على نفس الجهاز والمتصفح":"Keep products you like and return to them anytime on this device and browser",
"مشاركة القائمة على واتساب":"Share the list on WhatsApp","تصفح المنتجات":"Browse products",
"تصفح كتالوج الدولي واسأل عن السعر والتوفر مباشرة":"Browse the Aldawly catalog and ask about price and availability",
"تصفح منتجات الماركة المتاحة لدى الدولي":"Browse this brand's products at Aldawly",
"كل ماركة عندنا في المتجر وعدد منتجاتها المتوفرة حاليًا. اختار الماركة تشوف صفحتها بمنتجاتها وأقسامها.":"Every brand in our store and how many of its products are available now. Pick a brand to see its page, products and categories.",
"أدوات القياس":"Measuring tools","العدد الكهربائية":"Power tools","السلامة المهنية":"Work safety",
"العدد اليدوية":"Hand tools","العدد الهوائية":"Air tools","مستلزمات العدد والورش":"Tool & workshop supplies",
"تجهيزات ومستلزمات الورش":"Workshop equipment & supplies","مستلزمات الورش":"Workshop supplies",
"أجهزة قياس متنوعة":"Various measuring devices","أجهزة القياس الكهربائية":"Electrical measuring devices",
"أجهزة قياس الأبعاد الدقيقة":"Precision measuring devices","أجهزة القياس بالليزر":"Laser measuring devices",
"أجهزة قياس الحرارة والضغط":"Temperature & pressure measuring","مفاتيح وأدوات ربط":"Wrenches & fastening tools",
"مفكات وأدوات شد":"Screwdrivers & tightening tools","بنس وقواطع وكماشات":"Pliers, cutters & pincers",
"مطارق ومناشير يدوية":"Hammers & hand saws","أطقم عدد يدوية":"Hand tool sets","عدد يدوية":"Hand tools",
"عدد يدوية متنوعة":"Various hand tools","مثاقب ومفكات كهربائية":"Electric drills & screwdrivers",
"معدات التكسير والتخريم":"Demolition & drilling equipment","صواريخ وجلخ وقطع":"Grinders, grinding & cutting",
"مناشير كهربائية":"Electric saws","صنفرة وتلميع كهربائي":"Electric sanding & polishing","معدات لحام":"Welding equipment",
"معدات كهربائية أخرى":"Other power tools","عدد كهربائية":"Power tools","دباسات ومسدسات هواء":"Air staplers & guns",
"عدد هوائية أخرى":"Other air tools","بنط وريش تخريم":"Drill bits","لقم ومستلزمات ربط":"Sockets & fastening supplies",
"أقراص قطع وتجليخ وصنفرة":"Cutting, grinding & sanding discs","مسامير ودبابيس ومواد تثبيت":"Screws, staples & fixings",
"برشام ومستلزمات تثبيت":"Rivets & fixing supplies","ملحقات العدد":"Tool accessories",
"زيوت وشحوم ومواد كيميائية":"Oils, greases & chemicals","معدات الوقاية الشخصية":"Personal protective equipment",
"ملابس وأحذية السلامة":"Safety clothing & shoes","بدون ماركة":"No brand","متوفر":"Available",
"السعر عند الاستفسار":"Price on request","عند الاستفسار":"On request","خصم":"Discount","المتبقي":"Remaining",
"أضف للسلة":"Add to cart","للسلة":"to cart","إجراءات المنتج":"Product actions","صور المنتج":"Product images",
"التنقل بين صور المنتج":"Product image navigation","الصورة السابقة":"Previous image",
"احفظ المنتج للرجوع إليه":"Save product for later","إزالة من المفضلة":"Remove from favorites","حفظ في المفضلة":"Save to favorites",
"عادة ما يتم شراؤها معًا":"Frequently bought together","منتجات تكمّل بعضها":"Products that go together",
"منتجات بتتستخدم مع بعض — اختار اللي تحبه والإجمالي بيتحسب على طول":"Products used together — pick what you like and the total updates instantly",
"اختار اللي تحبه، والإجمالي بيتحسب على طول":"Pick what you like and the total updates instantly",
"منتج من الدولي":"A product from Aldawly","منتج من متجر الدولي":"A product from Aldawly store","منتج":"Product","منتجات":"Products",
"للاستفسار عن المواصفات والتوفر تواصل مع متجر الدولي.":"For specs and availability, contact Aldawly store.",
"للاستفسار عن مواصفات المنتج وتفاصيله، تواصل معنا مباشرة.":"For product specs and details, contact us directly.",
"للاستفسار عن المواصفات والتوفر تواصل معنا.":"For specs and availability, contact us.",
"لا توجد منتجات مطابقة.":"No matching products.","انتهى العرض":"Offer ended","جديد":"New",
"بيانات التوصيل":"Delivery details","بيانات إتمام الطلب":"Checkout details","بيانات العميل":"Customer details",
"اختيار مسؤول الطلب":"Choose order handler","خطوات الطلب":"Order steps","طلبك جاهز للإرسال":"Your order is ready to send",
"طلبك من الدولي":"Your Aldawly order","راجع المنتجات وأرسل طلبك مباشرة لفريقنا":"Review the products and send your order straight to our team",
"مراجعة المنتجات":"Review products","منتجات طلبك":"Your order products",
"يمكنك تعديل الكمية أو حذف أي منتج قبل الإرسال":"You can change quantities or remove any product before sending",
"طلب مباشر":"Direct order","متابعة وإدخال البيانات ←":"Continue & enter details ←","← رجوع للمنتجات":"← Back to products",
"الخطوة الثانية من ٢":"Step two of 2","اختار المسؤول أولاً":"Choose the handler first",
"اكتب بياناتك ليتمكن فريقنا من تأكيد الطلب":"Enter your details so our team can confirm the order",
"الاسم بالكامل":"Full name","اكتب اسمك":"Write your name","اكتب اسمك بالكامل":"Write your full name","اسمك":"Your name",
"رقم الهاتف":"Phone number","رقم الموبايل":"Mobile number","مثال: 01012345678":"Example: 01012345678",
"العنوان بالتفصيل":"Full address","عنوان التوصيل بالتفصيل":"Full delivery address",
"المحافظة - المدينة - الشارع - أقرب علامة مميزة":"Governorate - City - Street - Nearest landmark",
"المحافظة - المدينة - الشارع - رقم العقار - الدور - أقرب علامة مميزة":"Governorate - City - Street - Building - Floor - Nearest landmark",
"لتأكيد الطلب يُدفع مقدم 300 جنيه: إنستا باي 01024787222 / فودافون كاش 01024097414، والباقي عند الاستلام":"To confirm the order, a 300 EGP deposit is paid: InstaPay 01024787222 / Vodafone Cash 01024097414, and the rest on delivery",
"تم تجهيز تفاصيل الطلب. افتح واتساب واضغط إرسال لتأكيد الطلب مع المتجر.":"Order details are ready. Open WhatsApp and press send to confirm with the store.",
"الطلب لا يُعتبر مرسلاً إلا بعد الضغط على زر إرسال داخل واتساب.":"The order is not sent until you press send inside WhatsApp.",
"مهم: الطلب لا يُعتبر مرسلاً إلا بعد الضغط على زر إرسال داخل واتساب.":"Important: the order is not sent until you press send inside WhatsApp.",
"العودة إلى المنتجات":"Back to products","العودة للمتجر":"Back to store","رجوع للمتجر":"Back to store",
"إرسال طلب واتساب إلى":"Send WhatsApp order to","ابعت الطلب على واتساب":"Send the order on WhatsApp",
"رقمك بيوصلنا مع الطلب عشان نقدر نأكده ونكلمك.":"Your number reaches us with the order so we can confirm it and call you.",
"قبل ما نبعت الطلب":"Before we send the order","اتصال بالمتجر":"Call the store","إشعارات العروض":"Offer notifications",
"1 المنتجات":"1 Products","2 البيانات":"2 Details","3 الدفع والصورة":"3 Payment & proof","4 الإرسال":"4 Send",
"راجع المنتجات والكميات والأسعار قبل المتابعة.":"Review products, quantities and prices before continuing.",
"متابعة إلى بيانات التوصيل ←":"Continue to delivery details ←","التالي: الدفع وصورة التحويلة ←":"Next: payment & transfer proof ←",
"التالي: دفع المقدم 300 جنيه وصورة التحويل":"Next: pay the 300 EGP deposit & transfer proof",
"→ الرجوع لمراجعة المنتجات":"→ Back to product review","الدفع وصورة التحويلة":"Payment & transfer proof",
"→ الرجوع للبيانات":"→ Back to details","→ الرجوع للدفع والصورة":"→ Back to payment & proof",
"تنبيه: المنتجات والأسعار والتوفر يتم تأكيدها من المتجر عند التواصل. المعلومات الظاهرة تعتمد على بيانات المنتجات الحالية.":"Note: products, prices and availability are confirmed by the store when you contact us. Shown information is based on current product data.",
"قفل المتجر — يفتح ويقفل البيع":"Store lock — opens and closes sales",
"تثبيت تطبيق الدولي — أندرويد وآيفون":"Install the Aldawly app — Android & iPhone","تثبيت تطبيق الدولي":"Install the Aldawly app",
"ثبّت التطبيق على موبايلك من الموقع مباشرة، من غير متجر تطبيقات ومن غير فلوس. اختار جهازك:":"Install the app on your phone straight from the website, with no app store and no cost. Choose your device:",
"افتح الموقع ده في متصفح كروم على موبايلك.":"Open this site in Chrome on your phone.",
"اضغط زرار «ثبّت التطبيق» اللي تحت لو ظاهر، ووافق على التثبيت.":"Tap the “Install the app” button below if shown, and confirm installation.",
"لو الزرار مش ظاهر: اضغط التلات نقط ⋮ فوق في كروم، واختار «تثبيت التطبيق» أو «إضافة إلى الشاشة الرئيسية».":"If the button is not shown: tap the three dots ⋮ in Chrome and choose “Install app” or “Add to Home Screen”.",
"هتلاقي أيقونة «الدولي» على شاشة موبايلك، افتحها زي أي تطبيق.":"You will find the “Aldawly” icon on your phone screen; open it like any app.",
"⬇︎ ثبّت التطبيق":"⬇︎ Install the app","لو التطبيق متثبت أصلاً، افتح «الدولي» من شاشة الموبايل.":"If the app is already installed, open “Aldawly” from your phone screen.",
"افتح الموقع ده في متصفح سفاري على الآيفون.":"Open this site in Safari on iPhone.",
"اضغط زرار المشاركة ⬆︎ تحت في سفاري.":"Tap the Share button ⬆︎ at the bottom of Safari.",
"اختار «إضافة إلى الشاشة الرئيسية»، وبعدها «إضافة».":"Choose “Add to Home Screen”, then “Add”.",
"هتلاقي أيقونة «الدولي» على شاشة الآيفون، افتحها زي أي تطبيق.":"You will find the “Aldawly” icon on your iPhone screen; open it like any app.",
"ملحوظة: على الآيفون التثبيت بيتم من سفاري بس، مش من كروم.":"Note: on iPhone, installation works from Safari only, not Chrome.",
"ارجع لمتجر الدولي":"Back to Aldawly store","قيّم طلبك · الدولي":"Rate your order · Aldawly","بنجهّز صفحة التقييم…":"Preparing the rating page…",
"الصفحة مش موجودة":"Page not found",
"الرابط اللي فتحته مش موجود أو اتغيّر. تقدر ترجع للرئيسية أو تدور على العدة اللي محتاجها.":"The link you opened does not exist or has changed. Go back home or search for the tool you need.",
"لو وصلك اللينك من حد، اطلب منه يبعته تاني.":"If someone sent you this link, ask them to send it again.",
"مفيش نت · الدولي":"No internet · Aldawly","مفيش اتصال بالإنترنت":"No internet connection",
"الصفحة دي محتاجة نت عشان تجيب آخر الأسعار والمنتجات. أول ما الشبكة ترجع، اضغط «حاول تاني» وكل حاجة هتشتغل زي ما هي.":"This page needs internet to fetch the latest prices and products. When the network returns, tap “Try again” and everything will work as before.",
"حاول تاني":"Try again","الصفحة الرئيسية":"Home page","تصفح كل المنتجات":"Browse all products",
"ابحث عن أداة بالمواصفات أو الاستخدام، أو افتح كتالوج المنتجات وتصفحها بنفسك":"Search for a tool by specs or use, or open the product catalog and browse it yourself",
"متصل بكتالوج المنتجات":"Connected to the product catalog",
"اختار العِدّة المناسبة لشغلك":"Choose the right tool for your work",
"جاوب على كام سؤال بسيط، وخد ترشيح مبدئي لنوع الأداة والمواصفات اللي تدور عليها قبل الشراء.":"Answer a few simple questions and get an initial recommendation for the tool type and specs to look for before buying.",
"خلّينا نحدد احتياجك":"Let's pin down what you need","كل ما كانت إجاباتك أدق، كان الترشيح أقرب لاحتياجك.":"The more accurate your answers, the closer the recommendation.",
"هتستخدم الأداة في إيه؟":"What will you use the tool for?","اختار نوع الشغل":"Choose the work type",
"تخريم في الحوائط أو المعادن":"Drilling walls or metal","فك وربط مسامير":"Loosening & tightening screws",
"قطع أو تجليخ":"Cutting or grinding","شغل خشب ونجارة":"Woodwork & carpentry","تنظيف أو صنفرة":"Cleaning or sanding","استخدام تاني":"Another use",
"هتشتغل على خامة إيه؟":"What material will you work on?","اختار الخامة":"Choose the material",
"خرسانة أو طوب":"Concrete or brick","حديد أو معدن":"Iron or metal","خشب":"Wood","بلاستيك":"Plastic","أكثر من خامة":"More than one material","مش متأكد":"Not sure",
"معدل الاستخدام":"Usage rate","اختار معدل الاستخدام":"Choose usage rate","من وقت للتاني / منزلي":"Occasional / home",
"شغل متكرر":"Repeated work","يومي / شغل احترافي":"Daily / professional","تفضّل نوع التشغيل":"Preferred power type",
"مش فارقة":"No preference","كهرباء بسلك":"Corded electric","بطارية":"Battery",
"الميزانية التقريبية (اختياري)":"Approximate budget (optional)","مثال: من 2000 إلى 3500 جنيه":"Example: from 2000 to 3500 EGP",
"تفاصيل إضافية (اختياري)":"Extra details (optional)","مثال: مقاس البنطة، سمك الحديد، طبيعة الشغل...":"Example: bit size, iron thickness, type of work...",
"اعرض الترشيح المبدئي":"Show initial recommendation","في انتظار بياناتك":"Waiting for your details",
"املأ الاختيارات واضغط على «اعرض الترشيح المبدئي».":"Fill in the choices and tap “Show initial recommendation”.",
"محادثة مساعد الدولي":"Aldawly assistant chat","أو اسأل مساعد الدولي مباشرة":"Or ask the Aldawly assistant directly",
"اكتب اسم الأداة أو الاستخدام أو الموديل، وسيبحث لك في كتالوج المنتجات. تقدر تستخدم الأسئلة بالأعلى أو المحادثة هنا.":"Write the tool name, use or model and it will search the catalog for you. Use the questions above or the chat here.",
"ج.م":"EGP","جنيه":"EGP","إنستا باي":"InstaPay","فودافون كاش":"Vodafone Cash"
};
/* Phrase replacements for longer/dynamic text, longest first at runtime. */
var P=[
["الدولي — عدد أصلية ومستوردة","Aldawly — Original & Imported Tools"],
["منتجات ","Products "],["منتج ","Product "],["في المتجر","in the store"],["المتوفرة في المتجر","available in the store"],
["المتاحة لدى الدولي","available at Aldawly"],["اسأل عن ","Ask about "],["على واتساب","on WhatsApp"],
["لو محتاج موديل تاني من ","If you need another model from "],["لو محتاج موديل تاني،","If you need another model,"],
["ابعتلنا اسمه أو صورته على واتساب ونسأل لك عليه.","send us its name or photo on WhatsApp and we will ask about it for you."],
["عندنا منتج واحد من ","We currently have one product from "],["عندنا منتجين من ","We currently have two products from "],
["متوفر حاليًا","available now"],["متوفرين حاليًا","available now"],["المتوفر عندنا حاليًا:","Currently available:"],
["ماركة ألمانية","German brand"],["ماركة إيطالية","Italian brand"],["ماركة سويدية","Swedish brand"],["ماركة يابانية","Japanese brand"],
["مفاتيح وعدد يدوية","Wrenches & hand tools"],["عدد يدوية","Hand tools"],["عدد كهربائية","Power tools"],
["أدوات برشام","Riveting tools"],["أطقم إصلاح","Repair kits"],["بنط تخريم","Drill bits"],["أجهزة كشف الحوائط","Wall detectors"],
["أجهزة قياس","Measuring devices"],["مستلزمات ورش","Workshop supplies"],["كماشات لوك رينج","Circlip pliers"],
["سوست سحب الأسلاك","Wire pulling springs"],["أطقم سوكيت","Socket sets"],["مفاتيح ربط","Wrenches"],
["بنَس وقصّافات وأدوات كابلات","Pliers, cutters & cable tools"],["مفاتيح وعدد يدوية من","Wrenches & hand tools from"],
["اطلب واتساب:","Order on WhatsApp:"],["اتصال على","Call"],["واتساب ","WhatsApp "],
["عرض أرقام الاتصال والواتساب","Show call & WhatsApp numbers"],["إغلاق أرقام التواصل","Close contact numbers"],
["فتح رسالة الطلب على واتساب","Open the order message on WhatsApp"],["طلبات واتساب ·","WhatsApp orders ·"],
["قبل الخصم:","Before discount:"],["بعد الخصم:","After discount:"],["الإجمالي بعد الخصم","Total after discount"],
["الإجمالي","Total"],["إجمالي التوفير:","Total saving:"],["اكتب الكود","Enter the code"],["الكود","Code"],
["لا توجد منتجات مطابقة في","No matching products in"],["لا توجد منتجات مسجلة لماركة","No products registered for brand"],
["حاليًا.","right now."],["اسأل عن","Ask about"],["أنا عايز أستفسر عن منتجات","I want to ask about products"],
["هذا المنتج غير متاح حاليًا لأنه نفد من المخزون.","This product is currently unavailable because it is out of stock."],
["غير متاح حاليًا، مش بيتقبل طلب دلوقتي.","is currently unavailable and cannot be ordered now."],
["عند الاستفسار. اطلبه بالتواصل معانا وهنأكدلك السعر.","is price on request. Order it by contacting us and we will confirm the price."],
["السعر عند الاستفسار","Price on request"],["عند الاستفسار","On request"],["يتحدد بعد تأكيد الأسعار","Set after price confirmation"],
["تم نسخ تفاصيل المنتج والرابط.","Product details and link copied."],["تعذرت المشاركة","Sharing failed"],
["جارٍ تجهيز صورة المنتج...","Preparing product image..."],["الصورة جاهزة — اضغط للإرسال","Image ready — tap to send"],
["إرسال الصورة والرسالة","Send image & message"],["جاري فتح المشاركة…","Opening share…"],
["تعذر تحميل بيانات المنتج.","Could not load product data."],["الماركة:","Brand:"],
["طقم","Set"],["مفتاح","Wrench"],["مفك","Screwdriver"],["بنسة","Pliers"],["كماشة","Pliers"],["قصافة","Cutter"],
["شاكوش","Hammer"],["مطرقة","Hammer"],["منشار","Saw"],["دريل","Drill"],["شنيور","Drill"],["هلتي","Rotary hammer"],["هيلتي","Rotary hammer"],
["صاروخ","Angle grinder"],["صنفرة","Sander"],["بنطة","Drill bit"],["بنط","Drill bits"],["لقم","Sockets"],["لقمة","Socket"],
["راتشيت","Ratchet"],["بوكلير","Caliper"],["بوكليز","Caliper"],["متر","Tape measure"],["ليزر","Laser"],["قياس","Measuring"],
["جهاز","Device"],["أداة","Tool"],["عدد","Tools"],["أصلي","Original"],["أصلية","Original"],["ألماني","German"],["ألمانية","German"],
["مستورد","Imported"],["مستوردة","Imported"],["احترافي","Professional"],["احترافية","Professional"],
["بوصة","inch"],["مم","mm"],["قطعة","piece"],["قطع","pieces"],["يد","Handle"],["كهربائي","Electric"],["كهربائية","Electric"],
["هوائي","Air"],["هوائية","Air"],["بطارية","Battery"],["شحن","Charging"],["سلك","Cord"],["جلد","Leather"],["حديد","Iron"],
["خشب","Wood"],["خرسانة","Concrete"],["زجاج","Glass"],["بلاستيك","Plastic"],["ستانلس","Stainless"],["مغناطيسي","Magnetic"],
["قابل للتعديل","Adjustable"],["تليسكوبي","Telescopic"],["زاوية","Angle"],["صدمات","Impact"],["برشام","Rivet"],
["خرامة","Punch"],["ثقوب","holes"],["كشاف","Light"],["لمبة","Lamp"],["حرارة","Temperature"],["ضغط","Pressure"],
["هواء","Air"],["ماء","Water"],["خرطوم","Hose"],["بكرة","Reel"],["حزام","Belt"],["نظارة","Glasses"],["سلامة","Safety"],
["قفاز","Gloves"],["خوذة","Helmet"],["سلم","Ladder"],["عربة","Trolley"],["صندوق","Box"],["شنطة","Bag"],["حقيبة","Bag"],
["علبة","Case"],["حامل","Holder"],["قاعدة","Base"],["محول","Adapter"],["وصلة","Extension"],["مفصلية","Universal joint"],
["سداسي","Hex"],["نجمة","Torx"],["توركس","Torx"],["صليبة","Phillips"],["عادي","Flat"],["رفع","Lifting"],["تثبيت","Fixing"],
["قطع","Cutting"],["تجليخ","Grinding"],["تخريم","Drilling"],["لحام","Welding"],["تنظيف","Cleaning"],["شفط","Suction"],
["مضخة","Pump"],["كمبروسر","Compressor"],["مسدس","Gun"],["دباسة","Stapler"],["مسمار","Screw"],["مسامير","Screws"],
["صامولة","Nut"],["برغي","Bolt"],["سلسلة","Chain"],["حبل","Rope"],["سلك","Wire"],["كابل","Cable"],["فيشة","Plug"],
["مقاس","Size"],["مقاسات","Sizes"],["طول","Length"],["عرض","Width"],["ارتفاع","Height"],["وزن","Weight"],["قوة","Power"],
["سرعة","Speed"],["عزم","Torque"],["جهد","Voltage"],["تيار","Current"],["درجة","Degree"],["حتى","up to"],["مع","with"],
["بدون","without"],["لـ","for "],["من","from"],["إلى","to"],["في","in"],["على","on"]
];
P.sort(function(a,b){return b[0].length-a[0].length});
function tr(s){
 if(!s||!/[\u0600-\u06FF]/.test(s))return s;
 var lead=(s.match(/^\s*/)||[""])[0],trail=(s.match(/\s*$/)||[""])[0],core=s.trim();
 if(D[core])return lead+D[core]+trail;
 var out=core;
 for(var i=0;i<P.length;i++){if(out.indexOf(P[i][0])>-1)out=out.split(P[i][0]).join(P[i][1])}
 out=out.replace(/[٠-٩]/g,function(d){return "٠١٢٣٤٥٦٧٨٩".indexOf(d)});
 return lead+out+trail;
}
function walk(root){
 if(!root)return;
 var tw=document.createTreeWalker(root,NodeFilter.SHOW_TEXT,{acceptNode:function(n){
   var p=n.parentNode;if(!p)return NodeFilter.FILTER_REJECT;
   var tag=p.nodeName;if(tag==="SCRIPT"||tag==="STYLE"||tag==="TEXTAREA")return NodeFilter.FILTER_REJECT;
   if(p.closest&&p.closest("#dwCartNew,#dwLangBtn"))return NodeFilter.FILTER_REJECT;
   return /[\u0600-\u06FF]/.test(n.nodeValue)?NodeFilter.FILTER_ACCEPT:NodeFilter.FILTER_REJECT}});
 var nodes=[];while(tw.nextNode())nodes.push(tw.currentNode);
 nodes.forEach(function(n){var v=tr(n.nodeValue);if(v!==n.nodeValue)n.nodeValue=v});
 var els=root.querySelectorAll?root.querySelectorAll("[placeholder],[title],[aria-label]"):[];
 els.forEach(function(el){if(el.closest&&el.closest("#dwCartNew,#dwLangBtn"))return;
   ["placeholder","title","aria-label"].forEach(function(a){var v=el.getAttribute&&el.getAttribute(a);if(v){var nv=tr(v);if(nv!==v)el.setAttribute(a,nv)}})});
}
var btn=document.createElement("button");
btn.id="dwLangBtn";btn.type="button";
btn.textContent=lang==="en"?"عربي":"EN";
btn.setAttribute("aria-label",lang==="en"?"التبديل للعربية":"Switch to English");
btn.style.cssText="position:fixed;top:74px;inset-inline-end:10px;z-index:12000;height:30px;min-width:42px;padding:0 10px;border-radius:999px;border:1px solid rgba(245,197,66,.65);background:rgba(17,17,17,.92);color:#f5c542;font:800 12px Cairo,Tahoma,Arial,sans-serif;cursor:pointer;box-shadow:0 4px 14px rgba(0,0,0,.35)";
btn.addEventListener("click",function(){
 var next=lang==="en"?"ar":"en";
 try{localStorage.setItem("dawly_site_lang",next);localStorage.setItem("dawly_cart_lang",next)}catch(e){}
 location.reload();
});
function init(){
 document.body.appendChild(btn);
 if(lang!=="en")return;
 document.documentElement.lang="en";document.documentElement.dir="ltr";
 document.title=tr(document.title);
 walk(document.body);
 var busy=false;
 new MutationObserver(function(muts){
   if(busy)return;busy=true;
   requestAnimationFrame(function(){busy=false;muts.forEach(function(m){
     m.addedNodes&&m.addedNodes.forEach(function(n){
       if(n.nodeType===1)walk(n);
       else if(n.nodeType===3&&n.parentNode&&!(n.parentNode.closest&&n.parentNode.closest("#dwCartNew,#dwLangBtn")))var nv2=tr(n.nodeValue);if(nv2!==n.nodeValue)n.nodeValue=nv2;
     });
     if(m.type==="characterData"&&m.target.parentNode&&!(m.target.parentNode.closest&&m.target.parentNode.closest("#dwCartNew,#dwLangBtn")))var nv3=tr(m.target.nodeValue);if(nv3!==m.target.nodeValue)m.target.nodeValue=nv3;
   })});
 }).observe(document.body,{childList:true,subtree:true,characterData:true});
}
if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",init);else init();
window.DAWLY_SITE_LANG=lang;
})();
