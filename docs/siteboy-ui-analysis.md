# SiteBoy UI analysis (Dec 2026)

Sources: SiteBoy `main` ba3dc66 (Nov 7 2026), einoder-packages 0.1.0 (Nov 7 2026), live einoder.net, design docs in `blog/docs/guides/standards/`.

## What SiteBoy has

- **A strong written law**: F=14px grid, 4 role colours over the VGA palette, recursive partitioning, single-owner borders, glyph table, text treatment, state taxonomy, composite component contract (I1–I9, C1–C5).
- **One tool builder**: `tools/core/tool-base.js` (2,332 lines) turns positional `TOOL_CONFIG` arrays into tabs → blocks → controls; 34 tools use it.
- **~90 components** under `shared/components/` sharing `BaseComponent` (`shared/foundation.js`).

## Measured gaps (`npm run audit:source -- siteboy/assets`)

| Measure | SiteBoy assets | Extracted `ui/src/system` + `tool.css` |
| --- | --- | --- |
| Inline style writes | 1,866 (76 in ToolBase) | 1 (DomProbe's temporary probe) |
| `window.*` globals (MathematicalFoundation, ResizeManager, debugLog, ComponentLibrary) | 895 | 0 |
| Raw colours in CSS / palette vars in JS | 84 / 71 | 0 / 0 |
| px literals off the F/2 grid | 373 of 555 | 0 |
| `border-right` dividers (law: border-left) | 91 | 0 |
| Prohibited glyphs / emoji outside log lines | 216 | 0 |
| Design rules with an automated check | 1 regex (`tools/lint/design-rules.mjs`) | 7 measured rules, 2,318-viewport sweep |

Counts include canvas drawing code, so they overstate UI breaches; the direction holds.

## Coupling that blocked reuse

- ToolBase needs `deps.ComponentLibrary`, `window.MathematicalFoundation`, `window.ResizeManager`, p5/canvas specifics.
- `--F` (foundation.js) vs `--f` (CSS); `base.css` hardcodes derived px values.
- Config shape is guessed: >1 top-level `[string, array]` items are read as tabs, so a multi-block config without tabs is misread (covered by an adapter test).
- Self-breaches seen in ToolBase and live: tab text at F not F×0.75, `border-right` tab dividers, hover via `--vga-gray`, uppercase block titles, gaps between boxed number inputs.

## What the extraction keeps and changes

Keeps: the law, the tabs → blocks → controls model, getValue/setValue(v, trigger)/onUpdate.
Changes: object schema (positional arrays via `SiteBoyConfigAdapter`), registry instead of a type table, CSS classes and `--f` vars instead of inline styles, state by `is-*` classes, geometry from a layout model the audit can measure.

## Variants and parity (measured)

| Variant | SiteBoy source | Model | Check |
| --- | --- | --- | --- |
| Page frame, all chromes | `core/config.js`, `shared/layout.js` | `PageFrame` | equal to the pixel with config.js run as an oracle at 4 viewports; 8,113 frames audited clean |
| Tool base | `tools/core/tool-base.js` | `ToolFrame` + `ToolShell` | sidebar half-width as live, 'S' margin and fixed sidebar as parameters |
| Home tree | `sections/home_section.js`, `tree-toc-core.js` | `TreeLayout` | columns and rows equal SiteBoy's own TreeTOC, open and folded |
| Gallery grid | `masonry-gallery.js` ImageGrid | `GridLayout` | card formula and orphan row; swept 320–2560px clean |
| Masonry | `masonry-gallery.js` MasonryGallery | `MasonryLayout` | breakpoint columns; CSS-columns order made exact (optimal balance) |

Aesthetics: SiteBoy mixes 0.1–0.3s transitions and .5–.95 opacities; `Aesthetic` fixes one value each, so a look is
its parameter set and its fingerprint. Default margin is 1px, as the live config.js uses.

Decided 16 Dec (Ali): monospace is the default face, and nothing is rounded (`snap: 'none'`); `snap: 'siteboy'` reproduces config.js for parity checks.
Decided 16 Dec (Ali): Fira Mono replaces Atkinson Hyperlegible Mono. Measured: advance 3/5 em (Atkinson 79/125), box-drawing and block glyphs fill exactly 1.5 em, 16 KB latin woff2. Only Fira Mono 400 and 700 are loaded.

Open decisions (see the SiteBoy design ideology doc): division with fixed, fraction and one fill term; motion only where an element keeps its identity; one margin source.

Module coverage: `docs/siteboy-module-map.md` — 560 modules, 181 UI; 62 covered (34%), 119 gaps listed by name
(lightbox, artwork page, image strip, prose blocks, charts, canvas/animation and specialist inputs, admin editors).

## Judgement calls, 17 Dec (Ali: "do your best judgement until all works"). Each is one parameter or one table row, so any can be reversed.
- Lines sit on the cut (`grid.mode: 'cells'`). Boxes are measured line to line, so 5 headers are each exactly 1/5; content = box minus one line. `grid.mode: 'px'` and `snap: 'siteboy'` keep the old geometry.
- F is derived: columns = nearest multiple of 12 to width / (0.6·F); F = width / (0.6·columns). 12 splits into 2, 3, 4, 6 and 12 whole parts.
- Rows are one line (1.5F), not SiteBoy's 2F, matching the rulebook's l and Fira Mono's box glyphs.
- Leftover height (under one line) is split equally above and below the frame.
- The theme toggle is `[ ☼ ]`, 5 cells: a button's width is its text.
- Control text is F on the cell grid (rulebook: nothing below F); 0.75F only in px mode.
- Chosen is a mark, never inversion: `[x] [ ] [-]` for any number, `(*) ( )` for one of a set. Inverse is kept for focus, the current page and the current tab.
- Hover adds no style anywhere.
- `▸ ▾` mean closed/open for sections, blocks, menus and drop-downs (replaces + − and the lone ▾). `↑ ↓` sort (▲ ▼ now prohibited).
- `…` only asks for more first; `~` ends cut-off text (CSS falls back to clip where `text-overflow: '~'` is unsupported). Three dots are flagged by the audit.
- Bold is "look here" only, so block titles and table heads are no longer bold.
- Loading reads `[BUSY]` with an optional count.
- Weight ceilings (gzip JS + CSS + both font weights): page 64 KB (61.7 KB now), tool 72 KB (66.4 KB now). The two font weights are 32 KB of that.
- Steps: every destination within 2 presses from arrival; `Steps.over(tree)` lists the ones past it.

## Judgement calls, 18 Dec (prototypes: gallery, tool panel, text desktop in `packages/prototypes`)
- Tree gap (the rail run) shrinks from 6 to 2 letters until the tree fits (2 keeps a one-cell stub after the text inset); past that it shows `[FAIL]` instead of scrolling sideways.
- Folded tree nodes show `▸`/`▾` in the label; the 45° fold tick is dropped.
- Gallery cards have no gutters: cards share cut lines and widths come from `splitCells`, larger parts first. An odd last card spans the row.
- Gallery images are the nearest square in whole lines; masonry heights are whole lines (2 minimum).
- Masonry columns come from width in letters (20 letters per column, 4 at most), not from pixels.
- Tree descriptions are set at F like all text.
- Field widths come from the longest value text plus unit and `[ - ] [ + ]` (7 letters); labels under 8 letters stack above the field.
- An empty input shows dim underscores: the one mark for "type here".
- Buttons say what they do (`[ Create ]`, `[ Close × ]`), never `OK`; `[ OK ]` is kept as the success status tag.
- Links are aqua on black (blue on black failed contrast); blue on the inverted theme.
- Overflow in a text window shows its line count at the right of its title row (`1-8 of 20`), not a scroll bar mark.
- Tabs sit in the row under the header; the current one is inverse.
- `@einoder/system` is imported per module (`@einoder/system/glyphs.js`), which brought the page from 65.9 KB to 54.5 KB under the 64 KB ceiling.
- The phone keyboard does not redraw the grid while you type in an input (height change with the same width is ignored).

## Judgement calls, 18 Dec, precision pass (after Ali's phone review)
- Lines are one layer per surface: every line is a cut in cell units, merged, and drawn once as one SVG path (`CutSet` in `@einoder/system`). Boxes no longer draw their own borders, so no line is missing or doubled where boxes meet.
- Line weight is one device pixel per CSS pixel (round(dpr)), placed on the device-pixel grid; a line runs to the far edge of the line it meets, so every corner and T joins exactly.
- A surface does not draw its own outer edge; the frame or the surface around it owns that line.
- Text keeps one clear cell from every line: a box of w letters holds w−2, cut with `~`.
- Text-mode windows are cuts on cell edges, not box-drawing glyphs (Fira Mono's glyphs break at a 1.5F line height). Focus is the inverse title row, not a double line.
- An overlay (menu, dialog) clears the cuts beneath it.
- The header is the title and the theme toggle only; the current section shows once, in the tabs.
- Gallery captions are plain text; the image opens the work. Underline stays for real links (the index).
- A range is inverse cells for the filled part and a hairline for the rest; no block-glyph stripes.
- Dim underscores show only in an empty field; a filled field shows its value.
- Tree lines keep one cell clear of labels; a folded node's `▸` replaces its arm.
- Bold text in the text desktop uses its own class (a clash with the box class moved it off the grid).
- Parts page (Ali asked to see contents pages and drop-downs): one contents page groups the 15 parts by what they do (Choosing, Typing, Moving around, Showing, Asking); each part has its own live page with its states one under another, a caption for each, and Previous / Next / Contents.
- Dim kept for unavailable only: units, counts, column heads, the clock and the terminal hint are plain text now.
- A text field takes the cells its label leaves (8 at least), like a range; before, it drew no box at all.
- A menu's groups are split by a cut across the menu, not a row of dashes.
- A dialog is at most 48 letters wide; the act that can't be undone is in the danger colour.
- A table's sorted column shows ↑ or ↓ after its name; pressing it again turns the order round.
- Pages: the current page number is inverse (it is the current page); the arrows are dim at either end.

## Calls made for the full parts inventory (18 Dec)

- Inventory: 67 parts in 9 groups cover 97 standard GUI/TUI names; each name links to its part page. The contents page shows the count so gaps are visible.
- Each part page: every state, a working "Try it" copy, then the rulebook rules for that part (rules load only when a page needs them, 144 KB gzip).
- Date grid: no chosen mark in the grid; the field says the date. States draw the same face as the working copy.
- Setting (toggle) is [x] that applies at once; tooltips become a [ ? ] button or the status line.
- Notices sit in the status line with a history list, never floating toasts.
- Colour swatches are content, so any colour; each swatch is framed by cuts so black shows on black.
- Window glyphs: _ minimise, □ maximise, ▣ restore. Overlapping windows are clipped, no shadows.
- A modal dims the page behind. A submenu opens inline when there is no room beside it. Context menus open from a visible [ ▸ ].
- Inverse of a status-coloured thing swaps that colour in (focused Delete is red ground, dark text).
- Chart bars are half a line high so rows stay apart; the value sits at the bar's end. Progress uses the meter's hairline track, no frame.
- Sort mark goes before a right-aligned heading (↓ Size) so it is never cut.
- Box edges snap to device pixels, so touching boxes share one edge (removed hairline seams).
- Text wrap keeps a button face like [ Undo ] whole.

## Calls made 19 Dec (full system description; Ali: "The home tree doesn't have to fit. It should be freely scrollable. ... We need to ensure all rules are followed.")
- Text floor on: on pointer and touch screens F is at least 16 px (`grid.fMin: 16`): columns are the largest multiple of 12 that keeps F ≥ 16, so one line is a 24 px target (rule I7, WCAG 2.5.8). Phones get 36 letters.
- Home tree: keeps SiteBoy's 6-letter rail gap and never fails. Wider than its room, it sits in a pan box that scrolls sideways: mouse drag (4 px before a press counts as a drag, and a drag opens nothing), swipe, or scroll, as the older SiteBoy home did. A count above it says which letters are in view (`21-54 of 62`). The old edge-hover auto-pan is left out: hover changes nothing and nothing moves by itself.
- Tabs never wrap to two rows (NA077) or cut a name (LA027). Where a label can't fit its share, the tabs become one row with the current page and ▸, opening in place to ▾ Pages and one row per page (LA111, CT167); Enter opens it, Esc or choosing a page closes it.
- Headings are plain: position and the cut above set them apart. Bold is left only for look here (search and palette matches, find matches, the look-here example).
- Input errors read `Error:` in red; `[FAIL]` stays for jobs that failed.
- A message box wraps its message under its tag; a range readout is as wide as its text (titles and tips: see the no-cut call below).
- No `OK` buttons: message and about boxes say Close.
- Empty fields: a run of underscores in ink; no prompt text in fields; the palette field is labelled Command.
- Colours measured: visited links fuchsia on black (6.7:1), purple on white (9.4:1); warn on white `#787800` (4.7:1).
- The caret does not blink (`caret-animation: manual` where the browser supports it); progress text has no ellipsis.
- Double line is gone from the lexicon; focus on a box is its inverse title row.
- Grid check: a surface and each box on it snap to device pixels, so an edge may sit half a device pixel off per surface it is drawn on and a size one device pixel; the content surface's origin is now snapped where the frame draws it. Checked by screenshots at 360×740@3, 412×915@2.625, 915×412@2 and 1280×800@1: all 74 pages at each size pass.
- Never fewer than 36 columns (`grid.minCols: 36`, M13): under 346 px F gives way (14.72 px at 320 px), because at 24 columns the gallery, tool and desktop rows were cut.
- Nothing is cut on a phone (LA027): status lines, notices and the notes rows wrap (a status line to two lines at most); a part page's count drops where its title needs the room; key hints that don't fit whole drop, last first; the tool's status keeps its tag alone. Only the cut-to-fit demos end in `~`.
- The Tree part shows a wide tree panning in its own box. The grid check allows the browser's 1/64 px layout step per surface.
