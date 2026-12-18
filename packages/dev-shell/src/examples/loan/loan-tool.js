/**
 * Loan calculator — a tool with nothing to do with SiteBoy, built only from the
 * extracted system: a schema, ToolShell for the sidebar and toolbar, DataTable in the PCS.
 */
import { ToolShell, DataTable } from '@einoder/ui';
import { Loan } from './model.js';

export const LOAN_TOOL = Object.freeze({
  title: 'Loan calculator',
  tabs: [{
    label: 'Loan',
    blocks: [
      { title: 'Loan', mode: 'container', controls: [
        { type: 'number', key: 'principal', label: 'Amount', min: 1000, max: 5000000, step: 1000, value: 600000 },
        { type: 'number', key: 'ratePct', label: 'Rate', unit: '%', min: 0, max: 25, step: 0.05, value: 6.2 },
        { type: 'slider', key: 'years', label: 'Years', min: 1, max: 40, step: 1, value: 30 },
        { type: 'choice', key: 'frequency', label: 'Repay', options: ['monthly', 'fortnightly', 'weekly'] },
      ] },
      { title: 'Result', mode: 'container', controls: [
        { type: 'readout', key: 'payment', label: 'Repayment', precision: 2 },
        { type: 'readout', key: 'interest', label: 'Total interest', precision: 0 },
      ] },
    ],
  }],
  surface: { kind: 'table' },
  toolbar: { actions: [{ id: 'reset', label: 'Reset' }], status: { label: 'Periods', value: '—' } },
});

const COLUMNS = [
  { key: 'year', label: 'Year', numeric: true },
  { key: 'paid', label: 'Paid', numeric: true },
  { key: 'interest', label: 'Interest', numeric: true },
  { key: 'balance', label: 'Balance', numeric: true },
];

export class LoanTool {
  constructor() {
    this.table = new DataTable(COLUMNS);
    this.shell = new ToolShell(LOAN_TOOL, {
      onUpdate: (key) => { if (key !== 'payment' && key !== 'interest') this.refresh(); },
      onAction: (id) => { if (id === 'reset') this.reset(); },
    });
  }

  mount(host) {
    this.shell.mount(host);
    this.shell.getSurface().appendChild(this.table.render());
    this.refresh();
    return this;
  }

  loan() {
    const { principal, ratePct, years, frequency } = this.shell.getValues();
    return new Loan({ principal, ratePct, years, frequency });
  }

  refresh() {
    const loan = this.loan();
    this.shell.setValue('payment', loan.payment());
    this.shell.setValue('interest', loan.totalInterest());
    this.shell.setStatus('Periods', loan.periods);
    this.table.setRows(loan.schedule());
  }

  reset() {
    for (const block of LOAN_TOOL.tabs[0].blocks) {
      for (const c of block.controls) if (c.value !== undefined) this.shell.setValue(c.key, c.value);
    }
    this.shell.setValue('frequency', 'monthly');
    this.refresh();
  }

  destroy() {
    this.table.destroy();
    this.shell.destroy();
  }
}
