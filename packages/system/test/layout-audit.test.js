import test from 'node:test';
import assert from 'node:assert/strict';
import { Aesthetic, ToolFrame, PageFrame, Partition, DesignAudit, Scale, CellGrid } from '../src/index.js';

// Parity with config.js needs its rounding; the default ('none') never rounds.
const aesthetic = Aesthetic.siteboy().with({ snap: 'siteboy' });
const audit = new DesignAudit(aesthetic.scale);
const box = (boxes, id) => boxes.find((b) => b.id === id);

// Oracle: SiteBoy core/config.js LayoutCalculator.computeLayout(w, h), run on main ba3dc66.
// [w, h, frameW, frameH, headerTitle, toggle, headerNav, subTitle, prev, next]
const SITEBOY_LAYOUT = [
  [1280, 800, 1278, 798, 638, 28, 610, 638, 319, 319],
  [1920, 1080, 1918, 1078, 958, 28, 930, 958, 479, 479],
  [390, 844, 388, 840, 193, 28, 165, 193, 96, 97],
  [1001, 700, 999, 686, 498, 28, 471, 498, 249, 250],
];

test('PageFrame reproduces SiteBoy config.js to the pixel', () => {
  const frame = new PageFrame(aesthetic, { chrome: 'page' });
  for (const [w, h, fw, fh, title, toggle, nav, sTitle, prev, next] of SITEBOY_LAYOUT) {
    const b = frame.compute({ w, h });
    assert.deepEqual(
      [box(b, 'frame').w, box(b, 'frame').h, box(b, 'header-title').w, box(b, 'header-toggle').w, box(b, 'header-nav').w,
        box(b, 'subheader-title').w, box(b, 'subheader-prev').w, box(b, 'subheader-next').w],
      [fw, fh, title, toggle, nav, sTitle, prev, next],
      `${w}×${h}`,
    );
  }
});

test('every page and tool variant passes the audit from 320×480 to 2560×1440', () => {
  const variants = [
    ...Object.keys(PageFrame.CHROME).map((chrome) => new PageFrame(aesthetic, { chrome })),
    new ToolFrame(aesthetic, { tabs: 1 }),
    new ToolFrame(aesthetic, { tabs: 3 }),
    new ToolFrame(aesthetic.with({ sidebar: 30, margin: { mode: 'S' } }), { tabs: 2 }),
  ];
  let frames = 0;
  for (const v of variants) {
    for (let w = 320; w <= 2560; w += 37) {
      for (let h = 480; h <= 1440; h += 53) {
        const report = audit.run(v.compute({ w, h }));
        assert.equal(report.findings.length, 0, `${v.constructor.name}/${v.chrome} ${w}×${h}: ${JSON.stringify(report.findings[0])}`);
        frames++;
      }
    }
  }
  assert.ok(frames > 8000, String(frames));
});

test('tool frame: half-width sidebar like the live site, stacked below the breakpoint', () => {
  const frame = new ToolFrame(aesthetic);
  const land = frame.compute({ w: 1280, h: 800 });
  assert.equal(box(land, 'sidebar').w, 638);
  assert.equal(new ToolFrame(aesthetic.with({ sidebar: 30 })).compute({ w: 1280, h: 800 }).find((b) => b.id === 'sidebar').w, 420);
  assert.equal(frame.orientation({ w: 799, h: 600 }), 'portrait');
  const port = frame.compute({ w: 390, h: 844 });
  assert.ok(box(port, 'pcs').y < box(port, 'sidebar').y, 'canvas sits over the sidebar in portrait');
});

