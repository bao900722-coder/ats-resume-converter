import { sessionUser, sameOrigin, json } from "./account.mjs";
import { planByKey } from "./plans.mjs";

const SYSTEM = "You are an expert resume writer. Rewrite the supplied resume concisely and in ATS-friendly single-column format. Keep all facts true. Never invent employers, dates, numbers or skills. Use ALL-CAPS section headings and bullet lines starting with •. Return only the rewritten text.";

export async function handleRewrite(request, env) {
  if (request.method !== "POST") return json({error:"method_not_allowed"},405);
  if (!sameOrigin(request,env)) return json({error:"origin_invalid"},403);
  const user = await sessionUser(request,env);
  if (!user) return json({error:"sign_in_required"},401);
  const body = await request.json().catch(()=>null);
  const text = typeof body?.text === "string" ? body.text.trim() : "";
  if (!text || text.length > 20000) return json({error:"invalid_text"},400);
  if (!env.DEEPSEEK_API_KEY) return json({error:"rewrite_not_connected"},503);
  const order = await env.DB.prepare("SELECT id,plan_key,created_at FROM ats_orders WHERE user_id=? AND status='paid' AND access_until>? AND mode=? ORDER BY access_until DESC LIMIT 1")
    .bind(user.id,Date.now(),env.WAFFO_MODE || "prod").first();
  const plan = order && planByKey(order.plan_key);
  if (!plan || !plan.ai_rewrites) return json({error:"no_plan"},403);
  const subject = order.plan_key === "pass-72h" ? "pass:"+order.id : "monthly:"+user.id;
  const period = order.plan_key === "pass-72h" ? "lifetime" : new Date().toISOString().slice(0,7);
  const reserved = await env.DB.prepare(`INSERT INTO usage_counters(subject,period,converts,ai_rewrites) VALUES (?,?,0,1)
    ON CONFLICT(subject,period) DO UPDATE SET ai_rewrites=ai_rewrites+1 WHERE ai_rewrites<? RETURNING ai_rewrites`)
    .bind(subject,period,plan.ai_rewrites).first();
  if (!reserved) return json({error:"quota_exhausted",limit:plan.ai_rewrites},429);
  let success = false;
  try {
    const response = await fetch("https://api.deepseek.com/chat/completions",{method:"POST",
      headers:{"Content-Type":"application/json",Authorization:"Bearer "+env.DEEPSEEK_API_KEY},
      body:JSON.stringify({model:"deepseek-flash",thinking:{type:"disabled"},max_tokens:8192,messages:[{role:"system",content:SYSTEM},{role:"user",content:text}],temperature:0.4}),
      signal:AbortSignal.timeout(60000)});
    const data = response.ok ? await response.json() : null;
    const output = data?.choices?.[0]?.message?.content;
    if (data?.choices?.[0]?.finish_reason === "length" || typeof output !== "string" || !output.trim()) return json({error:"rewrite_upstream_failed"},502);
    success = true;
    return json({text:output.trim()});
  } catch { return json({error:"rewrite_upstream_failed"},502); }
  finally {
    if (!success) await env.DB.prepare("UPDATE usage_counters SET ai_rewrites=MAX(0,ai_rewrites-1) WHERE subject=? AND period=?")
      .bind(subject,period).run().catch(()=>{});
  }
}
