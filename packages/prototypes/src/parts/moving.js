/**
 * Moving around — parts that take you somewhere or show more: links, breadcrumbs, tabs, pages,
 * trees, open and closed blocks, scroll areas, split panes and wizards.
 */
import { lexicon } from '@einoder/system/lexicon.js';
import { glyphs } from '@einoder/system/glyphs.js';
import { textGrid } from '@einoder/system/textgrid.js';
import { splitCells } from '@einoder/system/cellvariants.js';
import { esc } from '../sheet.js';
import { TreeDrawing } from '../tree.js';
import { Kit, pa, tag } from './kit.js';

const nav = (group) => `data-nav="${group}"`;

/** A page: its name and a count on the head row over a cut, the body, Previous / Next at the foot. */
class PageDrawing {
  static draw(p, { focus = null, live = false, at = 3, of = 9 } = {}) {
    const right = `${at} of ${of}`; const rw = textGrid.cells(right) + 2;
    p.cell(0, p.y, p.cols - rw, 1, { html: ` <span class="lnk ${focus === 'up' ? 'inv' : ''}" ${live ? pa('up', '', 'role="link"') : ''}>Works</span> / Arcs 0${at}` });
    p.cell(p.cols - rw, p.y++, rw, 1, { text: right });
    p.rule();
    p.text(`Arcs 0${at}. Quarter circles, seed ${at * 7}. The head row says where you are and how far in; the foot moves on.`);
    p.rule();
    p.buttons([[`${glyphs.get('previous')} Previous`, live ? pa('step', -1) : '', focus === 'prev' ? 'inv' : ''], [`Next ${glyphs.get('next')}`, live ? pa('step', 1) : '', focus === 'next' ? 'inv' : '']]);
  }
}

const page = {
  id: 'page', title: 'Page', group: 'Moving around', aka: ['Page', 'Page header', 'Page footer'],
  init: () => ({ at: 3 }),
  states: [
    ['Default', 'Where you are as links, then the page name; a count at the right; a cut; the body; Previous and Next.', (p) => PageDrawing.draw(p)],
    ['Focus', 'One thing inverse: here Next.', (p) => PageDrawing.draw(p, { focus: 'next' })],
  ],
  live(p, k, s) { PageDrawing.draw(p, { live: true, at: s.at }); },
  act(s, a, v) { if (a === 'step') s.at = ((s.at - 1 + Number(v) + 9) % 9) + 1; if (a === 'up') s.at = 1; },
};

const links = {
  id: 'links', title: 'Links', group: 'Moving around', aka: ['Link', 'Hyperlink', 'Command link'],
  init: () => ({ said: tag.info('Nothing pressed yet') }),
  states: [
    ['Default', 'Underlined, in link colour: it goes elsewhere. A button acts here.', (p) => p.line('<span class="lnk">Read the notes</span>')],
    ['Focus', 'Inverse while Enter would follow it.', (p) => p.line('<span class="lnk inv">Read the notes</span>')],
    ['In words', 'A link inside a sentence names where it goes.', (p) => p.line('The rules are in <span class="lnk">the lexicon</span>.')],
    ['Unavailable', 'A place that can\u2019t be reached now is plain dim text, not a link.', (p) => p.line('<span class="dim">Archive (offline)</span>')],
  ],
  live(p, k, s) {
    p.line('<span class="lnk" data-go="notes" role="link" tabindex="0">Read the notes</span>');
    p.line(`The rules are in <span class="lnk" ${pa('go', 'Lexicon', 'role="link"')}>the lexicon</span>.`);
    p.status(s.said);
  },
  act(s, a, v) { if (a === 'go') s.said = tag.ok(`Would open ${v}`); },
};

const TRAIL = ['Home', 'Works', 'Series', 'Arcs', 'Arcs 01'];

