/**
 * DataTable — read-only rows of values on the F grid: header row and data rows 2F tall,
 * UPPERCASE header at F×0.75, numbers right-aligned, cells divided by border-left.
 */
import { BaseComponent } from '../foundation.js';
import { labels } from '@einoder/system/labels.js';

export class DataTable extends BaseComponent {
  /** @param {{key: string, label: string, numeric?: boolean, precision?: number, unit?: string}[]} columns */
  constructor(columns, { rows = [] } = {}) {
    super({ componentType: 'data-table' });
    this.columns = columns;
    this.rows = rows;
  }

  render() {
    const table = this.createElement('div', 'datatable');
    table.setAttribute('role', 'table');
    table.dataset.part = 'stack';
    table.appendChild(this.row(this.columns.map((c) => labels.control(c.label)), 'datatable__head'));
    this.body = this.createElement('div', 'datatable__body');
    table.appendChild(this.body);
    this.element = table;
    this.setRows(this.rows);
    return table;
  }

  row(texts, className = 'datatable__row') {
    const row = this.createElement('div', className);
    row.setAttribute('role', 'row');
    row.dataset.part = 'control';
    texts.forEach((text, i) => {
      const cell = this.createElement('span', `datatable__cell${this.columns[i].numeric ? ' is-numeric' : ''}`, text);
      cell.dataset.flex = 'w';
      row.appendChild(cell);
    });
    return row;
  }

  format(column, value) {
    return column.numeric ? labels.readout(value, column.precision ?? 0, column.unit) : String(value ?? '');
  }

  setRows(rows) {
    this.rows = rows;
    if (!this.body) return;
    this.clearElement(this.body);
    for (const r of rows) this.body.appendChild(this.row(this.columns.map((c) => this.format(c, r[c.key]))));
  }
}
