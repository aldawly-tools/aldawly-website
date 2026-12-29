/* Google Merchant Center product feed for Aldawly.
 *
 * Why this exists: Merchant Center tried to process the scheduled data-source
 * file on 2026-12-29 and refused it as an unsupported format. The site already
 * had /feed.xml in RSS 2.0 + the Google namespace, but it contained no items:
 * it only listed products with a numeric catalogue price, and every product in
 * products.json is «السعر عند الاستفسار». An empty channel is not a product
 * feed Merchant Center can process.
 *
 * Rules that keep this feed honest and valid:
 * - A product is listed only with a real selling price. That is either a
 *   numeric price saved in the catalogue, or one of the owner-set prices below.
 * - Unpriced products are left out entirely. No cost, estimated, review or
 *   test price is ever used, and no price is invented to fill the feed.
 * - Hidden products and products without an image are left out.
 * - Links and images always point at the official domain, whichever host
 *   Merchant Center fetched the feed from.
 */

/* Selling prices Mahmoud himself set, for products whose catalogue price is
 * still «السعر عند الاستفسار» on the storefront. Feed only: this does not
 * change the price shown to customers on the site. A numeric catalogue price,
 * once Mahmoud saves one, wins over this table.
 * - 91: WÜRTH hexagon socket set 3/4" 15 pieces (Art. 0965 14 15).
 *   Mahmoud set 30,000 EGP on 2026-12-28 («٣٠ كويس») and approved saving it
 *   as the selling price. */
const OWNER_SET_PRICES_EGP = {
  91: 30000
};

/* Manufacturer part numbers known for real but not yet saved in the catalogue.
 * - 91: WÜRTH Art. 0965 14 15, from the WÜRTH catalogue specification for the
 *   3/4" 15-piece hexagon socket set. */
const KNOWN_MPN = {
  91: "0965 14 15"
};

const SITE = "https://aldawly.dpdns.org";

const EMOJI = /[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{FE0F}\u{2190}-\u{21FF}\u{2B00}-\u{2BFF}]/gu;
/* Control characters other than tab/newline/carriage return are illegal in XML. */
const XML_ILLEGAL = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\uFFFE\uFFFF]/g;

function clean(value, limit) {
  let text = String(value == null ? "" : value)
    .replace(XML_ILLEGAL, " ")
    .replace(EMOJI, " ")
    .replace(/\s+/g, " ")
    .trim();
  if (limit && text.length > limit) text = text.slice(0, limit - 1).trim() + "…";
  return text;
}

/* Descriptions in the catalogue sometimes end with a WhatsApp line. Contact
 * details and promotional text do not belong in a Merchant Center description. */
function cleanDescription(value, limit) {
  const lines = String(value == null ? "" : value)
    .split(/\r?\n/)
    .filter((line) => !/(واتساب|whatsapp|01[0-9]{9})/i.test(line));
  return clean(lines.join(" "), limit);
}

