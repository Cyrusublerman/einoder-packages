/**
 * LayoutView — draws any @einoder/system layout model. The model decides every
 * position and size; this class only copies boxes into CSS variables (--x --y --w --h)
 * and lines into one SVG layer, so the page is exactly what the model measured.
 *
 *   TreeView     TreeLayout      (home page / index tree, click a branch to fold it)
 *   GalleryView  GridLayout or MasonryLayout
 *   PageShell    PageFrame       (header, subheader, footer and a content slot)
 */
import { Aesthetic } from '@einoder/system/aesthetic.js';
import { DesignAudit } from '@einoder/system/audit.js';
import { GridLayout, MasonryLayout, TreeLayout } from '@einoder/system/variants.js';
import { PageFrame, Partition } from '@einoder/system/layout.js';
import { labels } from '@einoder/system/labels.js';
import { BaseComponent } from '../foundation.js';
import { DomProbe } from './DomProbe.js';

const px = (v) => `${Math.round(v * 100) / 100}px`;

export class LayoutView extends BaseComponent {
  constructor(layout, data, { kind = 'layout', width = null, viewportW = null, aesthetic = layout.aesthetic, renderItem = null } = {}) {
    super({ componentType: `${kind}-view` });
    Object.assign(this, { layout, data, kind, width, viewportW, aesthetic, renderItem });
    this.nodes = new Map();
    this.result = null;
  }

  /** Model output for the current data and width; subclasses pass their own arguments. */
  measure() { return this.layout.compute(this.data, { width: this.width, viewportW: this.viewportW ?? this.width }); }

  render() {
    this.element = this.createElement('div', `layout layout--${this.kind}`);
    this.element.dataset.part = 'root';
    this.draw();
    return this.element;
  }

  draw() {
    this.result = this.measure();
    const [container, ...boxes] = this.result.boxes;
    // Cut layouts: boxes sit at their content rects and every line is drawn once on its cut (SVG).
    // Otherwise absolute children are placed from the container's padding edge, inside its own border.
    this.cut = Boolean(container.cut);
    this.element.classList.toggle('layout--cut', this.cut);
    this.origin = this.cut ? { x: container.x, y: container.y } : { x: container.x + container.borders.left, y: container.y + container.borders.top };
    if (container.grid) {
      this.setCssVar(this.element, '--f', px(container.grid.f));
      if (this.cut) { this.setCssVar(this.element, '--c', px(container.grid.c)); this.setCssVar(this.element, '--l', px(container.grid.l)); }
    }
    this.place(this.element, container, true);
    const seen = new Set();
    for (const b of boxes) {
      seen.add(b.id);
      let el = this.nodes.get(b.id);
      if (!el) {
        el = this.createElement('div', `layout__box layout__${b.role}`);
        el.dataset.id = b.id;
        el.dataset.part = b.role;
        this.decorate(el, b);
        this.nodes.set(b.id, el);
        this.element.appendChild(el);
      }
      this.place(el, b);
      if (b.text != null && el.dataset.text !== b.text) { el.dataset.text = b.text; el.textContent = b.text; }
      el.classList.toggle('is-collapsed', Boolean(b.collapsed));
    }
    for (const [id, el] of this.nodes) if (!seen.has(id)) { this.detachElement(el); this.nodes.delete(id); }
    this.drawLines([...(this.cut ? Partition.lines(this.result.boxes) : []), ...(this.result.lines ?? [])]);
    return this.result;
  }

  place(el, box, isRoot = false) {
    const b = !isRoot && this.cut && box.content ? box.content : box;
    if (!isRoot) {
      this.setCssVar(el, '--x', px(b.x - this.origin.x));
      this.setCssVar(el, '--y', px(b.y - this.origin.y));
    }
    this.setCssVar(el, '--w', px(b.w));
    this.setCssVar(el, '--h', px(b.h));
  }

  /** Hook for item content (images, links). */
  decorate(el, b) { this.renderItem?.(el, b, this.itemFor?.(b)); }

  drawLines(lines) {
    this.svg?.remove();
    this.svg = null;
    if (!lines.length) return;
    const { w, h } = this.result.boxes[0];
    this.svg = this.createSvgElement('svg', { class: 'layout__lines', width: w, height: h, viewBox: `0 0 ${w} ${h}` });
    const at = (v) => (this.cut ? Math.round(v * 100) / 100 : Math.round(v));
    for (const l of lines) {
      this.svg.appendChild(this.createSvgElement('line', {
        x1: at(l.x1 - this.origin.x), y1: at(l.y1 - this.origin.y),
        x2: at(l.x2 - this.origin.x), y2: at(l.y2 - this.origin.y),
        'data-kind': l.kind, 'data-node': l.node,
      }));
    }
    this.element.insertBefore ? this.element.insertBefore(this.svg, this.element.firstChild ?? null) : this.element.appendChild(this.svg);
  }

