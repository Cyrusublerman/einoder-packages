/**
 * Choosing — parts that pick values: check boxes, choices, settings, drop-downs, combo boxes,
 * lists, ranges, dates, times and colours.
 */
import { lexicon } from '@einoder/system/lexicon.js';
import { glyphs } from '@einoder/system/glyphs.js';
import { textGrid } from '@einoder/system/textgrid.js';
import { esc } from '../sheet.js';
import { Kit, pa, tag } from './kit.js';

const DRAWINGS = ['Arcs', 'Diagonals', 'Weave', 'Moire', 'Halftone', 'Flow'];
const OPTS = DRAWINGS.map((l) => ({ value: l.toLowerCase(), label: l }));
const nav = (group) => `data-nav="${group}"`;

/** A drop-down face drawn by hand: label, then the value and ▸ or ▾ at the right. */
export class SelectDrawing {
  static draw(p, label, value, st = {}, { open = false, options = [], live = null } = {}) {
    const k = new Kit(p); const lw = k.labelWidth(label);
    p.cell(0, p.y, lw, 1, { cls: st.disabled ? 'dim' : '', text: label });
    p.cell(lw, p.y, p.cols - lw, 1, { cls: `btn ${Kit.cls(st)}`, attrs: live ? Kit.attrs(st, live.face) : '', text: `${value} ${lexicon.disclosure(open)}`, align: 'right' });
    p.y++;
    if (open && options.length) k.list(options.map((o) => Kit.row(`${lexicon.mark(o === value, { one: true })} ${o}`, {}, live ? live.option(o) : '')), { x: lw, w: p.cols - lw - 1 });
  }
}

const checks = {
  id: 'checks', title: 'Check boxes', group: 'Choosing', aka: ['Check box', 'Checkbox', 'Tri-state check box'],
  init: () => ({ on: new Set(['Arcs', 'Flow']), tried: false }),
  states: [
    ['Not chosen', '[ ] and the label.', (p, k) => k.mark('Show index')],
    ['Chosen', '[x]. Any number in a group can be chosen.', (p, k) => k.mark('Show index', { chosen: true })],
    ['Mixed', '[-] stands for a group where some are chosen.', (p, k) => k.mark('All drawings', { mixed: true })],
    ['Focus', 'Inverse while the keys act on it; Space flips it.', (p, k) => k.mark('Show index', { chosen: true, focus: true })],
    ['Unavailable', 'Dim, in its place.', (p, k) => k.mark('Print colour', { disabled: true })],
    ['Error', 'Said in words under the group.', (p, k) => { k.mark('Arcs'); k.mark('Weave'); p.status(tag.error('Choose at least one drawing')); }],
  ],
  tryit: 'The top line chooses all or none; [-] when some.',
  KIDS: ['Arcs', 'Weave', 'Flow', 'Index'],
  live(p, k, s) {
    const n = checks.KIDS.filter((x) => s.on.has(x)).length;
    k.mark('All drawings', { chosen: n === checks.KIDS.length, mixed: n > 0 && n < checks.KIDS.length }, pa('check', '*', nav('checks')));
    for (const x of checks.KIDS) k.mark(x, { chosen: s.on.has(x) }, pa('check', x, nav('checks')), { indent: 4 });
    if (!n) p.status(tag.error('Choose at least one drawing'));
    else p.status(tag.ok(`${n} chosen`));
  },
  act(s, a, v) {
    if (a !== 'check') return;
    if (v === '*') { if (checks.KIDS.every((x) => s.on.has(x))) s.on.clear(); else checks.KIDS.forEach((x) => s.on.add(x)); } else if (s.on.has(v)) s.on.delete(v); else s.on.add(v);
  },
};

