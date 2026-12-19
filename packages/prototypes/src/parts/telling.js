/**
 * Telling — how the system says what happened: notices in the status line (no floating toasts),
 * an alert in the page, and pages for when a page can't be shown.
 */
import { glyphs } from '@einoder/system/glyphs.js';
import { lexicon } from '@einoder/system/lexicon.js';
import { textGrid } from '@einoder/system/textgrid.js';
import { esc } from '../sheet.js';
import { Kit, pa, tag } from './kit.js';

const TAGS = { ok: 'ok', info: '', warn: 'warn', fail: 'fail', busy: '' };

/** A notice line: tag in its colour, words, an optional button at the right. */
const notice = (p, kind, words, { button = null, live = '' } = {}) => {
  const t = lexicon.status(kind);
  const face = button ? lexicon.button(button) : '';
  const bw = button ? textGrid.cells(face) + 2 : 0;
  // Words that don't fit beside the tag and the act wrap under the words, never cut (LA027).
  const [first = '', ...more] = textGrid.wrap(words, p.cols - bw - 9);
  const rest = more.length ? textGrid.wrap(more.join(' '), p.cols - 9) : [];
  p.cell(0, p.y, p.cols - bw, 1, { html: ` <span class="${TAGS[kind]}">${esc(t)}</span>${esc(` ${first}`)}` });
  if (button) p.cell(p.cols - bw, p.y, bw, 1, { cls: 'btn', attrs: live, html: esc(` ${face} `) });
  p.y++;
  for (const ln of rest) p.cell(0, p.y++, p.cols, 1, { text: `${' '.repeat(7)}${ln}` });
};

const notices = {
  id: 'notices', title: 'Notices', group: 'Telling', aka: ['Notification', 'Toast', 'Snackbar', 'Notification centre'],
  init: () => ({ log: [], n: 0 }),
  states: [
    ['A notice', 'Notices land in the status line at the bottom, never float over the page, and stay until the next one.', (p) => { p.rule(); notice(p, 'ok', 'Saved arcs.art'); }],
    ['With an act', 'One act may sit at the right, such as [ Undo ].', (p) => { p.rule(); notice(p, 'info', 'Deleted grid.txt', { button: 'Undo' }); }],
    ['Needs you', 'A warning or failure stays until read, and says what to do.', (p) => { p.rule(); notice(p, 'fail', 'Not sent: no connection', { button: 'Try again' }); }],
    ['Earlier notices', 'The list of what was said, newest first, so nothing missed is lost.', (p, k) => k.list([
      { html: ` <span class="fail">[FAIL]</span> Not sent: no connection` }, { html: ` <span class="ok">[ OK ]</span> Saved arcs.art` }, { html: ` [INFO] Deleted grid.txt` },
    ], { title: 'Notices, newest first' })],
  ],
  tryit: 'Make a few notices; Undo puts the deleted line back.',
  live(p, k, s) {
    k.buttons([['Save', {}, pa('say', 'save')], ['Delete a line', {}, pa('say', 'del')], ['Send', {}, pa('say', 'send')]]);
    p.y++;
    if (s.log.length) k.list(s.log.slice(0, 4).map((l) => ({ html: ` <span class="${TAGS[l.kind]}">${esc(lexicon.status(l.kind))}</span>${esc(` ${l.words}`)}` })), { title: 'Notices, newest first', more: Math.max(0, s.log.length - 4) });
    else p.text(`Lines: ${s.lines ?? 5}`);
    p.y++;
    p.rule();
    const last = s.log[0];
    if (!last) notice(p, 'info', 'Ready');
    else notice(p, last.kind, last.words, last.undo ? { button: 'Undo', live: pa('undo') } : last.kind === 'fail' ? { button: 'Try again', live: pa('say', 'send') } : {});
  },
  act(s, a, v) {
    s.lines ??= 5;
    if (a === 'undo') { s.lines += 1; s.log.unshift({ kind: 'ok', words: 'Line put back' }); return; }
    if (v === 'save') s.log.unshift({ kind: 'ok', words: `Saved (${++s.n})` });
    if (v === 'del') { if (s.lines > 0) { s.lines -= 1; s.log.unshift({ kind: 'info', words: `Deleted a line, ${s.lines} left`, undo: true }); } }
    if (v === 'send') s.log.unshift({ kind: 'fail', words: 'Not sent: no connection' });
  },
};

