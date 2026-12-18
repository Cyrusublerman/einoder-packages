/**
 * FieldLayout — control rows on the letter grid. A row is W cells: a label that takes what is
 * left, then the parts a control type needs, each a whole number of cells worked out from its
 * text (a field is as wide as the longest value it can hold, plus one cell each side).
 * When the label would get fewer than `minLabel` cells the control stacks: label on one line,
 * parts on the next. Judgement calls (18 Dec) are logged in docs/siteboy-ui-analysis.md.
 *
 *   new FieldLayout({ minLabel: 8 }).row({ type: 'number', min: 0, max: 360, unit: 'deg' }, 48)
 *   → { stacked: false, lines: 1, parts: [{ part: 'label', cells: 24 }, { part: 'field', cells: 5 }, ...] }
 */
const len = (s) => [...String(s ?? '')].length;
const decimals = (step) => (String(step ?? 1).split('.')[1] ?? '').length;

export class FieldLayout {
  /** A bracketed step button "[ + ]" and a clear cell each side. */
  static STEP = len('[ + ]') + 2;

  constructor({ minLabel = 8, pad = 1 } = {}) {
    Object.assign(this, { minLabel, pad });
  }

  /** Cells for a value box that holds every string in `values`. */
  box(values) { return Math.max(1, ...values.map(len)) + 2 * this.pad; }

  /** Longest formatted number a numeric control can show. */
  numberValues(spec) {
    const p = spec.precision ?? decimals(spec.step);
    const ends = [spec.min, spec.max, spec.value].filter(Number.isFinite);
    return (ends.length ? ends : [0]).map((v) => Number(v).toFixed(p));
  }

  /** The parts after the label, in order, each { part, cells, flex? }. */
  parts(spec) {
    const unit = spec.unit ? [{ part: 'unit', cells: len(spec.unit) + this.pad }] : [];
    switch (spec.type) {
      case 'number':
        return [{ part: 'field', cells: this.box(this.numberValues(spec)) }, ...unit,
          { part: 'decrement', cells: FieldLayout.STEP }, { part: 'increment', cells: FieldLayout.STEP }];
      case 'slider':
        return [{ part: 'field', cells: this.box(this.numberValues(spec)) }, ...unit];
      case 'readout':
        return [{ part: 'readout', cells: this.box(this.numberValues(spec)) }, ...unit];
      case 'select':
        // "Label ▸": the longest option, a space and the closed mark.
        return [{ part: 'select', cells: this.box((spec.options ?? []).map((o) => `${o.label ?? o} ▸`)) }];
      case 'toggle':
        return [{ part: 'mark', cells: len('[x]') + 2 * this.pad }];
      case 'choice':
        // Each option keeps a cell before it; one more cell closes the row before any cut.
        return [...(spec.options ?? []).map((o, i) => ({ part: `option-${i}`, cells: len(`(*) ${o.label ?? o}`) + this.pad })), { part: 'gap', cells: this.pad }];
      case 'button':
        return [{ part: 'button', cells: len(`[ ${spec.label ?? ''} ]`) + 2 }];
      case 'color':
        return [{ part: 'field', cells: this.box(['#000000']) }];
      case 'text':
      default:
        return [{ part: 'field', cells: 0, flex: true }];
    }
  }

  /**
   * Lay out one control in a row of `cols` cells.
   * Returns { stacked, lines, label, parts } where every part has { part, cells, x, line }.
   * A slider's range takes the cells left over on its line (flex).
   */
  row(spec, cols) {
    const fixed = this.parts(spec);
    const used = fixed.reduce((a, p) => a + p.cells, 0);
    const range = spec.type === 'slider' ? [{ part: 'range', cells: 0, flex: true }] : [];
    // A part that grows (a range, a text field) keeps at least 8 cells.
    const grows = range.length > 0 || fixed.some((p) => p.flex);
    const minRange = grows ? 8 : 0;
    const labelInline = cols - used - minRange;
    const stacked = labelInline < this.minLabel || used + minRange > cols;
    const place = (list, line, start, width) => {
      const flex = list.filter((p) => p.flex);
      const rest = width - list.reduce((a, p) => a + p.cells, 0);
      let x = start;
      return list.map((p) => {
        const cells = p.flex ? Math.max(0, Math.floor(rest / flex.length)) : p.cells;
        const out = { ...p, cells, x, line };
        x += cells;
        return out;
      });
    };
    if (!stacked) {
      const label = { part: 'label', cells: cols - used, x: 0, line: 0 };
      if (grows) {
        // Label and the growing part share what the fixed parts leave: label gets its text (at least minLabel).
        const labelCells = Math.min(Math.max(this.minLabel, len(spec.label) + 2 * this.pad), labelInline);
        const parts = place([...range, ...fixed], 0, labelCells, cols - labelCells);
        return { stacked, lines: 1, label: { ...label, cells: labelCells }, parts };
      }
      return { stacked, lines: 1, label, parts: place(fixed, 0, cols - used, used) };
    }
    // Stacked: label alone on the first line; parts wrap onto as many lines as they need.
    const lines = [[]];
    let width = 0;
    for (const p of [...range, ...fixed]) {
      const w = p.flex ? minRange : p.cells;
      if (width + w > cols && lines[lines.length - 1].length) { lines.push([]); width = 0; }
      lines[lines.length - 1].push(p);
      width += w;
    }
    const parts = lines.flatMap((list, i) => place(list, i + 1, 0, cols));
    return { stacked, lines: lines.length + 1, label: { part: 'label', cells: cols, x: 0, line: 0 }, parts };
  }
}

export const fieldLayout = new FieldLayout();
