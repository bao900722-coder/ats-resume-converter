import test from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { readFileSync } from "node:fs";
import { handleAccount, hash, sessionUser, sameOrigin } from "../backend/account.mjs";
import { applyEvent, handlePay } from "../backend/pay.mjs";
import { handleRewrite } from "../backend/rewrite.mjs";

function database() {
  const db = new DatabaseSync(":memory:");
  for (const f of ["0001_init.sql","0003_account_billing.sql"]) db.exec(readFileSync(new URL("../migrations/"+f,import.meta.url),"utf8"));
  const prepare = sql => {
    let values = [];
    const obj = {
      bind(...v) { values=v; return obj; },
      async first() { return db.prepare(sql).get(...values) || null; },
      async run() { return db.prepare(sql).run(...values); }
    };
    return obj;
  };
  return {prepare, async batch(stmts) {
    db.exec("BEGIN");
    try { const r=[]; for (const s of stmts) r.push(await s.run()); db.exec("COMMIT"); return r; }
    catch(e) { db.exec("ROLLBACK"); throw e; }
  }, close:()=>db.close()};
}
const origin="https://atsresumeconverter.online";
const request=(path,init)=>new Request(origin+path,init);
test("unconfigured auth and checkout fail closed; cross-origin writes rejected", async()=>{
  const DB=database(), env={DB,NEXT_PUBLIC_SITE_URL:origin};
  assert.equal((await (await handleAccount(request("/api/auth/config"),env)).json()).sign_in_ready,false);
  assert.equal((await handleAccount(request("/api/auth/google/start"),env)).status,503);
  assert.equal((await handlePay(request("/api/pay/checkout",{method:"POST",headers:{origin:"https://evil.example"}}),env)).status,403);
  assert.equal(sameOrigin(request("/api/auth/logout",{method:"POST"}),env),false);
  DB.close();
});
test("OAuth start stores one-time PKCE state and restricts return URL",async()=>{
  const DB=database(), env={DB,NEXT_PUBLIC_SITE_URL:origin,GOOGLE_OAUTH_CLIENT_ID:"test",GOOGLE_OAUTH_CLIENT_SECRET:"test"};
  const r=await handleAccount(request("/api/auth/google/start?returnTo=https://evil.example"),env);
  assert.equal(r.status,302);
  const u=new URL(r.headers.get("location"));
  assert.equal(u.searchParams.get("code_challenge_method"),"S256");
  assert.equal(u.searchParams.get("prompt"),"select_account");
  assert.match(r.headers.get("set-cookie"),/HttpOnly/);
  const row=await DB.prepare("SELECT return_to FROM ats_auth_attempts").first();
  assert.equal(row.return_to,origin+"/");
  assert.equal((await handleAccount(request("/api/auth/google/callback?state=bad&code=bad"),env)).status,400);
  DB.close();
});
test("sessions require a hashed token and expire",async()=>{
  const DB=database(), token="a".repeat(43);
  await DB.prepare("INSERT INTO ats_users VALUES (?,?,?,?,?,?)").bind("u","sub","u@example.com",null,null,1).run();
  await DB.prepare("INSERT INTO ats_sessions VALUES (?,?,?)").bind(await hash(token),"u",Date.now()+10000).run();
  const r=request("/",{headers:{cookie:"__Host-ats_session="+token}});
  assert.equal((await sessionUser(r,{DB})).id,"u");
  await DB.prepare("UPDATE ats_sessions SET expires_at=0").run();
  assert.equal(await sessionUser(r,{DB}),null); DB.close();
});
test("verified events bind the order, deduplicate and preserve refunds",async()=>{
  const DB=database();
  await DB.prepare("INSERT INTO ats_users VALUES (?,?,?,?,?,?)").bind("u","sub","u@example.com",null,null,1).run();
  await DB.prepare("INSERT INTO ats_orders (id,user_id,plan_key,product_id,mode,status,created_at,updated_at) VALUES (?,?,?,?,?,'pending',?,?)")
    .bind("o","u","pass-72h","PROD_abc","test",1,1).run();
  const c={store:"STO_abc",mode:"test",products:{"pass-72h":"PROD_abc"}};
  const e={storeId:c.store,mode:"test",eventType:"order.completed",eventId:"p",timestamp:"2026-12-28T00:00:00Z",
    data:{orderId:"remote",orderMerchantExternalId:"o",merchantProvidedBuyerIdentity:"u",currency:"USD"}};
  assert.equal(await applyEvent(DB,{...e,storeId:"STO_other"},c),"ignored");
  assert.equal(await applyEvent(DB,{...e,data:{...e.data,merchantProvidedBuyerIdentity:"other"}},c),"unmatched");
  assert.equal(await applyEvent(DB,e,c),"applied");
  assert.equal(await applyEvent(DB,e,c),"duplicate");
  let row=await DB.prepare("SELECT * FROM ats_orders WHERE id='o'").first();
  assert.equal(row.access_until,Date.parse(e.timestamp)+72*3600000);
  assert.equal(await applyEvent(DB,{...e,eventType:"refund.succeeded",eventId:"r"},c),"applied");
  await applyEvent(DB,{...e,eventId:"late"},c);
  row=await DB.prepare("SELECT * FROM ats_orders WHERE id='o'").first();
  assert.equal(row.status,"refunded"); assert.equal(row.access_until,null); DB.close();
});

