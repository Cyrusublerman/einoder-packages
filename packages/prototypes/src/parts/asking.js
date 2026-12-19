/**
 * Asking — boxes that ask or tell before going on: a dialog, a message box, a panel that leaves the
 * page usable, the save dialog, the about box and the help page.
 */
import { glyphs } from '@einoder/system/glyphs.js';
import { lexicon } from '@einoder/system/lexicon.js';
import { textGrid } from '@einoder/system/textgrid.js';
import { esc } from '../sheet.js';
import { Kit, pa, tag } from './kit.js';
import { FolderDrawing } from './typing.js';

/**
 * A framed box: an inverse title row (it has focus), a cut, the body, buttons at the bottom right.
 * buttons: [label, attrs, cls]; body(q, k) draws inside with its own inset.
 */
export class DialogDrawing {
  static draw(p, title, body, buttons, { w = Math.min(p.cols - 2, 48), x = 1, focus = true, close = null } = {}) {
    const y0 = p.y;
    const cf = close != null ? lexicon.button(glyphs.get('close')) : '';
    const cw = close != null ? textGrid.cells(cf) + 2 : 0;
    p.cell(x, y0, w - cw, 1, { cls: focus ? 'inv' : '', text: title });
    if (close != null) p.cell(x + w - cw, y0, cw, 1, { cls: `btn ${focus ? 'inv' : ''}`, attrs: close, html: esc(` ${cf} `) });
    p.s.hline(y0 + 1, p.x + x, p.x + x + w);
    const q = p.inner(x, w); q.y = y0 + 1;
    body(q, new Kit(q));
    if (buttons.length) q.buttons(buttons, { end: true });
    p.s.cuts.rect(p.x + x, y0, w, q.y - y0);
    p.y = q.y;
  }
}

const dialog = {
  id: 'dialog', title: 'Dialog', group: 'Asking', aka: ['Dialog', 'Modal dialog', 'Confirmation', 'Window over the page'],
  init: () => ({ open: false, said: null }),
  face(p, { live = false, open = false, focus = 'Cancel' } = {}) {
    p.buttons([['Delete\u2026', live ? pa('open') : '', open ? 'dim' : '']]);
    p.cell(0, p.y++, p.cols, 1, { cls: open ? 'dim' : '', text: 'arcs.art, 923 bytes, 12 Dec' });
    if (!open) return;
    p.y++;
    DialogDrawing.draw(p, 'Delete arcs.art?', (q) => q.text('This removes arcs.art from the gallery. You can\u2019t undo it.'), [
      ['Cancel', live ? pa('cancel') : '', focus === 'Cancel' ? 'inv' : ''], ['Delete', live ? pa('delete') : '', `fail ${focus === 'Delete' ? 'inv' : ''}`],
    ]);
  },
  states: [
    ['Open', 'Asks before an act. Its title is inverse: it has focus. While it is open the page behind is dim, unavailable.', (p) => dialog.face(p, { open: true, focus: null })],
    ['Focus on the safe answer', 'Focus starts on Cancel, so Enter can\u2019t destroy by habit.', (p) => dialog.face(p, { open: true })],
    ['Danger', 'The act that can\u2019t be undone is in the error colour and names the act, never just OK. With focus it is inverse in that colour.', (p) => dialog.face(p, { open: true, focus: 'Delete' })],
    ['Closed', 'Says what was done.', (p) => { dialog.face(p); p.status(tag.info('Kept arcs.art')); }],
  ],
  tryit: 'Delete…, then Tab between the answers; Esc is Cancel.',
  live(p, k, s) {
    dialog.face(p, { live: true, open: s.open, focus: null });
    if (s.said) { p.y++; p.status(s.said); }
  },
  act(s, a) {
    if (a === 'open') { s.open = true; s.said = null; return { focus: '[data-pa="cancel"]' }; }
    if (a === 'cancel' || a === 'delete') { s.open = false; s.said = a === 'delete' ? tag.ok('Deleted (not really)') : tag.info('Kept arcs.art'); return { focus: '[data-pa="open"]' }; }
  },
  key(s, e) {
    if (!s.open) return false;
    if (e.key === 'Escape') { s.open = false; s.said = tag.info('Kept arcs.art'); return { focus: '[data-pa="open"]' }; }
    if (e.key === 'Tab') { e.preventDefault(); const on = e.target.dataset?.pa === 'cancel' ? 'delete' : 'cancel'; return { focus: `[data-pa="${on}"]` }; }
    return false;
  },
};

