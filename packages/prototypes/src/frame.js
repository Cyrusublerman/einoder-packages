/**
 * SiteFrame — the page frame for the prototypes, built as a cut Partition on the CellGrid:
 *   header   title | section | [ ☼ ]            one line
 *   tabs     one equal share per section          one line (current = inverse)
 *   content  what is left
 *   footer   key strip | check tag                one line
 * Judgement call: the subheader carries the section tabs, so every section is one press away.
 */
import { CellGrid } from '@einoder/system/cellgrid.js';
import { Partition } from '@einoder/system/layout.js';
import { splitCells } from '@einoder/system/cellvariants.js';

export class SiteFrame {
  static TOGGLE = '[ \u263c ]';
  static TAG = 8; // "[ OK ]" with a cell each side

  constructor(aesthetic, sections) {
    this.aesthetic = aesthetic;
    this.sections = sections;
  }

  fit(viewport) {
    const m = this.aesthetic.marginPx();
    const g = new CellGrid(this.aesthetic).fit({ w: viewport.w - 2 * m, h: viewport.h - 2 * m });
    return { ...g, rect: { x: m, y: m + g.slack / 2, w: g.w, h: g.h } };
  }

  compute(viewport) {
    const g = this.fit(viewport);
    const C = (n) => n * g.c;
    const L = (n) => n * g.l;
    const toggle = [...SiteFrame.TOGGLE].length;
    const title = Math.floor(g.cols / 2);
    const tabs = splitCells(g.cols, this.sections.length);
    const tree = Partition.column('frame', [
      Partition.row('header', [
        Partition.leaf('header-title', C(title), 'cell'),
        Partition.leaf('header-section', C(g.cols - title - toggle), 'cell'),
        Partition.leaf('header-toggle', C(toggle), 'cell'),
      ], { size: L(1), role: 'control' }),
      Partition.row('tabs', tabs.map((w, i) => Partition.leaf(`tab-${this.sections[i].id}`, C(w), 'cell')), { size: L(1), role: 'control' }),
      Partition.leaf('content', L(g.rows - 3), 'surface'),
      Partition.row('footer', [
        Partition.leaf('footer-keys', C(g.cols - SiteFrame.TAG), 'cell'),
        Partition.leaf('footer-check', C(SiteFrame.TAG), 'cell'),
      ], { size: L(1), role: 'control' }),
    ]);
    const boxes = tree.layout(g.rect, { line: this.aesthetic.params.line, cut: true });
    boxes[0].grid = { mode: 'cells', f: g.f, c: g.c, l: g.l, cols: g.cols, rows: g.rows };
    const content = boxes.find((b) => b.id === 'content');
    return { g, boxes, content: { cols: g.cols, rows: g.rows - 3, x: content.x, y: content.y } };
  }
}
