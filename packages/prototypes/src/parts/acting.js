/**
 * Acting — parts that do something here: buttons, the toolbar, copy and paste, undo, reordering,
 * shortcut keys and the command palette.
 */
import { textGrid } from '@einoder/system/textgrid.js';
import { esc } from '../sheet.js';
import { Kit, pa, tag } from './kit.js';

const LINES = ['Arcs, 2019', 'Weave, 2021', 'Moire, 2023', 'Flow, 2026'];

const button = {
  id: 'button', title: 'Button', group: 'Acting', aka: ['Button', 'Command button', 'Push button'],
  init: () => ({ said: tag.info('Nothing pressed yet'), busy: 0, confirm: false }),
  states: [
    ['Default', 'Brackets and a verb: it acts here.', (p, k) => k.buttons([['Save']])],
    ['Focus', 'Inverse: the keys act on it now. Held down looks the same.', (p, k) => k.buttons([['Save', { focus: true }]])],
    ['Asks more', '\u2026 means it asks before it acts.', (p, k) => k.buttons([['Save as…']])],
    ['Danger', 'The error colour marks an act that can\u2019t be undone.', (p, k) => k.buttons([['Delete', { danger: true }]])],
    ['Unavailable', 'Dim, kept in place, does nothing.', (p, k) => k.buttons([['Print', { disabled: true }]])],
    ['Busy', 'Unavailable while it works; the status says how far.', (p, k) => { k.buttons([['Export', { disabled: true }]]); p.status(tag.busy('2 of 5')); }],
  ],
  tryit: 'Every kind at once.',
  live(p, k, s) {
    k.buttons([
      ['Save', {}, pa('save')], ['Save as…', {}, pa('saveas')], ['Export', { disabled: s.busy > 0 }, pa('export')],
      ['Delete', { danger: true }, pa('delete')], ['Print', { disabled: true }],
    ]);
    if (s.confirm) { p.status(tag.warn('Delete arcs.art?')); k.buttons([['Delete', { danger: true }, pa('really')], ['Keep', {}, pa('keep')]]); }
    p.status(s.busy ? tag.busy(`${s.busy} of 5`) : s.said);
  },
  act(s, a, v, view) {
    if (a === 'save') s.said = tag.ok('Saved');
    if (a === 'saveas') s.said = tag.info('Save as\u2026 would ask for a name first');
    if (a === 'delete') s.confirm = true;
    if (a === 'keep') { s.confirm = false; s.said = tag.info('Kept arcs.art'); }
    if (a === 'really') { s.confirm = false; s.said = tag.ok('Deleted arcs.art (not really)'); }
    if (a === 'export' && !s.busy) {
      s.busy = 1;
      const step = () => { s.busy += 1; if (s.busy > 5) { s.busy = 0; s.said = tag.ok('Exported 5 works'); } else view.later(step, 400); };
      view.later(step, 400);
    }
  },
};

/** A toolbar: groups of buttons and latched [x] items, split by a cut; what doesn't fit goes in More. */
class ToolbarDrawing {
  static ITEMS = [
    [{ id: 'new', label: 'New' }, { id: 'open', label: 'Open…' }],
    [{ id: 'grid', label: 'Grid', latch: true }, { id: 'snap', label: 'Snap', latch: true }],
    [{ id: 'undo', label: 'Undo' }, { id: 'print', label: 'Print', off: true }],
  ];

  static face(it, s) { return it.latch ? ` ${s.on.has(it.id) ? '[x]' : '[ ]'} ${it.label}` : ` [ ${it.label} ]`; }

