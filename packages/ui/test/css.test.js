import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const css = await readFile(new URL('../src/css/tool.css', import.meta.url), 'utf8');
const body = css.replace(/\/\*[\s\S]*?\*\//g, '');

test('tool.css: every length derives from --f (1px lines excepted)', () => {
  const px = [...body.matchAll(/(-?\d*\.?\d+)px/g)].map((m) => String(Math.abs(Number(m[1]))));
  assert.deepEqual([...new Set(px)], ['1']);
  const bare = [...body.matchAll(/:\s*[^;{}]*\b(\d+(?:\.\d+)?)(em|rem|vh|vw)\b/g)];
  assert.equal(bare.length, 0, `non-F units: ${bare.map((m) => m[0]).join(', ')}`);
});

test('tool.css: colours are role tokens only, no radius, shadow or gradient', () => {
  assert.equal((body.match(/#[0-9a-f]{3,8}\b|rgba?\(|hsla?\(/gi) ?? []).length, 0);
  const vars = new Set([...body.matchAll(/var\((--c-[a-z]+)\)/g)].map((m) => m[1]));
  assert.deepEqual([...vars].sort(), ['--c-accent', '--c-bg', '--c-border', '--c-text']);
  assert.ok(!/box-shadow|gradient\(/.test(body));
  const radii = [...body.matchAll(/border-radius:\s*([^;]+);/g)].map((m) => m[1].trim());
  assert.ok(radii.every((r) => r === '0'), `radii: ${radii}`);
});

test('tool.css: font sizes are F×0.75 or F', () => {
  const sizes = [...body.matchAll(/font-size:\s*([^;]+);/g)].map((m) => m[1].trim());
  assert.deepEqual([...new Set(sizes)].sort(), ['calc(var(--f) * 0.75)', 'var(--f)']);
});

test('tool.css: horizontal dividers are border-left only', () => {
  assert.ok(!/border-right\s*:/.test(body));
});