test("Google callback consumes state and creates a session",async()=>{
  const DB=database(), env={DB,NEXT_PUBLIC_SITE_URL:origin,GOOGLE_OAUTH_CLIENT_ID:"test",GOOGLE_OAUTH_CLIENT_SECRET:"test"};
  const start=await handleAccount(request("/api/auth/google/start?returnTo=/pricing/"),env);
  const state=new URL(start.headers.get("location")).searchParams.get("state");
  const original=globalThis.fetch;
  globalThis.fetch=async url=>Response.json(String(url).includes("/token")
    ? {access_token:"test-access"} : {sub:"google-test",email:"test@example.com",email_verified:true,name:"Test"});
  try {
    const req=()=>request("/api/auth/google/callback?state="+state+"&code=sample",{headers:{cookie:"__Host-ats_oauth="+state}});
    const callback=await handleAccount(req(),env);
    assert.equal(callback.status,302);
    assert.equal(callback.headers.get("location"),origin+"/pricing/");
    const session=callback.headers.getSetCookie().find(x=>x.startsWith("__Host-ats_session=")).split(";")[0];
    const me=await handleAccount(request("/api/auth/me",{headers:{cookie:session}}),env);
    assert.equal((await me.json()).user.email,"test@example.com");
    assert.equal((await handleAccount(req(),env)).status,400);
    const logout=await handleAccount(request("/api/auth/logout",{method:"POST",headers:{origin,cookie:session}}),env);
    assert.equal(logout.status,200);
    assert.equal(await sessionUser(request("/",{headers:{cookie:session}}),env),null);
  } finally { globalThis.fetch=original; DB.close(); }
});

test("webhook verifies raw signed payload before granting access",async()=>{
  const {generateKeyPairSync,sign}=await import("node:crypto");
  const {privateKey,publicKey}=generateKeyPairSync("rsa",{modulusLength:2048});
  const DB=database(), env={DB,WAFFO_MODE:"test",WAFFO_STORE_ID:"STO_abc",
    WAFFO_WEBHOOK_PUBLIC_KEY:publicKey.export({type:"spki",format:"pem"}),
    WAFFO_PRODUCT_MAP:JSON.stringify({"pass-72h":"PROD_abc"})};
  await DB.prepare("INSERT INTO ats_users VALUES (?,?,?,?,?,?)").bind("u","sub","u@example.com",null,null,1).run();
  await DB.prepare("INSERT INTO ats_orders (id,user_id,plan_key,product_id,mode,status,created_at,updated_at) VALUES (?,?,?,?,?,'pending',?,?)")
    .bind("o","u","pass-72h","PROD_abc","test",1,1).run();
  const body=JSON.stringify({storeId:"STO_abc",mode:"test",eventType:"order.completed",eventId:"p",
    timestamp:new Date().toISOString(),data:{orderId:"remote",orderMerchantExternalId:"o",merchantProvidedBuyerIdentity:"u",currency:"USD"}});
  const t=String(Date.now()), v1=sign("RSA-SHA256",Buffer.from(t+"."+body),privateKey).toString("base64");
  const req=b=>request("/api/pay/webhook",{method:"POST",body:b,headers:{"x-waffo-signature":"t="+t+",v1="+v1}});
  assert.equal((await handlePay(req(body+" "),env)).status,401);
  assert.equal((await handlePay(req(body),env)).status,200);
  assert.equal((await (await handlePay(req(body),env)).json()).result,"duplicate");
  DB.close();
});


test("production webhook rejects unsigned requests using the SDK platform key", async () => {
  const DB = database();
  try {
    const env = {DB, SHIPSITE_ENVIRONMENT:"production", WAFFO_MODE:"prod", WAFFO_STORE_ID:"STO_abc"};
    const response = await handlePay(request("/api/pay/webhook", {method:"POST", body:"{}"}), env);
    assert.equal(response.status, 401);
  } finally { DB.close(); }
});


test("paid rewrites use the configured DeepSeek model and restore quota on failure", async () => {
  const DB = database(), token = "b".repeat(43), original = globalThis.fetch;
  const env = {DB, NEXT_PUBLIC_SITE_URL:origin, WAFFO_MODE:"prod", DEEPSEEK_API_KEY:"test"};
  try {
    await DB.prepare("INSERT INTO ats_users VALUES (?,?,?,?,?,?)").bind("u","sub","u@example.com",null,null,1).run();
    await DB.prepare("INSERT INTO ats_sessions VALUES (?,?,?)").bind(await hash(token),"u",Date.now()+60000).run();
    await DB.prepare("INSERT INTO ats_orders (id,user_id,plan_key,product_id,mode,status,access_until,created_at,updated_at) VALUES (?,?,?,?,?,'paid',?,?,?)")
      .bind("o","u","pro-monthly","PROD_abc","prod",Date.now()+60000,1,1).run();
    const req = () => request("/api/rewrite", {method:"POST",headers:{origin,cookie:"__Host-ats_session="+token,"Content-Type":"application/json"},body:JSON.stringify({text:"Experience"})});
    let payload;
    globalThis.fetch = async (_url, options) => {
      payload = JSON.parse(options.body);
      return Response.json({choices:[{message:{content:"Rewritten"},finish_reason:"stop"}]});
    };
    assert.equal((await handleRewrite(req(),env)).status,200);
    assert.equal(payload.model,"deepseek-flash");
    assert.equal(payload.thinking.type,"disabled");
    globalThis.fetch = async () => Response.json({choices:[{message:{content:"Partial"},finish_reason:"length"}]});
    assert.equal((await handleRewrite(req(),env)).status,502);
    const usage = await DB.prepare("SELECT ai_rewrites FROM usage_counters").first();
    assert.equal(usage.ai_rewrites,1);
  } finally { globalThis.fetch=original; DB.close(); }
});
