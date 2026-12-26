// Reads a resume file on the visitor's device. A PDF's text layer is pulled
// with pdf.js, a DOCX with mammoth, plain text decoded directly. Nothing here
// touches the network: the bytes never leave the browser.

export type ExtractResult = { text: string; columnsFlattened: boolean; pages: number };

export type ExtractErrorCode = "unsupported_type" | "no_text_layer" | "locked_pdf" | "read_failed";

export class ExtractError extends Error {
  code: ExtractErrorCode;
  constructor(code: ExtractErrorCode, message?: string) {
    super(message ?? code);
    this.name = "ExtractError";
    this.code = code;
  }
}

export const MAX_FILE_MB = 10;

const WORKER_SRC = "/pdfjs/pdf.worker.min.mjs";
const CMAP_URL = "/pdfjs/cmaps/";
const FONTS_URL = "/pdfjs/standard_fonts/";
const WASM_URL = "/pdfjs/wasm/";

type FileKind = "pdf" | "docx" | "text";

export function fileKind(file: { name: string; type: string }): FileKind | null {
  const name = file.name.toLowerCase();
  const type = file.type;
  if (type === "application/pdf" || name.endsWith(".pdf")) return "pdf";
  if (name.endsWith(".docx") || type === "application/vnd.openxmlformats-officedocument.wordprocessingml.document") return "docx";
  if (name.endsWith(".doc") || type === "application/msword") return null; // legacy binary .doc: ask for a DOCX
  if (name.endsWith(".txt") || name.endsWith(".md") || type === "text/plain" || type === "text/markdown") return "text";
  return null;
}

export async function extractResume(file: File): Promise<ExtractResult> {
  const kind = fileKind(file);
  if (!kind) throw new ExtractError("unsupported_type");
  try {
    if (kind === "pdf") return await extractPdf(file);
    if (kind === "docx") return await extractDocx(file);
    return { text: await file.text(), columnsFlattened: false, pages: 0 };
  } catch (err) {
    if (err instanceof ExtractError) throw err;
    throw new ExtractError("read_failed", err instanceof Error ? err.message : undefined);
  }
}

type PItem = { s: string; x: number; y: number; w: number; h: number };

async function extractPdf(file: File): Promise<ExtractResult> {
  const pdfjs = await import("pdfjs-dist");
  pdfjs.GlobalWorkerOptions.workerSrc = WORKER_SRC;
  const data = new Uint8Array(await file.arrayBuffer());
  let doc;
  try {
    doc = await pdfjs.getDocument({
      data,
      cMapUrl: CMAP_URL,
      cMapPacked: true,
      standardFontDataUrl: FONTS_URL,
      wasmUrl: WASM_URL,
    }).promise;
  } catch (err) {
    const message = String((err as Error)?.message ?? err);
    if (/password|encrypt/i.test(message)) throw new ExtractError("locked_pdf", message);
    throw new ExtractError("read_failed", message);
  }
  const pageCount = doc.numPages;
  const pageTexts: string[] = [];
  let columnsFlattened = false;
  for (let p = 1; p <= pageCount; p++) {
    const page = await doc.getPage(p);
    const viewport = page.getViewport({ scale: 1 });
    const content = await page.getTextContent();
    const items: PItem[] = [];
    for (const raw of content.items as Array<{ str?: string; transform?: number[]; width?: number; height?: number }>) {
      if (!raw || typeof raw.str !== "string" || !raw.str.trim() || !raw.transform) continue;
      items.push({ s: raw.str, x: raw.transform[4], y: raw.transform[5], w: raw.width ?? 0, h: raw.height ?? 10 });
    }
    if (!items.length) {
      pageTexts.push("");
      continue;
    }
    items.sort((a, b) => b.y - a.y || a.x - b.x);
    const rows: PItem[][] = [];
    for (const item of items) {
      const row = rows.find((r) => Math.abs(r[0].y - item.y) <= Math.max(3, (r[0].h || 10) * 0.5));
      if (row) row.push(item);
      else rows.push([item]);
    }
    for (const row of rows) row.sort((a, b) => a.x - b.x);
    const joinRow = (row: PItem[]): string => {
      let out = "";
      let prevEnd = -1;
      for (const item of row) {
        if (prevEnd >= 0 && item.x - prevEnd > Math.max(1.2, (item.h || 10) * 0.22)) out += " ";
        out += item.s;
        prevEnd = item.x + item.w;
      }
      return out.replace(/\s+/g, " ").trim();
    };
    // A page is two-column when enough lines carry a wide gutter between a
    // left and a right run of items. Then read the left column to its end
    // before the right one — the reading order parsers expect.
    const multi = rows.filter((r) => r.length >= 2);
    const gutters = multi.filter((r) => r[r.length - 1].x - (r[0].x + r[0].w) > viewport.width * 0.16);
    const twoColumn = multi.length >= 3 && gutters.length >= Math.max(3, multi.length * 0.35);
    if (twoColumn) {
      columnsFlattened = true;
      const mid = viewport.width / 2;
      const left: string[] = [];
      const right: string[] = [];
      for (const row of rows) {
        const span = row[row.length - 1].x + row[row.length - 1].w - row[0].x;
        if (row.length < 2 || span > viewport.width * 0.55) {
          left.push(joinRow(row));
          continue;
        }
        const l = row.filter((it) => it.x + it.w / 2 < mid);
        const r = row.filter((it) => it.x + it.w / 2 >= mid);
        if (l.length) left.push(joinRow(l));
        if (r.length) right.push(joinRow(r));
      }
      pageTexts.push([...left, "", ...right].join("\n"));
    } else {
      pageTexts.push(rows.map(joinRow).join("\n"));
    }
  }
  await doc.destroy();
  const text = dropRunningHeads(pageTexts).join("\n").trim();
  if (!/\S/.test(text)) throw new ExtractError("no_text_layer");
  return { text, columnsFlattened, pages: pageCount };
}

