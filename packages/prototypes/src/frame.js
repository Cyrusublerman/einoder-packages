/**
 * SiteFrame — the page frame for the prototypes, built as a cut Partition on the CellGrid:
 *   header   title | [ ☼ ]                        one line
 *   tabs     one share per section                 one line (current = inverse)
 *            where a label would be cut: one row ▸ <page>, opening in place to ▾ Pages and one row per page
 *   content  what is left
 *   footer   key strip | check tag                 one line
 * The frame's origin is snapped to a device pixel, so every cut lands on the same pixel grid.
 */
import { CellGrid } from '@einoder/system/cellgrid.js';
import { Partition } from '@einoder/system/layout.js';
import { splitCells } from '@einoder/system/cellvariants.js';

export class SiteFrame {
  static TOGGLE = '[ \u263c ]';
  static TAG = 8; // "[ OK ]" and a cell each side

  constructor(aesthetic, sections) {
    this.aesthetic = aesthetic;
    this.sections = sections;
  }

  fit(viewport, dpr = 1) {
    const m = this.aesthetic.marginPx();
    const g = new CellGrid(this.aesthetic).fit({ w: viewport.w - 2 * m, h: viewport.h - 2 * m });
    const snap = (v) => Math.round(v * dpr) / dpr;
    return { ...g, rect: { x: snap(m), y: snap(m + g.slack / 2), w: g.w, h: g.h } };
  }

  /** True when every section label, with a clear cell each side, fits its even share of one row. */
  tabsFit(cols) {
    return splitCells(cols, this.sections.length).every((w, i) => [...this.sections[i].label].length + 2 <= w);
  }

  /**
   * The navigation rows. Tabs that fit stay one row of tabs. Where a label would be cut, the tabs
   * become a vertical list (judgement call, 19 Dec, by rules LA111 and CT167; never two rows of tabs,
   * NA077, and never a cut label, LA027): one row with the current page, opened in place.
   */
  navRows(g, C, L) {
    const row = (id, kids) => Partition.row(id, kids, { size: L(1), role: 'control' });
    if (this.tabsFit(g.cols)) {
      return [row('tabs', splitCells(g.cols, this.sections.length).map((w, i) => Partition.leaf(`tab-${this.sections[i].id}`, C(w), 'cell')))];
    }
    const toggle = row('nav', [Partition.leaf('nav-toggle', C(g.cols), 'cell')]);
    if (!this.navOpen) return [toggle];
    return [toggle, ...this.sections.map((x) => row(`nav-${x.id}`, [Partition.leaf(`tab-${x.id}`, C(g.cols), 'cell')]))];
  }

  compute(viewport, dpr = 1) {
    const g = this.fit(viewport, dpr);
    const C = (n) => n * g.c;
    const L = (n) => n * g.l;
    const toggle = [...SiteFrame.TOGGLE].length + 2;
    const rows = this.navRows(g, C, L);
    const tree = Partition.column('frame', [
      Partition.row('header', [
        Partition.leaf('header-title', C(g.cols - toggle), 'cell'),
        Partition.leaf('header-toggle', C(toggle), 'cell'),
      ], { size: L(1), role: 'control' }),
      ...rows,
      Partition.leaf('content', L(g.rows - 2 - rows.length), 'surface'),
      Partition.row('footer', [
        Partition.leaf('footer-keys', C(g.cols - SiteFrame.TAG), 'cell'),
        Partition.leaf('footer-check', C(SiteFrame.TAG), 'cell'),
      ], { size: L(1), role: 'control' }),
    ]);
    const boxes = tree.layout(g.rect, { line: this.aesthetic.params.line, cut: true });
    boxes[0].grid = { mode: 'cells', f: g.f, c: g.c, l: g.l, cols: g.cols, rows: g.rows };
    const parents = new Set(boxes.map((b) => b.parent));
    const cells = boxes.filter((b) => !parents.has(b.id)).map((b) => ({
      id: b.id,
      x: Math.round((b.x - g.rect.x) / g.c), y: Math.round((b.y - g.rect.y) / g.l),
      w: Math.round(b.w / g.c), h: Math.round(b.h / g.l),
    }));
    const content = cells.find((b) => b.id === 'content');
    // The content surface's origin is where the frame actually draws it: on a device pixel.
    const snap = (v) => Math.round(v * dpr) / dpr;
    return { g, boxes, cells, content: { cols: g.cols, rows: content.h, x: 0, y: content.y, ox: g.rect.x, oy: snap(g.rect.y + content.y * g.l) } };
  }
}
