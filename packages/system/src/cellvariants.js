/**
 * Cell variants — the content layouts on the letter grid (grid.mode 'cells').
 * Every box is whole cells wide and whole lines tall, measured line to line, with lines on
 * the cut, so DesignAudit's WholeCellRule holds for them as it does for PageFrame.
 *
 *   CellTreeLayout     index tree: rows are one line, columns whole cells, descriptions at F
 *   CellGridLayout     gallery cards that divide the width: no gutters, one line between cards
 *   CellMasonryLayout  natural-height images rounded to whole lines, columns at least `minCols` cells
 *
 * `grid` is a CellGrid fit ({ f, c, l }). Widths passed to compute() are in cells.
 * Judgement calls (18 Dec) are noted on each class and logged in docs/siteboy-ui-analysis.md.
 */
import { TreeLayout, MasonryLayout } from './variants.js';
import { TextGrid } from './textgrid.js';

const box = (id, parent, role, x, y, w, h, extra = {}) => ({
  id, parent, role, x, y, w, h, cut: true, borders: { top: 0, right: 0, bottom: 0, left: 0 }, ...extra,
});

/** Split n cells into k whole parts, the larger parts first (e.g. 49 / 2 → 25, 24). */
export function splitCells(n, k) {
  const base = Math.floor(n / k);
  const extra = n - base * k;
  return Array.from({ length: k }, (_, i) => base + (i < extra ? 1 : 0));
}

/**
 * CellTreeLayout — TreeLayout with rows of one line (not 2F) and descriptions at F
 * (nothing below F), word-wrapped to whole lines. Column maths is unchanged: SiteBoy's
 * n = 6c spacing is already whole cells.
 */
export class CellTreeLayout extends TreeLayout {
  constructor(aesthetic, { grid, gap = 6, ...opts } = {}) {
    super(aesthetic, opts);
    if (!grid) throw new Error('CellTreeLayout needs a grid ({ f, c, l })');
    this.grid = grid;
    this.gap = gap;
    this.text = new TextGrid();
  }

  /** SiteBoy's column maths with the rail gap n = gap·c (SiteBoy: 6). */
  geometry(root) {
    const maxW = {};
    this.visible(root, (n) => { maxW[n.depth] = Math.max(maxW[n.depth] ?? 0, this.textWidth(n.label)); });
    const c = this.charW; const n = this.gap * c;
    const geo = {};
    let labelX = 0;
    for (const d of Object.keys(maxW).map(Number).sort((a, b) => a - b)) {
      const railX = labelX + c + maxW[d] + c + n;
      geo[d] = { labelX, railX, maxW: maxW[d] };
      labelX = railX + n;
    }
    return geo;
  }

  /**
   * The widest rail gap (6 down to 2 cells) at which the tree fits `cols` cells; 2 if none does.
   * Judgement call (18 Dec): on a phone SiteBoy's fixed 6-cell gap pushes a three-level tree
   * past 48 cells, so the gap shrinks before anything is cut.
   */
  static fitGap(aesthetic, grid, data, cols, opts = {}) {
    for (let gap = 6; gap >= 2; gap--) {
      const w = new CellTreeLayout(aesthetic, { ...opts, grid, gap }).compute(data).width;
      if (w <= cols * grid.c + 1e-6) return gap;
    }
    return 2;
  }

  get f() { return this.grid.f; }
  get charW() { return this.grid.c; }
  get rowH() { return this.grid.l; }

  descHeight(text, width) {
    return this.text.wrap(text, Math.max(1, Math.floor(width / this.grid.c + 1e-9))).length * this.grid.l;
  }

  compute(data, at = {}) {
    const out = super.compute(data, at);
    // Lines keep one clear cell from every label (the text inset), and a folded node shows ▸ in
    // its label instead of an arm and a tick.
    const c = this.grid.c;
    const folded = new Set(out.lines.filter((ln) => ln.kind === 'tick').map((ln) => ln.node));
    out.lines = out.lines.filter((ln) => !folded.has(ln.node) || ln.kind === 'stub').map((ln) => {
      if (ln.kind === 'arm') return { ...ln, x1: ln.x1 + c };
      if (ln.kind === 'stub') return { ...ln, x2: ln.x2 - c };
      return ln;
    });
    const [root, ...rest] = out.boxes;
    root.cut = true;
    root.grid = { mode: 'cells', ...this.grid };
    root.w = Math.ceil(root.w / this.grid.c - 1e-9) * this.grid.c;
    for (const b of rest) {
      b.cut = true;
      if (b.role === 'description') {
        b.fontSize = this.f;
        b.w = Math.floor(b.w / this.grid.c + 1e-9) * this.grid.c;
        b.lines = this.text.wrap(b.text, Math.round(b.w / this.grid.c));
        b.h = b.lines.length * this.grid.l;
      }
    }
    return out;
  }
}

