/**
 * Typing — parts that take words and numbers: fields, passwords, text areas, number steppers,
 * search, auto-complete, a form that checks itself, and a file picker.
 */
import { lexicon } from '@einoder/system/lexicon.js';
import { textGrid } from '@einoder/system/textgrid.js';
import { esc } from '../sheet.js';
import { Kit, pa, tag } from './kit.js';

const nav = (group) => `data-nav="${group}"`;

const fields = {
  id: 'fields', title: 'Text field', group: 'Typing', aka: ['Text field', 'Text box', 'Input', 'Label'],
  specs: [
    { type: 'text', key: 'title-empty', label: 'Title', value: '' },
    { type: 'text', key: 'title', label: 'Title', value: 'Arcs 01' },
  ],
  states: [
    ['Empty', 'Dim underscores mark the room to type in.', (p, k) => k.field('Title', '')],
    ['Filled', 'The value, with a cell clear of each edge.', (p, k) => k.field('Title', 'Arcs 01')],
    ['Focus', 'Inverse while you type in it.', (p, k) => k.field('Title', 'Arcs 01', { focus: true })],
    ['Too long', 'Text cut to fit ends in ~; all of it shows while you type.', (p, k) => k.field('Title', 'Arcs 01, the first of the long series drawn in 2019')],
    ['Unavailable', 'Dim, label and value.', (p, k) => k.field('Title', 'Arcs 01', { disabled: true })],
    ['Error', 'The value in the error colour, and why under it.', (p, k) => { k.field('Title', 'Arcs/01', { error: true }); p.status(tag.fail('A title can\u2019t have /')); }],
  ],
  live(p) { p.control('title-empty'); p.control('title'); },
};

const password = {
  id: 'password', title: 'Password field', group: 'Typing', aka: ['Password field', 'Secure text field'],
  init: () => ({ v: '', shown: false }),
  states: [
    ['Hidden', 'Each letter shows as *.', (p, k) => k.field('Password', 'secret12', {}, { mask: true })],
    ['Shown', '[ Hide ] puts the stars back. The button says what it does.', (p, k) => { k.field('Password', 'secret12'); k.buttons([['Hide']]); }],
    ['Focus', 'Inverse while you type.', (p, k) => k.field('Password', 'secret12', { focus: true }, { mask: true })],
    ['Caps Lock', 'A caution while Caps Lock is on.', (p, k) => { k.field('Password', 'SECRET', {}, { mask: true }); p.status(tag.warn('Caps Lock is on')); }],
    ['Error', 'Why it can\u2019t be used.', (p, k) => { k.field('Password', 'abc', { error: true }, { mask: true }); p.status(tag.fail('Use 8 letters or more')); }],
  ],
  live(p, k, s) {
    k.field('Password', s.v, {}, { input: 'pw', mask: !s.shown });
    k.buttons([[s.shown ? 'Hide' : 'Show', {}, pa('show')]]);
    p.status(!s.v ? tag.info('Use 8 letters or more') : s.v.length < 8 ? tag.fail(`Use 8 letters or more (${s.v.length} now)`) : tag.ok('Long enough'));
  },
  input(s, name, v) { s.v = v; },
  act(s, a) { if (a === 'show') s.shown = !s.shown; },
};

/** A text area: lines of words wrapped on the grid, a real text area over them while typing. */
class AreaDrawing {
  static draw(p, label, value, st = {}, { rows = 3, input = null } = {}) {
    p.cell(0, p.y, p.cols, 1, { cls: st.disabled ? 'dim' : '', text: label });
    p.y++;
    const w = p.cols - 2; const lines = textGrid.wrap(value, w - 2);
    const shown = value ? lines.slice(0, rows).map((ln) => esc(textGrid.pad(ln, w - 2))) : [`<span class="dim">${'_'.repeat(w - 2)}</span>`];
    const el = input && !st.disabled ? `<textarea data-in="${esc(input)}" aria-label="${esc(label)}" spellcheck="false">${esc(value)}</textarea>` : '';
    p.cell(1, p.y, w, rows, { cls: `fld area ${Kit.cls(st)}`, html: `${shown.map((ln) => ` ${ln}`).join('\n')}${el}` });
    p.s.cuts.rect(p.x + 1, p.y, w, rows);
    p.y += rows;
    return lines.length;
  }
}

