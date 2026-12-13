/* Store-admin web push through OneSignal.
   The REST API key lives in the Pages project environment as ONESIGNAL_REST_API_KEY.
   When it is not configured every caller stays a no-op, so the storefront never breaks. */
const ONESIGNAL_APP_ID = "d87b624d-3b5b-46a9-aac0-ff545ae24022";
const ADMIN_TAG = "store_admin";

export function pushConfigured(env) {
  return !!(env && env.ONESIGNAL_REST_API_KEY);
}

export async function sendAdminPush(env, { title, body, url, data }) {
  const apiKey = env && env.ONESIGNAL_REST_API_KEY;
  if (!apiKey) return { sent: false, reason: "push-not-configured" };
  const payload = {
    app_id: ONESIGNAL_APP_ID,
    target_channel: "push",
    filters: [{ field: "tag", key: ADMIN_TAG, relation: "=", value: "true" }],
    headings: { en: title, ar: title },
    contents: { en: body, ar: body },
    url: url || "https://aldawly-website.pages.dev/admin#orders"
  };
  if (data && typeof data === "object") payload.data = data;
  try {
    const response = await fetch("https://api.onesignal.com/notifications", {
      method: "POST",
      headers: { "content-type": "application/json", authorization: "Key " + apiKey },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(10000)
    });
    const result = await response.json().catch(() => ({}));
    if (!response.ok) {
      console.error("OneSignal rejected store push:", response.status, JSON.stringify(result.errors || result).slice(0, 300));
      return { sent: false, reason: "onesignal-" + response.status };
    }
    return { sent: true, id: result.id || null, recipients: result.recipients ?? null };
  } catch (error) {
    console.error("OneSignal store push failed:", error && error.message);
    return { sent: false, reason: "network" };
  }
}

export async function ensurePushState(db) {
  await db.prepare("CREATE TABLE IF NOT EXISTS push_state (key TEXT PRIMARY KEY, last_sent_at INTEGER NOT NULL DEFAULT 0, pending INTEGER NOT NULL DEFAULT 0)").run();
}
