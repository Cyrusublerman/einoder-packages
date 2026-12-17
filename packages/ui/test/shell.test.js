import test from 'node:test';
import assert from 'node:assert/strict';
import { installFakeDom, byClass, findAll } from './fake-dom.js';
import { SiteBoyConfigAdapter, ToolSchema } from '@einoder/system';

installFakeDom();
const { ToolShell, ControlRegistry, ControlBase } = await import('../src/index.js');

const DEF = {
  title: 'Test tool',
  tabs: [
    { label: 'Inputs', blocks: [
      { title: 'size and shape', controls: [
        { type: 'number', label: 'Width', min: 1, max: 10, step: 0.5, value: 4 },
        { type: 'select', label: 'Unit', options: [{ label: 'Millimetres', value: 'mm' }, { label: 'Inches', value: 'in' }] },
        { type: 'toggle', label: 'Snap', value: false },
        { type: 'choice', label: 'Fit', options: ['fit', 'fill'] },
      ] },
      { title: 'Extra', collapsed: true, controls: [{ type: 'text', label: 'Name', value: 'a' }] },
    ] },
    { label: 'Output', blocks: [{ title: 'Result', mode: 'container', controls: [{ type: 'readout', label: 'Area', unit: 'mm²', precision: 1 }] }] },
  ],
  toolbar: { actions: [{ label: 'Reset' }], status: { label: 'Status', value: 'ready' } },
};

function mountShell(def = DEF, hooks = {}) {
  const host = document.createElement('div');
  const shell = new ToolShell(def, hooks).mount(host);
  return { host, shell, root: shell.element };
}

test('renders the schema with the text treatment and glyphs', () => {
  const { root } = mountShell();
  assert.deepEqual(byClass(root, 'tabbar__tab').map((t) => t.textContent), ['INPUTS', 'OUTPUT']);
  assert.deepEqual(byClass(root, 'block__title-text').map((t) => t.textContent), ['Size and Shape', 'Extra', 'Result']);
  assert.deepEqual(byClass(root, 'control__label').map((t) => t.textContent), ['WIDTH', 'UNIT', 'SNAP', 'FIT', 'NAME', 'AREA']);
  assert.deepEqual(byClass(root, 'block__glyph').map((t) => t.textContent), ['▾', '▸']);
  assert.equal(byClass(root, 'toolbar__status')[0].textContent, 'STATUS: READY');
  assert.equal(findAll(root, (el) => el.style.props.size > 0 && el !== root).length, 0, 'no inline styles below the root');
});

test('values flow through onInit, onUpdate and setValue', () => {
  const updates = [];
  let initial;
  const { root, shell } = mountShell(DEF, { onInit: (v) => { initial = v; }, onUpdate: (k, v) => updates.push([k, v]) });
  assert.deepEqual(initial, { width: 4, unit: 'mm', snap: false, fit: 'fit', name: 'a' });

  const [minus, plus] = byClass(root, 'control__step');
  plus.click();
  assert.deepEqual(updates.at(-1), ['width', 4.5]);
  const field = byClass(root, 'control__field')[0];
  field.value = '99'; field.dispatch('change');
  assert.equal(shell.getValue('width'), 10, 'clamped to max');
  field.value = '3.3'; field.dispatch('change');
  assert.equal(shell.getValue('width'), 3.5, 'snapped to step');
  minus.click();
  assert.equal(field.value, '3.0');

  const before = updates.length;
  shell.setValue('width', 2);
  assert.equal(updates.length, before, 'setValue is silent by default');
  shell.setValue('width', 6, true);
  assert.deepEqual(updates.at(-1), ['width', 6]);
});

test('select opens in place and closes on choice', () => {
  const { root, shell } = mountShell();
  const list = byClass(root, 'select__list')[0];
  assert.equal(list.hidden, true);
  byClass(root, 'control__value')[0].click();
  assert.equal(list.hidden, false);
  assert.equal(list.parentNode, byClass(root, 'select')[0], 'options sit inside the stack, not in a floating layer');
  list.children[1].click();
  assert.equal(list.hidden, true);
  assert.equal(shell.getValue('unit'), 'in');
  assert.equal(byClass(root, 'control__value-text')[0].textContent, 'INCHES');
});

