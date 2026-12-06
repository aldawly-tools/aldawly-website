import { getProductById, productImageResponse } from "./_lib/product-og.js";

export async function onRequest(context) {
  const url = new URL(context.request.url);
  const id = url.searchParams.get("id");
  if (!id) return new Response("Missing product id", { status: 400 });

  try {
    const product = await getProductById(id);
    if (!product) return new Response("Product not found", { status: 404 });

    // Prefer a public image URL when the catalog already has one.
    const direct = product.image || product.imageUrl || product.photo || "";
    if (direct && /^https?:\/\//i.test(String(direct))) {
      return Response.redirect(String(direct), 302);
    }

    // Support both current image fields and older gallery-shaped records.
    let imageId =
      (Array.isArray(product.imageIds) && product.imageIds[0]) ||
      product.imageId ||
      product.imageID ||
      "";

    if (!imageId && Array.isArray(product.images) && product.images.length) {
      const first = product.images[0];
      if (typeof first === "object" && first) {
        const galleryUrl = first.url || first.src || first.image || "";
        if (galleryUrl && /^https?:\/\//i.test(String(galleryUrl))) {
          return Response.redirect(String(galleryUrl), 302);
        }
        imageId = first.id || first.imageId || "";
      } else if (typeof first === "string" && /^https?:\/\//i.test(first)) {
        return Response.redirect(first, 302);
      }
    }

    if (!imageId) {
      return new Response("Product image not found", { status: 404 });
    }

    return await productImageResponse(String(imageId));
  } catch (error) {
    console.error("Product image preview error:", error);
    return new Response("Unable to load product image", { status: 502 });
  }
}