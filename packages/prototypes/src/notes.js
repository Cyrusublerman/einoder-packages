/**
 * NotesView — what the build showed: where the system held, where it broke and the call made,
 * and the live measurements of this page on this device (grid, font, model audit, weight, steps).
 */
import { textGrid } from '@einoder/system/textgrid.js';
import { lexicon } from '@einoder/system/lexicon.js';
import { Dom, esc } from './dom.js';

export const HELD = [
  'One unit runs everything. F comes from the screen width (the frame is a whole multiple of 12 letters), and every box on all four pages is whole letters wide and whole lines tall. The footer tag measures this on your phone, not just in the model.',
  'The lexicon covered every control the three prototypes needed: tabs, open and closed blocks, a drop-down, one-of-a-set, any-number, step buttons, status tags, undo with no confirm, autosave with no Save button.',
  'The text-mode desktop needed no new rule. Box-drawing lines join at the line height, double line = window with focus, inverse = cursor row. That is the porting test for a Linux desktop or terminal.',
  'Letter and line are 2 to 5, so a tile of 5 letters is exactly 2 lines. Every drawing uses that tile, so the art sits on the same grid as the text.',
  'Fewest steps: every section is one press from the tabs, every work one press from the grid, and a folded series takes one more.',
];

export const BROKE = [
  ['Tree too wide on a phone', 'SiteBoy\u2019s 6-letter rail gap pushes a three-level tree past 48 letters. The gap now shrinks (6 down to 1) until the tree fits, before anything is cut.'],
  ['Square images', 'A square is whole letters by whole lines only when the width is a multiple of 5. Images take the nearest whole line and the art is drawn to that exact box.'],
  ['No mark for \u201cyou can type here\u201d', 'Underline already means link and brackets mean button. Editable fields now show dim underscores after the value. This is a new lexicon row for you to confirm.'],
  ['A button called OK', '\u201c[ OK ]\u201d is also the success tag. Buttons now always name the act (Create, Cancel, Copy SVG), never OK.'],
  ['Weight ceiling broke', 'Adding the cell layouts pushed the page from 61.7 KB to 65.9 KB, past the 64 KB ceiling, because one index file made every page load every module. Pages now import only the modules they use: 54.5 KB.'],
  ['Link blue on black', 'VGA blue on black is too dark to read. Links are aqua on black and blue on white.'],
  ['More text than fits', '\u2193 means sorted and \u2026 means asks for more, so neither can mark overflow. The viewer shows the line count in its bottom edge (1-8 of 20).'],
  ['Folded tree branches', 'SiteBoy draws a cross tick on a folded branch; the lexicon says \u25b8. Branches now show \u25b8 or \u25be before the name and the tick is gone.'],
  ['Masonry on a phone', 'Pixel breakpoints gave one column on a phone. Columns now come from the width in letters (at least 20 each), so a phone gets two.'],
  ['Phone keyboard', 'Opening the keyboard resizes the page, which redrew it and dropped the field. The page no longer redraws when only the height changes while you type.'],
];

export class NotesView {
  static id = 'notes';
  static label = 'Notes';

  constructor(app) { this.app = app; }

  keys() { return '1-4 Section'; }

  mount(el, ctx) { this.el = el; this.ctx = ctx; this.draw(); }

  refresh() { if (this.app.route === 'notes' && this.el?.isConnected) this.draw(false); }

  weight() {
    try {
      const all = [...performance.getEntriesByType('navigation'), ...performance.getEntriesByType('resource')];
      const bytes = all.reduce((a, e) => a + (e.encodedBodySize || 0), 0);
      return bytes ? `${(bytes / 1024).toFixed(1)} KB over ${all.length} files` : 'not reported here';
    } catch { return 'not reported here'; }
  }

  measured() {
    const { g } = this.ctx; const chk = this.app.lastCheck; const model = this.app.modelFindings;
    const rows = [
      ['Screen', `${document.documentElement.clientWidth} x ${innerHeight} px`],
      ['Grid', `${g.cols} x ${g.rows} letters, F ${g.f.toFixed(2)} px`],
      ['Letter, line', `${g.c.toFixed(2)} x ${g.l.toFixed(2)} px (2:5)`],
    ];
    if (chk) {
      rows.push(['Boxes on grid', `${chk.checked - chk.findings.length} of ${chk.checked}`]);
      rows.push(['Font letter', `${chk.font.toFixed(3)} of a cell`]);
    }
    rows.push(['Model audit', model.length ? `${model.length} findings` : 'clean']);
    rows.push(['Page weight', this.weight()]);
    const ok = chk && chk.passed && !model.length;
    return { rows, ok, chk };
  }

  draw(check = true) {
    const { g, cols } = this.ctx;
    const out = [];
    let y = 0;
    const line = (text, opts = {}) => { out.push(Dom.cells(g, 0, y, cols, 1, { ...opts, html: opts.html ?? esc(textGrid.pad(text, cols)) })); y++; };
    const para = (text, indent = 1) => textGrid.wrap(text, cols - indent - 1).forEach((ln) => line(' '.repeat(indent) + ln));
    const head = (text) => { line('', { top: y > 0 }); line('', { html: `<b>${esc(textGrid.pad(` ${text}`, cols))}</b>` }); };

    const m = this.measured();
    line('', { html: `<b>${esc(' Measured on this device')}</b>` });
    for (const [k, v] of m.rows) line(` ${textGrid.pad(k, 15)}${v}`);
    const tag = m.ok ? lexicon.status('ok') : m.chk ? lexicon.status('fail') : lexicon.status('busy');
    line('', { html: ` <span class="${m.ok ? 'ok' : 'fail'}">${tag}</span>${esc(m.ok ? ' Every box is whole letters' : m.chk ? ` ${m.chk.findings.length} boxes off the grid` : ' Measuring')}` });
    (m.chk?.findings ?? []).slice(0, 6).forEach((f) => line(` ${textGrid.pad(`${f.el}: ${f.bad}`, cols - 2)}`, { cls: 'dim' }));
    if (m.chk && !m.chk.fontOk) para('The face is not 3/5 of F wide here, so text drifts off the cells. Usually the font has not loaded yet; it is measured again when it does.');

    head('Where it held');
    HELD.forEach((h) => { para(h); line(''); });
    head('Where it broke, and the call I made');
    BROKE.forEach(([t, d], i) => {
      out.push(Dom.cells(g, 0, y, cols, 1, { html: `<b>${esc(textGrid.pad(` ${String(i + 1).padStart(2)} ${t}`, cols))}</b>` })); y++;
      para(d, 4); line('');
    });
    head('For your review');
    para('Three new lexicon rows came out of this build: dim underscores = you can type here; a line count in a border = more text than fits; buttons always name the act. Each is one table row, so any can be changed.');
    line('');
    this.el.innerHTML = out.join('');
    if (check) this.app.check();
  }
}
