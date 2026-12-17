import test from 'node:test';
import assert from 'node:assert/strict';
import { installFakeDom, findAll } from './fake-dom.js';
import { Aesthetic, PageFrame, Partition } from '@einoder/system';

installFakeDom();
const { TreeView, GalleryView, PageShell } = await import('../src/index.js');

const TREE = { label: 'Studio', children: [
  { label: 'Work', children: [{ label: 'Prints' }, { label: 'Murals' }] },
  { label: 'Notes', children: [{ label: 'Process' }] },
] };
const vars = (el) => ['--x', '--y', '--w', '--h'].map((k) => el.style.getPropertyValue(k));
const byId = (root, id) => findAll(root, (n) => n.dataset?.id === id)[0];

test('tree view draws the model and folds on click', () => {
  const view = new TreeView(TREE);
  const root = view.render();
  assert.equal(findAll(root, (n) => n.dataset?.part === 'label').length, 3);
  const work = byId(root, 'node-0.0');
  work.click();
  assert.equal(findAll(root, (n) => n.dataset?.part === 'label').length, 5);
  assert.equal(findAll(root, (n) => n.tagName?.toLowerCase() === 'line' && n.getAttribute('data-kind') === 'rail').length, 2);
  assert.deepEqual(view.audit().findings, []);
  work.click();
  assert.equal(findAll(root, (n) => n.dataset?.part === 'label').length, 3);
});

test('gallery view places cards exactly where the model says and re-flows on resize', () => {
  const items = [1, 2, 3].map((i) => ({ id: `w${i}`, label: `Work ${i}`, src: `w${i}.jpg` }));
  const view = new GalleryView(items, { width: 600 });
  const root = view.render();
  assert.deepEqual(vars(byId(root, 'w3')), ['0px', '363px', '600px', '642px']);
  assert.equal(findAll(root, (n) => n.tagName?.toLowerCase() === 'img').length, 3);
  view.resize(320);
  assert.equal(byId(root, 'w1').style.getPropertyValue('--w'), '153px');
  const masonry = new GalleryView(items.map((it, i) => ({ ...it, aspect: 1 + i })), { mode: 'masonry', width: 900, viewportW: 1280 });
  masonry.render();
  assert.equal(masonry.result.columns, 3);
  assert.deepEqual(masonry.audit().findings, []);
});

test('page shell on the cell grid: boxes at their content rects, each line drawn once on its cut', () => {
  for (const a of [Aesthetic.siteboy(), Aesthetic.siteboy().with({ f: 18, margin: { mode: 'S' } })]) {
    const shell = new PageShell({ aesthetic: a, title: 'Ali Einoder', nav: 'Sections' });
    const root = shell.render();
    shell.resizeTo({ w: 1280, h: 800 });
    const model = new PageFrame(a).compute({ w: 1280, h: 800 });
    assert.ok(root.classList.contains('layout--cut'));
    assert.equal(root.style.getPropertyValue('--f'), `${Math.round(model[0].grid.f * 100) / 100}px`);
    for (const b of model.slice(1)) {
      const el = byId(root, b.id);
      const r = (v) => `${Math.round(v * 100) / 100}px`;
      assert.equal(el.style.getPropertyValue('--w'), r(b.w - 1), b.id);
      assert.equal(el.style.getPropertyValue('--x'), r(b.x + 0.5 - model[0].x), b.id);
      assert.ok(!['top', 'left', 'right', 'bottom'].some((s) => el.classList.contains(`has-border-${s}`)), 'no CSS borders on a cut layout');
    }
    assert.equal(findAll(root, (n) => n.tagName === 'LINE').length, Partition.lines(model).length);
    assert.equal(byId(root, 'header-toggle').textContent, PageFrame.TOGGLE);
    assert.deepEqual(shell.audit().findings, []);
  }
});

test('page shell matches the SiteBoy frame for any aesthetic', () => {
  for (const a of [Aesthetic.siteboy(), Aesthetic.siteboy().with({ f: 18, margin: { mode: 'S' } })].map((x) => x.with({ grid: { mode: 'px' } }))) {
    const shell = new PageShell({ aesthetic: a, title: 'Ali Einoder', section: 'Art', nav: 'Sections', prev: 'Prints', next: 'Murals' });
    const root = shell.render();
    shell.resizeTo({ w: 1280, h: 800 });
    const model = new PageFrame(a).compute({ w: 1280, h: 800 });
    for (const b of model.slice(1)) {
      const el = byId(root, b.id);
      assert.equal(el.style.getPropertyValue('--w'), `${b.w}px`, b.id);
      assert.equal(el.style.getPropertyValue('--x'), `${b.x - model[0].x - 1}px`, b.id);
    }
    assert.equal(byId(root, 'header-title').textContent, 'ALI EINODER');
    assert.ok(shell.content);
    assert.deepEqual(shell.audit().findings, []);
  }
});