const crumbs = {
  id: 'crumbs', title: 'Breadcrumbs', group: 'Moving around', aka: ['Breadcrumbs', 'Path bar', 'Trail'],
  init: () => ({ depth: 4 }),
  /** The trail on one line: ancestors as links, the page inverse; cut from the left with ~ to fit. */
  line(p, depth, { live = false, focus = -1 } = {}) {
    const room = p.cols - 2;
    let from = 0;
    const len = (f) => TRAIL.slice(f, depth + 1).join(' > ').length + (f ? 4 : 0);
    while (from < depth && len(from) > room) from++;
    const parts = TRAIL.slice(from, depth + 1).map((t, j) => {
      const i = from + j;
      if (i === depth) return `<span class="inv" aria-current="page">${esc(t)}</span>`;
      return `<span class="lnk ${i === focus ? 'inv' : ''}" ${live ? pa('crumb', i, 'role="link"') : ''}>${esc(t)}</span>`;
    });
    p.line(`${from ? '~ &gt; ' : ''}${parts.join(' &gt; ')}`, { attrs: 'role="navigation" aria-label="Breadcrumbs"' });
  },
  states: [
    ['Full', 'Ancestors are links; the page you are on is inverse, not a link.', (p) => crumbs.line(p, 3)],
    ['Focus', 'An ancestor under the keys is inverse too.', (p) => crumbs.line(p, 3, { focus: 1 })],
    ['Cut to fit', 'Too long for the line: it is cut from the left with ~.', (p) => crumbs.line(p, 4)],
  ],
  tryit: 'Press an ancestor to go up; go deeper with the button.',
  live(p, k, s) {
    crumbs.line(p, s.depth, { live: true });
    k.buttons([['Go deeper', { disabled: s.depth === TRAIL.length - 1 }, pa('deeper')]]);
  },
  act(s, a, v) {
    if (a === 'crumb') s.depth = Number(v);
    if (a === 'deeper') s.depth = Math.min(TRAIL.length - 1, s.depth + 1);
  },
};

/** A row of tabs sharing the width; the current one inverse. */
class TabsDrawing {
  static draw(p, labels, cur, { focus = -1, off = -1, live = false } = {}) {
    p.rule();
    let x = 0;
    splitCells(p.cols, labels.length).forEach((w, i) => {
      const st = { current: i === cur, focus: i === focus, disabled: i === off };
      p.cell(x, p.y, w, 1, { cls: `tab ${Kit.cls(st)}`, attrs: live ? Kit.attrs(st, pa('tab', i, `role="tab" aria-selected="${i === cur}" ${nav('tabs')}`)) : '', edges: { right: x + w < p.cols, bottom: true }, text: labels[i] });
      x += w;
    });
    p.y++;
  }
}

const tabs = {
  id: 'tabs', title: 'Tabs', group: 'Moving around', aka: ['Tabs', 'Tab bar', 'Tab panel'],
  init: () => ({ tab: 0 }),
  LABELS: ['Pattern', 'Output', 'Help'],
  BODY: ['The drawing settings: tiles, line and seed.', 'What was drawn: tiles, file size and time.', 'Keys and what each mark means.'],
  states: [
    ['Current', 'The tab you are on is inverse; the cells are shared out evenly.', (p) => TabsDrawing.draw(p, tabs.LABELS, 0)],
    ['Focus', 'Another tab under the keys is inverse too, until you choose it.', (p) => TabsDrawing.draw(p, tabs.LABELS, 0, { focus: 1 })],
    ['Unavailable', 'A tab that can\u2019t open now is dim.', (p) => TabsDrawing.draw(p, tabs.LABELS, 0, { off: 2 })],
  ],
  tryit: 'Press a tab, or move with \u2190 \u2192 and press Enter.',
  live(p, k, s) { TabsDrawing.draw(p, tabs.LABELS, s.tab, { live: true }); p.text(tabs.BODY[s.tab]); },
  act(s, a, v) { if (a === 'tab') s.tab = Number(v); },
};

/** Page numbers: the current page inverse, the arrows a step. */
class PagesDrawing {
  static draw(p, page, n, { live = false, focus = 0 } = {}) {
    let x = 0;
    const put = (w, html, attrs, cls) => { p.cell(x, p.y, w, 1, { cls, attrs, html }); x += w; };
    const prev = lexicon.button(glyphs.get('previous')); const next = lexicon.button(glyphs.get('next'));
    const a = (v, extra) => (live ? pa('page', v, extra) : '');
    put(textGrid.cells(prev) + 2, esc(` ${prev}`), page === 1 ? 'aria-disabled="true"' : a(page - 1, 'aria-label="Previous page"'), `btn${page === 1 ? ' dim' : ''}`);
    for (let i = 1; i <= n; i++) put(3, ` ${i} `, a(i, `role="link" ${i === page ? 'aria-current="page"' : ''}`), `opt${i === page || i === focus ? ' inv' : ''}`);
    put(textGrid.cells(next) + 2, esc(` ${next}`), page === n ? 'aria-disabled="true"' : a(page + 1, 'aria-label="Next page"'), `btn${page === n ? ' dim' : ''}`);
    p.y++;
  }
}

