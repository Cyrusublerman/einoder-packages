/**
 * GalleryView — gallery page: one choice row picks Grid, Masonry or Index; a press on a work
 * opens it full width with Previous / Next / Close. Grid and Masonry are CellGridLayout and
 * CellMasonryLayout; Index is CellTreeLayout. Tiles in every drawing are 5c = 2l, so the art
 * sits on the same letter grid as the text.
 */
import { CellGridLayout, CellMasonryLayout, CellTreeLayout } from '@einoder/system/cellvariants.js';
import { lexicon } from '@einoder/system/lexicon.js';
import { glyphs } from '@einoder/system/glyphs.js';
import { textGrid } from '@einoder/system/textgrid.js';
import { Dom, esc } from './dom.js';
import { Art } from './art.js';
import { WORKS } from './works.js';

const MODES = [['grid', 'Grid'], ['masonry', 'Masonry'], ['index', 'Index']];

export class GalleryView {
  static id = 'gallery';
  static label = 'Gallery';

  constructor(app) {
    this.app = app;
    this.mode = 'grid';
    this.open = null;
    this.folded = new Set(['Interference', 'Fields']);
  }

  keys() {
    return this.open == null ? '1-4 Section  Enter Open' : '\u2190 \u2192 Work  Esc Close';
  }

  mount(el, ctx) {
    this.el = el; this.ctx = ctx;
    this.draw();
  }

  draw() {
    const { g, cols, rows } = this.ctx;
    this.el.innerHTML = this.open == null ? this.list(g, cols) : this.work(g, cols, rows);
    this.el.onclick = (e) => this.click(e);
    this.app.setKeys(this.keys());
    this.app.check();
  }

  art(item, w, h, g) {
    return Art.svg({ kind: item.kind, seed: item.seed, w, h, cell: 5 * g.c, weight: Math.max(1, g.f / 10) });
  }

  choiceRow(g, cols) {
    let x = 0;
    const out = MODES.map(([id, label]) => {
      const text = ` ${lexicon.mark(this.mode === id, { one: true })} ${label} `;
      const w = textGrid.cells(text);
      const html = Dom.cells(g, x, 0, w, 1, { cls: 'opt', attrs: `data-mode="${id}" role="radio" aria-checked="${this.mode === id}" tabindex="0"`, html: esc(text) });
      x += w;
      return html;
    });
    const count = ` ${WORKS.length} works `;
    if (cols - x >= count.length) out.push(Dom.cells(g, cols - count.length, 0, count.length, 1, { cls: 'dim', html: esc(count) }));
    return out.join('');
  }

  list(g, cols) {
    const head = this.choiceRow(g, cols);
    const at = { x: 0, y: g.l, cols };
    if (this.mode === 'index') return head + this.index(g, cols);
    const layout = this.mode === 'grid'
      ? new CellGridLayout(this.app.aesthetic, { grid: g })
      : new CellMasonryLayout(this.app.aesthetic, { grid: g });
    const r = layout.compute(WORKS, at);
    const [box, ...rest] = r.boxes;
    box.borders = { top: 1, left: 0 };
    const parts = [Dom.box(box, { cls: 'under' })];
    for (const b of rest) {
      const item = WORKS[b.index];
      if (b.role === 'card' || (this.mode === 'masonry' && b.role === 'image')) {
        const inner = b.role === 'image' ? this.art(item, b.w, b.h, g) : '';
        parts.push(Dom.box(b, { cls: `card${b.role === 'image' ? ' art' : ''}`, attrs: `data-open="${b.index}" role="link" tabindex="0" aria-label="${esc(item.label)}" data-id="${b.id}"`, html: inner }));
      } else if (b.role === 'image') {
        parts.push(Dom.box(b, { cls: 'art', attrs: `data-open="${b.index}"`, html: this.art(item, b.w, b.h, g) }));
      } else if (b.role === 'label') {
        parts.push(Dom.box(b, { cls: 'lnk', attrs: `data-open="${b.index}"`, html: esc(textGrid.pad(` ${item.label}`, Math.round(b.w / g.c))) }));
      }
    }
    return head + parts.join('');
  }

  treeData() {
    const series = [...new Set(WORKS.map((w) => w.series))];
    return {
      label: 'Works',
      children: series.map((s) => ({
        id: `s-${s}`,
        label: `${glyphs.get('disclosure', this.folded.has(s) ? 'collapsed' : 'expanded')} ${s}`,
        collapsed: this.folded.has(s),
        series: s,
        children: WORKS.filter((w) => w.series === s).map((w) => ({ id: `t-${w.id}`, label: w.label })),
      })),
    };
  }