/** An alert inside the page: framed, its tag first, an act and a way to dismiss it. */
class AlertDrawing {
  static draw(p, kind, words, { act = null, live = false } = {}) {
    const x = 1; const w = p.cols - 2; const close = lexicon.button(glyphs.get('close'));
    const cw = textGrid.cells(close) + 2;
    const lines = textGrid.wrap(words, w - cw - 9);
    const y0 = p.y;
    lines.forEach((ln, i) => {
      p.cell(x, p.y, w - cw, 1, { html: i ? esc(textGrid.pad(`        ${ln}`, w - cw - 1).padStart(w - cw)) : ` <span class="${TAGS[kind]}">${esc(lexicon.status(kind))}</span> ${esc(ln)}` });
      p.y++;
    });
    p.cell(x + w - cw, y0, cw, 1, { cls: 'btn', attrs: live ? pa('dismiss', '', 'aria-label="Dismiss"') : '', html: esc(` ${close} `) });
    if (act) { const q = p.inner(x + 8, w - 8); q.y = p.y; q.buttons([[act, live ? pa('act') : '']]); p.y = q.y; }
    p.s.cuts.rect(p.x + x, y0, w, p.y - y0);
  }
}

const alert = {
  id: 'alert', title: 'Alert', group: 'Telling', aka: ['Alert', 'Banner', 'Callout', 'Inline message'],
  init: () => ({ shown: true, fixed: false }),
  states: [
    ['Information', 'In the page, framed, at the top of what it is about.', (p) => AlertDrawing.draw(p, 'info', 'Two works were added today.')],
    ['Warning', 'Says what may go wrong and offers the fix.', (p) => AlertDrawing.draw(p, 'warn', 'Space is low: 6 MB left.', { act: 'Free space…' })],
    ['Failure', 'Says what failed and what to do.', (p) => AlertDrawing.draw(p, 'fail', 'The last save failed, so the copy on disk is from 10:12.', { act: 'Save again' })],
    ['Dismissed', 'Gone when dismissed; the status line keeps a record.', (p) => { p.rule(); p.status(tag.info('Alert dismissed')); }],
  ],
  live(p, k, s) {
    if (s.shown && !s.fixed) AlertDrawing.draw(p, 'warn', 'Space is low: 6 MB left.', { act: 'Free space…', live: true });
    else if (s.shown) AlertDrawing.draw(p, 'ok', 'Freed 40 MB.', { live: true });
    else k.buttons([['Show the alert again', {}, pa('again')]]);
  },
  act(s, a) {
    if (a === 'dismiss') s.shown = false;
    if (a === 'act') s.fixed = true;
    if (a === 'again') { s.shown = true; s.fixed = false; }
  },
};

const ERRORS = {
  missing: ['Not found', 'There is no page at /works/arcs-09.', 'It may have moved; the index lists every work.', 'Go to the index'],
  offline: ['No connection', 'The page could not be fetched.', 'What you had open is still here. Try again when connected.', 'Try again'],
  server: ['Server error', 'The server failed while making this page.', 'It is not your doing. Try again in a minute; if it keeps failing, write to the address on the About page.', 'Try again'],
};

class ErrorDrawing {
  static draw(p, kind, { live = false } = {}) {
    const [title, what, todo, act] = ERRORS[kind];
    p.cell(0, p.y++, p.cols, 1, { html: ` <span class="fail">[FAIL]</span> ${esc(title)}` });
    p.text(what);
    p.text(todo);
    p.buttons([[act, live ? pa('go', kind) : '']]);
  }
}

const errors = {
  id: 'errors', title: 'Error page', group: 'Telling', aka: ['Error page', '404 page', 'Offline page'],
  init: () => ({ kind: 'missing', said: null }),
  states: Object.keys(ERRORS).map((kind) => [ERRORS[kind][0], 'What happened in plain words, then what to do, then the one act.', (p) => ErrorDrawing.draw(p, kind)]),
  live(p, k, s) {
    for (const kind of Object.keys(ERRORS)) k.mark(ERRORS[kind][0], { chosen: s.kind === kind }, pa('kind', kind), { one: true });
    p.rule();
    ErrorDrawing.draw(p, s.kind, { live: true });
    if (s.said) p.status(s.said);
  },
  act(s, a, v) {
    if (a === 'kind') { s.kind = v; s.said = null; }
    if (a === 'go') s.said = v === 'missing' ? tag.info('Would open the index') : tag.busy('Trying again');
  },
};

export const TELLING = [notices, alert, errors];
