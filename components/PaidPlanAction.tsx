"use client";
import { useEffect, useState } from "react";
import { useAccount } from "@/components/AccountArea";

export function PaidPlanAction({plan}:{plan:string}) {
  const [ready,setReady] = useState(false);
  const account = useAccount();
  useEffect(()=>{
    const controller = new AbortController();
    fetch("/api/pay/status",{cache:"no-store",signal:controller.signal})
      .then(r=>r.ok?r.json():null).then(d=>setReady(d?.ready === true && d?.mode === "prod")).catch(()=>{});
    return ()=>controller.abort();
  },[]);
  if (!ready || account.status === "loading") return null;
  if (account.status !== "signed-in") return <a className="ss-primary plan-cta" href="/api/auth/google/start?returnTo=%2Fpricing%2F">Sign in to purchase</a>;
  return <form action="/api/pay/checkout" method="post"><input type="hidden" name="plan" value={plan}/><button className="ss-primary plan-cta" type="submit">Choose plan</button></form>;
}

export function SalesNote() {
  const [ready,setReady] = useState(false);
  useEffect(()=>{
    const controller = new AbortController();
    fetch("/api/pay/status",{cache:"no-store",signal:controller.signal})
      .then(r=>r.ok?r.json():null).then(d=>setReady(d?.ready === true && d?.mode === "prod")).catch(()=>{});
    return ()=>controller.abort();
  },[]);
  return ready ? null : <p className="plan-note">Paid plans are currently unavailable.</p>;
}
