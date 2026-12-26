// POST /api/_site/contact — the contact form's store (backend-contract.md):
// writes to shipsite_contact_messages in D1, rate-limited per visitor IP.
async function sha256hex(text) {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

function wantsHtml(request) {
  const accept = request.headers.get("Accept") ?? "";
  return accept.includes("text/html") && !accept.includes("application/json");
}

function json(data, status) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" },
  });
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const RATE_LIMIT_PER_HOUR = 5;

export async function handleContact(request, env, ctx) {
  const url = new URL(request.url);
  if (request.method === "GET") {
    // A visitor who opens the endpoint directly gets the page, not raw JSON.
    if (wantsHtml(request)) return Response.redirect(new URL("/contact/", url.origin).href, 303);
    return json({ error: "method_not_allowed" }, 405);
  }
  if (request.method !== "POST") return json({ error: "method_not_allowed" }, 405);

  const body = await request.json().catch(() => null);
  const message = String(body?.message ?? "").trim();
  const email = String(body?.email ?? "").trim();
  if (!message || message.length > 5000 || !email || email.length > 200 || !EMAIL_RE.test(email)) {
    return json({ ok: false, error: "invalid_fields" }, 400);
  }
  if (!env.DB) return json({ ok: false, error: "storage_unavailable" }, 503);

  const ip = request.headers.get("CF-Connecting-IP") ?? "unknown";
  const subject = "contact:" + (await sha256hex(ip)).slice(0, 16);
  const hour = String(Math.floor(Date.now() / 3600000));
  const used = await env.DB
    .prepare("SELECT converts FROM usage_counters WHERE subject = ?1 AND period = ?2")
    .bind(subject, hour)
    .first()
    .then((row) => row?.converts ?? 0)
    .catch(() => 0);
  if (used >= RATE_LIMIT_PER_HOUR) return json({ ok: false, error: "rate_limited" }, 429);

  // Studio inbox contract (owner-accounts.md): id "msg_" + 16 lowercase hex,
  // the page the form was sent from, the fields as one JSON payload, ISO time.
  const id = "msg_" + [...crypto.getRandomValues(new Uint8Array(8))]
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
  let path = "/contact/";
  const referer = request.headers.get("Referer");
  if (referer) {
    try {
      const from = new URL(referer);
      if (from.origin === url.origin) path = from.pathname;
    } catch { /* keep the fallback */ }
  }
  const payload = { email, message };
  const name = String(body?.name ?? "").trim();
  if (name) payload.name = name;
  const createdAt = new Date().toISOString();
  await env.DB
    .prepare("INSERT INTO shipsite_contact_messages (id, path, payload, created_at) VALUES (?1, ?2, ?3, ?4)")
    .bind(id, path, JSON.stringify(payload), createdAt)
    .run();
  await env.DB
    .prepare(
      "INSERT INTO usage_counters (subject, period, converts) VALUES (?1, ?2, 1) " +
        "ON CONFLICT (subject, period) DO UPDATE SET converts = converts + 1",
    )
    .bind(subject, hour)
    .run();
  return json({ ok: true, id }, 200);
}
