const ALLOWED_ORIGINS = new Set([
  "https://aldawly-tools.github.io",
  "https://aldawly-website.pages.dev"
]);

function corsHeaders(request) {
  const origin = request.headers.get("Origin") || "";
  const headers = {
    "content-type": "application/json; charset=utf-8",
    "cache-control": "no-store",
    "vary": "Origin",
    "access-control-allow-methods": "GET, POST, OPTIONS",
    "access-control-allow-headers": "content-type, accept"
  };
  if (ALLOWED_ORIGINS.has(origin)) headers["access-control-allow-origin"] = origin;
  return headers;
}

function json(data, status = 200, request) {
  return new Response(JSON.stringify(data), {
    status,
    headers: corsHeaders(request)
  });
}

function validDay(day) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) return false;
  const date = new Date(day + "T00:00:00Z");
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === day;
}

export async function onRequest({ request, env }) {
  if (request.method === "OPTIONS") {
    return new Response(null, { status: 204, headers: corsHeaders(request) });
  }
  if (!env.VISITS_DB) return json({ error: "Visit counter database is not configured." }, 503, request);

  if (request.method === "POST") {
    let body;
    try { body = await request.json(); } catch { return json({ error: "Invalid JSON." }, 400, request); }
    const visitorId = String(body.visitorId || "");
    const day = String(body.day || "");
    if (!/^[A-Za-z0-9-]{16,80}$/.test(visitorId) || !validDay(day)) {
      return json({ error: "Invalid visit data." }, 400, request);
    }
    try {
      await env.VISITS_DB.prepare(
        "INSERT OR IGNORE INTO site_visits (visitor_id, visit_day, created_at) VALUES (?, ?, ?)"
      ).bind(visitorId, day, new Date().toISOString()).run();
      return json({ ok: true }, 201, request);
    } catch (error) {
      console.error("Could not record visit:", error);
      return json({ error: "Could not record visit." }, 503, request);
    }
  }

  if (request.method !== "GET") {
    return new Response(JSON.stringify({ error: "Method not allowed." }), {
      status: 405, headers: { ...corsHeaders(request), allow: "GET, POST, OPTIONS" }
    });
  }

  const url = new URL(request.url);
  const from = url.searchParams.get("from") || "";
  const to = url.searchParams.get("to") || "";
  if (from || to) {
    if (!validDay(from) || !validDay(to) || from > to) return json({ error: "Invalid date range." }, 400, request);
    try {
      const [daily, unique] = await Promise.all([
        env.VISITS_DB.prepare("SELECT visit_day AS day, COUNT(*) AS count FROM site_visits WHERE visit_day >= ? AND visit_day <= ? GROUP BY visit_day ORDER BY visit_day").bind(from, to).all(),
        env.VISITS_DB.prepare("SELECT COUNT(DISTINCT visitor_id) AS count FROM site_visits WHERE visit_day >= ? AND visit_day <= ?").bind(from, to).first()
      ]);
      return json({ daily: (daily.results || []).map(row => ({day: row.day, count: Number(row.count) || 0})), uniqueVisitors: Number(unique?.count) || 0 }, 200, request);
    } catch (error) {
      console.error("Could not read visit range:", error);
      return json({ error: "تعذر تحميل إحصائيات الزيارات." }, 503, request);
    }
  }
  const day = url.searchParams.get("day") || "";
  if (!validDay(day)) return json({ error: "Invalid date." }, 400, request);
  try {
    const [total, today] = await Promise.all([
      env.VISITS_DB.prepare("SELECT COUNT(*) AS count FROM site_visits").first(),
      env.VISITS_DB.prepare("SELECT COUNT(*) AS count FROM site_visits WHERE visit_day = ?").bind(day).first()
    ]);
    return json({ total: Number(total?.count) || 0, today: Number(today?.count) || 0 }, 200, request);
  } catch (error) {
    console.error("Could not read visit totals:", error);
    return json({ error: "تعذر تحميل أرقام الزيارات حاليًا." }, 503, request);
  }
}
