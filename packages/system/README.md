# @einoder/system

SiteBoy's Design Law as code. No DOM, no framework: any renderer can use it.
`@einoder/ui` is the vanilla-DOM renderer; `packages/dev-shell/loan.html` is an example tool built only from the two.

| Module | What it holds | Law it encodes |
| --- | --- | --- |
| `Scale` | F and every derived size and font size | F-system |
| `GlyphSet` | one glyph per role, side, prohibited and reserved glyphs | Semiotics |
| `LabelFormatter` | UPPERCASE controls, Title Case blocks, `LABEL: VALUE` status | Text treatment |
| `StateModel` | the eight states and legal changes, `is-*` class names | State taxonomy |
| `ToolSchema` | declarative tool description, defaults, validation | ToolBase config |
| `SiteBoyConfigAdapter` | reads existing SiteBoy `TOOL_CONFIG` arrays | migration shim |
| `Aesthetic` | every visual parameter (F, palette roles, fonts, line, margin, breakpoints, motion, opacity, sidebar) → tokens, CSS, fingerprint | one source for every look |
| `Partition`, `PageFrame`, `ToolFrame` | root rectangle split into rows/columns with border ownership; `PageFrame` is SiteBoy `core/config.js` to the pixel | Recursive partitioning, border system |
| `TreeLayout`, `GridLayout`, `MasonryLayout` | home page tree, gallery card grid, masonry gallery as measured boxes | SiteBoy home and gallery variants |
| `SITEBOY_MODULES` | where every SiteBoy module went (`docs/siteboy-module-map.md`) | migration map |
| `DesignAudit` + rules | measures boxes and returns findings | grid, row height, tiling, borders, fonts, colour/shape, glyphs |

## Use

```js
import { ToolShell } from '@einoder/ui';
import '@einoder/tokens/css';
import '@einoder/ui/css';

const shell = new ToolShell({
  title: 'Loan calculator',
  tabs: [{ label: 'Loan', blocks: [{ title: 'Loan', controls: [
    { type: 'number', key: 'principal', label: 'Amount', min: 1000, max: 5e6, step: 1000, value: 6e5 },
    { type: 'choice', key: 'frequency', label: 'Repay', options: ['monthly', 'weekly'] },
  ] }] }],
  toolbar: { actions: [{ id: 'reset', label: 'Reset' }], status: { label: 'Periods', value: 360 } },
}, { onUpdate: (key, value, values) => draw(values) }).mount(document.body);

shell.audit(); // in a browser: measured findings against the law
```

Control types: `number slider text toggle choice select color button readout`. Add your own with
`ControlRegistry.withDefaults().register('stars', StarsControl)`, where `StarsControl extends ControlBase`.

Pages: `new PageShell({ aesthetic, chrome: 'page'|'tool'|'plain'|'home', title, section })`, then mount a
`TreeView(tree)` or `GalleryView(items, { mode: 'grid'|'masonry', width })` in `shell.content`.
Any look: `Aesthetic.siteboy().with({ f: 16, roles: { bg: 'navy' }, margin: { mode: 'S' } })`, passed as `aesthetic`
to any view; `ThemeStyle` writes its CSS. `packages/dev-shell/site.html` is a second site built this way.

Existing SiteBoy tools: `new ToolShell(new ToolSchema(new SiteBoyConfigAdapter().toDefinition(TOOL_CONFIG)))`.
Unsupported SiteBoy types (equation, modulator, palette, …) are listed in `adapter.skipped`.

## Check

```
npm test                                   # 46 tests, incl. 8,000+ frame and 290 gallery sweeps
npm run build:tokens                       # regenerate tokens.css from Aesthetic (a test fails if stale)
npm run audit:source -- path/to/assets     # static measurement of any front-end tree
node scripts/map-modules.mjs <siteboy>     # module coverage; fails on any unmapped module
```
