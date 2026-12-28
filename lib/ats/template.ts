// The ATS template the /ats-resume-template/ page offers: a fill-in skeleton
// written as plain resume text, run through the same reflowResume() +
// buildDocx() pipeline the converter runs — so the DOCX a visitor downloads is
// exactly what the tool would hand back for this text, and the page's preview
// is the engine's real output, not hand-drawn markup.
import { reflowResume } from "./reflow";

export const TEMPLATE_INPUT = `FIRSTNAME LASTNAME
City, ST · (555) 000-0000 · your.email@example.com · linkedin.com/in/yourname

SUMMARY
Two or three lines: your job title, your years of experience, and the one achievement you want read first. Write this section last, after the rest of the resume exists.

EXPERIENCE
Job Title · Company Name, City, ST · 2021 – Present
• Start each bullet with an action verb and end with a measurable result: cut, grew, led, shipped.
• Keep one achievement per bullet, with the number in the line: cut missed-item refunds 38% in one quarter.
• List 3–5 bullets for the last role, fewer for older ones.
Previous Job Title · Previous Company, City, ST · 2018 – 2021
• Older roles carry 1–3 bullets; the last ten years matter most to a parser and a recruiter.

EDUCATION
Degree Name · School Name, City, ST · 2018

SKILLS
Skill one · Skill two · Skill three · Skill four · Skill five

CERTIFICATIONS
Certification Name · Issuing Organization · 2022`;

export const templateResult = reflowResume(TEMPLATE_INPUT);