test('toggle, choice, blocks and tabs change state by class, not colour', () => {
  const { root, shell } = mountShell();
  const toggle = byClass(root, 'control--toggle')[0];
  toggle.click();
  assert.equal(shell.getValue('snap'), true);
  assert.ok(toggle.classList.contains('is-selected'));
  assert.equal(byClass(toggle, 'control__glyph')[0].textContent, '[x]');

  const cells = byClass(root, 'control__cell');
  cells[1].click();
  assert.equal(shell.getValue('fit'), 'fill');
  assert.deepEqual(cells.map((c) => c.classList.contains('is-selected')), [false, true]);
  assert.deepEqual(cells.map((c) => c.textContent.slice(0, 3)), ['( )', '(*)'], 'chosen is a mark, not inversion');

  const extra = byClass(root, 'block')[1];
  const body = byClass(extra, 'block__body')[0];
  assert.equal(body.hidden, true);
  byClass(extra, 'block__title')[0].click();
  assert.equal(body.hidden, false);
  assert.equal(byClass(extra, 'block__glyph')[0].textContent, '▾');

  const panels = byClass(root, 'tool__panel');
  assert.deepEqual(panels.map((p) => p.hidden), [false, true]);
  byClass(root, 'tabbar__tab')[1].click();
  assert.deepEqual(panels.map((p) => p.hidden), [true, false]);
});


test('unknown types are rejected unless registered', () => {
  const def = { title: 'R', tabs: [{ label: 'A', blocks: [{ title: 'B', controls: [{ type: 'stars', label: 'Rating', value: 3 }] }] }] };
  assert.throws(() => new ToolShell(def));
  class StarsControl extends ControlBase {
    buildField(row) { this.out = this.createElement('span', 'stars'); row.appendChild(this.out); }
    writeField(v) { if (this.out) this.out.textContent = '■'.repeat(v); }
  }
  const registry = ControlRegistry.withDefaults().register('stars', StarsControl);
  const host = document.createElement('div');
  const shell = new ToolShell(def, { registry }).mount(host);
  assert.equal(byClass(shell.element, 'stars')[0].textContent, '■■■');
});

test('a SiteBoy TOOL_CONFIG renders through the adapter', () => {
  const config = {
    title: 'Polygon Calculator',
    sidebar: [
      ['PARAMETERS', [['Basic', [['number', 'Sides', 3, 24, 1, { value: 6, key: 'sides' }]]]]],
      ['DISPLAY', [['View', [['checkbox', 'Show Labels', { key: 'labels' }]]]]],
    ],
  };
  const schema = new ToolSchema(new SiteBoyConfigAdapter().toDefinition(config));
  const host = document.createElement('div');
  const shell = new ToolShell(schema).mount(host);
  assert.deepEqual(shell.getValues(), { sides: 6, labels: false });
  assert.deepEqual(byClass(shell.element, 'tabbar__tab').map((t) => t.textContent), ['PARAMETERS', 'DISPLAY']);
});

test('destroy detaches the shell', () => {
  const { host, shell } = mountShell();
  shell.destroy();
  assert.equal(host.children.length, 0);
  assert.equal(shell.isDestroyed, true);
});

test('frame model drives margin, sidebar width and canvas height for any aesthetic', async () => {
  const { Aesthetic } = await import('@einoder/system');
  const { shell, root } = mountShell();
  shell.applyOrientation({ w: 1280, h: 800 });
  const model = shell.frame.compute({ w: 1280, h: 800 });
  assert.equal(root.style.getPropertyValue('--tool-margin'), '1px');
  assert.equal(root.style.getPropertyValue('--sidebar-w'), `${model.find((x) => x.id === 'sidebar').w}px`);
  assert.equal(root.style.getPropertyValue('--f'), `${model[0].grid.f}px`, 'F derived on the cell grid');
  assert.equal(model[0].grid.cols % 12, 0);
  assert.ok(root.classList.contains('tool--landscape'));

  const wide = new ToolShell(DEF, { aesthetic: Aesthetic.siteboy().with({ f: 16, sidebar: 20, margin: { mode: 'S' }, grid: { mode: 'px' } }) })
    .mount(document.createElement('div'));
  wide.applyOrientation({ w: 1280, h: 800 });
  assert.equal(wide.element.style.getPropertyValue('--tool-margin'), '64px');
  assert.equal(wide.element.style.getPropertyValue('--sidebar-w'), '320px');
  assert.equal(wide.element.style.getPropertyValue('--f'), '16px');

  shell.applyOrientation({ w: 390, h: 844 });
  assert.ok(root.classList.contains('tool--portrait'));
  const pcs = shell.frame.compute({ w: 390, h: 844 }).find((x) => x.id === 'pcs');
  assert.equal(root.style.getPropertyValue('--pcs-h'), `${pcs.h}px`);
  const snapped = new ToolShell(DEF, { aesthetic: Aesthetic.siteboy().with({ snap: 'siteboy' }) }).mount(document.createElement('div'));
  snapped.applyOrientation({ w: 390, h: 844 });
  assert.equal(Number.parseInt(snapped.element.style.getPropertyValue('--pcs-h'), 10) % 28, 0);
});
