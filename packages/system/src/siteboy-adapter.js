/**
 * SiteBoyConfigAdapter — reads a SiteBoy ToolBase TOOL_CONFIG (positional arrays)
 * and returns a ToolSchema definition, so existing tools can move without rewrites.
 *
 * Handles the three sidebar shapes ToolBase accepts:
 *   tabs:     [[TAB, [[Block, [[type, ...args]]]]], ...]
 *   one tab:  [[TAB, [[Block, [...]]]]]
 *   blocks:   [[Block, [[type, ...args]], opts?], ...]
 * plus 3-level panels inside a tab ([[Panel, [[Block, [...]]]]]).
 * Unlike ToolBase, shapes are detected by component type, not by array length.
 */
import { labels } from './labels.js';

const TYPE_MAP = Object.freeze({
  slider: 'slider', stepper: 'slider', number: 'number',
  text: 'text', textarea: 'text',
  dropdown: 'select', select: 'select',
  toggle: 'choice', radio: 'choice', checkbox: 'toggle',
  color: 'color', button: 'button',
  label: 'readout', value: 'readout', markdown: 'readout', progress: 'readout',
});

export class SiteBoyConfigAdapter {
  constructor({ typeMap = TYPE_MAP, unsupported = 'keep' } = {}) {
    this.typeMap = typeMap;
    this.unsupported = unsupported; // 'keep' passes the SiteBoy type through; 'drop' skips it
    this.skipped = [];
  }

  /** [title, [[...], ...], opts?] — a block or a panel of blocks. */
  isGroup(item) {
    return Array.isArray(item) && typeof item[0] === 'string' && Array.isArray(item[1]) && item[1].every(Array.isArray);
  }

  /** A group whose children are themselves groups is a panel (3-level), else a block. */
  isPanel(item) {
    return this.isGroup(item) && item[1].length > 0 && item[1].every((c) => this.isGroup(c));
  }

  /** @returns {object} definition for new ToolSchema(def) */
  toDefinition(config = {}) {
    const sidebar = config.sidebar ?? [];
    const tabs = sidebar.every((item) => this.isGroup(item) && !this.isPanel(item))
      ? [{ label: 'Parameters', blocks: sidebar.map((b) => this.block(b)) }]
      : sidebar.map(([label, content]) => ({ label, blocks: this.blocks(content) }));
    return { title: config.title ?? '', tabs, surface: { kind: config.canvas?.mode === 'none' ? 'none' : 'canvas', ...config.canvas } };
  }

  blocks(content = []) {
    return content.flatMap((item) => (this.isPanel(item) ? this.blocks(item[1]) : [this.block(item)]));
  }

  block([title, components = [], opts = {}]) {
    const mode = opts.mode === 'selectable' || opts.mode === 'selectableCollapsible' ? 'selectable'
      : opts.collapsible === false ? 'container' : 'collapsible';
    return {
      title,
      mode,
      collapsed: Boolean(opts.defaultCollapsed),
      controls: components.map((c) => this.control(c)).filter(Boolean),
    };
  }

  control(component) {
    const [rawType, ...rest] = component;
    const args = [...rest];
    const last = args[args.length - 1];
    const extra = last && typeof last === 'object' && !Array.isArray(last) ? args.pop() : {};
    const source = rawType.toLowerCase();
    const type = this.typeMap[source];
    if (!type) {
      this.skipped.push(source);
      return this.unsupported === 'keep' ? { type: source, label: args[0], args, ...extra } : null;
    }
    const label = args[0];
    const key = extra.key ?? (label ? labels.key(label) : undefined);
    switch (source) {
      case 'slider': case 'number': case 'stepper':
        return { type, label, key, min: args[1] ?? 0, max: args[2] ?? 100, step: args[3] ?? 1, value: extra.value ?? args[1] ?? 0, ...extra };
      case 'text': case 'textarea':
        return { type, label, key, value: args[1] ?? '', multiline: source === 'textarea', ...extra };
      case 'dropdown': case 'select': case 'toggle': case 'radio':
        return { type, label, key, options: args[1] ?? [], ...extra };
      case 'checkbox':
        return { type, label, key, value: Boolean(extra.value), ...extra };
      case 'color':
        return { type, label, key, value: extra.value ?? args[1] ?? '#000000', ...extra };
      case 'button':
        return { type, label, key, ...(typeof args[1] === 'function' ? { onClick: args[1] } : {}), ...extra };
      default:
        return { type, label: '', key: extra.key ?? labels.key(`${source} ${String(args[0] ?? '').slice(0, 24)}`), value: args[0] ?? '', ...extra };
    }
  }
}
