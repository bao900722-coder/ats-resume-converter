"use client";
import { useEffect, useId, useRef, useState, type FormEvent } from "react";
import { useAccount } from "@/components/AccountArea";

// A paid card's one action, picked by /api/pay/status (read once per page and
// shared by every card and the SalesNote):
//   - loading: a disabled placeholder that says so, never a premature
//     "unavailable" and never a missing button;
//   - ready in prod: the ordinary flow untouched — the sign-in link, or the
//     checkout form for a signed-in visitor;
//   - not ready, or the check itself failed: a button that opens a dialog
//     explaining that purchasing is not available yet (or that the check
//     failed), with the free conversion link and a way to dismiss it.

type PayStatus = "loading" | "ready" | "unavailable" | "unknown";
type FreeCta = { label?: string; href?: string };

let probed: Promise<PayStatus> | null = null;

function payStatus(): Promise<PayStatus> {
  if (probed) return probed;
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 10000);
  probed = fetch("/api/pay/status", { cache: "no-store", signal: controller.signal })
    .then((response) => (response.ok ? response.json() : null))
    .then((data): PayStatus => {
      if (!data || typeof data !== "object") return "unknown";
      return data.ready === true && data.mode === "prod" ? "ready" : "unavailable";
    })
    .catch((): PayStatus => "unknown")
    .finally(() => { clearTimeout(timeout); probed = null; });
  return probed;
}

function usePayStatus(): PayStatus {
  const [status, setStatus] = useState<PayStatus>("loading");
  useEffect(() => {
    let active = true;
    payStatus().then((status) => { if (active) setStatus(status); });
    return () => { active = false; };
  }, []);
  return status;
}

function UnavailablePlanAction({ paused, freeCta }: { paused: boolean; freeCta: FreeCta }) {
  const modal = useRef<HTMLDialogElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const titleId = useId();
  const label = freeCta.label?.trim() || "Convert my resume free";
  const href = freeCta.href?.trim() || "/";
  return (
    <>
      <button ref={trigger} type="button" className="ss-primary plan-cta" aria-haspopup="dialog"
        onClick={() => { const dialog = modal.current; if (!dialog) return; dialog.showModal(); }}>
        View purchase options
      </button>
      <dialog ref={modal} aria-labelledby={titleId} tabIndex={-1}
        onClose={() => trigger.current?.focus()}
        style={{ position: "fixed", inset: 0, margin: "auto", zIndex: 1000, width: "min(26rem, 90vw)", padding: "1.4rem", boxSizing: "border-box", border: 0, borderRadius: "var(--radius, 12px)", background: "var(--surface, Canvas)", color: "var(--text, inherit)", boxShadow: "0 8px 48px rgba(0, 0, 0, 0.2)" }}>
        <div style={{ display: "grid", gap: 14 }}>
          <strong id={titleId} style={{ fontSize: "1.05rem" }}>
            {paused ? "Purchasing isn't available yet" : "We can't confirm purchasing right now"}
          </strong>
          <p style={{ margin: 0, color: "var(--muted, inherit)" }}>
            {paused
              ? "We haven't opened sales for the paid plans yet, so there is no checkout to complete. The prices on this page are what we plan to charge when purchasing opens."
              : "The payment status check just failed, so we can't send you to a checkout right now. Please try again in a moment."}{" "}
            Meanwhile, the free conversion needs no account and has no limit.
          </p>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 10 }}>
            <a className="ss-primary" href={href}>{label}</a>
            <button type="button" className="ss-secondary" onClick={() => modal.current?.close()}>Close</button>
          </div>
        </div>
      </dialog>
    </>
  );
}

const signInUrl = "/api/auth/google/start?returnTo=%2Fpricing%2F";

function CheckoutAction({ plan }: { plan: string }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [signInRequired, setSignInRequired] = useState(false);
  const submitting = useRef(false);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting.current) return;
    submitting.current = true;
    setBusy(true);
    setError("");
    setSignInRequired(false);
    try {
      const response = await fetch("/api/pay/checkout", {
        method: "POST", body: new FormData(event.currentTarget),
        credentials: "same-origin", headers: { accept: "application/json" },
        signal: AbortSignal.timeout(60000),
      });
      const body = await response.json().catch(() => null);
      if (!response.ok) {
        if (response.status === 401) {
          setSignInRequired(true);
          setError("Your session has expired. Please sign in again.");
        } else if (body?.error === "active_plan_exists") {
          setError("You already have an active paid plan. Use your account menu to manage it.");
        } else {
          setError("We couldn't open checkout. Please try again in a moment.");
        }
        return;
      }
      const url = new URL(String(body?.checkoutUrl || ""));
      if (url.protocol !== "https:" || !/(^|\.)waffo\.ai$/i.test(url.hostname) || url.username || url.password) throw Error();
      window.location.assign(url.href);
    } catch {
      setError("We couldn't open checkout. Please try again in a moment.");
    } finally {
      submitting.current = false;
      setBusy(false);
    }
  }
  return <form action="/api/pay/checkout" method="post" onSubmit={submit}>
    <input type="hidden" name="plan" value={plan}/>
    <button className="ss-primary plan-cta" type="submit" disabled={busy} aria-busy={busy}>
      {busy ? "Opening checkout…" : "Choose plan"}
    </button>
    {error && <p className="plan-note" role="alert">{error} {signInRequired && <a href={signInUrl}>Sign in again</a>}</p>}
  </form>;
}

export function PaidPlanAction({ plan, freeCta }: { plan: string; freeCta?: FreeCta }) {
  const status = usePayStatus();
  const account = useAccount();
  // A real link remains usable before hydration or while account checks are slow.
  if (status === "loading" || (status === "ready" && account.status !== "signed-in"))
    return <a className="ss-primary plan-cta" href={signInUrl}>Sign in to purchase</a>;
  if (status === "ready") return <CheckoutAction plan={plan}/>;
  return <UnavailablePlanAction paused={status === "unavailable"} freeCta={freeCta ?? {}}/>;
}

export function SalesNote() {
  const status = usePayStatus();
  if (status === "ready" || status === "loading") return null;
  return <p className="plan-note">{status === "unavailable" ? "Paid plans are currently unavailable." : "We couldn't confirm whether paid plans can be purchased right now."}</p>;
}
