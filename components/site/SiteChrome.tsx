// The site's shared chrome: header and footer every page renders. Built on
// the layout kit's Header/Footer (which mount SiteEvents), carrying the
// contract's pieces: nav links with aria-current, the brand mark, the
// footer's groups and the smallprint. This site launches free-first: there
// is deliberately no sign-in control and no checkout control anywhere.
import { Header, Footer, Brand } from "@/components/Layout";
import { SiteEvents } from "@/components/SiteEvents";
import { uiStringsFor } from "@/lib/ui-strings";

export function BrandMark(): React.ReactElement {
  // The mark the design drew: reading bars collapsing into one column.
  return (
    <svg width="26" height="26" viewBox="0 0 26 26" aria-hidden="true" focusable="false">
      <rect x="2.5" y="4" width="4" height="5" rx="1.25" fill="currentColor" />
      <rect x="2.5" y="11" width="7" height="4" rx="1.25" fill="currentColor" opacity="0.75" />
      <rect x="2.5" y="17" width="5.5" height="4" rx="1.25" fill="currentColor" opacity="0.55" />
      <path d="M14.5 21 17.75 5h1.4L22.4 21h-2.05l-.7-3.6h-2.5L16.55 21Zm3.15-5.3h1.6l-.8-4.2Z" fill="#b3261e" />
    </svg>
  );
}

export function SiteHeader({ route, config }: { route: { path: string }; config: { routes?: Array<{ path: string; navLabel?: string }> } }): React.ReactElement {
  const strings = uiStringsFor("en");
  const links = (config.routes ?? []).filter((item) => item.navLabel).slice(0, 3);
  return (
    <>
      <a className="ss-skip" href="#main">{strings.skipToContent}</a>
      <Header
        brand={<Brand name="ATS Resume Converter" logo={<BrandMark />} href="/" />}
        menuLabel={strings.menuLabel}
        links={
          <nav className="ss-nav" aria-label="Main">
            {links.map((item) => (
              <a key={item.path} href={item.path} aria-current={item.path === route.path ? "page" : undefined}>
                {item.navLabel}
              </a>
            ))}
          </nav>
        }
      />
    </>
  );
}

export function SiteFooter({ config }: { config: { footerGroups?: Array<{ title: string; links: Array<{ label: string; href: string }> }>; footerNote?: string } }): React.ReactElement {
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
    </Footer>
  );
}

/** Mounted once per page by SiteFooter; exported so a page without the footer still reports. */
export function SiteEventsOnce() {
  return <SiteEvents />;
}
