/**
 * ControlBase — the composite component contract (SiteBoy composite-components C1–C5):
 *   C1 per-edge borders via `borders` / `embedded`
 *   C2 every size from F (CSS custom properties, never inline px)
 *   C3 getValue / setValue(v, triggerChange = false) / onInput / onChange
 *   C4 render / destroy lifecycle
 *   C5 no outer margin
 * Subclasses implement buildField() and readField()/writeField().
 */
import { BaseComponent } from '../foundation.js';
import { labels } from '@einoder/system/labels.js';

export class ControlBase extends BaseComponent {
  constructor(spec, { onInput = null, onChange = null } = {}) {
    super({ componentType: `control-${spec.type}` });
    this.spec = spec;
    this.key = spec.key;
    this.value = spec.value;
    this.onInput = onInput;
    this.onChange = onChange;
    this.disabled = Boolean(spec.disabled);
  }

  /** Edges this control draws. In a stack the container decides; default: top only if not first. */
  setBorders({ top = false, bottom = false } = {}) {
    if (!this.element) return;
    this.element.classList.toggle('has-border-top', top);
    this.element.classList.toggle('has-border-bottom', bottom);
  }

  render() {
    const row = this.createElement('div', `control control--${this.spec.type}`);
    row.dataset.part = 'control';
    row.dataset.key = this.key;
    if (this.spec.label && this.showsLabel()) {
      const label = this.createElement('span', 'control__label', labels.control(this.spec.label));
      label.dataset.flex = 'w';
      row.appendChild(label);
    }
    this.buildField(row);
    this.element = row;
    this.writeField(this.value);
    this.setDisabled(this.disabled);
    return row;
  }

  showsLabel() { return true; }

  // eslint-disable-next-line no-unused-vars
  buildField(row) { throw new Error(`${this.constructor.name} must implement buildField`); }

  // eslint-disable-next-line no-unused-vars
  writeField(value) {}

  getValue() { return this.value; }

  setValue(value, triggerChange = false) {
    const next = this.coerce(value);
    this.value = next;
    if (this.element) this.writeField(next);
    if (triggerChange) this.onChange?.(this.key, next);
  }

  coerce(value) { return value; }

  /** Called by subclasses on live edits (drag, typing). */
  emitInput(value) {
    this.value = this.coerce(value);
    this.onInput?.(this.key, this.value);
  }

  /** Called by subclasses on committed edits. */
  emitChange(value) {
    this.value = this.coerce(value);
    this.writeField(this.value);
    this.onChange?.(this.key, this.value);
  }

  setDisabled(on) {
    this.disabled = Boolean(on);
    this.setState(this.element, 'disabled', this.disabled);
  }

  setError(on) {
    this.setState(this.element, 'error', on);
  }
}
