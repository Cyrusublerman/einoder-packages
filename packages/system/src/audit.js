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
      for (const dim of ['w', 'h']) {
        if (b.flex?.[dim]) continue;
        const v = b[dim];
        if (![0, 1, 2].some((k) => scale.onGrid(v + k * this.line))) out.push(this.finding(b, `${dim} ${v}px is off the ${scale.half}px grid`, v));
      }
    }
    return out;
  }
}

/** Interactive rows are exactly 2F tall; title rows 1.5F. */
export class RowHeightRule extends Rule {
  constructor() { super('row-height', 'Controls are 2F tall, title rows 1.5F'); }
  check({ boxes, scale }) {
    const want = { control: scale.sizes.control, title: scale.sizes.title };
    return boxes
      .filter((b) => b.role in want && !near(b.h, want[b.role]))
      .map((b) => this.finding(b, `${b.role} row is ${b.h}px, expected ${want[b.role]}px`, b.h));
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
      const pb = p.borders ?? { top: 0, right: 0, bottom: 0, left: 0 };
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
      if (b.glyphRole && b.glyph && this.glyphs.misused(b.glyph, b.glyphRole)) out.push(this.finding(b, `"${b.glyph}" is reserved, used as ${b.glyphRole}`, b.glyph));
    }
    return out;
  }
}

export const DEFAULT_RULES = Object.freeze([
  GridRule, RowHeightRule, TilingRule, BorderOwnershipRule, FontRule, ColourAndShapeRule, GlyphRule,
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
