/**
 * TreeDrawing — a CellTreeLayout drawn on a Sheet: rails and arms become cuts, labels become
 * whole-cell boxes. The tree keeps SiteBoy's 6-letter rail gap. When it is wider than its room it
 * does not shrink or fail: it sits in a pan box that scrolls freely sideways (Ali, 19 Dec: "The home
 * tree doesn't have to fit. It should be freely scrollable."), dragged with a mouse or swiped, as the
 * older SiteBoy home did. A row above it shows which letters are in view ("1-34 of 59").
 */
import { CellTreeLayout } from '@einoder/system/cellvariants.js';
import { textGrid } from '@einoder/system/textgrid.js';
import { Sheet, esc } from './sheet.js';

export class TreeDrawing {
  constructor(aesthetic, g) { this.aesthetic = aesthetic; this.g = g; }

  /**
   * Draw `data` with its root label at (x, y) in cells, in `cols` cells.
   * label(box) → { cls, attrs } for each label box. Returns the row after the tree.
   */
  draw(sheet, data, { x, y, cols, label = () => ({}) }) {
    const g = this.g;
    const room = cols - 2 * x; // the same clear space on the right as on the left
    const r = new CellTreeLayout(this.aesthetic, { grid: g, uppercase: false }).compute(data, { x: 0, y: 0 });
    const wide = Math.ceil(r.width / g.c - 1e-9);
    if (wide <= room) return this.paint(sheet, r, x, y, label);
    // Wider than its room: its own surface inside a pan box. One letter is kept clear at the right end.
    const count = `1-${room} of ${wide + 1}`;
    sheet.cell(cols - count.length - 2, y, count.length + 2, 1, { attrs: 'data-pancount aria-live="polite"', text: count });
    y += 1;
    const d = Sheet.dpr(); const snap = (v) => Math.round(v * d) / d;
    const inner = new Sheet(g, { ox: snap(sheet.ox + x * g.c), oy: snap(sheet.oy + y * g.l), cols: wide + 1 });
    const rows = this.paint(inner, r, 0, 0, label);
    sheet.cell(x, y, room, rows, {
      cls: 'pan', attrs: `data-pan="${wide + 1}" role="region" aria-label="Tree, scrolls sideways" tabindex="0"`,
      html: `<div style="position:relative;width:${(wide + 1) * g.c}px;height:${rows * g.l}px">${inner.html()}</div>`,
    });
    return y + rows;
  }

  /** Lines and labels of a computed tree at (x, y) in cells. Returns the row after the tree. */
  paint(sheet, r, x, y, label) {
    const g = this.g;
    for (const ln of r.lines) {
      if (ln.kind === 'tick') continue;
      const [x1, y1, x2, y2] = [ln.x1 / g.c + x, ln.y1 / g.l + y, ln.x2 / g.c + x, ln.y2 / g.l + y];
      if (y1 === y2) sheet.hline(y1, x1, x2); else sheet.vline(x1, y1, y2);
    }
    let bottom = y + 1;
    for (const b of r.boxes.slice(1)) {
      if (b.role !== 'label') continue;
      const bx = Math.round(b.x / g.c) + x; const by = Math.round(b.y / g.l) + y;
      const { cls = '', attrs = '' } = label(b);
      sheet.cell(bx, by, textGrid.cells(b.text), 1, { cls, attrs, html: esc(b.text) });
      bottom = Math.max(bottom, by + 1);
    }
    return bottom;
  }
}

/**
 * PanControl — mouse drag pans a .pan box sideways and its page up and down; touch and the
 * scroll wheel use the browser's own scrolling. A press that became a drag opens nothing.
 * The count above the box follows what is in view. No motion of its own: it moves only as you move.
 */
export class PanControl {
  static THRESHOLD = 4; // px before a press counts as a drag

  constructor(root) {
    this.root = root; this.drag = null; this.moved = false;
    root.addEventListener('pointerdown', (e) => this.down(e));
    root.addEventListener('pointermove', (e) => this.move(e));
    root.addEventListener('pointerup', () => this.up());
    root.addEventListener('pointercancel', () => this.up());
    root.addEventListener('click', (e) => { if (this.moved) { e.stopPropagation(); e.preventDefault(); this.moved = false; } }, true);
    root.addEventListener('scroll', (e) => { if (e.target.classList?.contains('pan')) PanControl.count(e.target); }, true);
  }

  down(e) {
    const pan = e.target.closest?.('.pan');
    if (!pan || e.pointerType !== 'mouse' || e.button !== 0) return;
    const page = pan.closest('.scroll');
    this.drag = { pan, page, x: e.clientX, y: e.clientY, l: pan.scrollLeft, t: page?.scrollTop ?? 0, id: e.pointerId };
    this.moved = false;
  }

  move(e) {
    const d = this.drag;
    if (!d) return;
    const dx = e.clientX - d.x; const dy = e.clientY - d.y;
    if (!this.moved && Math.abs(dx) + Math.abs(dy) < PanControl.THRESHOLD) return;
    if (!this.moved) { this.moved = true; try { d.pan.setPointerCapture(d.id); } catch { /* gone */ } }
    d.pan.scrollLeft = d.l - dx;
    if (d.page) d.page.scrollTop = d.t - dy;
  }

  up() { this.drag = null; }

  /** "first-last of total" letters in view, in the row above the pan box. */
  static count(pan) {
    const tag = pan.parentElement?.querySelector?.('[data-pancount]');
    if (!tag) return;
    const total = Number(pan.dataset.pan); const c = pan.scrollWidth / total;
    const first = Math.min(total, Math.round(pan.scrollLeft / c) + 1);
    const last = Math.min(total, first + Math.round(pan.clientWidth / c) - 1);
    const text = `${first}-${last} of ${total}`;
    const w = Math.round(tag.getBoundingClientRect().width / c);
    tag.textContent = ` ${text.padStart(w - 2)} `;
  }
}
