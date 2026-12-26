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
    switch (s.id) {
      // One item would leave a lone column of prose: the point sits beside it.
      case "drop-your-cv-here":
        return (
          <Section key={s.id} id={s.id} title={s.title} aside={<Points items={items} />}>
            {body}
          </Section>
        );
      case "how-cv-conversion-works":
        return (
          <Section key={s.id} id={s.id} title={s.title}>
            {body}
            <ol className="steps">
              {items.map((item: any, index: number) => (
                <li key={index}>
                  <h3>{item.title}</h3>
                  <p>{inline(item.body)}</p>
                </li>
              ))}
            </ol>
          </Section>
        );
      case "what-changes":
        return (
          <Section key={s.id} id={s.id} title={s.title}>
            {body}
            <Points items={items} />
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
            {items.length ? <Points items={items} /> : null}
          </Section>
        );
    }
  };

  return (
    <div>
      <SiteHeader route={route} config={config} />
      <main id="main">
        <div className="ss-hero">
          <h1>{content.h1}</h1>
          <AtsTool strings={t} preset="cv" />
          <p className="ss-hero-intro">{inline(content.heroText)}</p>
        </div>
        <div className="wrap">
          {sections.map((s: any) => renderSection(s))}
          {content.faq?.length ? (
            <Section id="faq" title={t.faqTitle}>
              <Faq items={content.faq.map((entry: any) => ({ question: entry.question, answer: inline(entry.answer) }))} />
            </Section>
          ) : null}
          <p className="related-links">
            More on this site: <a href="/">ATS resume converter</a> ·{" "}
            <a href="/pricing/">Plans and pricing</a>
          </p>
        </div>
      </main>
      <SiteFooter config={config} />
    </div>
  );
}
