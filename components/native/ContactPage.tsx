// The contact page: the form is the page — it sits where the eye lands,
// directly under the lede; the sections answer what to write and when
// to expect an answer below it.
import { SiteHeader, SiteFooter } from "@/components/site/SiteChrome";
import { Section, Points, inline, Closing } from "@/components/Layout";
import { uiStringsFor } from "@/lib/ui-strings";
import { ContactForm } from "./ContactForm";

type PageProps = { route: { path: string }; content: any; config: any };

export default function ContactPage({ route, content, config }: PageProps) {
  const strings = uiStringsFor("en");
  const sections = content.sections ?? [];
  const renderSection = (s: any): React.ReactElement => (
    <Section key={s.id} id={s.id} title={s.title}>
      {s.body ? <div className="prose">{inline(s.body)}</div> : null}
      {s.items?.length ? <Points items={s.items} /> : null}
    </Section>
  );
  return (
    <div>
      <SiteHeader route={route} config={config} />
      <main id="main">
        <div className="wrap">
          <div className="doc-head">
            <h1>{content.h1}</h1>
            <p className="lede">{inline(content.heroText)}</p>
          </div>
          <ContactForm
            labels={{
              emailLabel: strings.contactEmailLabel,
              emailPlaceholder: strings.contactEmailPlaceholder,
              messageLabel: strings.contactMessageLabel,
              messagePlaceholder: strings.contactMessagePlaceholder,
              sendLabel: strings.contactSend,
              sendingLabel: strings.contactSending,
              storedNote: strings.contactStored,
              errInvalid: strings.contactErrInvalid,
              errRate: strings.contactErrRate,
              errStorage: strings.contactErrStorage,
              errNetwork: strings.contactErrNetwork,
            }}
          />
          {sections.map(renderSection)}
        </div>
        {content.closing ? (
          <Closing
            id="closing"
            title={content.closing.title}
            line={inline(content.closing.line)}
            action={<a className="ss-primary" href={content.closing.cta.href}>{content.closing.cta.label}</a>}
          />
        ) : null}
      </main>
      <SiteFooter config={config} />
    </div>
  );
}
