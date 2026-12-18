/**
 * Controls — one class per schema control type. Each is a single 2F row:
 * an UPPERCASE label cell (flex) and a field cell, separated by one border-left.
 */
import { ControlBase } from './ControlBase.js';
import { glyphs } from '@einoder/system/glyphs.js';
import { labels } from '@einoder/system/labels.js';
import { lexicon } from '@einoder/system/lexicon.js';

const clamp = (v, min, max) => Math.min(max, Math.max(min, v));
const decimals = (step) => (String(step).split('.')[1] ?? '').length;

export class NumberControl extends ControlBase {
  coerce(v) {
    const { min = -Infinity, max = Infinity, step = 1 } = this.spec;
    const n = Number(v);
    if (!Number.isFinite(n)) return this.value;
    const snapped = Math.round(n / step) * step;
    return Number(clamp(snapped, min, max).toFixed(this.spec.precision ?? decimals(step)));
  }

  buildField(row) {
    const minus = this.createElement('button', 'control__step', lexicon.button(glyphs.get('decrement')));
    const input = this.createElement('input', 'control__field');
    const plus = this.createElement('button', 'control__step', lexicon.button(glyphs.get('increment')));
    input.type = 'text';
    input.inputMode = 'decimal';
    minus.addEventListener('click', () => this.emitChange(this.value - (this.spec.step ?? 1)));
    plus.addEventListener('click', () => this.emitChange(this.value + (this.spec.step ?? 1)));
    input.addEventListener('input', () => {
      const n = Number(input.value);
      if (Number.isFinite(n)) this.emitInput(n);
    });
    input.addEventListener('change', () => this.emitChange(input.value));
    this.input = input;
    if (this.spec.unit) {
      const unit = this.createElement('span', 'control__unit', labels.control(this.spec.unit));
      row.append(input, unit, minus, plus);
    } else {
      row.append(input, minus, plus);
    }
  }

  writeField(v) {
    if (this.input) this.input.value = labels.readout(v, this.spec.precision ?? decimals(this.spec.step ?? 1));
  }
}

export class SliderControl extends NumberControl {
  buildField(row) {
    const range = this.createElement('input', 'control__range');
    range.type = 'range';
    range.min = String(this.spec.min);
    range.max = String(this.spec.max);
    range.step = String(this.spec.step);
    range.dataset.flex = 'w';
    range.addEventListener('input', () => this.emitInput(range.value));
    range.addEventListener('change', () => this.emitChange(range.value));
    this.range = range;
    row.appendChild(range);
    super.buildField(row);
  }

  writeField(v) {
    super.writeField(v);
    if (this.range) this.range.value = String(v);
  }
}

export class TextControl extends ControlBase {
  buildField(row) {
    const input = this.createElement('input', 'control__field control__field--wide');
    input.type = 'text';
    input.placeholder = this.spec.placeholder ?? '';
    input.addEventListener('input', () => this.emitInput(input.value));
    input.addEventListener('change', () => this.emitChange(input.value));
    this.input = input;
    row.appendChild(input);
  }

  writeField(v) { if (this.input) this.input.value = v ?? ''; }
}

/** Toggle: the whole row is the hit area; ✓ / ○ glyph cell on the right; on = inverted. */
export class ToggleControl extends ControlBase {
  coerce(v) { return Boolean(v); }

  buildField(row) {
    this.glyph = this.createElement('span', 'control__glyph');
    row.appendChild(this.glyph);
    row.setAttribute('role', 'switch');
    row.tabIndex = 0;
    row.addEventListener('click', () => !this.disabled && this.emitChange(!this.value));
    row.addEventListener('keydown', (e) => {
      if (e.key === ' ' || e.key === 'Enter') { e.preventDefault?.(); if (!this.disabled) this.emitChange(!this.value); }
    });
  }

  writeField(v) {
    this.glyph.textContent = lexicon.mark(Boolean(v));
    this.element?.setAttribute('aria-checked', String(v));
    this.setState(this.element, 'selected', v);
  }
}

const optionValue = (o) => (typeof o === 'object' ? o.value : o);
const optionLabel = (o) => (typeof o === 'object' ? o.label ?? String(o.value) : String(o));