// A header or footer that repeats on several pages is a running head, not
// content: drop it everywhere it repeats.
function dropRunningHeads(pages: string[]): string[] {
  const norm = (s: string) => s.toLowerCase().replace(/\s+/g, " ").trim();
  const split = pages.map((p) => p.split("\n"));
  if (split.length < 2) return pages;
  const countTop = new Map<string, number>();
  const countBottom = new Map<string, number>();
  const edges = (ls: string[]) => {
    const filled = ls.filter((l) => l.trim());
    return { top: filled[0] ?? "", bottom: filled[filled.length - 1] ?? "" };
  };
  for (const ls of split) {
    const { top, bottom } = edges(ls);
    if (top && top.length >= 4) countTop.set(norm(top), (countTop.get(norm(top)) ?? 0) + 1);
    if (bottom && bottom.length >= 4) countBottom.set(norm(bottom), (countBottom.get(norm(bottom)) ?? 0) + 1);
  }
  const dropTop = new Set([...countTop].filter(([, n]) => n >= 2).map(([k]) => k));
  const dropBottom = new Set([...countBottom].filter(([, n]) => n >= 2).map(([k]) => k));
  return split
    .map((ls) => {
      const filled = ls.map((l, i) => ({ l, i })).filter((x) => x.l.trim());
      if (filled.length < 2) return ls.join("\n");
      let arr = ls;
      const first = filled[0];
      if (dropTop.has(norm(first.l))) arr = arr.filter((_, i) => i !== first.i);
      const rest = arr.map((l, i) => ({ l, i })).filter((x) => x.l.trim());
      const last = rest[rest.length - 1];
      if (last && dropBottom.has(norm(last.l))) arr = arr.filter((_, i) => i !== last.i);
      return arr.join("\n");
    });
}

type MammothLike = { extractRawText(input: { arrayBuffer: ArrayBuffer }): Promise<{ value?: string }> };

async function extractDocx(file: File): Promise<ExtractResult> {
  const mod = (await import("mammoth/mammoth.browser.min.js")) as { default?: MammothLike } & MammothLike;
  const mammoth: MammothLike = mod.default ?? mod;
  const arrayBuffer = await file.arrayBuffer();
  const result = await mammoth.extractRawText({ arrayBuffer });
  return { text: String(result?.value ?? ""), columnsFlattened: false, pages: 0 };
}
