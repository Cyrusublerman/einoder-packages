/**
 * Content variants — the SiteBoy layouts that sit inside a PageFrame's content box,
 * as deterministic models. Every size comes from an Aesthetic, so the same data and
 * parameters always give the same boxes. Each layout returns
 *   { boxes, lines?, width, height }
 * where boxes use the DesignAudit shape and the first box is the container.
 *
 *   TreeLayout     home page / index TreeTOC   (shared/tree-toc-core.js, content.js TreeTOC)
 *   GridLayout     gallery card grid           (shared/masonry-gallery.js ImageGrid)
 *   MasonryLayout  gallery masonry columns     (shared/masonry-gallery.js MasonryGallery, utilities.css)
 */

const box = (id, parent, role, x, y, w, h, extra = {}) => ({
  id, parent, role, x, y, w, h, borders: { top: 0, right: 0, bottom: 0, left: 0 }, ...extra,
});

/**
 * TreeLayout — one column per depth. With c = charWidth·F and n = 6c:
 *   railX[d] = labelX[d] + c + maxW[d] + c + n,  labelX[d+1] = railX[d] + n.
 * Rows are 2F; a parent shares its first child's row; an expanded node with a
 * description reserves rows for it between the parent's rail and its own.
 * Collapsed branches draw a 1-char arm and a cross tick; expanded ones an arm,
 * a rail and one stub per child.
 */
export class TreeLayout {
  constructor(aesthetic, { defaultCollapsed = true, uppercase = true } = {}) {
    this.aesthetic = aesthetic;
    this.defaultCollapsed = defaultCollapsed;
    this.uppercase = uppercase;
  }

  get f() { return this.aesthetic.params.f; }
  get charW() { return this.f * this.aesthetic.params.font.charWidth; }
  get rowH() { return 2 * this.f; }

  textWidth(text, size = this.f) { return String(text ?? '').length * size * this.aesthetic.params.font.charWidth; }

  /** Wrapped description height at 0.75F, same estimate SiteBoy uses before fonts load. */
  descHeight(text, width) {
    const size = 0.75 * this.f;
    const perLine = Math.max(1, Math.floor(width / (size * this.aesthetic.params.font.charWidth)));
    return Math.ceil(String(text).length / perLine) * size * 1.4;
  }

  prepare(node, depth = 0, path = '0') {
    const kids = node.children ?? [];
    return {
      id: node.id ?? `node-${path}`,
      label: node.label ?? '',
      description: node.description ?? null,
      depth,
      collapsed: kids.length ? (node.collapsed ?? (depth > 0 && this.defaultCollapsed)) : false,
      children: kids.map((c, i) => this.prepare(c, depth + 1, `${path}.${i}`)),
    };
  }

  visible(node, fn) {
    fn(node);
    if (!node.collapsed) node.children.forEach((c) => this.visible(c, fn));
  }

  geometry(root) {
    const maxW = {};
    this.visible(root, (n) => { maxW[n.depth] = Math.max(maxW[n.depth] ?? 0, this.textWidth(n.label)); });
    const c = this.charW; const n = 6 * c;
    const geo = {};
    let labelX = 0;
    for (const d of Object.keys(maxW).map(Number).sort((a, b) => a - b)) {
      const railX = labelX + c + maxW[d] + c + n;
      geo[d] = { labelX, railX, maxW: maxW[d] };
      labelX = railX + n;
    }
    return geo;
  }

  descSpan(node, geo) {
    const left = (node.depth > 0 ? geo[node.depth - 1].railX : geo[node.depth].labelX) + this.charW;
    return { left, width: geo[node.depth].railX - this.charW - left };
  }

  assignRows(node, geo, cursor = 0) {
    node.row = cursor;
    if (node.collapsed || !node.children.length) { node.lastChildRow = cursor; return cursor + 1; }
    let cur = cursor;
    for (const child of node.children) cur = this.assignRows(child, geo, cur);
    node.lastChildRow = node.children[node.children.length - 1].row;
    if (node.description && geo[node.depth + 1]) {
      const { width } = this.descSpan(node, geo);
      if (width > 0) cur = Math.max(cur, node.row + 1 + Math.ceil(this.descHeight(node.description, width) / this.rowH));
    }
    return cur;
  }

