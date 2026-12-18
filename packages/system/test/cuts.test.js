import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CutSet } from '../src/cuts.js';

test('shared edges merge into one run', () => {
  const s = new CutSet().rect(0, 0, 4, 2).rect(4, 0, 4, 2).segments();
  const h = s.filter((q) => q.y1 === q.y2);
  assert.deepEqual(h.map((q) => [q.y1, q.x1, q.x2]).sort(), [[0, 0, 8], [2, 0, 8]]);
  assert.equal(s.filter((q) => q.x1 === q.x2).length, 3);
});

test('joins meet on whole device pixels at any density', () => {
  const g = { c: 8.543, l: 21.36 };
  for (const dpr of [1, 1.5, 2, 2.625, 3]) {
    const s = new CutSet().rect(0, 0, 7, 3);
    const rects = s.rects(g, { dpr, ox: 3.3, oy: 10.1 });
    const dev = (v, o) => (v + o) * dpr;
    for (const q of rects) {
      for (const v of [dev(q.x, 3.3), dev(q.y, 10.1), q.w * dpr, q.h * dpr]) assert.ok(Math.abs(v - Math.round(v)) < 1e-6, `dpr ${dpr}`);
    }
    const top = rects.find((q) => q.w > q.h && q.y < 1);
    const left = rects.find((q) => q.h > q.w && q.x < 1);
    assert.ok(Math.abs(top.x - left.x) < 1e-9 && Math.abs(top.y - left.y) < 1e-9, 'corner shares its pixel');
    const k = Math.max(1, Math.round(dpr));
    assert.ok(Math.abs(Math.min(top.h, left.w) * dpr - k) < 1e-6, 'one weight everywhere');
  }
});

test('an overlay clears the cuts under it and keeps its own edge', () => {
  const s = new CutSet().hline(2, 0, 10).vline(5, 0, 6).clear(3, 1, 4, 3).rect(3, 1, 4, 3).segments();
  const at = (pred) => s.filter(pred).map((q) => [q.x1, q.y1, q.x2, q.y2]);
  assert.deepEqual(at((q) => q.y1 === 2 && q.y2 === 2).sort((a, b) => a[0] - b[0]), [[0, 2, 3, 2], [7, 2, 10, 2]]);
  assert.deepEqual(at((q) => q.x1 === 5 && q.x2 === 5).sort((a, b) => a[1] - b[1]), [[5, 0, 5, 1], [5, 4, 5, 6]]);
});
