import test from 'node:test';
import assert from 'node:assert/strict';
import { Lexicon, lexicon, SIGNALS, glyphs, GLYPHS } from '../src/index.js';

test('every signal has one meaning and every meaning one signal', () => {
  assert.deepEqual(lexicon.validate(), []);
  const broken = new Lexicon({ signals: [...SIGNALS, { signal: 'bold', meaning: 'heading' }] });
  assert.ok(broken.validate().some((p) => p.includes('"bold"')));
});

test('forms are exact and count in cells', () => {
  assert.equal(lexicon.button('SAVE'), '[ SAVE ]');
  assert.equal(lexicon.button('SAVE AS', { more: true }), '[ SAVE AS… ]');
  assert.deepEqual([lexicon.mark(true), lexicon.mark(false), lexicon.mark(false, { mixed: true })], ['[x]', '[ ]', '[-]']);
  assert.deepEqual([lexicon.mark(true, { one: true }), lexicon.mark(false, { one: true })], ['(*)', '( )']);
  assert.deepEqual([lexicon.disclosure(false), lexicon.disclosure(true), lexicon.sort(true), lexicon.sort(false)], ['▸', '▾', '↑', '↓']);
  assert.equal(lexicon.fit('PROSODIC WRITING ENGINE', 10), 'PROSODIC ~');
  assert.equal([...lexicon.fit('PROSODIC WRITING ENGINE', 10)].length, 10);
  assert.equal(lexicon.fit('SHORT', 10), 'SHORT');
  assert.equal(lexicon.status('warn', 'Disk nearly full'), '[WARN] Disk nearly full');
  assert.ok(Object.values({ a: lexicon.status('ok'), b: lexicon.status('fail') }).every((t) => t.length === 6));
});

test('no glyph stands for two different things', () => {
  const owners = new Map();
  const same = [['disclosure', 'structural', 'dropdown'], ['more', 'browse'], ['add', 'increment']];
  const family = (role) => same.find((f) => f.includes(role))?.[0] ?? role;
  for (const [role, e] of Object.entries(GLYPHS)) {
    for (const g of [e.glyph, e.collapsed, e.expanded].filter(Boolean)) {
      const prev = owners.get(g);
      assert.ok(!prev || prev === family(role), `${g} used by ${prev} and ${role}`);
      owners.set(g, family(role));
    }
  }
  assert.deepEqual(glyphs.findProhibited('▲ ▼ ✓ ○ −'), ['✓', '○', '▲', '▼', '−']);
});
