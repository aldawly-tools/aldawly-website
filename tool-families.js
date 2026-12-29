/* What a tool is, read from the tool itself.
   The shop classifies every product into a trade (كهرباء، قياس، تكييف وسباكة، لحام، نجارة،
   تخريم وبناء، عدد ربط، هوائية، قطع يدوي، سلامة، ورشة وتخزين) and a family inside that trade,
   from the Arabic name first and the category as support. The «عادة ما يتم شراؤه معًا»
   section then shows the same kind of tool first — screwdrivers with screwdrivers, a vise
   with vises — never a distant product just because it shares a broad category or brand.

   This is a rule set over the words of the catalogue, not a list of today's products: a product
   added tomorrow is classified by the same rules the moment it is saved, with nothing typed for
   it. When the words do not establish a trade the answer is "unknown", and the page then shows
   no block at all rather than a distant guess. */
(function () {
  const TRADE = {
    electric: "كهرباء",
    measure: "قياس",
    plumbing: "تكييف وسباكة",
    welding: "لحام",
    wood: "نجارة",
    build: "تخريم وبناء",
    air: "هوائية",
    fasten: "عدد ربط",
    cutting: "قطع يدوي",
    safety: "سلامة",
    storage: "ورشة وتخزين"
  };

  /* Ordered: the first rule that matches the name decides. A specific phrase such as
     «شريط لحام» must be read before the bare «لحام» of welding, and «كشف الحوائط» before
     the electrical «كشف». */
  const NAME_RULES = [
    { trade: TRADE.storage, family: "vise", words: ["منجلة", "منجله", "ملزمة ترابيزة", "ملزمه ترابيزه", "ملزمة زهر", "ملزمه زهر", "ملزمة مثقاب", "ملزمه مثقاب", "bench vise", "drill press vise"] },
    { trade: TRADE.fasten, family: "screwdriver_bit", words: ["لقم مفكات", "لقم مفك", "لقمة مفك", "لقمه مفك", "بتات مفكات", "screwdriver bit"] },
    { trade: TRADE.fasten, family: "screwdriver", words: ["مفكات", "مفك", "screwdriver"] },
    { trade: TRADE.measure, family: "temperature", words: ["قياس الحرارة", "قياس الحراره", "حرارة عن بعد", "حراره عن بعد"] },
    { trade: TRADE.fasten, family: "socket", words: ["سوكيت إمباكت", "سوكيت امباكت", "مفاتيح إمباكت", "مفاتيح امباكت"] },
    { trade: TRADE.air, family: "impact", words: ["مفتاح صدمات", "إمباكت", "امباكت", "impact gun"] },
    { trade: TRADE.air, family: "rivet_machine", words: ["ماكينة برشام هوائية", "ماكينه برشام هوائيه", "مسدس برشام هواء", "برشام الصواميل الهوائية", "برشام صواميل هوائية"] },
    { trade: TRADE.air, family: "dispensing_gun", words: ["مسدس سيليكون", "مسدس هواء احترافي للمواد اللاصقة", "مسدس مواد لاصقة"] },
    { trade: TRADE.cutting, family: "rivet_pliers", words: ["بنسة برشام", "بنسه برشام", "كماشة برشام", "كماشه برشام", "كماشة برشمة", "كماشه برشمه"] },
    { trade: TRADE.cutting, family: "crimp_pliers", words: ["بنسة كبس", "بنسه كبس", "كماشة كبس", "كماشه كبس"] },
    { trade: TRADE.cutting, family: "clip_pliers", words: ["كماشة فك الكلبسات", "كماشة فك كلبسات", "كماشة لإزالة مشابك", "كماشه لازاله مشابك"] },
    { trade: TRADE.plumbing, family: "pipe_crimp", words: ["أداة كبس مواسير", "اداة كبس مواسير", "مكبس مواسير"] },
    { trade: TRADE.plumbing, family: "pipe_pliers", words: ["كماشة مواسير", "كماشه مواسير"] },
    { trade: TRADE.fasten, family: "hex_key", words: ["مفاتيح ألن", "مفاتيح الن", "مفتاح ألن", "مفتاح الن", "hex key"] },
    { trade: TRADE.fasten, family: "pry_bar", words: ["عتلات", "عتلة", "عتله"] },
    { trade: TRADE.fasten, family: "combination_wrench", words: ["مفاتيح بلدي", "مفاتيح مشرشر", "مفتاح بلدي", "مفتاح مشرشر"] },
    { trade: TRADE.fasten, family: "socket", words: ["مفاتيح إمباكت", "مفاتيح امباكت", "طقم لقم", "لقم توركس", "لقم بيبان", "لقم صلب", "لقم بستم"] },
    { trade: TRADE.fasten, family: "adapter", words: ["حامل بيتات", "حامل بتات"] },
    { trade: TRADE.wood, family: "saw_blade", words: ["نصل منشار", "شفرة منشار", "شفره منشار"] },
    { trade: TRADE.wood, family: "saw_holder", words: ["حامل منشار"] },
    { trade: TRADE.measure, family: "measure_wheel", words: ["عجلة قياس", "عجله قياس", "عجلة القياس"] },
    { trade: TRADE.build, family: "drill_holder", words: ["حامل دريل"] },
    { trade: TRADE.cutting, family: "puller", words: ["زراجينة", "زراجينه", "زرجينة", "زرجينه", "ساحب عام", "شفاط ثلاثي"] },
    { trade: TRADE.build, family: "disc", words: ["اسطوانة قطع", "اسطوانه قطع", "أسطوانة قطع", "اسطوانة 5 بوصة", "اسطوانه 5 بوصه"] },
    { trade: TRADE.storage, family: "trolley", words: ["ترولي عدة", "ترولي عده"] },
    { trade: TRADE.measure, family: "moisture_meter", words: ["قياس رطوبة", "قياس رطوبه"] },
    { trade: TRADE.electric, family: "tape", words: ["شريط لحام", "شريط عازل", "شريط كهرباء", "لاصق عازل"] },
    { trade: TRADE.build, family: "wall_scanner", words: ["كشف الحوائط", "كشف المعادن", "كاشف معادن", "كشف الحديد"] },
    { trade: TRADE.electric, family: "cable_cutter", words: ["مقص كابل", "مقص كبل", "قاطع كابل", "قاطع كبل", "مقص اسلاك", "قاطع اسلاك"] },
    { trade: TRADE.electric, family: "wire_stripper", words: ["تعرية", "تجعيد اسلاك", "قصافة اسلاك", "تقشير اسلاك"] },
    { trade: TRADE.electric, family: "cable", words: ["كابل", "كبل", "سلك", "واير", "سحب الاسلاك", "سوستة سحب"] },
    { trade: TRADE.electric, family: "gloves", words: ["قفاز عازل", "قفاز كهرباء"] },
    { trade: TRADE.electric, family: "voltage_tester", words: ["كشف وفحص", "كشف الكهرباء", "كشف الجهد", "فاحص جهد", "قلم جهد", "جهاز كشف", "كاشف جهد"] },
    { trade: TRADE.electric, family: "multimeter", words: ["افو", "ملتي", "multimeter", "avo"] },
    { trade: TRADE.electric, family: "pliers", words: ["بنس معزول", "كماشة معزول", "بنس عازل", "كماش عازل"] },
    { trade: TRADE.electric, family: "screwdriver", words: ["مفك عازل", "مفكات عازل", "مفك معزول", "مفكات معزول", "مفك كهرباء"] },

    { trade: TRADE.plumbing, family: "pipe_cutter", words: ["قاطع مواسير", "قاطعة مواسير", "مقص مواسير", "قاطع انابيب", "قاطعة انابيب", "قاطع المواسير", "قاطعة الأنابيب"] },
    { trade: TRADE.plumbing, family: "pipe_wrench", words: ["بنسة جاز", "بنسه جاز", "مشابك الخراطيم", "مفتاح مواسير", "ملفاف مواسير"] },
    { trade: TRADE.plumbing, family: "hose", words: ["خرطوم", "بكرة خرطوم", "بكره خرطوم"] },
    { trade: TRADE.plumbing, family: "bender", words: ["ثني مواسير", "فليير", "توسيع مواسير", "توسيع انابيب"] },

    { trade: TRADE.welding, family: "torch", words: ["شعلة لحام", "شعله لحام", "بنك لحام", "oxy"] },
    { trade: TRADE.welding, family: "solder", words: ["قصدير", "كاوية لحام", "كاويه لحام", "سلك لحام"] },
    { trade: TRADE.welding, family: "welding_helmet", words: ["نظارات لحام", "قناع لحام", "خوذة لحام"] },
    { trade: TRADE.welding, family: "finish", words: ["تجليخ لحام", "تشطيب لحام", "تنعيم لحام"] },
    { trade: TRADE.welding, family: "lamp", words: ["لمبة لحام", "لمبه لحام"] },
    { trade: TRADE.welding, family: "welding", words: ["لحام"] },

    { trade: TRADE.wood, family: "saw", words: ["منشار", "منجلة خشب", "منجله خشب"] },
    { trade: TRADE.wood, family: "wood_bit", words: ["بنط نجارة", "بنط خشب", "ريش خشب"] },
    { trade: TRADE.wood, family: "assembly", words: ["مكبس تجميع", "كبس الالواح", "تجميع الالواح"] },
    { trade: TRADE.wood, family: "sanding", words: ["صنفرة خشب", "صنفره خشب"] },
    { trade: TRADE.wood, family: "wood", words: ["نجارة", "نجاره", "خشب"] },

    { trade: TRADE.build, family: "hole_saw", words: ["hole saw", "قاطع فتحات", "فتحات ماسي"] },
    { trade: TRADE.build, family: "drill_bit", words: ["بنط", "ريش", "مثقاب بنط"] },
    { trade: TRADE.build, family: "drill", words: ["دريل", "هيلتي", "تخريم", "مثقاب", "شنيور", "drill"] },
    { trade: TRADE.build, family: "disc", words: ["قرص قطع", "اقراص قطع", "اسطوانة قطع", "اسطوانه قطع", "صاروخ", "جلخ", "تجليخ", "قرص تجليخ"] },
    { trade: TRADE.build, family: "build", words: ["بناء", "ماسي", "ماسى"] },

    { trade: TRADE.air, family: "air_gun", words: ["مسدس هواء", "مسدس برشام", "صدمات هوائي", "دريل هواء", "مسدس صدمات", "impact gun", "air gun", "air drill"] },
    { trade: TRADE.air, family: "stapler", words: ["دباسة", "دباسه", "stapler", "nailer"] },

    { trade: TRADE.fasten, family: "socket", words: ["سوكيت", "صواريخ", "لقم صواميل", "socket"] },
    { trade: TRADE.fasten, family: "bit", words: ["بتات", "بيتات", "bits"] },
    { trade: TRADE.fasten, family: "ratchet", words: ["راشيت", "راتشيت", "يد سستيم", "يد سيستيم", "سيتيم", "بيبه", "مفتاح مفصلي", "يد مفصلي", "ratchet"] },
    { trade: TRADE.fasten, family: "torque", words: ["عزم", "torque"] },
    { trade: TRADE.fasten, family: "wrench", words: ["مفتاح", "مفاتيح", "فرنساوي", "عتلات", "الن", "ألن", "wrench", "spanner"] },
    { trade: TRADE.fasten, family: "screwdriver", words: ["مفك", "مفكات", "screwdriver"] },
    { trade: TRADE.fasten, family: "adapter", words: ["حامل بيتات", "وصلة زاوية", "ادابت", "adapter", "زاوية 90"] },

    { trade: TRADE.cutting, family: "pliers", words: ["بنس", "كماش"] },
    { trade: TRADE.cutting, family: "cutter", words: ["قاطع", "مقص", "قصافة"] },
    { trade: TRADE.cutting, family: "clamp_tool", words: ["كلبسات", "مشابك", "لوك رينج"] },
    { trade: TRADE.cutting, family: "rivet", words: ["برشام", "مسمار", "rivet"] },
    { trade: TRADE.cutting, family: "hammer", words: ["شاكوش", "مطرق", "مطرقة", "hammer"] },
    { trade: TRADE.cutting, family: "chisel", words: ["ازميل", "إزميل", "سنبك", "chisel"] },
    { trade: TRADE.cutting, family: "knife", words: ["سكين", "كتر", "منجلة"] },

    { trade: TRADE.safety, family: "glasses", words: ["نظار", "نظاره"] },
    { trade: TRADE.safety, family: "gloves", words: ["قفاز"] },
    { trade: TRADE.safety, family: "helmet", words: ["خوذة", "خوده", "كمامة", "كمامه", "واقي"] },

    { trade: TRADE.measure, family: "laser", words: ["ليزر", "laser"] },
    { trade: TRADE.measure, family: "tape_measure", words: ["متر قياس", "شريط قياس", "عجلة قياس", "عجله قياس", "متر ليزر"] },
    { trade: TRADE.measure, family: "level", words: ["ميزان مياه", "ميزان"] },
    { trade: TRADE.measure, family: "angle", words: ["زوايا", "مسطرة", "مسطره", "منقلة"] },
    { trade: TRADE.measure, family: "caliper", words: ["بوكليز", "قدمه", "قدمة"] },
    { trade: TRADE.measure, family: "temperature", words: ["حرارة", "حراره"] },
    { trade: TRADE.measure, family: "pressure", words: ["ضغط"] },

    { trade: TRADE.storage, family: "bag", words: ["شنطة", "شنطه"] },
    { trade: TRADE.storage, family: "trolley", words: ["عربية", "عربيه"] },
    { trade: TRADE.storage, family: "belt", words: ["حزام"] },
    { trade: TRADE.storage, family: "box", words: ["صندوق", "ترابيزة", "ترابيزه", "حاملة", "حامله"] }
  ];

  /* The category is the second witness: it decides only when the name says nothing, and it
     only ever names a trade, never a family. */
  const CATEGORY_TRADES = [
    { trade: TRADE.electric, words: ["اجهزة القياس الكهربائية", "اجهزه القياس الكهربائيه"] },
    { trade: TRADE.measure, words: ["اجهزة قياس متنوعة", "اجهزه قياس متنوعه", "اجهزة قياس الابعاد الدقيقة"] },
    { trade: TRADE.build, words: ["بنط وريش تخريم", "اقراص قطع وتجليخ وصنفرة", "صواريخ وجلخ وقطع"] },
    { trade: TRADE.wood, words: ["مناشير كهربائية", "مناشير كهربائيه"] },
    { trade: TRADE.air, words: ["دباسات ومسدسات هواء", "عدد هوائية اخرى", "عدد هوائيه اخري"] },
    { trade: TRADE.fasten, words: ["مفاتيح وأدوات ربط", "مفاتيح وادوات ربط", "مفكات وأدوات شد", "مفكات وادوات شد", "أطقم عدد يدوية", "اطقم عدد يدويه", "ملحقات العدد"] },
    { trade: TRADE.cutting, words: ["بنس وقواطع وكماشات", "مطارق ومناشير يدوية", "مطارق ومناشير يدويه"] },
    { trade: TRADE.safety, words: ["معدات الوقاية الشخصية", "معدات الوقايه الشخصيه"] },
    { trade: TRADE.storage, words: ["تجهيزات ومستلزمات الورش"] }
  ];

  /* Similar means the same idea, not merely the same shelf. Most families therefore match
     only themselves. The one close neighbour kept here is screwdriver bits beside
     screwdrivers, ranked after real screwdrivers; a broad category or brand never fills
     the section with a distant tool. */
  const SIMILAR_GROUPS = {
    screwdriver: ["screwdriver", "screwdriver_bit"],
    screwdriver_bit: ["screwdriver_bit", "screwdriver"],
    bit: ["bit", "screwdriver_bit"]
  };

  /* Arabic puts «ال» in front of a noun as it likes, so it is dropped from both sides before the
     comparison: «قاطع الأنابيب» and «قاطع انابيب» are the same words. */
  function normalize(value) {
    return String(value == null ? "" : value)
      .replace(/[\u0617-\u061A\u064B-\u0652\u0670\u0640]/g, "")
      .replace(/[أإآٱ]/g, "ا")
      .replace(/ى/g, "ي")
      .replace(/ة/g, "ه")
      .replace(/[\u200e\u200f\u202a-\u202e\u064b]/g, "")
      .replace(/(^|\s)ال(?=[^\s]{3,})/g, "$1")
      .replace(/\s+/g, " ")
      .toLowerCase();
  }

  function classify(product) {
    const name = normalize(product && (product.name || ""));
    const category = normalize(product && (product.cat || ""));
    const group = normalize(product && (product.catGroup || ""));
    let trade = "";
    let family = "";
    for (let index = 0; index < NAME_RULES.length; index++) {
      const rule = NAME_RULES[index];
      for (let word = 0; word < rule.words.length; word++) {
        if (name.indexOf(normalize(rule.words[word])) !== -1) {
          trade = rule.trade;
          family = rule.family;
          break;
        }
      }
      if (trade) break;
    }
    if (!trade) {
      for (let index = 0; index < CATEGORY_TRADES.length; index++) {
        const rule = CATEGORY_TRADES[index];
        for (let word = 0; word < rule.words.length; word++) {
          if (category.indexOf(normalize(rule.words[word])) !== -1) { trade = rule.trade; break; }
        }
        if (trade) break;
      }
      /* The group is only a last witness for a trade the category already named. */
      if (!trade && group) {
        if (group.indexOf(normalize("العدد الكهربائية")) !== -1 || group.indexOf(normalize("العدد الكهربائيه")) !== -1) trade = TRADE.electric;
      }
    }
    if (trade && !family) family = "";
    return { trade: trade, family: family, known: !!trade };
  }

  function priceNumber(product) {
    const raw = String((product && product.price) == null ? "" : product.price).replace(/[^0-9.]/g, "");
    const value = Number(raw);
    return Number.isFinite(value) && value > 0 ? value : 0;
  }
  function sellable(product, selfId) {
    if (!product) return false;
    if (String(product.id) === String(selfId)) return false;
    if (String(product.availability || "available") === "unavailable") return false;
    if (product.hiddenFromStore) return false;
    /* Most of the catalogue is priced on request; those products still belong in the
       section, with «السعر عند الاستفسار» shown exactly as it is. */
    return true;
  }
  /* «عادة ما يتم شراؤه معًا», chosen by the tool itself: the same family first, then the
     one close neighbour named above. If only one or two true matches exist, only those
     are returned — the section is never padded with a broad-category or same-brand tool
     that is a different idea. Exact duplicate listings are skipped. */
  function chooseSimilar(products, self, signals, limit) {
    const own = classify(self);
    if (!own.known || !own.family) return [];
    const list = Array.isArray(products) ? products : [];
    const targets = SIMILAR_GROUPS[own.family] || [own.family];
    const pairsRow = (signals && signals.pairs && signals.pairs[String(self.id)]) || [];
    const pairCount = new Map(pairsRow.map(function (entry) { return [String(entry[0]), Number(entry[1]) || 0]; }));
    const salesOf = function (id) {
      return Number((signals && signals.sales && signals.sales[id]) || 0);
    };
    const selfBrand = normalize(self && self.brand).trim();
    const selfName = normalize(self && self.name).trim();
    const scored = [];
    list.forEach(function (product, index) {
      if (!sellable(product, self.id)) return;
      if (normalize(product.name).trim() === selfName) return;
      const other = classify(product);
      const rank = targets.indexOf(other.family);
      if (rank === -1) return;
      let relevance = 0;
      if (own.family === "screwdriver") {
        const candidateName = normalize(product.name);
        if (other.family === "screwdriver_bit") relevance = 3;
        else if (/دريل|عزم|كلبسات/.test(candidateName)) relevance = 2;
        else if (/مفك لقم|مفكات وبتات/.test(candidateName)) relevance = 1;
        else if (candidateName.indexOf("مفكات") === -1) relevance = 1;
      }
      scored.push({
        product: product,
        rank: rank,
        relevance: relevance,
        pairs: pairCount.get(String(product.id)) || 0,
        sales: salesOf(String(product.id)),
        brand: selfBrand && normalize(product.brand).trim() === selfBrand ? 0 : 1,
        index: index
      });
    });
    scored.sort(function (a, b) {
      return (a.rank - b.rank) || (a.relevance - b.relevance) || (b.pairs - a.pairs) || (a.brand - b.brand) || (b.sales - a.sales) || (a.index - b.index);
    });
    const max = Math.max(1, Math.min(8, Number(limit) || 4));
    const seenNames = new Set();
    const picked = [];
    for (let index = 0; index < scored.length && picked.length < max; index++) {
      const row = scored[index];
      const key = normalize(row.product.name).trim();
      if (seenNames.has(key)) continue;
      seenNames.add(key);
      picked.push(row.product);
    }
    return picked;
  }
  function choosePair(products, self, signals) {
    return chooseSimilar(products, self, signals, 4);
  }

  window.DAWLY_TOOL_FAMILIES = { classify: classify, chooseSimilar: chooseSimilar, choosePair: choosePair, trades: TRADE, similarGroups: SIMILAR_GROUPS, normalize: normalize };
  if (typeof module !== "undefined" && module.exports) module.exports = window.DAWLY_TOOL_FAMILIES;
})();
