/**
 * TreeDrawing — a CellTreeLayout drawn on a Sheet: rails and arms become cuts, labels become
 * whole-cell boxes. The gap shrinks until the tree fits; past that it says [FAIL] in place.
 */
import { CellTreeLayout } from '@einoder/system/cellvariants.js';
import { textGrid } from '@einoder/system/textgrid.js';
import { esc } from './sheet.js';

export class TreeDrawing {
  constructor(aesthetic, g) { this.aesthetic = aesthetic; this.g = g; }

  /**
   * Draw `data` with its root label at (x, y) in cells, in `cols` cells.
   * label(box) → { cls, attrs } for each label box. Returns the row after the tree.
   */
  draw(sheet, data, { x, y, cols, label = () => ({}) }) {
    const g = this.g;
    const room = cols - 2 * x; // the same clear space on the right as on the left
    const gap = CellTreeLayout.fitGap(this.aesthetic, g, data, room, { uppercase: false });
    const r = new CellTreeLayout(this.aesthetic, { grid: g, uppercase: false, gap }).compute(data, { x: x * g.c, y: y * g.l });
    if (r.width > room * g.c) {
      sheet.cell(0, y, cols, 1, { cls: 'fail', text: `[FAIL] Tree is ${Math.round(r.width / g.c)} cells, ${room} fit` });
      return y + 1;
    }
    for (const ln of r.lines) {
      if (ln.kind === 'tick') continue;
      const [x1, y1, x2, y2] = [ln.x1 / g.c, ln.y1 / g.l, ln.x2 / g.c, ln.y2 / g.l];
      if (y1 === y2) sheet.hline(y1, x1, x2); else sheet.vline(x1, y1, y2);
    }
    let bottom = y + 1;
    for (const b of r.boxes.slice(1)) {
      if (b.role !== 'label') continue;
      const bx = Math.round(b.x / g.c); const by = Math.round(b.y / g.l);
      const { cls = '', attrs = '' } = label(b);
      sheet.cell(bx, by, textGrid.cells(b.text), 1, { cls, attrs, html: esc(b.text) });
      bottom = Math.max(bottom, by + 1);
    }
    return bottom;
  }
}