test('the audit catches each kind of break', () => {
  const scale = new Scale(14);
  const broken = Partition.column('root', [
    Partition.leaf('header', 27, 'control'),                 // off grid, wrong row height
    Partition.row('main', [Partition.leaf('a', 100), Partition.leaf('b')]),
  ]).layout({ x: 0, y: 0, w: 700, h: 700 }, { flex: { w: true, h: true } });
  const b = box(broken, 'b');
  box(broken, 'a').borders.right = 1;                         // 2px join between a and b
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

test('px mode never rounds: frame and splits are exact shares (Ali, 16 Dec)', () => {
  const free = new PageFrame(Aesthetic.siteboy().with({ grid: { mode: 'px' } }));
  const s = free.splits({ w: 1001, h: 700 });
  assert.equal(s.title, (1001 - 2 - 2) / 2);
  assert.equal(free.rect({ w: 1001, h: 700 }).h, 698);
  assert.equal(Aesthetic.siteboy().params.font.family.startsWith("'Fira Mono'"), true);
});

test('unrounded frames pass the audit across the sweep', () => {
  const a = Aesthetic.siteboy();
  const audit = new DesignAudit(a.scale);
  let frames = 0;
  for (let w = 320; w <= 2560; w += 37) {
    for (let h = 480; h <= 1440; h += 53) {
      for (const frame of [new PageFrame(a), new PageFrame(a, { chrome: 'home' }), new ToolFrame(a, { tabs: 3 }), new ToolFrame(a.with({ sidebar: 30, margin: { mode: 'S' } }))]) {
        assert.deepEqual(audit.run(frame.compute({ w, h })).findings, [], `${w}×${h}`);
        frames += 1;
      }
    }
  }
  assert.ok(frames > 4600);
});

test('cell grid: F is derived so the frame is whole letters wide, lines sit on the cuts', () => {
  const a = Aesthetic.siteboy();
  for (const [w, h] of [[320, 480], [390, 844], [1001, 700], [1280, 800], [2560, 1440]]) {
    const boxes = new PageFrame(a).compute({ w, h });
    const g = boxes[0].grid;
    assert.equal(g.cols % 12, 0, `${w}: ${g.cols} columns`);
    assert.ok(Math.abs(g.c * g.cols - box(boxes, 'frame').w) < 1e-9);
    // F is at least 16 px (rule I7), so one line is a 24 px target, unless 36 columns (M13) need less.
    assert.ok(g.cols >= 36, `${w}: ${g.cols} columns`);
    if (g.cols > 36) assert.ok(g.f >= a.params.grid.fMin - 1e-9 && g.l >= 24 - 1e-9, `${w}: F ${g.f}`);
    // Line to line, children tile the parent exactly; content is the box minus one line.
    const title = box(boxes, 'header-title');
    assert.equal(title.w, (g.cols / 2) * g.c);
    assert.equal(title.content.w, title.w - 1);
    assert.equal(box(boxes, 'header').h, g.l);
    // Leftover height is split equally above and below.
    const frame = box(boxes, 'frame');
    assert.ok(Math.abs((frame.y - 1) - (h - 1 - frame.y - frame.h)) < 1e-9);
  }
  assert.equal(CellGrid.controlCells('OK'), 4);
  assert.equal([...PageFrame.TOGGLE].length, 5);
});

test('cell-grid frames pass the audit, including whole cells, across the sweep', () => {
  const a = Aesthetic.siteboy();
  const audit = new DesignAudit(a.scale);
  let frames = 0;
  for (let w = 320; w <= 2560; w += 37) {
    for (let h = 480; h <= 1440; h += 53) {
      for (const frame of [new PageFrame(a), new PageFrame(a, { chrome: 'plain' }), new ToolFrame(a, { tabs: 3 }), new ToolFrame(a.with({ sidebar: 30, margin: { mode: 'S' } }), { tabs: 2 })]) {
        const r = audit.run(frame.compute({ w, h }));
        assert.ok(r.rules.includes('whole-cell'));
        assert.deepEqual(r.findings, [], `${frame.constructor.name} ${w}×${h}`);
        frames += 1;
      }
    }
  }
  assert.ok(frames > 4600);
});

test('the whole-cell rule catches a box that is not whole cells', () => {
  const boxes = new PageFrame(Aesthetic.siteboy()).compute({ w: 1280, h: 800 });
  box(boxes, 'header-toggle').w += 3;
  const r = new DesignAudit(Aesthetic.siteboy().scale).run(boxes);
  assert.ok(r.findings.some((f) => f.rule === 'whole-cell' && f.box === 'header-toggle'));
});
