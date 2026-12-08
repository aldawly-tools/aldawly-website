import { getProductById, productImageResponse, productImageDataResponse } from "./_lib/product-og.js";

export async function onRequest(context) {
  const url = new URL(context.request.url);
  const id = url.searchParams.get("id");
  if (!id) return new Response("Missing image or product id", { status: 400 });

  try {
    // First accept a direct image-document ID; otherwise resolve a product ID or barcode.
    const directImage = await productImageResponse(String(id));
    if (directImage.ok) return directImage;

    const product = await getProductById(id);
    if (!product) return directImage;

    const direct = product.image || product.imageUrl || product.photo || "";
    if (typeof direct === "string" && /^data:image\//i.test(direct)) {
      const embedded = productImageDataResponse(direct);
      if (embedded.ok) return embedded;
    }
    if (direct && /^https?:\/\//i.test(String(direct))) {
      return Response.redirect(String(direct), 302);
    }

    const imageId =
      (Array.isArray(product.imageIds) && product.imageIds.find(Boolean)) ||
      product.imageId || product.imageID || "";

    if (Array.isArray(product.images) && product.images.length) {
      const first = product.images[0];
      if (typeof first === "object" && first) {
        const galleryUrl = first.url || first.src || first.image || first.data || "";
        if (typeof galleryUrl === "string" && /^data:image\//i.test(galleryUrl)) {
          const embedded = productImageDataResponse(galleryUrl);
          if (embedded.ok) return embedded;
        }
        if (galleryUrl && /^https?:\/\//i.test(String(galleryUrl))) {
          return Response.redirect(String(galleryUrl), 302);
        }
        const galleryId = first.id || first.imageId || "";
        if (galleryId) return await productImageResponse(String(galleryId));
      } else if (typeof first === "string") {
        if (/^data:image\//i.test(first)) {
          const embedded = productImageDataResponse(first);
          if (embedded.ok) return embedded;
        }
        if (/^https?:\/\//i.test(first)) return Response.redirect(first, 302);
      }
    }

    if (!imageId) return directImage;
    return await productImageResponse(String(imageId));
  } catch (error) {
    console.error("Product image preview error:", error);
    return new Response("Unable to load product image", { status: 502 });
  }
}