const area = {
  id: 'area', title: 'Text area', group: 'Typing', aka: ['Text area', 'Multi-line text field', 'Text view'],
  init: () => ({ v: 'Drawn on a cell grid with one line weight.' }),
  MAX: 120,
  states: [
    ['Empty', 'A box of lines; dim underscores on the first.', (p) => AreaDrawing.draw(p, 'Notes', '')],
    ['Filled', 'Words wrap at the box, a cell clear of each side.', (p) => AreaDrawing.draw(p, 'Notes', 'Drawn on a cell grid with one line weight, Fira Mono, black ground.')],
    ['Focus', 'Inverse while you type.', (p) => AreaDrawing.draw(p, 'Notes', 'Drawn on a cell grid.', { focus: true })],
    ['Unavailable', 'Dim.', (p) => AreaDrawing.draw(p, 'Notes', 'Drawn on a cell grid.', { disabled: true })],
    ['Too long', 'The count turns to an error past the limit.', (p) => { AreaDrawing.draw(p, 'Notes', 'Drawn on a cell grid.', { error: true }); p.status(tag.fail('140 of 120 letters: take 20 out')); }],
  ],
  live(p, k, s) {
    AreaDrawing.draw(p, 'Notes', s.v, {}, { rows: 4, input: 'notes' });
    const n = [...s.v].length;
    p.status(n > area.MAX ? tag.fail(`${n} of ${area.MAX} letters: take ${n - area.MAX} out`) : tag.info(`${n} of ${area.MAX} letters`));
  },
  input(s, name, v) { s.v = v; },
};

/** A number with [ - ] [ + ] beside it and its unit after. */
class NumberDrawing {
  static draw(p, label, v, st = {}, { unit = '', min = -Infinity, max = Infinity, live = null } = {}) {
    const k = new Kit(p); const lw = k.labelWidth(label);
    const uw = unit ? textGrid.cells(unit) + 2 : 0; const bw = 6;
    const fw = p.cols - lw - 2 * bw - uw;
    p.cell(0, p.y, lw, 1, { cls: st.disabled ? 'dim' : '', text: label });
    p.cell(lw, p.y, fw, 1, { cls: `fld ${Kit.cls(st)}`, html: ` ${esc(textGrid.pad(String(v), fw - 2, 'right'))} ${live ? `<input data-in="${live.name}" inputmode="numeric" value="${esc(v)}" aria-label="${esc(label)}">` : ''}` });
    const btn = (x, g, can, act) => p.cell(x, p.y, bw, 1, { cls: `btn ${st.disabled || !can ? 'dim' : ''}`, attrs: live ? (st.disabled || !can ? 'aria-disabled="true"' : pa('step', act, `aria-label="${act > 0 ? 'More' : 'Less'}"`)) : '', html: esc(` ${lexicon.button(g)}`) });
    btn(lw + fw, '-', v > min, -1); btn(lw + fw + bw, '+', v < max, 1);
    if (unit) p.cell(p.cols - uw, p.y, uw, 1, { cls: st.disabled ? 'dim' : '', text: unit });
    p.y++;
  }
}

