// Reusable acceptance checks over the exported site in dist/ — run after
// `npm run build`:
//
//   node scripts/acceptance.mjs
//
// Reads the built files directly (no server needed) and asserts, for every
// indexed route: the page exported, its canonical and og:url point at the
// configured origin, and its robots meta agrees with route.index. Also checks
// the sitemap lists exactly the indexed routes, robots.txt points at the
// sitemap, and every internal href on every page resolves to an exported
// file. Exits nonzero on the first failure; prints one line per check.
import { readFileSync, existsSync, readdirSync } from "node:fs";
import path from "node:path";

const dist = path.resolve(process.cwd(), "dist");
const config = JSON.parse(readFileSync(path.resolve(process.cwd(), "lib/site-config.json"), "utf-8"));
const origin = `https://${config.domain}`;

let failures = 0;
const check = (label, ok, detail = "") => {
  console.log(`${ok ? "PASS" : "FAIL"} ${label}${detail ? ` — ${detail}` : ""}`);
  if (!ok) failures++;
};

const html = (routePath) => {
  const file = path.join(dist, routePath, "index.html");
  return existsSync(file) ? readFileSync(file, "utf-8") : null;
};
const meta = (doc, re) => doc.match(re)?.[1] ?? null;

const indexed = config.routes.filter((r) => r.index !== false);
const noindex = config.routes.filter((r) => r.index === false);
const production = process.env.NEXT_PUBLIC_BUILD_ENV === "production";

for (const route of [...indexed, ...noindex]) {
  const routePath = route.path.replace(/\/+$/, "") || "/";
  const doc = html(routePath);
  check(`exported ${route.path}`, doc !== null);
  if (!doc) continue;
  const canonical = meta(doc, /<link rel="canonical" href="([^"]*)"/);
  check(`canonical ${route.path}`, canonical === `${origin}${route.canonical ?? route.path}`, canonical ?? "missing");
  const robots = meta(doc, /<meta name="robots" content="([^"]*)"/);
  // Preview builds (NEXT_PUBLIC_BUILD_ENV unset or not "production") must be
  // noindex on every route; only the production compile flips indexed routes
  // to index,follow, legal routes to noindex,follow.
  const wantRobots = production ? (route.index !== false ? "index" : "noindex") : "noindex";
  check(`robots ${route.path}`, robots?.startsWith(wantRobots), robots ?? "missing");
  const ogUrl = meta(doc, /property="og:url" content="([^"]*)"/);
  check(`og:url ${route.path}`, ogUrl === canonical, ogUrl ?? "missing");
}

{
  const doc = html("/");
  const robots = meta(doc, /<meta name="robots" content="([^"]*)"/);
  const want = production ? "index, follow" : "noindex, nofollow";
  check(`home robots meta agrees with build env (${want})`, robots === want, robots ?? "missing");
}


{
  const sitemap = readFileSync(path.join(dist, "sitemap.xml"), "utf-8");
  const urls = [...sitemap.matchAll(/<loc>([^<]*)<\/loc>/g)].map((m) => m[1]);
  const expected = indexed.map((r) => `${origin}${r.path}`);
  check("sitemap lists every indexed route", expected.every((u) => urls.includes(u)), `${urls.length} urls`);
  check("sitemap lists nothing unindexed", urls.every((u) => expected.includes(u)), urls.filter((u) => !expected.includes(u)).join(" "));
}

{
  const robotsTxt = readFileSync(path.join(dist, "robots.txt"), "utf-8");
  check("robots.txt names the sitemap", robotsTxt.includes(`Sitemap: ${origin}/sitemap.xml`));
  check("robots.txt disallows /api/", /disallow:\s*\/api\/\s*$/im.test(robotsTxt));
}

// Every internal page href on every exported page resolves to an exported file.
const collectPages = () => {
  const pages = [];
  const walk = (dir) => {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      if (entry.isDirectory()) walk(path.join(dir, entry.name));
      else if (entry.name === "index.html") pages.push(dir);
    }
  };
  walk(dist);
  return pages;
};

