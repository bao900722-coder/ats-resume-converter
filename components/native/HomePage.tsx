// The home page: the approved first-screen comp ported — h1, the converter,
// one intro line under it — then the page's approved copy in the comp's
// section order, ending back at the tool.
import { SiteHeader, SiteFooter } from "@/components/site/SiteChrome";
import { AtsTool, SAMPLE_EVENT } from "@/components/native/AtsTool";
import { SampleTry } from "@/components/native/SampleTry";
import { CloudRewrite } from "@/components/CloudRewrite";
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
    </>
  );
}

export default function HomePage({ route, content, config }: PageProps) {
  const strings = uiStringsFor("en");
  const t = strings;
  const sections = content.sections ?? [];
  const toolSection = sections.find((s: any) => s.id === "tool");
  const closing = sections.find((s: any) => s.id === "closing");
  const byId = (id: string) => sections.find((s: any) => s.id === id);
  // The content stores point bodies as `body`; Points renders `text`.
  const pointItems = (list: any[]) => list.map((i: any) => ({ title: i.title, text: i.body ?? i.text }));
  const primaryCta = content.ctas?.[0] ?? { label: "Convert your resume", href: "#tool" };
  const secondaryCta = content.ctas?.[1];

  const renderSection = (s: any): React.ReactElement => {
    const body = <div className="prose">{inline(s.body)}</div>;
    const items = s.items?.length ? <Points items={pointItems(s.items)} /> : null;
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
      // "Still filtered out?": the prose, then the five checks stored as
      // their own section beside it.
      case "still-filtered": {
        const checks = byId("still-filtered-items");
        return (
          <Section key={s.id} id={s.id} title={s.title}>
            {body}
            {checks?.items?.length ? <Points items={pointItems(checks.items)} /> : null}
          </Section>
        );
      }
      // "Where parsers break": the prose, then the table stored beside it.
      case "parser-breaks": {
        const breaks = byId("parser-breaks-table");
        return (
          <Section key={s.id} id={s.id} title={s.title}>
            {body}
            <ChangeTable table={breaks?.table} />
          </Section>
        );
      }
      // "Paste plain text": the example loads into the tool's paste box,
      // fully editable there.
      case "paste-plain-text":
        return (
          <Section key={s.id} id={s.id} title={s.title}>
            {body}
            <p className="sample-row">
              <span className="sample-badge">{t.sampleBadge}</span>
              <SampleTry label="Load the sample text into the paste box" sample={SAMPLE_INPUT} event={SAMPLE_EVENT} />
            </p>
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
          <div className="workspace-intro">
            <p className="workspace-eyebrow"><span className="workspace-dot" aria-hidden="true"/> Resume workspace</p>
            <h1>{content.h1}</h1>
            <p className="workspace-lede">{inline(content.heroText)}</p>
            <div className="workspace-facts"><span>On-device processing</span><span>DOCX download</span><a href="/ats-resume-checker/">Check a resume first</a></div>
          </div>
          <AtsTool strings={t} />
        </div>
        <CloudRewrite />
        {sections.map((s: any) =>
          s.id === "tool" || s.id === "closing" || s.id === "still-filtered-items" || s.id === "parser-breaks-table"
            ? null
            : renderSection(s)
        )}
        {content.faq?.length ? (
          <Section id="faq" title={t.faqTitle}>
            <Faq items={content.faq.map((entry: any) => ({ question: entry.question, answer: inline(entry.answer) }))} />
          </Section>
        ) : null}
        <p className="related-links"><a href="/ats-resume-job-match/">Compare your resume with a job description</a></p>
        <p className="related-links">
          {t.moreOnSite} <a href="/ats-resume-template/">Free ATS resume template</a> ·{" "}
          <a href="/ats-resume-checker/">ATS resume checker</a> ·{" "}
          <a href="/ats-cv-converter/">ATS CV converter</a> ·{" "}
          <a href="/pricing/">Plans and pricing</a>
        </p>
        {closing ? (
          <Closing
            id="closing"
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
