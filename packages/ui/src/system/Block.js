/**
 * Block — a structural group of controls in the sidebar stack.
 * Title row in Title Case; ▸/▾ for closed/open, (*)/( ) for a chosen block (lexicon).
 * Modes: container (always open), collapsible, selectable (title selects the block).
 */
import { BaseComponent } from '../foundation.js';
import { glyphs } from '@einoder/system/glyphs.js';
import { labels } from '@einoder/system/labels.js';
import { lexicon } from '@einoder/system/lexicon.js';

export class Block extends BaseComponent {
  constructor(spec, { onSelect = null } = {}) {
    super({ componentType: 'block' });
    this.spec = spec;
    this.collapsed = spec.mode === 'collapsible' && spec.collapsed;
    this.selected = false;
    this.onSelect = onSelect;
    this.controls = [];
  }

  render() {
    const el = this.createElement('section', `block block--${this.spec.mode}`);
    el.dataset.part = 'block';
    el.dataset.id = this.spec.id;
    if (this.spec.title) {
      const head = this.createElement('div', 'block__title');
      head.dataset.part = 'title';
      const text = this.createElement('span', 'block__title-text', labels.title(this.spec.title));
      text.dataset.flex = 'w';
      head.appendChild(text);
      if (this.spec.mode !== 'container') {
        this.glyph = this.createElement('span', 'block__glyph');
        head.appendChild(this.glyph);
        head.tabIndex = 0;
        head.addEventListener('click', () => this.activate());
        head.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault?.(); this.activate(); } });
      }
      el.appendChild(head);
    }
    this.body = this.createElement('div', 'block__body');
    el.appendChild(this.body);
    this.element = el;
    this.sync();
    return el;
  }

  /** Add a rendered control; dividers come from CSS (border-top on all but first). */
  add(control) {
    this.controls.push(control);
    this.body.appendChild(control.element ?? control.render());
    return control;
  }

  activate() {
    if (this.spec.mode === 'collapsible') this.setCollapsed(!this.collapsed);
    if (this.spec.mode === 'selectable') this.onSelect?.(this);
  }

  setCollapsed(on) {
    this.collapsed = Boolean(on);
    this.sync();
  }

  setSelected(on) {
    this.selected = Boolean(on);
    this.sync();
  }

  sync() {
    if (!this.element) return;
    this.body.hidden = this.collapsed;
    this.setState(this.element, 'selected', this.selected);
    if (!this.glyph) return;
    this.glyph.textContent = this.spec.mode === 'selectable'
      ? lexicon.mark(this.selected, { one: true })
      : glyphs.get('structural', this.collapsed ? 'collapsed' : 'expanded');
  }

  destroy() {
    for (const c of this.controls) c.destroy();
    this.controls = [];
    super.destroy();
  }
}
