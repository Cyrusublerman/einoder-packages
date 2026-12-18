import { CellGrid } from './cellgrid.js';

/**
 * Partition layout model — the Root Rectangle recursively split into rows and
 * columns. Produces measured boxes (x, y, w, h, borders) with border ownership
 * resolved by the stack rules:
 *   - the root owns its four outer edges;
 *   - in a column, every child but the first draws border-top;
 *   - in a row, every child but the first draws border-left.
 * Two border models (aesthetic grid.border):
 *   'cut'     — a line is centred on the cut between boxes. Boxes are measured line to line,
 *               so children tile the parent rect exactly and every share is an exact fraction.
 *               Each box's content is its rect minus one line (half on each side).
 *   'between' — SiteBoy: sizes are border-box and children tile the parent's inner box.
 * Ownership (who draws a line) is the same in both, so lines are never doubled.
 */
export class Partition {
  /**
   * @param {string} id
   * @param {{axis?: 'row'|'column', size?: number|null, role?: string, children?: Partition[], scroll?: boolean}} spec
   *   size: px along the parent's axis, or null to share the remaining space equally.
   *   derived: size is computed from the viewport (e.g. a 50% split), so it is not held to the F grid.
   */
  constructor(id, { axis = 'column', size = null, role = 'partition', children = [], scroll = false, derived = false } = {}) {
    Object.assign(this, { id, axis, size, role, children, scroll, derived });
  }

  static row(id, children, opts = {}) { return new Partition(id, { ...opts, axis: 'row', children }); }
  static column(id, children, opts = {}) { return new Partition(id, { ...opts, axis: 'column', children }); }
  static leaf(id, size = null, role = 'leaf', opts = {}) { return new Partition(id, { size, role, ...opts }); }

  /** @returns {Array<object>} boxes, parents before children */
  layout(rect, { root = true, parent = null, flex = {}, borders = null, line = 1, cut = false } = {}) {
    const b = borders ?? (root ? { top: line, right: line, bottom: line, left: line } : { top: 0, right: 0, bottom: 0, left: 0 });
    const box = {
      id: this.id, parent, role: this.role, axis: this.children.length ? this.axis : null, scroll: this.scroll,
      x: rect.x, y: rect.y, w: rect.w, h: rect.h, borders: b, flex,
    };
    if (cut) Object.assign(box, { cut: true, content: Partition.inset(rect, line / 2) });
    const out = [box];
    if (!this.children.length) return out;

    const inner = cut ? rect : { x: rect.x + b.left, y: rect.y + b.top, w: rect.w - b.left - b.right, h: rect.h - b.top - b.bottom };
    const along = this.axis === 'row' ? 'w' : 'h';
    const fixed = this.children.reduce((sum, c) => sum + (c.size ?? 0), 0);
    const flexCount = this.children.filter((c) => c.size == null).length;
    const share = flexCount ? Math.max(0, inner[along] - fixed) / flexCount : 0;

    let cursor = this.axis === 'row' ? inner.x : inner.y;
    this.children.forEach((child, i) => {
      const length = child.size ?? share;
      const childRect = this.axis === 'row'
        ? { x: cursor, y: inner.y, w: length, h: inner.h }
        : { x: inner.x, y: cursor, w: inner.w, h: length };
      const childFlex = {
        w: Boolean(flex.w && this.axis === 'column') || (this.axis === 'row' && (child.size == null || child.derived)),
        h: Boolean(flex.h && this.axis === 'row') || (this.axis === 'column' && (child.size == null || child.derived)),
      };
      const childBorders = { top: 0, right: 0, bottom: 0, left: 0 };
      if (i > 0) childBorders[this.axis === 'row' ? 'left' : 'top'] = line;
      out.push(...child.layout(childRect, { root: false, parent: this.id, flex: childFlex, borders: childBorders, line, cut }));
      cursor += length;
    });
    return out;
  }

  static inset(r, d) { return { x: r.x + d, y: r.y + d, w: r.w - 2 * d, h: r.h - 2 * d }; }

