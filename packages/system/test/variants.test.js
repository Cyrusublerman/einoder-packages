import test from 'node:test';
import assert from 'node:assert/strict';
import { Aesthetic, DesignAudit, GridLayout, MasonryLayout, TreeLayout } from '../src/index.js';

const A = Aesthetic.siteboy();
const TREE = {
  label: 'Ali Einoder',
  children: [
    { label: 'Art', description: 'Paintings and prints from 2019 onward, sorted by series and year',
      children: [{ label: 'Paintings' }, { label: 'Prints' }] },
    { label: 'Tools', children: [{ label: 'Loan' }, { label: 'Collage Studio', children: [{ label: 'v5.8' }] }] },
    { label: 'About' },
  ],
};

// Measured by running SiteBoy's own TreeTOC (content.js + tree-toc-core.js, main ba3dc66) on TREE at F=14.
const SITEBOY_TREE = {
  open: {
    rows: 6,
    geo: { 0: [0, 159.6, 92.4], 1: [210, 319.2, 42], 2: [369.6, 554.4, 117.6], 3: [604.8, 705.6, 33.6] },
    nodes: [['Ali Einoder', 0, 0], ['Art', 1, 0], ['Paintings', 2, 0], ['Prints', 2, 1], ['Tools', 1, 3],
      ['Loan', 2, 3], ['Collage Studio', 2, 4], ['v5.8', 3, 4], ['About', 1, 5]],
  },
  collapsed: {
    rows: 3,
    geo: { 0: [0, 159.6, 92.4], 1: [210, 319.2, 42] },
    nodes: [['Ali Einoder', 0, 0], ['Art', 1, 0], ['Tools', 1, 1], ['About', 1, 2]],
  },
};

const close = (a, b) => Math.abs(a - b) < 1e-6;

for (const [mode, want] of Object.entries(SITEBOY_TREE)) {
  test(`tree layout matches SiteBoy TreeTOC (${mode})`, () => {
    const layout = new TreeLayout(A, { defaultCollapsed: mode === 'collapsed' });
    const geo = layout.geometry(layout.prepare(TREE));
    for (const [d, [labelX, railX, maxW]] of Object.entries(want.geo)) {
      assert.ok(close(geo[d].labelX, labelX) && close(geo[d].railX, railX) && close(geo[d].maxW, maxW), `depth ${d}`);
    }
    const r = layout.compute(TREE);
    assert.equal(r.rows, want.rows);
    const labels = r.boxes.filter((b) => b.role === 'label').map((b) => [b.text, b.depth, b.y / 28]);
    assert.deepEqual(labels, want.nodes.map(([t, d, row]) => [t.toUpperCase(), d, row]));
    assert.deepEqual(new DesignAudit(A.scale).run(r.boxes).findings, []);
  });
}

test('tree connectors: rail spans first to last child, collapsed branches get a tick', () => {
  const open = new TreeLayout(A, { defaultCollapsed: false }).compute(TREE);
  const rail = open.lines.find((l) => l.kind === 'rail' && l.node === 'node-0');
  assert.equal(rail.y1, 14);
  assert.equal(rail.y2, 5 * 28 + 14);
  assert.equal(open.lines.filter((l) => l.kind === 'stub').length, 8);
  const shut = new TreeLayout(A).compute(TREE);
  assert.equal(shut.lines.filter((l) => l.kind === 'tick').length, 2);
});

test('tree scales with F and nothing else', () => {
  const big = new TreeLayout(A.with({ f: 20 }), { defaultCollapsed: false }).compute(TREE);
  const base = new TreeLayout(A, { defaultCollapsed: false }).compute(TREE);
  assert.ok(close(big.width / base.width, 20 / 14));
  assert.equal(big.height, base.height / 14 * 20);
});

test('grid cards follow the ImageGrid formula and the orphan spans the row', () => {
  const r = new GridLayout(A).compute([{ label: 'a' }, { label: 'b' }, { label: 'c' }], { width: 600 });
  const cards = r.boxes.filter((b) => b.role === 'card');
  // column = (600 − F)/2; card = 2 lines + 2F padding + image + F spacer + 2F label
  assert.deepEqual(cards.map((c) => [c.x, c.y, c.w, c.h]), [[0, 0, 293, 335], [307, 0, 293, 335], [0, 363, 600, 642]]);
  assert.equal(r.boxes.find((b) => b.id === 'card-0-image').h, 293 - 2 - 28);
  assert.equal(r.height, 363 + 642);
});

test('masonry balance is optimal and keeps reading order', () => {
  const heights = [3, 1, 4, 1, 5, 9, 2, 6];
  const groups = MasonryLayout.balance(heights, 3);
  const worst = Math.max(...groups.map(([a, b]) => heights.slice(a, b).reduce((s, h) => s + h, 0)));
  let best = Infinity;
  for (let i = 0; i <= 8; i++) for (let j = i; j <= 8; j++) {
    const s = (a, b) => heights.slice(a, b).reduce((t, h) => t + h, 0);
    best = Math.min(best, Math.max(s(0, i), s(i, j), s(j, 8)));
  }
  assert.equal(worst, best);
  assert.deepEqual(groups.flat()[0], 0);
});

test('masonry columns follow the breakpoints and repeat exactly', () => {
  const m = new MasonryLayout(A);
  assert.deepEqual([320, 768, 1200, 1800].map((w) => m.columnsFor(w)), [1, 2, 3, 4]);
  const items = Array.from({ length: 20 }, (_, i) => ({ aspect: 0.5 + ((i * 7) % 11) / 10 }));
  const a = m.compute(items, { width: 1278, viewportW: 1280 });
  const b = m.compute(items, { width: 1278, viewportW: 1280 });
  assert.deepEqual(a, b);
  assert.equal(a.columns, 3);
  const shortest = new MasonryLayout(A, { order: 'shortest' }).compute(items, { width: 1278, viewportW: 1280 });
  assert.ok(a.height <= shortest.height + 1e-6);
});

test('gallery sweep: grid and masonry pass the audit at every width', () => {
  const audit = new DesignAudit(A.scale);
  const items = Array.from({ length: 13 }, (_, i) => ({ label: `item ${i}`, aspect: 0.6 + ((i * 5) % 9) / 8 }));
  let frames = 0;
  for (let w = 320; w <= 2560; w += 31) {
    for (const layout of [new GridLayout(A), new GridLayout(A, { columns: 3 }), new MasonryLayout(A), new MasonryLayout(A, { order: 'shortest', gap: 1 })]) {
      const r = layout.compute(items, { width: w - 2, viewportW: w });
      assert.deepEqual(audit.run(r.boxes).findings, [], `${layout.constructor.name} at ${w}`);
      frames += 1;
    }
  }
  assert.ok(frames > 280);
});

test('module map: the most specific rule wins and every status is known', async () => {
  const { SITEBOY_MODULES, mapModule } = await import('../src/index.js');
  assert.equal(mapModule('shared/masonry-gallery.js', 'ImageGrid').becomes, 'GridLayout + GalleryView');
  assert.equal(mapModule('shared/components/input/Slider.js').status, 'system');
  assert.equal(mapModule('shared/components/input/EquationEditor.js').status, 'gap');
  assert.equal(mapModule('shared/algorithms/dither/x.js').status, 'not-ui');
  assert.ok(SITEBOY_MODULES.every((r) => ['system', 'theme', 'gap', 'not-ui'].includes(r.status)));
});
