import { SiteHeader, SiteFooter } from "@/components/site/SiteChrome";
import { LegalDocument } from "./LegalDocument";

type PageProps = { route: { path: string }; content: any; config: any };

export default function PrivacyPage({ route, content, config }: PageProps) {
  return (
    <div>
      <SiteHeader route={route} config={config} />
      <main id="main">
        <LegalDocument content={content} />
      </main>
      <SiteFooter config={config} />
    </div>
  );
}
