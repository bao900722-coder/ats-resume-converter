// The words the site's own code writes, in every language the site serves.
//
// Page copy lives in content/*.json. Everything else a visitor reads comes
// from here: a tool's labels, buttons, placeholders, progress and result
// states, error messages and their fixes, aria-labels, the header's and the
// footer's own words. A component never writes a sentence inline.
//
// How a page uses it: the page (a server component) knows its language
// (the resolved locale's code, or siteConfig.language) and passes
// `uiStringsFor(language)` to its "use client" tool as a prop; the tool
// renders `t.someKey`. This module imports nothing, so a client component
// that does import it ships only these strings, never lib/site-config.json.
// A new language is then a data change: add its entry below and its pages
// under /{code}/, and no component changes.
//
// The site's to write and extend: the starter ships it empty.

/** Every string the site's code uses, in the primary language. */
const primary = {
  skipToContent: "Skip to content",
  menuLabel: "Menu",

  // — the converter tool —
  dropTitle: "Drop your resume here",
  dropHint: "or choose a file",
  chooseFileButton: "Choose file",
  fileHint: "PDF or DOCX, up to 10 MB",
  orSeparator: "or",
  pasteToggle: "paste your resume text instead",
  pasteToggleBack: "Use a file instead",
  pasteLabel: "Your resume text",
  pastePlaceholder: "Paste the full text of your resume here…",
  pasteReady: "Text ready: convert it below",
  startNotReady: "Add a PDF or DOCX file, or paste your resume text",
  startReady: "Convert to ATS format",
  startChoose: "Add a resume to convert",
  workingTitle: "Converting your resume…",
  progressLabel: "Conversion progress",
  stageRead: "File read",
  stageStructure: "Re-setting to one column",
  stageBuild: "Building your DOCX",
  resultTitle: "Your ATS version",
  previewLabel: "Converted text",
  previewScrollHint: "Scroll for the full text; the DOCX carries all of it.",
  downloadDocx: "Download DOCX",
  resetAction: "Convert another file",
  warnColumns: "Two-column layout flattened into one reading order.",
  fileChosen: "Chosen file",
  emptyHint: "Your converted resume appears here.",
  privacyLine: "Your file never leaves this browser: free, no sign-up, unlimited.",
  errorTitle: "Couldn't convert this file",
  errUnsupported:
    "That file type can't be read. Choose a PDF or DOCX (an older .doc needs a save-as .docx first), or paste the text.",
  errScanned:
    "This PDF has no selectable text (it looks like a scan). Export a real PDF or DOCX from the app that made it, or paste the text.",
  errLocked: "This PDF is password-protected. Remove the password and try again, or paste the text.",
  errLarge: "This file is over {limit}. Pick a smaller file or paste the text instead.",
  errEmpty: "No readable text came out of that file. If it's a scan, re-export it, or paste the text instead.",
  errFailed:
    "Something went wrong while reading this file. It's still chosen below; try again, or paste the text instead.",
  retryAction: "Try again",
  rechooseAction: "Choose another file",

  // — the worked sample beside the tool —
  sampleBadge: "Sample",
  sampleTry: "Try this sample",
  beforeLabel: "What a parser receives",
  afterLabel: "What the converter returns",

  // — the contact form —
  contactEmailLabel: "Your email (for the reply)",
  contactMessageLabel: "Your message",
  contactSend: "Send the message",
  contactSending: "Sending…",
  contactEmailPlaceholder: "you@example.com",
  contactMessagePlaceholder: "What you did, what you expected, and the page or file it involves…",
  contactStored: "Message stored; we reply to {email}.",
  contactErrInvalid: "Check the message and the reply address, then send it again.",
  contactErrRate: "Too many messages just now; wait a minute and try again.",
  contactErrStorage: "The inbox is briefly unavailable and your message was not stored. Please try again in a moment.",
  contactErrNetwork: "The message did not leave your browser. Check your connection and send it again.",

  // — pricing —
  billingMonthly: "Monthly",
  billingYearly: "Yearly",
  comingSoon: "Sales open at launch; nothing to buy today.",
  pricingNotOnSale: "Not on sale today; pricing opens at launch.",
  legalTryCta: "Convert a resume now: free, no sign-up",
  faqTitle: "Frequently asked questions",

  // — the related-links line under a page's copy —
  moreOnSite: "More on this site:",

  // — the ATS template download (/ats-resume-template/) —
  templatePreviewLabel: "The template, as plain text",
  templateDownload: "Download template DOCX",
  templateCopy: "Copy the template text",
  templateCopied: "Copied. Paste it into the converter to make it yours.",
  templateCopyUnavailable: "This browser blocks copying: select the text above and copy it by hand.",
} satisfies Record<string, string>;

export type UiStringKey = keyof typeof primary;
export type UiStrings = Record<UiStringKey, string>;

/** Each secondary language, keyed by its locale code ("es", "pt"). Written
 * for that market, not translated word for word: its examples, units and
 * genres are the ones its visitors know. A key left out shows the primary
 * text, which QA reports on that locale's pages. */
const translations: Record<string, Partial<UiStrings>> = {};

/** The tool variants a page can ask for. The CV page reuses the converter
 * with CV wording; every other page gets the primary resume strings. */
export type UiStringVariant = "resume" | "cv";

const cvOverrides: Partial<UiStrings> = {
  dropTitle: "Drop your CV here",
  pasteToggle: "paste your CV text instead",
  pasteLabel: "Your CV text",
  pastePlaceholder: "Paste the full text of your CV here…",
  startNotReady: "Add a PDF or DOCX file, or paste your CV text",
  startChoose: "Add a CV to convert",
  workingTitle: "Converting your CV…",
  emptyHint: "Your converted CV appears here.",
  resetAction: "Convert another CV",
};

/** The strings of one language, the primary text filling any key it lacks. */
export function uiStringsFor(language: string, variant: UiStringVariant = "resume"): UiStrings {
  const code = (language || "").trim().toLowerCase();
  const own = translations[code] ?? translations[code.split("-")[0]] ?? {};
  return variant === "cv" ? ({ ...primary, ...own, ...cvOverrides } as UiStrings) : ({ ...primary, ...own } as UiStrings);
}

/** Fill "{name}" slots: formatMessage(t.toolErrorTooLarge, { limit: "50 MB" }). */
export function formatMessage(template: string, values: Record<string, string | number>): string {
  return template.replace(/\{(\w+)\}/g, (slot, name: string) => (name in values ? String(values[name]) : slot));
}

/** A number as this language writes it (1,234.5 or 1.234,5). */
export function formatNumber(value: number, language: string, options?: Intl.NumberFormatOptions): string {
  return new Intl.NumberFormat(language || "en", options).format(value);
}

/** A price in its own currency, as this language writes it (R$ 29,90, 9,99 €). */
export function formatPrice(amount: number, currency: string, language: string): string {
  return new Intl.NumberFormat(language || "en", { style: "currency", currency }).format(amount);
}
