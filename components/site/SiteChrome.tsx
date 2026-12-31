"use client";
// The site's shared chrome: header and footer every page renders. Built on
// the layout kit's Header/Footer (which mount SiteEvents), carrying the
// chrome contract: config.nav as the visible header strip with aria-current
// driven by usePathname (or an explicit currentPath), the brand with
// config.brandLogo painted as <img className="brand-logo"> when it is set,
// and the footer's groups and smallprint. This site launches free-first:
// there is deliberately no sign-in control and no checkout control anywhere.
import { usePathname } from "next/navigation";
import { Header, Footer, Brand } from "@/components/Layout";
import { SiteEvents } from "@/components/SiteEvents";
import { AnalyticsSettingsButton } from "@/components/AnalyticsTags";
import { AccountArea } from "@/components/AccountArea";
import { uiStringsFor } from "@/lib/ui-strings";

type ChromeConfig = {
  brandName?: string;
  brandLogo?: string;
  nav?: { label: string; href: string }[];
  footerGroups?: Array<{ title: string; links: { label: string; href: string }[] }>;
  footerNote?: string;
};

export function BrandMark(): React.ReactElement {
  // The mark the design drew: reading bars collapsing into one column.
  return (
    <svg width="26" height="26" viewBox="0 0 26 26" aria-hidden="true" focusable="false">
      <path d="M6 3.5h9l5 5v14H6z" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round"/>
      <path d="M15 3.5v5h5M9 12h8M9 15.5h8M9 19h5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"/>
    </svg>
  );
}

function samePath(a: string, b: string): boolean {
  const norm = (p: string) => (p.length > 1 && p.endsWith("/") ? p.slice(0, -1) : p);
  return norm(a) === norm(b);
}

export function SiteHeader({
  config,
  currentPath,
  route,
}: {
  config: ChromeConfig;
  currentPath?: string;
  route?: { path: string };
}): React.ReactElement {
  const strings = uiStringsFor("en");
  const pathname = usePathname();
  const current = currentPath ?? pathname ?? route?.path ?? "/";
  const logo = config.brandLogo
    ? <img className="brand-logo" src={config.brandLogo} alt="" width={32} height={32} />
    : <BrandMark />;
  const links = config.nav ?? [];
  return (
    <>
      <a className="ss-skip" href="#main">{strings.skipToContent}</a>
      <Header
        brand={<Brand name={config.brandName ?? "Ats Resume Converter"} logo={logo} href="/" />}
        menuLabel={strings.menuLabel}
        actions={<AccountArea />}
        links={
          <nav className="ss-nav" aria-label="Main">
            {links.map((item) => (
              <a key={item.href} href={item.href} aria-current={samePath(item.href, current) ? "page" : undefined}>
                {item.label}
              </a>
            ))}
          </nav>
        }
      />
    </>
  );
}

export function SiteFooter({ config }: { config: ChromeConfig }): React.ReactElement {
  const groups = config.footerGroups ?? [];
  return (
    <Footer smallprint={config.footerNote}>
      {groups.map((group) => (
        <div key={group.title} className="ss-footer-group">
          <h3>{group.title}</h3>
          <ul>
            {group.links.map((link) => (
              <li key={link.href}>
                <a href={link.href}>{link.label}</a>
              </li>
            ))}
          </ul>
        </div>
      ))}
      <div className="ss-footer-group"><AnalyticsSettingsButton /></div>
    </Footer>
  );
}

/** Mounted once per page by SiteFooter; exported so a page without the footer still reports. */
export function SiteEventsOnce() {
  return <SiteEvents />;
}
