// Standalone net monitor app: read-only status for the signed-in owner.
// The router still POSTs to /api/net-status exactly as before; this endpoint
// only reads the same D1 row, and only after verifying the Firebase ID token
// (signature, audience, issuer, expiry) and the admin email allow-list.
const PROJECT_ID = "wurth-29a1b";
const ADMIN_EMAILS = new Set(["elgoharemahmoud@gmail.com", "ahmedelgohare90@gmail.com"]);
const JWKS_URL = "https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com";
let jwksCache = { keys: null, expiresAt: 0 };

function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" },
  });
}

function b64urlToBytes(text) {
  const b64 = text.replace(/-/g, "+").replace(/_/g, "/").padEnd(Math.ceil(text.length / 4) * 4, "=");
  const bin = atob(b64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return bytes;
}
function b64urlToJson(text) {
  return JSON.parse(new TextDecoder().decode(b64urlToBytes(text)));
}

async function getKeys() {
  if (jwksCache.keys && Date.now() < jwksCache.expiresAt) return jwksCache.keys;
  const res = await fetch(JWKS_URL);
  if (!res.ok) throw new Error("jwks " + res.status);
  const data = await res.json();
  const maxAge = /max-age=(\d+)/.exec(res.headers.get("cache-control") || "");
  jwksCache = { keys: data.keys || [], expiresAt: Date.now() + (maxAge ? Number(maxAge[1]) * 1000 : 3600000) };
  return jwksCache.keys;
}

async function verifyToken(token) {
  const parts = String(token || "").split(".");
  if (parts.length !== 3) return null;
  let header, payload;
  try { header = b64urlToJson(parts[0]); payload = b64urlToJson(parts[1]); } catch (_) { return null; }
  if (header.alg !== "RS256" || !header.kid) return null;
  const now = Math.floor(Date.now() / 1000);
  if (payload.aud !== PROJECT_ID) return null;
  if (payload.iss !== "https://securetoken.google.com/" + PROJECT_ID) return null;
  if (!payload.sub || typeof payload.exp !== "number" || payload.exp <= now) return null;
  if (typeof payload.iat !== "number" || payload.iat > now + 300) return null;
  const email = String(payload.email || "").toLowerCase();
  if (!ADMIN_EMAILS.has(email)) return null;
  const jwk = (await getKeys()).find((k) => k.kid === header.kid);
  if (!jwk) return null;
  const key = await crypto.subtle.importKey(
    "jwk", jwk, { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" }, false, ["verify"]
  );
  const ok = await crypto.subtle.verify(
    "RSASSA-PKCS1-v1_5", key,
    b64urlToBytes(parts[2]),
    new TextEncoder().encode(parts[0] + "." + parts[1])
  );
  return ok ? payload : null;
}

export async function onRequest(context) {
  const { request, env } = context;
  if (request.method !== "GET") return json({ error: "Method not allowed" }, 405);
  const auth = request.headers.get("authorization") || "";
  const token = auth.startsWith("Bearer ") ? auth.slice(7) : "";
  let user = null;
  try { user = await verifyToken(token); } catch (_) { user = null; }
  if (!user) return json({ error: "Unauthorized" }, 401);
  if (!env.DB) return json({ error: "Net monitor database is unavailable" }, 503);
  /* D1 budget: this endpoint used to read 24h + 36h of net_history on every
     1-second poll. The router posts every ~3s, so that was ~72k rows read per
     poll and burned 88% of the 5M daily free rows_read in about a minute of
     the app being open. Now: mode=lite reads the single status row (the 3s
     live poll), mode=devices adds the device list (30s), and the full mode
     (5 min) adds only the last 2 hours of history bucketed per minute, which
     is all the chart draws. Today's peaks/average are maintained on the
     status row by the router POST, so they cost no scan at all. */
  /* No mode = an old cached app polling every second: give it the 1-row lite
     answer so a stale tab cannot burn the quota before it is refreshed. */
  const mode = new URL(request.url).searchParams.get("mode") || "lite";
  try {
    const row = await env.DB.prepare("SELECT * FROM net_status WHERE id = 1").first();
    if (!row) return json({ waiting: true });
    const now = Date.now();
    const dayFmt = new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Cairo", year: "numeric", month: "2-digit", day: "2-digit" });
    const today = dayFmt.format(new Date(now));
    const status = {
      waiting: false,
      online: row.online === 1,
      downMbps: row.down_mbps,
      upMbps: row.up_mbps,
      pingMs: row.ping_ms,
      deviceCount: row.devices,
      uptime: row.uptime,
      cpuLoad: row.cpu_load,
      freeMemMb: row.free_mem_mb,
      test: row.test === 1,
      updatedAt: row.updated_at,
      serverNow: Date.now(),
      stats: row.stats_day === today ? {
        maxDown: row.stats_max_down, maxUp: row.stats_max_up,
        avgPing: row.stats_ping_n ? row.stats_ping_sum / row.stats_ping_n : null,
        samples: row.stats_ping_n || 0,
      } : { maxDown: null, maxUp: null, avgPing: null, samples: 0 },
    };
    if (mode === "lite") return json(status);
    let history = [];
    if (mode === "full") {
      try {
        const res = await env.DB.prepare(
          "SELECT CAST(ts / 60000 AS INTEGER) * 60000 AS ts, AVG(online) AS online, " +
          "AVG(down_mbps) AS down_mbps, AVG(up_mbps) AS up_mbps, AVG(ping_ms) AS ping_ms " +
          "FROM net_history WHERE ts >= ? GROUP BY CAST(ts / 60000 AS INTEGER) ORDER BY ts ASC"
        ).bind(now - 2 * 3600 * 1000).all();
        history = (res.results || []).map((r) => ({
          ts: r.ts, online: r.online >= 0.5, down: r.down_mbps, up: r.up_mbps, ping: r.ping_ms,
        }));
      } catch (_) { history = []; }
    }
    // Keep the last known device list visible: the router sends basic status
    // every few seconds but device details only every ~30 seconds, so a
    // short last_seen window emptied the section between device sends.
    // Show every device seen today (for daily usage) plus anything seen in
    // the last 2 hours; rates go to zero once a device send is stale.
    let devices = [];
    let devicesUpdatedAt = null;
    let todayTotal = { down: 0, up: 0 };
    try {
      /* One range on last_seen (indexed) instead of day = ? OR last_seen >= ?,
         which scanned the whole devices table on every poll. Devices seen
         today have last_seen today, so the range covers the same set. */
      const cairoOffset = (() => {
        const parts = new Intl.DateTimeFormat("en-US", { timeZone: "Africa/Cairo", hour12: false,
          year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit" })
          .formatToParts(new Date(now));
        const get = (t) => Number((parts.find((p) => p.type === t) || {}).value || 0);
        return Date.UTC(get("year"), get("month") - 1, get("day"), get("hour") % 24, get("minute"), get("second")) - now;
      })();
      const cairoMidnight = Math.floor((now + cairoOffset) / 86400000) * 86400000 - cairoOffset;
      const res = await env.DB.prepare(
        "SELECT mac, ip, hostname, day, day_down, day_up, rate_down, rate_up, last_seen FROM net_devices WHERE last_seen >= ?"
      ).bind(Math.min(cairoMidnight, now - 2 * 3600 * 1000)).all();
      devices = (res.results || []).map((r) => ({
        mac: r.mac, ip: r.ip, hostname: r.hostname,
        rateDown: now - r.last_seen <= 120000 ? r.rate_down : 0,
        rateUp: now - r.last_seen <= 120000 ? r.rate_up : 0,
        todayDown: r.day === today ? r.day_down : 0,
        todayUp: r.day === today ? r.day_up : 0,
        lastSeen: r.last_seen,
      })).sort((a, b) => (b.rateDown + b.rateUp) - (a.rateDown + a.rateUp) || (b.todayDown + b.todayUp) - (a.todayDown + a.todayUp));
      if (devices.length) devicesUpdatedAt = Math.max(...devices.map((d) => d.lastSeen || 0));
      todayTotal = {
        down: devices.reduce((a, d) => a + d.todayDown, 0),
        up: devices.reduce((a, d) => a + d.todayUp, 0),
      };
    } catch (_) { devices = []; }
    return json({ ...status, history, devices, devicesUpdatedAt, todayTotal });
  } catch (error) {
    console.error("Net app status failed", (error && error.message) || error);
    return json({ error: "Net status unavailable" }, 500);
  }
}
