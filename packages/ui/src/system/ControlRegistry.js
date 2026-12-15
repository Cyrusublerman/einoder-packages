/**
 * ControlRegistry — maps schema control types to classes. Replaces SiteBoy's
 * hard-coded COMPONENT_TYPES table: a host registers its own types without editing core.
 */
import {
  NumberControl, SliderControl, TextControl, ToggleControl, ChoiceControl,
  SelectControl, ColorControl, ButtonControl, ReadoutControl,
} from './controls.js';

export class ControlRegistry {
  constructor(entries = {}) {
    this.types = new Map(Object.entries(entries));
  }

  static withDefaults() {
    return new ControlRegistry({
      number: NumberControl, slider: SliderControl, text: TextControl, toggle: ToggleControl,
      choice: ChoiceControl, select: SelectControl, color: ColorControl, button: ButtonControl,
      readout: ReadoutControl,
    });
  }

  register(type, ControlClass) {
    this.types.set(type, ControlClass);
    return this;
  }

  has(type) { return this.types.has(type); }

  create(spec, handlers) {
    const ControlClass = this.types.get(spec.type);
    if (!ControlClass) throw new Error(`No control registered for type "${spec.type}"`);
    return new ControlClass(spec, handlers);
  }

  /** Type table in the shape ToolSchema validates against. */
  schemaTypes(base = {}) {
    const out = { ...base };
    for (const type of this.types.keys()) out[type] ??= {};
    return out;
  }
}
