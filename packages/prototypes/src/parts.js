/**
 * PartsView — the contents page of every part in the lexicon, and one live page per part.
 * Contents: parts grouped by what they do, each name a link to its page.
 * A part page: Contents / name, its states one under another, then Previous / Next / Contents.
 */
import { glyphs } from '@einoder/system/glyphs.js';
import { textGrid } from '@einoder/system/textgrid.js';
import { Sheet, esc } from './sheet.js';
import { Pen } from './pen.js';
import { ControlRow } from './controls.js';
import { ControlState } from './control-state.js';
import { PARTS, GROUPS, SPECS, UI } from './parts-catalog.js';

export class PartsView {
  static id = 'parts';
  static label = 'Parts';

  constructor(app) {
    this.app = app;
    this.at = null;
    this.ui = UI();
    this.row = new ControlRow();
    this.cs = new ControlState(SPECS, (k, v) => this.changed(k, v));
  }

  keys() { return this.at == null ? `1-${this.app.sections.length} Section  Enter Open` : '\u2190 \u2192 Part  Esc Contents'; }

  mount(el, ctx) {
    this.el = el; this.ctx = ctx;
    el.onclick = (e) => this.click(e);
    el.onchange = (e) => this.cs.typed(e.target);
    el.onkeydown = (e) => this.cs.keydown(e);
    el.onpointerdown = (e) => this.cs.drag(e, ctx.g.c);
    this.draw();
  }

  /** Readouts follow the controls they report on. */
  changed(key, v) {
    if (key === 'tile') this.cs.values.width = v * 5;
    if (key === 'density') this.cs.values.shown = Math.round(v * 100);
    this.draw();
  }

  draw() {
    const { g, cols, ox, oy } = this.ctx;
    const sheet = new Sheet(g, { ox, oy, cols });
    const pen = new Pen(sheet, cols, { controls: { row: this.row, state: this.cs } });
    if (this.at == null) this.contents(pen); else this.part(pen, PARTS[this.at]);
    const focus = document.activeElement?.closest?.('[data-pa],[data-key]');
    const again = focus && this.el.contains(focus) ? `[data-pa="${focus.dataset.pa ?? ''}"][data-pv="${focus.dataset.pv ?? ''}"]` : null;
    this.el.innerHTML = `<div style="position:relative;height:${sheet.height}px">${sheet.html({ inner: true })}</div>`;
    if (again && focus.dataset.pa) this.el.querySelector(again)?.focus({ preventScroll: true });
    this.app.setKeys(this.keys());
    this.app.check();
  }

  /** Row 0: the page name and a count on the right, a cut under it. */
  head(p, left, right) {
    p.s.cell(0, 0, p.cols, 1, { html: left });
    if (p.cols >= textGrid.cells(right) + 12) p.s.cell(p.cols - textGrid.cells(right) - 2, 0, textGrid.cells(right) + 2, 1, { text: right });
    p.y = 1;
  }

  contents(p) {
    this.head(p, ` <b>Contents</b>`, `${PARTS.length} parts`);
    const nw = String(PARTS.length).length;
    GROUPS.forEach((group, gi) => {
      p.rule();
      p.text(`${gi + 1} ${group}`);
      PARTS.forEach((part, i) => {
        if (part.group !== group) return;
        const num = String(i + 1).padStart(nw, '0');
        const name = textGrid.pad(part.title, Math.min(textGrid.cells(part.title), p.cols - nw - 5)).trimEnd();
        p.s.cell(0, p.y, nw + 4, 1, { html: esc(`   ${num} `.slice(-(nw + 4))) });
        p.s.cell(nw + 4, p.y, textGrid.cells(name), 1, { cls: 'lnk', attrs: `data-pa="open" data-pv="${i}" role="link" tabindex="0"`, html: esc(name) });
        p.y++;
      });
    });
    p.rule();
  }

  part(p, part) {
    const pos = `${this.at + 1}/${PARTS.length}`;
    this.head(p, ` <span class="lnk" data-pa="home" data-pv="" role="link" tabindex="0">Contents</span> / ${esc(part.title)}`, pos);
    part.draw(p, this.ui, this);
    p.rule();
    p.buttons([
      [`${glyphs.get('previous')} Previous`, 'data-pa="step" data-pv="-1"'],
      [`Next ${glyphs.get('next')}`, 'data-pa="step" data-pv="1"'],
      ['Contents', 'data-pa="home" data-pv=""'],
    ]);
    p.rule();
  }

  go(at) { this.at = at; this.draw(); this.el.scrollTop = 0; }

  click(e) {
    const t = e.target.closest('[data-pa],[data-key]');
    if (!t || t.getAttribute('aria-disabled') === 'true') return;
    if (this.cs.press(t)) return;
    const { pa, pv } = t.dataset;
    if (!pa) return;
    if (pa === 'open') this.go(Number(pv));
    else if (pa === 'home') this.go(null);
    else if (pa === 'step') this.go((this.at + Number(pv) + PARTS.length) % PARTS.length);
    else { PARTS[this.at]?.act?.(this.ui, pa, pv); this.draw(); }
  }

  key(e) {
    if (this.at == null || e.target.matches('input')) return;
    if (e.key === 'Escape') { if (this.cs.open.size) { this.cs.open.clear(); this.draw(); } else this.go(null); }
    else if (e.key === 'ArrowLeft' && !e.target.closest('[data-act="range"]')) this.go((this.at - 1 + PARTS.length) % PARTS.length);
    else if (e.key === 'ArrowRight' && !e.target.closest('[data-act="range"]')) this.go((this.at + 1) % PARTS.length);
  }
}

