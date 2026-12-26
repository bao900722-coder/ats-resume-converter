// The payment routes (backend-contract.md). This launch is free-first: the
// site sells nothing, so no provider products or webhooks exist yet and no
// page links here. Each route still answers the contract's shape, and a
// browser that opens one gets a page or a redirect, never raw JSON alone.
import { PLANS } from "./plans.mjs";

function json(data, status) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" },
  });
}

function wantsHtml(request) {
  const accept = request.headers.get("Accept") ?? "";
  return accept.includes("text/html") && !accept.includes("application/json");
}

function salesEnabled(env) {
  return String(env.SHIPSITE_SALES_ENABLED ?? "").trim() === "1" && env.PAYMENT_MERCHANT_ID && env.PAYMENT_PRIVATE_KEY;
}

export async function handlePay(request, env, ctx) {
  const url = new URL(request.url);
  const route = url.pathname.replace(/^\/api\/pay/, "") || "/";
  const origin = url.origin;

  if (route === "/plan") {
    return json(
      {
        currency: "USD",
        sales_enabled: salesEnabled(env),
        plans: PLANS,
      },
      200,
    );
  }
  if (route === "/checkout") {
    if (wantsHtml(request)) return Response.redirect(new URL("/pricing/", origin).href, 303);
    return json({ error: "payment_not_connected" }, 503);
  }
  if (route === "/return") {
    return Response.redirect(new URL("/pricing/", origin).href, 303);
  }
  if (route === "/portal") {
    if (wantsHtml(request)) return Response.redirect(new URL("/pricing/", origin).href, 303);
    return json({ error: "payment_not_connected" }, 503);
  }
  if (route === "/webhook") {
    // No provider webhook secret is configured for a paused store, so no
    // delivery can be verified: 400, and nothing is written. This is the
    // contract's bad-signature behavior and it holds for every request now.
    return json({ error: "bad_signature" }, 400);
  }
  if (route === "/status") {
    return json({ ready: salesEnabled(env), mode: "setup", project: env.SHIPSITE_PROJECT_ID ?? null }, 200);
  }
  return json({ error: "not_found" }, 404);
}
