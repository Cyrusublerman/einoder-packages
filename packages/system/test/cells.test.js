import test from 'node:test';
import assert from 'node:assert/strict';
import {
  Aesthetic, CellGrid, CellTreeLayout, CellGridLayout, CellMasonryLayout, DesignAudit, WholeCellRule,
  FieldLayout, TextGrid, splitCells,
} from '../src/index.js';

const a = Aesthetic.siteboy();
const audit = new DesignAudit(a.scale, { rules: [new WholeCellRule()] });
const VIEWPORTS = [[360, 740], [393, 851], [412, 915], [768, 1024], [1280, 800], [1920, 1080]];
const TREE = {
  label: 'Einoder', children: [
    { label: 'Works', description: 'Generative drawings, plotted and printed, 2019 to now.', children: [
      { label: 'Truchet' }, { label: 'Moire' }, { label: 'Halftone fields' }] },
    { label: 'Tools', children: [{ label: 'Pattern lab' }, { label: 'Type sampler' }] },
    { label: 'About' }, { label: 'Contact' }],
};
const items = Array.from({ length: 9 }, (_, i) => ({ id: `w${i}`, label: `Work ${i + 1}`, aspect: [1, 0.75, 1.5, 0.66][i % 4] }));

test('splitCells divides whole cells exactly, larger parts first', () => {
  assert.deepEqual(splitCells(49, 2), [25, 24]);
  assert.deepEqual(splitCells(48, 5), [10, 10, 10, 9, 9]);
});

test('cell variants are whole cells at every viewport', () => {
  for (const [w, h] of VIEWPORTS) {
    const g = new CellGrid(a).fit({ w, h });
    const runs = [
      new CellTreeLayout(a, { grid: g, defaultCollapsed: false }).compute(TREE),
      new CellGridLayout(a, { grid: g }).compute(items, { cols: g.cols }),
      new CellMasonryLayout(a, { grid: g }).compute(items, { cols: g.cols }),
    ];
    for (const r of runs) {
      const res = audit.run(r.boxes);
      assert.equal(res.passed, true, `${w}×${h}: ${JSON.stringify(res.findings.slice(0, 3))}`);
    }
  }
});

test('gallery cards tile the width with no gutter; the last odd card spans', () => {
  const g = new CellGrid(a).fit({ w: 412, h: 900 });
  const r = new CellGridLayout(a, { grid: g }).compute(items, { cols: g.cols });
  const cards = r.boxes.filter((b) => b.role === 'card');
  assert.equal(cards.at(-1).w, g.cols * g.c);
  const first = cards.slice(0, 2);
  assert.equal(first[0].w + first[1].w, g.cols * g.c);
});

test('masonry columns follow width in cells', () => {
  const lay = new CellMasonryLayout(a, { grid: { f: 14, c: 8.4, l: 21 } });
  assert.equal(lay.columnsFor(48, 9), 2);
  assert.equal(lay.columnsFor(120, 9), 4);
  assert.equal(lay.columnsFor(19, 9), 1);
});

test('tree descriptions are set at F and wrap to whole lines', () => {
  const g = new CellGrid(a).fit({ w: 412, h: 900 });
  const r = new CellTreeLayout(a, { grid: g, defaultCollapsed: false }).compute(TREE);
  const d = r.boxes.find((b) => b.role === 'description');
  assert.equal(d.fontSize, g.f);
  assert.equal(d.h / g.l, d.lines.length);
  assert.ok(d.lines.every((ln) => ln.length <= Math.round(d.w / g.c)));
});

test('TextGrid wraps by words and marks a cut with ~', () => {
  const t = new TextGrid();
  assert.deepEqual(t.wrap('one two three', 7), ['one two', 'three']);
  assert.deepEqual(t.wrap('abcdefghij', 4), ['abcd', 'efgh', 'ij']);
  assert.equal(t.pad('abcdef', 4), 'abc~');
  assert.equal(t.pad('ab', 4, 'right'), '  ab');
});

test('FieldLayout fills the row exactly and stacks when the label gets too narrow', () => {
  const f = new FieldLayout();
  const specs = [
    { type: 'number', label: 'Angle', min: 0, max: 360, step: 1, unit: 'deg' },
    { type: 'slider', label: 'Density', min: 0, max: 1, step: 0.01 },
    { type: 'select', label: 'Pattern', options: ['Truchet', 'Moire', 'Halftone'] },
    { type: 'toggle', label: 'Invert' },
    { type: 'choice', label: 'Ends', options: ['Round', 'Square'] },
    { type: 'readout', label: 'Tiles', min: 0, max: 99999 },
    { type: 'text', label: 'Seed' },
  ];
  for (const cols of [24, 30, 48, 60]) {
    for (const s of specs) {
      const r = f.row(s, cols);
      for (let line = 0; line < r.lines; line++) {
        const on = [r.label, ...r.parts].filter((p) => p.line === line);
        const end = Math.max(...on.map((p) => p.x + p.cells));
        assert.ok(end <= cols, `${s.type} at ${cols}: line ${line} ends at ${end}`);
        assert.ok(on.every((p) => Number.isInteger(p.cells) && Number.isInteger(p.x)), `${s.type} whole cells`);
      }
      if (!r.stacked) assert.equal(r.label.cells + r.parts.reduce((a, p) => a + p.cells, 0), cols, `${s.type} at ${cols} fills the row`);
    }
  }
  assert.equal(f.row(specs[0], 48).parts[0].cells, 5); // "360" + one cell each side
  assert.equal(f.row(specs[0], 16).stacked, true);
  for (const cols of [24, 48]) assert.ok(f.row(specs[6], cols).parts[0].cells >= 8, `text field has room at ${cols}`);
});

test('a three-level tree fits a phone by shrinking the rail gap', () => {
  const g = new CellGrid(a.with({ grid: { fMin: null } })).fit({ w: 410, h: 900 });
  const gap = CellTreeLayout.fitGap(a, g, TREE, g.cols, { defaultCollapsed: false });
  assert.ok(gap < 6 && gap >= 2);
  const r = new CellTreeLayout(a, { grid: g, gap, defaultCollapsed: false }).compute(TREE);
  assert.ok(r.width <= g.cols * g.c + 1e-6);
  assert.equal(audit.run(r.boxes).passed, true);
});

test('grid.fMin keeps F at 16 or more so one line is a 24 px target (rule I7)', () => {
  const b = a.with({ grid: { fMin: 16 } });
  for (const w of [358, 388, 410, 766, 1278, 1918]) {
    const g = new CellGrid(b).fit({ w, h: 800 });
    assert.equal(g.cols % 12, 0);
    assert.ok(g.f >= 16 - 1e-9, `${w}: F ${g.f}`);
    assert.ok(g.l >= 24 - 1e-9, `${w}: line ${g.l}`);
    assert.ok(Math.abs(g.cols * g.c - w) < 1e-9);
  }
  assert.throws(() => a.with({ grid: { fMin: -1 } }));
});

test('grid.minCols keeps every layout at 36 columns or more (rule M13), F giving way first', () => {
  const g = new CellGrid(a.with({ grid: { fMin: 16, minCols: 36 } })).fit({ w: 318, h: 568 });
  assert.equal(g.cols, 36);
  assert.ok(g.f < 16 && Math.abs(g.cols * g.c - 318) < 1e-9);
  assert.equal(new CellGrid(a.with({ grid: { fMin: 16, minCols: 36 } })).fit({ w: 358, h: 800 }).cols, 36);
  assert.throws(() => a.with({ grid: { minCols: 30 } }));
});
