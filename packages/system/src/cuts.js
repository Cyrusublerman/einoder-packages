/**
 * CutSet — every line on a surface, kept as cuts on the letter grid and drawn in one layer.
 * A line is never owned by a box: boxes add their edges, shared edges merge, and the layer draws
 * each run once. Coordinates are in cells (x) and lines (y); halves are allowed for text-mode
 * lines that run through the middle of a cell.
 *
 * Drawing snaps every cut to whole device pixels, `weight` device pixels thick (≈ 1 CSS px at any
 * density), and runs each segment from the outer edge of the line it starts on to the outer edge
 * of the line it ends on, so joins and corners meet with no gap and no overhang.
 *
 *   const cuts = new CutSet().rect(0, 0, 48, 3).hline(1, 0, 48);
 *   cuts.svg({ c: 8.4, l: 21 }, { dpr: 2.625 })  → '<svg …><path d="M…"/></svg>'
 */
export class CutSet {
  constructor() {
    this.h = new Map(); // y → [[x1, x2], …]
    this.v = new Map(); // x → [[y1, y2], …]
  }

  static add(map, at, a, b) {
    if (b < a) [a, b] = [b, a];
    if (b === a) return;
    if (!map.has(at)) map.set(at, []);
    map.get(at).push([a, b]);
  }

  hline(y, x1, x2) { CutSet.add(this.h, y, x1, x2); return this; }
  vline(x, y1, y2) { CutSet.add(this.v, x, y1, y2); return this; }

  /** The edges of a box; `sides` picks which (default all four). */
  rect(x, y, w, h, { top = true, right = true, bottom = true, left = true } = {}) {
    if (top) this.hline(y, x, x + w);
    if (bottom) this.hline(y + h, x, x + w);
    if (left) this.vline(x, y, y + h);
    if (right) this.vline(x + w, y, y + h);
    return this;
  }

  /** Take away every part of every cut that lies strictly inside a box (an overlay hides it). */
  clear(x, y, w, h) {
    const cut = (map, lo, hi, a0, a1) => {
      for (const [at, runs] of map) {
        if (at <= lo || at >= hi) continue;
        map.set(at, runs.flatMap(([a, b]) => [[a, Math.min(b, a0)], [Math.max(a, a1), b]].filter(([p, q]) => q > p)));
      }
    };
    cut(this.h, y, y + h, x, x + w);
    cut(this.v, x, x + w, y, y + h);
    return this;
  }

  /** Merge touching and overlapping runs on each cut. */
  static merge(list) {
    const s = [...list].sort((p, q) => p[0] - q[0]);
    const out = [];
    for (const [a, b] of s) {
      const last = out[out.length - 1];
      if (last && a <= last[1]) last[1] = Math.max(last[1], b);
      else out.push([a, b]);
    }
    return out;
  }

  /** Merged segments as { x1, y1, x2, y2 } in cell units. */
  segments() {
    const out = [];
    for (const [y, runs] of this.h) for (const [a, b] of CutSet.merge(runs)) out.push({ x1: a, y1: y, x2: b, y2: y });
    for (const [x, runs] of this.v) for (const [a, b] of CutSet.merge(runs)) out.push({ x1: x, y1: a, x2: x, y2: b });
    return out;
  }

  /**
   * Device-pixel rectangles for every segment, in CSS px relative to the surface origin.
   * ox, oy: the surface's position on the page, so snapping is to the page's device pixels.
   */
  rects(g, { dpr = 1, ox = 0, oy = 0 } = {}) {
    const k = Math.max(1, Math.round(dpr));
    const start = (v, o) => Math.round((o + v) * dpr - k / 2);
    const out = [];
    for (const s of this.segments()) {
      const x0 = start(s.x1 * g.c, ox); const y0 = start(s.y1 * g.l, oy);
      const x1 = start(s.x2 * g.c, ox) + k; const y1 = start(s.y2 * g.l, oy) + k;
      out.push({ x: x0 / dpr - ox, y: y0 / dpr - oy, w: (x1 - x0) / dpr, h: (y1 - y0) / dpr });
    }
    return out;
  }

  /** One SVG layer: a single filled path of pixel-aligned rectangles. */
  svg(g, { dpr = 1, ox = 0, oy = 0, w = 0, h = 0, cls = 'cuts' } = {}) {
    const r = (v) => Math.round(v * 1000) / 1000;
    const d = this.rects(g, { dpr, ox, oy }).map((q) => `M${r(q.x)} ${r(q.y)}h${r(q.w)}v${r(q.h)}h${r(-q.w)}z`).join('');
    return `<svg class="${cls}" width="${r(w)}" height="${r(h)}" shape-rendering="crispEdges" aria-hidden="true"><path fill="currentColor" d="${d}"/></svg>`;
  }
}
