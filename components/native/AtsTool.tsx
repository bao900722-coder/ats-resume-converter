"use client";

// The converter: a visitor's file (or pasted text) in, a single-column ATS
// resume out, built entirely on the device. One loop, one primary action:
//   idle → (choose file / paste) → working (3 visible stages) → done | error
// The html[data-state] attribute drives the exclusive state CSS from
// recipe-styles.ts; .state-block never stacks.
import { useCallback, useEffect, useRef, useState } from "react";
import { SiteEvents } from "@/components/SiteEvents";
import { PrimaryAction } from "@/components/Layout";
import { extractResume, fileKind, ExtractError, MAX_FILE_MB } from "@/lib/ats/extract";
import { reflowResume, type Block } from "@/lib/ats/reflow";
import { buildDocx, docxFilename } from "@/lib/ats/docx";
import type { UiStrings } from "@/lib/ui-strings";
import { SAMPLE_INPUT } from "@/lib/ats/sample";
import { SAMPLE_CV_INPUT } from "@/lib/ats/sample-cv";

type ToolState = "idle" | "working" | "success" | "error";
type ErrorCode = "empty" | "unsupported_type" | "no_text_layer" | "locked" | "too_large" | "empty_text" | "failed";

export const SAMPLE_EVENT = "ats-load-sample";

function tick(): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, 140));
}

function CollapseFigure({ lines }: { lines: string[] }): React.ReactElement {
  const shown = lines.filter((line) => line.trim()).slice(0, 10);
  const widths = shown.map((line) => Math.min(96, 34 + line.length * 1.5));
  return (
    <div className="collapse" aria-hidden="true">
      <div className="old">
        <div className="oldcol">
          {widths.slice(0, 5).map((width, index) => (
            <div key={index} className="bar" style={{ width: `${width}%` }} />
          ))}
        </div>
        <div className="oldcol">
          {widths.slice(5).map((width, index) => (
            <div key={index} className="bar" style={{ width: `${Math.min(94, width * 0.82)}%` }} />
          ))}
        </div>
      </div>
      <div className="arrow">→</div>
      <div className="newcol">
        {shown.map((_, index) => (
          <div key={index} className="bar nbar" style={{ width: `${widths[index]}%` }} />
        ))}
      </div>
    </div>
  );
}

