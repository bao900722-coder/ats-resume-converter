// Local, explainable formatting checks. These are heuristics, not an ATS score.
export type CheckState = "pass" | "review" | "manual";
export type Check = { title: string; state: CheckState; detail: string };
export type LayoutEvidence = {
  kind: "pdf" | "docx" | "text" | "paste";
  structureInspected?: boolean;
  columnsFlattened?: boolean;
  tables?: boolean;
  textBoxes?: boolean;
  headersFooters?: boolean;
  graphics?: boolean;
  fonts?: string[];
};

const heading = /^(?:professional\s+|work\s+|employment\s+|technical\s+|core\s+|academic\s+)?(experience|history|education|skills|competencies|summary|profile|projects|certifications|publications|languages)\s*:?\s*$/i;
const year = /\b(?:19|20)\d{2}\b/g;
const commonFonts = /^(?:arial|calibri|aptos|times new roman|cambria|georgia|helvetica|verdana|tahoma|trebuchet ms|courier new|consolas|segoe ui)$/i;

export function checkResume(raw: string, evidence: LayoutEvidence, keywords = ""): Check[] {
  const lines = raw.replace(/\r\n?/g, "\n").split("\n").map(x => x.trim()).filter(Boolean);
  const text = lines.join("\n");
  const out: Check[] = [];
  const add = (title: string, state: CheckState, detail: string) => out.push({title,state,detail});
  const structured = evidence.kind === "docx" && evidence.structureInspected === true;
  add("Readable text", text.length >= 40 && !/[\uFFFD\u0000]/.test(text) ? "pass" : "review",
    text.length < 40 ? "Very little text was extracted. Check that the file contains selectable text." :
    /[\uFFFD\u0000]/.test(text) ? "Unrecognized characters were found. Export the document again and inspect the text." :
    "Text was extracted successfully. Compare it with your original for missing content.");
  const layoutIssue = evidence.columnsFlattened || evidence.tables || evidence.textBoxes;
  add("Single-column layout", layoutIssue ? "review" : structured ? "pass" : "manual",
    layoutIssue ? "Possible columns, tables or text boxes were detected. Move important content into a single column." :
    structured ? "No tables or text boxes were detected in the document body. Check visual columns in Word too." :
    "Inspect the original for columns, tables and text boxes. Plain text cannot reliably reveal the layout.");
  const headings = lines.filter(l => heading.test(l)).map(l => l.replace(/:$/,"").toLowerCase());
  add("Standard section headings", headings.length >= 2 ? "pass" : "review",
    headings.length >= 2 ? "Multiple familiar headings were found. Keep headings such as Experience, Education and Skills." :
    "Few standard headings were found. Use clear headings such as Experience, Education and Skills.");
  const email = /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i.test(text);
  const phone = /(?:\+?\d[\d ().-]{7,}\d)/.test(text);
  add("Contact information", email && phone ? "pass" : "review",
    email && phone ? "An email address and a phone-like number were found. Verify they are correct." :
    "Check that your email and preferred phone number are present as selectable text.");
  const dates = text.match(year) || [];
  const monthYear = /\b(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:tember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\s+(?:19|20)\d{2}\b/gi;
  const numericDate = /\b(?:0?[1-9]|1[0-2])[/-](?:19|20)\d{2}\b/g;
  const hasMonth = monthYear.test(text);
  monthYear.lastIndex = 0;
  const withoutMonths = text.replace(monthYear, "");
  const hasNumeric = numericDate.test(withoutMonths);
  numericDate.lastIndex = 0;
  const hasYear = /\b(?:19|20)\d{2}\b/.test(withoutMonths.replace(numericDate, ""));
  const styles = [hasMonth, hasNumeric, hasYear].filter(Boolean).length;
  add("Dates and consistency", dates.length < 2 || styles > 1 ? "review" : "pass",
    dates.length < 2 ? "Add clear dates to roles and education entries where relevant." :
    styles > 1 ? "Several date patterns may be present. Check that role and education dates use a consistent style." :
    "Year markers were found. Verify each entry has the dates it needs.");
  let section = "", last: number | null = null, reversed = false, entries = 0;
  for (const line of lines) {
    if (heading.test(line)) { section = line; last = null; continue; }
    if (!/experience|history|education/i.test(section)) continue;
    const match = line.match(/\b(?:19|20)\d{2}\b/);
    if (!match) continue;
    const n = Number(match[0]); entries++;
    if (last !== null && n > last) reversed = true;
    last = n;
  }
  add("Recent entries first", reversed ? "review" : entries >= 2 ? "pass" : "manual",
    reversed ? "Some years appear out of descending order. Review role and education dates." :
    entries >= 2 ? "Detected years appear in descending order within recognized sections. Verify the actual entries." :
    "Check that the newest role and degree appear first in their respective sections.");
  add("Headers and footers", structured ? evidence.headersFooters ? "review" : "pass" : "manual",
    structured ? evidence.headersFooters ? "A Word header or footer was found. Keep essential contact details in the document body." :
    "No Word header or footer files were detected." : "Check the original document for important information in headers or footers.");
  add("Graphics and text boxes", structured ? evidence.graphics || evidence.textBoxes ? "review" : "pass" : "manual",
    structured ? evidence.graphics || evidence.textBoxes ? "Images or text boxes were detected. Keep important information as ordinary text." :
    "No embedded drawings or text boxes were detected in the document body." :
    "Check for icons, charts or images carrying unique information. Replace them with text.");
  const terms = [...new Set(keywords.split(/[,;\n]/).map(x => x.trim()).filter(Boolean))].slice(0,20).filter(x=>x.length<=80);
  const lower = text.toLocaleLowerCase();
  const containsTerm = (term: string) => {
    const needle = term.toLocaleLowerCase();
    let at = lower.indexOf(needle);
    while (at >= 0) {
      const before = lower[at - 1] || "", after = lower[at + needle.length] || "";
      if (!(/[a-z0-9]/i.test(needle[0]) && /[a-z0-9]/i.test(before)) &&
          !(/[a-z0-9]/i.test(needle[needle.length - 1]) && /[a-z0-9]/i.test(after))) return true;
      at = lower.indexOf(needle, at + 1);
    }
    return false;
  };
  const missing = terms.filter(term => !containsTerm(term));
  add("Job keywords", !terms.length ? "manual" : missing.length ? "review" : "pass",
    !terms.length ? "Optionally enter up to 20 job keywords to compare against your resume." :
    missing.length ? "Some supplied keywords were not found: " + missing.join(", ") + ". Include only skills you genuinely have." :
    "All supplied keywords appear in the extracted text. Check that they are used in context.");
  const unusual = (evidence.fonts || []).filter(f => !commonFonts.test(f));
  const oddChars = /[\uE000-\uF8FF\uFFFD]/.test(text);
  add("Fonts and characters", oddChars || unusual.length ? "review" : structured && evidence.fonts?.length ? "pass" : "manual",
    oddChars ? "Private-use or replacement characters were found. Replace decorative symbols with plain text." :
    unusual.length ? "Some fonts are less common. Check that the text copies correctly or use a common font." :
    structured && evidence.fonts?.length ? "The detected fonts are common. Check the exported text for readability." :
    "Use a readable font and verify that special characters copy correctly.");
  add("File format", evidence.kind === "docx" || evidence.kind === "pdf" ? "pass" : "manual",
    evidence.kind === "docx" ? "DOCX is a commonly accepted format. Follow the employer's instructions." :
    evidence.kind === "pdf" ? "A PDF text layer was readable. Confirm the employer accepts PDF." :
    "Save the final version in the format requested by the employer, often DOCX or text-based PDF.");
  const separators = lines.filter(l => (l.match(/\|/g) || []).length >= 2).length;
  add("Plain-text reading order", separators || oddChars ? "review" : "manual",
    separators ? "Some lines contain repeated separators. Copy the document into a text editor and check the reading order." :
    "Compare the extracted text with the original. Confirm sections and bullets appear in the intended order.");
  return out;
}
