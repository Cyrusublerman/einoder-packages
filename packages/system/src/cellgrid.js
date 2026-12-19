/**
 * CellGrid — the one unit system (rulebook GR001, LA064). F is derived from the viewport
 * so the frame is a whole number of letter cells wide; everything else counts cells.
 *
 *   c = charWidth·F (one letter), l = lineHeight·F (one line).
 *   cols = the multiple of `module` nearest to width/(charWidth·F0); F = width/(charWidth·cols).
 *   With grid.fMin (pointer and touch screens, rule I7): cols = the largest multiple of `module`
 *   that keeps F ≥ fMin, so one line (1.5F) is at least 24 px, the WCAG 2.5.8 target size.
 *   With grid.minCols (rule M13): never fewer columns than that, even if F drops under fMin.
 *   rows = floor(height/l); the leftover height is split equally above and below the frame.
 *
 * module 12 splits into 2, 3, 4, 6 and 12 equal whole-cell parts.
 */
export class CellGrid {
  constructor(aesthetic) {
    this.aesthetic = aesthetic;
  }

  get params() { return this.aesthetic.params; }

  /** Grid for an area of free space (viewport minus margins). */
  fit({ w, h }) {
    const { f: f0, font, grid } = this.params;
    const m = grid.module;
    const least = Math.max(m, grid.minCols ?? m);
    const cols = grid.fMin
      ? Math.max(least, Math.floor(w / (font.charWidth * grid.fMin) / m) * m)
      : Math.max(least, Math.round(w / (font.charWidth * f0) / m) * m);
    const f = w / (font.charWidth * cols);
    const c = font.charWidth * f;
    const l = font.lineHeight * f;
    const rows = Math.max(1, Math.floor(h / l + 1e-9));
    return Object.freeze({ f, c, l, cols, rows, w: cols * c, h: rows * l, slack: h - rows * l });
  }

  /** Width in cells of a bracketed control: the label plus 1c padding each side. */
  static controlCells(label) { return [...String(label)].length + 2; }
}
