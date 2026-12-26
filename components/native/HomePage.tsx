// The home page: the approved first-screen comp ported — h1, the converter,
// one intro line under it — then the page's approved copy in the comp's
// section order, ending back at the tool.
import { SiteHeader, SiteFooter } from "@/components/site/SiteChrome";
import { AtsTool, SAMPLE_EVENT } from "@/components/native/AtsTool";
import { SampleTry } from "@/components/native/SampleTry";
import { uiStringsFor } from "@/lib/ui-strings";
import { inline, Section, Points, Faq, Closing } from "@/components/Layout";
import { SAMPLE_INPUT, sampleResult } from "@/lib/ats/sample";

type PageProps = { route: { path: string }; content: any; config: any };

function SampleFigure({ strings }: { strings: ReturnType<typeof uiStringsFor> }): React.ReactElement {
  const t = strings;
  return (
    <figure className="figure" data-shipsite-sample>
      <div className="fig-grid">
        <div className="fig-panel">
          <p className="fig-label">{t.beforeLabel}</p>
          <div className="fig-text two-col">{SAMPLE_INPUT}</div>
        </div>
        <div className="fig-arrow" aria-hidden="true">→</div>
        <div className="fig-panel">
          <p className="fig-label">{t.afterLabel}</p>
          <div className="fig-text">{sampleResult.text}</div>
        </div>
      </div>
      <figcaption className="sample-row">
        <span className="sample-badge">{t.sampleBadge}</span>
        <SampleTry label={t.sampleTry} sample={SAMPLE_INPUT} event={SAMPLE_EVENT} />
      </figcaption>
    </figure>
  );
}

function ChangeTable({ table }: { table: any }): React.ReactElement | null {
  if (!table?.rows?.length) return null;
  return (
    <>
      <div className="table-scroll">
        <table className="ats-table">
          <thead>
            <tr>
              {(table.columns ?? []).map((column: string, index: number) => (
                <th key={index} scope="col">{column}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {table.rows.map((row: any, index: number) => (
              <tr key={index}>
                {(row.cells ?? row).map((cell: string, cellIndex: number) => (
                  <td key={cellIndex}>{inline(cell)}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {table.lastCheckedAt ? (
        <p className="table-note">
          Last checked <time dateTime={table.lastCheckedAt}>{table.lastCheckedAt}</time>.
        </p>
      ) : null}
    </>
  );
}

export default function HomePage({ route, content, config }: PageProps) {
  const strings = uiStringsFor("en");
  const t = strings;
  const sections = content.sections ?? [];
  const toolSection = sections.find((s: any) => s.id === "tool");
  const closing = sections.find((s: any) => s.id === "closing");
  const primaryCta = content.ctas?.[0] ?? { label: "Convert your resume", href: "#tool" };
  const secondaryCta = content.ctas?.[1];

  const renderSection = (s: any): React.ReactElement => {
    const body = <div className="prose">{inline(s.body)}</div>;
    const items = s.items?.length ? <Points items={s.items} /> : null;
    switch (s.id) {
      case "how-it-works":
        return (
          <Section key={s.id} id={s.id} title={s.title}>
            {body}
            <ol className="steps">
              {(s.steps ?? []).map((step: any, index: number) => (
                <li key={index}>
                  <h3>{step.title}</h3>
                  <p>{inline(step.body)}</p>
                </li>
              ))}
            </ol>
          </Section>
        );
      case "what-changes":
        return (
          <Section key={s.id} id={s.id} title={s.title}>
            {body}
            <SampleFigure strings={strings} />
            <ChangeTable table={s.table} />
            {items}
          </Section>
        );
      default:
        return (
          <Section key={s.id} id={s.id} title={s.title}>
            {body}
            {items}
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
          <AtsTool strings={t} />
          {toolSection ? <p className="ss-hero-intro">{inline(toolSection.body)}</p> : null}
        </div>
        <div className="wrap">
          <p className="lede">{inline(content.heroText)}</p>
        </div>
        {sections.map((s: any) => (s.id === "tool" || s.id === "closing" ? null : renderSection(s)))}
        {content.faq?.length ? (
          <Section id="faq" title={t.faqTitle}>
            <Faq items={content.faq.map((entry: any) => ({ question: entry.question, answer: inline(entry.answer) }))} />
          </Section>
        ) : null}
        {closing ? (
          <Closing
            title={closing.title}
            line={
              <>
                {inline(closing.body)}
                {secondaryCta ? (
                  <span className="closing-sub">{inline(`[${secondaryCta.label}](${secondaryCta.href})`)}</span>
                ) : null}
              </>
            }
            action={<a className="ss-primary" href="#tool">{primaryCta.label}</a>}
          />
        ) : null}
      </main>
      <SiteFooter config={config} />
    </div>
  );
}
