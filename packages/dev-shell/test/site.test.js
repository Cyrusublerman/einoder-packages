import test from 'node:test';
import assert from 'node:assert/strict';
import { installFakeDom, findAll } from '../../ui/test/fake-dom.js';
import { Aesthetic } from '@einoder/system';

installFakeDom();
const { StudioSite, STUDIO_AESTHETIC } = await import('../src/examples/site/studio-site.js');
const { STUDIO } = await import('../src/examples/site/studio-data.js');

const labels = (root, part) => findAll(root, (n) => n.dataset?.part === part).map((n) => n.textContent);

test('a different site runs on the same system with its own aesthetic', () => {
  const site = new StudioSite(STUDIO);
  const root = site.render();
  assert.deepEqual(labels(root, 'label'), ['HARBOUR CERAMICS', 'BOWLS', 'TILES', 'STUDIO']);
  const style = findAll(root, (n) => n.tagName?.toLowerCase() === 'style')[0];
  assert.match(style.textContent, /--c-bg: #000080/);
  assert.equal(style.dataset.fingerprint, STUDIO_AESTHETIC.fingerprint());
  assert.notEqual(STUDIO_AESTHETIC.fingerprint(), Aesthetic.siteboy().fingerprint());
  for (const r of site.audit()) assert.deepEqual(r.findings, []);
});

test('tree leaf opens its collection as grid or masonry, all measured clean', () => {
  const site = new StudioSite(STUDIO);
  const root = site.render();
  const tiles = findAll(root, (n) => n.dataset?.id === 'tiles')[0];
  tiles.click();
  findAll(root, (n) => n.dataset?.id === 'tiles--0')[0].click();
  assert.equal(site.view.kind, 'gallery-masonry');
  assert.equal(site.view.result.columns, 3);
  assert.equal(findAll(root, (n) => n.dataset?.id === 'subheader-title')[0].textContent, 'TILES');
  for (const r of site.audit()) assert.deepEqual(r.findings, []);
  site.showCollection('bowls');
  assert.equal(findAll(root, (n) => n.dataset?.part === 'card').length, 3);
  for (const r of site.audit()) assert.deepEqual(r.findings, []);
});
