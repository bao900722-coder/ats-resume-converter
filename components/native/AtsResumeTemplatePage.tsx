// The ATS resume template page: the page's copy around one interactive
// section — the template itself, its DOCX download and copy control — in the
// same family as the other pages: same header, footer, sections and type.
import { SiteHeader, SiteFooter } from "@/components/site/SiteChrome";
import { TemplateDownload } from "@/components/native/TemplateDownload";
import { uiStringsFor } from "@/lib/ui-strings";
import { inline, Section, Points, Faq } from "@/components/Layout";

type PageProps = { route: { path: string }; content: any; config: any };

export default function AtsResumeTemplatePage({ route, content, config }: PageProps) {
  const t = uiStringsFor("en");
  const sections = content.sections ?? [];
  const pointItems = (list: any[]) => list.map((i: any) => ({ title: i.title, text: i.body ?? i.text }));

  return (
    <div>
      <SiteHeader route={route} config={config} />
      <main id="main">
        <div className="wrap">
          <div className="doc-head">
            <p className="page-kicker">Resume tools</p>
            <h1>{content.h1}</h1>
            <p className="lede">{inline(content.heroText)}</p>
          </div>
          {sections.map((s: any) =>
            // The download sits exactly where the copy hands the visitor to
            // it: inside the section that says what the template is.
            s.id === "what-makes-it-ats" ? (
              <Section key={s.id} id={s.id} title={s.title}>
                <div className="prose">{inline(s.body)}</div>
                <TemplateDownload strings={t} />
                <p>Already have a resume? <a href="/#tool">Convert it to ATS format</a> without starting from the template.</p>
              </Section>
            ) : (
              <Section key={s.id} id={s.id} title={s.title}>
                <div className="prose">{inline(s.body)}</div>
                {s.items?.length ? <Points items={pointItems(s.items)} /> : null}
              </Section>
            )
          )}
          {content.faq?.length ? (
            <Section id="faq" title={t.faqTitle}>
              <Faq items={content.faq.map((entry: any) => ({ question: entry.question, answer: inline(entry.answer) }))} />
            </Section>
          ) : null}
          <p className="related-links">
            {t.moreOnSite} <a href="/ats-resume-checker/">ATS resume checker</a> ·{" "}
            <a href="/">Convert a resume to ATS format</a> ·{" "}
            <a href="/ats-cv-converter/">ATS CV converter</a> ·{" "}
            <a href="/pricing/">Plans and pricing</a>
          </p>
        </div>
      </main>
      <SiteFooter config={config} />
    </div>
  );
}