const choices = {
  id: 'choices', title: 'Choices', group: 'Choosing', aka: ['Radio button', 'Option button', 'Segmented control'],
  specs: [{ type: 'choice', key: 'weight', label: 'Weight', options: [{ value: 'thin', label: 'Thin' }, { value: 'bold', label: 'Bold' }], value: 'thin' }],
  init: () => ({ ground: 'black' }),
  states: [
    ['Not chosen', '( ): one of a set.', (p, k) => k.mark('White', {}, '', { one: true })],
    ['Chosen', '(*): the one chosen. Choosing another clears it.', (p, k) => k.mark('Black', { chosen: true }, '', { one: true })],
    ['Focus', 'Inverse while the keys act on it.', (p, k) => k.mark('Black', { chosen: true, focus: true }, '', { one: true })],
    ['Unavailable', 'Dim, in its place.', (p, k) => k.mark('Colour', { disabled: true }, '', { one: true })],
    ['Error', 'When none is chosen yet and one is needed.', (p, k) => { k.mark('Black', {}, '', { one: true }); k.mark('White', {}, '', { one: true }); p.status(tag.error('Choose a ground')); }],
  ],
  tryit: 'In a column, and in a row beside its label.',
  live(p, k, s) {
    for (const g of ['Black', 'White', 'Grey']) k.mark(g, { chosen: s.ground === g.toLowerCase() }, pa('ground', g.toLowerCase(), nav('ground')), { one: true });
    p.rule();
    p.control('weight');
  },
  act(s, a, v) { if (a === 'ground') s.ground = v; },
};

const setting = {
  id: 'setting', title: 'Setting', group: 'Choosing', aka: ['Toggle switch', 'Toggle', 'Switch', 'On/off setting'],
  init: () => ({ on: true, busy: false, fail: false, said: tag.info('Changes apply at once') }),
  states: [
    ['On', 'A setting is a [x] that applies at once, with no Save. No switch art.', (p, k) => k.mark('Email me new works', { chosen: true })],
    ['Off', 'Its words never change; only the mark does.', (p, k) => k.mark('Email me new works')],
    ['Focus', 'Inverse; Space flips it.', (p, k) => k.mark('Email me new works', { chosen: true, focus: true })],
    ['Unavailable', 'Dim, in its place.', (p, k) => k.mark('Email me new works', { disabled: true })],
    ['Applying', 'Busy for the moment it takes.', (p, k) => { k.mark('Email me new works', { chosen: true, disabled: true }); p.status(tag.busy('Saving')); }],
    ['Error', 'If it can\u2019t apply, it goes back and says why.', (p, k) => { k.mark('Email me new works'); p.status(tag.fail('Not saved: no connection. It is off again.')); }],
  ],
  tryit: 'The second one can\u2019t reach the server, so it goes back.',
  live(p, k, s, view) {
    k.mark('Email me new works', { chosen: s.on, disabled: s.busy }, pa('flip', 'a'));
    k.mark('Sync to the server', { chosen: s.fail }, pa('flip', 'b'));
    p.status(s.busy ? tag.busy('Saving') : s.said);
  },
  act(s, a, v, view) {
    if (a !== 'flip') return;
    if (v === 'a') {
      s.busy = true;
      view.later(() => { s.busy = false; s.on = !s.on; s.said = tag.ok(`Saved: email ${s.on ? 'on' : 'off'}`); }, 500);
    } else {
      s.fail = true;
      view.later(() => { s.fail = false; s.said = tag.fail('Not saved: no connection. It is off again.'); }, 500);
    }
  },
};

const dropdown = {
  id: 'dropdown', title: 'Drop-down', group: 'Choosing', aka: ['Drop-down list', 'Select', 'Pop-up menu button'],
  specs: [
    { type: 'select', key: 'dd-closed', label: 'Drawing', options: OPTS, value: 'arcs' },
    { type: 'select', key: 'dd-open', label: 'Drawing', options: OPTS, value: 'weave', open: true },
  ],
  states: [
    ['Closed', 'The choice and \u25b8.', (p) => SelectDrawing.draw(p, 'Drawing', 'Arcs')],
    ['Open', '\u25be, and the options under it; (*) marks the choice.', (p) => SelectDrawing.draw(p, 'Drawing', 'Arcs', {}, { open: true, options: DRAWINGS.slice(0, 4) })],
    ['Focus', 'Inverse; Enter or Space opens it.', (p) => SelectDrawing.draw(p, 'Drawing', 'Arcs', { focus: true })],
    ['Unavailable', 'Dim with its label.', (p) => SelectDrawing.draw(p, 'Drawing', 'Arcs', { disabled: true })],
    ['Error', 'Said under it.', (p) => { SelectDrawing.draw(p, 'Drawing', '', { error: true }); p.status(tag.error('Choose a drawing')); }],
  ],
  tryit: 'Press to open, press an option to choose it. Esc closes.',
  live(p) { p.control('dd-closed'); p.rule(); p.control('dd-open'); },
};

