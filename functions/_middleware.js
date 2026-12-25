/* Pages runs this file for every path in _routes.json before any route handler. It hands the
   request to the store worker, which is the whole site backend (catalogue, product pages,
   sitemap, images, orders, likes, analytics). The worker used to be _worker.js in advanced
   mode, but that deployment compiled and then registered no function at all, so every /api
   route fell through to the static 404. Here the same code is reached through the mechanism
   the project actually recognises.

   An exception is logged with its real message and stack, and answered with a 500 that says so
   instead of a 404 that looks like a missing route. */
import worker from "../worker-core.js";

export const onRequest = async (context) => {
  /* The Merchant Center feed is its own function: it never goes through the store worker. */
  const pathname = new URL(context.request.url).pathname;
  try {
    if (pathname === "/feed.xml") return context.next();
    /* بوت الواتساب عنده فانكشن مستقلة تحت /api/wa/ (functions/api/wa/[[path]].js).
       المسارات دي مابتدخلش الـ store worker خالص، فالكود بتاعه معزول عن المتجر. */
    if (pathname.startsWith("/api/wa/")) return context.next();
    /* مراقب النت له فانكشن مستقلة (functions/api/net-status.js) تستقبل إرسال الراوتر. */
    if (pathname === "/api/net-status") return context.next();
    /* تطبيق مراقب النت المستقل بيقرأ حالته من فانكشن محمية بتسجيل الدخول. */
    if (pathname === "/api/net-app-status") return context.next();
    return await worker.fetch(context.request, context.env, context);
  } catch (error) {
    console.error("worker-core fetch failed:", error && (error.stack || error.message) || String(error));
    return new Response("Worker error: " + String(error && error.message || error).slice(0, 200), {
      status: 500,
      headers: {"content-type": "text/plain; charset=utf-8", "cache-control": "no-store"}
    });
  }
};
