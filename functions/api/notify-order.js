/* Push a new store order to the subscribed admin devices.
   Called by customer-orders.js right after the order document is written.
   The OneSignal REST key never reaches the browser; it stays in the Pages environment. */
import { sendAdminPush, ensurePushState } from "../_lib/push.js";

function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" }
  });
}

export async function onRequest({ request, env, waitUntil }) {
  if (request.method !== "POST") return json({ error: "Method not allowed" }, 405);
  const url = new URL(request.url);
  const origin = request.headers.get("Origin");
  if (origin) {
    try { if (new URL(origin).origin !== url.origin) return json({ error: "Forbidden" }, 403); }
    catch { return json({ error: "Forbidden" }, 403); }
  }
  let body;
  try { body = await request.json(); } catch { return json({ error: "Invalid JSON" }, 400); }
  const orderNumber = String(body.orderNumber || "").trim();
  if (!/^DW-[0-9]{8}$/.test(orderNumber)) return json({ error: "Invalid order number" }, 400);
  const customer = String(body.customerName || "").slice(0, 80);
  const total = String(body.totalText || "").slice(0, 120);

  const task = (async () => {
    try {
      if (env.DB) {
        await ensurePushState(env.DB);
        const marker = await env.DB.prepare("INSERT OR IGNORE INTO push_state(key, last_sent_at, pending) VALUES(?, 0, 0)")
          .bind("order:" + orderNumber).run();
        if (!marker.meta || marker.meta.changes === 0) return;
      }
      await sendAdminPush(env, {
        title: "🛒 طلب جديد من متجر الدولي",
        body: "الطلب " + orderNumber + (customer ? " — " + customer : "") + (total ? " — " + total : ""),
        url: "https://aldawly-website.pages.dev/admin",
        data: { kind: "order", orderNumber }
      });
    } catch (error) {
      console.error("Order push failed:", error && error.message);
    }
  })();
  if (waitUntil) waitUntil(task); else await task;
  return json({ ok: true });
}