  compute(data, { x = 0, y = 0 } = {}) {
    const root = this.prepare(data);
    const geo = this.geometry(root);
    const rows = this.assignRows(root, geo);
    const rowH = this.rowH; const c = this.charW;
    const yc = (row) => y + row * rowH + rowH / 2;
    let deepest = 0;
    this.visible(root, (n) => { deepest = Math.max(deepest, n.depth); });
    const width = geo[deepest].labelX + geo[deepest].maxW + 2 * c;
    const height = rows * rowH;

    const boxes = [box('tree', null, 'stack', x, y, width, height, { flex: { w: true, h: false } })];
    const lines = [];
    this.visible(root, (node) => {
      const g = geo[node.depth];
      const label = this.uppercase ? node.label.toUpperCase() : node.label;
      const w = this.textWidth(label);
      boxes.push(box(node.id, 'tree', 'label', x + g.labelX, y + node.row * rowH, w, rowH,
        { flex: { w: true, h: false }, fontSize: this.f, text: label, depth: node.depth, collapsed: node.collapsed }));
      if (!node.children.length) return;
      const armStart = x + g.labelX + w;
      const py = yc(node.row);
      if (node.collapsed) {
        const r = c / 2; const centre = armStart + c;
        lines.push({ node: node.id, kind: 'arm', x1: armStart, y1: py, x2: centre + r, y2: py });
        lines.push({ node: node.id, kind: 'tick', x1: centre, y1: py - r, x2: centre, y2: py + r });
        return;
      }
      const rail = x + g.railX;
      lines.push({ node: node.id, kind: 'arm', x1: armStart, y1: py, x2: rail, y2: py });
      lines.push({ node: node.id, kind: 'rail', x1: rail, y1: py, x2: rail, y2: yc(node.lastChildRow) });
      for (const child of node.children) {
        lines.push({ node: child.id, kind: 'stub', x1: rail, y1: yc(child.row), x2: x + geo[node.depth + 1].labelX, y2: yc(child.row) });
      }
      if (node.description) {
        const span = this.descSpan(node, geo);
        const h = this.descHeight(node.description, span.width);
        boxes.push(box(`${node.id}-desc`, 'tree', 'description', x + span.left, y + (node.row + 1) * rowH, span.width, h,
          { flex: { w: true, h: true }, fontSize: 0.75 * this.f, text: node.description }));
      }
    });
    return { boxes, lines, width, height, rows };
  }
}

/**
 * GridLayout — the gallery card grid. Columns share the width with an F column gap
 * and a 2F row gap. A card is a 1px border, F padding, a square image, an F spacer
 * and a 2F label row. With an odd count the last card spans the full width.
 */
export class GridLayout {
  constructor(aesthetic, { columns = 2, columnGap = 1, rowGap = 2, padding = 1, labelRows = 2, spacer = 1 } = {}) {
    Object.assign(this, { aesthetic, columns, columnGap, rowGap, padding, labelRows, spacer });
  }

  get f() { return this.aesthetic.params.f; }

  /** Card height for a card of width w. */
  cardHeight(w) {
    const { f } = this; const line = this.aesthetic.params.line;
    const image = w - 2 * line - 2 * this.padding * f;
    return 2 * line + 2 * this.padding * f + image + this.spacer * f + this.labelRows * f;
  }

  compute(items, { x = 0, y = 0, width }) {
    const { f } = this; const line = this.aesthetic.params.line;
    const cols = Math.max(1, Math.min(this.columns, items.length || 1));
    const gapX = this.columnGap * f; const gapY = this.rowGap * f;
    const colW = (width - (cols - 1) * gapX) / cols;
    const boxes = [box('grid', null, 'grid', x, y, width, 0, { flex: { w: true, h: true } })];
    let top = y; let i = 0;
    while (i < items.length) {
      const orphan = items.length - i < cols;
      const span = orphan ? items.length - i : cols;
      const w = orphan && span === 1 ? width : colW;
      const h = this.cardHeight(w);
      for (let k = 0; k < span; k++, i++) {
        const id = items[i].id ?? `card-${i}`;
        const left = x + k * (colW + gapX);
        const card = box(id, 'grid', 'card', left, top, w, h, { flex: { w: true, h: true } });
        card.borders = { top: line, right: line, bottom: line, left: line };
        const pad = this.padding * f;
        card.padding = { top: pad, right: pad, bottom: pad, left: pad };
        const inner = { x: left + line + this.padding * f, y: top + line + this.padding * f, w: w - 2 * line - 2 * this.padding * f };
        boxes.push(card,
          box(`${id}-image`, id, 'image', inner.x, inner.y, inner.w, inner.w, { flex: { w: true, h: true } }),
          box(`${id}-spacer`, id, 'spacer', inner.x, inner.y + inner.w, inner.w, this.spacer * f, { flex: { w: true, h: false } }),
          box(`${id}-label`, id, 'label', inner.x, inner.y + inner.w + this.spacer * f, inner.w, this.labelRows * f,
            { flex: { w: true, h: false }, fontSize: 0.75 * f, text: String(items[i].label ?? '').toUpperCase() }));
      }
      top += h + (i < items.length ? gapY : 0);
    }
    boxes[0].h = top - y;
    return { boxes, width, height: top - y };
  }
}

