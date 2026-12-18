/**
 * Toolbar — equal 6F action cells and one flex status cell ("LABEL: VALUE").
 * No unclaimed space: the status cell takes whatever the actions leave.
 */
import { BaseComponent } from '../foundation.js';
import { labels } from '@einoder/system/labels.js';

export class Toolbar extends BaseComponent {
  constructor({ actions = [], status = null } = {}, { onAction = null } = {}) {
    super({ componentType: 'toolbar' });
    this.actions = actions;
    this.status = status;
    this.onAction = onAction;
  }

  render() {
    const bar = this.createElement('div', 'toolbar');
    bar.dataset.part = 'control';
    for (const action of this.actions) {
      const cell = this.createElement('button', 'toolbar__action', labels.control(action.label));
      cell.addEventListener('click', () => this.onAction?.(action.id));
      bar.appendChild(cell);
    }
    this.statusCell = this.createElement('output', 'toolbar__status');
    this.statusCell.dataset.flex = 'w';
    bar.appendChild(this.statusCell);
    this.element = bar;
    if (this.status) this.setStatus(this.status.label, this.status.value);
    return bar;
  }

  setStatus(label, value) {
    this.status = { label, value };
    if (this.statusCell) this.statusCell.textContent = labels.status(label, value);
  }
}
