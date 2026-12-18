/**
 * ControlRow — draws one schema control on the letter grid from FieldLayout parts.
 * Every form is a lexicon form: [ - ] [ + ] act here, (*) ( ) one of a set, [x] [ ] any number,
 * ▸ ▾ closed / open, a run of dim "_" after a value means you can type there.
 * A range is drawn in cells (█ filled, ─ empty), so it is whole cells at any value.
 */
import { lexicon } from '@einoder/system/lexicon.js';
import { glyphs } from '@einoder/system/glyphs.js';
import { FieldLayout } from '@einoder/system/fields.js';
import { textGrid } from '@einoder/system/textgrid.js';
import { Dom, esc } from './dom.js';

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

  html(spec, value, g, { x0 = 0, y0 = 0, cols, open = false, first = false }) {
    const r = this.fields.row(spec, cols);
    const at = (p) => ({ x: x0 + p.x, y: y0 + p.line });
    const cell = (p, opts) => Dom.cells(g, at(p).x, at(p).y, p.cells, 1, opts);
    const out = [cell(r.label, { top: first, html: esc(textGrid.pad(` ${spec.label}`, r.label.cells)) })];
    const k = esc(spec.key);
    for (const p of r.parts) {
      if (!p.cells) continue;
      const a = (act, extra = '') => `data-key="${k}" data-act="${act}" ${extra} tabindex="0"`;
      switch (p.part) {
        case 'field':
          out.push(cell(p, { cls: 'fld', html: `<span class="dim">${'_'.repeat(Math.max(0, p.cells - 2))}</span><input data-key="${k}" inputmode="${spec.type === 'text' ? 'text' : 'decimal'}" aria-label="${esc(spec.label)}" value="${esc(spec.type === 'text' ? value : fmt(value, spec))}">` }));
          break;
        case 'readout':
          out.push(cell(p, { html: esc(textGrid.pad(`${fmt(value, spec)} `, p.cells, 'right')) }));
          break;
        case 'unit':
          out.push(cell(p, { cls: 'dim', html: esc(textGrid.pad(spec.unit, p.cells)) }));
          break;
        case 'decrement':
        case 'increment': {
          const g1 = glyphs.get(p.part);
          out.push(cell(p, { cls: 'btn', attrs: `${a(p.part)} role="button" aria-label="${p.part === 'increment' ? 'More' : 'Less'} ${esc(spec.label)}"`, html: esc(` ${lexicon.button(g1)}`) }));
          break;
        }
        case 'range': {
          const t = (value - spec.min) / (spec.max - spec.min);
          const n = p.cells - 2;
          const fill = Math.round(t * n);
          out.push(cell(p, { cls: 'rng', attrs: `${a('range', `role="slider" aria-label="${esc(spec.label)}" aria-valuemin="${spec.min}" aria-valuemax="${spec.max}" aria-valuenow="${value}" data-cells="${p.cells}"`)}`, html: ` ${'\u2588'.repeat(fill)}<span class="dim">${'\u2500'.repeat(n - fill)}</span> ` }));
          break;
        }
        case 'select': {
          const o = spec.options.find((x) => (x.value ?? x) === value) ?? spec.options[0];
          out.push(cell(p, { cls: 'btn', attrs: `${a('open')} role="button" aria-haspopup="listbox" aria-expanded="${open}"`, html: esc(textGrid.pad(` ${o.label ?? o} ${lexicon.disclosure(open)}`, p.cells)) }));
          break;
        }
        case 'mark':
          out.push(cell(p, { cls: 'btn', attrs: `${a('toggle')} role="checkbox" aria-checked="${Boolean(value)}"`, html: esc(` ${lexicon.mark(Boolean(value))} `) }));
          break;
        case 'button':
          out.push(cell(p, { cls: 'btn', attrs: `${a('press')} role="button"`, html: esc(` ${lexicon.button(spec.label)} `) }));
          break;
        default:
          if (p.part.startsWith('option-')) {
            const o = spec.options[Number(p.part.slice(7))];
            const v = o.value ?? o;
            out.push(cell(p, { cls: 'opt', attrs: `${a('choose', `data-value="${esc(v)}"`)} role="radio" aria-checked="${v === value}"`, html: esc(textGrid.pad(`${lexicon.mark(v === value, { one: true })} ${o.label ?? o}`, p.cells)) }));
          }
      }
    }
    if (open) {
      spec.options.forEach((o, i) => {
        const v = o.value ?? o;
        out.push(Dom.cells(g, x0, y0 + r.lines + i, cols, 1, { cls: 'opt', attrs: `data-key="${k}" data-act="pick" data-value="${esc(v)}" role="option" aria-selected="${v === value}" tabindex="0"`, html: esc(textGrid.pad(`   ${lexicon.mark(v === value, { one: true })} ${o.label ?? o}`, cols)) }));
      });
    }
    return out.join('');
  }
}