/**
 * MasonryLayout — natural-height images in columns with no gap. Column count follows
 * the aesthetic's breakpoints (1 below tablet, 2, 3 from desktop, 4 from wide).
 * 'balanced' keeps reading order down each column and splits it to minimise the
 * tallest column (what CSS columns aim for, made exact); 'shortest' drops each item
 * into the shortest column (row-major reading order).
 */
export class MasonryLayout {
  constructor(aesthetic, { gap = 0, columns = null, order = 'balanced' } = {}) {
    if (!['balanced', 'shortest'].includes(order)) throw new Error(`Unknown masonry order "${order}"`);
    Object.assign(this, { aesthetic, gap, columns, order });
  }

  columnsFor(viewportW) {
    if (this.columns) return this.columns;
    const bp = this.aesthetic.params.breakpoints;
    if (viewportW >= bp.wide) return 4;
    if (viewportW >= bp.desktop) return 3;
    if (viewportW >= bp.tablet) return 2;
    return 1;
  }

  /** Contiguous split of heights into k columns minimising the tallest (exact DP). */
  static balance(heights, k) {
    const n = heights.length;
    const pre = [0];
    for (const h of heights) pre.push(pre[pre.length - 1] + h);
    const cost = Array.from({ length: k + 1 }, () => new Array(n + 1).fill(Infinity));
    const cut = Array.from({ length: k + 1 }, () => new Array(n + 1).fill(0));
    cost[0][0] = 0;
    for (let c = 1; c <= k; c++) {
      for (let i = 0; i <= n; i++) {
        for (let j = 0; j <= i; j++) {
          const v = Math.max(cost[c - 1][j], pre[i] - pre[j]);
          if (v < cost[c][i] - 1e-9) { cost[c][i] = v; cut[c][i] = j; }
        }
      }
    }
    const groups = [];
    let i = n;
    for (let c = k; c >= 1; c--) { const j = cut[c][i]; groups.unshift([j, i]); i = j; }
    return groups;
  }

  compute(items, { x = 0, y = 0, width, viewportW = width }) {
    const cols = Math.max(1, Math.min(this.columnsFor(viewportW), items.length || 1));
    const g = this.gap * this.aesthetic.params.f;
    const colW = (width - (cols - 1) * g) / cols;
    const heights = items.map((it) => colW / (it.aspect ?? (it.width && it.height ? it.width / it.height : 1)));
    const columnOf = new Array(items.length);
    if (this.order === 'balanced') {
      MasonryLayout.balance(heights, cols).forEach(([a, b], c) => { for (let i = a; i < b; i++) columnOf[i] = c; });
    } else {
      const fill = new Array(cols).fill(0);
      heights.forEach((h, i) => {
        let c = 0;
        for (let k = 1; k < cols; k++) if (fill[k] < fill[c] - 1e-9) c = k;
        columnOf[i] = c; fill[c] += h + g;
      });
    }
    const tops = new Array(cols).fill(y);
    const boxes = [box('masonry', null, 'grid', x, y, width, 0, { flex: { w: true, h: true } })];
    items.forEach((it, i) => {
      const c = columnOf[i];
      boxes.push(box(it.id ?? `item-${i}`, 'masonry', 'image', x + c * (colW + g), tops[c], colW, heights[i],
        { flex: { w: true, h: true }, column: c, index: i }));
      tops[c] += heights[i] + g;
    });
    const height = Math.max(...tops.map((t) => t - y - (items.length ? g : 0)), 0);
    boxes[0].h = height;
    return { boxes, width, height, columns: cols };
  }
}
