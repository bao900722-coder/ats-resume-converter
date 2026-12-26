// The policy document: one typeset document per legal page — h1, the lede,
// the sections in the approved order, then the one way back to the tool.
// Privacy, Terms, Cookies and Refund are each their own page component;
// they share this document renderer because a policy is one kind of page.
import { Section, inline } from "@/components/Layout";
import { Points } from "@/components/Layout";
import { uiStringsFor } from "@/lib/ui-strings";

type PageProps = { content: any };

export function LegalDocument({ content }: PageProps): React.ReactElement {
  const strings = uiStringsFor("en");
  const sections = content.sections ?? [];
  const dateModified = content.schema?.dateModified;
  return (
    <div className="wrap">
      <div className="doc-head">
        <h1>{content.h1}</h1>
        <p className="lede">{inline(content.heroText)}</p>
        {dateModified ? (
          <p className="table-note">
            Updated <time dateTime={dateModified}>{dateModified}</time>.
          </p>
        ) : null}
      </div>
      {sections.map((s: any) => (
        <Section key={s.id} id={s.id} title={s.title}>
          <div className="prose">{inline(s.body)}</div>
          {s.items?.length ? <Points items={s.items} /> : null}
        </Section>
      ))}
      <p className="doc-end">
        <a className="quiet-action" href="/">
          {strings.legalTryCta}
        </a>
      </p>
    </div>
  );
}
