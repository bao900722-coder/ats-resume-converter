// The pricing page: four plans side by side, each card led by the price a
// buyer pays today (the first sentence of the approved plan copy), the
// comparison table, then the billing FAQ. This launch is free-first: selling
// is paused (publicSalesAllowed false in site-config), so a paid card's
// action opens a short dialog that says so (with the free conversion link)
// instead of a checkout — every card keeps a clickable control.
import { SiteHeader, SiteFooter } from "@/components/site/SiteChrome";
import { Section, Faq, inline } from "@/components/Layout";
import { uiStringsFor } from "@/lib/ui-strings";
import { PaidPlanAction, SalesNote } from "@/components/PaidPlanAction";

type PageProps = { route: { path: string }; content: any; config: any };

function splitPrice(body: string): [string, string] {
  const cut = body.indexOf(". ");
  return cut > 0 ? [body.slice(0, cut + 1), body.slice(cut + 2)] : [body, ""];
}

function ComparisonTable({ table }: { table: any }): React.ReactElement | null {
  if (!table?.rows?.length) return null;
  return (
    <>
      <div className="table-scroll">
        <table className="ats-table">
          {table.caption ? <caption className="table-caption">{table.caption}</caption> : null}
          <thead>
            <tr>
              <th scope="col">
                <span className="visually-hidden">Plan feature</span>
              </th>
              {(table.columns ?? []).map((column: string, index: number) => (
                <th key={index} scope="col">
                  {column}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {table.rows.map((row: any, index: number) => {
              const cells: string[] = row.cells ?? row;
              return (
                <tr key={index}>
                  <th scope="row">{cells[0]}</th>
                  {cells.slice(1).map((cell: string, cellIndex: number) => (
                    <td key={cellIndex}>{inline(cell)}</td>
                  ))}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </>
  );
}

export default function PricingPage({ route, content, config }: PageProps) {
  const strings = uiStringsFor("en");
  const sections = content.sections ?? [];
  const plans = sections.find((s: any) => s.id === "plans");
  const comparison = sections.find((s: any) => s.id === "comparison");
  const faqSection = sections.find((s: any) => s.id === "faq");
  const freeCta = content.ctas?.[0] ?? { label: "Convert my resume free", href: "/" };
  return (
    <div>
      <SiteHeader route={route} config={config} />
      <main id="main">
        <div className="wrap">
          <div className="doc-head">
            <p className="page-kicker">Plans</p>
            <h1>{content.h1}</h1>
            <p className="lede">{inline(content.heroText)}</p>
          </div>
          {plans ? (
            <Section id={plans.id} title={plans.title}>
              <div className="prose">{inline(plans.body)}</div>
              <div className="plan-grid">
                {(plans.items ?? []).map((item: any) => {
                  const [price, rest] = splitPrice(String(item.body ?? ""));
                  const isFree = /^free$/i.test(item.title ?? "");
                  const planKey = /72.hour/i.test(item.title ?? "") ? "pass-72h" : /year/i.test(item.title ?? "") ? "pro-yearly" : /pro/i.test(item.title ?? "") ? "pro-monthly" : null;
                  return (
                    <div className="plan-card" key={item.title}>
                      <h3>{item.title}</h3>
                      <p className="plan-price">{price}</p>
                      {rest ? <p className="plan-rest">{inline(rest)}</p> : null}
                      {isFree ? (
                        <a className="ss-primary plan-cta" href={freeCta.href}>
                          {freeCta.label}
                        </a>
                      ) : planKey ? <PaidPlanAction plan={planKey} freeCta={freeCta}/> : null}
                    </div>
                  );
                })}
              </div>
              {/* One paused-prices sentence for every paid card, said where the
                  visitor picks a plan — not repeated inside each card. */}
              <SalesNote/>
            </Section>
          ) : null}
          {comparison ? (
            <Section id={comparison.id} title={comparison.title}>
              <div className="prose">{inline(comparison.body)}</div>
              <ComparisonTable table={comparison.table} />
            </Section>
          ) : null}
          {content.faq?.length ? (
            <Section id={faqSection?.id ?? "faq"} title={faqSection?.title ?? strings.faqTitle}>
              <div className="prose">{inline(faqSection?.body ?? "")}</div>
              <Faq
                items={content.faq.map((entry: any) => ({
                  question: entry.question,
                  answer: inline(entry.answer),
                }))}
              />
            </Section>
          ) : null}
          <p className="page-end-cta">
            <a className="ss-primary" href={freeCta.href}>
              {freeCta.label}
            </a>
          </p>
        </div>
      </main>
      <SiteFooter config={config} />
    </div>
  );
}
