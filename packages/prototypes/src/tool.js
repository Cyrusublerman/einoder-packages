/**
 * ToolView — a drawing tool: the primary content surface (PCS) over the sidebar on a phone,
 * side by side when wide (ToolFrame's rule: PCS 3/5 of the height, never taller than wide).
 * The panel is a ToolSchema: tabs → blocks (▸ closed / ▾ open) → controls on FieldLayout rows.
 * Every change is drawn at once, kept in an undo history and saved (no confirm, no Save button).
 */
import { ToolSchema } from '@einoder/system/schema.js';
import { lexicon } from '@einoder/system/lexicon.js';
import { glyphs } from '@einoder/system/glyphs.js';
import { textGrid } from '@einoder/system/textgrid.js';
import { splitCells } from '@einoder/system/cellvariants.js';
import { Dom, esc } from './dom.js';
import { Art } from './art.js';
import { ControlRow } from './controls.js';

const DRAWINGS = Art.KINDS.map((k) => ({ value: k, label: k[0].toUpperCase() + k.slice(1) }));

export const TOOL = {
  title: 'Pattern lab',
  tabs: [
    { label: 'Pattern', blocks: [
      { title: 'Tiles', controls: [
        { type: 'select', key: 'kind', label: 'Drawing', options: DRAWINGS, value: 'arcs' },
        { type: 'number', key: 'scale', label: 'Tile', min: 1, max: 8, step: 1, value: 2, unit: '\u00d75c' },
        { type: 'slider', key: 'density', label: 'Density', min: 0, max: 1, step: 0.05, value: 1 },
        { type: 'number', key: 'seed', label: 'Seed', min: 0, max: 99999, step: 1, value: 1911 },
      ] },
      { title: 'Line', controls: [
        { type: 'choice', key: 'weight', label: 'Weight', options: [{ value: 1, label: 'Thin' }, { value: 3, label: 'Bold' }], value: 1 },
        { type: 'toggle', key: 'square', label: 'Square ends', value: false },
      ] },
    ] },
    { label: 'Output', blocks: [
      { title: 'Drawing', controls: [
        { type: 'readout', key: 'tiles', label: 'Tiles', min: 0, max: 9999, value: 0 },
        { type: 'readout', key: 'kb', label: 'File size', min: 0, max: 999, precision: 1, value: 0, unit: 'KB' },
        { type: 'readout', key: 'ms', label: 'Draw time', min: 0, max: 999, precision: 1, value: 0, unit: 'ms' },
        { type: 'button', key: 'copy', label: 'Copy SVG' },
      ] },
      { title: 'Name', collapsed: true, controls: [
        { type: 'text', key: 'name', label: 'Name', value: 'untitled' },
      ] },
    ] },
  ],
  toolbar: { actions: [{ id: 'undo', label: 'Undo' }, { id: 'redo', label: 'Redo' }, { id: 'seed', label: 'New seed' }] },
};

export class ToolView {
  static id = 'tool';
  static label = 'Tool';

  constructor(app) {
    this.app = app;
    this.schema = new ToolSchema(TOOL).def;
    this.controls = this.schema.tabs.flatMap((t) => t.blocks.flatMap((b) => b.controls));
    this.spec = Object.fromEntries(this.controls.map((c) => [c.key, c]));
    const saved = this.load();
    this.state = { ...Object.fromEntries(this.controls.filter((c) => c.type !== 'button').map((c) => [c.key, c.value])), ...saved };
    this.history = [this.inputs()];
    this.at = 0;
    this.tab = 0;
    this.closed = new Set(this.schema.tabs.flatMap((t) => t.blocks.filter((b) => b.collapsed).map((b) => b.id)));
    this.openSelect = null;
    this.status = lexicon.status('ok', 'Drawn');
    this.row = new ControlRow();
  }

  keys() { return 'Ctrl+Z Undo  Ctrl+Shift+Z Redo'; }

  inputs() { const { tiles, kb, ms, ...rest } = this.state; return rest; }

  load() { try { return JSON.parse(localStorage.getItem('sb-tool') ?? '{}'); } catch { return {}; } }

  save() { try { localStorage.setItem('sb-tool', JSON.stringify(this.inputs())); } catch { /* private mode */ } }

  mount(el, ctx) {
    this.el = el; this.ctx = ctx;
    const { g, cols, rows } = ctx;
    // ToolFrame's portrait rule on the letter grid; landscape when the content is wider than tall.
    this.wide = cols * g.c > rows * g.l && cols >= 72;
    if (this.wide) {
      this.side = { x: 0, y: 0, cols: Math.floor(cols / 2), rows };
      this.pcs = { x: this.side.cols, y: 0, cols: cols - this.side.cols, rows };
    } else {
      const pcsRows = Math.max(3, Math.min(Math.floor((cols * g.c) / g.l), Math.round((rows * 3) / 5)));
      this.pcs = { x: 0, y: 0, cols, rows: pcsRows };
      this.side = { x: 0, y: pcsRows, cols, rows: rows - pcsRows };
    }
    el.innerHTML = '<div id="pcs"></div><div id="side"></div>';
    el.onclick = (e) => this.click(e);
    el.onchange = (e) => this.typed(e);
    el.onkeydown = (e) => this.fieldKey(e);
    el.onpointerdown = (e) => this.drag(e);
    this.drawSurface();
    this.drawPanel();
  }

