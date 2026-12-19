/**
 * Aesthetic — every visual decision as one immutable parameter object.
 * Same parameters → same tokens → same fingerprint. Nothing visual lives
 * anywhere else: CSS reads the tokens, layouts read the scale, audits read the palette.
 *
 *   const a = Aesthetic.siteboy().with({ f: 16, roles: { accent: 'yellow' } });
 *   a.tokens()        // { '--f': '16px', '--c-bg': '#000000', ... }
 *   a.fingerprint()   // 'a3f2…' stable across runs and machines
 */
import { Scale } from './scale.js';

export const VGA_PALETTE = Object.freeze({
  black: '#000000', maroon: '#800000', green: '#008000', olive: '#808000',
  navy: '#000080', purple: '#800080', teal: '#008080', silver: '#c0c0c0',
  gray: '#808080', red: '#ff0000', lime: '#00ff00', yellow: '#ffff00',
  blue: '#0000ff', fuchsia: '#ff00ff', aqua: '#00ffff', white: '#ffffff',
});

const SITEBOY = Object.freeze({
  f: 14,
  palette: VGA_PALETTE,
  roles: { bg: 'black', text: 'silver', border: 'gray', accent: 'white' },
  inverted: { bg: 'white', text: 'black', border: 'gray', accent: 'black' },
  // Monospace everywhere (Ali, 16 Dec): a fixed cell lets the system count characters per region.
  font: {
    family: "'Fira Mono', monospace", mono: "'Fira Mono', monospace",
    // Fira Mono advance = 600/1000 em, box-drawing glyphs span exactly 1.5 em (measured 16 Dec with fontTools).
    charWidth: 0.6, lineHeight: 1.5,
    source: 'https://fonts.googleapis.com/css2?family=Fira+Mono:wght@400;700&display=swap',
  },
  line: 1,
  margin: { mode: 'B', B: 1 / 14, S: 4 },      // in F; B is SiteBoy's 1px frame gap
  breakpoints: { tablet: 768, desktop: 1200, wide: 1800, tool: 800 },
  motion: { ms: 0, easing: 'linear' },          // SiteBoy mixes 0.1–0.3s; 0 makes every state change exact
  opacity: { disabled: 0.5, hover: 0.85 },
  sidebar: 'half',
  // 'none': every size is F × ratio or a share of its parent, never rounded (Ali, 16 Dec).
  // 'siteboy': reproduce core/config.js, which floors the frame height to F and splits to whole px.
  snap: 'none',
  // 'cells' (judgement call, 17 Dec): F is derived so the frame is a whole number of letters wide,
  // lines sit on the cuts and every box is whole cells by whole lines. 'px': SiteBoy geometry, unrounded.
  // fMin (judgement call, 19 Dec): rule I7, F ≥ 16 px on pointer and touch screens so a line is ≥ 24 px.
  // On (Ali, 19 Dec: the home tree need not fit; it scrolls freely). null where the device sets F.
  // minCols (judgement call, 19 Dec): rule M13, never fewer than 36 columns; under 346 px F drops below 16.
  grid: { mode: 'cells', module: 12, fMin: 16, minCols: 36 },                              // 'half' = subheader title width (live site), or a number of F
});

