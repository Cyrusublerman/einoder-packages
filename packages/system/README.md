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
| `Partition`, `ToolFrame` | root rectangle split into rows/columns with border ownership | Recursive partitioning, border system |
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

Existing SiteBoy tools: `new ToolShell(new ToolSchema(new SiteBoyConfigAdapter().toDefinition(TOOL_CONFIG)))`.
Unsupported SiteBoy types (equation, modulator, palette, …) are listed in `adapter.skipped`.

## Check

```
npm test                                   # 24 tests, incl. 2,000+ viewport sweep of the frame
npm run audit:source -- path/to/assets     # static measurement of any front-end tree
```
