// The ATS resume checker page: the twelve checks as a numbered point set —
// each check names what to look at, the parser failure and the fix — with the
// page's copy, FAQ and links to the tools that do the layout fixes. No
// interactive tool of its own: the checks are reading the visitor does on
// their own file, and the converter on the home page does the fixing.
import { ResumeChecker } from "./ResumeChecker";
import { SiteHeader, SiteFooter } from "@/components/site/SiteChrome";
import { uiStringsFor } from "@/lib/ui-strings";
import { inline, Section, Points, Faq } from "@/components/Layout";

type PageProps = { route: { path: string }; content: any; config: any };

export default function AtsResumeCheckerPage({ route, content, config }: PageProps) {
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
          <ResumeChecker />
          <Section id="compare-job" title="Compare your resume with a job posting">
            <p>Have a specific role in mind? Use the <a href="/ats-resume-job-match/">ATS resume job match tool</a> to review keywords from the full posting.</p>
          </Section>
          <Section id="formatting-example" title="Example of a formatting fix">
            <p>A heading in a text box can disappear during extraction. Keep the heading and its content in the main document body.</p>
            <div className="checker-example">
              <div><strong>Before</strong><p>Text box: My Journey</p><p>Main body: Team Lead, 2021–2024</p></div>
              <div><strong>After</strong><p>EXPERIENCE</p><p>Team Lead, 2021–2024</p></div>
            </div>
            <p>Use the <a href="/#tool">free resume converter</a> to reformat text, then run the checks again. For a starting structure, see the <a href="/ats-resume-template/">ATS resume template</a>.</p>
          </Section>
          {sections.map((s: any) => (
            <Section key={s.id} id={s.id} title={s.title}>
              <div className="prose">{inline(s.body)}</div>
              {s.items?.length ? <Points ordered items={pointItems(s.items)} /> : null}
            </Section>
          ))}
          {content.faq?.length ? (
            <Section id="faq" title={t.faqTitle}>
              <Faq items={content.faq.map((entry: any) => ({ question: entry.question, answer: inline(entry.answer) }))} />
            </Section>
          ) : null}
          <p className="related-links">
            {t.moreOnSite} <a href="/">ATS resume converter</a> ·{" "}
            <a href="/ats-resume-template/">Free ATS resume template</a> ·{" "}
            <a href="/ats-cv-converter/">ATS CV converter</a> ·{" "}
            <a href="/pricing/">Plans and pricing</a>
          </p>
        </div>
      </main>
      <SiteFooter config={config} />
    </div>
  );
}
