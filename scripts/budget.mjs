/**
 * Weight budget: bytes a page needs, following the real import graph from an entry module.
 * Run: node scripts/budget.mjs   (prints JSON; exits 1 when over budget)
 */
import { readFileSync, existsSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { gzipSync } from 'node:zlib';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const PKG = { '@einoder/system': 'packages/system/src/index.js', '@einoder/ui': 'packages/ui/src/index.js', '@einoder/tokens': 'packages/tokens/src/index.js' };

// Font measured 16 Dec: Fira Mono latin woff2, weights 400 and 700 (16.2 KB each, already compressed).
export const FONT_BYTES = 2 * 16_200;
// Ceilings set 17 Dec from the first measurement, so weight can only go down from here.
export const BUDGET = Object.freeze({ page: 64_000, tool: 72_000 });

/** Every module reachable from the entries (static imports only). */
export function graph(entries) {
  const seen = new Set();
  const walk = (file) => {
    if (seen.has(file) || !existsSync(file)) return;
    seen.add(file);
    const src = readFileSync(file, 'utf8');
    for (const [, spec] of src.matchAll(/(?:^|\n)\s*(?:import|export)\s[^'"]*?from\s+['"]([^'"]+)['"]/g)) {
      if (spec.startsWith('.')) walk(resolve(dirname(file), spec));
      else if (PKG[spec]) walk(resolve(root, PKG[spec]));
      else if (spec.startsWith('@einoder/system/')) walk(resolve(root, 'packages/system/src', spec.slice('@einoder/system/'.length)));
    }
  };
  entries.forEach((e) => walk(resolve(root, e)));
  return [...seen];
}

export function weigh(files) {
  const all = Buffer.concat(files.map((f) => readFileSync(f)));
  return { files: files.length, raw: all.length, gzip: gzipSync(all, { level: 9 }).length };
}

const KINDS = {
  page: { entry: 'packages/ui/src/system/LayoutView.js', css: ['packages/tokens/src/tokens.css', 'packages/ui/src/css/layout.css'] },
  tool: { entry: 'packages/ui/src/system/ToolShell.js', css: ['packages/tokens/src/tokens.css', 'packages/ui/src/css/tool.css'] },
};

/** Gzip bytes of JS, CSS and font a page of this kind loads, against its ceiling. */
export function pageWeight(kind = 'page') {
  const k = KINDS[kind];
  const js = weigh(graph([k.entry]));
  const css = weigh(k.css.map((f) => resolve(root, f)));
  const total = js.gzip + css.gzip + FONT_BYTES;
  return { js, css, font: FONT_BYTES, total, budget: BUDGET[kind], within: total <= BUDGET[kind] };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const r = { page: pageWeight('page'), tool: pageWeight('tool') };
  console.log(JSON.stringify(r, null, 2));
  process.exit(r.page.within && r.tool.within ? 0 : 1);
}
