/**
 * Windows — a desk of windows (title, minimise, maximise, close, move, resize), desktop icons,
 * a taskbar with a start menu, and a terminal. A window in front hides what is under it: rows and
 * cuts of the windows behind are clipped, so no line ever crosses a window.
 */
import { glyphs } from '@einoder/system/glyphs.js';
import { lexicon } from '@einoder/system/lexicon.js';
import { textGrid } from '@einoder/system/textgrid.js';
import { esc } from '../sheet.js';
import { Art } from '../art.js';
import { Kit, pa, tag } from './kit.js';

/** Interval [a, b) minus the given intervals. */
const minus = (a, b, cuts) => {
  let out = [[a, b]];
  for (const [c, d] of cuts) out = out.flatMap(([x, y]) => (d <= x || c >= y ? [[x, y]] : [[x, c], [d, y]].filter(([u, v]) => v > u)));
  return out;
};

/** Draws segments and cuts with everything under `covers` (rects in sheet cells) left out. */
class Clip {
  constructor(p, covers) { Object.assign(this, { p, covers }); }

  seg(x, y, w, { text = '', cls = '', attrs = '' }) {
    const chars = [...textGrid.pad(text, w)];
    const hide = this.covers.filter((r) => y >= r.y && y < r.y + r.h).map((r) => [r.x, r.x + r.w]);
    for (const [a, b] of minus(x, x + w, hide)) this.p.s.cell(a, y, b - a, 1, { cls, attrs, html: esc(chars.slice(a - x, b - x).join('')) });
    this.p.s.bottom = Math.max(this.p.s.bottom, y + 1);
  }

  hline(y, x1, x2) {
    const hide = this.covers.filter((r) => y >= r.y && y <= r.y + r.h).map((r) => [r.x, r.x + r.w]);
    for (const [a, b] of minus(x1, x2, hide)) this.p.s.hline(y, a, b);
  }

  vline(x, y1, y2) {
    const hide = this.covers.filter((r) => x >= r.x && x <= r.x + r.w).map((r) => [r.y, r.y + r.h]);
    for (const [a, b] of minus(y1, y2, hide)) this.p.s.vline(x, a, b);
  }

  rect(x, y, w, h) { this.hline(y, x, x + w); this.hline(y + h, x, x + w); this.vline(x, y, y + h); this.vline(x + w, y, y + h); }
}

const BTN = (role) => lexicon.button(glyphs.get(role));
const CLOCK = '10:42';

/** One window, at sheet cells; win: { id, title, x, y, w, h, lines, max }. */
class WindowDrawing {
  static draw(clip, win, { focus, live }) {
    const { x, y, w, h } = win;
    const roles = [['minimise', 'Minimise'], [win.max ? 'restore' : 'maximise', win.max ? 'Restore' : 'Maximise'], ['close', 'Close']];
    const faces = roles.map(([r]) => BTN(r));
    const ws = faces.map((f, i) => textGrid.cells(f) + 1 + (i === faces.length - 1 ? 1 : 0));
    const bw = ws.reduce((a, b) => a + b, 0);
    const room = w - bw;
    const inv = focus ? 'inv' : '';
    clip.seg(x, y, room, { text: ` ${win.title}`, cls: inv, attrs: live ? pa('wtitle', win.id, `data-wtitle="${win.id}" aria-label="${esc(win.title)} window, arrows move it, Shift+arrows size it"`) : '' });
    let bx = x + room;
    roles.forEach(([r, label], i) => { clip.seg(bx, y, ws[i], { text: ` ${faces[i]}`, cls: `btn ${inv}`, attrs: live ? pa(r, win.id, `role="button" aria-label="${label} ${esc(win.title)}"`) : '' }); bx += ws[i]; });
    clip.hline(y + 1, x, x + w);
    for (let r = 1; r < h; r++) {
      const ln = win.lines[r - 1] ?? '';
      const last = r === h - 1;
      clip.seg(x, y + r, last && !win.max ? w - 2 : w, { text: ` ${ln}`, attrs: live && r === 1 ? `data-wbody="${win.id}"` : '' });
      if (last && !win.max) clip.seg(x + w - 2, y + r, 2, { text: `${glyphs.get('drag')} `, attrs: live ? pa('grip', win.id, `data-grip="${win.id}" aria-label="Size ${esc(win.title)}"`) : '' });
    }
    clip.rect(x, y, w, h);
  }
}

