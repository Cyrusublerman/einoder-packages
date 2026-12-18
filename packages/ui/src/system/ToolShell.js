/**
 * ToolShell — renders a ToolSchema as a tool page: header, sidebar (tab bar + block stack),
 * primary content surface and toolbar. Replaces SiteBoy ToolBase's DOM building with
 * small classes; geometry follows @einoder/system ToolFrame, styling lives in tool.css.
 *
 *   const shell = new ToolShell(definition, { onUpdate(key, value, values) {} });
 *   shell.mount(document.body);
 *   draw(shell.getSurface(), shell.getValues());
 */
import { BaseComponent } from '../foundation.js';
import { Aesthetic } from '@einoder/system/aesthetic.js';
import { CONTROL_TYPES, ToolSchema } from '@einoder/system/schema.js';
import { ToolFrame } from '@einoder/system/layout.js';
import { labels } from '@einoder/system/labels.js';
import { ControlRegistry } from './ControlRegistry.js';
import { Block } from './Block.js';
import { TabBar } from './TabBar.js';
import { Toolbar } from './Toolbar.js';
import { DomProbe } from './DomProbe.js';

export class ToolShell extends BaseComponent {
  constructor(definition, {
    aesthetic = Aesthetic.siteboy(),
    registry = ControlRegistry.withDefaults(),
    onInit = null, onUpdate = null, onAction = null, onSelectBlock = null,
  } = {}) {
    super({ componentType: 'tool-shell' });
    this.aesthetic = aesthetic;
    this.scale = aesthetic.scale;
    this.registry = registry;
    this.schema = definition instanceof ToolSchema
      ? definition
      : new ToolSchema(definition, { types: registry.schemaTypes(CONTROL_TYPES) });
    this.hooks = { onInit, onUpdate, onAction, onSelectBlock };
    this.values = this.schema.defaults();
    this.controls = new Map();
    this.panels = new Map();
    this.blocks = [];
    const { toolbar } = this.schema.def;
    this.frame = new ToolFrame(aesthetic, {
      tabs: this.schema.def.tabs.length,
      toolbar: Boolean(toolbar.actions.length || toolbar.status),
    });
  }

  render() {
    const def = this.schema.def;
    const root = this.createElement('div', 'tool');
    root.dataset.part = 'root';
    for (const [name, value] of Object.entries(this.scale.toCssVars())) this.setCssVar(root, name, value);

    const header = this.createElement('header', 'tool__header', labels.control(def.title));
    header.dataset.part = 'control';
    header.dataset.id = 'header';

    const sidebar = this.createElement('aside', 'tool__sidebar');
    sidebar.dataset.part = 'sidebar';
    if (def.tabs.length > 1) {
      this.tabBar = new TabBar(def.tabs, { onSelect: (id) => this.selectTab(id) });
      sidebar.appendChild(this.tabBar.render());
    }
    for (const tab of def.tabs) sidebar.appendChild(this.renderPanel(tab));

    const pcs = this.createElement('main', 'tool__pcs');
    pcs.dataset.part = 'pcs';
    this.surface = this.createElement('div', 'tool__surface');
    this.surface.dataset.part = 'surface';
    this.surface.dataset.flex = 'wh';
    pcs.appendChild(this.surface);
    if (this.frame.toolbar) {
      this.toolbar = new Toolbar(def.toolbar, { onAction: (id) => this.hooks.onAction?.(id, this.getValues()) });
      pcs.appendChild(this.toolbar.render());
    }

    root.append(header, sidebar, pcs);
    this.element = root;
    this.selectTab(def.tabs[0].id);
    return root;
  }

