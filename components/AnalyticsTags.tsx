"use client";

// The site's own analytics loader (owner-accounts.md): the owner's tags live in
// lib/site-config.json under analyticsTags (Shipsite keeps them current), and
// this component is the only thing that turns them into scripts. It renders
// nothing — every tag is appended to document.head from a single effect, on a
// production build only (NEXT_PUBLIC_BUILD_ENV=production, the same switch
// isPreviewDeployment() reads), so previews and dev builds carry no beacon.
// Each vendor's bootstrap is written as ordinary code, never script text:
//   GA4       — dataLayer/gtag, then gtag/js?id=<ga4>
//   GTM       — dataLayer gtm.start, then gtm.js?id=<gtm>
//   Clarity   — the clarity stub, then clarity.ms/tag/<id>
//   Cloudflare — static.cloudflareinsights.com/beacon.min.js with data-cf-beacon
//   Plausible — analyticsTags.plausible.src (read from the config, never
//               written) with data-domain, https: URLs only
// Scripts already in the head (a duplicate mount, React Strict Mode) are not
// appended twice, and a tag another loader put there is left alone.
// Analytics ids (G-RXBRBBG0YF) are public identifiers, not secrets: they ride
// in lib/site-config.json and in the page's script URLs as a matter of course.
import { useEffect, useState } from "react";
import { siteConfig } from "@/lib/site-config";

type AnalyticsTags = {
  ga4?: string;
  gtm?: string;
  clarity?: string;
  cloudflare?: string;
  plausible?: { src?: string; domain?: string };
};

type GtagWindow = Window & { dataLayer?: unknown[]; gtag?: (...args: unknown[]) => void };
type ClarityWindow = Window & { clarity?: ((...args: unknown[]) => void) & { q?: unknown[] } };

const consentKey = "ats-analytics-consent";
const settingsEvent = "ats:analytics-settings";

function privacySignal(): boolean {
  return navigator.doNotTrack === "1" || (navigator as Navigator & { globalPrivacyControl?: boolean }).globalPrivacyControl === true;
}
function savedConsent(): "granted" | "denied" | null {
  try {
    const value = localStorage.getItem(consentKey);
    return value === "granted" || value === "denied" ? value : null;
  } catch { return null; }
}

export function AnalyticsSettingsButton() {
  if (process.env.NEXT_PUBLIC_BUILD_ENV !== "production") return null;
  return <button type="button" className="quiet-action" onClick={() => window.dispatchEvent(new Event(settingsEvent))}>Analytics settings</button>;
}