const combo = {
  id: 'combo', title: 'Combo box', group: 'Choosing', aka: ['Combo box', 'Editable drop-down'],
  init: () => ({ v: '12', open: false, own: null }),
  SIZES: ['9', '10', '12', '14', '18', '24'],
  face(p, k, v, st, { open = false, own = null, live = false } = {}) {
    const bw = 5; const lw = k.labelWidth('Size');
    p.cell(0, p.y, lw, 1, { cls: st.disabled ? 'dim' : '', text: 'Size' });
    k.field('', v, st, { x: lw, w: p.cols - lw - bw, input: live ? 'size' : null });
    p.y--;
    p.cell(p.cols - bw, p.y, bw, 1, { cls: `btn ${st.disabled ? 'dim' : ''}`, attrs: live ? Kit.attrs(st, pa('open', '', `aria-expanded="${open}" aria-label="Show sizes"`)) : '', text: lexicon.disclosure(open), align: 'right' });
    p.y++;
    if (!open) return;
    const rows = [];
    if (own) rows.push(Kit.row(`${lexicon.mark(own === v, { one: true })} ${own}`, {}, live ? pa('pick', own, nav('combo')) : ''));
    for (const o of combo.SIZES) rows.push(Kit.row(`${lexicon.mark(o === v, { one: true })} ${o}`, {}, live ? pa('pick', o, nav('combo')) : ''));
    const y0 = p.y;
    k.list(rows, { x: lw, w: p.cols - lw - 1 });
    if (own) p.s.hline(y0 + 1, p.x + lw, p.x + p.cols - 1);
  },
  states: [
    ['Closed', 'A field you can type in, and \u25b8 for likely values.', (p, k) => combo.face(p, k, '12', {})],
    ['Open', 'The likely values; (*) is the one in the field.', (p, k) => combo.face(p, k, '12', {}, { open: true })],
    ['Typed', 'A value of your own sits on top, over a cut.', (p, k) => combo.face(p, k, '13', {}, { open: true, own: '13' })],
    ['Focus', 'The field is inverse while you type.', (p, k) => combo.face(p, k, '12', { focus: true })],
    ['Unavailable', 'Dim, field and button together.', (p, k) => combo.face(p, k, '12', { disabled: true })],
    ['Error', 'A value it can\u2019t take is said under it.', (p, k) => { combo.face(p, k, '0', { error: true }); p.status(tag.error('Size must be 1 to 99')); }],
  ],
  live(p, k, s) {
    combo.face(p, k, s.v, {}, { open: s.open, own: s.own, live: true });
    const n = Number(s.v);
    if (!(n >= 1 && n <= 99)) p.status(tag.error('Size must be 1 to 99')); else p.status(tag.ok(`Size ${s.v}`));
  },
  input(s, name, v) { s.v = v.replace(/\D/g, '').slice(0, 2); s.own = combo.SIZES.includes(s.v) || !s.v ? s.own : s.v; },
  act(s, a, v) {
    if (a === 'open') s.open = !s.open;
    if (a === 'pick') { s.v = v; s.open = false; }
  },
};

const listbox = {
  id: 'listbox', title: 'List box', group: 'Choosing', aka: ['List box', 'Listbox', 'Single-select list'],
  init: () => ({ v: 'Weave' }),
  states: [
    ['Default', 'An open list in a box; (*) is the choice.', (p, k) => k.list(DRAWINGS.slice(0, 3).map((d) => Kit.row(`${lexicon.mark(d === 'Weave', { one: true })} ${d}`)))],
    ['Focus', 'The row the keys are on is inverse.', (p, k) => k.list(DRAWINGS.slice(0, 3).map((d, i) => Kit.row(`${lexicon.mark(d === 'Weave', { one: true })} ${d}`, { focus: i === 0 })))],
    ['Unavailable row', 'Dim, in its place.', (p, k) => k.list(DRAWINGS.slice(0, 3).map((d, i) => Kit.row(`${lexicon.mark(d === 'Weave', { one: true })} ${d}`, { disabled: i === 2 })))],
    ['Longer than its box', 'Says how many rows are below.', (p, k) => k.list(DRAWINGS.slice(0, 3).map((d) => Kit.row(`${lexicon.mark(d === 'Weave', { one: true })} ${d}`)), { more: 3 })],
    ['Error', 'Said under the box.', (p, k) => { k.list(DRAWINGS.slice(0, 2).map((d) => Kit.row(`${lexicon.mark(false, { one: true })} ${d}`))); p.status(tag.error('Choose a drawing')); }],
  ],
  tryit: 'Up and Down move; Space, Enter or a press chooses.',
  live(p, k, s) {
    k.list(DRAWINGS.map((d) => Kit.row(`${lexicon.mark(d === s.v, { one: true })} ${d}`, {}, pa('pick', d, `${nav('lb')} aria-selected="${d === s.v}"`))));
    p.status(tag.ok(`Chosen: ${s.v}`));
  },
  act(s, a, v) { if (a === 'pick') s.v = v; },
};