/** The bottom bar: [ Start ▸ ], a button per open window (the active one inverse), the clock. */
class TaskbarDrawing {
  static draw(p, x, y, w, wins, { focus, start, live }) {
    const sf = lexicon.button(`Start ${lexicon.disclosure(start)}`);
    let at = x;
    p.s.cell(at, y, textGrid.cells(sf) + 2, 1, { cls: `btn ${start ? 'inv' : ''}`, attrs: live ? pa('start', '', `aria-expanded="${start}"`) : '', html: esc(` ${sf} `) });
    at += textGrid.cells(sf) + 2;
    const cw = textGrid.cells(CLOCK) + 2;
    for (const win of wins.filter((v) => v.open)) {
      const face = lexicon.button(win.title);
      const fw = textGrid.cells(face) + 1;
      if (at + fw > x + w - cw) break;
      p.s.cell(at, y, fw, 1, { cls: `btn ${focus === win.id && !win.min && !start ? 'inv' : ''}`, attrs: live ? pa('task', win.id, `aria-pressed="${focus === win.id && !win.min}"`) : '', html: esc(face) });
      at += fw;
    }
    p.s.cell(x + w - cw, y, cw, 1, { text: CLOCK });
  }
}

const START = [['Notes'], ['Arcs 01'], '-', ['About\u2026'], ['Shut down\u2026']];

/** The desk: a frame, windows back to front (focus is the last), a start menu, the taskbar. */
export class DeskDrawing {
  static H = 14;

  static draw(p, wins, { focus = null, start = false, live = false, taskbar = true } = {}) {
    const X = p.x + 1; const W = p.cols - 2; const Y = p.y; const H = DeskDrawing.H;
    const room = H - (taskbar ? 1 : 0);
    const shown = wins.filter((v) => v.open && !v.min);
    const rect = (v) => (v.max ? { x: X, y: Y, w: W, h: room } : { x: X + v.x, y: Y + v.y, w: v.w, h: v.h });
    const menu = start ? { x: X, y: Y + room - START.filter((i) => i !== '-').length, w: Math.min(16, W), h: START.filter((i) => i !== '-').length } : null;
    shown.forEach((v, i) => {
      const covers = shown.slice(i + 1).map(rect);
      if (menu) covers.push(menu);
      WindowDrawing.draw(new Clip(p, covers), { ...v, ...rect(v) }, { focus: focus === v.id && !start, live });
    });
    if (menu) {
      let y = menu.y;
      for (const it of START) {
        if (it === '-') { p.s.hline(y, menu.x, menu.x + menu.w); continue; }
        p.s.cell(menu.x, y++, menu.w, 1, { cls: 'opt', attrs: live ? pa('menu', it[0], 'role="menuitem" data-nav="start"') : '', text: it[0] });
      }
      p.s.cuts.rect(menu.x, menu.y, menu.w, menu.h);
    }
    if (taskbar) { p.s.hline(Y + room, X, X + W); TaskbarDrawing.draw(p, X, Y + room, W, wins, { focus, start, live }); }
    p.s.cuts.rect(X, Y, W, H);
    p.y += H;
  }
}

const WINS = (cols) => {
  const W = cols - 2;
  const w1 = Math.min(W - 4, 30); const w2 = Math.min(W - 2, 30);
  return [
    { id: 'notes', title: 'Notes', x: 0, y: 0, w: w1, h: 7, lines: ['Every size is whole cells.', 'Every line is drawn once.', 'One mark, one meaning.', 'Bold: look here.', 'Inverse: focus.'], open: true },
    { id: 'arcs', title: 'Arcs 01', x: W - w2, y: 5, w: w2, h: 7, lines: ['Seed 7, 24 by 6 cells.', 'Weight 1, round ends.', 'Saved 12 Dec.', '923 bytes.', ''], open: true },
  ];
};

