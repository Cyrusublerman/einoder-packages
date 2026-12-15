/**
 * Glyph catalogue — Semiotics standard. One glyph per signifier role,
 * fixed side, and a list of glyphs the law prohibits.
 */
export const GLYPHS = Object.freeze({
  disclosure: { collapsed: '▸', expanded: '▾', side: 'left' },   // content section
  structural: { collapsed: '+', expanded: '−', side: 'right' },  // structural block
  dropdown:   { glyph: '▾', side: 'right' },
  add:        { glyph: '+', side: 'right' },
  close:      { glyph: '×', side: 'right' },
  browse:     { glyph: '…', side: 'right' },
  play:       { glyph: '▶' },
  pause:      { glyph: '⏸' },
  stop:       { glyph: '■' },
  sortAsc:    { glyph: '▲', side: 'right' },
  sortDesc:   { glyph: '▼', side: 'right' },
  drag:       { glyph: '⠿', side: 'left' },
  checked:    { glyph: '✓' },
  unchecked:  { glyph: '○' },
  next:       { glyph: '→', side: 'right' },
  previous:   { glyph: '←', side: 'left' },
});

/** Glyphs the law forbids in any context (semiotics §7). Emoji are caught separately. */
export const PROHIBITED_GLYPHS = Object.freeze(['✕', '✗', '⌄', '▮']);

/** Glyphs that are legal only in one role (semiotics §7). */
export const RESERVED_GLYPHS = Object.freeze({ '▼': 'sortDesc', '▶': 'play', '→': 'next', '←': 'previous' });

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
    return Boolean(owner && owner !== role);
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
