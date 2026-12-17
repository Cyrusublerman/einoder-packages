/**
 * Lexicon — every visible deviation from plain text carries exactly one meaning, everywhere
 * (Ali, 16 Dec: "if that font means one thing somewhere, it must always mean that thing everywhere").
 * The table is the contract an agent follows to skin anything; validate() proves it is one-to-one,
 * and the helpers produce the only legal forms. Monospace makes every form an exact width in cells.
 */
import { glyphs as defaultGlyphs } from './glyphs.js';

export const SIGNALS = Object.freeze([
  { signal: 'inverse', meaning: 'focus or the current page', css: ':focus-visible, [aria-current]' },
  { signal: 'bold', meaning: 'look here' },
  { signal: 'underline + link colour', meaning: 'goes elsewhere (link)' },
  { signal: '[ Label ]', meaning: 'acts here (button)' },
  { signal: 'dim (border colour)', meaning: 'unavailable, kept in place' },
  { signal: 'error colour + [FAIL]', meaning: 'error or danger' },
  { signal: 'warn colour + [WARN]', meaning: 'caution' },
  { signal: 'ok colour + [ OK ]', meaning: 'success or running' },
  { signal: '[INFO]', meaning: 'information' },
  { signal: '[BUSY] + count', meaning: 'working' },
  { signal: 'double line', meaning: 'container with focus' },
  { signal: 'single line', meaning: 'one object or group' },
  { signal: '[x] [ ] [-]', meaning: 'chosen, not chosen, mixed (any number)' },
  { signal: '(*) ( )', meaning: 'chosen, not chosen (one of a set)' },
  { signal: '▸ ▾', meaning: 'closed, open' },
  { signal: '↑ ↓', meaning: 'sorted ascending, descending' },
  { signal: '…', meaning: 'asks for more before it acts' },
  { signal: '~', meaning: 'text cut off here' },
]);

/** Status tags are all six cells wide so a column of them lines up. */
export const STATUS = Object.freeze({ fail: '[FAIL]', warn: '[WARN]', ok: '[ OK ]', info: '[INFO]', busy: '[BUSY]' });

export class Lexicon {
  constructor({ signals = SIGNALS, glyphSet = defaultGlyphs } = {}) {
    this.signals = signals;
    this.glyphs = glyphSet;
  }

  meaning(signal) { return this.signals.find((s) => s.signal === signal)?.meaning ?? null; }

  /** Problems that break one signal = one meaning. Empty when the table is sound. */
  validate() {
    const out = [];
    const seen = (key) => {
      const counts = new Map();
      for (const s of this.signals) counts.set(s[key], (counts.get(s[key]) ?? 0) + 1);
      for (const [v, n] of counts) if (n > 1) out.push(`${key} "${v}" appears ${n} times`);
    };
    seen('signal');
    seen('meaning');
    return out;
  }

  /** A button: "[ LABEL ]"; a label that asks for more first ends in "…". */
  button(label, { more = false } = {}) { return `[ ${label}${more ? this.glyphs.get('more') : ''} ]`; }

  /** Choice mark: many (check box) or one (radio). mixed only for many. */
  mark(chosen, { one = false, mixed = false } = {}) {
    if (one) return this.glyphs.get(chosen ? 'chosen' : 'unchosen');
    return this.glyphs.get(mixed ? 'mixed' : chosen ? 'checked' : 'unchecked');
  }

  /** Open/closed mark. */
  disclosure(open) { return this.glyphs.get('disclosure', open ? 'expanded' : 'collapsed'); }

  sort(ascending) { return this.glyphs.get(ascending ? 'sortAsc' : 'sortDesc'); }

  status(kind, text = '') {
    if (!(kind in STATUS)) throw new Error(`Unknown status "${kind}"`);
    return text ? `${STATUS[kind]} ${text}` : STATUS[kind];
  }

  /** Text cut to a width in cells; a cut ends in "~" so it is never mistaken for the whole. */
  fit(text, cells) {
    const chars = [...String(text ?? '')];
    if (chars.length <= cells) return chars.join('');
    if (cells <= 0) return '';
    return `${chars.slice(0, cells - 1).join('')}${this.glyphs.get('truncated')}`;
  }
}

export const lexicon = new Lexicon();