const steppers = {
  id: 'steppers', title: 'Number and steppers', group: 'Typing', aka: ['Spin box', 'Stepper', 'Number field'],
  init: () => ({ v: 4, text: null }),
  states: [
    ['Default', 'A number you can type; [ - ] [ + ] step it; the unit after it.', (p) => NumberDrawing.draw(p, 'Tile', 4, {}, { unit: '\u00d75c', min: 1, max: 8 })],
    ['At the end', 'The button that would pass the end is unavailable.', (p) => NumberDrawing.draw(p, 'Tile', 8, {}, { unit: '\u00d75c', min: 1, max: 8 })],
    ['Focus', 'The number is inverse while you type; Up and Down step it.', (p) => NumberDrawing.draw(p, 'Tile', 4, { focus: true }, { unit: '\u00d75c', min: 1, max: 8 })],
    ['Unavailable', 'Number and buttons dim together.', (p) => NumberDrawing.draw(p, 'Tile', 4, { disabled: true }, { unit: '\u00d75c', min: 1, max: 8 })],
    ['Error', 'A typed number out of range is said under it.', (p) => { NumberDrawing.draw(p, 'Tile', 12, { error: true }, { unit: '\u00d75c', min: 1, max: 8 }); p.status(tag.fail('Tile is 1 to 8')); }],
  ],
  live(p, k, s) {
    NumberDrawing.draw(p, 'Tile', s.text ?? s.v, { error: s.text != null }, { unit: '\u00d75c', min: 1, max: 8, live: { name: 'tile' } });
    p.status(s.text != null ? tag.fail('Tile is 1 to 8') : tag.ok(`Tile ${s.v}, width ${s.v * 5} letters`));
  },
  input(s, name, v) { const n = Number(v); if (Number.isInteger(n) && n >= 1 && n <= 8) { s.v = n; s.text = null; } else s.text = v; },
  act(s, a, v) { if (a === 'step') { s.v = Math.min(8, Math.max(1, s.v + Number(v))); s.text = null; } },
  key(s, e) {
    if (!e.target.matches?.('[data-in="tile"]') || (e.key !== 'ArrowUp' && e.key !== 'ArrowDown')) return false;
    s.v = Math.min(8, Math.max(1, s.v + (e.key === 'ArrowUp' ? 1 : -1))); s.text = null;
    return { focus: '[data-in="tile"]' };
  },
};

const PAGES = ['Arcs, 2019', 'Weave, 2021', 'Moire, 2023', 'Flow, 2026', 'Halftone, 2024', 'Diagonals, 2020', 'Notes on the grid', 'Contact', 'About the site', 'Lexicon of marks'];

/** Matched letters bold (look here), the rest plain. */
export const marked = (text, q) => {
  const at = q ? text.toLowerCase().indexOf(q.toLowerCase()) : -1;
  return at < 0 ? esc(text) : `${esc(text.slice(0, at))}<b>${esc(text.slice(at, at + q.length))}</b>${esc(text.slice(at + q.length))}`;
};

const search = {
  id: 'search', title: 'Search with results', group: 'Typing', aka: ['Search field', 'Search with results', 'Filter'],
  init: () => ({ q: 'ar', busy: false }),
  results(p, k, q, live = false) {
    const hits = PAGES.filter((t) => t.toLowerCase().includes(q.toLowerCase()));
    if (!hits.length) { p.status(tag.info(`Nothing has "${q}". Try fewer letters.`)); return; }
    p.status(tag.info(`${hits.length} found`));
    k.list(hits.map((t) => ({ html: ` ${marked(t, q)}`, cls: 'lnk', attrs: live ? pa('go', t, `role="link" ${nav('hits')}`) : '' })));
  },
  states: [
    ['Empty', 'A field and its button.', (p, k) => { k.field('Search', ''); }],
    ['Results', 'A count, then each result; bold marks what matched.', (p, k) => { k.field('Search', 'ar'); search.results(p, k, 'ar'); }],
    ['Focus', 'Inverse while you type.', (p, k) => k.field('Search', 'ar', { focus: true })],
    ['Busy', 'While it looks.', (p, k) => { k.field('Search', 'ar'); p.status(tag.busy('Looking')); }],
    ['Nothing found', 'Says so and what to try.', (p, k) => { k.field('Search', 'zz'); search.results(p, k, 'zz'); }],
  ],
  tryit: 'Results follow each letter you type.',
  live(p, k, s) {
    k.field('Search', s.q, {}, { input: 'q', hint: 'Type to search' });
    if (s.q) search.results(p, k, s.q, true); else p.status(tag.info(`${PAGES.length} pages`));
    if (s.said) p.status(s.said);
  },
  input(s, name, v) { s.q = v; s.said = null; },
  act(s, a, v) { if (a === 'go') s.said = tag.ok(`Would open ${v}`); },
};