  /** Draw the bar; st: { focus: id, more: open }. live: attrs maker or null. */
  static draw(p, s, { focus = null, live = null } = {}) {
    const more = ' [ More \u25b8 ]'; const moreOpen = ' [ More \u25be ]';
    const room = p.cols - textGrid.cells(more) - 1;
    let x = 0; const hidden = [];
    ToolbarDrawing.ITEMS.forEach((group, gi) => {
      for (const it of group) {
        const face = ToolbarDrawing.face(it, s); const w = textGrid.cells(face);
        if (x + w > room || hidden.length) { hidden.push(it); continue; }
        const st = { focus: focus === it.id, disabled: it.off };
        p.cell(x, p.y, w, 1, { cls: `${it.latch ? 'opt' : 'btn'} ${Kit.cls(st)}`, attrs: live ? Kit.attrs(st, live(it)) : '', html: esc(face) });
        x += w;
      }
      if (gi < ToolbarDrawing.ITEMS.length - 1 && !hidden.length) { p.s.vline(p.x + x + 1, p.y, p.y + 1); x += 1; }
    });
    if (hidden.length) {
      const f = s.more ? moreOpen : more;
      p.cell(p.cols - textGrid.cells(f) - 1, p.y, textGrid.cells(f) + 1, 1, { cls: `btn${focus === 'more' ? ' inv' : ''}`, attrs: live ? pa('more', '', `aria-expanded="${s.more}"`) : '', html: esc(f) });
    }
    p.y++;
    p.rule();
    if (hidden.length && s.more) {
      const w = Math.max(...hidden.map((it) => textGrid.cells(ToolbarDrawing.face(it, s)))) + 2;
      new Kit(p).list(hidden.map((it) => Kit.row(ToolbarDrawing.face(it, s).trim(), { disabled: it.off }, live ? live(it) : '', 'menuitem')), { x: p.cols - w - 1, w });
    }
  }
}

const toolbar = {
  id: 'toolbar', title: 'Toolbar', group: 'Acting', aka: ['Toolbar', 'Toggle button', 'Latched button', 'Overflow menu'],
  init: () => ({ on: new Set(['grid']), more: false, said: tag.info('Nothing pressed yet') }),
  states: [
    ['Default', 'Buttons in groups, a cut between groups. What doesn\u2019t fit goes under More.', (p) => ToolbarDrawing.draw(p, { on: new Set(), more: false })],
    ['Focus', 'The item the keys act on is inverse.', (p) => ToolbarDrawing.draw(p, { on: new Set(), more: false }, { focus: 'open' })],
    ['Latched', 'A button that stays set shows [x]; its label never changes.', (p) => ToolbarDrawing.draw(p, { on: new Set(['grid']), more: false })],
    ['Open', 'More \u25be lists the rest. Dim items are unavailable.', (p) => ToolbarDrawing.draw(p, { on: new Set(['grid']), more: true })],
  ],
  live(p, k, s) {
    ToolbarDrawing.draw(p, s, { live: (it) => pa(it.latch ? 'latch' : 'tool', it.id, it.latch ? `role="checkbox" aria-checked="${s.on.has(it.id)}"` : '') });
    p.status(s.said);
  },
  act(s, a, v) {
    if (a === 'more') s.more = !s.more;
    if (a === 'latch') { if (s.on.has(v)) s.on.delete(v); else s.on.add(v); s.said = tag.ok(`${v[0].toUpperCase()}${v.slice(1)} ${s.on.has(v) ? 'on' : 'off'}`); s.more = false; }
    if (a === 'tool') { s.said = tag.ok(`Pressed ${v}`); s.more = false; }
  },
};

