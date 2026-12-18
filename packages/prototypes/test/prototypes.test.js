import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Art } from '../src/art.js';
import { TextScreen } from '../src/screen.js';

test('drawings repeat exactly from their seed', () => {
  for (const kind of Art.KINDS) {
    const p = { kind, seed: 42, w: 120, h: 90 };
    assert.equal(Art.svg(p), Art.svg(p), kind);
    assert.notEqual(Art.svg(p), Art.svg({ ...p, seed: 43 }), kind);
  }
});

test('density draws fewer marks', () => {
  const marks = (density) => Art.svg({ kind: 'diagonals', seed: 7, w: 240, h: 240, density }).split('M').length;
  assert.ok(marks(0.3) < marks(1));
});

test('text screen windows are cuts on the cell edges, and an overlay hides what is under it', () => {
  const s = new TextScreen(20, 8);
  s.box(0, 0, 20, 8, { title: 'Files', foot: '1-4 of 9', focus: true });
  for (const row of s.ch) assert.equal(row.length, 20);
  assert.equal(s.ch[0].join('').trimEnd(), ' Files     1-4 of 9');
  assert.equal(s.at[0][0], 'inv');
  assert.ok(s.ch.flat().every((ch) => !'\u2500\u2502\u250c\u2510'.includes(ch)), 'no box-drawing glyphs');
  s.panel(4, 2, 6, 3);
  const segs = s.cuts.segments();
  assert.ok(!segs.some((q) => q.y1 === q.y2 && q.y1 > 2 && q.y1 < 5 && q.x1 < 10 && q.x2 > 4), 'nothing crosses the overlay');
});

test('text screen hits the region drawn last', () => {
  const s = new TextScreen(10, 4);
  s.region(0, 0, 10, 4, 'back');
  s.region(2, 1, 3, 1, 'front');
  assert.equal(s.hit(3, 1), 'front');
  assert.equal(s.hit(0, 0), 'back');
  assert.equal(s.hit(10, 0), null);
});