  renderPanel(tab) {
    const panel = this.createElement('div', 'tool__panel');
    panel.dataset.part = 'panel';
    panel.dataset.id = tab.id;
    for (const spec of tab.blocks) {
      const block = new Block(spec, { onSelect: (b) => this.selectBlock(tab, b) });
      panel.appendChild(block.render());
      for (const controlSpec of spec.controls) {
        const control = this.registry.create(controlSpec, {
          onInput: (key, value) => this.update(key, value),
          onChange: (key, value) => this.update(key, value),
        });
        block.add(control);
        this.controls.set(controlSpec.key, control);
      }
      block.tab = tab.id;
      this.blocks.push(block);
    }
    this.panels.set(tab.id, panel);
    return panel;
  }

  update(key, value) {
    if (this.controls.get(key)?.spec.type !== 'button') this.values[key] = value;
    this.hooks.onUpdate?.(key, value, this.getValues());
  }

  selectTab(id) {
    for (const [tabId, panel] of this.panels) panel.hidden = tabId !== id;
    this.tabBar?.select(id, false);
    this.activeTab = id;
  }

  selectBlock(tab, block) {
    for (const b of this.blocks) if (b.tab === tab.id) b.setSelected(b === block);
    this.hooks.onSelectBlock?.(block.spec.id, this.getValues());
  }

  /** Mount, follow orientation, and fire onInit with the starting values. */
  mount(container) {
    container.appendChild(this.render());
    this.applyOrientation();
    const RO = globalThis.ResizeObserver;
    if (RO) {
      this.observer = new RO(() => this.applyOrientation());
      this.observer.observe(container);
    }
    this.hooks.onInit?.(this.getValues(), this);
    return this;
  }

  applyOrientation(viewport = this.viewport()) {
    if (!this.element || !viewport) return;
    const portrait = this.frame.orientation(viewport) === 'portrait';
    this.element.classList.toggle('tool--portrait', portrait);
    this.element.classList.toggle('tool--landscape', !portrait);
    // The layout model, not CSS guesswork, decides the margin and the portrait canvas height.
    const boxes = this.frame.compute(viewport);
    const box = (id) => boxes.find((b) => b.id === id);
    this.setCssVar(this.element, '--tool-margin', `${this.aesthetic.marginPx()}px`);
    this.setCssVar(this.element, '--pcs-h', `${box('pcs').h}px`);
    this.setCssVar(this.element, '--sidebar-w', `${box('sidebar').w}px`);
    const { grid } = boxes[0];
    if (grid.mode === 'cells') {
      // F is derived per viewport so the frame is whole cells; every CSS size follows --f.
      this.setCssVar(this.element, '--f', `${grid.f}px`);
      this.setCssVar(this.element, '--c', `${grid.c}px`);
      this.setCssVar(this.element, '--l', `${grid.l}px`);
      this.setCssVar(this.element, '--tool-margin-top', `${boxes[0].y}px`);
      this.setCssVar(this.element, '--tool-w', `${boxes[0].w}px`);
      this.setCssVar(this.element, '--tool-h', `${boxes[0].h}px`);
    }
  }

  viewport() {
    const w = globalThis.innerWidth; const h = globalThis.innerHeight;
    return w && h ? { w, h } : null;
  }

  getValue(key) { return this.values[key]; }
  getValues() { return { ...this.values }; }
  getControl(key) { return this.controls.get(key); }
  getSurface() { return this.surface; }

  setValue(key, value, triggerChange = false) {
    const control = this.controls.get(key);
    if (!control) throw new Error(`No control "${key}"`);
    control.setValue(value, false);
    this.values[key] = control.getValue();
    if (triggerChange) this.hooks.onUpdate?.(key, this.values[key], this.getValues());
  }

  setStatus(label, value) { this.toolbar?.setStatus(label, value); }

  /** Measure the rendered page against the Design Law (needs a real browser layout). */
  audit(options) { return new DomProbe(this.element, { aesthetic: this.aesthetic, ...options }).run(); }

  destroy() {
    this.observer?.disconnect();
    for (const b of this.blocks) b.destroy();
    this.tabBar?.destroy();
    this.toolbar?.destroy();
    super.destroy();
  }
}
