/**
 * Partition layout model — the Root Rectangle recursively split into rows and
 * columns. Produces measured boxes (x, y, w, h, borders) with border ownership
 * resolved by the stack rules:
 *   - the root owns its four outer edges;
 *   - in a column, every child but the first draws border-top;
 *   - in a row, every child but the first draws border-left.
 * Sizes are border-box (a box's size includes its own border); children are laid
 * out inside their parent's content box. The renderer follows the same rules in CSS.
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
  layout(rect, { root = true, parent = null, flex = {}, borders = null, line = 1 } = {}) {
    const b = borders ?? (root ? { top: line, right: line, bottom: line, left: line } : { top: 0, right: 0, bottom: 0, left: 0 });
    const box = {
      id: this.id, parent, role: this.role, axis: this.children.length ? this.axis : null, scroll: this.scroll,
      x: rect.x, y: rect.y, w: rect.w, h: rect.h, borders: b, flex,
    };
    const out = [box];
    if (!this.children.length) return out;

    const inner = { x: rect.x + b.left, y: rect.y + b.top, w: rect.w - b.left - b.right, h: rect.h - b.top - b.bottom };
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
      out.push(...child.layout(childRect, { root: false, parent: this.id, flex: childFlex, borders: childBorders, line }));
      cursor += length;
    });
    return out;
  }
}

/**
 * PageFrame — SiteBoy core/config.js as a model. One frame per page:
 * width = viewport − 2·margin, height snapped down to F. Header: title 50%, nav the rest,
 * theme toggle 2F last (shared/layout.js PageHeader order). Subheader: title 50%, previous and next sharing the rest. Footer 2F.
 * chrome selects the variant: 'page' (header+subheader+footer), 'tool' (header+subheader),
 * 'plain' (header only), 'home' (no chrome).
 */
export class PageFrame {
  static CHROME = Object.freeze({
    page: { header: true, subheader: true, footer: true },
    tool: { header: true, subheader: true, footer: false },
    plain: { header: true, subheader: false, footer: true },
    home: { header: false, subheader: false, footer: false },
  });

  constructor(aesthetic, { chrome = 'page' } = {}) {
    if (!PageFrame.CHROME[chrome]) throw new Error(`Unknown chrome "${chrome}"`);
    this.aesthetic = aesthetic;
    this.chrome = chrome;
  }

  get f() { return this.aesthetic.params.f; }
  get line() { return this.aesthetic.params.line; }
  get snapped() { return this.aesthetic.params.snap === 'siteboy'; }

  rect(viewport) {
    const m = this.aesthetic.marginPx();
    const free = viewport.h - 2 * m;
    const h = this.snapped ? Math.floor(free / this.f) * this.f : free;
    return { x: m, y: m, w: viewport.w - 2 * m, h };
  }

  /** The SiteBoy split widths, exactly as config.js computes them. */
  splits(viewport) {
    const avail = this.rect(viewport).w - 2 * this.line;
    const cut = (v) => (this.snapped ? Math.floor(v) : v);
    const title = cut(avail / 2);
    const toggle = 2 * this.f;
    const subNav = avail - title;
    const prev = cut(subNav / 2);
    return { title, toggle, nav: avail - title - toggle, prev, next: subNav - prev };
  }

  /** Partition children for the content area; variants override. */
  content() { return [Partition.leaf('content', null, 'surface')]; }

  tree(viewport) {
    const c = PageFrame.CHROME[this.chrome];
    const s = this.splits(viewport);
    const row = 2 * this.f;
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
    parts.push(...this.content(viewport));
    if (c.footer) parts.push(Partition.leaf('footer', row, 'control'));
    return Partition.column('frame', parts);
  }

  compute(viewport) {
    return this.tree(viewport).layout(this.rect(viewport), { flex: { w: true, h: !this.snapped }, line: this.line });
  }
}

/**
 * ToolFrame — a 'tool' PageFrame whose content is sidebar | primary content surface.
 * Landscape: sidebar beside the PCS (width from aesthetic.sidebar, 'half' matches the
 * live site's subheader title). Portrait (narrower than breakpoints.tool or taller than
 * wide): PCS over sidebar.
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

  content(viewport) {
    const row = 2 * this.f;
    const sidebarParts = [
      ...(this.tabs > 1 ? [Partition.leaf('tabbar', row, 'control')] : []),
      new Partition('panel', { role: 'stack', scroll: true }),
    ];
    const pcsParts = [
      Partition.leaf('surface', null, 'surface'),
      ...(this.toolbar ? [Partition.leaf('toolbar', row, 'control')] : []),
    ];
    if (this.orientation(viewport) === 'portrait') {
      const contentH = this.rect(viewport).h - 4 * this.f;
      const share = Math.min(viewport.w, contentH * 0.6);
      const pcsH = this.snapped ? Math.floor(share / row) * row : share;
      return [Partition.column('pcs', pcsParts, { size: pcsH, derived: true }), Partition.column('sidebar', sidebarParts)];
    }
    const sidebarW = this.aesthetic.sidebarPx(this.rect(viewport).w);
    return [Partition.row('main', [
      Partition.column('sidebar', sidebarParts, { size: sidebarW, derived: this.aesthetic.params.sidebar === 'half' }),
      Partition.column('pcs', pcsParts),
    ])];
  }
}
