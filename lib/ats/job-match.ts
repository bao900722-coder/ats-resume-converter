// A transparent vocabulary for extracting common skills from a job description.
// Users can edit the extracted terms before comparing their resume.
const SKILLS = [
  "project management", "program management", "product management", "stakeholder management",
  "risk management", "change management", "process improvement", "quality assurance",
  "data analysis", "data analytics", "data visualization", "data modeling", "business analysis",
  "machine learning", "deep learning", "natural language processing", "artificial intelligence",
  "customer service", "customer success", "sales operations", "account management",
  "financial analysis", "financial reporting", "financial modeling", "budget management",
  "technical writing", "content strategy", "content marketing", "digital marketing",
  "search engine optimization", "social media", "email marketing", "user research",
  "user experience", "user interface", "interaction design", "accessibility",
  "agile", "scrum", "kanban", "leadership", "communication", "collaboration",
  "negotiation", "mentoring", "recruiting", "training", "scheduling",
  "Excel", "Google Sheets", "PowerPoint", "Google Workspace", "Microsoft Office",
  "SQL", "Python", "JavaScript", "TypeScript", "Java", "C++", "C#", ".NET",
  "React", "Node.js", "HTML", "CSS", "Git", "Docker", "Kubernetes",
  "AWS", "Azure", "Google Cloud", "Terraform", "CI/CD", "REST API",
  "PostgreSQL", "MySQL", "MongoDB", "Tableau", "Power BI", "Looker",
  "Salesforce", "HubSpot", "Jira", "Figma", "SAP", "CRM", "ERP",
  "CPA", "PMP", "CFA", "CPA certification", "Scrum Master"
];

function normalize(text: string): string {
  return text.normalize("NFKC").toLocaleLowerCase("en-US").replace(/\s+/g, " ").trim();
}

export function containsPhrase(text: string, phrase: string): boolean {
  const haystack = normalize(text);
  const needle = normalize(phrase);
  if (!needle) return false;
  let index = haystack.indexOf(needle);
  while (index >= 0) {
    const before = haystack[index - 1] || "";
    const after = haystack[index + needle.length] || "";
    const word = /[\p{L}\p{N}_]/u;
    if ((!before || !word.test(before)) && (!after || !word.test(after))) return true;
    index = haystack.indexOf(needle, index + 1);
  }
  return false;
}

export function suggestSkills(description: string): string[] {
  return SKILLS.filter(skill => containsPhrase(description, skill)).slice(0, 35);
}

export function parseSkills(input: string): string[] {
  const seen = new Set<string>();
  return input.split(/[,;\n]/).map(s => s.trim()).filter(s => {
    const key = normalize(s);
    if (!key || key.length > 80 || seen.has(key)) return false;
    seen.add(key);
    return true;
  }).slice(0, 35);
}
