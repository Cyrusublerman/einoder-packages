/**
 * Kit — the words every part page draws with, on a Pen: one control in one state, a boxed list,
 * a framed panel, a live text field. A state is { focus, held, disabled, error, chosen, mixed }:
 * focus and held are inverse, disabled is dim and answers nothing, error is the error colour.
 * A picture of a state has no attributes, so it takes no presses; the live part passes them.
 */
import { lexicon } from '@einoder/system/lexicon.js';
import { textGrid } from '@einoder/system/textgrid.js';
import { esc } from '../sheet.js';

/** Attributes for a press the part answers in act(a, v). */
export const pa = (a, v = '', extra = '') => `data-pa="${a}" data-pv="${esc(v)}" tabindex="0" ${extra}`;
export const tag = {
  ok: (t) => lexicon.status('ok', t),
  info: (t) => lexicon.status('info', t),
  warn: (t) => lexicon.status('warn', t),
  fail: (t) => lexicon.status('fail', t),
  /** Input or an object that can't be used: red Error: (a job that failed is [FAIL]). */
  error: (t) => `Error: ${t}`,
  busy: (t) => lexicon.status('busy', t),
};

export class Kit {
  constructor(pen) { this.p = pen; }

  get cols() { return this.p.cols; }

  /** Class for a state. */
  static cls(st = {}) {
    return [st.focus || st.held || st.current ? 'inv' : '', st.disabled ? 'dim' : '', st.error ? 'fail' : ''].filter(Boolean).join(' ');
  }

  /** Attributes for a state: none for a picture, unavailable when disabled. */
  static attrs(st = {}, live = '') { return st.disabled ? `aria-disabled="true"${live ? ' tabindex="0"' : ''}` : live; }

  /** A check box (many), a choice (one) or a setting, on its own line. */
  mark(label, st = {}, live = '', { one = false, indent = 0 } = {}) {
    const m = lexicon.mark(Boolean(st.chosen), { one, mixed: st.mixed });
    const role = one ? 'radio' : 'checkbox';
    const checked = st.mixed ? 'mixed' : String(Boolean(st.chosen));
    this.p.line(esc(`${' '.repeat(indent)}${m} ${label}`), { cls: `opt ${Kit.cls(st)}`, attrs: `${Kit.attrs(st, live)} role="${role}" aria-checked="${checked}"` });
    return this;
  }

  /** Buttons: [label, state, live]. A danger button is error-coloured whatever its state. */
  buttons(items, opts) {
    this.p.buttons(items.map(([label, st = {}, live = '']) => [label, Kit.attrs(st, live), `${Kit.cls(st)}${st.danger ? ' fail' : ''}`]), opts);
    return this;
  }

  /** Width in cells of a field's label column. */
  labelWidth(label) { return Math.min(Math.max(textGrid.cells(label) + 2, 8), Math.floor(this.cols / 3)); }

  /**
   * A one-line field: label, then the value with the inset. Empty: a run of underscores in ink (the blank to fill;
   * dim stays for unavailable, and no prompt text sits in a field). With `input`,
   * a real text input named by it lies over the drawn value and shows its own text while focused.
   */
  field(label, value, st = {}, { input = null, x = 0, w = this.cols - x, type = 'text', mask = false, hint = '' } = {}) {
    const p = this.p; const lw = label ? this.labelWidth(label) : 0;
    if (label) p.cell(x, p.y, lw, 1, { cls: st.disabled ? 'dim' : '', text: label });
    const fw = w - lw; const room = fw - 2;
    const v = String(value ?? '');
    const shown = mask ? '*'.repeat(textGrid.cells(v)) : v;
    const face = shown ? esc(textGrid.pad(shown, room)) : esc('_'.repeat(room));
    const el = input && !st.disabled
      ? `<input data-in="${esc(input)}" type="${mask ? 'password' : type}" class="left" value="${esc(v)}" aria-label="${esc(label || input)}" autocomplete="off" spellcheck="false">`
      : '';
    p.cell(x + lw, p.y, fw, 1, { cls: `fld ${Kit.cls(st)}`, attrs: st.disabled ? 'aria-disabled="true"' : '', html: ` ${face} ${el}` });
    p.y++;
    return this;
  }

  /**
   * A boxed list at x, w cells wide; rows: [{ text | html, cls, attrs }]. more: rows left out,
   * said on a last line. title: a first row over a cut.
   */
  list(rows, { x = 1, w = this.cols - 2, more = 0, title = null, titleCls = '' } = {}) {
    const p = this.p; const y0 = p.y;
    let y = y0;
    if (title != null) { p.cell(x, y, w, 1, { cls: titleCls, text: title }); y++; p.s.hline(y, p.x + x, p.x + x + w); }
    for (const r of rows) p.cell(x, y++, w, 1, { cls: r.cls ?? '', attrs: r.attrs ?? '', ...(r.html != null ? { html: r.html } : { text: r.text }) });
    if (more) p.cell(x, y++, w, 1, { text: `${more} more below` });
    p.s.cuts.rect(p.x + x, y0, w, y - y0);
    p.y = y;
    return this;
  }

  /** A row for list(): its words, its classes for a state, its press. */
  static row(text, st = {}, live = '', role = 'option') {
    return { text, cls: `opt ${Kit.cls(st)}`, attrs: `${Kit.attrs(st, live)} role="${role}"` };
  }

  /**
   * A framed panel x..x+w with a title row (inverse while it has focus) over a cut; body(pen)
   * draws inside it with its own inset. Returns this; the pen is under the panel.
   */
  panel(title, body, { x = 1, w = this.cols - 2, focus = false, titleAttrs = '', right = null } = {}) {
    const p = this.p; const y0 = p.y;
    p.cell(x, y0, w, 1, { cls: focus ? 'inv' : '', attrs: titleAttrs, text: title });
    if (right) p.cell(x + w - right.w, y0, right.w, 1, right.opts);
    p.s.hline(y0 + 1, p.x + x, p.x + x + w);
    const q = p.inner(x, w); q.y = y0 + 1;
    body(q, new Kit(q));
    p.s.cuts.rect(p.x + x, y0, w, q.y - y0);
    p.y = q.y;
    return this;
  }

  /** Left words and right words across w cells, with the inset both ends (menu rows, key hints). */
  static split(left, right, w) {
    const room = w - 2 - textGrid.cells(right) - (right ? 1 : 0);
    return ` ${textGrid.pad(left, room)}${right ? ' ' : ''}${right} `;
  }

  /** A space between blocks. */
  gap() { this.p.y++; return this; }
}
