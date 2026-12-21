/**
 * PartsView — the contents of every part, then one page per part: each of its states drawn one
 * under another, a live copy to try, and the rulebook's rules for it. The contents ends with the
 * standard names (rulebook element kinds and the usual GUI lists), each pointing at its page so a
 * gap shows as [FAIL], and the subjects whose general rules belong to no one part.
 */
import { glyphs } from '@einoder/system/glyphs.js';
import { lexicon } from '@einoder/system/lexicon.js';
import { textGrid } from '@einoder/system/textgrid.js';
import { Sheet, esc } from './sheet.js';
import { Pen } from './pen.js';
import { ControlRow } from './controls.js';
import { ControlState } from './control-state.js';
import { Kit } from './parts/kit.js';
import { PARTS, GROUPS, SPECS, INDEX } from './parts/index.js';
import { Rules, RulesDrawing, DOMAINS } from './rules.js';

export class PartsView {
  static id = 'parts';
  static label = 'Parts';

  constructor(app) {
    this.app = app;
    this.at = null;
    this.subject = null;
    this.failed = false;
    this.ui = Object.fromEntries(PARTS.map((x) => [x.id, x.init?.() ?? {}]));
    this.row = new ControlRow();
    this.cs = new ControlState(SPECS, (k, v) => this.changed(k, v));
  }

  get part() { return this.at == null ? null : PARTS[this.at]; }

  /** The open part or subject, or none for the contents (PlaceKeeper keeps each one's place apart). */
  placeId() { return this.subject ? `subject-${this.subject}` : this.at == null ? null : `part-${this.at}`; }
  get state() { return this.ui[this.part.id]; }
  get cols() { return this.ctx.cols; }

  keys() { return this.at == null && !this.subject ? `1-${this.app.sections.length} Section  Enter Open` : '\u2190 \u2192 Part  Esc Contents'; }

  mount(el, ctx) {
    this.el = el; this.ctx = ctx;
    el.onclick = (e) => this.click(e);
    el.onchange = (e) => this.cs.typed(e.target);
    el.oninput = (e) => this.input(e);
    el.onkeydown = (e) => this.keydown(e);
    el.onpointerdown = (e) => { if (!this.cs.drag(e, ctx.g.c)) this.hook('down', e); };
    el.onwheel = (e) => this.hook('wheel', e);
    el.oncontextmenu = (e) => this.hook('context', e);
    this.draw();
  }

  /** Readouts follow the controls they report on. */
  changed(key, v) {
    if (key === 'density') this.cs.values.shown = Math.round(v * 100);
    this.draw();
  }

  /** A part's own handler for a raw event; true or { focus } redraws. */
  hook(name, e) {
    if (!this.part) return;
    const r = this.part[name]?.(this.state, e, this);
    if (!r) return;
    if (name !== 'down') e.preventDefault();
    this.after(r);
  }

  after(r) { this.draw(); if (r && typeof r === 'object' && r.focus) this.focus(r.focus); }

  focus(sel) {
    const el = this.el.querySelector(sel);
    if (!el) return;
    el.focus();
    if (el.matches('input,textarea')) { const n = el.value.length; try { el.setSelectionRange(n, n); } catch { /* not text */ } }
  }

  /** Runs fn after ms, then redraws if the same page is still open. */
  later(fn, ms) { const at = this.at; setTimeout(() => { fn(); if (this.at === at) this.draw(); }, ms); }

  /** Rules load once, the first time a page needs them. */
  needRules() {
    if (Rules.ready || this.loading) return;
    this.loading = true; this.failed = false;
    Rules.load().then(() => { this.loading = false; this.draw(); }, () => { this.loading = false; this.failed = true; this.draw(); });
  }

  draw() {
    const { g, cols, ox, oy } = this.ctx;
    const sheet = new Sheet(g, { ox, oy, cols });
    const pen = new Pen(sheet, cols, { controls: { row: this.row, state: this.cs } });
    if (this.subject) this.subjectPage(pen, this.subject);
    else if (this.at == null) this.contents(pen);
    else this.page(pen, this.part);
    const was = document.activeElement;
    const inside = was && this.el.contains(was);
    const again = inside ? this.selector(was) : null;
    const caret = inside && was.matches('input,textarea') ? was.selectionStart : null;
    this.el.innerHTML = `<div style="position:relative;height:${sheet.height}px">${sheet.html({ inner: true })}</div>`;
    if (again) {
      const el = this.el.querySelector(again);
      if (el) { el.focus({ preventScroll: true }); if (caret != null) try { el.setSelectionRange(caret, caret); } catch { /* not text */ } }
    }
    this.app.setKeys(this.keys());
    this.app.check();
  }