const order = (s) => [...s.wins].sort((a, b) => s.z.indexOf(a.id) - s.z.indexOf(b.id));

const windowPart = {
  id: 'window', title: 'Window', group: 'Windows', aka: ['Window', 'Title bar', 'Title', 'Window controls', 'Minimise', 'Maximise', 'Close button', 'Move and resize', 'Desktop'],
  init() { return { wins: null, z: ['notes', 'arcs'], focus: 'arcs', start: false, said: null }; },
  ready(s, p) { if (!s.wins) s.wins = WINS(p.cols); },
  states: [
    ['Focused and not', 'One window is active: only its title row is inverse. The other is plain and cut where the front one covers it. No shadows.', (p) => DeskDrawing.draw(p, WINS(p.cols), { focus: 'arcs' })],
    ['Maximised', 'Fills the desk; \u25a1 becomes \u25a3 to restore it; no size grip.', (p) => { const w = WINS(p.cols); w[1].max = true; DeskDrawing.draw(p, w, { focus: 'arcs' }); }],
    ['Minimised', 'Only its taskbar button is left, not inverse.', (p) => { const w = WINS(p.cols); w[1].min = true; DeskDrawing.draw(p, w, { focus: 'notes' }); }],
    ['Closed', 'Gone from the desk and the taskbar.', (p) => { const w = WINS(p.cols); w[0].open = false; DeskDrawing.draw(p, w, { focus: 'arcs' }); }],
  ],
  tryit: 'Drag a title to move, \u283f to size. On the keys: arrows move the focused title, Shift+arrows size it.',
  live(p, k, s) {
    windowPart.ready(s, p);
    DeskDrawing.draw(p, order(s), { focus: s.focus, start: s.start, live: true });
    p.status(s.said ?? tag.info(`${s.wins.filter((v) => v.open && !v.min).length} windows on the desk`));
  },
  front(s, id) { s.z = [...s.z.filter((z) => z !== id), id]; s.focus = id; },
  act(s, a, v) {
    const win = s.wins?.find((w) => w.id === v);
    if (a === 'start') { s.start = !s.start; return s.start ? { focus: '[data-nav="start"]' } : undefined; }
    if (a === 'menu') {
      s.start = false;
      const target = s.wins.find((w) => w.title === v);
      if (target) { Object.assign(target, { open: true, min: false }); windowPart.front(s, target.id); s.said = tag.ok(`Opened ${v}`); return { focus: `[data-wtitle="${target.id}"]` }; }
      s.said = tag.info(`${v.replace('\u2026', '')} would ask first`);
      return { focus: '[data-pa="start"]' };
    }
    if (!win) return;
    if (a === 'wtitle') windowPart.front(s, v);
    if (a === 'task') {
      if (win.min) { win.min = false; windowPart.front(s, v); } else if (s.focus === v) { win.min = true; s.focus = [...s.z].reverse().find((z) => z !== v && s.wins.find((w) => w.id === z && w.open && !w.min)) ?? null; } else windowPart.front(s, v);
    }
    if (a === 'minimise') { win.min = true; s.focus = [...s.z].reverse().find((z) => z !== v && s.wins.find((w) => w.id === z && w.open && !w.min)) ?? null; s.said = tag.info(`${win.title} is on the taskbar`); return { focus: `[data-pa="task"][data-pv="${v}"]` }; }
    if (a === 'maximise' || a === 'restore') { win.max = a === 'maximise'; windowPart.front(s, v); return { focus: `[data-pa="${win.max ? 'restore' : 'maximise'}"][data-pv="${v}"]` }; }
    if (a === 'close') { win.open = false; win.max = false; s.focus = [...s.z].reverse().find((z) => z !== v && s.wins.find((w) => w.id === z && w.open && !w.min)) ?? null; s.said = tag.info(`${win.title} closed; Start opens it again`); return { focus: '[data-pa="start"]' }; }
    if (a === 'grip') windowPart.front(s, v);
  },
  clamp(s, win, cols) {
    const W = cols - 2; const room = DeskDrawing.H - 1;
    win.w = Math.max(24, Math.min(W, win.w)); win.h = Math.max(4, Math.min(room, win.h));
    win.x = Math.max(0, Math.min(W - win.w, win.x)); win.y = Math.max(0, Math.min(room - win.h, win.y));
  },
  key(s, e, view) {
    const t = e.target.closest?.('[data-wtitle]');
    const dirs = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
    if (e.key === 'Escape' && s.start) { s.start = false; return { focus: '[data-pa="start"]' }; }
    if (!t || !dirs[e.key]) return false;
    const win = s.wins.find((w) => w.id === t.dataset.wtitle);
    if (win.max) return true;
    const [dx, dy] = dirs[e.key];
    if (e.shiftKey) { win.w += dx; win.h += dy; } else { win.x += dx; win.y += dy; }
    windowPart.clamp(s, win, view.cols);
    windowPart.front(s, win.id);
    return { focus: `[data-wtitle="${win.id}"]` };
  },
  down(s, e, view) {
    const t = e.target.closest?.('[data-wtitle],[data-grip],[data-wbody]');
    if (!t || e.target.closest('[role="button"]')) return false;
    const id = t.dataset.wtitle ?? t.dataset.grip ?? t.dataset.wbody;
    const win = s.wins.find((w) => w.id === id);
    windowPart.front(s, id);
    if (t.dataset.wbody || win.max) { view.draw(); return true; }
    const { c, l } = view.ctx.g; const x0 = e.clientX; const y0 = e.clientY; const start = { ...win };
    const grip = Boolean(t.dataset.grip);
    const move = (ev) => {
      const dx = Math.round((ev.clientX - x0) / c); const dy = Math.round((ev.clientY - y0) / l);
      if (grip) { win.w = start.w + dx; win.h = start.h + dy; } else { win.x = start.x + dx; win.y = start.y + dy; }
      windowPart.clamp(s, win, view.cols);
      view.draw();
    };
    const up = () => { removeEventListener('pointermove', move); removeEventListener('pointerup', up); };
    addEventListener('pointermove', move); addEventListener('pointerup', up);
    e.preventDefault();
    view.draw();
    return true;
  },
};

