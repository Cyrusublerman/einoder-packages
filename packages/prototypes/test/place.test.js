import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PlaceKeeper } from '../src/place.js';

test('a signature names an element by its data-*, id, role and aria-label attributes, in a fixed order (NA043)', () => {
  const a = PlaceKeeper.signature({ 'data-open': '4', 'aria-label': 'Flow 05', class: 'card', style: 'left:0' });
  const b = PlaceKeeper.signature({ style: 'left:9px', 'aria-label': 'Flow 05', class: 'card inv', 'data-open': '4' });
  assert.equal(a, 'aria-label=Flow 05|data-open=4');
  assert.equal(a, b, 'style and class changes from a redraw do not change the name');
});

test('an element with nothing that names it has no signature', () => {
  assert.equal(PlaceKeeper.signature({ class: 'b', style: 'top:0' }), null);
});
