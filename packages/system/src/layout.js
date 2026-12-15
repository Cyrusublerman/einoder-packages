/**
 * Partition layout model — the Root Rectangle recursively split into
 * rows and columns. Produces measured boxes (x, y, w, h, borders) with
 * border ownership resolved by the stack rules:
 *   - the root owns its four outer edges;
 *   - in a column, every child but the first draws border-top;
 *   - in a row, every child but the first draws border-left;
 *   - a child never redraws an edge its container owns.
 * The renderer follows the same rules in CSS; the audit measures either.
 */
export class Partition {
  /**
   * @param {string} id
   * @param {{axis?: 'row'|'column', size?: number|null, role?: string, children?: Partition[], scroll?: boolean}} spec
   *   size: px along the parent's axis, or null to share the remaining space.
   */
  constructor(id, { axis = 'column', size = null, role = 'partition', children = [], scroll = false } = {}) {
    this.id = id;
    this.axis = axis;
    this.size = size;
    this.role = role;
    this.children = children;
    this.scroll = scroll;
  }

  static row(id, children, opts = {}) { return new Partition(id, { ...opts, axis: 'row', children }); }
  static column(id, children, opts = {}) { return new Partition(id, { ...opts, axis: 'column', children }); }
  static leaf(id, size = null, role = 'leaf') { return new Partition(id, { size, role }); }

  /**
   * Lay out this partition into a rectangle.
   * @returns {Array<object>} boxes, parents before children
   */
  layout(rect, { root = true, parent = null, flex = {} } = {}) {
    const box = {
      id: this.id,
      parent,
      role: this.role,
      axis: this.children.length ? this.axis : null,
      x: rect.x, y: rect.y, w: rect.w, h: rect.h,
      borders: root ? { top: 1, right: 1, bottom: 1, left: 1 } : { top: 0, right: 0, bottom: 0, left: 0 },
      flex,
    };
    const out = [box];
    if (!this.children.length) return out;

    const along = this.axis === 'row' ? 'w' : 'h';
    const fixed = this.children.reduce((sum, c) => sum + (c.size ?? 0), 0);
    const flexCount = this.children.filter((c) => c.size == null).length;
    const share = flexCount ? Math.max(0, rect[along] - fixed) / flexCount : 0;

    let cursor = this.axis === 'row' ? rect.x : rect.y;
    this.children.forEach((child, i) => {
      const length = child.size ?? share;
      const childRect = this.axis === 'row'
        ? { x: cursor, y: rect.y, w: length, h: rect.h }
        : { x: rect.x, y: cursor, w: rect.w, h: length };
      const childFlex = {
        w: flex.w || (this.axis === 'row' && child.size == null),
        h: flex.h || (this.axis === 'column' && child.size == null),
      };
      const boxes = child.layout(childRect, { root: false, parent: this.id, flex: childFlex });
      if (i > 0) boxes[0].borders[this.axis === 'row' ? 'left' : 'top'] = 1;
      out.push(...boxes);
      cursor += length;
    });
    return out;
  }
}

/**
 * ToolFrame — the tool page as partitions: header, tab bar, sidebar,
 * primary content surface (PCS) and toolbar. Landscape puts the sidebar
 * beside the PCS; portrait stacks the PCS over the sidebar.
 */
export class ToolFrame {
  constructor(scale, { tabs = 1, toolbar = true } = {}) {
    this.scale = scale;
    this.tabs = tabs;
    this.toolbar = toolbar;
  }

  orientation(viewport) {
    return viewport.w < this.scale.portraitBelow || viewport.h > viewport.w ? 'portrait' : 'landscape';
  }

  margin(viewport) {
    const { marginDesktop, marginMobile } = this.scale.sizes;
    return this.orientation(viewport) === 'portrait' ? marginMobile : marginDesktop;
  }

  tree(viewport) {
    const s = this.scale.sizes;
    const sidebarParts = [
      ...(this.tabs > 1 ? [Partition.leaf('tabbar', s.control, 'control')] : []),
      new Partition('panel', { role: 'stack', scroll: true }),
    ];
    const pcsParts = [
      Partition.leaf('surface', null, 'surface'),
      ...(this.toolbar ? [Partition.leaf('toolbar', s.control, 'control')] : []),
    ];
    const header = Partition.leaf('header', s.header, 'control');
    if (this.orientation(viewport) === 'portrait') {
      const pcsHeight = Math.round(Math.min(viewport.w, viewport.h * 0.6) / s.control) * s.control;
      return Partition.column('root', [
        header,
        Partition.column('pcs', pcsParts, { size: pcsHeight }),
        Partition.column('sidebar', sidebarParts),
      ]);
    }
    return Partition.column('root', [
      header,
      Partition.row('main', [
        Partition.column('sidebar', sidebarParts, { size: s.sidebar }),
        Partition.column('pcs', pcsParts),
      ]),
    ]);
  }

  /** Measured boxes for a viewport { w, h }. */
  compute(viewport) {
    const m = this.margin(viewport);
    const rect = { x: m, y: m, w: viewport.w - 2 * m, h: viewport.h - 2 * m };
    return this.tree(viewport).layout(rect, { flex: { w: true, h: true } });
  }
}
