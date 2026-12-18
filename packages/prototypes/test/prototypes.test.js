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

test('text screen boxes keep every row the full width', () => {
  const s = new TextScreen(20, 6);
  s.box(0, 0, 20, 6, { title: 'Files', foot: '1-4 of 9' });
  for (const row of s.ch) assert.equal(row.length, 20);
  assert.equal(s.ch[0].join(''), '┌─ Files ──────────┐');
  assert.ok(s.ch[5].join('').includes(' 1-4 of 9 '));
});

test('text screen hits the region drawn last', () => {
  const s = new TextScreen(10, 4);
  s.region(0, 0, 10, 4, 'back');
  s.region(2, 1, 3, 1, 'front');
  assert.equal(s.hit(3, 1), 'front');
  assert.equal(s.hit(0, 0), 'back');
  assert.equal(s.hit(10, 0), null);
});