  /** The drawn lines of a cut layout: each owned edge once, centred on its cut. */
  static lines(boxes) {
    const out = [];
    for (const b of boxes) {
      if (!b.cut) continue;
      const { x, y, w, h } = b;
      if (b.borders.top) out.push({ x1: x, y1: y, x2: x + w, y2: y, kind: 'cut', node: b.id });
      if (b.borders.left) out.push({ x1: x, y1: y, x2: x, y2: y + h, kind: 'cut', node: b.id });
      if (b.borders.bottom) out.push({ x1: x, y1: y + h, x2: x + w, y2: y + h, kind: 'cut', node: b.id });
      if (b.borders.right) out.push({ x1: x + w, y1: y, x2: x + w, y2: y + h, kind: 'cut', node: b.id });
    }
    return out;
  }
}

/**
 * PageFrame — one frame per page: header (title | nav | toggle), subheader
 * (title | previous | next), content, footer. chrome selects the variant: 'page'
 * (header+subheader+footer), 'tool' (header+subheader), 'plain' (header+footer), 'home' (none).
 *
 * Three measurement modes (metrics().mode):
 *   'cells'   — default. CellGrid derives F so the frame is whole cells; lines sit on the cuts;
 *               rows are one line (l) tall; every split is a whole number of cells.
 *   'px'      — grid.mode 'px': SiteBoy geometry in exact (unrounded) px, lines between boxes.
 *   'siteboy' — snap 'siteboy': core/config.js to the pixel (height floored to F, whole-px splits).
 */
export class PageFrame {
  static CHROME = Object.freeze({
    page: { header: true, subheader: true, footer: true },
    tool: { header: true, subheader: true, footer: false },
    plain: { header: true, subheader: false, footer: true },
    home: { header: false, subheader: false, footer: false },
  });

  /** The theme toggle is a bracketed control; its width is its text in cells. */
  static TOGGLE = '[ \u263c ]';

  constructor(aesthetic, { chrome = 'page' } = {}) {
    if (!PageFrame.CHROME[chrome]) throw new Error(`Unknown chrome "${chrome}"`);
    this.aesthetic = aesthetic;
    this.chrome = chrome;
  }

  get f() { return this.aesthetic.params.f; }
  get line() { return this.aesthetic.params.line; }
  get snapped() { return this.aesthetic.params.snap === 'siteboy'; }
  get mode() { return this.snapped ? 'siteboy' : this.aesthetic.params.grid.mode; }

  /** Rows of chrome above the content (header, subheader). */
  get chromeRows() { const c = PageFrame.CHROME[this.chrome]; return Number(c.header) + Number(c.subheader); }

  /** Unit sizes and the frame rect for a viewport. */
  metrics(viewport) {
    const m = this.aesthetic.marginPx();
    const free = { w: viewport.w - 2 * m, h: viewport.h - 2 * m };
    const { font } = this.aesthetic.params;
    if (this.mode === 'cells') {
      const g = new CellGrid(this.aesthetic).fit(free);
      return { ...g, mode: 'cells', cut: true, row: g.l, rect: { x: m, y: m + g.slack / 2, w: g.w, h: g.h } };
    }
    const f = this.f;
    const h = this.snapped ? Math.floor(free.h / f) * f : free.h;
    return { mode: this.mode, cut: false, f, c: f * font.charWidth, l: f * font.lineHeight, row: 2 * f, rect: { x: m, y: m, w: free.w, h } };
  }

  rect(viewport) { return this.metrics(viewport).rect; }

  /** Header and subheader split widths. */
  splits(viewport, mt = this.metrics(viewport)) {
    if (mt.cut) {
      const half = mt.cols / 2;
      const toggle = [...PageFrame.TOGGLE].length;
      const prev = half / 2;
      return { title: half * mt.c, toggle: toggle * mt.c, nav: (half - toggle) * mt.c, prev: prev * mt.c, next: (half - prev) * mt.c };
    }
    const avail = mt.rect.w - 2 * this.line;
    const cut = (v) => (this.snapped ? Math.floor(v) : v);
    const title = cut(avail / 2);
    const toggle = 2 * mt.f;
    const subNav = avail - title;
    const prev = cut(subNav / 2);
    return { title, toggle, nav: avail - title - toggle, prev, next: subNav - prev };
  }

  /** Partition children for the content area; variants override. */
  // eslint-disable-next-line no-unused-vars
  content(viewport, mt) { return [Partition.leaf('content', null, 'surface')]; }