const ICONS = [['Notes', 'diagonals'], ['Arcs 01', 'arcs'], ['Weave', 'weave'], ['Terminal', 'halftone'], ['A drawing with a long name', 'moire'], ['Trash', 'flow']];

class IconsDrawing {
  static draw(p, view, { focus = null, live = false } = {}) {
    const { c, l } = view.ctx.g; const tw = 10; const per = Math.max(1, Math.floor((p.cols - 1) / (tw + 1)));
    let i = 0;
    for (const [name, kind] of ICONS) {
      const col = i % per; const x = 1 + col * (tw + 1);
      if (col === 0 && i) p.y += 4;
      const y = p.y;
      p.cell(x + 2, y, tw - 4, 2, { cls: 'art', edges: true, html: Art.svg({ kind, seed: i + 3, w: (tw - 4) * c, h: 2 * l, cell: l, weight: Math.max(1, Math.round(c / 6)) }) });
      p.cell(x, y + 2, tw, 1, { cls: `opt ${focus === name ? 'inv' : ''}`, attrs: live ? pa('icon', name, `role="button" aria-label="${esc(name)}" data-nav="icons"`) : '', text: name, align: 'left' });
      i++;
    }
    p.y += 3;
  }
}

const icons = {
  id: 'icons', title: 'Desktop icons', group: 'Windows', aka: ['Desktop icon', 'Icon grid', 'Shortcut'],
  init: () => ({ focus: null, said: null }),
  states: [
    ['Default', 'A picture of whole cells framed by cuts, the name under it, on a fixed grid.', (p, k, view) => IconsDrawing.draw(p, view)],
    ['Focus', 'The name under the keys is inverse. A name too long ends in ~.', (p, k, view) => IconsDrawing.draw(p, view, { focus: 'Arcs 01' })],
  ],
  tryit: 'Press a name to focus it, press again or Enter to open it.',
  live(p, k, s, view) {
    IconsDrawing.draw(p, view, { focus: s.focus, live: true });
    p.status(s.said ?? tag.info('Nothing opened'));
  },
  act(s, a, v) {
    if (a !== 'icon') return;
    if (s.focus === v) s.said = tag.ok(`Opened ${v}`);
    s.focus = v;
  },
};