const pages = {
  id: 'pages', title: 'Pages', group: 'Moving around', aka: ['Pagination', 'Page numbers'],
  init: () => ({ page: 2 }),
  states: [
    ['First page', 'The current page is inverse; \u2190 is unavailable here.', (p) => PagesDrawing.draw(p, 1, 4)],
    ['Middle', 'Both arrows step one page.', (p) => PagesDrawing.draw(p, 2, 4)],
    ['Last page', '\u2192 is unavailable.', (p) => PagesDrawing.draw(p, 4, 4)],
    ['Focus', 'A number under the keys is inverse too.', (p) => PagesDrawing.draw(p, 2, 4, { focus: 3 })],
  ],
  live(p, k, s) { PagesDrawing.draw(p, s.page, 4, { live: true }); p.status(tag.info(`Page ${s.page} of 4`)); },
  act(s, a, v) { if (a === 'page') s.page = Math.min(4, Math.max(1, Number(v))); },
};

const SITE = [['Work', ['Gallery', 'Tool', 'Desktop']], ['About', ['Contact', 'CV']], ['Notes', ['Rules', 'Lexicon']]];
const treeData = (folded) => ({
  label: 'Site',
  children: SITE.map(([n, kids]) => ({
    id: `f-${n}`, label: `${lexicon.disclosure(!folded.has(n))} ${n}`, collapsed: folded.has(n),
    children: kids.map((x) => ({ id: `l-${x}`, label: x })),
  })),
});

const tree = {
  id: 'tree', title: 'Tree', group: 'Moving around', aka: ['Tree', 'Tree view', 'Outline'],
  init: () => ({ folded: new Set(['About']), said: tag.info('Nothing pressed yet') }),
  draw(p, view, folded, label = () => ({}), cols = p.cols) {
    p.y = new TreeDrawing(view.app.aesthetic, view.ctx.g).draw(p.s, treeData(folded), { x: p.x + 1, y: p.y, cols, label });
  },
  states: [
    ['Open and closed', 'Lines run on the cuts, a cell clear of each label. \u25be open, \u25b8 closed.', (p, k, view) => tree.draw(p, view, new Set(['About', 'Notes']))],
    ['Focus', 'The label under the keys is inverse.', (p, k, view) => tree.draw(p, view, new Set(['About', 'Notes']), (b) => (b.id === 'l-Tool' ? { cls: 'inv' } : {}))],
    ['Wider than its room', 'It keeps its gap and pans inside its own box: drag, swipe, or \u2190 \u2192 in focus. The count says which columns show.', (p, k, view) => tree.draw(p, view, new Set(), () => ({}), Math.min(p.cols - 2, 16))],
  ],
  tryit: 'Press \u25be or \u25b8 to fold; a leaf is a link.',
  live(p, k, s, view) {
    tree.draw(p, view, s.folded, (b) => (b.id.startsWith('f-') ? { cls: 'opt', attrs: pa('fold', b.id.slice(2), `role="button" aria-expanded="${!b.collapsed}"`) }
      : b.id.startsWith('l-') ? { cls: 'lnk', attrs: pa('leaf', b.id.slice(2), 'role="link"') } : {}));
    p.status(s.said);
  },
  act(s, a, v) {
    if (a === 'fold') { if (s.folded.has(v)) s.folded.delete(v); else s.folded.add(v); }
    if (a === 'leaf') s.said = tag.ok(`Would open ${v}`);
  },
};

const BLOCKS = [['Tiles', 'Drawing, tile size, density and seed.'], ['Line', 'Weight and line ends.'], ['Output', 'Tiles drawn, file size and time.']];

