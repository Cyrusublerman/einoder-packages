/**
 * DesignAudit — measures boxes against the Design Law and returns findings.
 * Boxes come from the layout model or from a live page (see @einoder/ui DomProbe):
 *   { id, parent, role, x, y, w, h, borders: {top,right,bottom,left},
 *     flex?: {w,h}, padding?: {top,right,bottom,left}, fontSize?, colors?: string[], radius?, shadow?, gradient?, text? }
 * Each rule is a class with an id, a law reference and check(context) → findings.
 */
import { glyphs as defaultGlyphs } from './glyphs.js';

const EPS = 0.5;
const near = (a, b) => Math.abs(a - b) <= EPS;
/** The CellGrid a cut layout was measured on (carried by its root box). */
const gridOf = (boxes) => boxes.find((b) => b.grid?.mode === 'cells')?.grid ?? null;

export class Rule {
  constructor(id, law) {
    this.id = id;
    this.law = law;
  }

  finding(box, message, measured) {
    return { rule: this.id, law: this.law, box: box?.id ?? null, message, measured };
  }

  // eslint-disable-next-line no-unused-vars
  check(ctx) { return []; }
}

/**
 * Fixed dimensions sit on the F/2 grid. Flex and viewport-derived dimensions are exempt.
 * 1px lines are the only non-F value, so a size may be short of the grid by up to two lines.
 */
export class GridRule extends Rule {
  constructor(line = 1) { super('grid', 'Every fixed size is a multiple of F/2 (1px lines excepted)'); this.line = line; }
  check({ boxes, scale }) {
    const out = [];
    for (const b of boxes) {
      if (b.cut) continue; // cut layouts are held to whole cells instead (WholeCellRule)
      for (const dim of ['w', 'h']) {
        if (b.flex?.[dim]) continue;
        const v = b[dim];
        if (![0, 1, 2].some((k) => scale.onGrid(v + k * this.line))) out.push(this.finding(b, `${dim} ${v}px is off the ${scale.half}px grid`, v));
      }
    }
    return out;
  }
}

/**
 * Every box of a cut layout is a whole number of cells wide and lines tall, measured line to
 * line. This holds for flexible boxes too: they take whole cells of what is left.
 */
export class WholeCellRule extends Rule {
  constructor() { super('whole-cell', 'Every box is whole cells wide and whole lines tall'); }
  check({ boxes }) {
    const g = gridOf(boxes);
    if (!g) return [];
    const out = [];
    const off = (v, u) => Math.abs(v / u - Math.round(v / u)) * u > 0.01;
    for (const b of boxes) {
      if (!b.cut) continue;
      if (off(b.w, g.c)) out.push(this.finding(b, `width ${(b.w / g.c).toFixed(2)} cells is not whole`, b.w));
      if (off(b.h, g.l)) out.push(this.finding(b, `height ${(b.h / g.l).toFixed(2)} lines is not whole`, b.h));
      if (off(b.x - boxes[0].x, g.c) || off(b.y - boxes[0].y, g.l)) out.push(this.finding(b, 'does not start on a cell', [b.x, b.y]));
    }
    return out;
  }
}

/** Interactive rows are exactly 2F tall, title rows 1.5F; on a cell grid every control row is one line. */
export class RowHeightRule extends Rule {
  constructor() { super('row-height', 'Controls are 2F tall, title rows 1.5F; one line on a cell grid'); }
  check({ boxes, scale }) {
    const g = gridOf(boxes);
    const want = (b) => (b.cut && g ? { control: g.l, title: g.l }[b.role] : { control: scale.sizes.control, title: scale.sizes.title }[b.role]);
    return boxes
      .filter((b) => (b.role === 'control' || b.role === 'title') && !near(b.h, want(b)))
      .map((b) => this.finding(b, `${b.role} row is ${b.h}px, expected ${want(b)}px`, b.h));
  }
}

/** Children of a partition tile it exactly: inside, no overlap, no gap. */
export class TilingRule extends Rule {
  constructor() { super('tiling', 'Recursive partitioning: no floating elements, no unclaimed space'); }
  check({ boxes, byParent, byId }) {
    const out = [];
    for (const [parentId, kids] of byParent) {
      const p = byId.get(parentId);
      if (!p || p.role === 'stack' || p.scroll) continue;
      // A cut layout tiles the parent's own rect (lines sit on the cuts).
      const pb = p.cut ? { top: 0, right: 0, bottom: 0, left: 0 } : (p.borders ?? { top: 0, right: 0, bottom: 0, left: 0 });
      const pp = p.padding ?? { top: 0, right: 0, bottom: 0, left: 0 };
      const c = {
        x: p.x + pb.left + pp.left, y: p.y + pb.top + pp.top,
        w: p.w - pb.left - pb.right - pp.left - pp.right, h: p.h - pb.top - pb.bottom - pp.top - pp.bottom,
      };
      let area = 0;
      for (const k of kids) {
        if (k.x < c.x - EPS || k.y < c.y - EPS || k.x + k.w > c.x + c.w + EPS || k.y + k.h > c.y + c.h + EPS) {
          out.push(this.finding(k, `sticks out of ${p.id}`));
        }
        area += k.w * k.h;
      }
      for (let i = 0; i < kids.length; i++) {
        for (let j = i + 1; j < kids.length; j++) {
          const a = kids[i]; const b = kids[j];
          const ox = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x);
          const oy = Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y);
          if (ox > EPS && oy > EPS) out.push(this.finding(a, `overlaps ${b.id}`, ox * oy));
        }
      }
      if (p.role === 'grid') continue; // galleries keep their gutters; only containment and overlap apply
      const gap = c.w * c.h - area;
      if (gap > c.w + c.h) out.push(this.finding(p, `${Math.round(gap)}px² inside ${p.id} belongs to no child`, gap));
    }
    return out;
  }
}

