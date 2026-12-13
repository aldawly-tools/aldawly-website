/* Google Merchant Center feed for the shop, built from the same catalogue the storefront
   serves (products.json). Merchant Center refused the scheduled file because its format was
   not one it reads; RSS 2.0 with the Google namespace is one it reads every day.

   Rules that keep the feed valid: a product with no price («السعر عند الاستفسار») cannot be
   listed at all, a product hidden from the store is not listed, and every image link is an
   absolute https address that resolves to the shop's own image route. */

const EMOJI = /[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{FE0F}\u{2190}-\u{21FF}\u{2B00}-\u{2BFF}]/gu;

function clean(value, limit) {
  let text = String(value == null ? "" : value).replace(EMOJI, " ").replace(/\s+/g, " ").trim();
  if (limit && text.length > limit) text = text.slice(0, limit - 1).trim() + "…";
  return text;
}

function escapeXml(value) {
  return String(value == null ? "" : value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function priceOf(item) {
  const raw = item && item.price;
  if (typeof raw === "number" && Number.isFinite(raw) && raw > 0) return raw;
  const text = String(raw == null ? "" : raw).replace(/[^\d.]/g, "");
  const number = Number(text);
  return Number.isFinite(number) && number > 0 ? number : null;
}

function imageOf(item, origin) {
  const direct = String(item && item.image || "").trim();
  if (/^https:\/\//i.test(direct)) return direct;
  const ids = Array.isArray(item && item.imageIds) ? item.imageIds : [];
  const first = String(ids[0] || item && item.imageId || "").trim();
  if (!first) return "";
  return origin + "/fb-product-image?id=" + encodeURIComponent(first);
}

function availabilityOf(item) {
  const state = String(item && item.availability || "").toLowerCase();
  const stock = item && item.stock;
  if (state === "unavailable" || state === "out_of_stock") return "out of stock";
  if (Number.isInteger(stock) && stock === 0) return "out of stock";
  return "in stock";
}

export const onRequestGet = async (context) => {
  const url = new URL(context.request.url);
  const origin = url.origin;
  let list = [];
  try {
    const response = await fetch(origin + "/products.json", { headers: { accept: "application/json" } });
    if (response.ok) {
      const parsed = await response.json();
      list = Array.isArray(parsed) ? parsed : (parsed && Array.isArray(parsed.products) ? parsed.products : []);
    }
  } catch (error) {
    list = [];
  }

  const items = [];
  for (const item of list) {
    if (!item || item.hiddenFromStore) continue;
    const price = priceOf(item);
    if (!price) continue;
    const id = clean(item.id, 60);
    if (!id) continue;
    const name = clean(item.name, 150) || ("منتج " + id);
    const description = clean(item.desc || item.specs || name, 900) || name;
    const image = imageOf(item, origin);
    if (!image) continue;
    const brand = clean(item.brand, 70);
    items.push([
      "    <item>",
      "      <g:id>" + escapeXml(id) + "</g:id>",
      "      <title>" + escapeXml(name) + "</title>",
      "      <description>" + escapeXml(description) + "</description>",
      "      <link>" + escapeXml(origin + "/product?id=" + encodeURIComponent(id)) + "</link>",
      "      <g:image_link>" + escapeXml(image) + "</g:image_link>",
      "      <g:price>" + price.toFixed(2) + " EGP</g:price>",
      "      <g:availability>" + availabilityOf(item) + "</g:availability>",
      "      <g:condition>new</g:condition>",
      brand ? "      <g:brand>" + escapeXml(brand) + "</g:brand>" : "",
      "      <g:identifier_exists>no</g:identifier_exists>",
      "      <g:adult>no</g:adult>",
      "    </item>"
    ].filter(Boolean).join("\n"));
  }

  const xml = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<rss version="2.0" xmlns:g="http://base.google.com/ns/1.0">',
    "  <channel>",
    "    <title>الدولي — عدد أصلية ومستوردة</title>",
    "    <link>" + escapeXml(origin) + "</link>",
    "    <description>كتالوج الدولي للأدوات والعدد</description>",
    items.join("\n"),
    "  </channel>",
    "</rss>",
    ""
  ].join("\n");

  return new Response(xml, {
    status: 200,
    headers: {
      "content-type": "application/xml; charset=utf-8",
      "cache-control": "public, max-age=1800, s-maxage=3600",
      "x-robots-tag": "noindex"
    }
  });
};