const blocks = {
  id: 'blocks', title: 'Open and closed blocks', group: 'Moving around', aka: ['Accordion', 'Collapsible section', 'Expander'],
  init: () => ({ shut: new Set(['Line']) }),
  draw(p, shut, { live = false, focus = null } = {}) {
    for (const [t, body] of BLOCKS) {
      const open = !shut.has(t);
      p.rule();
      p.line(esc(`${lexicon.disclosure(open)} ${t}`), { cls: `opt ${t === focus ? 'inv' : ''}`, attrs: live ? pa('block', t, `role="button" aria-expanded="${open}" ${nav('blocks')}`) : '' });
      if (open) p.text(body, { indent: 2 });
    }
  },
  states: [
    ['Open and closed', 'The whole title line opens and closes it. Several can be open.', (p) => blocks.draw(p, new Set(['Line']))],
    ['Focus', 'The title under the keys is inverse.', (p) => blocks.draw(p, new Set(['Line', 'Output']), { focus: 'Line' })],
  ],
  live(p, k, s) { blocks.draw(p, s.shut, { live: true }); },
  act(s, a, v) { if (a === 'block') { if (s.shut.has(v)) s.shut.delete(v); else s.shut.add(v); } },
};

const disclosure = {
  id: 'disclosure', title: 'Show more', group: 'Moving around', aka: ['Disclosure', 'Show more', 'Details'],
  init: () => ({ open: false }),
  TEXT: 'Arcs is drawn tile by tile: each tile holds two quarter circles, turned one of two ways by the seed.',
  MORE: 'Density leaves tiles out at random; weight sets the line in pixels; square ends stop the line at the tile edge.',
  states: [
    ['Closed', 'A line that says what more there is, after \u25b8.', (p) => { p.text(disclosure.TEXT); p.line(esc(`${lexicon.disclosure(false)} How the seed works`), { cls: 'opt' }); }],
    ['Open', '\u25be, and the rest under it.', (p) => { p.line(esc(`${lexicon.disclosure(true)} How the seed works`), { cls: 'opt' }); p.text(disclosure.MORE, { indent: 2 }); }],
  ],
  live(p, k, s) {
    p.text(disclosure.TEXT);
    p.line(esc(`${lexicon.disclosure(s.open)} How the seed works`), { cls: 'opt', attrs: pa('flip', '', `role="button" aria-expanded="${s.open}"`) });
    if (s.open) p.text(disclosure.MORE, { indent: 2 });
  },
  act(s, a) { if (a === 'flip') s.open = !s.open; },
};

const LOG = Array.from({ length: 24 }, (_, i) => `${String(i + 1).padStart(2, '0')} ${['Drew arcs', 'Saved weave', 'Opened notes', 'Sorted by size', 'Copied 2 lines', 'Printed nothing'][i % 6]}`);

/** A scroll area: a fixed window of rows and a scroll column whose inverse cells are the part in view. */
class ScrollDrawing {
  static draw(p, rows, top, n, { focus = false, live = false, x = 1, w = p.cols - 2 } = {}) {
    const y0 = p.y; const fits = rows.length <= n;
    const shown = Array.from({ length: n }, (_, i) => ` ${esc(textGrid.pad(rows[top + i] ?? '', w - 5))} `).join('\n');
    const box = live ? `data-scroll="log" tabindex="0" role="region" aria-label="Log, lines ${top + 1} to ${Math.min(rows.length, top + n)} of ${rows.length}"` : '';
    p.cell(x, y0, w - 3, n, { cls: focus ? 'inv' : '', attrs: box, html: shown });
    const a = Math.floor((top / rows.length) * n); const b = Math.max(a + 1, Math.ceil(((top + n) / rows.length) * n));
    for (let i = 0; i < n; i++) {
      const on = !fits && i >= a && i < b;
      p.cell(x + w - 3, y0 + i, 3, 1, { cls: `scr ${on ? 'inv' : ''}`, attrs: live ? `data-pa="track" data-pv="${i}" aria-hidden="true"` : '' });
    }
    p.s.vline(p.x + x + w - 3, y0, y0 + n);
    p.s.cuts.rect(p.x + x, y0, w, n);
    p.y = y0 + n;
    p.status(fits ? tag.info(`${rows.length} lines, all in view`) : tag.info(`Lines ${top + 1} to ${Math.min(rows.length, top + n)} of ${rows.length}`));
  }
}

