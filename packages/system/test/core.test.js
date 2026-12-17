import test from 'node:test';
import assert from 'node:assert/strict';
import { Scale, glyphs, labels, StateModel, ToolSchema, SchemaError } from '../src/index.js';

test('scale derives every size from F', () => {
  const s = new Scale(14);
  assert.equal(s.sizes.control, 28);
  assert.equal(s.sizes.sidebar, 420);
  assert.equal(s.fonts.control, 10.5);
  assert.ok(s.onGrid(21) && !s.onGrid(20));
  const big = new Scale(16);
  assert.equal(big.sizes.control, 32);
  assert.equal(big.toCssVars()['--size-control'], '32px');
  assert.throws(() => new Scale(0));
});

test('glyphs follow the semiotics table', () => {
  assert.equal(glyphs.get('structural', 'expanded'), '▾');
  assert.equal(glyphs.get('disclosure', 'collapsed'), '▸');
  assert.equal(glyphs.side('disclosure'), 'left');
  assert.deepEqual(glyphs.findProhibited('CLOSE ✕'), ['✕']);
  assert.deepEqual(glyphs.findProhibited('PLAY ▶ ×'), []);
  assert.equal(glyphs.findProhibited('DONE 🎉').length, 1);
  assert.deepEqual(glyphs.findProhibited('SORT ▼'), ['▼']);
  assert.ok(glyphs.misused('↓', 'structural'));
  assert.ok(!glyphs.misused('↓', 'sortDesc'));
  assert.ok(!glyphs.misused('…', 'browse'));
});

test('labels apply the text treatment', () => {
  assert.equal(labels.control('Outer radius'), 'OUTER RADIUS');
  assert.equal(labels.title('outer polygon of the shape'), 'Outer Polygon of the Shape');
  assert.equal(labels.prose('file failed to load'), 'File failed to load');
  assert.equal(labels.status('fps', 60), 'FPS: 60');
  assert.equal(labels.key('Outer Radius (mm)'), 'outerRadiusMm');
  assert.equal(labels.readout(3.14159, 2, 'mm'), '3.14 mm');
});

test('state model only allows legal changes', () => {
  const seen = [];
  const m = new StateModel('uninitiated', (n, p) => seen.push(`${p}>${n}`));
  m.set('loading');
  m.set('active');
  assert.throws(() => m.set('uninitiated'));
  assert.equal(m.className(), 'is-active');
  assert.deepEqual(seen, ['uninitiated>loading', 'loading>active']);
  assert.equal(StateModel.loadingText('polygon calculator'), '[BUSY] LOADING POLYGON CALCULATOR');
  assert.equal(StateModel.loadingText('tiles', { done: 3, total: 12 }), '[BUSY] 3/12 LOADING TILES');
});

test('schema normalises, defaults and rejects bad definitions', () => {
  const schema = new ToolSchema({
    title: 'T',
    tabs: [{ label: 'Inputs', blocks: [{ title: 'Size', controls: [
      { type: 'number', label: 'Width', min: 1, max: 10, value: 4 },
      { type: 'select', label: 'Unit', options: ['mm', 'in'] },
      { type: 'readout', label: 'Area' },
    ] }] }],
  });
  assert.deepEqual(schema.defaults(), { width: 4, unit: 'mm' });
  assert.equal([...schema.controls()].length, 3);
  assert.throws(() => new ToolSchema({ tabs: [{ blocks: [{ controls: [
    { type: 'number', key: 'a', min: 0, max: 1, value: 5 },
    { type: 'nope', key: 'a' },
  ] }] }] }), (e) => e instanceof SchemaError && e.problems.length === 3);
});
