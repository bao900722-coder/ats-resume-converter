"use client";
import { useEffect, useState } from "react";
import { useAccount } from "@/components/AccountArea";

export function CloudRewrite() {
  const account = useAccount();
  const [ready,setReady] = useState(false);
  const [text,setText] = useState("");
  const [result,setResult] = useState("");
  const [message,setMessage] = useState("");
  const [consent,setConsent] = useState(false);
  const [busy,setBusy] = useState(false);
  useEffect(()=>{
    const c = new AbortController();
    fetch("/api/pay/status",{cache:"no-store",signal:c.signal}).then(r=>r.ok?r.json():null)
      .then(d=>setReady(d?.ready === true && d?.mode === "prod")).catch(()=>{});
    return ()=>c.abort();
  },[]);
  if (!ready) return null;
  const paid = account.status === "signed-in" && account.plan !== "free";
  return <section className="ss-section" data-clarity-mask="true"><div className="wrap">
    <h2>AI resume rewrite</h2>
    {!paid ? <p><a href="/pricing/">View paid plans</a></p> :
      <form onSubmit={async e=>{
        e.preventDefault(); if (!consent || !text.trim() || busy) return;
        setBusy(true); setMessage(""); setResult("");
        try {
          const r=await fetch("/api/rewrite",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({text})});
          const d=await r.json();
          if (!r.ok || typeof d.text !== "string") {
            setMessage(d.error === "quota_exhausted" ? "Your rewrite allowance is exhausted." : "Rewrite unavailable. Please check your plan and try again.");
          } else setResult(d.text);
        } catch { setMessage("Rewrite unavailable. Please try again."); }
        finally { setBusy(false); }
      }}>
        <p>Text submitted here is sent to DeepSeek for processing.</p>
        <label>Resume text<textarea value={text} onChange={e=>setText(e.target.value)} maxLength={20000} required rows={8}/></label>
        <label><input type="checkbox" checked={consent} onChange={e=>setConsent(e.target.checked)} required/> I agree to send this text for cloud processing.</label>
        <button type="submit" className="ss-primary" disabled={busy || !consent || !text.trim()}>{busy?"Rewriting…":"Rewrite"}</button>
        {message && <p role="alert">{message}</p>}
        {result && <label>Rewritten resume<textarea readOnly value={result} rows={10}/></label>}
      </form>}
  </div></section>;
}
