/**
 * Pen — writes a page top to bottom on a Sheet, one whole line at a time: captions, rules,
 * controls, button rows and a result line. Every line it writes keeps the text inset.
 */
import { lexicon } from '@einoder/system/lexicon.js';
import { textGrid } from '@einoder/system/textgrid.js';
import { Sheet, esc } from './sheet.js';

const TAGS = { '[ OK ]': 'ok', '[FAIL]': 'fail', 'Error:': 'fail', '[WARN]': 'warn', '[INFO]': '', '[BUSY]': '' };

export class Pen {
  /** controls: { row: ControlRow, state: ControlState } for control(key); x: left edge in cells. */
  constructor(sheet, cols, { y = 0, x = 0, controls = null } = {}) { Object.assign(this, { s: sheet, cols, y, x, controls }); }

  /** A pen for a column inside this one, starting on the current line. Set y back from it after. */
  inner(x, cols) { return new Pen(this.s, cols, { y: this.y, x: this.x + x, controls: this.controls }); }

  /** A box of whole cells, x relative to this pen. */
  cell(x, y, w, h, opts) { this.s.cell(this.x + x, y, w, h, opts); return this; }

  /** A ControlRow control by its key, with its value and open state. */
  control(key) {
    const { row, state } = this.controls;
    this.y += row.draw(this.s, state.spec[key], state.get(key), { x0: this.x, y0: this.y, cols: this.cols, open: state.open.has(key) });
    return this;
  }

  rule() { this.s.hline(this.y, this.x, this.x + this.cols); return this; }

  /** Plain text, word-wrapped inside the inset. */
  text(t, { cls = '', indent = 0 } = {}) {
    for (const ln of textGrid.wrap(t, this.cols - 2 - indent)) this.cell(0, this.y++, this.cols, 1, { cls, text: ' '.repeat(indent) + ln });
    return this;
  }

  /** A state of a part: a cut above, then its caption. */
  state(caption) { if (this.y > 0) this.rule(); return this.text(caption); }

  /** One full-width line; html is set inside the inset. */
  line(html, { cls = '', attrs = '' } = {}) {
    this.cell(0, this.y++, this.cols, 1, { cls, attrs, html: ` ${html}` });
    return this;
  }

  /**
   * A status line: the tag in its colour, then the words. Words that don't fit wrap under the words,
   * never cut (LA027): a tag is 6 cells and a space.
   */
  status(text) {
    const tag = text.slice(0, 6);
    const cls = TAGS[tag];
    if (cls == null) return this.text(text);
    const [first = '', ...more] = textGrid.wrap(text.slice(6).trim(), this.cols - 9);
    this.line(`<span class="${cls}">${esc(tag)}</span>${esc(` ${first}`)}`);
    for (const ln of more) this.line(esc(`${' '.repeat(7)}${ln}`));
    return this;
  }

  /**
   * Buttons in a row; each is [label, attrs, cls]. The first on a line keeps the text inset, and a
   * button that does not fit starts the next line. With end, the row sits at the right and the
   * last keeps the inset there. right: plain text at the far right of the last line.
   */
  buttons(items, { right = null, end = false } = {}) {
    const faces = items.map(([label, attrs, cls = '']) => [lexicon.button(label.replace(/…$/, ''), { more: label.endsWith('…') }), attrs, cls]);
    if (end) {
      const ws = faces.map(([f], i) => textGrid.cells(f) + 1 + (i === faces.length - 1 ? 1 : 0));
      let x = Math.max(0, this.cols - ws.reduce((a, b) => a + b, 0));
      faces.forEach(([face, attrs, cls], i) => { this.cell(x, this.y, ws[i], 1, { cls: `btn ${cls}`, attrs: `${attrs} role="button"`, html: esc(` ${face}`) }); x += ws[i]; });
      this.y++;
      return this;
    }
    let x = 0;
    for (const [face, attrs, cls] of faces) {
      let w = textGrid.cells(face) + (x === 0 ? 2 : 1);
      if (x > 0 && x + w > this.cols) { this.y++; x = 0; w++; }
      this.cell(x, this.y, w, 1, { cls: `btn ${cls}`, attrs: `${attrs} role="button"`, html: esc(`${x === 0 ? ' ' : ''}${face}`) });
      x += w;
    }
    if (right && this.cols - x >= textGrid.cells(right) + 2) this.cell(this.cols - textGrid.cells(right) - 2, this.y, textGrid.cells(right) + 2, 1, { text: right });
    this.y++;
    return this;
  }
}