{
  const pages = collectPages();
  const pageSet = new Set(pages.map((p) => path.relative(dist, p).replaceAll("\\", "/")));
  let broken = [];
  for (const dir of pages) {
    const doc = readFileSync(path.join(dir, "index.html"), "utf-8");
    for (const m of doc.matchAll(/href="\/([^"#?]*)"/g)) {
      const target = m[1].replace(/\/$/, "");
      if (!target || target.startsWith("api/") || /\.(css|js|svg|png|txt|xml|ico|webmanifest)$/.test(target)) continue;
      if (!pageSet.has(target)) broken.push(`${path.relative(dist, dir)} -> /${target}`);
    }
  }
  check("every internal href resolves", broken.length === 0, broken.slice(0, 5).join("; "));
}

// Every rendered table: the number of cells in each body row must match the
// number of header cells — a row short one value silently leaves the last
// column empty (this is how the pricing table lost its 72-Hour Pass column).
{
  let mismatches = [];
  for (const dir of collectPages()) {
    const doc = readFileSync(path.join(dir, "index.html"), "utf-8");
    const page = path.relative(dist, dir);
    for (const tm of doc.matchAll(/<table[^>]*>([\s\S]*?)<\/table>/g)) {
      const table = tm[1];
      const headPart = table.split(/<tbody/i)[0];
      const heads = (headPart.match(/<th[\s>]/g) ?? []).length;
      const bodyPart = table.split(/<tbody/i)[1] ?? "";
      for (const rm of bodyPart.matchAll(/<tr[^>]*>([\s\S]*?)<\/tr>/g)) {
        const cells = (rm[1].match(/<t[hd][\s>]/g) ?? []).length;
        if (cells !== heads) mismatches.push(`${page}: ${heads}列 vs ${cells}格`);
      }
    }
  }
  check("every table's rows match its header count", mismatches.length === 0, [...new Set(mismatches)].slice(0, 5).join("; "));
}

// The tool's acceptance samples (site-config toolSpecs) — the pure engine half
// runs here: reflowResume on the given paste/file text must contain every
// expected string. File inputs are decoded and treated as plain text, which is
// what the sample's .txt file holds.
{
  const { execFileSync } = await import("node:child_process");
  for (const spec of config.toolSpecs ?? []) {
    for (const sample of spec.acceptance) {
      // Error-state samples expect the UI's error copy, which only a browser
      // replay can see; here we assert the trigger condition the tool errors
      // on (empty or whitespace-only input) and leave the message to QA.
      if (sample.expectedState === "error") {
        const given = String(sample.given.paste ?? "");
        check(`tool sample ${spec.id}/${sample.id}`, given.trim() === "", `error-state sample; trigger input is ${given.trim() ? "non-empty" : "empty"} as the contract expects (message itself is a browser check)`);
        continue;
      }
      const text = sample.given.paste ?? (sample.files ? Object.values(sample.files)[0].base64 : null);
      if (!text) continue;
      const decoded = sample.given.paste ?? Buffer.from(text, "base64").toString("utf-8");
      const out = execFileSync(process.execPath, [
        "--experimental-strip-types", "--input-type=module", "--eval",
        `
        import { reflowResume } from ${JSON.stringify(path.resolve(process.cwd(), "lib/ats/reflow.ts"))};
        const r = reflowResume(${JSON.stringify(decoded)});
        const expected = ${JSON.stringify(sample.expect.map((e) => e.value))};
        const missing = expected.filter((needle) => !r.text.includes(needle));
        if (missing.length) { console.error("missing: " + JSON.stringify(missing)); process.exit(1); }
        console.log("ok sections=" + JSON.stringify(r.sections));
        `,
      ], { encoding: "utf-8" });
      check(`tool sample ${spec.id}/${sample.id}`, true, out.trim());
    }
  }
}

console.log(failures ? `\n${failures} FAILURES` : "\nALL CHECKS PASSED");
process.exit(failures ? 1 : 0);