const clipboard = {
  id: 'clipboard', title: 'Copy and paste', group: 'Acting', aka: ['Clipboard', 'Copy and paste', 'Cut'],
  init: () => ({ lines: [...LINES], at: null, clip: null, said: tag.info('Choose a line, then copy it') }),
  states: [
    ['Nothing chosen', 'Cut and Copy are unavailable until a line is chosen.', (p, k) => {
      k.list(LINES.slice(0, 2).map((t) => Kit.row(t)));
      k.buttons([['Cut', { disabled: true }], ['Copy', { disabled: true }], ['Paste', { disabled: true }]]);
    }],
    ['Chosen', 'The chosen line is inverse; the act names what it acts on.', (p, k) => {
      k.list(LINES.slice(0, 2).map((t, i) => Kit.row(t, { current: i === 0 })));
      k.buttons([['Cut'], ['Copy'], ['Paste', { disabled: true }]]);
    }],
    ['Copied', 'The status says what was copied and shows it.', (p) => { p.status(tag.ok('Copied 1 line: Arcs, 2019')); }],
    ['Error', 'A copy that fails says so.', (p) => { p.status(tag.fail('Copy was blocked by the browser')); }],
  ],
  live(p, k, s) {
    k.list(s.lines.map((t, i) => Kit.row(t, { current: i === s.at }, pa('line', i), 'option')));
    k.buttons([['Cut', { disabled: s.at == null }, pa('cut')], ['Copy', { disabled: s.at == null }, pa('copy')], ['Paste', { disabled: s.clip == null }, pa('paste')]]);
    p.status(s.said);
  },
  act(s, a, v) {
    if (a === 'line') s.at = s.at === Number(v) ? null : Number(v);
    if (a === 'copy' || a === 'cut') {
      s.clip = s.lines[s.at];
      try { navigator.clipboard?.writeText(s.clip).catch(() => {}); } catch { /* not allowed here */ }
      if (a === 'cut') { s.lines.splice(s.at, 1); s.at = null; }
      s.said = tag.ok(`${a === 'cut' ? 'Cut' : 'Copied'} 1 line: ${s.clip}`);
    }
    if (a === 'paste') {
      const at = s.at == null ? s.lines.length : s.at + 1;
      s.lines.splice(at, 0, s.clip); s.at = at;
      s.said = tag.ok(`Pasted under line ${at}`);
    }
  },
};

const undo = {
  id: 'undo', title: 'Undo and redo', group: 'Acting', aka: ['Undo', 'Redo', 'History'],
  init: () => ({ lines: ['Arcs, 2019'], done: [], undone: [] }),
  states: [
    ['Nothing to undo', 'Both unavailable.', (p, k) => k.buttons([['Undo', { disabled: true }], ['Redo', { disabled: true }]])],
    ['Can undo', 'Undo names how many steps it holds.', (p, k) => { k.buttons([['Undo'], ['Redo', { disabled: true }]]); p.status(tag.info('2 steps to undo')); }],
    ['Can redo', 'After an undo, Redo is available until you change something new.', (p, k) => { k.buttons([['Undo'], ['Redo']]); p.status(tag.info('1 step to undo, 1 to redo')); }],
  ],
  tryit: 'Add and delete lines, then undo. Ctrl+Z and Ctrl+Shift+Z work too.',
  live(p, k, s) {
    k.list(s.lines.map((t) => Kit.row(t)));
    k.buttons([['Add line', {}, pa('add')], ['Delete last', { disabled: !s.lines.length }, pa('del')]]);
    k.buttons([['Undo', { disabled: !s.done.length }, pa('undo')], ['Redo', { disabled: !s.undone.length }, pa('redo')]]);
    p.status(tag.info(`${s.done.length} to undo, ${s.undone.length} to redo`));
  },
  act(s, a) {
    const names = ['Weave, 2021', 'Moire, 2023', 'Flow, 2026', 'Halftone, 2024', 'Diagonals, 2020'];
    if (a === 'add') { s.done.push([...s.lines]); s.undone = []; s.lines.push(names[s.lines.length % names.length]); }
    if (a === 'del' && s.lines.length) { s.done.push([...s.lines]); s.undone = []; s.lines.pop(); }
    if (a === 'undo' && s.done.length) { s.undone.push([...s.lines]); s.lines = s.done.pop(); }
    if (a === 'redo' && s.undone.length) { s.done.push([...s.lines]); s.lines = s.undone.pop(); }
  },
  key(s, e) {
    if (!(e.ctrlKey || e.metaKey) || e.key.toLowerCase() !== 'z') return false;
    this.act(s, e.shiftKey ? 'redo' : 'undo');
    return true;
  },
};