  /** A selector that finds the same element after a redraw. */
  selector(el) {
    if (el.dataset.in) return `[data-in="${el.dataset.in}"]`;
    const t = el.closest('[data-pa],[data-key]');
    if (!t) return null;
    if (t.dataset.key) return `[data-key="${t.dataset.key}"]${t.dataset.act ? `[data-act="${t.dataset.act}"]` : ''}${t.dataset.value != null ? `[data-value="${CSS.escape(t.dataset.value)}"]` : ''}`;
    return `[data-pa="${t.dataset.pa}"][data-pv="${CSS.escape(t.dataset.pv ?? '')}"]`;
  }

  /** Row 0: the page name and a count on the right, a cut under it. */
  head(p, left, right) {
    p.cell(0, 0, p.cols, 1, { html: left });
    if (right != null && p.cols >= textGrid.cells(right) + 12) p.cell(p.cols - textGrid.cells(right) - 2, 0, textGrid.cells(right) + 2, 1, { text: right });
    p.y = 1;
  }

  link(p, x, y, text, attrs, w = textGrid.cells(text)) {
    p.cell(x, y, w, 1, { cls: 'lnk', attrs: `${attrs} role="link" tabindex="0"`, html: esc(textGrid.pad(text, w)) });
  }

  heading(p, left, right) { p.cell(0, p.y++, p.cols, 1, { text: Kit.split(left, right, p.cols).trim() }); }

  contents(p) {
    const missing = INDEX.filter((i) => i.at < 0);
    this.head(p, ' Contents', `${PARTS.length} parts`);
    p.rule();
    p.status(missing.length
      ? lexicon.status('fail', `${missing.length} of ${INDEX.length} standard names have no page`)
      : lexicon.status('ok', `${INDEX.length} of ${INDEX.length} standard names have a page`));
    const nw = String(PARTS.length).length;
    GROUPS.forEach((group, gi) => {
      const n = PARTS.filter((x) => x.group === group).length;
      p.rule();
      this.heading(p, `${gi + 1} ${group}`, `${n} parts`);
      PARTS.forEach((part, i) => {
        if (part.group !== group) return;
        const num = String(i + 1).padStart(nw, '0');
        const states = `${part.states.length}`;
        const room = p.cols - nw - 5 - textGrid.cells(states) - 2;
        const name = textGrid.pad(part.title, Math.min(textGrid.cells(part.title), room)).trimEnd();
        p.cell(0, p.y, nw + 4, 1, { html: esc(`   ${num} `.slice(-(nw + 4))) });
        this.link(p, nw + 4, p.y, name, `data-pa="open" data-pv="${i}"`);
        p.cell(p.cols - textGrid.cells(states) - 2, p.y, textGrid.cells(states) + 2, 1, { text: states, align: 'right' });
        p.y++;
      });
    });
    p.text('The number at the right of each part is how many states its page shows.');
    p.rule();
    this.heading(p, 'Every standard name', `${INDEX.length} names`);
    p.text('Names from the rulebook and the usual GUI and terminal lists, each with the number of the page that shows it.');
    for (const { name, at } of INDEX) {
      if (at < 0) { p.cell(0, p.y++, p.cols, 1, { html: ` <span class="fail">[FAIL]</span> ${esc(name)}: no page` }); continue; }
      const num = String(at + 1).padStart(nw, '0');
      p.cell(0, p.y, p.cols - nw - 2, 1, { text: name });
      this.link(p, p.cols - nw - 2, p.y, num, `data-pa="open" data-pv="${at}"`, nw);
      p.y++;
    }
    p.rule();
    this.heading(p, 'Rules for everything', `${Object.keys(DOMAINS).length} subjects`);
    p.text('The rulebook\u2019s general rules, which belong to no one part. Each part\u2019s own rules are on its page.');
    for (const [prefix, name] of Object.entries(DOMAINS)) {
      const n = Rules.ready ? String(Rules.forDomain(prefix).length) : '';
      p.cell(0, p.y, 5, 1, { text: prefix });
      this.link(p, 5, p.y, name, `data-pa="subject" data-pv="${prefix}"`);
      if (n) p.cell(p.cols - n.length - 2, p.y, n.length + 2, 1, { text: n, align: 'right' });
      p.y++;
    }
    p.rule();
  }

  /** The rules block, or a line saying they are on their way. */
  rules(p, list, label) {
    if (!Rules.ready) {
      this.needRules();
      if (this.failed) { p.status(lexicon.status('fail', 'The rules did not load')); p.buttons([['Try again', 'data-pa="rules-again" data-pv="" tabindex="0"']]); } else p.status(lexicon.status('busy', 'Loading the rules'));
      return;
    }
    const rules = list();
    this.heading(p, label, `${rules.length} ${rules.length === 1 ? "rule" : "rules"}`);
    if (!rules.length) { p.text('The rulebook has none for this part; the general rules apply.'); return; }
    p.text('From the rulebook. Under a rule, SiteBoy: says how it applies here; Changed 18 Dec: marks a later call that changes it.');
    RulesDrawing.draw(p, rules);
  }

