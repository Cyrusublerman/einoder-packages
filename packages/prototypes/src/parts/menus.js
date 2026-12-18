/**
 * Menus — a menu bar with drop-down menus and a submenu, and a context menu on a row.
 * Items are rows; keys sit at the right; a line splits groups; dim items are unavailable.
 */
import { lexicon } from '@einoder/system/lexicon.js';
import { textGrid } from '@einoder/system/textgrid.js';
import { esc } from '../sheet.js';
import { Kit, pa, tag } from './kit.js';

/** An item: [label, key, flags]; '-' is a line between groups. flags: off, sub (items), mark ('x'|'(*)'...). */
const MENUS = {
  File: [['Open\u2026', 'Ctrl+O'], ['Save', 'Ctrl+S'], ['Save as\u2026', 'Ctrl+Shift+S'], '-', ['Export', '', { sub: [['PNG'], ['SVG'], ['Text', '', { off: true }]] }], '-', ['Print', 'Ctrl+P', { off: true }], '-', ['Close', 'Ctrl+W']],
  Edit: [['Undo', 'Ctrl+Z'], ['Redo', 'Ctrl+Y', { off: true }], '-', ['Cut', 'Ctrl+X'], ['Copy', 'Ctrl+C'], ['Paste', 'Ctrl+V']],
  View: [['Grid', '', { many: true }], ['Rulers', '', { many: true }], '-', ['Masonry', '', { one: true }], ['Index', '', { one: true }]],
};

/** Draws a bar and, when open, its menu (and submenu) under it, without covering anything. */
export class MenuDrawing {
  /** The face of one item: its mark, its words, ▸ or ▾ for a submenu, its key at the right. */
  static face(it, w, view) {
    const [label, key = '', f = {}] = it;
    const mark = f.many ? `${lexicon.mark(view.has(label))} ` : f.one ? `${lexicon.mark(view.layout === label, { one: true })} ` : '';
    const right = f.sub ? lexicon.disclosure(Boolean(f.open)) : key;
    return Kit.split(mark + label, right, w);
  }

  static width(items, view) {
    return Math.max(...items.filter((i) => i !== '-').map((it) => {
      const [label, key = '', f = {}] = it;
      return textGrid.cells(label) + (f.many || f.one ? 4 : 0) + (key || f.sub ? textGrid.cells(f.sub ? '\u25b8' : key) + 2 : 0) + 2;
    }));
  }

  /** One menu's rows from y at x, w cells; returns its height. Submenu rows drawn after their item, indented, when they don't fit beside. */
  static rows(p, items, x, w, { cursor = null, sub = false, view, live = null, beside = null }) {
    const y0 = p.y; let y = y0;
    for (const raw of items) {
      if (raw === '-') { p.s.hline(y, p.x + x, p.x + x + w); continue; }
      const [label, , f = {}] = raw;
      const it = f.sub ? [raw[0], raw[1], { ...f, open: sub }] : raw;
      const st = { focus: cursor === label, disabled: f.off };
      const role = f.many ? 'menuitemcheckbox' : f.one ? 'menuitemradio' : 'menuitem';
      const checked = f.many ? `aria-checked="${view.has(label)}"` : f.one ? `aria-checked="${view.layout === label}"` : '';
      p.cell(x, y, w, 1, { cls: `opt ${Kit.cls(st)}`, attrs: `${Kit.attrs(st, live ? live(label, f) : '')} role="${role}" ${checked} ${f.sub ? `aria-haspopup="menu" aria-expanded="${sub}"` : ''} data-nav="menu"`, html: esc(MenuDrawing.face(it, w, view)) });
      y++;
      if (f.sub && sub && !beside) {
        const sw = w - 2;
        p.y = y;
        const h = MenuDrawing.rows(p, f.sub, x + 2, sw, { cursor, view, live });
        p.s.cuts.rect(p.x + x + 2, y, sw, h);
        y += h;
      } else if (f.sub && sub && beside) {
        const sw = MenuDrawing.width(f.sub, view); const save = p.y;
        p.y = y - 1;
        const h = MenuDrawing.rows(p, f.sub, x + w, sw, { cursor, view, live });
        p.s.cuts.rect(p.x + x + w, y - 1, sw, h);
        beside.bottom = y - 1 + h; p.y = save;
      }
    }
    p.y = y;
    return y - y0;
  }

