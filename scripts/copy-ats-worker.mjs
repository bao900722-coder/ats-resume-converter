// Copies the pdf.js worker into public/ so the tool can point workerSrc at a
// same-origin file (runs after the platform's copy-pdf-assets.mjs in prebuild).
import { copyFileSync, mkdirSync, existsSync } from "node:fs";
import { join } from "node:path";

const source = join("node_modules", "pdfjs-dist", "build", "pdf.worker.min.mjs");
const outDir = join("public", "pdfjs");
const target = join(outDir, "pdf.worker.min.mjs");
if (!existsSync(source)) {
  console.error("[copy-ats-worker] missing " + source + " — install pdfjs-dist first");
  process.exit(1);
}
mkdirSync(outDir, { recursive: true });
copyFileSync(source, target);
console.log("[copy-ats-worker] pdf.worker.min.mjs -> public/pdfjs/");
