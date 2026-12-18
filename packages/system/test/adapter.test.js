import test from 'node:test';
import assert from 'node:assert/strict';
import { SiteBoyConfigAdapter, ToolSchema } from '../src/index.js';

// Shape copied from SiteBoy polygon-calculator.js TOOL_CONFIG (values abridged).
const POLYGON = {
  title: 'Polygon Calculator',
  sidebar: [
    ['PARAMETERS', [
      ['Basic', [
        ['number', 'Sides', 3, 24, 1, { value: 6, key: 'sides' }],
        ['dropdown', 'Mode', [{ label: 'Inscribed', value: 'in' }, { label: 'Circumscribed', value: 'out' }], { key: 'mode' }],
      ]],
      ['Outer Polygon', [
        ['number', 'Radius', 1, 500, 0.1, { value: 50, key: 'outerRadius' }],
        ['checkbox', 'Show', { key: 'showOuter', value: true }],
      ], { defaultCollapsed: true }],
    ]],
    ['DISPLAY', [
      ['View', [['toggle', 'Labels', ['ON', 'OFF'], { key: 'labels' }], ['color', 'Stroke', '#c0c0c0']]],
    ]],
  ],
  canvas: { width: 600, height: 600 },
};

test('adapter reads a tabbed SiteBoy config into a valid schema', () => {
  const adapter = new SiteBoyConfigAdapter();
  const schema = new ToolSchema(adapter.toDefinition(POLYGON));
  const d = schema.def;
  assert.deepEqual(d.tabs.map((t) => t.label), ['PARAMETERS', 'DISPLAY']);
  assert.deepEqual(d.tabs[0].blocks.map((b) => b.title), ['Basic', 'Outer Polygon']);
  assert.equal(d.tabs[0].blocks[1].collapsed, true);
  assert.deepEqual(schema.defaults(), { sides: 6, mode: 'in', outerRadius: 50, showOuter: true, labels: 'ON', stroke: '#c0c0c0' });
  assert.deepEqual(adapter.skipped, []);
});

test('adapter reads the direct-blocks shape that ToolBase mistakes for tabs', () => {
  // ToolBase treats >1 top-level [string, array] items as tabs; these are blocks.
  const cfg = { sidebar: [['Size', [['slider', 'Width', 0, 10, 1]]], ['Colour', [['color', 'Fill', '#fff']]]] };
  const def = new SiteBoyConfigAdapter().toDefinition(cfg);
  assert.equal(def.tabs.length, 1);
  assert.deepEqual(def.tabs[0].blocks.map((b) => b.title), ['Size', 'Colour']);
});

test('adapter flattens 3-level panels and reports unsupported types', () => {
  const cfg = { sidebar: [['TAB', [['Panel', [['Block', [['slider', 'A', 0, 1, 0.1], ['equation', 'f(x)']]]]]]]] };
  const adapter = new SiteBoyConfigAdapter({ unsupported: 'drop' });
  const def = adapter.toDefinition(cfg);
  assert.equal(def.tabs[0].blocks[0].title, 'Block');
  assert.equal(def.tabs[0].blocks[0].controls.length, 1);
  assert.deepEqual(adapter.skipped, ['equation']);
});