  page(p, part) {
    const pos = `${this.at + 1} of ${PARTS.length}`;
    // The count drops when the title would not fit beside it; the title is never cut (LA027).
    const fits = textGrid.cells(` Contents / ${part.title}`) + 1 + textGrid.cells(pos) + 2 <= p.cols;
    this.head(p, ` <span class="lnk" data-pa="home" data-pv="" role="link" tabindex="0">Contents</span> / ${esc(part.title)}`, fits ? pos : null);
    const kit = new Kit(p);
    part.states.forEach(([name, caption, draw], i) => {
      p.rule();
      p.cell(0, p.y++, p.cols, 1, { text: `${i + 1} ${name}` });
      if (caption) p.text(caption);
      p.y++;
      draw(p, kit, this);
      p.y++;
    });
    if (part.live) {
      p.rule();
      p.cell(0, p.y++, p.cols, 1, { text: 'Try it' });
      if (part.tryit) p.text(part.tryit);
      p.y++;
      part.live(p, kit, this.state, this);
      p.y++;
    }
    p.rule();
    this.rules(p, () => Rules.forPart(part.id), 'Rules');
    p.y++;
    this.foot(p);
  }

  subjectPage(p, prefix) {
    const name = DOMAINS[prefix];
    this.head(p, ` <span class="lnk" data-pa="home" data-pv="" role="link" tabindex="0">Contents</span> / Rules: ${esc(name)}`, prefix);
    p.rule();
    this.rules(p, () => Rules.forDomain(prefix), `General rules: ${name}`);
    p.y++;
    this.foot(p);
  }

  foot(p) {
    p.rule();
    p.buttons([
      [`${glyphs.get('previous')} Previous`, 'data-pa="step" data-pv="-1" tabindex="0"'],
      [`Next ${glyphs.get('next')}`, 'data-pa="step" data-pv="1" tabindex="0"'],
      ['Contents', 'data-pa="home" data-pv="" tabindex="0"'],
    ]);
    p.rule();
  }

  go(at) { this.at = at; this.subject = null; this.draw(); this.el.scrollTop = 0; }

  open(prefix) { this.at = null; this.subject = prefix; this.draw(); this.el.scrollTop = 0; }

  step(d) {
    if (this.subject) { const keys = Object.keys(DOMAINS); this.open(keys[(keys.indexOf(this.subject) + d + keys.length) % keys.length]); return; }
    this.go((this.at + d + PARTS.length) % PARTS.length);
  }

  click(e) {
    const t = e.target.closest('[data-pa],[data-key]');
    if (!t || t.getAttribute('aria-disabled') === 'true') return;
    if (this.cs.press(t)) return;
    const { pa, pv } = t.dataset;
    if (!pa) return;
    if (pa === 'open') this.go(Number(pv));
    else if (pa === 'home') this.go(null);
    else if (pa === 'subject') this.open(pv);
    else if (pa === 'step') this.step(Number(pv));
    else if (pa === 'rules-again') this.needRules();
    else if (this.part?.act) this.after(this.part.act(this.state, pa, pv, this));
  }

  input(e) {
    const name = e.target.dataset?.in;
    if (!name || !this.part?.input) return;
    this.part.input(this.state, name, e.target.value, this);
    this.draw();
  }

  /** Up and Down walk a group of rows marked with the same data-nav. */
  walk(e) {
    const t = e.target.closest('[data-nav]');
    if (!t || (e.key !== 'ArrowUp' && e.key !== 'ArrowDown')) return false;
    const all = [...this.el.querySelectorAll(`[data-nav="${t.dataset.nav}"]`)].filter((x) => x.tabIndex >= 0 && x.getAttribute('aria-disabled') !== 'true');
    const next = all[all.indexOf(t) + (e.key === 'ArrowDown' ? 1 : -1)];
    if (next) next.focus();
    return true;
  }

  keydown(e) {
    if (this.cs.owns?.(e.target)) { this.cs.keydown(e); if (e.defaultPrevented) return; }
    if (this.at == null) return;
    const r = this.part.key?.(this.state, e, this);
    if (r) { e.preventDefault(); this.after(r); return; }
    const field = e.target.matches('input,textarea');
    if (!field && (e.key === 'Enter' || e.key === ' ') && e.target.closest('[data-pa]')) { e.preventDefault(); this.click(e); return; }
    if (!field && this.walk(e)) e.preventDefault();
  }

  /** App-level keys, when the part did not take them. */
  key(e) {
    if ((this.at == null && !this.subject) || e.defaultPrevented || e.target.matches('input,textarea')) return;
    if (e.key === 'Escape') { if (this.cs.open.size) { this.cs.open.clear(); this.draw(); } else this.go(null); return; }
    if (e.target.closest('[data-act="range"],[data-nav],[data-scroll],[data-split],[data-wtitle]')) return;
    if (e.key === 'ArrowLeft') this.step(-1);
    else if (e.key === 'ArrowRight') this.step(1);
  }
}