  index(g, cols) {
    const data = this.treeData();
    const gap = CellTreeLayout.fitGap(this.app.aesthetic, g, data, cols, { uppercase: false });
    const r = new CellTreeLayout(this.app.aesthetic, { grid: g, uppercase: false, gap }).compute(data, { x: 0, y: 2 * g.l });
    const [box, ...rest] = r.boxes;
    const parts = [Dom.cells(g, 0, 1, cols, 1, { top: true, cls: 'dim', html: esc(textGrid.pad(' Folded series open in one press', cols)) })];
    if (r.width > cols * g.c) parts.push(Dom.cells(g, 0, 1, cols, 1, { top: true, cls: 'fail', html: esc(textGrid.pad(` [FAIL] Tree is ${Math.round(r.width / g.c)} cells, ${cols} fit`, cols)) }));
    const svg = r.lines.filter((ln) => ln.kind !== 'tick').map((ln) => `<path d="M${ln.x1 - box.x} ${ln.y1 - box.y}L${ln.x2 - box.x} ${ln.y2 - box.y}"/>`).join('');
    parts.push(`<svg class="tree" style="${Dom.at(box)}" fill="none" stroke="currentColor" stroke-width="1">${svg}</svg>`);
    for (const b of rest) {
      if (b.role !== 'label') continue;
      const id = b.id;
      if (id.startsWith('s-')) parts.push(Dom.box(b, { cls: 'opt', attrs: `data-fold="${esc(id.slice(2))}" role="button" tabindex="0" aria-expanded="${!b.collapsed}"`, html: esc(b.text) }));
      else if (id.startsWith('t-')) {
        const i = WORKS.findIndex((w) => `t-${w.id}` === id);
        parts.push(Dom.box(b, { cls: 'lnk', attrs: `data-open="${i}" role="link" tabindex="0"`, html: esc(b.text) }));
      } else parts.push(Dom.box(b, { html: esc(b.text) }));
    }
    return parts.join('');
  }

  work(g, cols, rows) {
    const item = WORKS[this.open];
    const meta = [['Series', item.series], ['Drawing', item.kind], ['Seed', String(item.seed)], ['Year', String(item.year)]];
    const fixed = 1 + meta.length + 1; // title, meta, buttons
    const square = Math.round((cols * g.c) / item.aspect / g.l);
    const imgRows = Math.max(4, Math.min(rows - fixed, square));
    const parts = [Dom.cells(g, 0, 0, cols, 1, { html: `<b>${esc(textGrid.pad(` ${item.label}`, cols))}</b>` })];
    parts.push(Dom.cells(g, 0, 1, cols, imgRows, { top: true, cls: 'art', html: this.art(item, cols * g.c, imgRows * g.l, g) }));
    meta.forEach(([k, v], i) => parts.push(Dom.cells(g, 0, 1 + imgRows + i, cols, 1, { top: i === 0, html: esc(` ${textGrid.pad(k, 8)}${v}`) })));
    const btns = [
      ['prev', lexicon.button(`${glyphs.get('previous')} Previous`)],
      ['next', lexicon.button(`Next ${glyphs.get('next')}`)],
      ['close', lexicon.button(`Close ${glyphs.get('close')}`)],
    ];
    let x = 0;
    const y = 1 + imgRows + meta.length;
    for (const [act, label] of btns) {
      const w = textGrid.cells(label) + 1;
      parts.push(Dom.cells(g, x, y, w, 1, { top: x === 0, cls: 'btn', attrs: `data-act="${act}" role="button" tabindex="0"`, html: esc(` ${label}`) }));
      x += w;
    }
    if (x < cols) parts.push(Dom.cells(g, x, y, cols - x, 1, { cls: 'dim', html: esc(textGrid.pad(` ${this.open + 1}/${WORKS.length}`, cols - x)) }));
    return parts.join('');
  }

  step(d) { this.open = (this.open + d + WORKS.length) % WORKS.length; this.draw(); }

  click(e) {
    const t = e.target.closest('[data-mode],[data-open],[data-fold],[data-act]');
    if (!t) return;
    const d = t.dataset;
    if (d.mode) { this.mode = d.mode; this.draw(); }
    else if (d.open != null) { this.open = Number(d.open); this.draw(); this.el.scrollTop = 0; }
    else if (d.fold) { this.folded.has(d.fold) ? this.folded.delete(d.fold) : this.folded.add(d.fold); this.draw(); }
    else if (d.act === 'prev') this.step(-1);
    else if (d.act === 'next') this.step(1);
    else if (d.act === 'close') { this.open = null; this.draw(); }
  }

  key(e) {
    if (this.open == null) return;
    if (e.key === 'Escape') { this.open = null; this.draw(); }
    else if (e.key === 'ArrowLeft') this.step(-1);
    else if (e.key === 'ArrowRight') this.step(1);
  }
}