/**
 * CellGridLayout — gallery cards that divide the content width exactly (space is divided, not
 * filled): k columns of whole cells, larger columns first; one line on each cut between cards.
 * A card is an image of `imageRows` lines (nearest to square for its width; the art is cropped
 * by at most half a line) over a one-line label. With an odd count the last card spans the row.
 */
export class CellGridLayout {
  constructor(aesthetic, { grid, columns = 2, minCols = 16, labelRows = 1 } = {}) {
    if (!grid) throw new Error('CellGridLayout needs a grid ({ f, c, l })');
    Object.assign(this, { aesthetic, grid, columns, minCols, labelRows });
  }

  /** Columns that fit: at most `columns`, each at least `minCols` cells. */
  columnsFor(cols, count) {
    return Math.max(1, Math.min(this.columns, Math.floor(cols / this.minCols), count || 1));
  }

  /** Image height in lines nearest to a square of `cells` cells. */
  imageRows(cells) { return Math.max(1, Math.round((cells * this.grid.c) / this.grid.l)); }

  compute(items, { x = 0, y = 0, cols }) {
    const { c, l } = this.grid;
    const k = this.columnsFor(cols, items.length);
    const boxes = [box('grid', null, 'grid', x, y, cols * c, 0, { grid: { mode: 'cells', ...this.grid } })];
    let row = 0; let i = 0; let r = 0;
    while (i < items.length) {
      const span = Math.min(k, items.length - i);
      const widths = splitCells(cols, span);
      const rows = Math.max(...widths.map((w) => this.imageRows(w))) + this.labelRows;
      let left = 0;
      widths.forEach((w, j) => {
        const it = items[i];
        const id = it.id ?? `card-${i}`;
        const bx = x + left * c; const by = y + row * l;
        const borders = { top: r > 0 ? 1 : 0, right: 0, bottom: 0, left: j > 0 ? 1 : 0, };
        boxes.push(
          box(id, 'grid', 'card', bx, by, w * c, rows * l, { borders, index: i, cells: w, lines: rows }),
          box(`${id}-image`, id, 'image', bx, by, w * c, (rows - this.labelRows) * l, { index: i }),
          box(`${id}-label`, id, 'label', bx, by + (rows - this.labelRows) * l, w * c, this.labelRows * l,
            { index: i, text: String(it.label ?? ''), fontSize: this.grid.f }),
        );
        left += w; i++;
      });
      row += rows; r++;
    }
    boxes[0].h = row * l;
    return { boxes, width: cols * c, height: row * l, columns: k };
  }
}

/**
 * CellMasonryLayout — MasonryLayout on the letter grid. Column count comes from width in cells
 * (each column at least `minCols` cells), not px breakpoints, so it follows F like everything else.
 * Heights are rounded to whole lines; reading order is balanced down each column as before.
 */
export class CellMasonryLayout {
  constructor(aesthetic, { grid, minCols = 20, maxColumns = 4, order = 'balanced' } = {}) {
    if (!grid) throw new Error('CellMasonryLayout needs a grid ({ f, c, l })');
    Object.assign(this, { aesthetic, grid, minCols, maxColumns, order });
  }

  columnsFor(cols, count) {
    return Math.max(1, Math.min(this.maxColumns, Math.floor(cols / this.minCols), count || 1));
  }

  compute(items, { x = 0, y = 0, cols }) {
    const { c, l } = this.grid;
    const k = this.columnsFor(cols, items.length);
    const widths = splitCells(cols, k);
    const aspect = (it) => it.aspect ?? (it.width && it.height ? it.width / it.height : 1);
    // Every column is within a cell of the others, so heights use the first column's width.
    const lines = items.map((it) => Math.max(2, Math.round((widths[0] * c) / aspect(it) / l)));
    const columnOf = new Array(items.length);
    if (this.order === 'balanced') {
      MasonryLayout.balance(lines, k).forEach(([a, b], col) => { for (let i = a; i < b; i++) columnOf[i] = col; });
    } else {
      const fill = new Array(k).fill(0);
      lines.forEach((h, i) => {
        let col = 0;
        for (let j = 1; j < k; j++) if (fill[j] < fill[col]) col = j;
        columnOf[i] = col; fill[col] += h;
      });
    }
    const lefts = widths.map((_, j) => widths.slice(0, j).reduce((a, b) => a + b, 0));
    const tops = new Array(k).fill(0);
    const boxes = [box('masonry', null, 'grid', x, y, cols * c, 0, { grid: { mode: 'cells', ...this.grid } })];
    items.forEach((it, i) => {
      const col = columnOf[i];
      const borders = { top: tops[col] > 0 ? 1 : 0, right: 0, bottom: 0, left: col > 0 ? 1 : 0 };
      boxes.push(box(it.id ?? `item-${i}`, 'masonry', 'image', x + lefts[col] * c, y + tops[col] * l,
        widths[col] * c, lines[i] * l, { borders, column: col, index: i, cells: widths[col], lines: lines[i] }));
      tops[col] += lines[i];
    });
    const height = Math.max(0, ...tops) * l;
    boxes[0].h = height;
    return { boxes, width: cols * c, height, columns: k };
  }
}
