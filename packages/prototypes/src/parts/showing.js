/**
 * Showing — parts that lay out what there is: tables (sorted, folded, edited), lists, property
 * sheets, charts, meters, progress, the status line, marks, empty states, pictures and help.
 */
import { lexicon } from '@einoder/system/lexicon.js';
import { textGrid } from '@einoder/system/textgrid.js';
import { esc } from '../sheet.js';
import { Art } from '../art.js';
import { Kit, pa, tag } from './kit.js';

const nav = (group) => `data-nav="${group}"`;

const FILES = [
  { name: 'arcs.art', size: 923, date: '2026-12-12' },
  { name: 'grid.txt', size: 128, date: '2026-12-18' },
  { name: 'lexicon.txt', size: 783, date: '2026-12-17' },
  { name: 'readme.txt', size: 321, date: '2026-12-18' },
  { name: 'todo.txt', size: 120, date: '2026-12-16' },
];

/**
 * A table on the grid: a heading row over a cut, then rows. Columns are { key, label, w, align };
 * a w of 0 takes what is left. cell(row, col) gives a cell's text; rowAttrs and cellAttrs make it live.
 */
export class TableDrawing {
  static widths(p, cols) {
    const fixed = cols.reduce((a, c) => a + (c.w || 0) + 1, 0);
    return cols.map((c) => c.w || Math.max(6, p.cols - 2 - fixed));
  }

  static draw(p, cols, rows, { sort = null, head = null, cursor = null, rowAttrs = null, cell = (r, c) => String(r[c.key]), cls = () => '' } = {}) {
    const ws = TableDrawing.widths(p, cols);
    let x = 1;
    cols.forEach((c, i) => {
      const mark = sort && sort.col === c.key ? lexicon.sort(sort.asc) : '';
      const label = !mark ? c.label : c.align === 'right' ? `${mark} ${c.label}` : `${c.label} ${mark}`;
      const w = ws[i] + (i ? 1 : 0);
      p.cell(x, p.y, w, 1, { cls: head ? 'opt' : '', attrs: head ? head(c) : '', html: esc((i ? ' ' : '') + textGrid.pad(label, ws[i], c.align)) });
      x += w;
    });
    p.y++;
    p.rule();
    for (const r of rows) {
      const text = cols.map((c, i) => textGrid.pad(cell(r, c), ws[i], c.align)).join(' ');
      p.line(esc(text), { cls: `${rowAttrs ? 'opt' : ''} ${r === cursor ? 'inv' : ''} ${cls(r)}`, attrs: rowAttrs ? rowAttrs(r) : '' });
    }
    return ws;
  }
}

const COLS = [{ key: 'name', label: 'Name', w: 0, align: 'left' }, { key: 'size', label: 'Size', w: 6, align: 'right' }, { key: 'date', label: 'Date', w: 10, align: 'right' }];
const sizeText = (r, c) => (c.key === 'size' ? `${r.size}B` : String(r[c.key]));
const sorted = (sort) => [...FILES].sort((a, b) => { const d = a[sort.col] < b[sort.col] ? -1 : a[sort.col] > b[sort.col] ? 1 : 0; return sort.asc ? d : -d; });

