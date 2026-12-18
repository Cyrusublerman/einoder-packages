import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Aesthetic } from '@einoder/system/aesthetic.js';
import { Sheet } from '../src/sheet.js';
import { Pen } from '../src/pen.js';
import { ControlRow } from '../src/controls.js';
import { ControlState } from '../src/control-state.js';
import { Kit } from '../src/parts/kit.js';
import { PARTS, SPECS, INDEX } from '../src/parts/index.js';
import { Rules, RULE_MAP } from '../src/rules.js';

Rules.use(JSON.parse(readFileSync(new URL('../data/rules.json', import.meta.url), 'utf8')));

/** A view with what parts reach for, outside a browser. */
class StubView {
  constructor(cols) {
    this.cols = cols;
    this.ctx = { g: { f: 40 / 3, c: 8, l: 20 }, cols };
    this.app = { aesthetic: Aesthetic.siteboy() };
  }

  later() {}

  draw() {}
}

const pen = (cols) => new Pen(new Sheet({ f: 40 / 3, c: 8, l: 20 }, { cols }), cols, { controls: { row: new ControlRow(), state: new ControlState(SPECS, () => {}) } });

test('every standard name has a page and every part id is unique', () => {
  assert.deepEqual(INDEX.filter((i) => i.at < 0).map((i) => i.name), []);
  const ids = PARTS.map((x) => x.id);
  assert.equal(new Set(ids).size, ids.length);
});

test('every part has states and rules to show', () => {
  for (const part of PARTS) {
    assert.ok(part.states.length >= 1, part.id);
    assert.ok(RULE_MAP[part.id], `${part.id} has no rule map`);
    assert.ok(Rules.forPart(part.id).length > 0, `${part.id} has no rules`);
  }
  assert.deepEqual(Rules.loose(), []);
});

test('every state and live copy draws at phone and desktop widths, inside its width', () => {
  for (const cols of [40, 45, 51, 100]) {
    for (const part of PARTS) {
      const view = new StubView(cols);
      for (const [name, , draw] of part.states) {
        const p = pen(cols);
        draw(p, new Kit(p), view);
        assert.ok(p.s.parts.length > 0, `${part.id} / ${name} drew nothing at ${cols}`);
        const html = p.s.html();
        assert.ok(!html.includes('undefined') && !html.includes('NaN'), `${part.id} / ${name} at ${cols}`);
        for (const m of html.matchAll(/left:([\d.]+)px;top:[\d.]+px;width:([\d.]+)px/g)) assert.ok(Number(m[1]) + Number(m[2]) <= cols * 8 + 0.01, `${part.id} / ${name} wider than ${cols}`);
      }
      if (part.live) {
        const p = pen(cols);
        part.live(p, new Kit(p), part.init?.() ?? {}, view);
        assert.ok(!p.s.html().includes('undefined'), `${part.id} live at ${cols}`);
      }
    }
  }
});