const scroll = {
  id: 'scroll', title: 'Scroll area', group: 'Moving around', aka: ['Scroll area', 'Scroll bar', 'Scroll view'],
  init: () => ({ top: 6 }),
  N: 6,
  states: [
    ['At the top', 'The scroll column marks the part in view in whole inverse cells.', (p) => ScrollDrawing.draw(p, LOG, 0, 4)],
    ['Focus', 'The lines turn inverse while the keys scroll them.', (p) => ScrollDrawing.draw(p, LOG, 0, 4, { focus: true })],
    ['In the middle', 'The status line says which lines are in view.', (p) => ScrollDrawing.draw(p, LOG, 10, 4)],
    ['All in view', 'An empty column: nothing to scroll.', (p) => ScrollDrawing.draw(p, LOG.slice(0, 3), 0, 4)],
  ],
  tryit: 'Scroll with the wheel or a finger, press the column, or use Up, Down, Page Up and Page Down.',
  live(p, k, s) { ScrollDrawing.draw(p, LOG, s.top, scroll.N, { live: true }); },
  to(s, top) { s.top = Math.max(0, Math.min(LOG.length - scroll.N, top)); },
  act(s, a, v) { if (a === 'track') scroll.to(s, Math.round((Number(v) / scroll.N) * LOG.length - scroll.N / 2)); },
  key(s, e) {
    if (!e.target.closest?.('[data-scroll]')) return false;
    const d = { ArrowUp: -1, ArrowDown: 1, PageUp: -scroll.N, PageDown: scroll.N, Home: -99, End: 99 }[e.key];
    if (!d) return false;
    scroll.to(s, s.top + d);
    return { focus: '[data-scroll]' };
  },
  wheel(s, e) {
    if (!e.target.closest?.('[data-scroll],.scr')) return false;
    scroll.to(s, s.top + Math.sign(e.deltaY) * (Math.abs(e.deltaY) > 60 ? 3 : 1));
    return true;
  },
  down(s, e, view) {
    const box = e.target.closest('[data-scroll]');
    if (!box || e.pointerType === 'mouse') return false;
    const y0 = e.clientY; const t0 = s.top; const l = view.ctx.g.l;
    const move = (ev) => { scroll.to(s, t0 - Math.round((ev.clientY - y0) / l)); view.draw(); };
    const up = () => { removeEventListener('pointermove', move); removeEventListener('pointerup', up); };
    addEventListener('pointermove', move); addEventListener('pointerup', up);
    return true;
  },
};

