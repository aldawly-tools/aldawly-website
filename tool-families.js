/* What a tool is, read from the tool itself.
   The shop classifies every product into a trade (كهرباء، قياس، تكييف وسباكة، لحام، نجارة،
   تخريم وبناء، عدد ربط، هوائية، قطع يدوي، سلامة، ورشة وتخزين) and a family inside that trade,
   from the Arabic name first and the category as support. The «عادة ما يتم شراؤها معًا» /
   «منتجات تكمّل بعضها» pair is then chosen inside the same trade only, so a cable cutter can
   never be paired with a pipe cutter just because both cut something.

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
    { trade: TRADE.plumbing, family: "pipe", words: ["مواسير", "انابيب", "سباكة", "تكييف"] },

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
    { trade: TRADE.air, family: "air", words: ["هوائي", "هوائيه", "هوائية", "بالهواء"] },

    { trade: TRADE.fasten, family: "socket", words: ["سوكيت", "صواريخ", "لقم صواميل", "socket"] },
    { trade: TRADE.fasten, family: "bit", words: ["لقم", "لقمه", "لقمة", "بتات", "بيتات", "bit holder", "bits"] },
    { trade: TRADE.fasten, family: "ratchet", words: ["راشيت", "راتشيت", "يد سستيم", "يد سيستيم", "سيتيم", "بيبه", "مفصلي", "ratchet"] },
    { trade: TRADE.fasten, family: "torque", words: ["عزم", "torque"] },
    { trade: TRADE.fasten, family: "wrench", words: ["مفتاح", "مفاتيح", "فرنساوي", "عتلات", "الن", "ألن", "wrench", "spanner"] },
    { trade: TRADE.fasten, family: "screwdriver", words: ["مفك", "مفكات", "screwdriver"] },
    { trade: TRADE.fasten, family: "adapter", words: ["حامل بيتات", "وصلة زاوية", "ادابت", "adapter", "زاوية 90"] },
    { trade: TRADE.fasten, family: "fasten", words: ["ربط", "شد", "صواميل", "براغي"] },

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
    { trade: TRADE.measure, family: "measure", words: ["قياس", "متر", "تلسكوبي"] },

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

  /* Which families are used with which, inside the same trade. Anything not listed falls back to
     "another family in the same trade", never to another trade. */
  const AFFINITY = {
    "كهرباء": {
      cable_cutter: ["wire_stripper", "pliers", "voltage_tester", "tape", "gloves", "multimeter", "cable"],
      wire_stripper: ["cable_cutter", "cable", "tape", "pliers", "voltage_tester"],
      cable: ["tape", "wire_stripper", "cable_cutter", "gloves"],
      tape: ["cable", "cable_cutter", "gloves", "wire_stripper"],
      gloves: ["tape", "cable_cutter", "voltage_tester", "pliers"],
      voltage_tester: ["multimeter", "wire_stripper", "cable_cutter", "tape"],
      multimeter: ["voltage_tester", "wire_stripper", "cable_cutter"],
      pliers: ["cable_cutter", "wire_stripper", "tape", "gloves"],
      screwdriver: ["wire_stripper", "voltage_tester", "tape", "cable_cutter"]
    },
    "تكييف وسباكة": {
      pipe_cutter: ["pipe_wrench", "bender", "hose", "pipe"],
      pipe_wrench: ["pipe_cutter", "hose", "bender"],
      hose: ["pipe_wrench", "pipe_cutter"],
      bender: ["pipe_cutter", "pipe_wrench"],
      pipe: ["pipe_cutter", "pipe_wrench", "hose"]
    },
    "لحام": {
      torch: ["solder", "welding_helmet", "finish", "lamp"],
      solder: ["torch", "lamp", "finish"],
      welding_helmet: ["torch", "gloves", "finish"],
      finish: ["torch", "lamp", "welding_helmet"],
      lamp: ["solder", "torch", "finish"]
    },
    "نجارة": {
      saw: ["wood_bit", "assembly", "sanding"],
      wood_bit: ["saw", "assembly"],
      assembly: ["saw", "wood_bit", "sanding"],
      sanding: ["saw", "assembly"]
    },
    "تخريم وبناء": {
      drill_bit: ["drill", "hole_saw", "disc"],
      drill: ["drill_bit", "hole_saw", "disc"],
      disc: ["drill", "drill_bit", "hole_saw"],
      hole_saw: ["drill", "drill_bit"],
      wall_scanner: ["drill", "drill_bit", "disc"]
    },
    "هوائية": {
      air_gun: ["stapler", "hose"],
      stapler: ["air_gun", "hose"],
      hose: ["air_gun", "stapler"]
    },
    "عدد ربط": {
      socket: ["ratchet", "torque", "bit", "wrench"],
      bit: ["socket", "drill", "ratchet", "torque"],
      ratchet: ["socket", "torque", "bit"],
      torque: ["socket", "bit", "ratchet"],
      wrench: ["socket", "ratchet", "bit"],
      screwdriver: ["bit", "socket", "wrench"],
      adapter: ["socket", "bit", "ratchet"]
    },
    "قطع يدوي": {
      hammer: ["chisel", "pliers", "cutter"],
      chisel: ["hammer", "pliers", "cutter"],
      pliers: ["cutter", "clamp_tool", "rivet", "hammer"],
      cutter: ["pliers", "clamp_tool", "rivet"],
      clamp_tool: ["pliers", "rivet", "cutter"],
      rivet: ["clamp_tool", "pliers", "cutter"],
      knife: ["cutter", "pliers"]
    },
    "قياس": {
      laser: ["tape_measure", "level", "angle"],
      tape_measure: ["laser", "level", "angle"],
      level: ["angle", "tape_measure", "laser"],
      angle: ["level", "tape_measure", "caliper"],
      caliper: ["angle", "tape_measure", "level"],
      temperature: ["pressure", "laser"],
      pressure: ["temperature", "laser"]
    },
    "سلامة": {
      glasses: ["gloves", "helmet"],
      gloves: ["glasses", "helmet"],
      helmet: ["glasses", "gloves"]
    },
    "ورشة وتخزين": {
      bag: ["belt", "trolley", "box"],
      belt: ["bag", "trolley", "box"],
      trolley: ["bag", "belt", "box"],
      box: ["bag", "belt", "trolley"]
    }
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
      .replace(/(^|\s)ال/g, "$1")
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
    /* A price on request is not a number, and a row with no price cannot sit in a total. */
    return priceNumber(product) > 0;
  }
  /* The pair, chosen the way the shop reads a tool: same trade, a family that is used with this
     one, then — where the orders know better — what really sold with it, and how often it sells.
     Two rows of the same family would only repeat each other, so each family appears once. */
  function choosePair(products, self, signals) {
    const own = classify(self);
    /* No trade, or a trade without a family, means the shop does not know what this tool is:
       no block is better than a distant guess. */
    if (!own.known || !own.family) return [];
    const list = Array.isArray(products) ? products : [];
    const familyAffinity = (AFFINITY[own.trade] || {});
    const targets = familyAffinity[own.family] || [];
    const pairsRow = (signals && signals.pairs && signals.pairs[String(self.id)]) || [];
    const pairCount = new Map(pairsRow.map(function (entry) { return [String(entry[0]), Number(entry[1]) || 0]; }));
    const salesOf = function (id) {
      return Number((signals && signals.sales && signals.sales[id]) || 0);
    };
    const selfBrand = normalize(self && self.brand).trim();
    const scored = [];
    list.forEach(function (product, index) {
      if (!sellable(product, self.id)) return;
      const other = classify(product);
      if (other.trade !== own.trade) return;
      /* The name has to say what the other tool is, not only which shelf it sits on: a product
         with no family of its own is not offered as a partner. */
      if (!other.family) return;
      if (other.family === own.family) return;
      const rank = targets.indexOf(other.family);
      scored.push({
        product: product,
        family: other.family,
        rank: rank === -1 ? targets.length + 1 : rank,
        pairs: pairCount.get(String(product.id)) || 0,
        sales: salesOf(String(product.id)),
        brand: selfBrand && normalize(product.brand).trim() === selfBrand ? 0 : 1,
        index: index
      });
    });
    scored.sort(function (a, b) {
      return (b.pairs - a.pairs) || (a.rank - b.rank) || (a.brand - b.brand) || (b.sales - a.sales) || (a.index - b.index);
    });
    const used = new Set();
    const picked = [];
    for (let index = 0; index < scored.length && picked.length < 2; index++) {
      const row = scored[index];
      if (row.family) {
        if (used.has(row.family)) continue;
        used.add(row.family);
      }
      picked.push(row.product);
    }
    return picked;
  }

  window.DAWLY_TOOL_FAMILIES = { classify: classify, choosePair: choosePair, trades: TRADE, affinity: AFFINITY, normalize: normalize };
  if (typeof module !== "undefined" && module.exports) module.exports = window.DAWLY_TOOL_FAMILIES;
})();
