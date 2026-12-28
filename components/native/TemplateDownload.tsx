"use client";

// The template page's one interactive part: the template text, a Download
// button that builds the real DOCX on the device with the converter's own
// pipeline (reflowResume + buildDocx — nothing uploads, no account), and a
// Copy button for the text itself.
import { useCallback, useState } from "react";
import { buildDocx, docxFilename } from "@/lib/ats/docx";
import { TEMPLATE_INPUT, templateResult } from "@/lib/ats/template";
import type { UiStrings } from "@/lib/ui-strings";

export function TemplateDownload({ strings }: { strings: UiStrings }): React.ReactElement {
  const t = strings;
  const [copied, setCopied] = useState<null | "ok" | "blocked">(null);

  const download = useCallback(() => {
    const bytes = buildDocx(templateResult.blocks);
    const url = URL.createObjectURL(new Blob([new Uint8Array(bytes)], { type: "application/vnd.openxmlformats-officedocument.wordprocessingml.document" }));
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = docxFilename(null, "ats-resume-template");
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    setTimeout(() => URL.revokeObjectURL(url), 10_000);
  }, []);

  const copy = useCallback(async () => {
    try {
      await navigator.clipboard.writeText(TEMPLATE_INPUT);
      setCopied("ok");
    } catch {
      setCopied("blocked");
    }
  }, []);

  return (
    <div className="template-download" data-tool-action="template">
      <p className="tool-label" id="template-preview-label">{t.templatePreviewLabel}</p>
      <pre className="ats-preview" role="region" aria-labelledby="template-preview-label" tabIndex={0}>
        {TEMPLATE_INPUT}
      </pre>
      <p className="formats-line">{t.previewScrollHint}</p>
      <div className="dl-row">
        <button type="button" className="ss-primary" onClick={download} data-shipsite-export="docx">
          {t.templateDownload}
        </button>
        <button type="button" className="ss-secondary-btn" onClick={() => void copy()}>
          {t.templateCopy}
        </button>
      </div>
      <p className="file-line" aria-live="polite">
        {copied === "ok" ? t.templateCopied : copied === "blocked" ? t.templateCopyUnavailable : null}
      </p>
    </div>
  );
}
