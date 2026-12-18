import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { Aesthetic } from '../src/index.js';

test('same parameters give the same tokens and fingerprint', () => {
  const a = Aesthetic.siteboy();
  const b = new Aesthetic(JSON.parse(JSON.stringify(a.params)));
  assert.deepEqual(a.tokens(), b.tokens());
  assert.equal(a.fingerprint(), b.fingerprint());
  assert.notEqual(a.with({ f: 16 }).fingerprint(), a.fingerprint());
  assert.equal(a.with({ f: 16 }).tokens()['--size-control'], '32px');
});

test('roles resolve through the palette, contrast is measured, bad input is refused', () => {
  const a = Aesthetic.siteboy();
  assert.deepEqual(a.colours(), { bg: '#000000', text: '#c0c0c0', border: '#808080', accent: '#ffffff' });
  assert.ok(a.contrast() > 11 && a.contrast('text', 'bg', 'inverted') === 21);
  assert.equal(a.with({ roles: { accent: 'yellow' } }).tokens()['--c-accent'], '#ffff00');
  assert.throws(() => a.with({ roles: { text: 'beige' } }));
  assert.throws(() => a.with({ f: 0 }));
  assert.equal(a.marginPx(), 1);
  assert.equal(a.with({ margin: { mode: 'S' } }).marginPx(), 56);
});

test('tokens.css is generated from the SiteBoy aesthetic and up to date', async () => {
  const css = await readFile(new URL('../../tokens/src/tokens.css', import.meta.url), 'utf8');
  assert.ok(css.includes(Aesthetic.siteboy().toCss()), 'run npm run build:tokens');
});
