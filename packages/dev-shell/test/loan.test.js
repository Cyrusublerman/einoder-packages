import test from 'node:test';
import assert from 'node:assert/strict';
import { installFakeDom, byClass, createHost } from '../../ui/test/fake-dom.js';
import { Loan } from '../src/examples/loan/model.js';

installFakeDom();
const { LoanTool } = await import('../src/examples/loan/loan-tool.js');

test('loan maths matches the standard formula', () => {
  const loan = new Loan({ principal: 600000, ratePct: 6.2, years: 30 });
  assert.equal(loan.payment().toFixed(2), '3674.81');
  const rows = loan.schedule();
  assert.equal(rows.length, 30);
  assert.ok(rows.at(-1).balance < 0.01);
  assert.equal(new Loan({ principal: 1200, ratePct: 0, years: 1 }).payment(), 100);
});

test('the loan tool runs on the extracted system and stays in sync', () => {
  const host = createHost();
  const tool = new LoanTool().mount(host);
  const root = tool.shell.element;
  assert.equal(byClass(root, 'tabbar').length, 0, 'one tab means no tab bar');
  assert.equal(byClass(root, 'control__readout')[0].textContent, '3674.81');
  assert.equal(byClass(root, 'toolbar__status')[0].textContent, 'PERIODS: 360');
  assert.equal(byClass(root, 'datatable__row').length, 30);

  byClass(root, 'control__cell')[1].click(); // fortnightly
  assert.equal(byClass(root, 'toolbar__status')[0].textContent, 'PERIODS: 780');
  const fortnightly = Number(byClass(root, 'control__readout')[0].textContent);
  assert.ok(fortnightly > 1600 && fortnightly < 1700, String(fortnightly));

  const years = byClass(root, 'control__field')[2];
  years.value = '10'; years.dispatch('change');
  assert.equal(byClass(root, 'datatable__row').length, 10);

  byClass(root, 'toolbar__action')[0].click();
  assert.equal(byClass(root, 'toolbar__status')[0].textContent, 'PERIODS: 360');
  tool.destroy();
  assert.equal(host.children.length, 0);
});
