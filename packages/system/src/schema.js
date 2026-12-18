/**
 * ToolSchema — the declarative description of a tool, independent of any renderer.
 *
 *   { title, tabs: [{ label, blocks: [{ title, mode, collapsed, controls: [...] }] }],
 *     surface: { kind }, toolbar: { actions: [{ id, label }], status: { label, value } } }
 *
 * A control is { type, key, label, ...typeOptions }.
 */
import { labels } from './labels.js';

/** Control types and their defaults. Renderers register a class per type. */
export const CONTROL_TYPES = Object.freeze({
  number: { value: 0, min: -Infinity, max: Infinity, step: 1, unit: '' },
  slider: { value: 0, min: 0, max: 100, step: 1, unit: '' },
  text: { value: '', placeholder: '' },
  select: { value: undefined, options: [] },
  toggle: { value: false },
  choice: { value: undefined, options: [] },
  color: { value: '#000000' },
  button: { value: null },
  readout: { value: '', precision: 0, unit: '' },
});

export const BLOCK_MODES = Object.freeze(['container', 'collapsible', 'selectable']);

export class SchemaError extends Error {
  constructor(problems) {
    super(`Invalid tool schema:\n- ${problems.join('\n- ')}`);
    this.problems = problems;
  }
}

export class ToolSchema {
  /** @param {object} def  @param {{types?: object}} [opts] */
  constructor(def, { types = CONTROL_TYPES } = {}) {
    this.types = types;
    this.def = this.normalize(def);
    const problems = this.validate(this.def);
    if (problems.length) throw new SchemaError(problems);
  }

  normalize(def = {}) {
    const tabs = (def.tabs ?? []).map((tab, ti) => ({
      id: tab.id ?? labels.key(tab.label ?? `tab ${ti + 1}`),
      label: tab.label ?? `Tab ${ti + 1}`,
      blocks: (tab.blocks ?? []).map((block, bi) => ({
        id: block.id ?? labels.key(block.title ?? `block ${bi + 1}`),
        title: block.title ?? '',
        mode: block.mode ?? 'collapsible',
        collapsed: Boolean(block.collapsed),
        controls: (block.controls ?? []).map((c) => this.normalizeControl(c)),
      })),
    }));
    return {
      title: def.title ?? '',
      tabs,
      surface: { kind: 'canvas', ...(def.surface ?? {}) },
      toolbar: {
        actions: (def.toolbar?.actions ?? []).map((a) => ({ id: a.id ?? labels.key(a.label), label: a.label })),
        status: def.toolbar?.status ?? null,
      },
    };
  }

  normalizeControl(control) {
    const defaults = this.types[control.type] ?? {};
    const key = control.key ?? labels.key(control.label ?? control.type);
    const merged = { ...defaults, ...control, key };
    if (merged.value === undefined && Array.isArray(merged.options) && merged.options.length) {
      const first = merged.options[0];
      merged.value = typeof first === 'object' ? first.value : first;
    }
    return merged;
  }

  validate(def) {
    const problems = [];
    const seen = new Set();
    if (!def.tabs.length) problems.push('schema has no tabs');
    for (const tab of def.tabs) {
      for (const block of tab.blocks) {
        if (!BLOCK_MODES.includes(block.mode)) problems.push(`block "${block.title}": unknown mode "${block.mode}"`);
        for (const c of block.controls) {
          if (!(c.type in this.types)) problems.push(`control "${c.key}": unknown type "${c.type}"`);
          if (seen.has(c.key)) problems.push(`control key "${c.key}" is used twice`);
          seen.add(c.key);
          if ((c.type === 'number' || c.type === 'slider') && !(c.min <= c.value && c.value <= c.max)) {
            problems.push(`control "${c.key}": value ${c.value} outside ${c.min}..${c.max}`);
          }
        }
      }
    }
    return problems;
  }

  /** Every control, in order, with its tab and block. */
  *controls() {
    for (const tab of this.def.tabs) {
      for (const block of tab.blocks) {
        for (const control of block.controls) yield { tab, block, control };
      }
    }
  }

  /** Initial values keyed by control key. */
  defaults() {
    const out = {};
    for (const { control } of this.controls()) {
      if (control.type !== 'button' && control.type !== 'readout') out[control.key] = control.value;
    }
    return out;
  }
}
