/* Store search, one rule for every page.

   Arabic is written several ways on this site: أ إ آ ا, ة ه, ى ي, with or without diacritics
   and tatweel, and the same tool is named in English, in classical Arabic and in Egyptian
   Arabic (شنيور / دريل / مثقاب). A customer types what he says at the counter, so the matcher
   normalises both sides, expands the words people actually use into the words the catalogue
   uses, tolerates one wrong letter, and searches the name, the description, the specs, the
   brand and the category. Exact and prefix hits rank above looser ones, and a word that
   matches nothing is dropped only when the rest of the query still finds something. */
(function () {
  "use strict";
  if (window.DAWLY_SEARCH) return;

  function normalize(value) {
    return String(value == null ? "" : value)
      .toLocaleLowerCase("ar")
      .normalize("NFD")
      .replace(/[\u064B-\u065F\u0670\u0640]/g, "")
      .replace(/[أإآٱ]/g, "ا")
      .replace(/[ىئ]/g, "ي")
      .replace(/ؤ/g, "و")
      .replace(/ء/g, "")
      .replace(/ة/g, "ه")
      .replace(/[٠-٩]/g, function (digit) { return String("٠١٢٣٤٥٦٧٨٩".indexOf(digit)); })
      .replace(/[۰-۹]/g, function (digit) { return String("۰۱۲۳۴۵۶۷۸۹".indexOf(digit)); })
      .replace(/[^\p{L}\p{N}]+/gu, " ")
      .trim()
      .replace(/\s+/g, " ");
  }

  /* What people say, and what the catalogue writes. Each key is a normalised word; the value
     is added to the search as another way of asking for the same thing. */
  const SYNONYMS = {
    "شنيور": ["دريل", "مثقاب", "هلتي"],
    "شنيورات": ["دريل", "مثقاب", "هلتي"],
    "شنير": ["شنيور", "دريل", "مثقاب"],
    "دريل": ["شنيور", "مثقاب", "هلتي"],
    "درل": ["دريل", "شنيور", "مثقاب"],
    "مثقاب": ["دريل", "شنيور", "هلتي", "بنط", "ريش"],
    "هلتي": ["مثقاب", "دريل", "شنيور"],
    "مفك": ["مفكات", "مفاك", "مفك"],
    "مفكات": ["مفك", "مفاك"],
    "مفاك": ["مفك", "مفكات"],
    "بنسه": ["بنسة", "زراديه", "كماشه", "قفشه"],
    "بنسة": ["بنسه", "زراديه", "كماشه"],
    "زراديه": ["بنسه", "كماشه"],
    "كماشه": ["بنسه", "زراديه"],
    "مقص": ["مقصات"],
    "مقصات": ["مقص"],
    "مفتاح": ["مفاتيح", "مفتاح"],
    "مفاتيح": ["مفتاح"],
    "شاكوش": ["مطرقه", "مطرقة"],
    "مطرقه": ["شاكوش"],
    "وورث": ["wurth", "ورث"],
    "ورث": ["wurth", "وورث"],
    "wurth": ["وورث", "ورث"],
    "بوش": ["bosch"],
    "bosch": ["بوش"],
    "كنبيكس": ["knipex"],
    "knipex": ["كنبيكس"],
    "هازيت": ["hazet"],
    "hazet": ["هازيت"],
    "معدات": ["عدد", "ادوات"],
    "عدد": ["ادوات", "معدات"],
    "شنطه": ["حقيبه", "صندوق"],
    "لمبه": ["كشاف", "اضاءه"],
    "كشاف": ["لمبه", "اضاءه"],
    "بنطه": ["بنط", "ريش", "ريشه"],
    "بنط": ["بنطه", "ريش"],
    "ريشه": ["ريش", "بنط", "بنطه"],
    "ريش": ["بنط", "بنطه", "ريشه"],
  };

  function distance(a, b, limit) {
    if (Math.abs(a.length - b.length) > limit) return limit + 1;
    let previous = [];
    for (let j = 0; j <= b.length; j += 1) previous[j] = j;
    for (let i = 1; i <= a.length; i += 1) {
      const current = [i];
      let rowMin = i;
      for (let j = 1; j <= b.length; j += 1) {
        current[j] = Math.min(current[j - 1] + 1, previous[j] + 1, previous[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
        if (current[j] < rowMin) rowMin = current[j];
      }
      if (rowMin > limit) return limit + 1;
      previous = current;
    }
    return previous[b.length];
  }

  /* The query, as the words to look for: each typed word plus the ways people say it. */
  function expand(query) {
    const words = normalize(query).split(" ").filter(Boolean);
    return words.map(function (word) {
      const list = [word];
      const extra = SYNONYMS[word];
      if (extra) extra.forEach(function (item) { const value = normalize(item); if (value && list.indexOf(value) === -1) list.push(value); });
      return list;
    });
  }

  function fields(product) {
    if (product && product.__dawlySearchFields) return product.__dawlySearchFields;
    const name = normalize(product && product.name || "");
    const brand = normalize((product && (product.brand || product.brandName || product.manufacturer)) || "");
    const rest = normalize([product && product.desc, product && product.specs, product && product.cat, product && product.catGroup]
      .filter(Boolean).join(" "));
    const codes = normalize([product && product.sku, product && product.code, product && product.barcode, product && product.barCode,
      product && product.ean, product && product.ean13, product && product.gtin, product && product.upc, product && product.model,
      product && product.partNumber, product && product.id].filter(Boolean).join(" ")).replace(/\s/g, "");
    const value = { name: name, brand: brand, rest: rest, codes: codes, nameWords: name.split(" ").filter(Boolean), restWords: rest.split(" ").filter(Boolean) };
    if (product && typeof product === "object") {
      try { Object.defineProperty(product, "__dawlySearchFields", { value: value, enumerable: false }); } catch (e) { return value; }
    }
    return value;
  }

  function wordScore(word, index, allowFuzzy) {
    const candidates = [word];
    const extra = SYNONYMS[word];
    if (extra) extra.forEach(function (item) { const value = normalize(item); if (value && candidates.indexOf(value) === -1) candidates.push(value); });
    let best = 0;
    for (const term of candidates) {
      const isOriginal = term === word;
      if (index.codes && index.codes.indexOf(term.replace(/\s/g, "")) !== -1) best = Math.max(best, isOriginal ? 120 : 80);
      if (index.name === term) best = Math.max(best, isOriginal ? 70 : 55);
      else if (index.name.startsWith(term)) best = Math.max(best, isOriginal ? 48 : 36);
      else if (index.nameWords.indexOf(term) !== -1) best = Math.max(best, isOriginal ? 44 : 34);
      else if (index.nameWords.some(function (item) { return item.startsWith(term); })) best = Math.max(best, isOriginal ? 38 : 28);
      else if (index.name.indexOf(term) !== -1) best = Math.max(best, isOriginal ? 30 : 22);
      if (index.brand && (index.brand === term || index.brand.indexOf(term) !== -1)) best = Math.max(best, isOriginal ? 26 : 18);
      if (index.restWords.indexOf(term) !== -1) best = Math.max(best, isOriginal ? 14 : 10);
      else if (term.length >= 3 && index.restWords.some(function (item) { return item.startsWith(term); })) best = Math.max(best, isOriginal ? 12 : 9);
      /* a short word inside a longer one is noise ("قص" inside "قصيرة"), so the loose
         substring rule only applies to words long enough to mean something */
      else if (term.length >= 4 && index.rest.indexOf(term) !== -1) best = Math.max(best, isOriginal ? 8 : 6);
      /* one wrong letter, for a word long enough that it cannot be a coincidence */
      if (!best && allowFuzzy && term.length >= 4) {
        const near = index.nameWords.some(function (item) { return distance(item, term, 1) <= 1; })
          || index.restWords.some(function (item) { return distance(item, term, 1) <= 1; })
          || (index.brand && distance(index.brand, term, 1) <= 1);
        if (near) best = 6;
      }
    }
    return best;
  }

  function score(product, query, allowFuzzy) {
    const words = expand(query);
    if (!words.length) return { hit: true, score: 0, matched: 0, total: 0 };
    const index = fields(product);
    let total = 0, matched = 0, weakOnly = true;
    for (const variants of words) {
      let best = 0;
      for (const variant of variants) {
        const value = wordScore(variant, index, allowFuzzy);
        if (value > best) best = value;
      }
      if (best > 0) { matched += 1; total += best; if (best > 10) weakOnly = false; }
    }
    /* every word has to land, unless one of them found nothing at all — then the words that
       did land still make a result rather than an empty page */
    const hit = matched === words.length || (matched > 0 && matched >= Math.ceil(words.length / 2));
    return { hit: hit, score: total, matched: matched, total: words.length, weak: weakOnly };
  }

  /* The list, filtered and ordered. A word typed with one wrong letter only falls back to the
     fuzzy pass when the exact pass found nothing, so a near miss never widens a good result. */
  function search(list, query) {
    const items = Array.isArray(list) ? list : [];
    let hits = items.filter(function (item) { return score(item, query, false).hit; });
    let fuzzy = false;
    if (!hits.length) {
      hits = items.filter(function (item) { return score(item, query, true).hit; });
      fuzzy = hits.length > 0;
    }
    hits = hits.slice().sort(function (a, b) { return score(b, query, fuzzy).score - score(a, query, fuzzy).score; });
    return { hits: hits, fuzzy: fuzzy };
  }

  window.DAWLY_SEARCH = { normalize: normalize, expand: expand, score: score, search: search, distance: distance, synonyms: SYNONYMS };
})();
