// The free conversion's engine: raw resume text in, a clean single-column
// ATS resume out. Pure TypeScript with no DOM or Node dependency, so the same
// code runs in the browser (the tool), in the test scripts, and to build the
// page's worked sample at build time.

export type BlockKind = "name" | "contact" | "heading" | "bullet" | "body";
export type Block = { kind: BlockKind; text: string };

export type ReflowResult = {
  /** Typed blocks, in reading order — the DOCX builder's input. */
  blocks: Block[];
  /** The same content as plain single-column text (the preview and the .txt view). */
  text: string;
  /** Canonical section headings the output carries, in order. */
  sections: string[];
  /** Short machine codes for what the conversion had to repair. */
  warnings: string[];
};

export type ReflowOptions = { columnsFlattened?: boolean };

// Variant headings a parser meets in the wild, mapped to the one canonical
// heading the output uses. "" means "this is really contact information".
// Case-insensitive: extraction gives back whatever case the file set
// ("Profile", "EDUCATION", "Work Experience" are all the same heading).
const HEADINGS: Array<[RegExp, string]> = [
  [/^(?:contact|contact information|contact details|contact info)$/i, ""],
  [/^(?:summary|professional summary|profile|professional profile|career summary|about me|about|overview)$/i, "SUMMARY"],
  [/^(?:objective|career objective|professional objective|objective statement)$/i, "SUMMARY"],
  [/^(?:experience|work experience|professional experience|employment|employment history|work history|career history|relevant experience|teaching experience|research experience|academic experience)$/i, "EXPERIENCE"],
  [/^(?:education|academic background|education (?:&|and) training|academic history)$/i, "EDUCATION"],
  [/^(?:skills|technical skills|key skills|core skills|skills (?:&|and) tools|competencies|core competencies|technical competencies|technologies|tech stack)$/i, "SKILLS"],
  [/^(?:certifications?|certificates?|licen[cs]es?|certifications (?:&|and) licen[cs]es?)$/i, "CERTIFICATIONS"],
  [/^(?:awards?|honou?rs?|achievements?|awards (?:&|and) honou?rs?)$/i, "AWARDS"],
  [/^(?:projects?|selected projects|key projects|notable projects)$/i, "PROJECTS"],
  [/^(?:publications?|papers|selected publications)$/i, "PUBLICATIONS"],
  [/^(?:languages?|language skills)$/i, "LANGUAGES"],
  [/^(?:volunteer experience|volunteering|volunteer work|volunteer history|community involvement)$/i, "VOLUNTEER EXPERIENCE"],
  [/^(?:interests|hobbies|interests (?:&|and) activities)$/i, "INTERESTS"],
  [/^(?:activities|affiliations|professional affiliations|memberships|professional memberships)$/i, "ACTIVITIES"],
  [/^(?:courses?|coursework|relevant courses|training|professional development)$/i, "COURSES"],
  [/^(?:references?|referees)$/i, "REFERENCES"],
];

// An unknown ALL-CAPS line only counts as a heading when it names the kind of
// content sections carry ("RELEVANT EXPERIENCE", "OPEN SOURCE PROJECTS") —
// this keeps employer names written in caps from becoming headings.
const GENERIC_CAPS =
  /(SUMMARY|EXPERIENCE|EDUCATION|SKILLS|HISTORY|BACKGROUND|PROFILE|COMPETENC|CERTIFICATIONS?|AWARDS?|PROJECTS?|REFERENCES?|ACTIVITIES|INTERESTS|VOLUNTEER|PUBLICATIONS?|LANGUAGES?|COURSES?|TRAINING|AFFILIATIONS?|MEMBERSHIPS?)/;

const BULLET_MARK = /^[\u2022\u2023\u25aa\u25a0\u25cf\u25e6\u00b7\u2043\u2219*\u2731\u2732\u2013\u2014-]\s+/;
const RULE_LINE = /^[\s\u2022\u00b7*\-–—_=~|]+$/;
const NOISE_LINE = /^(?:page\s*\d+(?:\s*(?:of|\/)\s*\d+)?|continued|cont'd|\(cont'?d\)|\(continued\))$/i;
const CONTACTISH =
  /@|https?:\/\/|\b\d{3}[-. ]\d{3}[-. ]\d{4}\b|\b\d{10}\b|linkedin\.com|github\.com|\b\d{1,5}\s+[A-Z][a-z]+\s+(?:st|ave|rd|dr|blvd|ln|way)\b/i;