const MSG = {
  info: ['Export finished', 'Eight works were saved to Works/Export.', [['Close']]],
  warn: ['Space is low', 'Only 6 MB is left. Large drawings may not save.', [['Free space\u2026'], ['Close']]],
  fail: ['Could not save', 'arcs.art was not saved: the disk is full. Your drawing is still open.', [['Close']]],
};

const message = {
  id: 'message', title: 'Message box', group: 'Asking', aka: ['Message box', 'Alert dialog', 'Information dialog'],
  init: () => ({ open: null }),
  draw(p, kind, live = false) {
    const [title, words, btns] = MSG[kind];
    // The message wraps under its tag rather than being cut (a message box says one whole thing).
    const say = (q) => {
      const lines = textGrid.wrap(words, q.cols - 2 - 7);
      q.status(lexicon.status(kind, lines[0]));
      for (const ln of lines.slice(1)) q.text(ln, { indent: 7 });
    };
    DialogDrawing.draw(p, title, say, btns.map(([b]) => [b, live ? pa('ok', b) : '', '']), { w: Math.min(p.cols - 2, 40) });
  },
  states: Object.keys(MSG).map((kind) => [MSG[kind][0], kind === 'info' ? 'Tells one thing and waits for Close. Its tag says what kind.' : kind === 'warn' ? 'A caution may offer the fix beside Close.' : 'A failure says what failed and what is safe.', (p) => message.draw(p, kind)]),
  live(p, k, s) {
    k.buttons(Object.keys(MSG).map((kind) => [MSG[kind][0], {}, pa('show', kind)]));
    if (s.open) { p.y++; message.draw(p, s.open, true); }
  },
  act(s, a, v) {
    if (a === 'show') { s.open = v; return { focus: '[data-pa="ok"]' }; }
    if (a === 'ok') { s.open = null; return { focus: '[data-pa="show"]' }; }
  },
  key(s, e) { if (e.key === 'Escape' && s.open) { s.open = null; return { focus: '[data-pa="show"]' }; } return false; },
};

const TEXT = 'Arcs draws quarter circles in each cell. Weave crosses them. Arcs and Weave share a seed.';

class FindDrawing {
  static draw(p, { q = 'arcs', at = 0, focus = true, live = false } = {}) {
    const words = TEXT.split(' ');
    const hits = words.map((w, i) => (q && w.toLowerCase().startsWith(q.toLowerCase()) ? i : -1)).filter((i) => i >= 0);
    DialogDrawing.draw(p, 'Find', (b, k) => {
      k.field('Find', q, {}, { input: live ? 'find' : null });
      b.buttons([['Previous', live ? pa('prev') : '', hits.length ? '' : 'dim'], ['Next', live ? pa('next') : '', hits.length ? '' : 'dim']], { right: q ? `${hits.length ? at + 1 : 0} of ${hits.length}` : null });
    }, [], { focus, close: live ? pa('close', '', 'aria-label="Close Find"') : '' });
    p.y++;
    const html = words.map((w, i) => (i === hits[at] ? `<span class="inv">${esc(w)}</span>` : hits.includes(i) ? `<b>${esc(w)}</b>` : esc(w)));
    const lines = []; let line = []; let n = 0;
    words.forEach((w, i) => { if (n + w.length + (n ? 1 : 0) > p.cols - 2) { lines.push(line.join(' ')); line = []; n = 0; } line.push(html[i]); n += w.length + (n ? 1 : 0); });
    lines.push(line.join(' '));
    for (const ln of lines) p.line(ln, { attrs: live ? 'tabindex="0" data-text' : '' });
    return hits.length;
  }
}

