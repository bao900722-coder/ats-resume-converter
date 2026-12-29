import { WaffoPancake, verifyWebhook } from "@waffo/pancake-ts";
import { PLANS, planByKey } from "./plans.mjs";
import { authReady, sessionUser, sameOrigin, json } from "./account.mjs";

const keys = ["pro-monthly","pro-yearly","pass-72h"];
function config(env) {
  let products;
  try { products = JSON.parse(env.WAFFO_PRODUCT_MAP || "{}"); } catch { return null; }
  const preview = env.SHIPSITE_ENVIRONMENT === "preview" && env.WAFFO_MODE === "test";
  const merchantId = preview ? env.PAYMENT_TEST_MERCHANT_ID : env.WAFFO_MERCHANT_ID;
  const privateKey = preview ? env.PAYMENT_TEST_PRIVATE_KEY : env.WAFFO_PRIVATE_KEY;
  if (String(env.SHIPSITE_SALES_ENABLED) !== "1" || (!preview && (!authReady(env) || !env.DEEPSEEK_API_KEY)) ||
      !merchantId || !privateKey || !/^STO_[A-Za-z0-9]+$/.test(env.WAFFO_STORE_ID || "") ||
      !["test","prod"].includes(env.WAFFO_MODE) || (env.SHIPSITE_ENVIRONMENT === "production" ? env.WAFFO_MODE !== "prod" : env.WAFFO_MODE !== "test") || !/^CPN_[A-Za-z0-9]+$/.test(env.WAFFO_INTRO_COUPON_ID || "") ||
      keys.some(k=>typeof products[k] !== "string" || !/^PROD_[A-Za-z0-9]+$/.test(products[k])) ||
      new Set(keys.map(k=>products[k])).size !== keys.length) return null;
  return {products,mode:env.WAFFO_MODE,store:env.WAFFO_STORE_ID,merchantId,privateKey};
}
function client(env,c) {
  return new WaffoPancake({merchantId:c.merchantId,privateKey:c.privateKey,environment:c.mode});
}
function safeCheckoutUrl(raw) {
  const u = new URL(raw);
  if (u.protocol !== "https:" || !/(^|\.)waffo\.ai$/i.test(u.hostname) || u.username || u.password) throw Error("invalid_redirect");
  return u.href;
}
function redirect(raw) {
  return new Response(null,{status:303,headers:{Location:safeCheckoutUrl(raw),"Cache-Control":"private, no-store","Referrer-Policy":"no-referrer"}});
}
export async function applyEvent(db,event,c) {
  if (event.storeId !== c.store || event.mode !== c.mode || !event.eventId || !event.eventType) return "ignored";
  const type = event.eventType, d = event.data || {};
  const relevant = ["order.completed","subscription.activated","subscription.renewed","subscription.payment_succeeded","subscription.recovered","subscription.canceled","refund.succeeded"];
  if (!relevant.includes(type)) return "ignored";
  if (typeof d.orderId !== "string" || !d.orderId) return "unmatched";
  const row = typeof d.orderMerchantExternalId === "string"
    ? await db.prepare("SELECT * FROM ats_orders WHERE id=?").bind(d.orderMerchantExternalId).first()
    : await db.prepare("SELECT * FROM ats_orders WHERE provider_order_id=? AND mode=?").bind(d.orderId,c.mode).first();
  if (!row || row.mode !== c.mode || c.products[row.plan_key] !== row.product_id ||
      (d.merchantProvidedBuyerIdentity && d.merchantProvidedBuyerIdentity !== row.user_id) ||
      (!row.provider_order_id && d.merchantProvidedBuyerIdentity !== row.user_id) || d.currency !== "USD" ||
      (row.provider_order_id && row.provider_order_id !== d.orderId)) return "unmatched";
  if (await db.prepare("SELECT 1 FROM ats_payment_events WHERE event_type=? AND event_id=?").bind(type,event.eventId).first()) return "duplicate";
  const now = Date.now();
  let until = null, status = row.status;
  if (type === "refund.succeeded") {
    // Any refund suspends access pending reconciliation, including partial refunds.
    status = "refunded";
  } else if (type === "subscription.canceled") {
    // Cancellation stops renewal. The already paid period remains valid.
  } else if (row.status !== "refunded") {
    if (row.plan_key === "pass-72h" && type === "order.completed") {
      const paidAt = Date.parse(d.paymentTimestamp || event.timestamp);
      if (!Number.isFinite(paidAt)) return "unmatched";
      until = paidAt + 72*3600000; status = "paid";
    } else if (row.plan_key !== "pass-72h" && ["subscription.activated","subscription.renewed","subscription.recovered"].includes(type)) {
      until = Date.parse(d.currentPeriodEnd || "");
      if (!Number.isFinite(until)) return "unmatched";
      status = "paid";
    }
  }
  // D1 batch is transactional. Updates are idempotent and cannot revive refunded orders.
  const statements = [
    db.prepare("INSERT OR IGNORE INTO ats_payment_events VALUES (?,?,?,?)").bind(type,event.eventId,row.id,now),
    db.prepare(`UPDATE ats_orders SET
      status=CASE WHEN status='refunded' THEN status WHEN ?='refunded' THEN 'refunded' WHEN ?='paid' THEN 'paid' ELSE status END,
      access_until=CASE WHEN status='refunded' OR ?='refunded' THEN NULL WHEN ? IS NULL THEN access_until ELSE MAX(COALESCE(access_until,0),?) END,
      provider_order_id=COALESCE(provider_order_id,?),updated_at=? WHERE id=?`)
      .bind(status,status,status,until,until,d.orderId,now,row.id)
  ];
  await db.batch(statements);
  return "applied";
}
export async function handlePay(request,env) {
  const url = new URL(request.url), path = url.pathname.replace(/\/$/,""), c = config(env);
  if (path === "/api/pay/status" && request.method === "GET") return json({ready:!!c,mode:c?.mode || "setup"});
  if (path === "/api/pay/plan" && request.method === "GET") return json({currency:"USD",sales_enabled:!!c,plans:PLANS});
  if (path === "/api/pay/webhook" && request.method === "POST") {
    const testPreview = env.SHIPSITE_ENVIRONMENT === "preview" && env.WAFFO_MODE === "test";
    if (!["test","prod"].includes(env.WAFFO_MODE) || (env.SHIPSITE_ENVIRONMENT === "production" ? env.WAFFO_MODE !== "prod" : env.WAFFO_MODE !== "test") || !env.WAFFO_STORE_ID || !env.DB)
      return json({error:"webhook_not_configured"},503);
    const raw = await request.text();
    if (raw.length > 1000000) return json({error:"too_large"},413);
    let event;
    try { event = verifyWebhook(raw,request.headers.get("x-waffo-signature"),testPreview ? {environment:"test"} : env.WAFFO_WEBHOOK_PUBLIC_KEY ? {publicKey:env.WAFFO_WEBHOOK_PUBLIC_KEY} : {environment:env.WAFFO_MODE}); }
    catch { return json({error:"bad_signature"},401); }
    // Never apply events without a configured, unambiguous product mapping.
    let products;
    try { products = JSON.parse(env.WAFFO_PRODUCT_MAP || "{}"); } catch { return json({error:"configuration_invalid"},503); }
    const result = await applyEvent(env.DB,event,{products,mode:env.WAFFO_MODE,store:env.WAFFO_STORE_ID});
    return json({result},result === "unmatched" ? 409 : 200);
  }
  if (path === "/api/pay/checkout" && request.method === "POST") {
    if (!sameOrigin(request,env)) return json({error:"origin_invalid"},403);
    if (!c) return json({error:"payment_not_connected"},503);
    const user = await sessionUser(request,env);
    if (!user) return json({error:"sign_in_required"},401);
    const form = await request.formData().catch(()=>null);
    const key = String(form?.get("plan") || "");
    if (!keys.includes(key) || !planByKey(key)) return json({error:"invalid_plan"},400);
    const now = Date.now();
    const active = await env.DB.prepare("SELECT id FROM ats_orders WHERE user_id=? AND mode=? AND status='paid' AND access_until>? LIMIT 1")
      .bind(user.id,c.mode,now).first();
    if (active) return json({error:"active_plan_exists"},409);
    await env.DB.prepare("UPDATE ats_orders SET status='expired',updated_at=? WHERE user_id=? AND mode=? AND status='pending' AND created_at<?")
      .bind(now,user.id,c.mode,now-86400000).run();
    const prior = await env.DB.prepare("SELECT 1 FROM ats_orders WHERE user_id=? AND mode=? AND status IN ('paid','refunded') LIMIT 1")
      .bind(user.id,c.mode).first();
    const coupon = key === "pro-monthly" && !prior ? env.WAFFO_INTRO_COUPON_ID : null;
    await env.DB.prepare("INSERT OR IGNORE INTO ats_orders (id,user_id,plan_key,product_id,mode,status,intro_coupon,created_at,updated_at) VALUES (?,?,?,?,?,'pending',?,?,?)")
      .bind(crypto.randomUUID(),user.id,key,c.products[key],c.mode,coupon,now,now).run();
    const pending = await env.DB.prepare("SELECT id,intro_coupon,product_id FROM ats_orders WHERE user_id=? AND plan_key=? AND mode=? AND status='pending'")
      .bind(user.id,key,c.mode).first();
    if (!pending || pending.product_id !== c.products[key]) return json({error:"order_configuration_changed"},409);
    const id = pending.id, couponId = pending.intro_coupon;
    try {
      const result = await client(env,c).checkout.authenticated.create({
        productId:c.products[key],currency:"USD",buyerIdentity:user.id,buyerEmail:user.email,
        orderMerchantExternalId:id,...(couponId ? {couponId} : {}),successUrl:new URL("/pricing/?checkout=return",url.origin).href
      },{idempotencyKey:id});
      const checkoutUrl = safeCheckoutUrl(result.checkoutUrl);
      if (request.headers.get("accept")?.includes("application/json")) return json({checkoutUrl});
      return redirect(checkoutUrl);
    } catch {
      // Preserve pending orders for reconciliation if the provider request timed out.
      return json({error:"checkout_unavailable"},502);
    }
  }
  if (path === "/api/pay/portal" && request.method === "POST") {
    if (!sameOrigin(request,env)) return json({error:"origin_invalid"},403);
    if (!c) return json({error:"payment_not_connected"},503);
    const user = await sessionUser(request,env);
    if (!user) return json({error:"sign_in_required"},401);
    try { return redirect((await client(env,c).auth.createCustomerPortalLink({storeId:c.store,buyerIdentity:user.id})).portalUrl); }
    catch { return json({error:"portal_unavailable"},502); }
  }
  return json({error:"not_found"},404);
}
