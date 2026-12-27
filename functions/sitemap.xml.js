import { listProducts, htmlEscape } from "./_lib/product-og.js";

const ORIGIN = "https://aldawly-website.pages.dev";

function xml(value) {
  return htmlEscape(value).replace(/&#39;/g, "&apos;");
}

export async function onRequest() {
  try {
    const products = await listProducts();
    const urls = [
      /* "/" is the login door and is noindex, so the homepage Google should index is
         the shop itself, which lives at /home.html. */
      { loc: ORIGIN + "/home.html", changefreq: "daily", priority: "1.0" },
      { loc: ORIGIN + "/products", changefreq: "daily", priority: "0.9" },
      { loc: ORIGIN + "/assistant", changefreq: "monthly", priority: "0.6" }
    ];

    products.forEach(product => {
      // Include only products intended to be visible in the public store.
      if (!product || product.id == null ||
          product.isActive === false ||
          product.hidden === true ||
          product.hiddenFromStore === true ||
          product.deleted === true) return;

      urls.push({
        loc: ORIGIN + "/product?id=" + encodeURIComponent(String(product.id)),
        changefreq: "weekly",
        priority: "0.8"
      });
    });

    const body = '<?xml version="1.0" encoding="UTF-8"?>\n' +
      '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' +
      urls.map(item => [
        "  <url>",
        "    <loc>" + xml(item.loc) + "</loc>",
        "    <changefreq>" + item.changefreq + "</changefreq>",
        "    <priority>" + item.priority + "</priority>",
        "  </url>"
      ].join("\n")).join("\n") +
      "\n</urlset>";

    return new Response(body, {
      status: 200,
      headers: {
        "content-type": "application/xml; charset=utf-8",
        "cache-control": "public, max-age=0, s-maxage=600, stale-while-revalidate=3600",
        "x-content-type-options": "nosniff"
      }
    });
  } catch (error) {
    console.error("Dynamic sitemap generation failed:", error);
    return new Response("Sitemap generation temporarily unavailable", {
      status: 503,
      headers: { "content-type": "text/plain; charset=utf-8", "cache-control": "no-store" }
    });
  }
}