export default function AnalyticsTags() {
  const [consent, setConsent] = useState<"granted" | "denied" | null>(null);
  const [ready, setReady] = useState(false);
  const [settings, setSettings] = useState(false);
  useEffect(() => {
    if (process.env.NEXT_PUBLIC_BUILD_ENV !== "production") return;
    setConsent(privacySignal() ? "denied" : savedConsent());
    setReady(true);
    const open = () => setSettings(true);
    const changed = (event: StorageEvent) => {
      if (event.key !== consentKey && event.key !== null) return;
      const next = privacySignal() ? "denied" : savedConsent();
      if (next !== "granted" && document.querySelector("script[data-shipsite-analytics]")) {
        window.location.reload();
        return;
      }
      setConsent(next);
    };
    window.addEventListener(settingsEvent, open);
    window.addEventListener("storage", changed);
    return () => {
      window.removeEventListener(settingsEvent, open);
      window.removeEventListener("storage", changed);
    };
  }, []);
  function choose(value: "granted" | "denied") {
    if (value === "granted" && privacySignal()) return;
    try { localStorage.setItem(consentKey, value); } catch { /* Choice applies to this page. */ }
    setSettings(false);
    if (consent === "granted" && value === "denied") {
      // Loaded third-party scripts cannot be reliably stopped in place.
      window.location.reload();
      return;
    }
    setConsent(value);
  }
  useEffect(() => {
    if (consent !== "granted" || privacySignal()) return;
    if (process.env.NEXT_PUBLIC_BUILD_ENV !== "production") return;
    const tags = (siteConfig as { analyticsTags?: AnalyticsTags }).analyticsTags;
    if (!tags) return;

    const head = document.head;
    const appended = (key: string) =>
      head.querySelector<HTMLScriptElement>(`script[data-shipsite-analytics="${key}"]`) !== null;
    const addScript = (key: string, attrs: Record<string, string>) => {
      // A tag already in the head — this loader's own (a second mount) or one
      // another loader placed there — is never appended twice.
      if (appended(key)) return;
      const src = attrs.src;
      if (src && head.querySelector<HTMLScriptElement>(`script[src="${src}"]`)) return;
      const script = document.createElement("script");
      script.setAttribute("data-shipsite-analytics", key);
      script.async = true;
      for (const [name, value] of Object.entries(attrs)) script.setAttribute(name, value);
      head.appendChild(script);
    };

    const w = window as unknown as GtagWindow;
    if (tags.ga4) {
      // GA4 must exist before its loader runs, so the bootstrap is ordinary
      // code here, ahead of the script element below.
      w.dataLayer = w.dataLayer || [];
      w.gtag = function gtag(...args: unknown[]) {
        (w.dataLayer as unknown[]).push(args);
      };
      w.gtag("js", new Date());
      w.gtag("config", tags.ga4, {
        page_location: window.location.origin + window.location.pathname,
        page_referrer: (() => { try { return document.referrer ? new URL(document.referrer).origin : ""; } catch { return ""; } })(),
        allow_google_signals: false,
        allow_ad_personalization_signals: false,
      });
      addScript("ga4", { src: `https://www.googletagmanager.com/gtag/js?id=${tags.ga4}` });
    }
    if (tags.gtm) {
      w.dataLayer = w.dataLayer || [];
      (w.dataLayer as unknown[]).push({ "gtm.start": Date.now(), event: "gtm.js" });
      addScript("gtm", { src: `https://www.googletagmanager.com/gtm.js?id=${tags.gtm}` });
    }
    if (tags.clarity) {
      type ClarityFn = ((...args: unknown[]) => void) & { q?: unknown[] };
      const cw = window as unknown as { clarity?: ClarityFn };
      cw.clarity =
        cw.clarity ||
        function clarity(...args: unknown[]) {
          const fn = cw.clarity as ClarityFn;
          fn.q = fn.q || [];
          (fn.q as unknown[]).push(args);
        };
      addScript("clarity", { src: `https://www.clarity.ms/tag/${tags.clarity}` });
    }
    if (tags.cloudflare) {
      addScript("cloudflare", {
        src: "https://static.cloudflareinsights.com/beacon.min.js",
        "data-cf-beacon": JSON.stringify({ token: tags.cloudflare }),
      });
    }
    const plausible = tags.plausible;
    if (plausible?.src) {
      try {
        const url = new URL(plausible.src);
        if (url.protocol === "https:") {
          const attrs: Record<string, string> = { src: plausible.src, defer: "true" };
          if (plausible.domain) attrs["data-domain"] = plausible.domain;
          addScript("plausible", attrs);
        }
      } catch {
        // An invalid src is skipped, never guessed at.
      }
    }
  }, [consent]);

  if (!ready || (consent !== null && !settings)) return null;
  const blocked = privacySignal();
  return <aside aria-label="Analytics preferences" style={{position:"fixed",bottom:12,left:12,right:12,margin:"0 auto",maxWidth:580,zIndex:1000,padding:16,borderRadius:12,background:"var(--surface, white)",color:"var(--text, #182026)",border:"1px solid var(--line, #aaa)",boxShadow:"0 4px 24px #0003"}}>
    <strong>Analytics preferences</strong>
    <p style={{margin:"8px 0 12px"}}>{blocked ? "Your browser privacy signal is enabled. Optional analytics are off." : "With your permission, we use analytics to understand site usage and improve the experience. Resume and account areas are masked in Clarity."} <a href="/privacy/">Privacy policy</a></p>
    <div style={{display:"flex",gap:10,flexWrap:"wrap"}}>
      {!blocked && consent !== "granted" && <button type="button" className="ss-primary" onClick={() => choose("granted")}>Allow analytics</button>}
      <button type="button" className="ss-secondary" onClick={() => choose("denied")}>{consent === "granted" ? "Turn off analytics" : "Decline"}</button>
      {settings && consent !== null && <button type="button" className="ss-secondary" onClick={() => setSettings(false)}>Close</button>}
    </div>
  </aside>;
}
