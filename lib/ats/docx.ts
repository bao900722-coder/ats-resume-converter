// Builds the downloaded .docx: a minimal, valid OOXML package written by hand
// (three parts, zipped with fflate). Plain paragraphs only — no tables, no
// columns, no list numbering — because that is exactly what parses cleanly.
import { zipSync } from "fflate";
import type { Block } from "./reflow";

export function docxFilename(sourceName: string | null, fallback = "resume"): string {
  const base = (sourceName ?? fallback)
    .replace(/\.[^.]+$/, "")
    .replace(/[^\w.-]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);
  return `${base || "resume"}-ats.docx`;
}

const escXml = (s: string) =>
  s.replace(/[&<>"']/g, (c) => (c === "&" ? "&amp;" : c === "<" ? "&lt;" : c === ">" ? "&gt;" : c === '"' ? "&quot;" : "&apos;"));

export function buildDocx(blocks: Block[]): Uint8Array {
  const spacing = (before: number, after: number, indent = 0) =>
    `<w:pPr><w:spacing w:before="${before}" w:after="${after}" w:line="276" w:lineRule="auto"/>${
      indent ? `<w:ind w:left="${indent}"/>` : ""
    }</w:pPr>`;
  const run = (text: string, size: number, bold = false) =>
    `<w:r><w:rPr>${bold ? "<w:b/>" : ""}<w:color w:val="1E2830"/><w:sz w:val="${size}"/><w:szCs w:val="${size}"/></w:rPr><w:t xml:space="preserve">${escXml(
      text,
    )}</w:t></w:r>`;

  const paras: string[] = [];
  for (const block of blocks) {
    switch (block.kind) {
      case "name":
        paras.push(`<w:p>${spacing(0, 60)}${run(block.text, 30, true)}</w:p>`);
        break;
      case "contact":
        paras.push(`<w:p>${spacing(0, 40)}${run(block.text, 20)}</w:p>`);
        break;
      case "heading":
        paras.push(`<w:p>${spacing(200, 80)}${run(block.text, 22, true)}</w:p>`);
        break;
      case "bullet":
        paras.push(`<w:p>${spacing(0, 40, 216)}${run(block.text, 22)}</w:p>`);
        break;
      default:
        paras.push(`<w:p>${spacing(0, 60)}${run(block.text, 22)}</w:p>`);
    }
  }

  const document =
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
    `<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>${paras.join(
      "",
    )}<w:sectPr><w:pgSz w:w="12240" w:h="15840"/><w:pgMar w:top="1080" w:right="1080" w:bottom="1080" w:left="1080"/></w:sectPr></w:body></w:document>`;
  const contentTypes =
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
    `<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">` +
    `<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>` +
    `<Default Extension="xml" ContentType="application/xml"/>` +
    `<Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>` +
    `</Types>`;
  const rels =
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
    `<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">` +
    `<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/>` +
    `</Relationships>`;

  const enc = new TextEncoder();
  return zipSync(
    {
      "[Content_Types].xml": enc.encode(contentTypes),
      "_rels/.rels": enc.encode(rels),
      "word/document.xml": enc.encode(document),
    },
    { level: 6 },
  );
}
