/**
 * Scale — the single geometric constant F and every size derived from it.
 * Mirrors SiteBoy core/f-config.js and the Design Law size table.
 */
export class Scale {
  constructor(f = 14) {
    if (!(f > 0)) throw new RangeError('F must be a positive number');
    this.f = f;
  }

  /** n × F in px */
  unit(n) {
    return this.f * n;
  }

  get half() { return this.f / 2; }

  /** Named sizes used by the layout model and the renderer. */
  get sizes() {
    const f = this.f;
    return Object.freeze({
      control: f * 2,          // every interactive row
      title: f * 1.5,          // composite / block title row
      header: f * 2,
      sidebar: f * 30,
      toolbarCell: f * 6,
      utilityCell: f * 2,      // ✓ ○ S node cells
      marginDesktop: f * 4,
      marginMobile: Math.max(f / 2, 6),
      dropdownMax: f * 25,
      indent: f * 2,
    });
  }

  /** Font sizes the law allows, by role. */
  get fonts() {
    const f = this.f;
    return Object.freeze({
      control: f * 0.75,
      body: f,
      title: f,
      heading2: f * 1.5,
      heading1: f * 2,
    });
  }

  /** Viewport width below which the tool frame stacks (canvas over sidebar). */
  get portraitBelow() { return 800; }

  /** True when px sits on the F/2 grid, within tolerance. */
  onGrid(px, step = this.half, tolerance = 0.5) {
    const r = Math.abs(px) % step;
    return r <= tolerance || step - r <= tolerance;
  }

  /** CSS custom properties for a root element. */
  toCssVars() {
    const out = { '--f': `${this.f}px` };
    for (const [k, v] of Object.entries(this.sizes)) out[`--size-${k}`] = `${v}px`;
    for (const [k, v] of Object.entries(this.fonts)) out[`--font-${k}`] = `${v}px`;
    return out;
  }
}

export const defaultScale = new Scale(14);
