import { SiteHeader, SiteFooter } from "@/components/site/SiteChrome";
import { ResumeJobMatch } from "./ResumeJobMatch";
import { inline, Section, Faq } from "@/components/Layout";
import type { Route, SiteConfig } from "@/lib/site-config";
import type { PageContent } from "@/lib/content";

export default function AtsResumeJobMatchPage({ route, content, config }: {
  route: Route; content: PageContent; config: SiteConfig;
}) {
  const chromeConfig = { ...config, brandLogo: config.brandLogo ?? undefined, footerNote: config.footerNote ?? undefined };
  return <div>
    <SiteHeader route={route} config={chromeConfig} />
    <main id="main">
      <div className="wrap">
        <div className="doc-head">
          <p className="page-kicker">Resume tools</p>
          <h1>{content.h1}</h1>
          <p className="lede">{inline(content.heroText)}</p>
        </div>
        <div id="job-match"><ResumeJobMatch /></div>
        {(content.sections ?? []).map(section => <Section key={section.id} id={section.id} title={section.title}>
          <div className="prose">{inline(section.body)}</div>
        </Section>)}
        {content.faq?.length ? <Section id="faq" title="Frequently asked questions">
          <Faq items={content.faq.map(entry => ({ question: entry.question, answer: inline(entry.answer) }))} />
        </Section> : null}
        <p className="related-links">Explore <a href="/ats-resume-checker/">ATS formatting checks</a> · <a href="/#tool">Convert a resume to DOCX</a> · <a href="/ats-resume-template/">Free ATS resume template</a></p>
      </div>
    </main>
    <SiteFooter config={chromeConfig} />
  </div>;
}
