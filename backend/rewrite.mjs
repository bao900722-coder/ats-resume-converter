// POST /api/rewrite — the paid cloud rewrite (backend-contract.md). The free
// conversion never calls this route. Order of checks is the contract's:
// session, then plan, then key, then quota.
function json(data, status) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" },
  });
}

function sessionToken(request) {
  const cookie = request.headers.get("Cookie") ?? "";
  const match = cookie.match(/(?:^|;\s*)shipsite_session=([A-Za-z0-9_-]{8,128})/);
  return match ? match[1] : null;
}

async function sessionUser(request, env) {
  const token = sessionToken(request);
  if (!token || !env.DB) return null;
  try {
    return await env.DB
      .prepare(
        "SELECT u.id, u.email FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.id = ?1 AND s.expires_at > ?2",
      )
      .bind(token, Date.now())
      .first();
  } catch {
    return null;
  }
}

async function planForUser(env, userId) {
  // A purchased order grants its tier until its period ends. One-time passes
  // carry their window in orders.created_at + window hours.
  try {
    return await env.DB
      .prepare(
        "SELECT plan_key FROM orders WHERE user_id = ?1 AND status = 'purchased' AND webhook_verified = 1 " +
          "ORDER BY created_at DESC LIMIT 1",
      )
      .bind(userId)
      .first();
  } catch {
    return null;
  }
}

const REWRITE_SYSTEM =
  "You are an expert resume writer. Rewrite the resume text you are given so it is concise, " +
  "achievement-focused and ATS-friendly. Keep every fact true to the original: never invent " +
  "employers, dates, numbers or skills. Keep a single-column structure with clear ALL-CAPS " +
  "section headings and bullet lines that start with '• '. Return only the rewritten resume text.";

export async function handleRewrite(request, env, ctx) {
  if (request.method !== "POST") return json({ error: "method_not_allowed" }, 405);
  const user = await sessionUser(request, env);
  if (!user) return json({ error: "sign_in_required" }, 401);

  const body = await request.json().catch(() => null);
  const text = String(body?.text ?? "").trim();
  if (!text || text.length > 20000) return json({ error: "invalid_text" }, 400);

  const key = env.DEEPSEEK_API_KEY;
  if (!key) return json({ error: "deepseek_not_connected" }, 503);

  const order = await planForUser(env, user.id);
  const plan = order ? planByKeySafe(order.plan_key) : null;
  const limit = plan?.ai_rewrites ?? 0;
  if (!limit) return json({ error: "no_plan" }, 403);

  const period = new Date().toISOString().slice(0, 7);
  const subject = "rewrite:" + user.id;
  let used = 0;
  try {
    const row = await env.DB
      .prepare("SELECT ai_rewrites FROM usage_counters WHERE subject = ?1 AND period = ?2")
      .bind(subject, period)
      .first();
    used = row?.ai_rewrites ?? 0;
  } catch {
    used = 0;
  }
  if (used >= limit) return json({ error: "quota_exhausted", limit, used }, 429);

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 60000);
  let upstream;
  try {
    upstream = await fetch("https://api.deepseek.com/chat/completions", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${key}` },
      body: JSON.stringify({
        model: "deepseek-chat",
        messages: [
          { role: "system", content: REWRITE_SYSTEM },
          { role: "user", content: text },
        ],
        temperature: 0.4,
      }),
      signal: controller.signal,
    });
  } catch {
    return json({ error: "rewrite_upstream_failed" }, 504);
  } finally {
    clearTimeout(timer);
  }
  if (!upstream.ok) return json({ error: "rewrite_upstream_failed", status: upstream.status }, 502);
  const data = await upstream.json().catch(() => null);
  const output = data?.choices?.[0]?.message?.content;
  if (typeof output !== "string" || !output.trim()) return json({ error: "rewrite_empty" }, 502);

  try {
    await env.DB
      .prepare(
        "INSERT INTO usage_counters (subject, period, converts, ai_rewrites) VALUES (?1, ?2, 0, 1) " +
          "ON CONFLICT (subject, period) DO UPDATE SET ai_rewrites = ai_rewrites + 1",
      )
      .bind(subject, period)
      .run();
  } catch {
    // A lost counter write must not lose the visitor's result.
  }
  return json({ text: output.trim() });
}

import { planByKey } from "./plans.mjs";
function planByKeySafe(key) {
  return planByKey(key);
}
