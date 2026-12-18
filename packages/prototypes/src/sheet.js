/**
 * Sheet — one surface of whole-cell boxes and the cuts between them.
 * Boxes carry text, art or controls; lines never belong to a box. Every line is a cut in one
 * CutSet, drawn once on top in a single pixel-snapped layer, so shared edges are one line and
 * every join meets exactly.
 *
 * Text inset (judgement call, 18 Dec): text keeps one empty cell between itself and any cut,
 * so a box of w cells holds w − 2 letters; longer text ends in "~".
 */
import { CutSet } from '@einoder/system/cuts.js';
import { textGrid } from '@einoder/system/textgrid.js';

export const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (ch) => `&#${ch.charCodeAt(0)};`);
const n = (v) => Math.round(v * 1000) / 1000;

export class Sheet {
  /** g: { c, l }; origin: the surface's page position in CSS px, for pixel snapping. */
  constructor(g, { ox = 0, oy = 0, cols = 0, frame = null } = {}) {
    Object.assign(this, { g, ox, oy, cols, frame });
    this.parts = [];
    this.cuts = new CutSet();
    this.bottom = 0;
  }

  static dpr() { return globalThis.devicePixelRatio || 1; }

  /** Inset text for a box w cells wide: a cell each side, cut with "~". */
  static text(s, w, align = 'left') {
    if (w < 3) return textGrid.pad(s, w, align);
    return ` ${textGrid.pad(s, w - 2, align)} `;
  }

  /** Box edges snapped to device pixels from the surface origin, so boxes that touch share one edge. */
  style(x, y, w, h) {
    const { c, l } = this.g; const d = Sheet.dpr(); const { ox, oy } = this;
    const at = (v, o) => Math.round((o + v) * d) / d - o;
    const L = at(x * c, ox); const T = at(y * l, oy);
    return `left:${n(L)}px;top:${n(T)}px;width:${n(at((x + w) * c, ox) - L)}px;height:${n(at((y + h) * l, oy) - T)}px`;
  }

  /**
   * A box of whole cells. text: plain text set with the inset; html: raw markup instead.
   * edges: true for all four sides, or { top, right, bottom, left }.
   */
  cell(x, y, w, h, { cls = '', attrs = '', html, text, align, edges } = {}) {
    const inner = html ?? (text != null ? esc(Sheet.text(text, w, align)) : '');
    this.parts.push(`<div class="b ${cls}" style="${this.style(x, y, w, h)}" ${attrs}>${inner}</div>`);
    if (edges) this.cuts.rect(x, y, w, h, edges === true ? {} : { top: false, right: false, bottom: false, left: false, ...edges });
    this.bottom = Math.max(this.bottom, y + h);
    return this;
  }

  raw(html, bottom = 0) { this.parts.push(html); this.bottom = Math.max(this.bottom, bottom); return this; }

  hline(y, x1 = 0, x2 = this.cols) { this.cuts.hline(y, x1, x2); return this; }
  vline(x, y1, y2) { this.cuts.vline(x, y1, y2); return this; }

  /**
   * Markup for the surface. `inner`: cuts on the surface's own outer edge are left out (the
   * frame around it already draws them).
   */
  html({ inner = false } = {}) {
    let cuts = this.cuts;
    if (inner) {
      cuts = new CutSet();
      for (const s of this.cuts.segments()) {
        const vertical = s.x1 === s.x2;
        if (vertical && (s.x1 <= 0 || s.x1 >= this.cols)) continue;
        if (!vertical && s.y1 <= 0) continue;
        if (vertical) cuts.vline(s.x1, s.y1, s.y2); else cuts.hline(s.y1, s.x1, s.x2);
      }
    }
    const { c, l } = this.g;
    const svg = cuts.svg(this.g, { dpr: Sheet.dpr(), ox: this.ox, oy: this.oy, w: this.cols * c + 2, h: this.bottom * l + 2 });
    return `${this.parts.join('')}${svg}`;
  }

  /** Height in px of everything drawn (for scrolling content). */
  get height() { return this.bottom * this.g.l; }
}
