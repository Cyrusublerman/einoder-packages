import test from 'node:test';
import assert from 'node:assert/strict';
import { Steps } from '../src/index.js';
import { pageWeight } from '../../../scripts/budget.mjs';

test('page and tool stay under their weight ceilings (gzip JS + CSS + font)', () => {
  for (const kind of ['page', 'tool']) {
    const w = pageWeight(kind);
    assert.ok(w.within, `${kind}: ${w.total} > ${w.budget}`);
  }
});

test('steps: every destination within two presses, deeper ones are reported', () => {
  const tree = { label: 'Index', children: [
    { label: 'Work', children: [{ label: 'Prints' }, { label: 'Murals', children: [{ label: 'Wall 1' }] }] },
    { label: 'Contact' },
  ] };
  const steps = new Steps();
  assert.deepEqual(steps.toEach(tree).map((d) => [d.label, d.steps]), [['Prints', 2], ['Wall 1', 3], ['Contact', 1]]);
  assert.deepEqual(steps.over(tree).map((d) => d.label), ['Wall 1']);
  assert.deepEqual(new Steps({ defaultCollapsed: false }).over(tree), []);
});
