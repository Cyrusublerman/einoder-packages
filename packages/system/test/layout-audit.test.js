import test from 'node:test';
import assert from 'node:assert/strict';
import { Scale, ToolFrame, Partition, DesignAudit } from '../src/index.js';

const scale = new Scale(14);
const audit = new DesignAudit(scale);

test('tool frame passes the audit at every viewport from 320×480 to 2560×1440', () => {
  let frames = 0;
  for (const tabs of [1, 3]) {
    const frame = new ToolFrame(scale, { tabs });
    for (let w = 320; w <= 2560; w += 37) {
      for (let h = 480; h <= 1440; h += 53) {
        const report = audit.run(frame.compute({ w, h }));
        assert.equal(report.findings.length, 0, `${w}×${h} tabs=${tabs}: ${JSON.stringify(report.findings[0])}`);
        frames++;
      }
    }
  }
  assert.ok(frames > 2000);
});

test('frame orientation follows the 800px breakpoint', () => {
  const frame = new ToolFrame(scale);
  const land = frame.compute({ w: 1280, h: 800 });
  const sidebar = land.find((b) => b.id === 'sidebar');
  assert.equal(sidebar.w, 420);
  assert.equal(frame.orientation({ w: 799, h: 600 }), 'portrait');
  const port = frame.compute({ w: 390, h: 844 });
  const pcs = port.find((b) => b.id === 'pcs');
  const sb = port.find((b) => b.id === 'sidebar');
  assert.ok(pcs.y < sb.y, 'canvas sits over the sidebar in portrait');
});

test('the audit catches each kind of break', () => {
  const broken = Partition.column('root', [
    Partition.leaf('header', 27, 'control'),                 // off grid, wrong row height
    Partition.row('main', [Partition.leaf('a', 100), Partition.leaf('b')]),
  ]).layout({ x: 0, y: 0, w: 700, h: 700 }, { flex: { w: true, h: true } });
  const b = broken.find((x) => x.id === 'b');
  b.borders.left = 1;
  broken.find((x) => x.id === 'a').borders.right = 1;        // 2px join between a and b
  b.fontSize = 13;                                            // off-scale text
  b.colors = ['rgb(255, 0, 255)'];
  b.radius = 4;
  b.text = 'CLOSE ✕';
  broken.push({ id: 'float', parent: 'main', role: 'leaf', x: 650, y: 650, w: 100, h: 100, borders: { top: 0, right: 0, bottom: 0, left: 0 } });

  const report = new DesignAudit(scale, { palette: ['rgb(0, 0, 0)', 'rgb(192, 192, 192)'] }).run(broken);
  const rules = new Set(report.findings.map((f) => f.rule));
  for (const r of ['grid', 'row-height', 'tiling', 'border-ownership', 'font-size', 'colour-shape', 'glyph']) {
    assert.ok(rules.has(r), `expected a ${r} finding`);
  }
  assert.equal(report.passed, false);
});