  /** PCS: the drawing, then a toolbar row (actions and status). */
  drawSurface() {
    const { g } = this.ctx; const p = this.pcs;
    const sw = p.cols * g.c; const sh = (p.rows - 1) * g.l;
    const t0 = performance.now();
    const svg = Art.svg({ kind: this.state.kind, seed: this.state.seed, w: sw, h: sh, cell: this.state.scale * 5 * g.c, density: this.state.density, weight: this.state.weight * Math.max(1, g.f / 10), square: this.state.square });
    const ms = performance.now() - t0;
    const tilesX = Math.ceil(sw / (this.state.scale * 5 * g.c)); const tilesY = Math.ceil(sh / (this.state.scale * 5 * g.c));
    Object.assign(this.state, { tiles: tilesX * tilesY, kb: svg.length / 1024, ms });
    const actions = this.schema.toolbar.actions;
    const labels = actions.map((a) => lexicon.button(a.label));
    const widths = labels.map((l) => textGrid.cells(l) + 1);
    const used = widths.reduce((a, b) => a + b, 0);
    let x = p.x;
    const parts = [Dom.cells(g, p.x, p.y, p.cols, p.rows - 1, { side: p.x > 0, cls: 'art', attrs: 'data-id="surface"', html: svg })];
    actions.forEach((a, i) => {
      const off = (a.id === 'undo' && this.at === 0) || (a.id === 'redo' && this.at === this.history.length - 1);
      parts.push(Dom.cells(g, x, p.y + p.rows - 1, widths[i], 1, { top: true, side: x > 0, cls: `btn${off ? ' dim' : ''}`, attrs: `data-tool="${a.id}" role="button" tabindex="0" ${off ? 'aria-disabled="true"' : ''}`, html: esc(` ${labels[i]}`) }));
      x += widths[i];
    });
    if (p.cols > used) {
      const [tag, ...rest] = this.status.split(' ');
      const kind = tag === '[FAIL]' ? 'fail' : 'ok';
      const text = textGrid.pad(` ${this.status}`, p.cols - used);
      parts.push(Dom.cells(g, x, p.y + p.rows - 1, p.cols - used, 1, { top: true, side: true, html: `<span class="${kind}">${esc(text.slice(0, 7))}</span>${esc(text.slice(7))}` }));
      void rest;
    }
    this.el.querySelector('#pcs').innerHTML = parts.join('');
  }

  /** Sidebar: a tab row, then the open tab's blocks in a scrolling panel. */
  drawPanel() {
    const { g } = this.ctx; const s = this.side;
    const tabs = this.schema.tabs;
    const tw = splitCells(s.cols, tabs.length);
    let x = s.x;
    const head = tabs.map((t, i) => {
      const cur = i === this.tab;
      const h = Dom.cells(g, x, s.y, tw[i], 1, { top: s.y > 0, side: x > 0, cls: `tab${cur ? ' inv' : ''}`, attrs: `data-tab="${i}" role="tab" tabindex="0" aria-selected="${cur}"`, html: esc(` ${t.label}`) });
      x += tw[i];
      return h;
    }).join('');
    let y = 0;
    const body = [];
    for (const b of tabs[this.tab].blocks) {
      const closed = this.closed.has(b.id);
      body.push(Dom.cells(g, 0, y, s.cols, 1, { top: y > 0, cls: 'opt', attrs: `data-block="${b.id}" role="button" tabindex="0" aria-expanded="${!closed}"`, html: esc(` ${lexicon.disclosure(!closed)} ${b.title}`) }));
      y++;
      if (closed) continue;
      b.controls.forEach((c, i) => {
        const open = this.openSelect === c.key;
        body.push(this.row.html(c, this.state[c.key], g, { y0: y, cols: s.cols, open, first: i === 0 }));
        y += this.row.lines(c, s.cols, open);
      });
    }
    const panelRows = s.rows - 1;
    this.el.querySelector('#side').innerHTML = head + Dom.scroller({ x: s.x * g.c, y: (s.y + 1) * g.l, w: s.cols * g.c, h: panelRows * g.l, borders: { top: 1, left: s.x > 0 ? 1 : 0 } }, { id: 'panel', html: `<div style="position:relative;height:${Math.max(y, 1) * g.l}px">${body.join('')}</div>` });
    this.app.check();
  }