const multi = {
  id: 'multi', title: 'Multi-select list', group: 'Choosing', aka: ['Multi-select list', 'Check list'],
  init: () => ({ on: new Set(['Arcs', 'Moire']) }),
  rows(on, live, { focus = -1, off = -1 } = {}) {
    return DRAWINGS.map((d, i) => Kit.row(`${lexicon.mark(on.has(d))} ${d}`, { focus: i === focus, disabled: i === off }, live ? pa('flip', d, nav('ms')) : '', 'option'));
  },
  head(on) {
    const n = on.size;
    return `${lexicon.mark(n === DRAWINGS.length, { mixed: n > 0 && n < DRAWINGS.length })} ${n} of ${DRAWINGS.length} chosen`;
  },
  states: [
    ['None', 'The top row chooses all.', (p, k) => k.list(multi.rows(new Set()).slice(0, 3), { title: multi.head(new Set()) })],
    ['Some', '[-] on top when some are chosen.', (p, k) => k.list(multi.rows(new Set(['Arcs'])).slice(0, 3), { title: multi.head(new Set(['Arcs'])) })],
    ['All', '[x] on top.', (p, k) => k.list(multi.rows(new Set(DRAWINGS)).slice(0, 3), { title: multi.head(new Set(DRAWINGS)) })],
    ['Focus', 'Inverse on the row the keys are on.', (p, k) => k.list(multi.rows(new Set(['Arcs']), false, { focus: 1 }).slice(0, 3))],
    ['Unavailable row', 'Dim, in its place.', (p, k) => k.list(multi.rows(new Set(['Arcs']), false, { off: 2 }).slice(0, 3))],
    ['Error', 'Too many: said under the box.', (p, k) => { k.list(multi.rows(new Set(DRAWINGS.slice(0, 4))).slice(0, 4)); p.status(tag.error('Choose 3 at most')); }],
  ],
  live(p, k, s) {
    const head = { html: esc(` ${multi.head(s.on)}`), cls: 'opt', attrs: pa('all', '', 'role="checkbox"') };
    k.list([head, ...multi.rows(s.on, true)]);
    p.s.hline(p.y - DRAWINGS.length, p.x + 1, p.x + p.cols - 1);
    p.status(s.on.size > 3 ? tag.error('Choose 3 at most') : tag.ok(`${s.on.size} chosen`));
  },
  act(s, a, v) {
    if (a === 'all') { if (s.on.size === DRAWINGS.length) s.on.clear(); else DRAWINGS.forEach((d) => s.on.add(d)); }
    if (a === 'flip') { if (s.on.has(v)) s.on.delete(v); else s.on.add(v); }
  },
};

/** A range track drawn by hand: inverse cells for the part between lo and hi, a hairline elsewhere. */
export class TrackDrawing {
  static draw(p, label, lo, hi, st = {}, { min = 0, max = 100, live = '', readout = null } = {}) {
    const k = new Kit(p); const lw = k.labelWidth(label); const rw = Math.max(9, textGrid.cells(readout ?? String(hi)) + 2);
    const tw = p.cols - lw - rw; const n = tw - 2;
    const a = Math.round(((lo - min) / (max - min)) * n); const b = Math.round(((hi - min) / (max - min)) * n);
    p.cell(0, p.y, lw, 1, { cls: st.disabled ? 'dim' : '', text: label });
    const fill = st.disabled ? 'dim' : 'inv';
    p.cell(lw, p.y, tw, 1, { cls: `rng ${st.focus ? 'inv' : ''}`, attrs: live, html: ` ${' '.repeat(a)}<span class="${fill}" style="display:inline-block;height:var(--l);vertical-align:top">${' '.repeat(b - a)}</span>` });
    const x0 = p.x + lw + 1; const y = p.y + 0.5;
    if (a > 0) p.s.hline(y, x0, x0 + a);
    if (b < n) p.s.hline(y, x0 + b, x0 + n);
    p.cell(p.cols - rw, p.y, rw, 1, { cls: st.error ? 'fail' : st.disabled ? 'dim' : '', text: readout ?? String(hi), align: 'right' });
    p.y++;
    return { x: lw, w: tw, n };
  }
}

