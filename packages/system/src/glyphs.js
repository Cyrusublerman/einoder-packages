/**
 * Glyph catalogue — every mark has exactly one meaning everywhere (UI rulebook lexicon, 17 Dec).
 *   ▸ closed / ▾ open (sections, menus, drop-downs, blocks)   [x] [ ] [-] chosen, not chosen, mixed (many)
 *   (*) ( ) chosen, not chosen (one of a set)                  ↑ ↓ sort ascending / descending
 *   … asks for more before it acts                             ~ ends cut-off text
 */
export const GLYPHS = Object.freeze({
  disclosure: { collapsed: '▸', expanded: '▾', side: 'left' },   // anything that opens: section, block, menu
  structural: { collapsed: '▸', expanded: '▾', side: 'left' },   // same meaning as disclosure, kept for old callers
  dropdown:   { collapsed: '▸', expanded: '▾', side: 'right' },
  checked:    { glyph: '[x]' },
  unchecked:  { glyph: '[ ]' },
  mixed:      { glyph: '[-]' },
  chosen:     { glyph: '(*)' },
  unchosen:   { glyph: '( )' },
  more:       { glyph: '…', side: 'right' },                     // "Save as…": asks for more first
  browse:     { glyph: '…', side: 'right' },
  truncated:  { glyph: '~', side: 'right' },
  add:        { glyph: '+', side: 'right' },
  decrement:  { glyph: '-' },
  increment:  { glyph: '+' },
  close:      { glyph: '×', side: 'right' },
  minimise:   { glyph: '_' },                                    // window to the taskbar
  maximise:   { glyph: '□' },                                    // window fills the desk
  restore:    { glyph: '▣' },                                    // maximised window back to its size
  help:       { glyph: '?' },                                    // [ ? ] shows help in place
  play:       { glyph: '▶' },
  pause:      { glyph: '⏸' },
  stop:       { glyph: '■' },
  sortAsc:    { glyph: '↑', side: 'right' },
  sortDesc:   { glyph: '↓', side: 'right' },
  drag:       { glyph: '⠿', side: 'left' },
  next:       { glyph: '→', side: 'right' },
  previous:   { glyph: '←', side: 'left' },
});

/** Glyphs forbidden anywhere: look-alikes of a mark above that would blur its meaning. Emoji are caught separately. */
export const PROHIBITED_GLYPHS = Object.freeze(['✕', '✗', '✓', '○', '●', '⌄', '▮', '▲', '▼', '►', '◄', '−']);

/** Glyphs legal only in one role. */
export const RESERVED_GLYPHS = Object.freeze({
  '↑': 'sortAsc', '↓': 'sortDesc', '▶': 'play', '→': 'next', '←': 'previous', '…': 'more', '~': 'truncated', '×': 'close', '□': 'maximise', '▣': 'restore',
});
const SAME_MEANING = Object.freeze({ more: ['browse'], truncated: [] });

export class GlyphSet {
  constructor(table = GLYPHS) {
    this.table = table;
  }

  /** Glyph for a role, optionally in a state ('collapsed' | 'expanded'). */
  get(role, state) {
    const entry = this.table[role];
    if (!entry) throw new Error(`Unknown glyph role "${role}"`);
    if (entry.glyph) return entry.glyph;
    if (!state || !(state in entry)) throw new Error(`Glyph role "${role}" needs state collapsed|expanded`);
    return entry[state];
  }

  side(role) {
    return this.table[role]?.side ?? 'right';
  }

  /** True when a glyph is used in a role it is not reserved for. */
  misused(glyph, role) {
    const owner = RESERVED_GLYPHS[glyph];
    return Boolean(owner && owner !== role && !(SAME_MEANING[owner] ?? []).includes(role));
  }

  /** Characters in text that the law forbids, plus any emoji. */
  findProhibited(text = '') {
    const hits = PROHIBITED_GLYPHS.filter((g) => text.includes(g));
    const emoji = text.match(/\p{Extended_Pictographic}/gu) ?? [];
    const allowed = new Set(Object.values(this.table).flatMap((e) => [e.glyph, e.collapsed, e.expanded]).filter(Boolean));
    return [...hits, ...emoji.filter((e) => !allowed.has(e))];
  }
}

export const glyphs = new GlyphSet();