  set(key, v, { record = true } = {}) {
    const spec = this.spec[key];
    if (spec.type === 'number' || spec.type === 'slider') {
      const n = Number(v);
      if (!Number.isFinite(n)) { this.status = lexicon.status('fail', `${spec.label} needs a number`); this.drawSurface(); return; }
      v = Math.min(spec.max, Math.max(spec.min, Math.round(n / spec.step) * spec.step));
      v = Number(v.toFixed((String(spec.step).split('.')[1] ?? '').length));
    }
    this.state[key] = v;
    if (record) {
      this.history = this.history.slice(0, this.at + 1);
      this.history.push(this.inputs());
      this.at = this.history.length - 1;
      this.save();
    }
    this.status = lexicon.status('ok', `${spec.label} ${spec.options ? (spec.options.find((o) => (o.value ?? o) === v)?.label ?? v) : v}`);
    this.drawSurface();
    this.drawPanel();
  }

  move(d) {
    const to = this.at + d;
    if (to < 0 || to >= this.history.length) return;
    this.at = to;
    Object.assign(this.state, this.history[to]);
    this.save();
    this.status = lexicon.status('ok', d < 0 ? 'Undone' : 'Redone');
    this.drawSurface();
    this.drawPanel();
  }

  async copy() {
    const svg = this.el.querySelector('#pcs svg')?.outerHTML ?? '';
    try {
      await navigator.clipboard.writeText(svg);
      this.status = lexicon.status('ok', `Copied ${(svg.length / 1024).toFixed(1)} KB`);
    } catch {
      this.status = lexicon.status('fail', 'Copy was refused');
    }
    this.drawSurface();
  }

  click(e) {
    const t = e.target.closest('[data-tool],[data-tab],[data-block],[data-act]');
    if (!t || t.dataset.act === 'range') return;
    const d = t.dataset;
    if (d.tool === 'undo') this.move(-1);
    else if (d.tool === 'redo') this.move(1);
    else if (d.tool === 'seed') this.set('seed', Math.floor(Math.random() * 100000));
    else if (d.tab != null) { this.tab = Number(d.tab); this.openSelect = null; this.drawPanel(); }
    else if (d.block) { this.closed.has(d.block) ? this.closed.delete(d.block) : this.closed.add(d.block); this.drawPanel(); }
    else if (d.act) {
      const spec = this.spec[d.key];
      if (d.act === 'increment' || d.act === 'decrement') this.set(d.key, this.state[d.key] + (d.act === 'increment' ? 1 : -1) * spec.step);
      else if (d.act === 'toggle') this.set(d.key, !this.state[d.key]);
      else if (d.act === 'choose' || d.act === 'pick') {
        const o = spec.options.find((x) => String(x.value ?? x) === d.value);
        this.openSelect = null;
        this.set(d.key, o.value ?? o);
      } else if (d.act === 'open') { this.openSelect = this.openSelect === d.key ? null : d.key; this.drawPanel(); }
      else if (d.act === 'press' && d.key === 'copy') this.copy();
    }
  }

  typed(e) {
    const k = e.target.dataset?.key;
    if (k && e.target.matches('input')) this.set(k, this.spec[k].type === 'text' ? e.target.value : e.target.value);
  }

  fieldKey(e) {
    const k = e.target.dataset?.key;
    if (!k) return;
    const spec = this.spec[k];
    if (e.target.dataset.act === 'range' && (e.key === 'ArrowLeft' || e.key === 'ArrowRight')) {
      this.set(k, this.state[k] + (e.key === 'ArrowRight' ? 1 : -1) * spec.step); e.preventDefault();
      this.el.querySelector(`[data-act="range"][data-key="${k}"]`)?.focus();
    } else if (e.key === 'Enter' && e.target.matches('input')) e.target.blur();
    else if (e.key === 'Escape' && this.openSelect) { this.openSelect = null; this.drawPanel(); }
  }

  /** Range: press or drag across the cells; the value follows the cell under the finger. */
  drag(e) {
    const t = e.target.closest('[data-act="range"]');
    if (!t) return;
    const k = t.dataset.key; const spec = this.spec[k];
    const r = t.getBoundingClientRect(); const c = this.ctx.g.c;
    const at = (ev) => spec.min + Math.min(1, Math.max(0, (ev.clientX - r.left - c) / (r.width - 2 * c))) * (spec.max - spec.min);
    this.set(k, at(e), { record: false });
    const move = (ev) => this.set(k, at(ev), { record: false });
    const up = (ev) => { removeEventListener('pointermove', move); removeEventListener('pointerup', up); this.set(k, at(ev)); };
    addEventListener('pointermove', move);
    addEventListener('pointerup', up);
    e.preventDefault();
  }

  key(e) {
    const mod = e.ctrlKey || e.metaKey;
    if (mod && e.key.toLowerCase() === 'z') { this.move(e.shiftKey ? 1 : -1); e.preventDefault(); }
  }
}
