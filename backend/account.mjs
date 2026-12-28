const enc = new TextEncoder();
const SESSION = "__Host-ats_session";
const STATE = "__Host-ats_oauth";
const HINT = "shipsite_session_hint";
const TTL = 30 * 86400;

export const json = (body, status = 200, headers = {}) => Response.json(body, {
  status, headers: { "Cache-Control": "private, no-store", ...headers }
});
export const random = () => base64url(crypto.getRandomValues(new Uint8Array(32)));
function base64url(bytes) {
  return btoa(String.fromCharCode(...bytes)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}
export async function hash(value) {
  return [...new Uint8Array(await crypto.subtle.digest("SHA-256", enc.encode(value)))].map(x => x.toString(16).padStart(2,"0")).join("");
}
function cookie(request, name) {
  const entry = (request.headers.get("cookie") || "").split(";").map(x=>x.trim()).find(x=>x.startsWith(name+"="));
  const value = entry?.slice(name.length+1) || "";
  return /^[A-Za-z0-9_-]{43}$/.test(value) ? value : "";
}
function setCookie(headers, name, value, age, httpOnly = true) {
  headers.append("Set-Cookie", name+"="+value+"; Path=/; Secure; SameSite=Lax; Max-Age="+age+(httpOnly?"; HttpOnly":""));
}
export function authReady(env) {
  return Boolean(env.DB && env.GOOGLE_OAUTH_CLIENT_ID && env.GOOGLE_OAUTH_CLIENT_SECRET && /^https:\/\//.test(env.NEXT_PUBLIC_SITE_URL || ""));
}
function originOf(env) {
  try {
    const u = new URL(env.NEXT_PUBLIC_SITE_URL);
    return u.protocol === "https:" && u.pathname === "/" && !u.username && !u.password ? u.origin : null;
  } catch { return null; }
}
export function sameOrigin(request, env) {
  const origin = originOf(env);
  return Boolean(origin && new URL(request.url).origin === origin && request.headers.get("origin") === origin);
}
function destination(raw, origin) {
  if (!raw || raw.length > 2048 || /[\\\x00-\x1f]/.test(raw)) return origin+"/";
  try { const u = new URL(raw, origin); return u.origin === origin && !u.username && !u.password ? u.href : origin+"/"; }
  catch { return origin+"/"; }
}
export async function sessionUser(request, env) {
  const token = cookie(request, SESSION);
  if (!token || !env.DB) return null;
  return env.DB.prepare("SELECT u.id,u.email,u.name,u.picture FROM ats_sessions s JOIN ats_users u ON u.id=s.user_id WHERE s.token_hash=? AND s.expires_at>?")
    .bind(await hash(token), Date.now()).first();
}
export async function handleAccount(request, env) {
  const url = new URL(request.url), path = url.pathname.replace(/\/$/,"");
  const origin = originOf(env);
  if (path === "/api/auth/config" && request.method === "GET") return json({sign_in_ready: authReady(env)});
  if (path === "/api/auth/me" && request.method === "GET") {
    const user = await sessionUser(request, env);
    if (!user) return json({signedIn:false},401);
    const order = await env.DB.prepare("SELECT plan_key FROM ats_orders WHERE user_id=? AND status='paid' AND access_until>? AND mode=? ORDER BY access_until DESC LIMIT 1")
      .bind(user.id, Date.now(), env.WAFFO_MODE || "prod").first();
    return json({signedIn:true,user:{email:user.email,name:user.name,picture:user.picture},plan:order?.plan_key || "free",subscription:Boolean(order && order.plan_key !== "pass-72h")});
  }
  if (path === "/api/auth/logout" && request.method === "POST") {
    if (!sameOrigin(request,env)) return json({error:"origin_invalid"},403);
    const token = cookie(request,SESSION);
    if (token && env.DB) await env.DB.prepare("DELETE FROM ats_sessions WHERE token_hash=?").bind(await hash(token)).run();
    const h = new Headers({"Cache-Control":"no-store","Content-Type":"application/json"});
    setCookie(h,SESSION,"",0); setCookie(h,HINT,"",0,false);
    return new Response(JSON.stringify({ok:true}),{headers:h});
  }
  if (path === "/api/auth/google/start" && request.method === "GET") {
    if (!authReady(env) || url.origin !== origin) return json({error:"google_not_configured"},503);
    const state = random(), verifier = random(), now = Date.now();
    await env.DB.prepare("DELETE FROM ats_auth_attempts WHERE expires_at<?").bind(now).run();
    await env.DB.prepare("INSERT INTO ats_auth_attempts VALUES (?,?,?,?)")
      .bind(await hash(state),verifier,destination(url.searchParams.get("returnTo"),origin),now+600000).run();
    const target = new URL("https://accounts.google.com/o/oauth2/v2/auth");
    target.search = new URLSearchParams({client_id:env.GOOGLE_OAUTH_CLIENT_ID,redirect_uri:origin+"/api/auth/google/callback",
      response_type:"code",scope:"openid email profile",prompt:"select_account",state,code_challenge:base64url(new Uint8Array(await crypto.subtle.digest("SHA-256",enc.encode(verifier)))),code_challenge_method:"S256"}).toString();
    const h = new Headers({Location:target.href,"Cache-Control":"no-store"}); setCookie(h,STATE,state,600);
    return new Response(null,{status:302,headers:h});
  }
  if (path === "/api/auth/google/callback" && request.method === "GET") {
    if (!authReady(env) || url.origin !== origin) return json({error:"google_not_configured"},503);
    const state = url.searchParams.get("state"), code = url.searchParams.get("code");
    if (!state || state !== cookie(request,STATE) || !code) return json({error:"oauth_state_invalid"},400);
    const attempt = await env.DB.prepare("DELETE FROM ats_auth_attempts WHERE state_hash=? AND expires_at>? RETURNING verifier,return_to")
      .bind(await hash(state),Date.now()).first();
    if (!attempt) return json({error:"oauth_state_expired"},400);
    const tokenResponse = await fetch("https://oauth2.googleapis.com/token",{method:"POST",headers:{"Content-Type":"application/x-www-form-urlencoded"},
      body:new URLSearchParams({code,client_id:env.GOOGLE_OAUTH_CLIENT_ID,client_secret:env.GOOGLE_OAUTH_CLIENT_SECRET,
        redirect_uri:origin+"/api/auth/google/callback",grant_type:"authorization_code",code_verifier:attempt.verifier}),signal:AbortSignal.timeout(15000)});
    const tokens = tokenResponse.ok ? await tokenResponse.json() : null;
    if (!tokens?.access_token) return json({error:"oauth_exchange_failed"},502);
    const profileResponse = await fetch("https://openidconnect.googleapis.com/v1/userinfo",{headers:{Authorization:"Bearer "+tokens.access_token},signal:AbortSignal.timeout(15000)});
    const profile = profileResponse.ok ? await profileResponse.json() : null;
    if (!profile?.sub || typeof profile.sub !== "string" || !profile.email_verified || typeof profile.email !== "string")
      return json({error:"google_identity_invalid"},400);
    const user = await env.DB.prepare(`INSERT INTO ats_users (id,google_sub,email,name,picture,created_at) VALUES (?,?,?,?,?,?)
      ON CONFLICT(google_sub) DO UPDATE SET email=excluded.email,name=excluded.name,picture=excluded.picture RETURNING id`)
      .bind(crypto.randomUUID(),profile.sub,profile.email.slice(0,320),String(profile.name || "").slice(0,200),
        typeof profile.picture === "string" && profile.picture.startsWith("https://") ? profile.picture.slice(0,1024) : null,Date.now()).first();
    const token = random();
    await env.DB.prepare("INSERT INTO ats_sessions VALUES (?,?,?)").bind(await hash(token),user.id,Date.now()+TTL*1000).run();
    const h = new Headers({Location:destination(attempt.return_to,origin),"Cache-Control":"no-store"});
    setCookie(h,STATE,"",0); setCookie(h,SESSION,token,TTL); setCookie(h,HINT,"1",TTL,false);
    return new Response(null,{status:302,headers:h});
  }
  return json({error:"not_found"},404);
}
