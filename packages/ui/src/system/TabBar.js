/** TabBar — equal cells, UPPERCASE at F×0.75, active tab inverted with no bottom border. */
import { BaseComponent } from '../foundation.js';
import { labels } from '@einoder/system/labels.js';

export class TabBar extends BaseComponent {
  constructor(tabs, { active = tabs[0]?.id, onSelect = null } = {}) {
    super({ componentType: 'tab-bar' });
    this.tabs = tabs;
    this.active = active;
    this.onSelect = onSelect;
    this.cells = new Map();
  }

  render() {
    const bar = this.createElement('nav', 'tabbar');
    bar.dataset.part = 'control';
    bar.setAttribute('role', 'tablist');
    for (const tab of this.tabs) {
      const cell = this.createElement('button', 'tabbar__tab', labels.control(tab.label));
      cell.dataset.flex = 'w';
      cell.setAttribute('role', 'tab');
      cell.addEventListener('click', () => this.select(tab.id));
      this.cells.set(tab.id, cell);
      bar.appendChild(cell);
    }
    this.element = bar;
    this.select(this.active, false);
    return bar;
  }

  select(id, notify = true) {
    if (!this.cells.has(id)) return;
    this.active = id;
    for (const [tabId, cell] of this.cells) {
      this.setState(cell, 'selected', tabId === id);
      cell.setAttribute('aria-selected', String(tabId === id));
    }
    if (notify) this.onSelect?.(id);
  }
}
