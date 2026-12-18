/**
 * TextScreen — a cols × rows character buffer, the way a terminal or a text-mode desktop draws.
 * Every mark is a character, so every element is whole cells by construction. Attributes are
 * the lexicon's: inv (focus / current), b (look here), dim (unavailable), ok / fail / warn (status).
 * Regions map a pressed cell back to an action.
 */
import { Dom, esc } from './dom.js';

export const BOX = {
  single: { h: '\u2500', v: '\u2502', tl: '\u250c', tr: '\u2510', bl: '\u2514', br: '\u2518' },
  double: { h: '\u2550', v: '\u2551', tl: '\u2554', tr: '\u2557', bl: '\u255a', br: '\u255d' },
};

export class TextScreen {
  constructor(cols, rows) {
    this.cols = cols; this.rows = rows;
    this.ch = Array.from({ length: rows }, () => new Array(cols).fill(' '));
    this.at = Array.from({ length: rows }, () => new Array(cols).fill(''));
    this.regions = [];
  }

  put(x, y, text, cls = '') {
    if (y < 0 || y >= this.rows) return;
    [...String(text)].forEach((ch, i) => {
      const cx = x + i;
      if (cx >= 0 && cx < this.cols) { this.ch[y][cx] = ch; this.at[y][cx] = cls; }
    });
  }

  fill(x, y, w, h, ch = ' ', cls = '') {
    for (let j = 0; j < h; j++) this.put(x, y + j, ch.repeat(Math.max(0, w)), cls);
  }

  /** A box drawn in line characters; title sits in the top edge, foot in the bottom edge. */
  box(x, y, w, h, { double = false, title = '', foot = '', cls = '' } = {}) {
    const s = double ? BOX.double : BOX.single;
    this.fill(x, y, w, h);
    this.put(x, y, s.tl + s.h.repeat(w - 2) + s.tr, cls);
    for (let j = 1; j < h - 1; j++) { this.put(x, y + j, s.v, cls); this.put(x + w - 1, y + j, s.v, cls); }
    this.put(x, y + h - 1, s.bl + s.h.repeat(w - 2) + s.br, cls);
    if (title) this.put(x + 2, y, ` ${[...title].slice(0, w - 6).join('')} `, cls);
    if (foot) { const f = ` ${foot} `; this.put(x + w - 2 - [...f].length, y + h - 1, f, cls); }
  }

  region(x, y, w, h, act) { this.regions.push({ x, y, w, h, act }); }

  /** The action under a cell: the last region registered wins (drawn on top). */
  hit(x, y) {
    for (let i = this.regions.length - 1; i >= 0; i--) {
      const r = this.regions[i];
      if (x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h) return r.act;
    }
    return null;
  }

  /** One whole-cell box per row, runs of one attribute as spans. */
  html(g) {
    return this.ch.map((row, y) => {
      let out = ''; let run = ''; let cls = this.at[y][0];
      const flush = () => { if (run) out += cls ? `<span class="${cls}">${esc(run)}</span>` : esc(run); run = ''; };
      row.forEach((ch, x) => { if (this.at[y][x] !== cls) { flush(); cls = this.at[y][x]; } run += ch; });
      flush();
      return Dom.cells(g, 0, y, this.cols, 1, { cls: 'row', html: out });
    }).join('');
  }
}