function looksLikeName(line: string): boolean {
  if (CONTACTISH.test(line)) return false;
  if (/\d/.test(line)) return false;
  const wordCount = line.split(/\s+/).length;
  return wordCount >= 1 && wordCount <= 4 && line.length <= 40 && /[A-Za-z]/.test(line);
}

/** Returns the canonical heading for a line, or null when it is content. */
function headingOf(line: string, inBody: boolean): string | null {
  const bare = line.replace(/[:：]\s*$/, "").trim();
  if (!bare || bare.length > 48 || BULLET_MARK.test(line)) return null;
  for (const [pattern, canon] of HEADINGS) if (pattern.test(bare)) return canon;
  if (
    inBody &&
    /^[A-Z0-9][A-Z0-9 &'/,.()\-]+$/.test(bare) &&
    GENERIC_CAPS.test(bare) &&
    !/\d/.test(bare) &&
    !CONTACTISH.test(bare)
  ) {
    return bare;
  }
  return null;
}

function normalizeLines(raw: string): string[] {
  const source = raw
    .replace(/\r\n?/g, "\n")
    .replace(/\u00a0/g, " ")
    .replace(/[\f\v]/g, "\n")
    .replace(/\t/g, " ");
  const out: string[] = [];
  for (const original of source.split("\n")) {
    let line = original.replace(/[ ]{2,}/g, " ").trim();
    // Table borders and sidebar rules leak into extracted text as pipes.
    line = line.replace(/^[|]+\s*/, "").replace(/\s*[|]+$/, "").trim();
    if (!line || RULE_LINE.test(line) || NOISE_LINE.test(line)) continue;
    const prev = out[out.length - 1];
    // A word wrapped across a PDF line break: put it back together.
    if (prev && /[a-z]-$/.test(prev) && /^[a-z]/.test(line)) {
      out[out.length - 1] = prev.slice(0, -1) + line;
      continue;
    }
    out.push(line);
  }
  return out;
}

export function reflowResume(raw: string, options: ReflowOptions = {}): ReflowResult {
  const warnings: string[] = [];
  if (options.columnsFlattened) warnings.push("two-column");

  const lines = normalizeLines(raw);
  const blocks: Block[] = [];
  const sections: string[] = [];

  let firstHeading = -1;
  for (let i = 0; i < lines.length; i++) {
    if (headingOf(lines[i], false) !== null) {
      firstHeading = i;
      break;
    }
  }

  const headerEnd = firstHeading === -1 ? lines.length : firstHeading;
  let nameTaken = false;
  const contactTail: Block[] = [];
  for (let i = 0; i < headerEnd; i++) {
    const line = lines[i];
    if (!nameTaken && looksLikeName(line)) {
      nameTaken = true;
      blocks.push({ kind: "name", text: line });
    } else if (CONTACTISH.test(line) || firstHeading !== -1 || line.split(/\s+/).length <= 5) {
      blocks.push({ kind: "contact", text: line });
    } else {
      blocks.push({ kind: "body", text: line });
    }
  }

  // Sections in the document's own order; a "Contact" heading folds its lines
  // into the header block, where parsers expect them.
  let current: { canon: string; blocks: Block[] } | null = null;
  let sink: Block[] | null = null;
  const flush = () => {
    if (current && current.blocks.length) {
      blocks.push({ kind: "heading", text: current.canon });
      for (const block of current.blocks) blocks.push(block);
      sections.push(current.canon);
    }
    current = null;
  };
  for (let i = headerEnd; i < lines.length; i++) {
    const canon = headingOf(lines[i], true);
    if (canon !== null) {
      flush();
      if (canon === "") {
        sink = contactTail;
        current = null;
      } else {
        sink = null;
        current = { canon, blocks: [] };
      }
      continue;
    }
    const bullet = BULLET_MARK.test(lines[i]);
    const text = bullet ? "\u2022 " + lines[i].replace(BULLET_MARK, "").trim() : lines[i];
    const block: Block = { kind: bullet ? "bullet" : "body", text };
    if (sink) sink.push(block);
    else if (current) current.blocks.push(block);
    else blocks.push(block);
  }
  flush();

  // Plain-text view: the same blocks with a blank line before each heading.
  const parts: string[] = [];
  let prevKind: BlockKind | null = null;
  for (const block of blocks) {
    if (block.kind === "heading" && prevKind && prevKind !== "heading") parts.push("");
    parts.push(block.text);
    prevKind = block.kind;
  }
  if (contactTail.length && parts.length) {
    // contactTail blocks were pushed after header blocks already — they stay
    // in place in `blocks`; nothing to do for the text view here.
  }

  return { blocks, text: parts.join("\n"), sections, warnings };
}