const range = {
  id: 'range', title: 'Range', group: 'Choosing', aka: ['Slider', 'Range', 'Track bar'],
  specs: [
    { type: 'slider', key: 'density', label: 'Density', min: 0, max: 1, step: 0.05, value: 0.6 },
    { type: 'readout', key: 'shown', label: 'Shown', min: 0, max: 100, value: 60, unit: '%' },
  ],
  states: [
    ['Default', 'Inverse cells up to the value, a hairline for the rest, so it is whole cells at any value.', (p) => TrackDrawing.draw(p, 'Density', 0, 60, {}, { readout: '60%' })],
    ['Focus', 'The track turns inverse; \u2190 \u2192 move it a step.', (p) => TrackDrawing.draw(p, 'Density', 0, 60, { focus: true }, { readout: '60%' })],
    ['Ends', 'At the low end, only the hairline; at the high end, all ink.', (p) => { TrackDrawing.draw(p, 'Density', 0, 0, {}, { readout: '0%' }); TrackDrawing.draw(p, 'Density', 0, 100, {}, { readout: '100%' }); }],
    ['Unavailable', 'Dim, with its value.', (p) => TrackDrawing.draw(p, 'Density', 0, 60, { disabled: true }, { readout: '60%' })],
  ],
  tryit: 'Drag it, press along it, or use \u2190 \u2192. The readout follows.',
  live(p) { p.control('density'); p.control('shown'); },
};

const span = {
  id: 'span', title: 'Two-ended range', group: 'Choosing', aka: ['Range slider', 'Two-thumb slider', 'Dual slider'],
  init: () => ({ lo: 2019, hi: 2023, end: 'lo' }),
  MIN: 2016, MAX: 2026,
  states: [
    ['Default', 'Inverse between the two ends; the readout says from and to.', (p) => TrackDrawing.draw(p, 'Years', 2018, 2023, {}, { min: 2016, max: 2026, readout: '18 to 23' })],
    ['Focus', 'The whole track is inverse while the keys move an end.', (p) => TrackDrawing.draw(p, 'Years', 2018, 2023, { focus: true }, { min: 2016, max: 2026, readout: '18 to 23' })],
    ['Ends meet', 'The ends can meet but not cross.', (p) => TrackDrawing.draw(p, 'Years', 2021, 2021, {}, { min: 2016, max: 2026, readout: '21 to 21' })],
    ['Unavailable', 'Dim.', (p) => TrackDrawing.draw(p, 'Years', 2018, 2023, { disabled: true }, { min: 2016, max: 2026, readout: '18 to 23' })],
  ],
  tryit: 'Drag near an end, or step each end with its buttons.',
  live(p, k, s) {
    TrackDrawing.draw(p, 'Years', s.lo, s.hi, {}, { min: span.MIN, max: span.MAX, readout: `${String(s.lo).slice(2)} to ${String(s.hi).slice(2)}`, live: 'data-track="span" role="group" aria-label="Years"' });
    k.buttons([['From -', {}, pa('step', 'lo:-1')], ['From +', {}, pa('step', 'lo:1')], ['To -', {}, pa('step', 'hi:-1')], ['To +', {}, pa('step', 'hi:1')]]);
    p.status(tag.info(`${s.lo} to ${s.hi}`));
  },
  set(s, end, v) {
    if (end === 'lo') s.lo = Math.max(span.MIN, Math.min(s.hi, v)); else s.hi = Math.min(span.MAX, Math.max(s.lo, v));
  },
  act(s, a, v) {
    if (a !== 'step') return;
    const [end, d] = v.split(':');
    span.set(s, end, s[end] + Number(d));
  },
  down(s, e, view) {
    const t = e.target.closest('[data-track="span"]');
    if (!t) return false;
    const r = t.getBoundingClientRect(); const c = view.ctx.g.c;
    const at = (ev) => Math.round(span.MIN + Math.min(1, Math.max(0, (ev.clientX - r.left - c) / (r.width - 2 * c))) * (span.MAX - span.MIN));
    const v0 = at(e);
    s.end = Math.abs(v0 - s.lo) <= Math.abs(v0 - s.hi) && v0 <= s.hi ? 'lo' : 'hi';
    span.set(s, s.end, v0);
    const move = (ev) => { span.set(s, s.end, at(ev)); view.draw(); };
    const up = () => { removeEventListener('pointermove', move); removeEventListener('pointerup', up); };
    addEventListener('pointermove', move); addEventListener('pointerup', up);
    e.preventDefault();
    view.draw();
    return true;
  },
};