const reorder = {
  id: 'reorder', title: 'Drag to reorder', group: 'Acting', aka: ['Drag and drop', 'Reorder', 'Drag handle'],
  init: () => ({ rows: [...LINES], held: null, to: null, said: tag.info('Press \u283f to lift a row') }),
  states: [
    ['Resting', '\u283f is the handle.', (p, k) => k.list(LINES.slice(0, 3).map((t) => Kit.row(`\u283f ${t}`)))],
    ['Held', 'The held row is inverse; a cut shows where it lands. Esc puts it back.', (p, k) => {
      k.list(LINES.slice(0, 3).map((t, i) => Kit.row(`\u283f ${t}`, { held: i === 0 })));
      p.s.hline(p.y - 1, p.x + 3, p.x + p.cols - 3);
    }],
    ['Locked', 'A row that can\u2019t move has no handle.', (p, k) => k.list([Kit.row('  Pinned: Arcs, 2019'), Kit.row(`\u283f ${LINES[1]}`)])],
  ],
  tryit: 'Drag a \u283f handle, or press it and then press where it goes. Up and Down move a held row.',
  live(p, k, s) {
    const y0 = p.y;
    k.list(s.rows.map((t, i) => ({ ...Kit.row(`\u283f ${t}`, { held: i === s.held }, pa('lift', i, `data-row="${i}" aria-grabbed="${i === s.held}"`)) })));
    if (s.held != null && s.to != null && s.to !== s.held) {
      const y = y0 + (s.to > s.held ? s.to + 1 : s.to);
      p.s.hline(y, p.x + 3, p.x + p.cols - 3);
    }
    p.status(s.said);
  },
  drop(s) {
    if (s.held == null) return;
    const to = s.to ?? s.held;
    const [r] = s.rows.splice(s.held, 1); s.rows.splice(to, 0, r);
    s.said = to === s.held ? tag.info('Put back') : tag.ok(`Moved ${r} to place ${to + 1}`);
    s.held = null; s.to = null;
  },
  act(s, a, v) {
    if (a !== 'lift') return;
    const i = Number(v);
    if (s.held == null) { s.held = i; s.to = i; s.said = tag.info('Press where it goes, or Esc'); } else { s.to = i; this.drop(s); }
  },
  key(s, e) {
    if (s.held == null) return false;
    if (e.key === 'Escape') { s.to = s.held; this.drop(s); return true; }
    if (e.key === 'ArrowUp' || e.key === 'ArrowDown') { s.to = Math.max(0, Math.min(s.rows.length - 1, (s.to ?? s.held) + (e.key === 'ArrowUp' ? -1 : 1))); return true; }
    if (e.key === 'Enter' || e.key === ' ') { this.drop(s); return true; }
    return false;
  },
  down(s, e, view) {
    const row = e.target.closest('[data-row]');
    if (!row) return false;
    s.held = Number(row.dataset.row); s.to = s.held;
    const move = (ev) => {
      const under = document.elementFromPoint(ev.clientX, ev.clientY)?.closest('[data-row]');
      if (under && Number(under.dataset.row) !== s.to) { s.to = Number(under.dataset.row); view.draw(); }
    };
    const up = () => { removeEventListener('pointermove', move); removeEventListener('pointerup', up); this.drop(s); view.draw(); };
    addEventListener('pointermove', move); addEventListener('pointerup', up);
    e.preventDefault();
    view.draw();
    return true;
  },
};

const keys = {
  id: 'keys', title: 'Shortcut keys', group: 'Acting', aka: ['Keyboard shortcut hints', 'Key strip', 'Access keys'],
  init: () => ({ ctx: 'list', said: tag.info('Press a key shown on the strip') }),
  states: [
    ['Key strip', 'The bottom line pairs each key with what it does here and now.', (p) => { p.rule(); p.line(esc('Enter Open  d Delete  ? Help')); }],
    ['In a menu', 'A command\u2019s key sits at the right of its row.', (p, k) => k.list([{ html: esc(Kit.split('Save', 'Ctrl+S', 24)) }, { html: esc(Kit.split('Print', 'Ctrl+P', 24)), cls: 'dim' }], { w: Math.min(24, p.cols - 2) })],
    ['Unavailable', 'A key that does nothing right now is dim.', (p) => p.line('Enter Open  <span class="dim">d Delete</span>')],
  ],
  tryit: 'The strip follows what has focus. Choose a place, then press its keys.',
  CTX: { list: [['Enter', 'Open'], ['d', 'Delete'], ['?', 'Help']], field: [['Enter', 'Done'], ['Esc', 'Undo typing']], dialog: [['Enter', 'Delete'], ['Esc', 'Cancel']] },
  live(p, k, s) {
    k.buttons(Object.keys(keys.CTX).map((c) => [c[0].toUpperCase() + c.slice(1), { current: s.ctx === c }, pa('ctx', c, `aria-pressed="${s.ctx === c}"`)]));
    p.status(s.said);
    p.rule();
    p.line(esc(keys.CTX[s.ctx].map(([key, what]) => `${key} ${what}`).join('  ')));
  },
  act(s, a, v) { if (a === 'ctx') { s.ctx = v; s.said = tag.info(`Focus is on the ${v}`); } },
  key(s, e) {
    const hit = keys.CTX[s.ctx].find(([key]) => key === e.key || (key === 'Esc' && e.key === 'Escape'));
    if (!hit) return false;
    s.said = tag.ok(`${hit[0]}: ${hit[1]}`);
    return true;
  },
};

