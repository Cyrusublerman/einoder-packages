/**
 * audit-source — measures a front-end source tree against the Design Law without running it.
 *   node scripts/audit-source.mjs <dir> [--f 14] [--json] [--tokens tokens.css,base.css]
 * Counts what can be read from source: inline styles, off-grid px, raw palette colours,
 * font sizes, right-hand dividers, radius/shadow/gradient, prohibited glyphs, window globals.
 * Live pages are measured by @einoder/ui DomProbe; this is the before-you-render half.
 */
import { readdir, readFile } from 'node:fs/promises';
import { join, relative, extname, basename } from 'node:path';
import { Scale, glyphs } from '../packages/system/src/index.js';

const args = process.argv.slice(2);
const dir = args.find((a) => !a.startsWith('--')) ?? '.';
const f = Number(args[args.indexOf('--f') + 1]) || 14;
const asJson = args.includes('--json');
const tokenFiles = new Set((args.includes('--tokens') ? args[args.indexOf('--tokens') + 1] : 'tokens.css,base.css').split(','));
const scale = new Scale(f);
const SKIP = new Set(['node_modules', 'dist', '.git', 'vendor', 'lib', 'libs']);

async function walk(d, acc = []) {
  for (const e of await readdir(d, { withFileTypes: true })) {
    if (SKIP.has(e.name) || e.name.startsWith('.')) continue;
    const p = join(d, e.name);
    if (e.isDirectory()) await walk(p, acc);
    else if (['.js', '.mjs', '.css'].includes(extname(e.name)) && !/\.min\.|\.test\./.test(e.name)) acc.push(p);
  }
  return acc;
}

const METRICS = {
  inlineStyle: { re: /\.style\.(cssText\s*=|[a-zA-Z]+\s*=(?!=))|\.style\.setProperty\(/g, js: true, label: 'inline style writes' },
  rawPaletteCss: { re: /var\(--vga-[a-z]+\)|#[0-9a-fA-F]{6}\b|#[0-9a-fA-F]{3}\b|rgba?\(/g, css: true, label: 'raw colours in CSS (not role tokens)' },
  rawPaletteJs: { re: /var\(--vga-[a-z]+\)/g, js: true, label: 'raw palette vars in JS (not role tokens)' },
  borderRight: { re: /border-?[rR]ight\s*:/g, label: 'border-right dividers' },
  radiusShadowGradient: { re: /border-?[rR]adius\s*:\s*(?!0[;'"\s])[^;'"]+|box-?[sS]hadow\s*:\s*(?!none)[^;'"]+|gradient\(/g, label: 'radius / shadow / gradient' },
  windowGlobals: { re: /window\.(MathematicalFoundation|ResizeManager|debugLog|ComponentLibrary)\b/g, js: true, label: 'window globals' },
  letterSpacing: { re: /letter-?[sS]pacing\s*:/g, label: 'letter-spacing' },
};

const files = await walk(dir);
const totals = Object.fromEntries(Object.keys(METRICS).map((k) => [k, 0]));
const perFile = [];
let offGridPx = 0; let pxTotal = 0;
const fontSizes = new Map();
const glyphHits = new Map();

for (const file of files) {
  const src = await readFile(file, 'utf8');
  const isJs = extname(file) !== '.css';
  const isTokenFile = tokenFiles.has(basename(file));
  const row = { file: relative(dir, file), lines: src.split('\n').length };
  for (const [k, m] of Object.entries(METRICS)) {
    if (m.js && !isJs) continue;
    if (m.css && isJs) continue;
    if (k.startsWith('rawPalette') && isTokenFile) continue;
    const n = (src.match(m.re) ?? []).length;
    row[k] = n;
    totals[k] += n;
  }
  for (const [, v] of src.matchAll(/(\d+(?:\.\d+)?)px/g)) {
    const n = Number(v);
    if (n <= 1) continue;
    pxTotal++;
    if (!scale.onGrid(n)) offGridPx++;
  }
  for (const [, v] of src.matchAll(/font-?[sS]ize\s*[:=]\s*['"`]?([^;'"`\n,}]+)/g)) {
    const key = v.trim();
    fontSizes.set(key, (fontSizes.get(key) ?? 0) + 1);
  }
  const uiText = src.replace(/\/\/.*|\/\*[\s\S]*?\*\//g, '').split('\n').filter((l) => !/console\.|debugLog|logger\./.test(l)).join('\n');
  for (const g of glyphs.findProhibited(uiText)) glyphHits.set(g, (glyphHits.get(g) ?? 0) + 1);
  perFile.push(row);
}

const report = {
  dir, f, files: files.length, lines: perFile.reduce((s, r) => s + r.lines, 0),
  totals: { ...totals, pxLiterals: pxTotal, offGridPx, prohibitedGlyphs: Object.fromEntries(glyphHits) },
  fontSizes: Object.fromEntries([...fontSizes].sort((a, b) => b[1] - a[1]).slice(0, 12)),
  worstFiles: perFile.filter((r) => r.inlineStyle).sort((a, b) => b.inlineStyle - a.inlineStyle).slice(0, 8).map((r) => `${r.file} (${r.inlineStyle} inline styles, ${r.lines} lines)`),
};

if (asJson) console.log(JSON.stringify(report, null, 2));
else {
  console.log(`${report.files} files, ${report.lines} lines in ${dir} (F=${f})`);
  for (const [k, m] of Object.entries(METRICS)) console.log(`  ${m.label}: ${totals[k]}`);
  console.log(`  px literals >1px: ${pxTotal}, off the F/2 grid: ${offGridPx}`);
  console.log(`  prohibited glyphs and emoji outside log lines: ${Object.values(report.totals.prohibitedGlyphs).reduce((a, b) => a + b, 0)} ${JSON.stringify(report.totals.prohibitedGlyphs)}`);
  console.log(`  most common font-size values: ${JSON.stringify(report.fontSizes)}`);
  console.log(`  most inline styles:\n    ${report.worstFiles.join('\n    ')}`);
}