/**
 * A month of days on the grid: three cells a day, weeks from Monday. No day carries a chosen
 * mark (judgement call, 18 Dec): a new mark would be a new signal, so the field says the date.
 */
export class MonthDrawing {
  static WEEK = ['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su'];
  static NAMES = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

  /** y, m (0-based); cursor: day under focus; from: first day that can be chosen; live: attrs per day. */
  static draw(p, y, m, { cursor = null, from = 1, live = null, x = 1 } = {}) {
    const w = 23;
    const k = new Kit(p);
    const first = (new Date(Date.UTC(y, m, 1)).getUTCDay() + 6) % 7;
    const days = new Date(Date.UTC(y, m + 1, 0)).getUTCDate();
    const rows = [{ html: esc(` ${MonthDrawing.WEEK.map((d) => ` ${d}`).join('')} `) }];
    for (let r = 0; r * 7 - first < days; r++) {
      let html = ' ';
      for (let c = 0; c < 7; c++) {
        const d = r * 7 + c - first + 1;
        if (d < 1 || d > days) { html += '   '; continue; }
        const st = { focus: d === cursor, disabled: d < from };
        const face = ` ${String(d).padStart(2, ' ')}`;
        const attrs = live && d >= from ? live(d) : d < from ? 'aria-disabled="true"' : '';
        html += `<span class="opt ${Kit.cls(st)}" ${attrs}>${esc(face)}</span>`;
      }
      rows.push({ html: `${html} ` });
    }
    k.list(rows, { x, w, title: `${MonthDrawing.NAMES[m]} ${y}` });
    p.s.hline(p.y - rows.length + 1, p.x + x, p.x + x + w);
  }
}