const PAST = ['arcs.art', 'arcs-02.art', 'archive.txt', 'weave.art', 'notes.txt'];

const autocomplete = {
  id: 'autocomplete', title: 'Auto-complete', group: 'Typing', aka: ['Autocomplete', 'Auto-complete', 'Suggestions'],
  init: () => ({ v: 'ar', at: 0 }),
  offers(v) { return v ? PAST.filter((x) => x.startsWith(v) && x !== v) : []; },
  states: [
    ['Typing', 'What you typed before that starts the same is offered under it.', (p, k) => { k.field('File', 'ar', { focus: true }); k.list(autocomplete.offers('ar').map((x) => ({ html: ` ${marked(x, 'ar')}`, cls: 'opt' }))); }],
    ['Offer focus', 'Down moves into the offers; the one under the keys is inverse.', (p, k) => { k.field('File', 'ar'); k.list(autocomplete.offers('ar').map((x, i) => ({ html: ` ${marked(x, 'ar')}`, cls: `opt ${i === 1 ? 'inv' : ''}` }))); }],
    ['Taken', 'Tab, Enter or a press takes the offer.', (p, k) => k.field('File', 'arcs-02.art')],
    ['No offers', 'Nothing under it: you type it all.', (p, k) => k.field('File', 'zebra')],
  ],
  live(p, k, s) {
    k.field('File', s.v, {}, { input: 'f', hint: 'Type a file name' });
    const offers = autocomplete.offers(s.v);
    if (offers.length) k.list(offers.map((x) => ({ html: ` ${marked(x, s.v)}`, cls: 'opt', attrs: pa('take', x, `role="option" ${nav('offers')}`) })));
    p.status(offers.length ? tag.info(`${offers.length} offered`) : tag.info('Nothing to offer'));
  },
  input(s, name, v) { s.v = v; },
  act(s, a, v) { if (a === 'take') s.v = v; },
  key(s, e) {
    if (!e.target.matches?.('[data-in="f"]')) return false;
    const offers = autocomplete.offers(s.v);
    if (e.key === 'Tab' && offers.length) { s.v = offers[0]; return { focus: '[data-in="f"]' }; }
    if (e.key === 'ArrowDown' && offers.length) return { focus: '[data-pa="take"]' };
    return false;
  },
};

const form = {
  id: 'form', title: 'Form and its errors', group: 'Typing', aka: ['Form', 'Inline validation', 'Error summary'],
  init: () => ({ name: '', email: 'ali@', year: '2031', sent: false, tried: false }),
  check(s) {
    const out = {};
    if (!s.name.trim()) out.name = 'Write your name';
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(s.email)) out.email = 'Write an email like a@b.au';
    if (!/^\d{4}$/.test(s.year) || Number(s.year) < 1990 || Number(s.year) > 2026) out.year = 'A year from 1990 to 2026';
    return out;
  },
  draw(p, k, s, live) {
    const errs = s.tried ? form.check(s) : {};
    const n = Object.keys(errs).length;
    if (n) p.status(tag.fail(`${n} ${n === 1 ? 'field needs' : 'fields need'} a fix`));
    for (const [key, label] of [['name', 'Name'], ['email', 'Email'], ['year', 'Year']]) {
      k.field(label, s[key], { error: Boolean(errs[key]) }, { input: live ? key : null });
      if (errs[key]) p.status(tag.fail(errs[key]));
    }
    k.buttons([['Send', {}, live ? pa('send') : '']]);
    if (s.sent) p.status(tag.ok('Sent'));
  },
  states: [
    ['Fresh', 'Nothing is marked before you send.', (p, k) => form.draw(p, k, { name: '', email: '', year: '', tried: false }, false)],
    ['Errors', 'On Send: a count on top, each fix under its field.', (p, k) => form.draw(p, k, { name: '', email: 'ali@', year: '2031', tried: true }, false)],
    ['Sent', 'When every field is right.', (p, k) => form.draw(p, k, { name: 'Ali', email: 'ali@site.au', year: '2019', tried: true, sent: true }, false)],
  ],
  tryit: 'Send it, then fix each field. Errors clear as you fix them.',
  live(p, k, s) { form.draw(p, k, s, true); },
  input(s, name, v) { s[name] = v; s.sent = false; },
  act(s, a) { if (a === 'send') { s.tried = true; s.sent = !Object.keys(form.check(s)).length; } },
};

