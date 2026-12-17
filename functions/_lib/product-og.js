const PROJECT = "wurth-29a1b";
const API_KEY = "AIzaSyBRkIA7yD9kYm9BKCdMDExvKtVDjsCMYV8";

function decodeValue(value) {
  if (!value || typeof value !== "object") return value;
  if ("stringValue" in value) return value.stringValue;
  if ("integerValue" in value) return Number(value.integerValue);
  if ("doubleValue" in value) return Number(value.doubleValue);
  if ("booleanValue" in value) return value.booleanValue;
  if ("nullValue" in value) return null;
  if ("arrayValue" in value) return (value.arrayValue.values || []).map(decodeValue);
  if ("mapValue" in value) return decodeFields(value.mapValue.fields || {});
  return null;
}
function decodeFields(fields) {
  const out = {};
  Object.keys(fields || {}).forEach(key => { out[key] = decodeValue(fields[key]); });
  return out;
}
export async function listProducts() {
  const base = "https://firestore.googleapis.com/v1/projects/" + PROJECT +
    "/databases/(default)/documents/products";
  const products = [];
  let pageToken = "";

  do {
    const endpoint = new URL(base);
    endpoint.searchParams.set("pageSize", "1000");
    endpoint.searchParams.set("key", API_KEY);
    if (pageToken) endpoint.searchParams.set("pageToken", pageToken);

    const response = await fetch(endpoint.toString(), {
      headers: { accept: "application/json" }
    });
    if (!response.ok) throw new Error("Firestore products read failed: " + response.status);

    const body = await response.json();
    (body.documents || []).forEach(doc => {
      const id = doc.name.split("/").pop();
      products.push(Object.assign({ id }, decodeFields(doc.fields || {})));
    });
    pageToken = body.nextPageToken || "";
  } while (pageToken);

  return products;
}
function normalizedCode(value) {
  return String(value == null ? "" : value).trim().toLocaleLowerCase("en");
}
export async function getProductById(id) {
  const products = await listProducts();
  const wanted = normalizedCode(id);
  return products.find(item => {
    if (item.hiddenFromStore === true) return false;
    if ([item.id, item._docId].some(value => normalizedCode(value) === wanted)) return true;
    return [item.code, item.sku, item.barcode, item.barCode, item.ean, item.manufacturerBarcode]
      .some(value => normalizedCode(value) === wanted);
  }) || null;
}
export function htmlEscape(value) {
  return String(value == null ? "" : value).replace(/[&<>"']/g, c => ({
    "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;", "'":"&#39;"
  }[c]));
}
export function productImageDataResponse(input) {
  let data = String(input || "");
  const match = data.match(/^data:(image\/[a-zA-Z0-9.+-]+);base64,/i);
  if (!match) return new Response("Invalid image data", { status: 404 });
  const mime = match[1].toLowerCase();
  data = data.slice(match[0].length).replace(/\s/g, "");
  if (!data || data.length > 12_000_000 || !/^[A-Za-z0-9+/]*={0,2}$/.test(data)) {
    return new Response("Invalid image data", { status: 404 });
  }
  try {
    const binary = atob(data);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
    return new Response(bytes, { headers: {
      "content-type": mime,
      "cache-control": "public, max-age=86400, s-maxage=604800",
      "x-content-type-options": "nosniff"
    }});
  } catch (_) {
    return new Response("Invalid image encoding", { status: 404 });
  }
}
export async function productImageResponse(id) {
  const endpoint = "https://firestore.googleapis.com/v1/projects/" + PROJECT +
    "/databases/(default)/documents/productImages/" + encodeURIComponent(id) + "?key=" + API_KEY;
  const response = await fetch(endpoint, { headers: { accept: "application/json" } });
  if (!response.ok) return new Response("Image not found", { status: 404 });
  const doc = await response.json();
  const fields = decodeFields(doc.fields || {});
  return productImageDataResponse(fields.data || fields.image || "");
}