/** Choice: equal cells in one row, exclusive; the chosen cell is marked (*), the others ( ). */
export class ChoiceControl extends ControlBase {
  buildField(row) {
    const group = this.createElement('div', 'control__cells');
    group.dataset.flex = 'w';
    this.cells = (this.spec.options ?? []).map((o) => {
      const cell = this.createElement('button', 'control__cell');
      cell.dataset.value = String(optionValue(o));
      cell.dataset.label = labels.control(optionLabel(o));
      cell.addEventListener('click', () => this.emitChange(optionValue(o)));
      group.appendChild(cell);
      return cell;
    });
    row.appendChild(group);
  }

  writeField(v) {
    for (const cell of this.cells ?? []) {
      const on = cell.dataset.value === String(v);
      this.setState(cell, 'selected', on);
      cell.textContent = `${lexicon.mark(on, { one: true })} ${cell.dataset.label}`;
      cell.setAttribute('aria-checked', String(on));
    }
  }
}

/**
 * Select: a value cell marked ▸ (closed) or ▾ (open) that opens its options by anchored expansion —
 * option rows are inserted below the row inside the same stack, never floated.
 */
export class SelectControl extends ControlBase {
  render() {
    const wrap = this.createElement('div', 'select');
    const row = super.render();
    this.list = this.createElement('div', 'select__list');
    this.list.hidden = true;
    for (const o of this.spec.options ?? []) {
      const item = this.createElement('button', 'select__option');
      item.dataset.part = 'control';
      item.dataset.value = String(optionValue(o));
      item.dataset.label = labels.control(optionLabel(o));
      item.addEventListener('click', () => { this.close(); this.emitChange(optionValue(o)); });
      this.list.appendChild(item);
    }
    wrap.append(row, this.list);
    this.row = row;
    this.element = wrap;
    this.writeField(this.value);
    return wrap;
  }

  buildField(row) {
    const button = this.createElement('button', 'control__value');
    this.valueText = this.createElement('span', 'control__value-text');
    this.valueText.dataset.flex = 'w';
    this.caret = this.createElement('span', 'control__glyph', glyphs.get('dropdown', 'collapsed'));
    button.append(this.valueText, this.caret);
    button.setAttribute('aria-haspopup', 'listbox');
    button.addEventListener('click', () => (this.list.hidden ? this.open() : this.close()));
    this.button = button;
    row.appendChild(button);
  }

  open() { this.list.hidden = false; this.button.setAttribute('aria-expanded', 'true'); this.caret.textContent = glyphs.get('dropdown', 'expanded'); }
  close() { this.list.hidden = true; this.button.setAttribute('aria-expanded', 'false'); this.caret.textContent = glyphs.get('dropdown', 'collapsed'); }

  writeField(v) {
    if (!this.valueText) return;
    const match = (this.spec.options ?? []).find((o) => optionValue(o) === v);
    this.valueText.textContent = labels.control(match ? optionLabel(match) : String(v ?? ''));
    for (const item of this.list?.children ?? []) {
      const on = item.dataset.value === String(v);
      this.setState(item, 'selected', on);
      item.textContent = `${lexicon.mark(on, { one: true })} ${item.dataset.label}`;
    }
  }
}

export class ColorControl extends ControlBase {
  buildField(row) {
    const input = this.createElement('input', 'control__swatch');
    input.type = 'color';
    this.hex = this.createElement('span', 'control__hex');
    input.addEventListener('input', () => { this.hex.textContent = input.value.toUpperCase(); this.emitInput(input.value); });
    input.addEventListener('change', () => this.emitChange(input.value));
    this.input = input;
    row.append(this.hex, input);
  }

  writeField(v) {
    if (!this.input) return;
    this.input.value = v;
    this.hex.textContent = String(v).toUpperCase();
  }
}

export class ButtonControl extends ControlBase {
  showsLabel() { return false; }

  buildField(row) {
    const button = this.createElement('button', 'control__action', labels.control(this.spec.label));
    button.dataset.flex = 'w';
    button.addEventListener('click', () => {
      this.spec.onClick?.();
      this.onChange?.(this.key, true);
    });
    row.appendChild(button);
  }
}

/** Readout: label + right-aligned value, read-only. */
export class ReadoutControl extends ControlBase {
  buildField(row) {
    this.out = this.createElement('output', 'control__readout');
    row.appendChild(this.out);
  }

  writeField(v) {
    if (!this.out) return;
    this.out.textContent = typeof v === 'number' ? labels.readout(v, this.spec.precision ?? 0, this.spec.unit) : String(v ?? '');
  }
}
