import { unzipSync, strFromU8 } from "fflate";
import type { LayoutEvidence } from "./check";

// Inspect only document structure. Never render or upload XML from a file.
export async function inspectDocx(file: File): Promise<Partial<LayoutEvidence>> {
  let total = 0;
  const data = unzipSync(new Uint8Array(await file.arrayBuffer()), {filter(info) {
    if (!/^word\/(?:document\.xml|header\d*\.xml|footer\d*\.xml)$/.test(info.name)) return false;
    total += info.originalSize;
    if (info.originalSize > 8 * 1024 * 1024 || total > 16 * 1024 * 1024) throw Error("Document too large to inspect");
    return true;
  }});
  if (!data["word/document.xml"]) throw Error("Missing document");
  const xml = strFromU8(data["word/document.xml"]);
  const fonts = [...xml.matchAll(/<w:rFonts\b[^>]*\bw:(?:ascii|hAnsi)="([^"]+)"/g)].map(m=>m[1]);
  return {
    structureInspected: true,
    tables: /<w:tbl(?:\s|>)/.test(xml),
    columnsFlattened: /<w:cols\b[^>]*\bw:num="(?:[2-9]|\d{2,})"/.test(xml),
    textBoxes: /<w:txbxContent\b/.test(xml),
    graphics: /<w:(?:drawing|pict)\b/.test(xml),
    headersFooters: Object.keys(data).some(n=>/^word\/(?:header|footer)\d*\.xml$/.test(n)),
    fonts: [...new Set(fonts)].slice(0,30)
  };
}