const find = {
  id: 'find', title: 'Panel beside the page', group: 'Asking', aka: ['Non-modal dialog', 'Find panel', 'Popover', 'Popup', 'Panel', 'Inspector panel', 'Modeless window'],
  init: () => ({ q: 'arcs', at: 0, focus: true, open: true }),
  states: [
    ['Focused', 'The page stays usable while it is open. Matches are bold; the current one is inverse.', (p) => FindDrawing.draw(p)],
    ['Not focused', 'With focus in the page its title is plain, so only one thing is ever inverse.', (p) => FindDrawing.draw(p, { focus: false, at: 1 })],
    ['No matches', 'Says 0 of 0; Next and Previous are dim.', (p) => FindDrawing.draw(p, { q: 'zz' })],
  ],
  tryit: 'Type in Find, then Next; press the text to move focus out.',
  live(p, k, s) {
    if (!s.open) { k.buttons([['Find\u2026', {}, pa('reopen')]]); p.text(TEXT); return; }
    s.hits = FindDrawing.draw(p, { q: s.q, at: s.at, focus: s.focus, live: true });
  },
  input(s, name, v) { s.q = v; s.at = 0; s.focus = true; },
  act(s, a) {
    s.focus = true;
    if (a === 'next' && s.hits) s.at = (s.at + 1) % s.hits;
    if (a === 'prev' && s.hits) s.at = (s.at + s.hits - 1) % s.hits;
    if (a === 'close') { s.open = false; return { focus: '[data-pa="reopen"]' }; }
    if (a === 'reopen') { s.open = true; return { focus: '[data-in="find"]' }; }
  },
  down(s, e) { const inText = Boolean(e.target.closest?.('[data-text]')); if (inText === s.focus) { s.focus = !inText; return true; } return false; },
};

const save = {
  id: 'save', title: 'Save dialog', group: 'Asking', aka: ['Save dialog', 'Files', 'Save as', 'File save', 'New folder'],
  init: () => ({ name: 'arcs-02', path: ['Home', 'Works'], fmt: 'Art', said: null, ask: false }),
  draw(p, s, live = false) {
    const ext = s.fmt === 'Art' ? '.art' : '.txt';
    DialogDrawing.draw(p, 'Save as', (q, k) => {
      k.field('Name', s.name, {}, { input: live ? 'name' : null });
      FolderDrawing.draw(q, k, s.path, { live });
      for (const f of ['Art', 'Text']) k.mark(`${f} (${f === 'Art' ? '.art' : '.txt'})`, { chosen: s.fmt === f }, live ? pa('fmt', f) : '', { one: true });
      q.buttons([['New folder\u2026', live ? pa('folder') : '']]);
      if (s.ask) q.status(tag.warn(`${s.name}${ext} exists. Replace it?`));
    }, s.ask ? [['Cancel', live ? pa('back') : ''], ['Replace', live ? pa('replace') : '', 'fail']] : [['Cancel', live ? pa('cancel') : ''], ['Save', live ? pa('save') : '']]);
  },
  states: [
    ['Open', 'Asks for a name first, with the name chosen; under it where it goes, then the format.', (p) => save.draw(p, save.init())],
    ['Name exists', 'Says so before overwriting; Replace is the danger act.', (p) => save.draw(p, { ...save.init(), name: 'arcs', ask: true })],
  ],
  tryit: 'Name it arcs to see the clash; open a folder to save there.',
  live(p, k, s) {
    save.draw(p, s, true);
    if (s.said) { p.y++; p.status(s.said); }
  },
  input(s, name, v) { s.name = v; s.ask = false; },
  act(s, a, v) {
    const ext = s.fmt === 'Art' ? '.art' : '.txt';
    if (a === 'fmt') s.fmt = v;
    if (a === 'into') s.path.push(v);
    if (a === 'up') s.path = s.path.slice(0, Number(v) + 1);
    if (a === 'file') { s.name = v.replace(/\.[a-z]+$/, ''); s.ask = false; }
    if (a === 'folder') s.said = tag.info('New folder would ask for a name');
    if (a === 'back') s.ask = false;
    if (a === 'cancel') s.said = tag.info('Not saved');
    if (a === 'save') {
      if (!s.name.trim()) { s.said = tag.error('Give it a name'); return; }
      const here = s.path[s.path.length - 1];
      if (['Works'].includes(here) && ['arcs', 'weave'].includes(s.name) && ext === '.art') { s.ask = true; return; }
      s.said = tag.ok(`Saved ${s.path.join('/')}/${s.name}${ext}`);
    }
    if (a === 'replace') { s.ask = false; s.said = tag.ok(`Replaced ${s.path.join('/')}/${s.name}${ext}`); }
  },
};