const DISK = {
  Home: ['Works', 'Notes'],
  Works: ['arcs.art', 'weave.art', 'flow.art'],
  Notes: ['grid.txt', 'lexicon.txt'],
};

/** The open dialog inside a file picker: path line, filter line, folder rows and file rows. */
export class FolderDrawing {
  static draw(p, k, path, { cursor = null, live = false } = {}) {
    const here = path[path.length - 1];
    const crumbs = path.map((f, i) => (i === path.length - 1 ? `<span class="inv" aria-current="page">${esc(f)}</span>` : `<span class="lnk" ${live ? pa('up', i, 'role="link"') : ''}>${esc(f)}</span>`)).join(' &gt; ');
    p.line(crumbs);
    p.line(esc('Showing: Art, Text'));
    k.list((DISK[here] ?? []).map((name) => {
      const folder = Boolean(DISK[name]);
      return Kit.row(folder ? `${lexicon.disclosure(false)} ${name}` : `  ${name}`, { focus: name === cursor }, live ? pa(folder ? 'into' : 'file', name, nav('files')) : '');
    }));
  }
}

const file = {
  id: 'file', title: 'File picker', group: 'Typing', aka: ['File picker', 'File input', 'Open dialog', 'Browse'],
  init: () => ({ file: null, open: false, path: ['Home'] }),
  face(p, k, name, st = {}, live = false) {
    const b = lexicon.button('Browse', { more: true }); const bw = textGrid.cells(b) + 2;
    k.field('File', name ?? '', st, { w: p.cols - bw, hint: 'No file chosen' });
    p.y--;
    p.cell(p.cols - bw, p.y, bw, 1, { cls: `btn ${st.disabled ? 'dim' : ''}`, attrs: live ? pa('browse', '', 'role="button"') : '', html: esc(` ${b}`) });
    p.y++;
  },
  states: [
    ['Empty', 'Says no file is chosen; [ Browse\u2026 ] asks for one.', (p, k) => file.face(p, k, null)],
    ['Open', 'The folder path as links, what it shows, then folders \u25b8 and files.', (p, k) => { file.face(p, k, null); FolderDrawing.draw(p, k, ['Home', 'Works'], { cursor: 'weave.art' }); }],
    ['Chosen', 'The file\u2019s name in the field.', (p, k) => file.face(p, k, 'weave.art')],
    ['Unavailable', 'Dim, field and button.', (p, k) => file.face(p, k, null, { disabled: true })],
    ['Error', 'A file it can\u2019t open is said under it.', (p, k) => { file.face(p, k, 'photo.heic', { error: true }); p.status(tag.fail('Choose an Art or Text file')); }],
  ],
  tryit: 'Browse, open a folder, choose a file. The path goes back up.',
  live(p, k, s) {
    file.face(p, k, s.file, {}, true);
    if (s.open) FolderDrawing.draw(p, k, s.path, { live: true });
    p.status(s.file ? tag.ok(`Chosen: ${s.path.join('/')}/${s.file}`) : tag.info('No file chosen'));
  },
  act(s, a, v) {
    if (a === 'browse') s.open = !s.open;
    if (a === 'into') s.path.push(v);
    if (a === 'up') s.path = s.path.slice(0, Number(v) + 1);
    if (a === 'file') { s.file = v; s.open = false; }
  },
};

export const TYPING = [fields, password, area, steppers, search, autocomplete, form, file];