/** A boundary is drawn once: no 2px joins between siblings or with the container. */
export class BorderOwnershipRule extends Rule {
  constructor() { super('border-ownership', 'Shared boundaries are one 1px line with a single owner'); }
  check({ boxes, byParent, byId }) {
    const out = [];
    for (const b of boxes) {
      const p = byId.get(b.parent);
      if (!p) continue;
      // A child line drawn flush against the parent's own line makes a 2px join.
      const pb = p.borders;
      if (b.borders.top && pb.top && near(b.y, p.y + pb.top)) out.push(this.finding(b, `top edge doubles ${p.id}'s border`));
      if (b.borders.left && pb.left && near(b.x, p.x + pb.left)) out.push(this.finding(b, `left edge doubles ${p.id}'s border`));
      if (b.borders.bottom && pb.bottom && near(b.y + b.h, p.y + p.h - pb.bottom)) out.push(this.finding(b, `bottom edge doubles ${p.id}'s border`));
      if (b.borders.right && pb.right && near(b.x + b.w, p.x + p.w - pb.right)) out.push(this.finding(b, `right edge doubles ${p.id}'s border`));
    }
    for (const kids of byParent.values()) {
      for (const a of kids) {
        for (const c of kids) {
          if (a === c) continue;
          if (near(a.y + a.h, c.y) && a.borders.bottom && c.borders.top) out.push(this.finding(c, `top edge doubles ${a.id}'s bottom border`));
          if (near(a.x + a.w, c.x) && a.borders.right && c.borders.left) out.push(this.finding(c, `left edge doubles ${a.id}'s right border`));
        }
      }
    }
    return out;
  }
}

/** Only the font sizes the text treatment allows. */
export class FontRule extends Rule {
  constructor() { super('font-size', 'Text sizes are F×0.75 and F (headings 1.5F, 2F)'); }
  check({ boxes, scale }) {
    const allowed = Object.values(scale.fonts);
    return boxes
      .filter((b) => b.fontSize != null && !allowed.some((s) => near(s, b.fontSize)))
      .map((b) => this.finding(b, `font-size ${b.fontSize}px is not on the scale`, b.fontSize));
  }
}

/** Colours resolve to the four role tokens; no gradients, shadows or rounded corners. */
export class ColourAndShapeRule extends Rule {
  constructor() { super('colour-shape', 'Four role colours, flat fills, square corners'); }
  check({ boxes, palette }) {
    const out = [];
    const ok = new Set((palette ?? []).map((c) => c.toLowerCase()));
    for (const b of boxes) {
      for (const c of b.colors ?? []) {
        if (ok.size && !ok.has(String(c).toLowerCase())) out.push(this.finding(b, `colour ${c} is not a role token`, c));
      }
      if (b.radius > 0) out.push(this.finding(b, `border-radius ${b.radius}px`, b.radius));
      if (b.shadow) out.push(this.finding(b, 'box-shadow present', b.shadow));
      if (b.gradient) out.push(this.finding(b, 'gradient fill present', b.gradient));
    }
    return out;
  }
}

/** Glyphs from the catalogue only; reserved glyphs only in their role. */
export class GlyphRule extends Rule {
  constructor(glyphSet = defaultGlyphs) { super('glyph', 'Semiotics: canonical glyphs only'); this.glyphs = glyphSet; }
  check({ boxes }) {
    const out = [];
    for (const b of boxes) {
      if (!b.text) continue;
      for (const g of this.glyphs.findProhibited(b.text)) out.push(this.finding(b, `prohibited glyph "${g}"`, g));
      // Three dots blur two meanings: "…" asks for more first, "~" ends cut-off text.
      if (b.text.includes('...')) out.push(this.finding(b, '"..." is ambiguous: use … (asks for more) or ~ (cut off)', '...'));
      if (b.glyphRole && b.glyph && this.glyphs.misused(b.glyph, b.glyphRole)) out.push(this.finding(b, `"${b.glyph}" is reserved, used as ${b.glyphRole}`, b.glyph));
    }
    return out;
  }
}

export const DEFAULT_RULES = Object.freeze([
  GridRule, WholeCellRule, RowHeightRule, TilingRule, BorderOwnershipRule, FontRule, ColourAndShapeRule, GlyphRule,
]);

export class DesignAudit {
  constructor(scale, { rules = DEFAULT_RULES.map((R) => new R()), palette = [] } = {}) {
    this.scale = scale;
    this.rules = rules;
    this.palette = palette;
  }

  run(boxes) {
    const byId = new Map(boxes.map((b) => [b.id, b]));
    const byParent = new Map();
    for (const b of boxes) {
      if (b.parent == null) continue;
      if (!byParent.has(b.parent)) byParent.set(b.parent, []);
      byParent.get(b.parent).push(b);
    }
    const ctx = { boxes, byId, byParent, scale: this.scale, palette: this.palette };
    const findings = this.rules.flatMap((r) => r.check(ctx));
    return { passed: findings.length === 0, checked: boxes.length, rules: this.rules.map((r) => r.id), findings };
  }
}