const table = {
  id: 'table', title: 'Table', group: 'Showing', aka: ['Table', 'Data table', 'Sortable columns'],
  init: () => ({ sort: { col: 'name', asc: true }, cursor: 'lexicon.txt' }),
  states: [
    ['Sorted up', '\u2191 after the heading it is sorted by; numbers to the right.', (p) => TableDrawing.draw(p, COLS, sorted({ col: 'name', asc: true }).slice(0, 3), { sort: { col: 'name', asc: true }, cell: sizeText })],
    ['Sorted down', '\u2193: press the heading again.', (p) => TableDrawing.draw(p, COLS, sorted({ col: 'size', asc: false }).slice(0, 3), { sort: { col: 'size', asc: false }, cell: sizeText })],
    ['Cursor', 'The row the keys are on is inverse.', (p) => { const rows = sorted({ col: 'name', asc: true }).slice(0, 3); TableDrawing.draw(p, COLS, rows, { sort: { col: 'name', asc: true }, cursor: rows[1], cell: sizeText }); }],
    ['Empty', 'Says there are no rows, under the headings.', (p) => { TableDrawing.draw(p, COLS, [], {}); p.status(tag.info('No files here yet')); }],
  ],
  tryit: 'Press a heading to sort by it; press a row to move the cursor.',
  live(p, k, s) {
    TableDrawing.draw(p, COLS, sorted(s.sort), {
      sort: s.sort, cell: sizeText, cursor: FILES.find((f) => f.name === s.cursor),
      head: (c) => pa('sort', c.key, `role="columnheader" aria-sort="${s.sort.col === c.key ? (s.sort.asc ? 'ascending' : 'descending') : 'none'}"`),
      rowAttrs: (r) => pa('row', r.name, `role="row" aria-selected="${r.name === s.cursor}" ${nav('rows')}`),
    });
  },
  act(s, a, v) {
    if (a === 'sort') s.sort = { col: v, asc: s.sort.col === v ? !s.sort.asc : true };
    if (a === 'row') s.cursor = v;
  },
};

const DIRS = [
  { name: 'Works', kids: [{ name: 'arcs.art', size: 923 }, { name: 'weave.art', size: 610 }] },
  { name: 'Notes', kids: [{ name: 'grid.txt', size: 128 }, { name: 'lexicon.txt', size: 783 }] },
];

