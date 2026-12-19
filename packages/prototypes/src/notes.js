/**
 * NotesView — what the build showed: where the system held, where it broke and the call made,
 * and the live measurements of this page on this device (grid, font, model audit, weight, steps).
 */
import { textGrid } from '@einoder/system/textgrid.js';
import { lexicon } from '@einoder/system/lexicon.js';
import { Sheet, esc } from './sheet.js';

export const HELD = [
  'One unit runs everything. F comes from the screen width (the frame is a whole multiple of 12 letters), and every box on all five pages is whole letters wide and whole lines tall. The footer tag measures this on your phone, not just in the model.',
  'The lexicon covered every control the three prototypes needed: tabs, open and closed blocks, a drop-down, one-of-a-set, any-number, step buttons, status tags, undo with no confirm, autosave with no Save button.',
  'The Parts page draws all 67 parts from the lexicon live, each on its own page from one contents page, with every state and the rules each part follows.',
  'The text-mode desktop uses the same cuts as the web pages: windows are boxes on the letter grid, inverse title = window with focus, inverse row = cursor. That is the porting test for a Linux desktop or terminal.',
  'Letter and line are 2 to 5, so a tile of 5 letters is exactly 2 lines. Every drawing uses that tile, so the art sits on the same grid as the text.',
  'Fewest steps: every section is one press from the tabs (two on a phone, where the tabs become a list), every work one press from the grid, and a folded series takes one more.',
];

export const BROKE = [
  ['Lines missing or doubled', 'Each box drew its own top and left line, so edges with no owner went missing, and edges two surfaces both drew showed twice. Lines are now cuts in one layer per surface: every edge is added, shared edges merge into one, and the layer draws each once.'],
  ['Lines blurred and uneven', 'A letter is 8.5 px wide, so lines fell between device pixels and came out soft or two pixels thick. Every cut is now snapped to whole device pixels, the same weight everywhere, and runs to the outer edge of the line it meets, so corners join with no gap.'],
  ['Box-drawing characters break', 'Fira Mono\u2019s \u2502 and \u2551 are drawn for a tighter line than 1.5F, so window sides broke into dashes between rows. The desktop now draws its windows as cuts too, and focus is an inverse title, as the lexicon already says, not a double line.'],
  ['Text touching lines', 'Text ran up to the cut, so a bracket or a letter sat on the line. Text now keeps one empty cell between itself and any cut; a box of w letters holds w \u2212 2.'],
  ['Tree too wide on a phone', 'SiteBoy\u2019s 6-letter rail gap pushes a three-level tree past a phone\u2019s 36 letters. Your call (19 Dec): it doesn\u2019t have to fit. It keeps its gap and pans sideways inside its own box, by drag, swipe or the arrow keys, with a count of the columns that show.'],
  ['Tabs too wide on a phone', 'Five tabs need 38 letters and a phone has 36. Two rows of tabs and cut names both break rules (NA077, LA027), so on a phone the tabs become one row with the current page that opens to a list of pages.'],
  ['Text cut on a phone', 'At 36 letters status lines, key hints and these notes were cut with ~. A cut is a layout bug (LA027): status lines and notes now wrap, and key hints that don\u2019t fit whole drop, last first.'],
  ['Square images', 'A square is whole letters by whole lines only when the width is a multiple of 5. Images take the nearest whole line and the art is drawn to that exact box.'],
  ['No mark for \u201cyou can type here\u201d', 'Underline already means link and brackets mean button. An empty field shows a run of underscores in ink (dim stays for unavailable); a filled one shows its value and the focus inverse when you type. This is a new lexicon row for you to confirm.'],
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

  keys() { return `1-${this.app.sections.length} Section`; }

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
    const { g, cols, ox, oy } = this.ctx;
    const sheet = new Sheet(g, { ox, oy, cols });
    let y = 0;
    const line = (text, opts = {}) => { sheet.cell(0, y, cols, 1, { text, ...opts }); y++; };
    const bold = (text) => line(text); // a heading is plain: position and the cut above set it apart (T10)
    const para = (text, indent = 0) => textGrid.wrap(text, cols - 2 - indent).forEach((ln) => line(' '.repeat(indent) + ln));
    const head = (text) => { y++; sheet.hline(y); para(text); };

    const m = this.measured();
    bold('Measured on this device');
    // A value that doesn't fit beside its label wraps under the value, never cut (LA027).
    for (const [k, v] of m.rows) textGrid.wrap(v, cols - 2 - 15).forEach((ln, i) => line(`${textGrid.pad(i ? '' : k, 15)}${ln}`));
    const tag = m.ok ? lexicon.status('ok') : m.chk ? lexicon.status('fail') : lexicon.status('busy');
    line('', { html: ` <span class="${m.ok ? 'ok' : 'fail'}">${tag}</span>${esc(textGrid.pad(m.ok ? ' Every box is whole letters' : m.chk ? ` ${m.chk.findings.length} boxes off the grid` : ' Measuring', cols - 8))}` });
    (m.chk?.findings ?? []).slice(0, 6).forEach((f) => line(`${f.el}: ${f.bad}`));
    if (m.chk && !m.chk.fontOk) para('The face is not 3/5 of F wide here, so text drifts off the cells. Usually the font has not loaded yet; it is measured again when it does.');

    head('Where it held');
    HELD.forEach((h, i) => { if (i) y++; para(h); });
    head('Where it broke, and the call I made');
    BROKE.forEach(([t, d], i) => { if (i) y++; textGrid.wrap(t, cols - 5).forEach((ln, j) => line(`${j ? '   ' : `${String(i + 1).padStart(2)} `}${ln}`)); para(d, 3); });
    head('For your review');
    para('New lexicon rows from this build: a run of underscores = an empty field to type in; a line count in a title = more text than fits; buttons always name the act; text keeps a cell clear of every line. Each is one table row, so any can be changed.');
    y++;
    sheet.bottom = Math.max(sheet.bottom, y);
    this.el.innerHTML = `<div style="position:relative;height:${sheet.height}px">${sheet.html({ inner: true })}</div>`;
    if (check) this.app.check();
  }
}
