/**
 * TextScreen — a cols × rows character buffer, the way a terminal or a text-mode desktop draws.
 * Every mark is a character, so every element is whole cells by construction. Attributes are
 * the lexicon's: inv (focus / current), b (look here), dim (unavailable), ok / fail / warn (status).
 * Window lines are not box-drawing characters (Fira Mono's do not span a 1.5F line, so they break
 * between rows): they are cuts on the cell edges, the same line on the cut as every other surface.
 * Regions map a pressed cell back to an action.
 */
import { CutSet } from '@einoder/system/cuts.js';
import { textGrid } from '@einoder/system/textgrid.js';
import { esc } from './sheet.js';

export class TextScreen {
  constructor(cols, rows) {
    this.cols = cols; this.rows = rows;
    this.ch = Array.from({ length: rows }, () => new Array(cols).fill(' '));
    this.at = Array.from({ length: rows }, () => new Array(cols).fill(''));
    this.regions = [];
    this.cuts = new CutSet();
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

  /**
   * A window: lines on the cut around it, a title row (inverse when it has focus, foot on the
   * right) and a cut under the title. Whatever was under it, text or lines, is covered.
   */
  box(x, y, w, h, { title = '', foot = '', focus = false } = {}) {
    this.panel(x, y, w, h);
    if (!title) return;
    const right = foot ? `${foot} ` : '';
    const left = textGrid.pad(` ${title}`, w - [...right].length);
    this.put(x, y, left + right, focus ? 'inv' : '');
    this.cuts.hline(y + 1, x, x + w);
  }

  /** An opaque box with lines on the cut and nothing else (menus). */
  panel(x, y, w, h) {
    this.fill(x, y, w, h);
    this.cuts.clear(x, y, w, h).rect(x, y, w, h);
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

  /** Draw onto a Sheet: one whole-cell box per row, runs of one attribute as spans, and the cuts. */
  draw(sheet) {
    this.ch.forEach((row, y) => {
      let out = ''; let run = ''; let cls = this.at[y][0];
      const flush = () => { if (run) out += cls ? `<span class="${cls}">${esc(run)}</span>` : esc(run); run = ''; };
      row.forEach((ch, x) => { if (this.at[y][x] !== cls) { flush(); cls = this.at[y][x]; } run += ch; });
      flush();
      sheet.cell(0, y, this.cols, 1, { cls: 'row', html: out });
    });
    for (const q of this.cuts.segments()) {
      if (q.x1 === q.x2) sheet.vline(q.x1, q.y1, q.y2); else sheet.hline(q.y1, q.x1, q.x2);
    }
    return sheet;
  }
}
