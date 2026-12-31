// The ATS CV converter page: the site's own converter preset for CVs, with
// the page's approved copy around it in the same family as the other pages —
// same header, footer, sections and type. No new tool: uiStringsFor's "cv"
// variant and AtsTool's "cv" preset re-skin the one converter.
import { SiteHeader, SiteFooter } from "@/components/site/SiteChrome";
import { AtsTool } from "@/components/native/AtsTool";
import { uiStringsFor } from "@/lib/ui-strings";
import { inline, Section, Points, Cards, Faq } from "@/components/Layout";

type PageProps = { route: { path: string }; content: any; config: any };

export default function AtsCvConverterPage({ route, content, config }: PageProps) {
  const t = uiStringsFor("en", "cv");
  const sections = content.sections ?? [];

  const renderSection = (s: any): React.ReactElement => {
    const body = <div className="prose">{inline(s.body)}</div>;
    const items = s.items ?? [];
    // The content stores point bodies as `body`; Points renders `text`.
    const pointItems = (list: any[]) => list.map((i: any) => ({ title: i.title, text: i.body ?? i.text }));
    switch (s.id) {
      // The academic rules: one rule per point under the prose.
      case "academic-cv-ats":
        return (
          <Section key={s.id} id={s.id} title={s.title}>
            {body}
            <Points items={pointItems(items)} />
          </Section>
        );
      // European formats carry the column-collapse diagram: the parser's
      // reading order, drawn in code, beside what the section explains.
      case "european-cv":
        return (
          <Section key={s.id} id={s.id} title={s.title}>
            {body}
            {s.figure ? (
              <figure className="figure">
                <img src={s.figure.src} alt={s.figure.alt} width={1200} height={640} loading="lazy" />
                <figcaption>{inline(s.figure.caption)}</figcaption>
              </figure>
            ) : null}
          </Section>
        );
      // The worked example: before and after side by side, equal width.
      case "before-and-after":
        return (
          <Section key={s.id} id={s.id} title={s.title}>
            {body}
            <Cards>
              {items.map((item: any, index: number) => (
                <div key={index}>
                  <h3>{item.title}</h3>
                  <p>{inline(item.body)}</p>
                </div>
              ))}
            </Cards>
          </Section>
        );
      default:
        return (
          <Section key={s.id} id={s.id} title={s.title}>
            {body}
            {items.length ? <Points items={pointItems(items)} /> : null}
          </Section>
        );
    }
  };

  return (
    <div>
      <SiteHeader route={route} config={config} />
      <main id="main">
        <header className="ss-hero">
          <div className="workspace-intro">
            <p className="workspace-eyebrow"><span className="workspace-dot" aria-hidden="true"/> CV workspace</p>
            <h1>{content.h1}</h1>
            <p className="workspace-lede">{inline(content.heroText)}</p>
            <div className="workspace-facts"><span>On-device processing</span><span>DOCX download</span><a href="/ats-resume-checker/">Check your CV first</a></div>
          </div>
          <AtsTool strings={t} preset="cv" />
        </header>
        <div className="wrap">
          {sections.map((s: any) => renderSection(s))}
          {content.faq?.length ? (
            <Section id="faq" title={t.faqTitle}>
              <Faq items={content.faq.map((entry: any) => ({ question: entry.question, answer: inline(entry.answer) }))} />
            </Section>
          ) : null}
          <p className="related-links">
            {t.moreOnSite} <a href="/">Convert a resume to ATS format</a> ·{" "}
            <a href="/ats-resume-template/">Free ATS resume template</a> ·{" "}
            <a href="/ats-resume-checker/">ATS resume checker</a> ·{" "}
            <a href="/pricing/">Plans and pricing</a>
          </p>
        </div>
      </main>
      <SiteFooter config={config} />
    </div>
  );
}
