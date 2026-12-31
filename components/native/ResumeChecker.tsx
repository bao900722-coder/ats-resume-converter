"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { extractResume, fileKind, ExtractError, MAX_FILE_MB } from "@/lib/ats/extract";
import { checkResume, type Check, type LayoutEvidence } from "@/lib/ats/check";

const sample = `Jordan Avery
jordan@example.com | 555-014-2288

Work Experience
Store Team Lead, Hartfield Market, 2021 – 2024
- Scheduled a team of 14 and reduced missed orders by 38%.

Education
Business Administration, 2018

Technical Skills
Scheduling, inventory management, Google Workspace`;

export function ResumeChecker() {
  const [file, setFile] = useState<File | null>(null);
  const [text, setText] = useState("");
  const [keywords, setKeywords] = useState("");
  const [checks, setChecks] = useState<Check[] | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);
  const result = useRef<HTMLDivElement>(null);
  const running = useRef(false);
  useEffect(() => { if (checks) result.current?.focus(); }, [checks]);

  function clearResult() { setChecks(null); setError(""); }
  function reset() {
    setFile(null); setText(""); setKeywords(""); clearResult();
    if (fileInput.current) fileInput.current.value = "";
  }
  function selectFile(next: File | null) {
    clearResult(); setFile(next);
    if (next) setText("");
  }
  async function run(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (running.current) return;
    clearResult();
    if (!file && !text.trim()) { setError("Choose a file or paste your resume first."); return; }
    if (file && file.size > MAX_FILE_MB * 1024 * 1024) { setError(`Choose a file smaller than ${MAX_FILE_MB} MB.`); return; }
    if (file && !fileKind(file)) { setError("Choose a DOCX, text-based PDF, TXT or Markdown file. Legacy DOC is unsupported."); return; }
    running.current = true; setBusy(true);
    try {
      let raw = text;
      let evidence: LayoutEvidence = { kind: "paste" };
      if (file) {
        const kind = fileKind(file)!;
        const extracted = await extractResume(file);
        raw = extracted.text;
        evidence = { kind, columnsFlattened: extracted.columnsFlattened };
        if (kind === "docx") {
          try {
            const { inspectDocx } = await import("@/lib/ats/check-docx");
            evidence = { ...evidence, ...await inspectDocx(file) };
          } catch { /* Layout remains marked for manual review. */ }
        }
      }
      if (!raw.trim()) { setError("No readable text was found. Export a text-based PDF or DOCX and try again."); return; }
      setChecks(checkResume(raw, evidence, keywords));
    } catch (e) {
      setError(e instanceof ExtractError && e.code === "no_text_layer"
        ? "This PDF has no readable text layer. Export a text-based PDF or DOCX and try again."
        : e instanceof ExtractError && e.code === "locked_pdf"
        ? "This PDF is locked. Use an unlocked copy you are authorized to access."
        : "The file could not be read. Try another file or paste the resume text.");
    } finally { running.current = false; setBusy(false); }
  }
  const count = (state: Check["state"]) => checks?.filter(c => c.state === state).length ?? 0;
  return <section className="resume-checker" data-clarity-mask="true" aria-labelledby="checker-tool-title">
    <h2 id="checker-tool-title">Check your resume</h2>
    <p>Choose a file or paste text. Checks run on your device and your resume is not uploaded.</p>
    <form onSubmit={run}>
      <fieldset disabled={busy}>
        <label htmlFor="checker-file">Resume file · PDF, DOCX, TXT or MD, up to {MAX_FILE_MB} MB</label>
        <input id="checker-file" ref={fileInput} type="file" accept=".pdf,.docx,.txt,.md" onChange={e => selectFile(e.target.files?.[0] ?? null)} />
        <label htmlFor="checker-text">Or paste resume text</label>
        <textarea id="checker-text" rows={7} maxLength={100000} value={text} placeholder="Paste your resume here" onChange={e => {
          setText(e.target.value); setFile(null); clearResult();
          if (fileInput.current) fileInput.current.value = "";
        }} />
        <label htmlFor="checker-keywords">Job keywords <span>(optional, separated by commas)</span></label>
        <input id="checker-keywords" value={keywords} maxLength={1600} placeholder="e.g. project management, Excel" onChange={e => {setKeywords(e.target.value); clearResult();}} />
        <div className="checker-actions">
          <button className="ss-primary" type="submit">{busy ? "Checking…" : "Run 12 checks"}</button>
          <button className="ss-secondary" type="button" onClick={() => {reset(); setText(sample);}}>Try a sample</button>
          <button className="quiet-action" type="button" onClick={reset}>Clear</button>
        </div>
      </fieldset>
      {error && <p role="alert">{error}</p>}
    </form>
    {checks && <div className="checker-results" ref={result} tabIndex={-1}>
      <h3>Check results</h3>
      <p role="status">{count("pass")} passed · {count("review")} to review · {count("manual")} manual checks</p>
      <ol>{checks.map(c => <li key={c.title}>
        <strong>{c.title}</strong> <span className={"checker-state " + c.state}>{c.state === "pass" ? "Passed" : c.state === "review" ? "Review" : "Manual check"}</span>
        <p>{c.detail}</p>
        {c.state !== "pass" && ["Single-column layout", "Headers and footers", "Graphics and text boxes", "Plain-text reading order"].includes(c.title) &&
          <p><a href="/#tool">Convert a resume to a single-column DOCX</a> to simplify its layout. Review the result afterward.</p>}
        {c.state !== "pass" && c.title === "Standard section headings" &&
          <p><a href="/ats-resume-template/">See the ATS resume template</a> for example section headings.</p>}
      </li>)}</ol>
      <p><a href="/">Convert your resume to a single-column DOCX</a> or <a href="/ats-resume-template/">download a free template</a>.</p>
    </div>}
    <p className="checker-note">These are formatting and text checks. They cannot predict an employer's ATS decision. PDF and pasted text have limited layout evidence.</p>
  </section>;
}
