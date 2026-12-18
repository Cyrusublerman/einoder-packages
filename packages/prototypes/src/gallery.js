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
import { Sheet, esc } from './sheet.js';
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
    const { g, cols, rows, ox, oy } = this.ctx;
    const sheet = new Sheet(g, { ox, oy, cols });
    if (this.open == null) this.list(sheet, g, cols); else this.work(sheet, g, cols, rows);
    this.el.innerHTML = `<div style="position:relative;height:${sheet.height}px">${sheet.html({ inner: true })}</div>`;
    this.el.onclick = (e) => this.click(e);
    this.app.setKeys(this.keys());
    this.app.check();
  }

  art(item, w, h, g) {
    return Art.svg({ kind: item.kind, seed: item.seed, w, h, cell: 5 * g.c, weight: Math.max(1, g.f / 10) });
  }

  /** Row 0: (*) Grid ( ) Masonry ( ) Index, the count on the right; a cut under it. */
  choiceRow(sheet, cols) {
    let x = 0;
    for (const [id, label] of MODES) {
      const text = `${lexicon.mark(this.mode === id, { one: true })} ${label}`;
      const w = textGrid.cells(text) + 2;
      sheet.cell(x, 0, w, 1, { cls: 'opt', attrs: `data-mode="${id}" role="radio" aria-checked="${this.mode === id}" tabindex="0"`, text });
      x += w;
    }
    const count = `${WORKS.length} works`;
    if (cols - x >= count.length + 2) sheet.cell(cols - count.length - 2, 0, count.length + 2, 1, { cls: 'dim', text: count });
    sheet.hline(1);
  }

  list(sheet, g, cols) {
    this.choiceRow(sheet, cols);
    if (this.mode === 'index') { this.index(sheet, g, cols); return; }
    const layout = this.mode === 'grid'
      ? new CellGridLayout(this.app.aesthetic, { grid: g })
      : new CellMasonryLayout(this.app.aesthetic, { grid: g });
    const r = layout.compute(WORKS, { x: 0, y: g.l, cols });
    const C = (b) => [Math.round(b.x / g.c), Math.round(b.y / g.l), Math.round(b.w / g.c), Math.round(b.h / g.l)];
    for (const b of r.boxes.slice(1)) {
      const item = WORKS[b.index];
      if (!item) continue;
      const [x, y, w, h] = C(b);
      const open = `data-open="${b.index}"`;
      if (b.role === 'card') sheet.cuts.rect(x, y, w, h);
      else if (b.role === 'image') {
        sheet.cell(x, y, w, h, { cls: 'art card', attrs: `${open} role="link" tabindex="0" aria-label="${esc(item.label)}" data-id="${b.id}"`, html: this.art(item, w * g.c, h * g.l, g), edges: this.mode === 'masonry' ? true : { bottom: true } });
      } else if (b.role === 'label') sheet.cell(x, y, w, h, { cls: 'card', attrs: open, text: item.label });
    }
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

  index(sheet, g, cols) {
    const data = this.treeData();
    const gap = CellTreeLayout.fitGap(this.app.aesthetic, g, data, cols - 2, { uppercase: false });
    const r = new CellTreeLayout(this.app.aesthetic, { grid: g, uppercase: false, gap }).compute(data, { x: g.c, y: 2 * g.l });
    if (r.width > (cols - 2) * g.c) sheet.cell(0, 1, cols, 1, { cls: 'fail', text: `[FAIL] Tree is ${Math.round(r.width / g.c)} cells, ${cols} fit` });
    for (const ln of r.lines) {
      if (ln.kind === 'tick') continue;
      const [x1, y1, x2, y2] = [ln.x1 / g.c, ln.y1 / g.l, ln.x2 / g.c, ln.y2 / g.l];
      if (y1 === y2) sheet.hline(y1, x1, x2); else sheet.vline(x1, y1, y2);
    }
    for (const b of r.boxes.slice(1)) {
      if (b.role !== 'label') continue;
      const x = Math.round(b.x / g.c); const y = Math.round(b.y / g.l); const w = textGrid.cells(b.text);
      const html = esc(b.text);
      if (b.id.startsWith('s-')) sheet.cell(x, y, w, 1, { cls: 'opt', attrs: `data-fold="${esc(b.id.slice(2))}" role="button" tabindex="0" aria-expanded="${!b.collapsed}"`, html });
      else if (b.id.startsWith('t-')) sheet.cell(x, y, w, 1, { cls: 'lnk', attrs: `data-open="${WORKS.findIndex((it) => `t-${it.id}` === b.id)}" role="link" tabindex="0"`, html });
      else sheet.cell(x, y, w, 1, { html });
    }
  }

  /** One work, full width: title, drawing, facts, then Previous / Next / Close. */
  work(sheet, g, cols, rows) {
    const item = WORKS[this.open];
    const meta = [['Series', item.series], ['Drawing', item.kind], ['Seed', String(item.seed)], ['Year', String(item.year)]];
    const fixed = 1 + meta.length + 1;
    const square = Math.round((cols * g.c) / item.aspect / g.l);
    const imgRows = Math.max(4, Math.min(rows - fixed, square));
    sheet.cell(0, 0, cols, 1, { html: `<b>${esc(Sheet.text(item.label, cols))}</b>` });
    sheet.cell(0, 1, cols, imgRows, { cls: 'art', html: this.art(item, cols * g.c, imgRows * g.l, g), edges: { top: true, bottom: true } });
    meta.forEach(([k, v], i) => sheet.cell(0, 1 + imgRows + i, cols, 1, { text: `${textGrid.pad(k, 8)}${v}` }));
    const y = 1 + imgRows + meta.length;
    sheet.hline(y);
    let x = 0;
    for (const [act, label] of [
      ['prev', lexicon.button(`${glyphs.get('previous')} Previous`)],
      ['next', lexicon.button(`Next ${glyphs.get('next')}`)],
      ['close', lexicon.button(`Close ${glyphs.get('close')}`)],
    ]) {
      const w = textGrid.cells(label) + (x === 0 ? 2 : 1);
      if (x + w > cols) break;
      sheet.cell(x, y, w, 1, { cls: 'btn', attrs: `data-act="${act}" role="button" tabindex="0"`, html: esc(`${x === 0 ? ' ' : ''}${label}`) });
      x += w;
    }
    const pos = `${this.open + 1}/${WORKS.length}`;
    if (cols - x >= pos.length + 2) sheet.cell(cols - pos.length - 2, y, pos.length + 2, 1, { cls: 'dim', text: pos });
    sheet.hline(y + 1);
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
