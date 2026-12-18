// Packs the rule catalogue into the one compact file the parts pages read:
// [id, component, mistake (0|1), verdict ('' | 'adapt' | 'conflict' | 'n/a'), rule, siteboy, call].
// call: a later design call that changes the rule, so the page never shows an outdated rule as current.
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const CALLS = {
  GR008: 'On the web every line is a cut drawn once on cell edges, not a glyph; box-drawing glyphs stay for terminals.',
  GR009: 'No double lines. Focus is inverse (the lexicon), so a focused box shows an inverse title row.',
  WI007: 'No double lines. Focus is inverse (the lexicon), so a focused box shows an inverse title row.',
  WI038: 'No double lines. A window that loses focus loses its inverse title row.',
  CO073: 'Areas are split by single cuts only; focus is inverse, not a double line.',
  TM013: 'No double lines, in a terminal too: the active box has an inverse title row.',
  LA119: 'No shadows at all (WI008). A box in front hides what is under it, lines included.',
};

class RulePack {
  constructor(src) { this.rows = readFileSync(src, 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l)); }

  pack() {
    const v = { adopt: '', adapt: 'adapt', conflict: 'conflict', 'not-applicable': 'n/a' };
    return this.rows.map((r) => [r.id, r.component, r.kind === 'mistake' ? 1 : 0, v[r.verdict] ?? '', r.rule, r.siteboy ?? '', CALLS[r.id] ?? '']);
  }
}

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const src = process.argv[2] ?? '/mnt/project-files/siteboy-rebuild/rulebook/catalogue.jsonl';
const rows = new RulePack(src).pack();
const out = join(root, 'packages/prototypes/data/rules.json');
writeFileSync(out, JSON.stringify(rows));
console.log(rows.length, 'rules,', Buffer.byteLength(JSON.stringify(rows)), 'bytes', out);
