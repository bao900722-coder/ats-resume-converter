// POST /api/_site/events — the measurement kit's aggregate event store.
// Accepts the kit's single-event body {name, path, props, sid}; sid may be
// empty in aggregate mode. Nothing here is required for the site to work:
// a failed insert never blocks the response.
export async function handleEvents(request, env, ctx) {
  if (request.method !== "POST") return new Response(null, { status: 405 });
  const body = await request.json().catch(() => null);
  const name = String(body?.name ?? "");
  if (!/^[a-z][a-z0-9_]{1,39}$/.test(name) || name === "trial_task") return new Response(null, { status: 400 });
  const path = String(body?.path ?? "/").slice(0, 200);
  let props = "{}";
  if (body?.props && typeof body.props === "object") {
    try {
      props = JSON.stringify(body.props).slice(0, 2000);
    } catch {
      props = "{}";
    }
  }
  const sid = body?.sid ? String(body.sid).slice(0, 64) : null;
  const id = crypto.randomUUID();
  const occurredAt = new Date().toISOString();
  if (env.DB) {
    try {
      const promise = env.DB
        .prepare("INSERT INTO shipsite_events (id, name, path, props, occurred_at, sid) VALUES (?1, ?2, ?3, ?4, ?5, ?6)")
        .bind(id, name, path, props, occurredAt, sid)
        .run();
      if (ctx?.waitUntil) ctx.waitUntil(promise);
      else await promise;
    } catch {
      // The event store is best-effort; the page keeps working.
    }
  }
  return new Response(null, { status: 204 });
}