  static draw(p, { open = null, sub = false, cursor = null, view = { has: (l) => l === 'Grid', layout: 'Masonry' }, live = null } = {}) {
    let x = 0; const at = {};
    for (const name of Object.keys(MENUS)) {
      const isOpen = open === name;
      const label = ` ${name} ${lexicon.disclosure(isOpen)} `;
      at[name] = x;
      p.cell(x, p.y, textGrid.cells(label), 1, { cls: `opt ${isOpen && !cursor ? 'inv' : ''} ${isOpen && cursor ? 'bold' : ''}`, attrs: live ? pa('bar', name, `role="menuitem" aria-haspopup="menu" aria-expanded="${isOpen}" data-nav="bar"`) : '', html: esc(label) });
      x += textGrid.cells(label);
    }
    p.y++;
    p.rule();
    if (!open) return;
    const items = MENUS[open];
    const w = Math.min(MenuDrawing.width(items, view), p.cols - 2);
    const x0 = Math.max(0, Math.min(at[open], p.cols - w - 1));
    const subItem = items.find((i) => i !== '-' && i[2]?.sub);
    const sw = subItem ? MenuDrawing.width(subItem[2].sub, view) : 0;
    const beside = sub && x0 + w + sw <= p.cols - 1 ? { bottom: 0 } : null;
    const y0 = p.y;
    const h = MenuDrawing.rows(p, items, x0, w, { cursor, sub, view, live: live?.item, beside });
    p.s.cuts.rect(p.x + x0, y0, w, h);
    if (beside) p.y = Math.max(p.y, beside.bottom);
  }
}

const VIEW0 = () => ({ grid: new Set(['Grid']), layout: 'Masonry' });
const viewOf = (s) => ({ has: (l) => s.grid.has(l), layout: s.layout });

const menubar = {
  id: 'menubar', title: 'Menu bar', group: 'Menus', aka: ['Menu bar', 'Menu', 'Drop-down menu', 'Submenu', 'Pull-down menu', 'Menu item'],
  init: () => ({ open: null, sub: false, cursor: null, ...VIEW0(), said: null }),
  states: [
    ['Closed', 'Names along the top, each with \u25b8. A cut under the bar.', (p) => MenuDrawing.draw(p)],
    ['Open', 'The open name is inverse with \u25be; its menu hangs under it in a frame. Keys at the right; dim is unavailable; \u2026 asks for more.', (p) => MenuDrawing.draw(p, { open: 'File' })],
    ['Item focus', 'The row under the keys is inverse; the name it came from stays bold.', (p) => MenuDrawing.draw(p, { open: 'File', cursor: 'Save' })],
    ['Submenu open', '\u25be on the item; its menu sits beside, or under it indented where there is no room.', (p) => MenuDrawing.draw(p, { open: 'File', sub: true, cursor: 'PNG' })],
    ['Settings in a menu', '[x] for settings that can be on together, (*) for one of a set. They apply at once.', (p) => MenuDrawing.draw(p, { open: 'View' })],
  ],
  tryit: 'Open a menu; arrows move, Enter chooses, Esc closes.',
  live(p, k, s) {
    MenuDrawing.draw(p, {
      open: s.open, sub: s.sub, cursor: s.cursor, view: viewOf(s),
      live: { item: (label, f) => (f.off ? '' : pa('item', label)) },
    });
    p.y++;
    p.status(s.said ?? tag.info('Nothing chosen yet'));
  },
  act(s, a, v) {
    if (a === 'bar') { s.open = s.open === v ? null : v; s.sub = false; s.cursor = null; return s.open ? { focus: '[data-nav="menu"]:not([aria-disabled])' } : undefined; }
    if (a !== 'item') return;
    const it = MENUS[s.open].flatMap((i) => (i === '-' ? [] : [i, ...(i[2]?.sub ?? [])])).find((i) => i[0] === v);
    const f = it?.[2] ?? {};
    if (f.sub) { s.sub = !s.sub; s.cursor = v; return { focus: `[data-pa="item"][data-pv="${v}"]` }; }
    if (f.many) { if (s.grid.has(v)) s.grid.delete(v); else s.grid.add(v); s.said = tag.ok(`${v} ${s.grid.has(v) ? 'on' : 'off'}`); return { focus: `[data-pa="item"][data-pv="${v}"]` }; }
    if (f.one) { s.layout = v; s.said = tag.ok(`Layout: ${v}`); return { focus: `[data-pa="item"][data-pv="${v}"]` }; }
    s.said = v.endsWith('\u2026') ? tag.info(`${v.slice(0, -1)} would ask for more first`) : tag.ok(`Chose ${s.open} > ${s.sub && MENUS[s.open].every((i) => i[0] !== v) ? 'Export > ' : ''}${v}`);
    const name = s.open;
    Object.assign(s, { open: null, sub: false, cursor: null });
    return { focus: `[data-pa="bar"][data-pv="${name}"]` };
  },
  key(s, e) {
    if (e.key === 'Escape' && s.open) { const name = s.open; Object.assign(s, { open: null, sub: false, cursor: null }); return { focus: `[data-pa="bar"][data-pv="${name}"]` }; }
    const names = Object.keys(MENUS);
    if ((e.key === 'ArrowRight' || e.key === 'ArrowLeft') && e.target.closest?.('[data-pa="bar"],[data-nav="menu"]')) {
      const t = e.target.closest('[data-pv]');
      const it = s.open && MENUS[s.open].find((i) => i[0] === t?.dataset.pv);
      if (it?.[2]?.sub) { s.sub = e.key === 'ArrowRight'; return { focus: s.sub ? '[data-pa="item"][data-pv="PNG"]' : `[data-pa="item"][data-pv="${it[0]}"]` }; }
      const cur = names.indexOf(s.open ?? t?.dataset.pv);
      const next = names[(cur + (e.key === 'ArrowRight' ? 1 : names.length - 1)) % names.length];
      if (s.open) { Object.assign(s, { open: next, sub: false, cursor: null }); return { focus: '[data-nav="menu"]:not([aria-disabled])' }; }
      return { focus: `[data-pa="bar"][data-pv="${next}"]` };
    }
    if (e.key === 'ArrowDown' && e.target.matches?.('[data-pa="bar"]')) { s.open = e.target.dataset.pv; s.sub = false; return { focus: '[data-nav="menu"]:not([aria-disabled])' }; }
    return false;
  },
};