const split = {
  id: 'split', title: 'Split panes', group: 'Moving around', aka: ['Split panes', 'Splitter', 'Resizable panes'],
  init: () => ({ at: 12, focus: false }),
  draw(p, at, { focus = false, live = false, shut = false } = {}) {
    const h = 5; const y0 = p.y; const w = p.cols - 2; const a = shut ? 0 : Math.max(6, Math.min(w - 6, at));
    const left = ['Works', 'Notes', 'About']; const right = textGrid.wrap('Notes on the grid: every size is whole cells, every line a cut.', w - a - 3);
    if (!shut) left.forEach((t, i) => p.cell(1, y0 + i, a, 1, { text: t }));
    right.slice(0, h).forEach((t, i) => p.cell(1 + a, y0 + i, w - a, 1, { text: t }));
    if (!shut) {
      p.cell(a, y0, 2, h, { cls: `scr ${focus ? 'inv' : ''}`, attrs: live ? `data-split="1" tabindex="0" role="separator" aria-orientation="vertical" aria-valuenow="${a}" aria-label="Pane size"` : '' });
      p.s.vline(p.x + 1 + a, y0, y0 + h);
    }
    p.s.cuts.rect(p.x + 1, y0, w, h);
    p.y = y0 + h;
  },
  states: [
    ['Default', 'Two panes share the width; the cut between them is the divider.', (p) => split.draw(p, 10)],
    ['Divider focus', 'Inverse around the divider while \u2190 \u2192 move it a cell.', (p) => split.draw(p, 10, { focus: true })],
    ['One pane', 'A pane taken down to nothing closes; the divider goes with it.', (p) => split.draw(p, 10, { shut: true })],
  ],
  tryit: 'Drag the divider, or focus it and use \u2190 \u2192.',
  live(p, k, s) {
    split.draw(p, s.at, { live: true });
    k.buttons([['Narrower', {}, pa('nudge', -2)], ['Wider', {}, pa('nudge', 2)]]);
    p.status(tag.info(`Left pane ${s.at} cells`));
  },
  act(s, a, v) { if (a === 'nudge') s.at += Number(v); },
  key(s, e) {
    if (!e.target.closest?.('[data-split]') || (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight')) return false;
    s.at += e.key === 'ArrowLeft' ? -1 : 1;
    return { focus: '[data-split]' };
  },
  down(s, e, view) {
    if (!e.target.closest('[data-split]')) return false;
    const x0 = e.clientX; const a0 = s.at; const c = view.ctx.g.c;
    const move = (ev) => { s.at = a0 + Math.round((ev.clientX - x0) / c); view.draw(); };
    const up = () => { removeEventListener('pointermove', move); removeEventListener('pointerup', up); };
    addEventListener('pointermove', move); addEventListener('pointerup', up);
    e.preventDefault();
    return true;
  },
};

const STEPS = ['Name', 'Drawing', 'Check', 'Done'];

const wizard = {
  id: 'wizard', title: 'Wizard', group: 'Moving around', aka: ['Wizard', 'Assistant', 'Stepper', 'Multi-step form'],
  init: () => ({ at: 0, name: '', drawing: 'arcs', tried: false }),
  frame(p, k, at, body, { live = false, error = null } = {}) {
    p.status(tag.info(`Step ${at + 1} of ${STEPS.length}: ${STEPS[at]}`));
    p.line(STEPS.map((t, i) => (i === at ? `<span class="inv" aria-current="step">${esc(t)}</span>` : i < at ? esc(t) : `<span class="dim">${esc(t)}</span>`)).join(' &gt; '));
    p.rule();
    body();
    if (error) p.status(tag.error(error));
    p.rule();
    const last = at === STEPS.length - 1;
    k.buttons([[glyphs.get('previous') + ' Back', { disabled: at === 0 || last }, live ? pa('back') : ''], [last ? 'Close' : `Next ${glyphs.get('next')}`, {}, live ? pa('next') : ''], ['Cancel', { disabled: last }, live ? pa('cancel') : '']]);
  },
  states: [
    ['First step', 'Where you are among the steps; Back is unavailable. Steps not reached are dim.', (p, k) => wizard.frame(p, k, 0, () => k.field('Name', ''))],
    ['Error', 'Next says what is missing and stays.', (p, k) => wizard.frame(p, k, 0, () => k.field('Name', '', { error: true }), { error: 'Write a name first' })],
    ['Middle', 'Back and Next both work; every step keeps the same frame.', (p, k) => wizard.frame(p, k, 1, () => k.mark('Arcs', { chosen: true }, '', { one: true }))],
    ['Last step', 'Says what was done; Close ends it.', (p, k) => wizard.frame(p, k, 3, () => p.status(tag.ok('Made "Arcs 03"')))],
  ],
  live(p, k, s) {
    const err = s.tried && s.at === 0 && !s.name.trim() ? 'Write a name first' : null;
    wizard.frame(p, k, s.at, () => {
      if (s.at === 0) k.field('Name', s.name, { error: Boolean(err) }, { input: 'name', hint: 'Name the work' });
      if (s.at === 1) for (const d of ['Arcs', 'Weave', 'Flow']) k.mark(d, { chosen: s.drawing === d.toLowerCase() }, pa('drawing', d.toLowerCase()), { one: true });
      if (s.at === 2) { p.text(`Name: ${s.name}`); p.text(`Drawing: ${s.drawing}`); }
      if (s.at === 3) p.status(tag.ok(`Made "${s.name}"`));
    }, { live: true, error: err });
  },
  input(s, name, v) { s.name = v; },
  act(s, a, v) {
    if (a === 'drawing') s.drawing = v;
    if (a === 'back') s.at = Math.max(0, s.at - 1);
    if (a === 'cancel') Object.assign(s, wizard.init());
    if (a === 'next') {
      if (s.at === STEPS.length - 1) { Object.assign(s, wizard.init()); return; }
      if (s.at === 0 && !s.name.trim()) { s.tried = true; return; }
      s.at += 1;
    }
  },
};

export const MOVING = [page, links, crumbs, tabs, pages, tree, blocks, disclosure, scroll, split, wizard];