function escapeXml(value) {
  return String(value == null ? "" : value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function cataloguePrice(item) {
  const raw = item && item.price;
  if (typeof raw === "number" && Number.isFinite(raw) && raw > 0) return raw;
  /* Arabic-Indic digits appear in hand-typed prices; normalise before parsing.
   * «السعر عند الاستفسار» and «التوريد بالطلب» contain no digits, so they
   * correctly come back as no price. */
  const western = String(raw == null ? "" : raw)
    .replace(/[٠-٩]/g, (d) => String("٠١٢٣٤٥٦٧٨٩".indexOf(d)))
    .replace(/٫/g, ".");
  const text = western.replace(/[^0-9.]/g, "");
  const number = Number(text);
  return Number.isFinite(number) && number > 0 ? number : null;
}

function sellingPrice(item) {
  const saved = cataloguePrice(item);
  if (saved) return saved;
  const ownerSet = OWNER_SET_PRICES_EGP[item && item.id];
  return Number.isFinite(ownerSet) && ownerSet > 0 ? ownerSet : null;
}

function feedId(item) {
  const barcode = clean(item && item.barcode, 50);
  if (/^DL[0-9]+$/i.test(barcode)) return barcode.toUpperCase();
  const id = clean(item && item.id, 50);
  return /^[0-9]+$/.test(id) ? "DL" + id.padStart(8, "0") : id;
}

function imageOf(item) {
  const direct = String((item && item.image) || "").trim();
  if (/^https:\/\//i.test(direct)) return direct;
  const ids = Array.isArray(item && item.imageIds) ? item.imageIds : [];
  const first = String(ids[0] || (item && item.imageId) || "").trim();
  if (!first) return "";
  return SITE + "/fb-product-image?id=" + encodeURIComponent(first);
}

function availabilityOf(item) {
  const state = String((item && item.availability) || "").toLowerCase();
  if (state === "unavailable" || state === "out_of_stock" || state === "out of stock") {
    return "out of stock";
  }
  if (Number.isInteger(item && item.stock) && item.stock === 0) return "out of stock";
  return "in stock";
}

/* gtin only from a real manufacturer barcode that is actually a GTIN shape.
 * The shop's own DL code is not a GTIN and is never sent as one. */
function gtinOf(item) {
  const raw = String((item && item.manufacturerBarcode) || "").replace(/[\s-]/g, "");
  return /^[0-9]{8}$|^[0-9]{12,14}$/.test(raw) ? raw : "";
}

function mpnOf(item) {
  return clean((item && item.partNumber) || KNOWN_MPN[item && item.id], 70);
}

async function loadCatalogue(context) {
  const target = SITE + "/products.json";
  const attempts = [];
  if (context.env && context.env.ASSETS && typeof context.env.ASSETS.fetch === "function") {
    attempts.push(() => context.env.ASSETS.fetch(new Request(target, { method: "GET" })));
  }
  attempts.push(() => fetch(target, { headers: { accept: "application/json" } }));

  for (const attempt of attempts) {
    try {
      const response = await attempt();
      if (!response || !response.ok) continue;
      const parsed = await response.json();
      const list = Array.isArray(parsed)
        ? parsed
        : parsed && Array.isArray(parsed.products)
          ? parsed.products
          : [];
      if (list.length) return list;
    } catch (error) {
      /* Try the next route; an empty feed is reported by the caller. */
    }
  }
  return [];
}

export function buildMerchantFeedXml(list) {
  const items = [];
  const seen = new Set();

  for (const item of Array.isArray(list) ? list : []) {
    if (!item || item.hiddenFromStore) continue;
    const price = sellingPrice(item);
    if (!price) continue;
    const id = feedId(item);
    if (!id || seen.has(id)) continue;
    const image = imageOf(item);
    if (!image) continue;
    seen.add(id);

    const name = clean(item.name, 150) || "منتج " + id;
    const description =
      cleanDescription(item.desc, 900) ||
      cleanDescription(item.specs, 900) ||
      name;
    const brand = clean(item.brand, 70);
    const gtin = gtinOf(item);
    const mpn = mpnOf(item);
    const productType = clean(item.cat, 250);

    const lines = [
      "    <item>",
      "      <g:id>" + escapeXml(id) + "</g:id>",
      "      <title>" + escapeXml(name) + "</title>",
      "      <description>" + escapeXml(description) + "</description>",
      "      <link>" +
        escapeXml(SITE + "/product?id=" + encodeURIComponent(String(item.id))) +
        "</link>",
      "      <g:image_link>" + escapeXml(image) + "</g:image_link>",
      "      <g:price>" + price.toFixed(2) + " EGP</g:price>",
      "      <g:availability>" + availabilityOf(item) + "</g:availability>",
      "      <g:condition>new</g:condition>"
    ];
    if (brand) lines.push("      <g:brand>" + escapeXml(brand) + "</g:brand>");
    if (gtin) lines.push("      <g:gtin>" + escapeXml(gtin) + "</g:gtin>");
    if (mpn) lines.push("      <g:mpn>" + escapeXml(mpn) + "</g:mpn>");
    if (!gtin && !mpn) {
      lines.push("      <g:identifier_exists>no</g:identifier_exists>");
    }
    if (productType) {
      lines.push("      <g:product_type>" + escapeXml(productType) + "</g:product_type>");
    }
    lines.push("      <g:adult>no</g:adult>");
    lines.push("    </item>");
    items.push(lines.join("\n"));
  }

  const xml = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<rss version="2.0" xmlns:g="http://base.google.com/ns/1.0">',
    "  <channel>",
    "    <title>الدولي — عدد أصلية ومستوردة</title>",
    "    <link>" + escapeXml(SITE) + "</link>",
    "    <description>كتالوج الدولي للأدوات والعدد الأصلية والمستوردة</description>",
    items.join("\n"),
    "  </channel>",
    "</rss>",
    ""
  ].join("\n");

  return { xml, count: items.length };
}

/* Answer HEAD as well as GET. Merchant Center's scheduled fetch was refused
 * again on 2026-12-30 as an unsupported format while GET already returned
 * valid RSS XML: a HEAD request fell through to the static 404 page
 * (text/html), so any fetcher probing the file first saw HTML, not a feed.
 * The content-disposition names the download google-products.xml so format
 * detection sees an .xml file whatever URL the data source points at. */
export const onRequest = async (context) => {
  const method = context.request.method;
  if (method !== "GET" && method !== "HEAD") {
    return new Response("Method not allowed", {
      status: 405,
      headers: { allow: "GET, HEAD", "cache-control": "no-store" }
    });
  }
  const list = await loadCatalogue(context);
  const { xml, count } = buildMerchantFeedXml(list);
  const bytes = new TextEncoder().encode(xml);

  return new Response(method === "HEAD" ? null : bytes, {
    status: 200,
    headers: {
      "content-type": "application/xml; charset=utf-8",
      "content-disposition": 'attachment; filename="google-products.xml"',
      "content-length": String(bytes.length),
      "cache-control": "public, max-age=1800, s-maxage=3600",
      "x-robots-tag": "noindex",
      "x-aldawly-feed-products": String(count)
    }
  });
};

export const onRequestGet = onRequest;
export const onRequestHead = onRequest;