const about = {
  id: 'about', title: 'About box', group: 'Asking', aka: ['About box', 'About', 'Version information'],
  init: () => ({ open: true }),
  draw(p, live = false) {
    DialogDrawing.draw(p, 'About SiteBoy', (q) => {
      q.cell(0, q.y++, q.cols, 1, { text: 'SiteBoy 0.4' });
      q.text('One sizing system on a grid of letter cells.');
      q.rule();
      for (const [a, b] of [['Built', '18 Dec 2026'], ['Font', 'Fira Mono'], ['Size', '58 KB']]) q.cell(0, q.y++, q.cols, 1, { text: Kit.split(a, b, q.cols).trim() });
      q.cell(0, q.y, q.cols, 1, { html: ` <span class="lnk">einoder.net</span>` }); q.y++;
    }, [['Copy details', live ? pa('copy') : ''], ['Close', live ? pa('ok') : '']], { w: Math.min(p.cols - 2, 36) });
  },
  states: [['Open', 'Name and version first, what it is in a line, the facts as label and value, then Close.', (p) => about.draw(p)]],
  live(p, k, s) {
    if (s.open) about.draw(p, true); else k.buttons([['About SiteBoy', {}, pa('show')]]);
    if (s.said) { p.y++; p.status(s.said); }
  },
  act(s, a) {
    if (a === 'ok') s.open = false;
    if (a === 'show') s.open = true;
    if (a === 'copy') s.said = tag.ok('Copied: SiteBoy 0.4, 18 Dec 2026');
  },
};

const TOPICS = [['Start', 'Choosing a drawing, its seed and its size.'], ['Saving', 'Save keeps the file; Save as asks for a new name first.'], ['Keys', 'Every act with a key shows it at the right of its row.'], ['Marks', '[x] many chosen, (*) one chosen, \u25b8 closed, \u25be open, \u2026 asks for more.']];
const KEYS = [['Moving', [['Next part', 'Tab'], ['Open', 'Enter'], ['Back', 'Esc']]], ['Files', [['Save', 'Ctrl+S'], ['Open', 'Ctrl+O']]]];

const helpPage = {
  id: 'helppage', title: 'Help page', group: 'Asking', aka: ['Help', 'Help page', 'Documentation', 'Manual', 'Keyboard shortcut list'],
  init: () => ({ q: '', open: 'Start' }),
  draw(p, k, s, live = false) {
    k.field('Search', s.q, {}, { input: live ? 'q' : null, hint: 'Search help' });
    p.y++;
    const hits = TOPICS.filter(([t, d]) => !s.q || `${t} ${d}`.toLowerCase().includes(s.q.toLowerCase()));
    if (!hits.length) p.status(tag.info(`No help for "${s.q}"`));
    for (const [t, d] of hits) {
      const open = s.open === t;
      p.line(esc(`${lexicon.disclosure(open)} ${t}`), { cls: 'opt', attrs: live ? pa('topic', t, `aria-expanded="${open}" data-nav="topics"`) : '' });
      if (open) p.text(d, { indent: 2 });
    }
    p.rule();
    for (const [group, rows] of KEYS) {
      p.cell(0, p.y++, p.cols, 1, { text: group });
      for (const [a, b] of rows) p.cell(0, p.y++, p.cols, 1, { text: Kit.split(a, b, p.cols).trim() });
    }
  },
  states: [
    ['Topics', 'A search, topics that open in place, then the keys grouped by what they do.', (p, k) => helpPage.draw(p, k, helpPage.init())],
    ['Searching', 'Only the topics with the words stay.', (p, k) => helpPage.draw(p, k, { q: 'save', open: 'Saving' })],
  ],
  live(p, k, s) { helpPage.draw(p, k, s, true); },
  input(s, name, v) { s.q = v; },
  act(s, a, v) { if (a === 'topic') s.open = s.open === v ? null : v; },
};

export const ASKING = [dialog, message, find, save, about, helpPage];