  tree(viewport, mt = this.metrics(viewport)) {
    const c = PageFrame.CHROME[this.chrome];
    const s = this.splits(viewport, mt);
    const { row } = mt;
    const parts = [];
    if (c.header) {
      parts.push(Partition.row('header', [
        Partition.leaf('header-title', s.title, 'cell', { derived: true }),
        Partition.leaf('header-nav', null, 'cell'),
        Partition.leaf('header-toggle', s.toggle, 'cell'),
      ], { size: row, role: 'control' }));
    }
    if (c.subheader) {
      parts.push(Partition.row('subheader', [
        Partition.leaf('subheader-title', s.title, 'cell', { derived: true }),
        Partition.leaf('subheader-prev', s.prev, 'cell', { derived: true }),
        Partition.leaf('subheader-next', null, 'cell'),
      ], { size: row, role: 'control' }));
    }
    parts.push(...this.content(viewport, mt));
    if (c.footer) parts.push(Partition.leaf('footer', row, 'control'));
    return Partition.column('frame', parts);
  }

  compute(viewport) {
    const mt = this.metrics(viewport);
    const boxes = this.tree(viewport, mt).layout(mt.rect, { flex: { w: true, h: mt.mode === 'px' }, line: this.line, cut: mt.cut });
    boxes[0].grid = { mode: mt.mode, f: mt.f, c: mt.c, l: mt.l, cols: mt.cols, rows: mt.rows };
    return boxes;
  }
}

/**
 * ToolFrame — a 'tool' PageFrame whose content is sidebar | primary content surface (PCS).
 * Landscape: sidebar beside the PCS ('half' = half the frame, or a width in F).
 * Portrait (narrower than breakpoints.tool or taller than wide): PCS over sidebar,
 * the PCS taking 3/5 of the content height but never taller than it is wide.
 */
export class ToolFrame extends PageFrame {
  constructor(aesthetic, { tabs = 1, toolbar = true, chrome = 'tool' } = {}) {
    super(aesthetic, { chrome });
    this.tabs = tabs;
    this.toolbar = toolbar;
  }

  orientation(viewport) {
    return viewport.w < this.aesthetic.params.breakpoints.tool || viewport.h > viewport.w ? 'portrait' : 'landscape';
  }

  content(viewport, mt = this.metrics(viewport)) {
    const { row } = mt;
    const sidebarParts = [
      ...(this.tabs > 1 ? [Partition.leaf('tabbar', row, 'control')] : []),
      new Partition('panel', { role: 'stack', scroll: true }),
    ];
    const pcsParts = [
      Partition.leaf('surface', null, 'surface'),
      ...(this.toolbar ? [Partition.leaf('toolbar', row, 'control')] : []),
    ];
    if (this.orientation(viewport) === 'portrait') {
      let pcsH;
      if (mt.cut) {
        const contentRows = mt.rows - this.chromeRows;
        const rows = Math.min(Math.floor(mt.w / mt.l), Math.round((contentRows * 3) / 5));
        pcsH = Math.max(this.toolbar ? 2 : 1, rows) * mt.l;
      } else {
        const contentH = mt.rect.h - 4 * mt.f;
        const share = Math.min(viewport.w, contentH * 0.6);
        pcsH = this.snapped ? Math.floor(share / row) * row : share;
      }
      return [Partition.column('pcs', pcsParts, { size: pcsH, derived: true }), Partition.column('sidebar', sidebarParts)];
    }
    const sidebarW = this.sidebarWidth(mt);
    return [Partition.row('main', [
      Partition.column('sidebar', sidebarParts, { size: sidebarW, derived: this.aesthetic.params.sidebar === 'half' }),
      Partition.column('pcs', pcsParts),
    ])];
  }

  sidebarWidth(mt) {
    if (!mt.cut) return this.aesthetic.sidebarPx(mt.rect.w);
    const s = this.aesthetic.params.sidebar;
    const cells = s === 'half' ? mt.cols / 2 : Math.round(s / this.aesthetic.params.font.charWidth);
    return Math.min(cells, mt.cols - this.aesthetic.params.grid.module) * mt.c;
  }
}