const taskbar = {
  id: 'taskbar', title: 'Taskbar', group: 'Windows', aka: ['Taskbar', 'Start menu', 'Dock', 'Clock'],
  init: () => ({ start: false, focus: 'arcs', min: new Set(), said: null }),
  bar(p, s, live = false) {
    const wins = [{ id: 'notes', title: 'Notes', open: true, min: s.min.has('notes') }, { id: 'arcs', title: 'Arcs 01', open: true, min: s.min.has('arcs') }];
    if (s.start) {
      const rows = START.filter((i) => i !== '-');
      const w = Math.min(16, p.cols - 2); const y0 = p.y;
      for (const it of START) { if (it === '-') { p.s.hline(p.y, p.x + 1, p.x + 1 + w); continue; } p.cell(1, p.y++, w, 1, { cls: 'opt', attrs: live ? pa('menu', it[0], 'role="menuitem" data-nav="start"') : '', text: it[0] }); }
      p.s.cuts.rect(p.x + 1, y0, w, rows.length);
    }
    p.rule();
    TaskbarDrawing.draw(p, p.x, p.y, p.cols, wins, { focus: s.focus, start: s.start, live });
    p.y++;
  },
  states: [
    ['Default', '[ Start \u25b8 ], a button for each open window (the active one inverse), the clock at the right.', (p) => taskbar.bar(p, taskbar.init())],
    ['Start open', '\u25be, and its menu just above the bar.', (p) => taskbar.bar(p, { ...taskbar.init(), start: true })],
    ['A window minimised', 'Its button stays; nothing is inverse while no window is active.', (p) => taskbar.bar(p, { ...taskbar.init(), focus: null, min: new Set(['arcs']) })],
  ],
  live(p, k, s) {
    taskbar.bar(p, s, true);
    p.y++;
    p.status(s.said ?? tag.info('Arcs 01 is active'));
  },
  act(s, a, v) {
    if (a === 'start') s.start = !s.start;
    if (a === 'menu') { s.start = false; s.said = tag.ok(`Opened ${v}`); }
    if (a === 'task') {
      const title = v === 'notes' ? 'Notes' : 'Arcs 01';
      if (s.focus === v) { s.min.add(v); s.focus = null; s.said = tag.info(`${title} minimised`); } else { s.min.delete(v); s.focus = v; s.said = tag.info(`${title} is active`); }
    }
  },
};

const FS = { 'readme.txt': 'SiteBoy prototypes. Type help.', 'todo.txt': 'Finish the parts.', 'arcs.art': '(a drawing)' };

/** Output lines are [kind, text]; kind '' plain, 'cmd' a typed line, or a status kind. */
class TerminalDrawing {
  static PROMPT = 'ali@siteboy ~ $';