export function AtsTool({ strings, preset }: { strings: UiStrings; preset?: "cv" }): React.ReactElement {
  const t = strings;
  const cvPreset = preset === "cv";
  const [state, setState] = useState<ToolState>("idle");
  const [errorCode, setErrorCode] = useState<ErrorCode | null>(null);
  const [stage, setStage] = useState(0); // 0 not started; 1 read; 2 re-set; 3 build
  const [progress, setProgress] = useState(0);
  const [fileName, setFileName] = useState<string | null>(null);
  const [pasteText, setPasteText] = useState(cvPreset ? SAMPLE_CV_INPUT : "");
  const [previewText, setPreviewText] = useState("");
  const [previewLines, setPreviewLines] = useState<string[]>([]);
  const [columnsFlattened, setColumnsFlattened] = useState(false);
  const [downloadUrl, setDownloadUrl] = useState<string | null>(null);
  const [downloadName, setDownloadName] = useState(cvPreset ? "cv-ats.docx" : "resume-ats.docx");
  const [dragOver, setDragOver] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const chosen = useRef<File | null>(null);
  const resultRef = useRef<HTMLDivElement>(null);

  const ready = Boolean(chosen.current) || pasteText.trim().length > 0;

  // html[data-state] drives the exclusive state CSS (recipe-styles.ts).
  useEffect(() => {
    document.documentElement.dataset.state = state;
    return () => {
      delete document.documentElement.dataset.state;
    };
  }, [state]);

  // The result renders beside the action on desktop; on a phone it lands
  // below, so bring it into view without jumping the page around.
  useEffect(() => {
    if ((state === "success" || state === "error") && window.matchMedia("(max-width: 900px)").matches) {
      resultRef.current?.scrollIntoView({ block: "nearest", behavior: "smooth" });
    }
  }, [state]);

  useEffect(() => {
    const load = (event: Event) => {
      const detail = (event as CustomEvent<string>).detail;
      if (typeof detail !== "string") return;
      chosen.current = null;
      setFileName(null);
      if (fileRef.current) fileRef.current.value = "";
      setPasteText(detail);
      setErrorCode(null);
      setStage(0);
      setProgress(0);
      setState("idle");
    };
    document.addEventListener(SAMPLE_EVENT, load);
    return () => document.removeEventListener(SAMPLE_EVENT, load);
  }, []);

  const fail = useCallback((code: ErrorCode) => {
    setErrorCode(code);
    setState("error");
  }, []);

  const run = useCallback(async () => {
    const file = chosen.current;
    const pasted = pasteText.trim();
    setState("working");
    setStage(1);
    setProgress(8);
    try {
      let raw: string;
      let flattened = false;
      let sourceName: string | null = null;
      if (file) {
        if (file.size > MAX_FILE_MB * 1024 * 1024) return fail("too_large");
        if (fileKind(file) === null) return fail("unsupported_type");
        sourceName = file.name;
        await tick();
        const extracted = await extractResume(file);
        raw = extracted.text;
        flattened = extracted.columnsFlattened;
      } else {
        raw = pasted;
        await tick();
      }
      setStage(2);
      setProgress(52);
      await tick();
      const result = reflowResume(raw, { columnsFlattened: flattened });
      if (!result.text.trim() || result.blocks.length < 3) {
        return fail(file && fileKind(file) === "pdf" ? "no_text_layer" : "empty_text");
      }
      setPreviewText(result.text);
      setPreviewLines(result.text.split("\n"));
      setColumnsFlattened(result.warnings.includes("two-column"));
      setStage(3);
      setProgress(84);
      await tick();
      const bytes = buildDocx(result.blocks);
      const name = docxFilename(sourceName, cvPreset ? "cv" : "resume");
      setDownloadUrl((current) => {
        if (current) URL.revokeObjectURL(current);
        return URL.createObjectURL(new Blob([new Uint8Array(bytes)], { type: "application/vnd.openxmlformats-officedocument.wordprocessingml.document" }));
      });
      setDownloadName(name);
      setProgress(100);
      setState("success");
    } catch (error) {
      if (error instanceof ExtractError) {
        fail(error.code === "no_text_layer" ? error.code : error.code === "locked_pdf" ? "locked" : error.code === "unsupported_type" ? "unsupported_type" : "failed");
      } else {
        fail("failed");
      }
    }
  }, [pasteText, fail, cvPreset]);

  const press = useCallback(() => {
    if (!ready) {
      setErrorCode("empty");
      setState("error");
      return;
    }
    void run();
  }, [ready, run]);

  const pickFile = useCallback((files: FileList | null) => {
    const file = files?.[0];
    if (!file) return;
    chosen.current = file;
    setFileName(file.name);
    setErrorCode(null);
    setStage(0);
    setProgress(0);
    setState("idle");
  }, []);

  const reset = useCallback(() => {
    chosen.current = null;
    setFileName(null);
    setPasteText("");
    setErrorCode(null);
    setStage(0);
    setProgress(0);
    setPreviewText("");
    setPreviewLines([]);
    if (fileRef.current) fileRef.current.value = "";
    setState("idle");
  }, []);

  const retry = useCallback(() => {
    setErrorCode(null);
    void run();
  }, [run]);

  const rechoose = useCallback(() => {
    fileRef.current?.click();
  }, []);

  const errorText = (): string => {
    switch (errorCode) {
      case "empty": return t.startNotReady;
      case "unsupported_type": return t.errUnsupported;
      case "no_text_layer": return t.errScanned;
      case "locked": return t.errLocked;
      case "too_large": return t.errLarge.replace("{limit}", `${MAX_FILE_MB} MB`);
      case "empty_text": return t.errEmpty;
      default: return t.errFailed;
    }
  };

  return (
    <section
      id="tool"
      data-clarity-mask="true"
      aria-labelledby="tool-result-label"
      className="ss-tool"
      data-capability="ats-convert"
      data-operation="tool-spec"
      data-state={state}
      data-error={state === "error" ? errorCode ?? "failed" : undefined}
    >
      <SiteEvents />
      <div className="tool-toolbar">
        <span className="tool-toolbar-title">
          <svg viewBox="0 0 24 24" width="20" height="20" fill="none" aria-hidden="true"><path d="M6 3.5h9l5 5v14H6zM15 3.5v5h5M9 12h8M9 16h6" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" strokeLinecap="round"/></svg>
          Conversion workspace
        </span>
        <span className="tool-toolbar-status"><span className="workspace-dot" aria-hidden="true"/> Local processing</span>
      </div>
      <div className="ss-tool-part" data-part="input">
        <h2 className="tool-label" id="tool-input-label">{t.dropTitle}</h2>
        <div
          className={`ss-drop${dragOver ? " drag-over" : ""}`}
          onDragOver={(event) => {
            event.preventDefault();
            setDragOver(true);
          }}
          onDragLeave={() => setDragOver(false)}
          onDrop={(event) => {
            event.preventDefault();
            setDragOver(false);
            pickFile(event.dataTransfer.files);
          }}
        >
          <svg width="30" height="30" viewBox="0 0 24 24" fill="none" aria-hidden="true" focusable="false">
            <path d="M12 16V4m0 0 4 4m-4-4L8 8" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
            <path d="M4 15v3a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-3" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
          </svg>
          <strong className="drop-strong">{fileName ?? t.dropHint}</strong>
          <label className="ss-file ss-secondary">
            {t.chooseFileButton}
            <input
              ref={fileRef}
              type="file"
              data-tool-input="resume"
              accept=".pdf,.docx,.txt,.md,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document,text/plain,text/markdown"
              className="ss-file-input"
              onChange={(event) => pickFile(event.target.files)}
            />
          </label>
          <p className="formats">{t.fileHint}</p>
        </div>
        <div className="paste-block">
          <label className="tool-label" htmlFor="ats-paste">{t.pasteLabel}</label>
          <textarea
            id="ats-paste"
            data-tool-input="paste"
            className="ss-paste"
            value={pasteText}
            onChange={(event) => setPasteText(event.target.value)}
            placeholder={t.pastePlaceholder}
          />
        </div>
        <PrimaryAction
          className="tool-start"
          data-jtbd-action="convert"
          data-tool-action="primary"
          data-ready={ready ? "true" : "false"}
          aria-busy={state === "working"}
          onClick={press}
        >
          {state === "working" ? t.workingTitle : ready ? t.startReady : t.startChoose}
        </PrimaryAction>
        {!ready && <p className="ss-hint">{t.startNotReady}</p>}
        <p className="tool-privacy">{t.privacyLine}</p>
      </div>

      <div className="ss-tool-part" data-part="result" ref={resultRef}>
        <div className="result-head">
          <h2 className="tool-label" id="tool-result-label">{t.resultTitle}</h2>
        </div>

        <div className="state-block state-empty">
          <div className="preview-stage" aria-hidden="true">
            <div className="preview-paper">
              <span className="paper-name">Jordan Avery</span>
              <span className="paper-contact">jordan@example.com</span>
              <span className="paper-heading">EXPERIENCE</span>
              <span className="paper-line long"/><span className="paper-line"/><span className="paper-line short"/>
              <span className="paper-heading">SKILLS</span>
              <span className="paper-line long"/><span className="paper-line short"/>
            </div>
          </div>
          <p className="empty-note">{t.emptyHint}</p>
          <button type="button" className="quiet-action sample-load" onClick={() => document.dispatchEvent(new CustomEvent(SAMPLE_EVENT, {detail: cvPreset ? SAMPLE_CV_INPUT : SAMPLE_INPUT}))}>Try a sample resume</button>
        </div>

        <div className="state-block state-working">
          <div className="progress-line">
            <div className="ss-progress" role="progressbar" aria-label={t.progressLabel} aria-valuemin={0} aria-valuemax={100} aria-valuenow={progress}>
              <div style={{ width: `${progress}%` }} />
            </div>
            <span className="file-line" aria-live="polite">
              {stage <= 1 ? t.stageRead : stage === 2 ? t.stageStructure : t.stageBuild}…
            </span>
          </div>
          <ul className="stage-chips">
            <li className={`stage-chip${stage > 1 ? " done" : stage === 1 ? " active" : ""}`}>{stage > 1 ? "✓ " : ""}{t.stageRead}</li>
            <li className={`stage-chip${stage > 2 ? " done" : stage === 2 ? " active" : ""}`}>{stage > 2 ? "✓ " : ""}{t.stageStructure}</li>
            <li className={`stage-chip${stage > 3 ? " done" : stage === 3 ? " active" : ""}`}>{t.stageBuild}</li>
          </ul>
        </div>

        <div className="state-block state-success">
          <CollapseFigure lines={previewLines} />
          <p className="file-line">
            {fileName ?? t.pasteLabel} → <strong>{downloadName}</strong>
          </p>
          {columnsFlattened ? <p className="file-line warn">{t.warnColumns}</p> : null}
          <pre className="ats-preview" role="region" aria-label={t.previewLabel} tabIndex={0} data-tool-output>
            {previewText}
          </pre>
          <p className="formats-line">{t.previewScrollHint}</p>
          <div className="dl-row">
            {downloadUrl ? (
              <a className="ss-download" href={downloadUrl} download={downloadName} data-shipsite-export="docx">
                {t.downloadDocx}
              </a>
            ) : null}
            <button type="button" className="ss-secondary-btn" onClick={reset}>
              {t.resetAction}
            </button>
          </div>
          <p className="formats-line">Next, <a href="/ats-resume-checker/">check your resume formatting</a> before applying. Select the downloaded DOCX in the checker.</p>
        </div>

        <div className="state-block state-error">
          <div className="ss-alert" role="alert">
            <strong>{t.errorTitle}</strong>
            <p className="alert-text">{errorText()}</p>
            <div className="dl-row">
              <button type="button" className="ss-secondary-btn" onClick={retry}>
                {t.retryAction}
              </button>
              <button type="button" className="quiet-action" onClick={rechoose}>
                {t.rechooseAction}
              </button>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