const COMMANDS = [['Open file', 'Ctrl+O'], ['Save', 'Ctrl+S'], ['Save as\u2026', 'Ctrl+Shift+S'], ['Print', 'Ctrl+P', true], ['Find', 'Ctrl+F'], ['Switch ground', 'Ctrl+I'], ['Show help', '?']];

const palette = {
  id: 'palette', title: 'Command palette', group: 'Acting', aka: ['Command palette', 'Quick open'],
  init: () => ({ q: '', at: 0, said: tag.info('Type to find a command') }),
  /** Rows for a query: matched letters bold, the key at the right. */
  rows(q, w, cursor, live) {
    const hits = COMMANDS.filter(([name]) => name.toLowerCase().includes(q.toLowerCase()));
    return hits.map(([name, key, off], i) => {
      const line = Kit.split(name, key, w);
      const at = q ? line.toLowerCase().indexOf(q.toLowerCase()) : -1;
      const html = at < 0 ? esc(line) : `${esc(line.slice(0, at))}<b>${esc(line.slice(at, at + q.length))}</b>${esc(line.slice(at + q.length))}`;
      const st = { current: i === cursor, disabled: off };
      return { html, cls: `opt ${Kit.cls(st)}`, attrs: live ? Kit.attrs(st, pa('run', name, 'role="option"')) : '' };
    });
  },
  states: [
    ['Empty', 'Every command, the first under the cursor.', (p, k) => { k.field('', '', {}, { hint: 'Type a command' }); k.list(palette.rows('', p.cols - 2, 0).slice(0, 3), { more: COMMANDS.length - 3 }); }],
    ['Typed', 'Only matches stay. Bold marks the letters that matched.', (p, k) => { k.field('', 'sa', { focus: true }); k.list(palette.rows('sa', p.cols - 2, 0)); }],
    ['Unavailable', 'A command that can\u2019t run now is dim, in its place.', (p, k) => k.list(palette.rows('pr', p.cols - 2, -1))],
    ['No match', 'Says so, and how to see them all.', (p, k) => { k.field('', 'zz', {}); p.status(tag.info('No command has "zz". Clear it to see all.')); }],
  ],
  tryit: 'Type, move with Up and Down, run with Enter or a press.',
  live(p, k, s) {
    k.field('', s.q, {}, { input: 'q', hint: 'Type a command' });
    const rows = palette.rows(s.q, p.cols - 2, s.at, true);
    if (rows.length) k.list(rows); else p.status(tag.info(`No command has "${s.q}". Clear it to see all.`));
    p.status(s.said);
  },
  input(s, name, v) { s.q = v; s.at = 0; },
  act(s, a, v) { if (a === 'run') s.said = tag.ok(`Ran ${v}`); },
  key(s, e) {
    const hits = COMMANDS.filter(([name]) => name.toLowerCase().includes(s.q.toLowerCase()));
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { s.at = (s.at + (e.key === 'ArrowDown' ? 1 : -1) + hits.length) % Math.max(1, hits.length); return true; }
    if (e.key === 'Enter' && hits[s.at]) { s.said = hits[s.at][2] ? tag.warn(`${hits[s.at][0]} is unavailable now`) : tag.ok(`Ran ${hits[s.at][0]}`); return true; }
    return false;
  },
};

export const ACTING = [button, toolbar, clipboard, undo, reorder, keys, palette];
