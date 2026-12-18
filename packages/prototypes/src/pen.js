/**
 * Pen — writes a page top to bottom on a Sheet, one whole line at a time: captions, rules,
 * controls, button rows and a result line. Every line it writes keeps the text inset.
 */
import { lexicon } from '@einoder/system/lexicon.js';
import { textGrid } from '@einoder/system/textgrid.js';
import { Sheet, esc } from './sheet.js';

const TAGS = { '[ OK ]': 'ok', '[FAIL]': 'fail', '[WARN]': 'warn', '[INFO]': '', '[BUSY]': '' };

export class Pen {
  /** controls: { row: ControlRow, state: ControlState } for control(key). */
  constructor(sheet, cols, { y = 0, controls = null } = {}) { this.s = sheet; this.cols = cols; this.y = y; this.controls = controls; }

  /** A ControlRow control by its key, with its value and open state. */
  control(key) {
    const { row, state } = this.controls;
    this.y += row.draw(this.s, state.spec[key], state.get(key), { y0: this.y, cols: this.cols, open: state.open.has(key) });
    return this;
  }

  rule() { this.s.hline(this.y); return this; }

  /** Plain text, word-wrapped inside the inset. */
  text(t, { cls = '', indent = 0 } = {}) {
    for (const ln of textGrid.wrap(t, this.cols - 2 - indent)) this.s.cell(0, this.y++, this.cols, 1, { cls, text: ' '.repeat(indent) + ln });
    return this;
  }

  /** A state of a part: a cut above, then its caption. */
  state(caption) { if (this.y > 0) this.rule(); return this.text(caption); }

  /** One full-width line; html is set inside the inset. */
  line(html, { cls = '', attrs = '' } = {}) {
    this.s.cell(0, this.y++, this.cols, 1, { cls, attrs, html: ` ${html}` });
    return this;
  }

  /** A status line: the tag in its colour, then the words. */
  status(text) {
    const tag = text.slice(0, 6);
    const cls = TAGS[tag];
    const rest = esc(textGrid.pad(text.slice(6), this.cols - 8));
    return this.line(cls == null ? esc(Sheet.text(text, this.cols).slice(1)) : `<span class="${cls}">${esc(tag)}</span>${rest}`);
  }

  /** Buttons left to right; each is [label, attrs, cls]. The first keeps the text inset. */
  buttons(items, { right = null } = {}) {
    let x = 0;
    for (const [label, attrs, cls = ''] of items) {
      const face = lexicon.button(label.replace(/…$/, ''), { more: label.endsWith('…') });
      const w = textGrid.cells(face) + (x === 0 ? 2 : 1);
      if (x + w > this.cols) break;
      this.s.cell(x, this.y, w, 1, { cls: `btn ${cls}`, attrs: `${attrs} role="button" tabindex="0"`, html: esc(`${x === 0 ? ' ' : ''}${face}`) });
      x += w;
    }
    if (right && this.cols - x >= textGrid.cells(right) + 2) this.s.cell(this.cols - textGrid.cells(right) - 2, this.y, textGrid.cells(right) + 2, 1, { text: right });
    this.y++;
    return this;
  }
}
