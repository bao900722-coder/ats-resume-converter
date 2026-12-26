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
import { useEffect } from "react";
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

export default function AnalyticsTags() {
  useEffect(() => {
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
      w.gtag("config", tags.ga4);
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
  }, []);

  return null;
}