const date = {
  id: 'date', title: 'Date picker', group: 'Choosing', aka: ['Date picker', 'Calendar', 'Date field'],
  init: () => ({ y: 2026, m: 11, d: 18, cur: 18, open: true, text: null }),
  states: [
    ['Closed', 'The date as text you can type, and \u25b8 to see the month.', (p, k) => date.face(p, k, '2026-12-18', false)],
    ['Open', 'A month on the grid, weeks from Monday, with \u2190 \u2192 for other months. Days before today are dim.', (p, k) => { date.face(p, k, '2026-12-18', true); date.nav(p, k); MonthDrawing.draw(p, 2026, 11, { cursor: 18, from: 18 }); }],
    ['Focus', 'The day the keys are on is inverse; arrows move it, Enter chooses.', (p, k) => { date.face(p, k, '2026-12-18', true); date.nav(p, k); MonthDrawing.draw(p, 2026, 11, { cursor: 22, from: 18 }); }],
    ['Error', 'A typed date it can\u2019t read is said under it.', (p, k) => { date.face(p, k, '2026-12-32', false, { error: true }); p.status(tag.error('December has 31 days')); }],
  ],
  face(p, k, value, open, { error = false, live = false } = {}) {
    const bw = 5; const lw = k.labelWidth('Date');
    p.cell(0, p.y, lw, 1, { text: 'Date' });
    k.field('', value, { error }, { x: lw, w: p.cols - lw - bw, input: live ? 'date' : undefined });
    p.y--;
    p.cell(p.cols - bw, p.y, bw, 1, { cls: 'btn', attrs: live ? pa('open', '', `aria-expanded="${open}" aria-label="Show the month"`) : '', text: lexicon.disclosure(open), align: 'right' });
    p.y++;
  },
  nav(p, k, live = false) {
    k.buttons([[glyphs.get('previous'), {}, live ? pa('month', -1, 'aria-label="Month before"') : ''], [glyphs.get('next'), {}, live ? pa('month', 1, 'aria-label="Month after"') : '']]);
  },
  tryit: 'Type a date, or open the month and choose a day.',
  live(p, k, s) {
    const iso = (d) => `${s.y}-${String(s.m + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
    date.face(p, k, s.text ?? iso(s.d), s.open, { live: true });
    if (s.text != null) { p.status(date.check(s.text) ?? tag.ok('Read it')); }
    if (s.open) {
      date.nav(p, k, true);
      MonthDrawing.draw(p, s.y, s.m, { cursor: s.cur, from: s.y === 2026 && s.m === 11 ? 18 : s.y < 2026 || (s.y === 2026 && s.m < 11) ? 99 : 1, live: (d) => pa('day', d, `${nav('days')} aria-label="${d} ${MonthDrawing.NAMES[s.m]}"`) });
    }
    p.status(tag.info(`Chosen: ${iso(s.d)}`));
  },
  check(t) {
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(t);
    if (!m) return tag.error('Write it as 2026-12-18');
    const [, y, mo, d] = m.map(Number);
    if (mo < 1 || mo > 12) return tag.error('A month is 01 to 12');
    const days = new Date(Date.UTC(y, mo, 0)).getUTCDate();
    if (d < 1 || d > days) return tag.error(`${MonthDrawing.NAMES[mo - 1]} has ${days} days`);
    return null;
  },
  input(s, name, v) {
    s.text = v;
    if (!date.check(v)) { const [y, m, d] = v.split('-').map(Number); Object.assign(s, { y, m: m - 1, d, cur: d }); }
  },
  act(s, a, v) {
    if (a === 'open') s.open = !s.open;
    if (a === 'month') { s.m += Number(v); if (s.m < 0) { s.m = 11; s.y--; } if (s.m > 11) { s.m = 0; s.y++; } s.cur = 1; }
    if (a === 'day') { s.d = Number(v); s.cur = s.d; s.text = null; }
  },
  key(s, e) {
    if (!e.target.closest?.('[data-pa="day"]')) return false;
    const step = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 }[e.key];
    if (!step) return false;
    const days = new Date(Date.UTC(s.y, s.m + 1, 0)).getUTCDate();
    s.cur = Math.min(days, Math.max(1, Number(e.target.dataset.pv) + step));
    return { focus: `[data-pa="day"][data-pv="${s.cur}"]` };
  },
};

const time = {
  id: 'time', title: 'Time picker', group: 'Choosing', aka: ['Time picker', 'Time field', 'Spin box with parts'],
  init: () => ({ h: 14, m: 30, seg: 'h', said: tag.info('Press the hour or the minutes') }),
  face(p, k, h, m, { seg = null, disabled = false, error = false, live = false } = {}) {
    const lw = k.labelWidth('Time');
    p.cell(0, p.y, lw, 1, { cls: disabled ? 'dim' : '', text: 'Time' });
    const part = (x, v, name) => p.cell(lw + x, p.y, 2, 1, { cls: `opt ${Kit.cls({ focus: seg === name, disabled, error })}`, attrs: live ? pa('seg', name, `role="spinbutton" aria-label="${name === 'h' ? 'Hour' : 'Minutes'}" aria-valuenow="${v}"`) : '', html: String(v).padStart(2, '0') });
    part(1, h, 'h'); p.cell(lw + 3, p.y, 1, 1, { cls: disabled ? 'dim' : '', html: ':' }); part(4, m, 'm');
    p.y++;
  },
  states: [
    ['Default', 'Hour and minutes, each its own part.', (p, k) => time.face(p, k, 14, 30)],
    ['Hour focus', 'The part the keys change is inverse; Up and Down change it.', (p, k) => time.face(p, k, 14, 30, { seg: 'h' })],
    ['Minutes focus', '\u2190 \u2192 move between parts.', (p, k) => time.face(p, k, 14, 30, { seg: 'm' })],
    ['Unavailable', 'Dim.', (p, k) => time.face(p, k, 14, 30, { disabled: true })],
    ['Error', 'A time out of range is said under it.', (p, k) => { time.face(p, k, 25, 30, { error: true }); p.status(tag.error('An hour is 00 to 23')); }],
  ],
  tryit: 'Press a part, then [ - ] [ + ], Up and Down, or type two digits.',
  live(p, k, s) {
    time.face(p, k, s.h, s.m, { seg: s.seg, live: true });
    k.buttons([['-', {}, pa('step', -1, 'aria-label="Less"')], ['+', {}, pa('step', 1, 'aria-label="More"')]]);
    p.status(s.said);
  },
  step(s, d) {
    if (s.seg === 'h') s.h = (s.h + d + 24) % 24; else s.m = (s.m + d * 5 + 60) % 60;
    s.said = tag.ok(`${String(s.h).padStart(2, '0')}:${String(s.m).padStart(2, '0')}`);
  },
  act(s, a, v) {
    if (a === 'seg') s.seg = v;
    if (a === 'step') time.step(s, Number(v));
  },
  key(s, e) {
    if (!e.target.closest?.('[data-pa="seg"]')) return false;
    s.seg = e.target.dataset.pv;
    if (e.key === 'ArrowUp' || e.key === 'ArrowDown') { time.step(s, e.key === 'ArrowUp' ? 1 : -1); return { focus: `[data-pa="seg"][data-pv="${s.seg}"]` }; }
    if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { s.seg = e.key === 'ArrowLeft' ? 'h' : 'm'; return { focus: `[data-pa="seg"][data-pv="${s.seg}"]` }; }
    if (/^\d$/.test(e.key)) {
      const cur = s.seg === 'h' ? s.h : s.m; const n = (cur % 10) * 10 + Number(e.key);
      const max = s.seg === 'h' ? 23 : 59;
      if (n > max) s.said = tag.error(s.seg === 'h' ? 'An hour is 00 to 23' : 'Minutes are 00 to 59'); else { s[s.seg] = n; s.said = tag.ok(`${String(s.h).padStart(2, '0')}:${String(s.m).padStart(2, '0')}`); }
      return { focus: `[data-pa="seg"][data-pv="${s.seg}"]` };
    }
    return false;
  },
};

/** The sixteen VGA colours: a colour is content here, so it fills the swatch and nothing else. */
const VGA = ['#000000', '#000080', '#008000', '#008080', '#800000', '#800080', '#808000', '#c0c0c0', '#808080', '#0000ff', '#00ff00', '#00ffff', '#ff0000', '#ff00ff', '#ffff00', '#ffffff'];
const light = (hex) => { const n = parseInt(hex.slice(1), 16); return (0.3 * (n >> 16) + 0.59 * ((n >> 8) & 255) + 0.11 * (n & 255)) > 128; };

const colour = {
  id: 'colour', title: 'Colour picker', group: 'Choosing', aka: ['Colour picker', 'Color picker', 'Swatches'],
  init: () => ({ v: '#008080', text: null }),
  grid(p, chosen, { focus = null, off = false, live = false } = {}) {
    const per = p.cols - 2 >= 8 * 4 ? 8 : 4;
    VGA.forEach((hex, i) => {
      const x = 1 + (i % per) * 4; const y = p.y + Math.floor(i / per);
      const mark = hex === chosen ? lexicon.mark(true, { one: true }) : '   ';
      const st = { focus: hex === focus, disabled: off };
      p.cell(x, y, 3, 1, { edges: true, cls: `opt sw ${Kit.cls(st)}`, attrs: live ? pa('pick', hex, `${nav('sw')} role="radio" aria-checked="${hex === chosen}" aria-label="${hex}"`) : '', html: `<i style="position:absolute;inset:0;background:${off ? 'var(--dim)' : hex};color:${light(hex) ? '#000' : '#fff'};font-style:normal">${mark}</i>` });
    });
    p.y += Math.ceil(VGA.length / per);
  },
  states: [
    ['Default', 'Swatches on the grid, three cells each. (*) is the choice. A colour here is the content, so it may be any colour.', (p) => colour.grid(p, '#008080')],
    ['Focus', 'The swatch the keys are on turns inverse.', (p) => colour.grid(p, '#008080', { focus: '#ff0000' })],
    ['Unavailable', 'Every swatch dim.', (p) => colour.grid(p, null, { off: true })],
    ['Error', 'A typed colour it can\u2019t read is said under it.', (p, k) => { k.field('Hex', '#00g', { error: true }); p.status(tag.error('Write six hex digits, like #008080')); }],
  ],
  tryit: 'Press a swatch, or type a hex colour.',
  live(p, k, s) {
    colour.grid(p, s.v, { live: true });
    k.gap();
    k.field('Hex', s.text ?? s.v, {}, { input: 'hex' });
    const bad = s.text != null && !/^#[0-9a-f]{6}$/i.test(s.text);
    p.status(bad ? tag.error('Write six hex digits, like #008080') : tag.ok(`Chosen: ${s.v}`));
  },
  input(s, name, v) { s.text = v; if (/^#[0-9a-f]{6}$/i.test(v)) s.v = v.toLowerCase(); },
  act(s, a, v) { if (a === 'pick') { s.v = v; s.text = null; } },
};

export const CHOOSING = [checks, choices, setting, dropdown, combo, listbox, multi, range, span, date, time, colour];
