/**
 * ControlRow — draws one schema control on the letter grid from FieldLayout parts.
 * Every form is a lexicon form: [ - ] [ + ] act here, (*) ( ) one of a set, [x] [ ] any number,
 * ▸ ▾ closed / open, a run of dim "_" marks an empty field you can type in.
 * A range fills whole cells in ink; the rest is a hairline, so it is whole cells at any value.
 */
import { lexicon } from '@einoder/system/lexicon.js';
import { glyphs } from '@einoder/system/glyphs.js';
import { FieldLayout } from '@einoder/system/fields.js';
import { textGrid } from '@einoder/system/textgrid.js';
import { esc } from './sheet.js';

const fmt = (v, spec) => {
  const p = spec.precision ?? (String(spec.step ?? 1).split('.')[1] ?? '').length;
  return Number(v).toFixed(p);
};

export class ControlRow {
  constructor() { this.fields = new FieldLayout(); }

  /** Lines this control takes at `cols` cells (more while a select is open). */
  lines(spec, cols, open) {
    const r = this.fields.row(spec, cols);
    return r.lines + (open ? spec.options.length : 0);
  }

  /** Draw one control onto a Sheet at (x0, y0); returns the lines it took. */
  draw(sheet, spec, value, { x0 = 0, y0 = 0, cols, open = false }) {
    const r = this.fields.row(spec, cols);
    const cell = (p, opts) => sheet.cell(x0 + p.x, y0 + p.line, p.cells, 1, opts);
    cell(r.label, { text: spec.type === 'button' ? '' : spec.label });
    const k = esc(spec.key);
    const a = (act, extra = '') => `data-key="${k}" data-act="${act}" ${extra} tabindex="0"`;
    for (const p of r.parts) {
      if (!p.cells) continue;
      switch (p.part) {
        case 'field': {
          const v = spec.type === 'text' ? String(value ?? '') : fmt(value, spec);
          const room = p.cells - 2;
          const shown = [...v].slice(-room).join('');
          const blank = room - [...shown].length;
          const mark = shown ? ' '.repeat(blank) : '_'.repeat(blank);
          const align = spec.type === 'text' ? 'left' : 'right';
          const face = align === 'right' ? `<span class="dim">${mark}</span>${esc(shown)}` : `${esc(shown)}<span class="dim">${mark}</span>`;
          cell(p, { cls: 'fld', html: ` ${face} <input data-key="${k}" inputmode="${spec.type === 'text' ? 'text' : 'decimal'}" aria-label="${esc(spec.label)}" value="${esc(v)}" class="${align}">` });
          break;
        }
        case 'readout': cell(p, { text: fmt(value, spec), align: 'right' }); break;
        case 'unit': cell(p, { cls: 'dim', html: esc(textGrid.pad(spec.unit, p.cells)) }); break;
        case 'decrement':
        case 'increment':
          cell(p, { cls: 'btn', attrs: `${a(p.part)} role="button" aria-label="${p.part === 'increment' ? 'More' : 'Less'} ${esc(spec.label)}"`, text: lexicon.button(glyphs.get(p.part)) });
          break;
        case 'range': {
          // Filled cells are ink; the rest is a hairline through the middle of the line.
          const n = p.cells - 2;
          const fill = Math.round(((value - spec.min) / (spec.max - spec.min)) * n);
          const x = x0 + p.x + 1 + fill; const y = y0 + p.line;
          cell(p, { cls: 'rng', attrs: a('range', `role="slider" aria-label="${esc(spec.label)}" aria-valuemin="${spec.min}" aria-valuemax="${spec.max}" aria-valuenow="${value}" data-cells="${p.cells}"`), html: ` <span class="inv">${' '.repeat(fill)}</span>` });
          if (fill < n) sheet.hline(y + 0.5, x, x0 + p.x + 1 + n);
          break;
        }
        case 'select': {
          const o = spec.options.find((x) => (x.value ?? x) === value) ?? spec.options[0];
          cell(p, { cls: 'btn', attrs: `${a('open')} role="button" aria-haspopup="listbox" aria-expanded="${open}"`, text: `${o.label ?? o} ${lexicon.disclosure(open)}`, align: 'right' });
          break;
        }
        case 'mark':
          cell(p, { cls: 'btn', attrs: `${a('toggle')} role="checkbox" aria-checked="${Boolean(value)}"`, text: lexicon.mark(Boolean(value)) });
          break;
        case 'button':
          cell(p, { cls: 'btn', attrs: `${a('press')} role="button"`, text: lexicon.button(spec.label) });
          break;
        default:
          if (p.part.startsWith('option-')) {
            const o = spec.options[Number(p.part.slice(7))];
            const v = o.value ?? o;
            cell(p, { cls: 'opt', attrs: `${a('choose', `data-value="${esc(v)}"`)} role="radio" aria-checked="${v === value}"`, html: esc(textGrid.pad(` ${lexicon.mark(v === value, { one: true })} ${o.label ?? o}`, p.cells)) });
          }
      }
    }
    if (open) {
      spec.options.forEach((o, i) => {
        const v = o.value ?? o;
        sheet.cell(x0, y0 + r.lines + i, cols, 1, { cls: 'opt', attrs: `data-key="${k}" data-act="pick" data-value="${esc(v)}" role="option" aria-selected="${v === value}" tabindex="0"`, text: `  ${lexicon.mark(v === value, { one: true })} ${o.label ?? o}` });
      });
    }
    return r.lines + (open ? spec.options.length : 0);
  }
}
