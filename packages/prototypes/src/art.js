/**
 * Art — small seeded drawings in ink on ground, drawn to the exact box they fill so nothing is
 * cropped or scaled. Same seed, kind and size → same SVG, byte for byte.
 */
export class Rng {
  constructor(seed = 1) { this.s = (seed >>> 0) || 1; }
  next() { this.s ^= this.s << 13; this.s ^= this.s >>> 17; this.s ^= this.s << 5; return (this.s >>> 0) / 4294967296; }
}

const r1 = (v) => Math.round(v * 10) / 10;

export class Art {
  static KINDS = ['arcs', 'diagonals', 'weave', 'moire', 'halftone', 'flow'];

  /**
   * @param {{kind:string, seed:number, w:number, h:number, cell?:number, weight?:number, density?:number, square?:boolean}} p
   * cell: tile size in px; weight: stroke in px; density: 0–1 share of tiles drawn; square: square line ends.
   */
  static svg(p) {
    const { w, h } = p;
    const body = (Art[p.kind] ?? Art.arcs)(p, new Rng(p.seed));
    const cap = p.square ? 'square' : 'round';
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${r1(w)} ${r1(h)}" width="${r1(w)}" height="${r1(h)}" fill="none" stroke="currentColor" stroke-width="${p.weight ?? 1.5}" stroke-linecap="${cap}">${body}</svg>`;
  }

  static tiles(p, rng, draw) {
    const s = p.cell ?? 24;
    const out = [];
    for (let y = 0; y < p.h; y += s) for (let x = 0; x < p.w; x += s) {
      if (rng.next() > (p.density ?? 1)) { rng.next(); continue; }
      out.push(draw(x, y, s, rng.next() < 0.5));
    }
    return `<path d="${out.join('')}"/>`;
  }

  static arcs(p, rng) {
    return Art.tiles(p, rng, (x, y, s, f) => {
      const h = s / 2;
      return f
        ? `M${r1(x + h)} ${r1(y)}A${r1(h)} ${r1(h)} 0 0 1 ${r1(x)} ${r1(y + h)}M${r1(x + s)} ${r1(y + h)}A${r1(h)} ${r1(h)} 0 0 0 ${r1(x + h)} ${r1(y + s)}`
        : `M${r1(x + h)} ${r1(y)}A${r1(h)} ${r1(h)} 0 0 0 ${r1(x + s)} ${r1(y + h)}M${r1(x)} ${r1(y + h)}A${r1(h)} ${r1(h)} 0 0 1 ${r1(x + h)} ${r1(y + s)}`;
    });
  }

  static diagonals(p, rng) {
    return Art.tiles(p, rng, (x, y, s, f) => (f ? `M${r1(x)} ${r1(y)}L${r1(x + s)} ${r1(y + s)}` : `M${r1(x + s)} ${r1(y)}L${r1(x)} ${r1(y + s)}`));
  }

  static weave(p, rng) {
    return Art.tiles(p, rng, (x, y, s, f) => {
      const q = s / 4;
      return f
        ? `M${r1(x)} ${r1(y + q)}H${r1(x + s)}M${r1(x)} ${r1(y + 3 * q)}H${r1(x + s)}`
        : `M${r1(x + q)} ${r1(y)}V${r1(y + s)}M${r1(x + 3 * q)} ${r1(y)}V${r1(y + s)}`;
    });
  }

  static moire(p, rng) {
    const step = Math.max(3, (p.cell ?? 24) / 4);
    const centres = [0, 1].map(() => [p.w * (0.25 + rng.next() / 2), p.h * (0.25 + rng.next() / 2)]);
    const reach = Math.hypot(p.w, p.h);
    const out = [];
    for (const [cx, cy] of centres) for (let r = step; r < reach; r += step) out.push(`<circle cx="${r1(cx)}" cy="${r1(cy)}" r="${r1(r)}"/>`);
    return out.join('');
  }

  static halftone(p, rng) {
    const s = p.cell ?? 24;
    const fx = rng.next() * 6.28; const fy = rng.next() * 6.28;
    const out = [];
    for (let y = s / 2; y < p.h; y += s) for (let x = s / 2; x < p.w; x += s) {
      const v = (Math.sin(x / p.w * 5 + fx) + Math.cos(y / p.h * 4 + fy) + 2) / 4;
      const r = (s / 2) * v * (p.density ?? 1);
      if (r > 0.4) out.push(`M${r1(x - r)} ${r1(y)}a${r1(r)} ${r1(r)} 0 1 0 ${r1(2 * r)} 0a${r1(r)} ${r1(r)} 0 1 0 ${r1(-2 * r)} 0`);
    }
    return `<path fill="currentColor" stroke="none" d="${out.join('')}"/>`;
  }

  static flow(p, rng) {
    const s = p.cell ?? 24;
    const a = rng.next() * 3; const b = rng.next() * 3;
    const out = [];
    for (let y0 = 0; y0 < p.h; y0 += s / 2) {
      if (rng.next() > (p.density ?? 1)) continue;
      let x = 0; let y = y0;
      let d = `M0 ${r1(y)}`;
      while (x < p.w) {
        const ang = Math.sin(x / p.w * 3 + a) * Math.cos(y / p.h * 3 + b) * 0.9;
        x += s / 3; y += Math.sin(ang) * s / 3;
        d += `L${r1(x)} ${r1(y)}`;
      }
      out.push(d);
    }
    return `<path d="${out.join('')}"/>`;
  }
}