const treegrid = {
  id: 'treegrid', title: 'Tree table', group: 'Showing', aka: ['Tree grid', 'Tree table', 'Outline view'],
  init: () => ({ open: new Set(['Works']), cursor: 'weave.art' }),
  rows(open) {
    const out = [];
    for (const d of DIRS) {
      const size = d.kids.reduce((a, f) => a + f.size, 0);
      out.push({ name: `${lexicon.disclosure(open.has(d.name))} ${d.name}`, id: d.name, size: `${size}B`, items: String(d.kids.length), dir: true });
      if (open.has(d.name)) for (const f of d.kids) out.push({ name: `    ${f.name}`, id: f.name, size: `${f.size}B`, items: '' });
    }
    return out;
  },
  COLS: [{ key: 'name', label: 'Name', w: 0, align: 'left' }, { key: 'size', label: 'Size', w: 6, align: 'right' }, { key: 'items', label: 'Items', w: 7, align: 'right' }],
  states: [
    ['Open and closed', 'Rows fold like a tree, \u25be and \u25b8; children are indented; columns stay lined up.', (p) => TableDrawing.draw(p, treegrid.COLS, treegrid.rows(new Set(['Works'])))],
    ['Cursor', 'The row under the keys is inverse; \u2192 opens a row, \u2190 closes it.', (p) => { const rows = treegrid.rows(new Set(['Works'])); TableDrawing.draw(p, treegrid.COLS, rows, { cursor: rows[2] }); }],
  ],
  live(p, k, s) {
    const rows = treegrid.rows(s.open);
    TableDrawing.draw(p, treegrid.COLS, rows, { cursor: rows.find((r) => r.id === s.cursor), rowAttrs: (r) => pa(r.dir ? 'fold' : 'row', r.id, `role="row" ${r.dir ? `aria-expanded="${s.open.has(r.id)}"` : ''} ${nav('tg')}`) });
  },
  act(s, a, v) {
    s.cursor = v;
    if (a === 'fold') { if (s.open.has(v)) s.open.delete(v); else s.open.add(v); }
  },
  key(s, e) {
    const t = e.target.closest?.('[data-pa="fold"]');
    if (!t || (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight')) return false;
    if (e.key === 'ArrowRight') s.open.add(t.dataset.pv); else s.open.delete(t.dataset.pv);
    return { focus: `[data-pa="fold"][data-pv="${t.dataset.pv}"]` };
  },
};

const grid = {
  id: 'grid', title: 'Editable table', group: 'Showing', aka: ['Editable table', 'Data grid', 'Spreadsheet cells'],
  init: () => ({ rows: FILES.slice(0, 3).map((f) => ({ ...f })), edit: null, text: '', err: null }),
  draw(p, rows, { edit = null, text = '', err = null, live = false, focus = null } = {}) {
    const ws = TableDrawing.widths(p, COLS.slice(0, 2));
    TableDrawing.draw(p, COLS.slice(0, 2), []);
    rows.forEach((r, ri) => {
      let x = 1;
      COLS.slice(0, 2).forEach((c, ci) => {
        const w = ws[ci] + (ci ? 1 : 0); const id = `${ri}:${c.key}`;
        const editing = edit === id;
        const v = editing ? text : String(r[c.key]);
        const face = esc((ci ? ' ' : '') + textGrid.pad(v, ws[ci], c.align));
        const input = editing && live ? `<input data-in="cell" value="${esc(text)}" class="${c.align === 'right' ? '' : 'left'}" aria-label="${esc(c.label)}">` : '';
        p.cell(x, p.y, w, 1, { cls: `opt ${editing && err ? 'fail' : ''} ${focus === id || (editing && !live) ? 'inv' : ''} ${editing ? 'fld' : ''}`, attrs: live && !editing ? pa('cell', id, `role="gridcell" ${nav('cells')}`) : '', html: `${face}${input}` });
        x += w;
      });
      p.y++;
    });
    if (err) p.status(tag.error(err));
  },
  states: [
    ['Default', 'Each cell holds one value.', (p) => grid.draw(p, FILES.slice(0, 2))],
    ['Cell focus', 'The cell under the keys is inverse; arrows move between cells.', (p) => grid.draw(p, FILES.slice(0, 2), { focus: '1:size' })],
    ['Editing', 'Enter or a press turns the cell into a field; Enter keeps it, Esc puts it back.', (p) => grid.draw(p, FILES.slice(0, 2), { edit: '0:name', text: 'arcs-01.art' })],
    ['Error', 'A value the column can\u2019t take stays open and says why.', (p) => grid.draw(p, FILES.slice(0, 2), { edit: '1:size', text: 'big', err: 'Size is a whole number' })],
  ],
  tryit: 'Press a cell, type, press Enter.',
  live(p, k, s) {
    grid.draw(p, s.rows, { edit: s.edit, text: s.text, err: s.err, live: true });
    if (!s.err) p.status(tag.info(s.said ?? 'Press a cell to change it'));
  },
  act(s, a, v) {
    if (a !== 'cell') return;
    const [ri, key] = v.split(':');
    s.edit = v; s.text = String(s.rows[ri][key]); s.err = null;
    return { focus: '[data-in="cell"]' };
  },
  input(s, name, v) { s.text = v; s.err = null; },
  key(s, e) {
    if (!e.target.matches?.('[data-in="cell"]')) return false;
    if (e.key === 'Escape') { const id = s.edit; s.edit = null; s.err = null; return { focus: `[data-pa="cell"][data-pv="${id}"]` }; }
    if (e.key !== 'Enter') return false;
    const [ri, key] = s.edit.split(':');
    if (key === 'size' && !/^\d+$/.test(s.text)) { s.err = 'Size is a whole number'; return { focus: '[data-in="cell"]' }; }
    if (key === 'name' && !s.text.trim()) { s.err = 'A name can\u2019t be empty'; return { focus: '[data-in="cell"]' }; }
    s.rows[ri][key] = key === 'size' ? Number(s.text) : s.text;
    const id = s.edit; s.edit = null; s.said = `Changed ${key} in row ${Number(ri) + 1}`;
    return { focus: `[data-pa="cell"][data-pv="${id}"]` };
  },
};

const list = {
  id: 'list', title: 'List', group: 'Showing', aka: ['List', 'Ordered list', 'Bulleted list'],
  states: [
    ['Plain', 'One item a line, no marks: the rows are the list.', (p) => { for (const t of ['Arcs', 'Weave', 'Flow']) p.text(t); }],
    ['Numbered', 'When order matters, numbers padded so they line up.', (p) => { ['Open the tool', 'Choose a drawing', 'Save it'].forEach((t, i) => p.text(`${String(i + 1).padStart(2, ' ')} ${t}`)); }],
    ['Points', 'A point is a hyphen and a space; wrapped lines hang under the words.', (p) => { for (const t of ['Every size is whole cells.', 'Every line sits on a cut, drawn once.']) { const [a, ...b] = textGrid.wrap(t, p.cols - 4); p.text(`- ${a}`); for (const ln of b) p.text(`  ${ln}`); } }],
    ['Longer than its room', 'Says how many are left out.', (p, k) => k.list(['Arcs', 'Weave', 'Flow'].map((t) => ({ text: t })), { more: 8 })],
  ],
};

const props = {
  id: 'props', title: 'Property sheet', group: 'Showing', aka: ['Property sheet', 'Inspector', 'Key and value list'],
  init: () => ({ v: { Name: 'arcs.art', Size: '923B', Seed: '7', Kind: 'Arcs' }, edit: {}, said: null }),
  KEYS: ['Name', 'Size', 'Seed', 'Kind'],
  draw(p, k, v, { focus = null, changed = {}, live = false } = {}) {
    for (const key of props.KEYS) {
      const fixed = key === 'Size' || key === 'Kind';
      if (fixed) { const lw = k.labelWidth('Seed'); p.cell(0, p.y, lw, 1, { text: key }); p.cell(lw, p.y++, p.cols - lw, 1, { text: v[key] }); continue; }
      k.field(key, changed[key] ?? v[key], { focus: focus === key }, { input: live ? key : null });
    }
  },
  states: [
    ['Read', 'Names on the left, values lined up on the right. A value you can change is a field; one you can\u2019t is plain.', (p, k) => props.draw(p, k, props.init().v)],
    ['Focus', 'The value under the keys is inverse.', (p, k) => props.draw(p, k, props.init().v, { focus: 'Seed' })],
    ['Changed', 'A change waits for Apply, and says so.', (p, k) => { props.draw(p, k, props.init().v, { changed: { Seed: '12' } }); p.status(tag.warn('1 change not applied')); k.buttons([['Apply'], ['Undo changes']]); }],
  ],
  live(p, k, s) {
    props.draw(p, k, s.v, { changed: s.edit, live: true });
    const n = Object.keys(s.edit).filter((key) => s.edit[key] !== s.v[key]).length;
    if (n) { p.status(tag.warn(`${n} ${n === 1 ? 'change' : 'changes'} not applied`)); k.buttons([['Apply', {}, pa('apply')], ['Undo changes', {}, pa('undo')]]); } else p.status(s.said ?? tag.info('Up to date'));
  },
  input(s, name, v) { s.edit[name] = v; },
  act(s, a) {
    if (a === 'apply') { Object.assign(s.v, s.edit); s.edit = {}; s.said = tag.ok('Applied'); }
    if (a === 'undo') { s.edit = {}; s.said = tag.info('Changes undone'); }
  },
};

/** Bars of whole inverse cells with the value at the end, a tag beside any out of range. */
class BarsDrawing {
  static draw(p, rows, { max, limit = Infinity, lw = 10 } = {}) {
    const vw = 12; const tw = p.cols - lw - vw - 1;
    for (const [label, v] of rows) {
      const n = Math.round((v / max) * (tw - 1));
      p.cell(0, p.y, lw, 1, { text: label });
      const over = v > limit;
      const bar = `<span class="inv" style="display:inline-block;height:calc(var(--l) / 2);margin-top:calc(var(--l) / 4);vertical-align:top">${' '.repeat(n)}</span>`;
      p.cell(lw, p.y, p.cols - lw, 1, { html: `${bar} ${esc(String(v))}${over ? ' <span class="warn">[WARN]</span>' : ''}` });
      p.y++;
    }
  }
}

const SALES = [['Arcs', 12], ['Weave', 30], ['Moire', 18], ['Flow', 41]];

const chart = {
  id: 'chart', title: 'Chart', group: 'Showing', aka: ['Chart', 'Bar chart', 'Graph'],
  init: () => ({ table: false }),
  states: [
    ['Bars', 'Whole inverse cells for each value, half a line high so rows stay apart, the number at the end.', (p) => BarsDrawing.draw(p, SALES, { max: 45 })],
    ['Over a limit', 'Out of range is tagged in words beside the bar, not by colour alone.', (p) => BarsDrawing.draw(p, SALES, { max: 45, limit: 35 })],
    ['As a table', 'The same numbers one press away.', (p) => TableDrawing.draw(p, [{ key: 0, label: 'Drawing', w: 0, align: 'left' }, { key: 1, label: 'Views', w: 5, align: 'right' }], SALES)],
  ],
  live(p, k, s) {
    k.buttons([[s.table ? 'Show as bars' : 'Show as table', {}, pa('flip')]]);
    p.rule();
    if (s.table) TableDrawing.draw(p, [{ key: 0, label: 'Drawing', w: 0, align: 'left' }, { key: 1, label: 'Views', w: 5, align: 'right' }], SALES);
    else BarsDrawing.draw(p, SALES, { max: 45, limit: 35 });
    p.status(tag.info('Views this week; over 35 is tagged'));
  },
  act(s, a) { if (a === 'flip') s.table = !s.table; },
};

/** A meter: a quantity with a maximum, inverse cells up to it, a hairline after; no [BUSY]. */
class MeterDrawing {
  static draw(p, label, v, max) {
    const k = new Kit(p); const lw = k.labelWidth(label); const rw = 7; const tw = p.cols - lw - rw; const n = tw - 2;
    const fill = Math.round((v / max) * n); const pct = Math.round((v / max) * 100);
    p.cell(0, p.y, lw, 1, { text: label });
    p.cell(lw, p.y, tw, 1, { html: ` <span class="inv" style="display:inline-block;height:var(--l);vertical-align:top">${' '.repeat(fill)}</span>` });
    if (fill < n) p.s.hline(p.y + 0.5, p.x + lw + 1 + fill, p.x + lw + 1 + n);
    p.cell(p.cols - rw, p.y, rw, 1, { text: `${pct}%`, align: 'right' });
    p.y++;
    if (pct >= 100) p.status(tag.fail('Full: nothing more can be saved'));
    else if (pct >= 85) p.status(tag.warn(`${max - v} MB left`));
  }
}

const meter = {
  id: 'meter', title: 'Meter', group: 'Showing', aka: ['Meter', 'Gauge', 'Level indicator'],
  init: () => ({ v: 52 }),
  states: [
    ['Normal', 'How full something is: inverse cells, then a hairline, then the number.', (p) => MeterDrawing.draw(p, 'Space', 52, 100)],
    ['High', 'A caution under it when it nears the top.', (p) => MeterDrawing.draw(p, 'Space', 90, 100)],
    ['Full', 'An error when nothing more fits.', (p) => MeterDrawing.draw(p, 'Space', 100, 100)],
  ],
  live(p, k, s) {
    MeterDrawing.draw(p, 'Space', s.v, 100);
    k.buttons([['Save a work', { disabled: s.v >= 100 }, pa('add')], ['Delete a work', { disabled: s.v <= 0 }, pa('del')]]);
  },
  act(s, a) { s.v = Math.max(0, Math.min(100, s.v + (a === 'add' ? 8 : -8))); },
};

/** Task progress: [BUSY] and a count, a bar of whole cells, and a way to stop. */
class ProgressDrawing {
  static draw(p, k, st, { live = false } = {}) {
    const { kind, at, of } = st;
    if (kind === 'busy' || kind === 'unknown') {
      p.status(kind === 'busy' ? tag.busy(`Exporting ${at} of ${of}`) : tag.busy(`Looking, ${at} s`));
      if (kind === 'busy') {
        const n = p.cols - 2; const fill = Math.round((at / of) * n);
        p.cell(0, p.y, p.cols, 1, { html: ` <span class="inv" style="display:inline-block;height:var(--l);vertical-align:top">${' '.repeat(fill)}</span>` });
        if (fill < n) p.s.hline(p.y + 0.5, p.x + 1 + fill, p.x + 1 + n);
        p.y++;
      }
      k.buttons([['Cancel', {}, live ? pa('cancel') : '']]);
    }
    if (kind === 'done') p.status(tag.ok(`Exported ${of} works`));
    if (kind === 'failed') { p.status(tag.fail(`Stopped at ${at} of ${of}: the disk is full`)); k.buttons([['Try again', {}, live ? pa('start') : '']]); }
    if (kind === 'cancelled') p.status(tag.info(`Cancelled at ${at} of ${of}; ${at} were kept`));
  }
}

const progress = {
  id: 'progress', title: 'Progress', group: 'Showing', aka: ['Progress bar', 'Busy indicator', 'Activity indicator', 'Loading'],
  init: () => ({ kind: 'idle', at: 0, of: 8 }),
  states: [
    ['Known length', '[BUSY], how far in words, and a bar in whole cells on a hairline track, like the meter. Cancel keeps what is done.', (p, k) => ProgressDrawing.draw(p, k, { kind: 'busy', at: 3, of: 8 })],
    ['Unknown length', 'No bar to guess with: [BUSY] and the time so far.', (p, k) => ProgressDrawing.draw(p, k, { kind: 'unknown', at: 4 })],
    ['Done', 'Says what was done.', (p, k) => ProgressDrawing.draw(p, k, { kind: 'done', of: 8 })],
    ['Failed', 'Says where and why it stopped, and how to try again.', (p, k) => ProgressDrawing.draw(p, k, { kind: 'failed', at: 5, of: 8 })],
    ['Cancelled', 'Says what was kept.', (p, k) => ProgressDrawing.draw(p, k, { kind: 'cancelled', at: 3, of: 8 })],
  ],
  live(p, k, s) {
    if (s.kind === 'idle') k.buttons([['Export 8 works', {}, pa('start')]]);
    else ProgressDrawing.draw(p, k, s, { live: true });
    if (s.kind === 'done' || s.kind === 'cancelled') k.buttons([['Export again', {}, pa('start')]]);
  },
  act(s, a, v, view) {
    if (a === 'cancel') { s.kind = 'cancelled'; return; }
    if (a !== 'start') return;
    Object.assign(s, { kind: 'busy', at: 0, of: 8, run: (s.run ?? 0) + 1 });
    const run = s.run;
    const tick = () => {
      if (s.kind !== 'busy' || s.run !== run) return;
      s.at += 1;
      if (s.at >= s.of) s.kind = 'done'; else view.later(tick, 350);
    };
    view.later(tick, 350);
  },
};

const statusbar = {
  id: 'statusbar', title: 'Status line', group: 'Showing', aka: ['Status bar', 'Status line', 'Tooltip line'],
  init: () => ({ said: null }),
  // Where the words and the place don't fit one line, the place drops; words longer than the line
  // take a second line (LA049 allows two), never a cut (LA027).
  line(p, left, right = 'Line 3, col 12') {
    p.rule();
    const words = left.includes('<') ? null : left.trim();
    const need = words == null ? textGrid.cells(left.replace(/<[^>]*>/g, '').trim()) : textGrid.cells(words);
    const rw = right && need + 2 + textGrid.cells(right) + 2 <= p.cols ? textGrid.cells(right) + 2 : 0;
    if (words == null) p.cell(0, p.y, p.cols - rw, 1, { html: left });
    else {
      const lines = textGrid.wrap(words, p.cols - rw - 2).slice(0, 2);
      lines.forEach((ln, i) => p.cell(0, p.y + i, p.cols - (i ? 0 : rw), 1, { text: ln }));
      if (lines.length > 1) p.y += lines.length - 1;
    }
    if (rw) p.cell(p.cols - rw, p.y, rw, 1, { text: right });
    p.y++;
  },
  states: [
    ['Idle', 'The bottom line, a cut above it. Where you are sits at the right.', (p) => statusbar.line(p, ' Ready')],
    ['A message', 'What just happened, until the next thing does.', (p) => statusbar.line(p, ` <span class="ok">[ OK ]</span> Saved`)],
    ['A tip', 'Help for what has focus shows here, never over it.', (p) => statusbar.line(p, ' Seed: same seed, same drawing')],
    ['Error', 'An error stays until it is fixed or read.', (p) => statusbar.line(p, ` <span class="fail">[FAIL]</span> Not saved`)],
  ],
  live(p, k, s) {
    k.buttons([['Save', {}, pa('save')], ['Break it', {}, pa('fail')], ['Seed', {}, pa('tip')]]);
    p.y++;
    statusbar.line(p, s.said ?? ' Ready');
  },
  act(s, a) {
    s.said = { save: ' <span class="ok">[ OK ]</span> Saved', fail: ' <span class="fail">[FAIL]</span> Not saved', tip: ' Seed: same seed, same drawing' }[a];
  },
};

const marks = {
  id: 'marks', title: 'Status and marks', group: 'Showing', aka: ['Status tag', 'Badge', 'Truncation'],
  states: [
    ['Status tags', 'Six cells wide, so a column of them lines up. Colour is kept for status and links.', (p) => {
      p.status(tag.ok('Saved')); p.status(tag.info('11 works')); p.status(tag.warn('Space is low')); p.status(tag.fail('Not saved')); p.status(tag.busy('2 of 5'));
    }],
    ['A count', 'A count is a number in words, not a coloured dot.', (p) => p.line('Inbox 3')],
    ['Cut to fit', 'Text cut to fit ends in ~, so it is never taken for the whole.', (p) => { p.cell(1, p.y, Math.min(p.cols - 2, 20), 1, { edges: true, text: 'A drawing with a very long name' }); p.y++; }],
    ['Look here', 'Bold marks the one thing on a page you must not miss.', (p) => p.line('<b>New:</b> two works added on 18 Dec.')],
  ],
};

const empty = {
  id: 'empty', title: 'Empty state', group: 'Showing', aka: ['Empty state', 'No results', 'Placeholder'],
  init: () => ({ works: 0, filter: 'zz', kind: 'none' }),
  states: [
    ['Nothing yet', 'Says there is nothing and offers the first step.', (p, k) => { p.status(tag.info('No works yet')); k.buttons([['Add a work…']]); }],
    ['Filtered to nothing', 'Names the filter and offers to clear it.', (p, k) => { p.status(tag.info('No works match "zz"')); k.buttons([['Clear the filter']]); }],
    ['Could not load', 'Says why, and how to try again.', (p, k) => { p.status(tag.fail('Works did not load: no connection')); k.buttons([['Try again']]); }],
  ],
  live(p, k, s) {
    if (s.works) { for (let i = 0; i < s.works; i++) p.text(`Work ${i + 1}`); k.buttons([['Add a work…', {}, pa('add')], ['Remove all', {}, pa('clear')]]); return; }
    p.status(tag.info('No works yet'));
    k.buttons([['Add a work…', {}, pa('add')]]);
  },
  act(s, a) { if (a === 'add') s.works += 1; if (a === 'clear') s.works = 0; },
};

const figure = {
  id: 'figure', title: 'Picture and caption', group: 'Showing', aka: ['Image', 'Figure', 'Thumbnail', 'Caption'],
  draw(p, view, { cap = 'Arcs 01, 2019', broken = false, focus = false } = {}) {
    const { c, l } = view.ctx.g; const w = Math.min(p.cols - 2, 24); const h = 6;
    const svg = broken ? '' : Art.svg({ kind: 'arcs', seed: 7, w: w * c, h: h * l, cell: 2 * l, weight: Math.max(1, Math.round(c / 6)) });
    p.cell(1, p.y, w, h, { cls: `art ${focus ? 'inv' : ''}`, html: broken ? esc(` ${textGrid.pad('[FAIL] Did not load', w - 2)}`) : svg, edges: true });
    p.y += h;
    p.text(cap);
  },
  states: [
    ['Default', 'The picture fills whole cells, a cut round it, the caption under it.', (p, k, view) => figure.draw(p, view)],
    ['Focus', 'Inverse while the keys would open it.', (p, k, view) => figure.draw(p, view, { focus: true })],
    ['Did not load', 'Says so in its place; the caption still names it.', (p, k, view) => figure.draw(p, view, { broken: true })],
  ],
};

const help = {
  id: 'help', title: 'Help on a part', group: 'Showing', aka: ['Tooltip', 'Help button', 'Info pop-up', 'Contextual help'],
  init: () => ({ open: false }),
  TIP: 'Seed: the same seed draws the same picture. 1 to 999.',
  face(p, k, open, live = false) {
    const lw = k.labelWidth('Seed');
    k.field('Seed', '7', {}, { w: p.cols - 6 });
    p.y--;
    p.cell(p.cols - 6, p.y, 6, 1, { cls: 'btn', attrs: live ? pa('help', '', `aria-expanded="${open}" aria-label="Help on Seed"`) : '', html: esc(` ${lexicon.button('?')}`) });
    p.y++;
    if (open) p.text(help.TIP, { indent: lw });
  },
  states: [
    ['Closed', 'No hover tips: [ ? ] beside the part asks for help.', (p, k) => help.face(p, k, false)],
    ['Open', 'The help shows at once under it, in plain text, and never covers anything.', (p, k) => help.face(p, k, true)],
    ['In the status line', 'Or the status line says it while the part has focus.', (p) => statusbar.line(p, ` ${esc(help.TIP)}`, '')],
  ],
  live(p, k, s) { help.face(p, k, s.open, true); },
  act(s, a) { if (a === 'help') s.open = !s.open; },
};

/** A group: a plain title, its parts under it indented, a cut above to set it apart. */
const group = {
  id: 'group', title: 'Group', group: 'Showing', aka: ['Group', 'Group box', 'Fieldset', 'Section'],
  init: () => ({ on: true, ground: 'black' }),
  draw(p, k, { on = true, ground = 'black', live = false, off = false } = {}) {
    p.rule();
    p.cell(0, p.y++, p.cols, 1, { cls: off ? 'dim' : '', text: 'Paper' });
    k.mark('Show the grid', { chosen: on, disabled: off }, live ? pa('on') : '', { indent: 2 });
    for (const g of ['black', 'white']) k.mark(`${g[0].toUpperCase()}${g.slice(1)} ground`, { chosen: ground === g, disabled: off }, live ? pa('ground', g) : '', { one: true, indent: 2 });
  },
  states: [
    ['Default', 'Parts that belong together sit under one title, indented, a cut above. No box round them.', (p, k) => group.draw(p, k)],
    ['Unavailable', 'A whole group off at once is dim, title and all.', (p, k) => group.draw(p, k, { off: true })],
  ],
  live(p, k, s) { group.draw(p, k, { ...s, live: true }); },
  act(s, a, v) { if (a === 'on') s.on = !s.on; if (a === 'ground') s.ground = v; },
};

export const SHOWING = [group, table, treegrid, grid, list, props, chart, meter, progress, statusbar, marks, empty, figure, help];
