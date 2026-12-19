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
import { Sheet, esc } from './sheet.js';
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
    const { g, ox, oy } = this.ctx; const p = this.pcs;
    const sw = p.cols * g.c; const sh = (p.rows - 1) * g.l;
    const t0 = performance.now();
    const svg = Art.svg({ kind: this.state.kind, seed: this.state.seed, w: sw, h: sh, cell: this.state.scale * 5 * g.c, density: this.state.density, weight: this.state.weight * Math.max(1, g.f / 10), square: this.state.square });
    const ms = performance.now() - t0;
    const tilesX = Math.ceil(sw / (this.state.scale * 5 * g.c)); const tilesY = Math.ceil(sh / (this.state.scale * 5 * g.c));
    Object.assign(this.state, { tiles: tilesX * tilesY, kb: svg.length / 1024, ms });
    const sheet = new Sheet(g, { ox: ox + p.x * g.c, oy: oy + p.y * g.l, cols: p.cols });
    sheet.cell(0, 0, p.cols, p.rows - 1, { cls: 'art', attrs: 'data-id="surface"', html: svg, edges: { bottom: true, left: p.x > 0 } });
    let x = 0;
    const y = p.rows - 1;
    for (const a of this.schema.toolbar.actions) {
      const off = (a.id === 'undo' && this.at === 0) || (a.id === 'redo' && this.at === this.history.length - 1);
      const label = lexicon.button(a.label);
      const w = textGrid.cells(label) + (x === 0 ? 2 : 1);
      sheet.cell(x, y, w, 1, { cls: `btn${off ? ' dim' : ''}`, attrs: `data-tool="${a.id}" role="button" tabindex="0" ${off ? 'aria-disabled="true"' : ''}`, html: esc(`${x === 0 ? ' ' : ''}${label}`) });
      x += w;
    }
    // The status beside the buttons: whole, or its tag alone where the words don't fit (never cut, LA027).
    if (p.cols - x >= 8) {
      const [tag] = this.status.split(' ');
      const whole = textGrid.cells(this.status) + 2 <= p.cols - x;
      const text = Sheet.text(whole ? this.status : this.status.slice(0, 6), p.cols - x);
      sheet.cell(x, y, p.cols - x, 1, { html: `<span class="${tag === '[FAIL]' ? 'fail' : 'ok'}">${esc(text.slice(0, 7))}</span>${esc(text.slice(7))}` });
    }
    if (p.x > 0) sheet.vline(0, 0, p.rows); else sheet.hline(p.rows);
    const el = this.el.querySelector('#pcs');
    el.style.cssText = `position:absolute;left:${p.x * g.c}px;top:${p.y * g.l}px`;
    el.innerHTML = sheet.html({ inner: p.x === 0 });
  }

  /** Sidebar: a tab row, then the open tab's blocks in a scrolling panel. */
  drawPanel() {
    const { g, ox, oy } = this.ctx; const s = this.side;
    const tabs = this.schema.tabs;
    const head = new Sheet(g, { ox: ox + s.x * g.c, oy: oy + s.y * g.l, cols: s.cols });
    let x = 0;
    splitCells(s.cols, tabs.length).forEach((w, i) => {
      const cur = i === this.tab;
      head.cell(x, 0, w, 1, { edges: { right: x + w < s.cols, bottom: true }, cls: `tab${cur ? ' inv' : ''}`, attrs: `data-tab="${i}" role="tab" tabindex="0" aria-selected="${cur}"`, text: tabs[i].label });
      x += w;
    });
    const body = new Sheet(g, { ox: ox + s.x * g.c, oy: oy + (s.y + 1) * g.l, cols: s.cols });
    let y = 0;
    for (const b of tabs[this.tab].blocks) {
      const closed = this.closed.has(b.id);
      if (y > 0) body.hline(y);
      body.cell(0, y, s.cols, 1, { cls: 'opt', attrs: `data-block="${b.id}" role="button" tabindex="0" aria-expanded="${!closed}"`, text: `${lexicon.disclosure(!closed)} ${b.title}` });
      y++;
      if (closed) continue;
      for (const c of b.controls) y += this.row.draw(body, c, this.state[c.key], { y0: y, cols: s.cols, open: this.openSelect === c.key });
    }
    if (y > 0) body.hline(y);
    const side = this.el.querySelector('#side');
    const panelRows = s.rows - 1;
    const keep = side.querySelector('#panel')?.scrollTop ?? 0;
    side.style.cssText = `position:absolute;left:${s.x * g.c}px;top:${s.y * g.l}px;width:${s.cols * g.c}px;height:${s.rows * g.l}px`;
    side.innerHTML = `${head.html({ inner: true })}<div class="b" style="left:0;top:${g.l}px;width:${s.cols * g.c}px;height:${panelRows * g.l}px"><div class="scroll" id="panel"><div style="position:relative;height:${body.height}px">${body.html({ inner: true })}</div></div></div>`;
    side.querySelector('#panel').scrollTop = keep;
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