const isObj = (v) => v && typeof v === 'object' && !Array.isArray(v);
function merge(base, over) {
  const out = { ...base };
  for (const [k, v] of Object.entries(over ?? {})) out[k] = isObj(v) && isObj(base[k]) ? merge(base[k], v) : v;
  return out;
}
function freezeDeep(o) {
  for (const v of Object.values(o)) if (isObj(v)) freezeDeep(v);
  return Object.freeze(o);
}
function stable(v) {
  if (Array.isArray(v)) return `[${v.map(stable).join(',')}]`;
  if (isObj(v)) return `{${Object.keys(v).sort().map((k) => `${JSON.stringify(k)}:${stable(v[k])}`).join(',')}}`;
  return JSON.stringify(v);
}
function fnv1a(str) {
  let h = 0x811c9dc5;
  for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; }
  return h.toString(16).padStart(8, '0');
}
function luminance(hex) {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
    .map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export class Aesthetic {
  constructor(params = SITEBOY) {
    this.params = freezeDeep(merge(SITEBOY, params));
    const problems = this.validate();
    if (problems.length) throw new Error(`Invalid aesthetic:\n- ${problems.join('\n- ')}`);
    this.scale = new Scale(this.params.f);
  }

  static siteboy() { return new Aesthetic(SITEBOY); }

  /** A new Aesthetic with some parameters changed. */
  with(overrides) { return new Aesthetic(merge(this.params, overrides)); }

  /** Role → hex for a theme ('roles' or 'inverted'). */
  colours(set = 'roles') {
    const { palette } = this.params;
    return Object.fromEntries(Object.entries(this.params[set]).map(([role, name]) => [role, palette[name] ?? name]));
  }

  /** WCAG contrast ratio between two roles. */
  contrast(a = 'text', b = 'bg', set = 'roles') {
    const c = this.colours(set);
    const [l1, l2] = [luminance(c[a]), luminance(c[b])].sort((x, y) => y - x);
    return (l1 + 0.05) / (l2 + 0.05);
  }

  validate() {
    const p = this.params;
    const out = [];
    if (!(p.f > 0)) out.push('f must be positive');
    for (const set of ['roles', 'inverted']) {
      for (const [role, name] of Object.entries(p[set])) {
        const hex = p.palette[name] ?? name;
        if (!/^#[0-9a-f]{6}$/i.test(hex)) out.push(`${set}.${role}: "${name}" is not a palette name or #rrggbb`);
      }
    }
    if (!['B', 'S'].includes(p.margin.mode)) out.push('margin.mode must be B or S');
    if (!['none', 'siteboy'].includes(p.snap)) out.push('snap must be none or siteboy');
    if (!['cells', 'px'].includes(p.grid.mode)) out.push('grid.mode must be cells or px');
    if (p.grid.fMin != null && !(p.grid.fMin > 0)) out.push('grid.fMin must be positive or null');
    if (p.grid.minCols != null && !(Number.isInteger(p.grid.minCols) && p.grid.minCols % p.grid.module === 0)) out.push('grid.minCols must be a multiple of grid.module or null');
    if (!(Number.isInteger(p.grid.module) && p.grid.module > 0 && p.grid.module % 4 === 0)) out.push('grid.module must be a positive multiple of 4');
    return out;
  }

  /** Margin around the root frame in px for the current mode. */
  marginPx() {
    const m = this.params.margin;
    return Math.max(1, Math.round(m[m.mode] * this.params.f));
  }

  /** Sidebar width for a frame width. */
  sidebarPx(frameWidth) {
    const s = this.params.sidebar;
    if (s !== 'half') return s * this.params.f;
    const half = (frameWidth - 2 * this.params.line) / 2;
    return this.params.snap === 'siteboy' ? Math.floor(half) : half;
  }

  /** Flat CSS custom properties: the only place colour, size, type and motion are written. */
  tokens(set = 'roles') {
    const p = this.params;
    const out = { ...this.scale.toCssVars() };
    for (const [name, hex] of Object.entries(p.palette)) out[`--vga-${name}`] = hex;
    for (const [role, hex] of Object.entries(this.colours(set))) out[`--c-${role}`] = hex;
    Object.assign(out, {
      '--font-family': p.font.family,
      '--font-mono': p.font.mono,
      '--line-height': String(p.font.lineHeight),
      // One letter cell and one line; a CellGrid renderer overrides --f with the derived F.
      '--c': `calc(var(--f) * ${p.font.charWidth})`,
      '--l': `calc(var(--f) * ${p.font.lineHeight})`,
      // Control row height and text inset: one line and one cell on a cell grid, SiteBoy's 2F and F/2 otherwise.
      '--row': p.grid.mode === 'cells' ? 'var(--l)' : 'calc(var(--f) * 2)',
      '--pad': p.grid.mode === 'cells' ? 'var(--c)' : 'calc(var(--f) / 2)',
      // Nothing below F on a cell grid (rulebook): control text is F, one letter per cell.
      '--line': `${p.line}px`,
      '--margin': `${this.marginPx()}px`,
      '--motion': `${p.motion.ms}ms ${p.motion.easing}`,
      '--opacity-disabled': String(p.opacity.disabled),
      '--opacity-hover': String(p.opacity.hover),
    });
    if (p.grid.mode === 'cells') out['--font-control'] = 'var(--f)';
    return out;
  }

  /** CSS text for :root (roles) and html.inverted. */
  toCss() {
    const block = (sel, vars) => `${sel} {\n${Object.entries(vars).map(([k, v]) => `    ${k}: ${v};`).join('\n')}\n}\n`;
    const inv = Object.fromEntries(Object.keys(this.params.inverted).map((r) => [`--c-${r}`, this.colours('inverted')[r]]));
    return `${block(":root,\nhtml[data-preset='site'],\nhtml[data-preset='lab']", this.tokens())}\n${block('html.inverted', inv)}`;
  }

  fingerprint() { return fnv1a(stable(this.params)); }
}