  resize(width, viewportW = width) { this.width = width; this.viewportW = viewportW; return this.draw(); }

  /** Audit the model output (no browser needed). */
  audit() { return new DesignAudit(this.aesthetic.scale).run(this.result.boxes); }

  /** Audit what the browser actually drew. */
  probe(options) { return new DomProbe(this.element, { aesthetic: this.aesthetic, ...options }).run(); }
}

export class TreeView extends LayoutView {
  constructor(data, { aesthetic = Aesthetic.siteboy(), defaultCollapsed = true, onSelect = null } = {}) {
    super(new TreeLayout(aesthetic, { defaultCollapsed }), data, { kind: 'tree', aesthetic });
    this.onSelect = onSelect;
    this.byId = new Map();
    this.index(data);
  }

  index(node, path = '0') {
    this.byId.set(node.id ?? `node-${path}`, node);
    (node.children ?? []).forEach((c, i) => this.index(c, `${path}.${i}`));
  }

  measure() { return this.layout.compute(this.data); }

  decorate(el, b) {
    if (b.role !== 'label') return;
    el.addEventListener('click', () => {
      const node = this.byId.get(b.id);
      if (node?.children?.length) { node.collapsed = !this.result.boxes.find((x) => x.id === b.id).collapsed; this.draw(); }
      this.onSelect?.(node);
    });
  }
}

export class GalleryView extends LayoutView {
  constructor(items, { aesthetic = Aesthetic.siteboy(), mode = 'grid', width = 0, viewportW = width, onSelect = null, ...opts } = {}) {
    const layout = mode === 'masonry' ? new MasonryLayout(aesthetic, opts) : new GridLayout(aesthetic, opts);
    super(layout, items, { kind: `gallery-${mode}`, width, viewportW, aesthetic });
    this.onSelect = onSelect;
  }

  itemFor(b) {
    const i = b.index ?? this.data.findIndex((it, k) => (it.id ?? `card-${k}`) === b.id || `${it.id ?? `card-${k}`}-image` === b.id);
    return this.data[i];
  }

  decorate(el, b) {
    const item = this.itemFor(b);
    if (b.role === 'image' && item?.src) {
      const img = this.createElement('img', 'layout__img');
      img.setAttribute('src', item.src);
      img.setAttribute('alt', item.label ?? '');
      img.setAttribute('loading', 'lazy');
      el.appendChild(img);
    }
    if ((b.role === 'card' || (b.role === 'image' && b.parent === 'masonry')) && item) {
      el.addEventListener('click', () => this.onSelect?.(item));
    }
  }
}

/**
 * PageShell — the SiteBoy page frame. Header: title | toggle | nav; subheader:
 * title | previous | next; footer. Mount any view into .layout__content.
 */
export class PageShell extends LayoutView {
  constructor({ aesthetic = Aesthetic.siteboy(), chrome = 'page', title = '', section = '', nav = '', prev = '', next = '', footer = '' } = {}) {
    super(new PageFrame(aesthetic, { chrome }), null, { kind: `page-${chrome}`, aesthetic });
    this.texts = {
      'header-title': labels.control(title), 'header-toggle': PageFrame.TOGGLE, 'header-nav': labels.control(nav),
      'subheader-title': labels.control(section), 'subheader-prev': prev ? `← ${labels.control(prev)}` : '',
      'subheader-next': next ? `${labels.control(next)} →` : '', footer: labels.control(footer),
    };
    this.viewport = { w: 1280, h: 800 };
  }

  measure() {
    const r = { boxes: this.layout.compute(this.viewport) };
    for (const b of r.boxes) if (b.id in this.texts) b.text = this.texts[b.id];
    return r;
  }

  decorate(el, b) {
    if (!b.cut) for (const [side, v] of Object.entries(b.borders)) if (v) el.classList.add(`has-border-${side}`);
    if (b.role === 'surface') this.content = el;
  }

  resizeTo(viewport) { this.viewport = viewport; return this.draw(); }

  mount(host, view = globalThis) {
    host.appendChild(this.render());
    const fit = () => view.innerWidth && this.resizeTo({ w: view.innerWidth, h: view.innerHeight });
    fit();
    view.addEventListener?.('resize', fit);
    return this;
  }
}
