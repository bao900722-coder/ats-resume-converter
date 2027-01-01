"use client";

import { useRef, useState, type FormEvent } from "react";
import { extractResume, fileKind, MAX_FILE_MB } from "@/lib/ats/extract";
import { containsPhrase, parseSkills, suggestSkills } from "@/lib/ats/job-match";

type Match = { found: string[]; missing: string[] };

export function ResumeJobMatch() {
  const [job, setJob] = useState("");
  const [resume, setResume] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [skills, setSkills] = useState("");
  const [prepared, setPrepared] = useState(false);
  const [match, setMatch] = useState<Match | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);
  const result = useRef<HTMLDivElement>(null);
  const running = useRef(false);

  function clearResult() { setMatch(null); setError(""); }
  function suggest() {
    clearResult();
    if (!job.trim()) { setError("Paste a job description first."); return; }
    const terms = suggestSkills(job);
    setSkills(terms.join(", "));
    setPrepared(true);
    if (!terms.length) setError("No terms from the built-in vocabulary were found. Add relevant skills from the posting below.");
  }
  function reset() {
    setJob(""); setResume(""); setFile(null); setSkills(""); setPrepared(false); clearResult();
    if (fileInput.current) fileInput.current.value = "";
  }
  async function compare(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (running.current) return;
    clearResult();
    if (!job.trim()) { setError("Paste a job description first."); return; }
    if (!prepared) { suggest(); return; }
    const terms = parseSkills(skills);
    if (!terms.length) { setError("Add at least one skill to compare."); return; }
    if (!file && !resume.trim()) { setError("Choose a resume file or paste resume text."); return; }
    if (file && (file.size > MAX_FILE_MB * 1024 * 1024 || !fileKind(file))) {
      setError("Choose a supported file under " + MAX_FILE_MB + " MB."); return;
    }
    running.current = true; setBusy(true);
    try {
      const text = file ? (await extractResume(file)).text : resume;
      if (!text.trim()) { setError("No readable text was found. Use a text-based PDF, DOCX or pasted text."); return; }
      const found = terms.filter(term => containsPhrase(text, term));
      const missing = terms.filter(term => !containsPhrase(text, term));
      setMatch({ found, missing });
      requestAnimationFrame(() => result.current?.focus());
    } catch {
      setError("The resume could not be read. Try an unlocked, text-based PDF or DOCX, or paste the text.");
    } finally { running.current = false; setBusy(false); }
  }
  return <section className="resume-checker" data-clarity-mask="true" aria-labelledby="job-match-title">
    <h2 id="job-match-title">Compare your resume with a job</h2>
    <p>Paste the posting, review the suggested terms, then compare them with your resume. Both stay in your browser.</p>
    <form onSubmit={compare}>
      <fieldset disabled={busy}>
        <label htmlFor="job-description">Job description</label>
        <textarea id="job-description" rows={8} maxLength={30000} value={job} placeholder="Paste the full job posting here" onChange={e => {
          setJob(e.target.value); setPrepared(false); setSkills(""); clearResult();
        }} />
        <button type="button" className="ss-secondary" onClick={suggest}>Suggest keywords</button>
        {prepared && <>
          <label htmlFor="job-skills">Keywords to compare</label>
          <textarea id="job-skills" rows={3} maxLength={3000} value={skills} placeholder="e.g. project management, Excel, SQL" onChange={e => {setSkills(e.target.value); clearResult();}} />
          <p className="checker-note">Edit the suggestions or add terms from the posting. Separate up to 35 terms with commas.</p>
        </>}
        <label htmlFor="job-resume-file">Resume file · PDF, DOCX, TXT or MD, up to {MAX_FILE_MB} MB</label>
        <input id="job-resume-file" ref={fileInput} type="file" accept=".pdf,.docx,.txt,.md" onChange={e => {
          const next = e.target.files?.[0] ?? null; setFile(next); if (next) setResume(""); clearResult();
        }} />
        <label htmlFor="job-resume-text">Or paste resume text</label>
        <textarea id="job-resume-text" rows={7} maxLength={100000} value={resume} placeholder="Paste your resume here" onChange={e => {
          setResume(e.target.value); setFile(null); if (fileInput.current) fileInput.current.value = ""; clearResult();
        }} />
        <div className="checker-actions">
          <button className="ss-primary" type="submit">{busy ? "Comparing…" : prepared ? "Compare keywords" : "Suggest keywords"}</button>
          <button className="quiet-action" type="button" onClick={reset}>Clear</button>
        </div>
      </fieldset>
      {error && <p role="alert">{error}</p>}
    </form>
    {match && <div className="checker-results" ref={result} tabIndex={-1}>
      <h3>Keyword comparison</h3>
      <p role="status">{match.found.length} of {match.found.length + match.missing.length} selected terms found in your resume.</p>
      <h4>Found in your resume</h4>
      {match.found.length ? <ul>{match.found.map(term => <li key={term}>{term}</li>)}</ul> : <p>No selected terms found.</p>}
      <h4>Not found in your resume</h4>
      {match.missing.length ? <ul>{match.missing.map(term => <li key={term}>{term}</li>)}</ul> : <p>All selected terms were found.</p>}
      <p>Review missing terms in context. Add them only when they accurately describe your experience.</p>
    </div>}
    <p className="checker-note">Suggestions use a limited list of common skills. Matching checks text phrases and does not predict a hiring decision.</p>
  </section>;
}