/** Context menu items in the fixed order: main act, clipboard, then the rest; dim when they can't apply. */
const CONTEXT = (clip) => [['Open'], '-', ['Cut'], ['Copy'], ['Paste', '', { off: !clip }], '-', ['Rename\u2026'], ['Delete'], '-', ['Properties\u2026']];
const ROWS = ['arcs.art', 'grid.txt', 'readme.txt'];

class ContextDrawing {
  static draw(p, { open = null, clip = null, cursor = null, live = false } = {}) {
    for (const name of ROWS) {
      const isOpen = open === name;
      const face = lexicon.button(lexicon.disclosure(isOpen));
      const bw = textGrid.cells(face) + 2;
      p.cell(1, p.y, p.cols - 2 - bw, 1, { cls: live ? 'opt' : '', attrs: live ? pa('ctx', name, 'role="row" data-nav="files" aria-haspopup="menu"') : '', text: name });
      p.cell(p.cols - 1 - bw, p.y, bw, 1, { cls: `btn ${isOpen ? 'inv' : ''}`, attrs: live ? pa('ctx', name, `role="button" aria-haspopup="menu" aria-expanded="${isOpen}" aria-label="Actions for ${esc(name)}"`) : '', html: esc(` ${face} `) });
      p.y++;
      if (!isOpen) continue;
      const items = CONTEXT(clip);
      const w = Math.min(MenuDrawing.width(items, { has: () => false }), p.cols - 2);
      const x = p.cols - 1 - w; const y0 = p.y;
      const h = MenuDrawing.rows(p, items, x, w, { cursor, view: { has: () => false }, live: live ? (label, f) => (f.off ? '' : pa('do', label)) : null });
      p.s.cuts.rect(p.x + x, y0, w, h);
    }
  }
}

const context = {
  id: 'context', title: 'Context menu', group: 'Menus', aka: ['Context menu', 'Right-click menu', 'Shortcut menu', 'Overflow actions'],
  init: () => ({ open: null, clip: null, said: null, files: [...ROWS] }),
  states: [
    ['Closed', 'Every row shows [ \u25b8 ], so its acts can be found without a hidden right-press.', (p) => ContextDrawing.draw(p)],
    ['Open', 'The row\u2019s acts in a fixed order: the main one, the clipboard, the rest. Paste is dim while nothing is copied.', (p) => ContextDrawing.draw(p, { open: 'grid.txt', cursor: 'Open' })],
    ['After a copy', 'Paste can apply now, so it is no longer dim.', (p) => ContextDrawing.draw(p, { open: 'readme.txt', clip: 'arcs.art', cursor: 'Paste' })],
  ],
  tryit: 'Press [ \u25b8 ] on a row, or right-press or long-press the row.',
  live(p, k, s) {
    ContextDrawing.draw(p, { open: s.open, clip: s.clip, live: true });
    p.y++;
    p.status(s.said ?? tag.info('Nothing chosen yet'));
  },
  act(s, a, v) {
    if (a === 'ctx') { s.open = s.open === v ? null : v; return s.open ? { focus: '[data-pa="do"]' } : { focus: `[role="button"][data-pv="${v}"]` }; }
    if (a !== 'do') return;
    const row = s.open;
    if (v === 'Copy' || v === 'Cut') s.clip = row;
    s.said = v.endsWith('\u2026') ? tag.info(`${v.slice(0, -1)} would ask for more first`) : tag.ok(v === 'Paste' ? `Pasted ${s.clip} next to ${row}` : `${v}: ${row}`);
    s.open = null;
    return { focus: `[role="button"][data-pv="${row}"]` };
  },
  key(s, e) {
    if (e.key !== 'Escape' || !s.open) return false;
    const row = s.open; s.open = null;
    return { focus: `[role="button"][data-pv="${row}"]` };
  },
  context(s, e) {
    const t = e.target.closest?.('[data-pa="ctx"]');
    if (!t) return false;
    s.open = t.dataset.pv;
    return { focus: '[data-pa="do"]' };
  },
};

export const MENUS_PARTS = [menubar, context];