  static draw(p, lines, { input = '', busy = false, live = false, rows = 8 } = {}) {
    const x = 1; const w = p.cols - 2; const y0 = p.y;
    const shown = lines.slice(-rows);
    for (const [kind, text] of shown) {
      const t = kind === 'cmd' ? `${TerminalDrawing.PROMPT} ${text}` : text;
      for (const ln of textGrid.wrap(t, w - 2)) {
        const st = ['ok', 'warn', 'fail'].includes(kind) && ln.startsWith('[') ? `<span class="${kind}">${esc(ln.slice(0, 6))}</span>${esc(ln.slice(6))}` : esc(ln);
        p.cell(x, p.y++, w, 1, { html: ` ${st}` });
      }
    }
    if (busy) p.cell(x, p.y++, w, 1, { html: ` ${esc(lexicon.status('busy', 'Running, Ctrl+C stops it'))}` });
    else {
      const pw = textGrid.cells(TerminalDrawing.PROMPT) + 2;
      p.cell(x, p.y, pw, 1, { text: TerminalDrawing.PROMPT });
      p.cell(x + pw - 1, p.y, w - pw + 1, 1, { cls: 'fld', html: ` ${esc(textGrid.pad(input, w - pw - 1))}${live ? `<input data-in="cmd" class="left" value="${esc(input)}" aria-label="Command" autocomplete="off" spellcheck="false" autocapitalize="off">` : ''}` });
      p.y++;
    }
    p.s.cuts.rect(p.x + x, y0, w, p.y - y0);
  }
}

const terminal = {
  id: 'terminal', title: 'Terminal', group: 'Windows', aka: ['Terminal', 'Command line', 'Console', 'Shell'],
  init: () => ({ lines: [['', 'SiteBoy shell. Type help.']], input: '', hist: [], at: null, busy: false }),
  states: [
    ['Ready', 'Output above, the prompt and the line you type below, in the same cells as everything else.', (p) => TerminalDrawing.draw(p, [['', 'SiteBoy shell. Type help.']], { input: 'ls' })],
    ['Output', 'Each command stays above its output.', (p) => TerminalDrawing.draw(p, [['cmd', 'ls'], ['', 'arcs.art  readme.txt  todo.txt'], ['cmd', 'cat todo.txt'], ['', 'Finish the parts.']])],
    ['Error', 'Failures carry the same [FAIL] tag as everywhere.', (p) => TerminalDrawing.draw(p, [['cmd', 'opne arcs.art'], ['fail', '[FAIL] opne: no such command. Type help.']])],
    ['Busy', '[BUSY] and how to stop it, in place of the prompt.', (p) => TerminalDrawing.draw(p, [['cmd', 'export --all']], { busy: true })],
  ],
  tryit: 'Type help, ls, cat readme.txt, date, echo hi, clear. Up and Down walk the history.',
  live(p, k, s) { TerminalDrawing.draw(p, s.lines, { input: s.input, busy: s.busy, live: true }); },
  input(s, name, v) { s.input = v; },
  run(s, cmd) {
    const [c, ...args] = cmd.trim().split(/\s+/);
    s.lines.push(['cmd', cmd]);
    const out = (kind, text) => s.lines.push([kind, text]);
    if (!c) return;
    if (c === 'help') out('', 'help  ls  cat FILE  echo WORDS  date  clear');
    else if (c === 'ls') out('', Object.keys(FS).sort().join('  '));
    else if (c === 'cat') out(FS[args[0]] ? '' : 'fail', FS[args[0]] ?? `[FAIL] cat: ${args[0] ?? '(no file)'}: not found`);
    else if (c === 'echo') out('', args.join(' '));
    else if (c === 'date') out('', new Date().toString().slice(0, 24));
    else if (c === 'clear') s.lines = [];
    else out('fail', `[FAIL] ${c}: no such command. Type help.`);
  },
  key(s, e) {
    if (!e.target.matches?.('[data-in="cmd"]')) return false;
    if (e.key === 'Enter') { terminal.run(s, s.input); if (s.input.trim()) s.hist.push(s.input); s.input = ''; s.at = null; return { focus: '[data-in="cmd"]' }; }
    if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
      if (!s.hist.length) return true;
      s.at = s.at == null ? s.hist.length : s.at;
      s.at = Math.max(0, Math.min(s.hist.length, s.at + (e.key === 'ArrowUp' ? -1 : 1)));
      s.input = s.hist[s.at] ?? '';
      return { focus: '[data-in="cmd"]' };
    }
    return false;
  },
};

export const WINDOWS = [windowPart, icons, taskbar, terminal];
