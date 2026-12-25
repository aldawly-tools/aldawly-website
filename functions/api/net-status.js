// Net monitor status: the home MikroTik POSTs one small status object every
// minute with a secret key; only the SHA-256 hash of that key lives here.
// Reading the latest row with GET requires a verified Firebase ID token for
// an admin email, same as /api/net-app-status. POST/DELETE are unchanged.
const KEY_HASH = "354e55b0319bfb8375aabd256ee3654071ab09ea71dd1d125bbd6a208215635c";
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

async function sha256Hex(text) {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

function num(value, min, max) {
  const n = Number(value);
  if (!Number.isFinite(n) || n < min || n > max) return null;
  return n;
}

async function ensureTable(db) {
  await db.prepare(
    "CREATE TABLE IF NOT EXISTS net_status (" +
      "id INTEGER PRIMARY KEY, online INTEGER NOT NULL, down_mbps REAL, up_mbps REAL, " +
      "ping_ms REAL, devices INTEGER, uptime TEXT, cpu_load INTEGER, free_mem_mb REAL, " +
      "test INTEGER NOT NULL DEFAULT 0, updated_at INTEGER NOT NULL)"
  ).run();
}

export async function onRequest(context) {
  const { request, env } = context;
  if (!env.DB) return json({ error: "Net monitor database is unavailable" }, 503);
  try {
    await ensureTable(env.DB);

    if (request.method === "GET") {
      const auth = request.headers.get("authorization") || "";
      const token = auth.startsWith("Bearer ") ? auth.slice(7) : "";
      let user = null;
      try { user = await verifyToken(token); } catch (_) { user = null; }
      if (!user) return json({ error: "Unauthorized" }, 401);
      const row = await env.DB.prepare("SELECT * FROM net_status WHERE id = 1").first();
      if (!row) return json({ waiting: true });
      return json({
        waiting: false,
        online: row.online === 1,
        downMbps: row.down_mbps,
        upMbps: row.up_mbps,
        pingMs: row.ping_ms,
        devices: row.devices,
        uptime: row.uptime,
        cpuLoad: row.cpu_load,
        freeMemMb: row.free_mem_mb,
        test: row.test === 1,
        updatedAt: row.updated_at,
        serverNow: Date.now(),
      });
    }

    if (request.method === "POST" || request.method === "DELETE") {
      let body = {};
      try { body = await request.json(); } catch (_) { /* empty body */ }
      const params = new URL(request.url).searchParams;
      for (const f of ["online","downBps","upBps","pingMs","devices","cpuLoad","freeMemMb","uptime"]) {
        if (body[f] === undefined && params.has(f)) body[f] = params.get(f);
      }
      const key = request.headers.get("x-net-key") || body.key || "";
      if (!key || (await sha256Hex(String(key))) !== KEY_HASH) {
        return json({ error: "Forbidden" }, 403);
      }
      if (request.method === "DELETE") {
        await env.DB.prepare("DELETE FROM net_status WHERE id = 1").run();
        return json({ ok: true, cleared: true });
      }
      const online = body.online === true || body.online === 1 || body.online === "1";
      // The router sends raw bits/second (RouterOS 6 has integer math only);
      // plain Mbps is accepted too for manual tests.
      const downBps = num(body.downBps, 0, 10000000000);
      const upBps = num(body.upBps, 0, 10000000000);
      const down = downBps !== null ? downBps / 1000000 : num(body.downMbps, 0, 10000);
      const up = upBps !== null ? upBps / 1000000 : num(body.upMbps, 0, 10000);
      const ping = body.pingMs === null || body.pingMs === undefined ? null : num(body.pingMs, 0, 10000);
      const devices = body.devices === null || body.devices === undefined ? null : num(body.devices, 0, 10000);
      const cpu = body.cpuLoad === null || body.cpuLoad === undefined ? null : num(body.cpuLoad, 0, 100);
      const mem = body.freeMemMb === null || body.freeMemMb === undefined ? null : num(body.freeMemMb, 0, 100000);
      const uptime = typeof body.uptime === "string" && body.uptime.length <= 40 ? body.uptime : null;
      if (down === null || up === null) return json({ error: "Invalid speeds" }, 400);
      await env.DB.prepare(
        "INSERT INTO net_status (id, online, down_mbps, up_mbps, ping_ms, devices, uptime, cpu_load, free_mem_mb, test, updated_at) " +
          "VALUES (1, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?) " +
          "ON CONFLICT(id) DO UPDATE SET online=excluded.online, down_mbps=excluded.down_mbps, up_mbps=excluded.up_mbps, " +
          "ping_ms=excluded.ping_ms, devices=excluded.devices, uptime=excluded.uptime, cpu_load=excluded.cpu_load, " +
          "free_mem_mb=excluded.free_mem_mb, test=excluded.test, updated_at=excluded.updated_at"
      ).bind(
        online ? 1 : 0, down, up, ping,
        devices === null ? null : Math.round(devices), uptime,
        cpu === null ? null : Math.round(cpu), mem,
        body.test === true ? 1 : 0, Date.now()
      ).run();
      return json({ ok: true });
    }

    return json({ error: "Method not allowed" }, 405);
  } catch (error) {
    console.error("Net status API failed", (error && error.message) || error);
    return json({ error: "Net status unavailable" }, 500);
  }
}
